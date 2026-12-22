import type { Context, Next } from 'hono';
import type { Bindings } from '../index';

export const ADMIN_ROLES = ['admin'];
export const MANAGER_ROLES = ['admin', 'kabag', 'reviewer'];
export const VERIFIER_ROLES = ['admin', 'kabag', 'reviewer', 'verifikator', 'verifikator_1', 'verifikator_2', 'verifikator_3'];
export const SETDA_EDITOR_ROLES = ['admin', 'kabag', 'reviewer', 'verifikator'];
export const BIRO_ROLES = [
  'biro_pengusul', 'biro_pemerintahan', 'biro_kesra', 'biro_hukum', 'biro_adpem',
  'biro_perekonomian', 'biro_pbj', 'biro_adpim', 'biro_umum', 'biro_organisasi',
];

export interface AccessProfile {
  permissions: string[];
  all_biro: boolean;
  allowed_biros: string[];
  source: 'database' | 'fallback';
}

const ACCESS_CACHE_TTL_MS = 30_000;
const accessProfileCache = new Map<string, { profile: AccessProfile; expiresAt: number }>();

const ALL_PERMISSIONS = [
  'renja_murni.view', 'renja_perubahan.view', 'documents.upload', 'documents.delete',
  'documents.all', 'verification.run', 'verification.manage', 'setda.manage',
  'references.manage', 'biro.manage', 'period.manage', 'users.manage', 'access.manage',
  'audit.view', 'export.use',
];

const DEFAULT_ROLE_PERMISSIONS: Record<string, string[]> = {
  admin: ALL_PERMISSIONS,
  kabag: ALL_PERMISSIONS.filter(p => !['users.manage', 'access.manage'].includes(p)),
  reviewer: ALL_PERMISSIONS.filter(p => !['users.manage', 'access.manage'].includes(p)),
  verifikator: [
    'renja_murni.view', 'renja_perubahan.view', 'documents.upload', 'documents.delete',
    'documents.all', 'verification.run', 'verification.manage', 'setda.manage', 'audit.view', 'export.use',
  ],
  verifikator_1: ['renja_murni.view', 'renja_perubahan.view', 'documents.upload', 'documents.delete', 'documents.all', 'verification.run', 'verification.manage', 'audit.view', 'export.use'],
  verifikator_2: ['renja_murni.view', 'renja_perubahan.view', 'documents.upload', 'documents.delete', 'documents.all', 'verification.run', 'verification.manage', 'audit.view', 'export.use'],
  verifikator_3: ['renja_murni.view', 'renja_perubahan.view', 'documents.upload', 'documents.delete', 'documents.all', 'verification.run', 'verification.manage', 'audit.view', 'export.use'],
  pimpinan: ['renja_murni.view', 'renja_perubahan.view', 'export.use'],
};
for (const role of BIRO_ROLES) {
  DEFAULT_ROLE_PERMISSIONS[role] = ['renja_murni.view', 'renja_perubahan.view', 'documents.upload', 'documents.delete', 'export.use'];
}

const FALLBACK_BIRO_ACCESS: Record<string, string[] | null> = {
  admin: null, kabag: null, reviewer: null, verifikator: null, pimpinan: null,
  verifikator_1: ['Biro Pemerintahan dan Otonomi Daerah', 'Biro Kesejahteraan Rakyat', 'Biro Hukum'],
  verifikator_2: ['Biro Pengadaan Barang dan Jasa', 'Biro Perekonomian', 'Biro Administrasi Pembangunan'],
  verifikator_3: ['Biro Administrasi Pimpinan', 'Biro Umum', 'Biro Organisasi'],
  biro_pemerintahan: ['Biro Pemerintahan dan Otonomi Daerah'],
  biro_kesra: ['Biro Kesejahteraan Rakyat'],
  biro_hukum: ['Biro Hukum'],
  biro_adpem: ['Biro Administrasi Pembangunan'],
  biro_perekonomian: ['Biro Perekonomian'],
  biro_pbj: ['Biro Pengadaan Barang dan Jasa'],
  biro_adpim: ['Biro Administrasi Pimpinan'],
  biro_umum: ['Biro Umum'],
  biro_organisasi: ['Biro Organisasi'],
  biro_pengusul: [],
};

function fallbackProfile(payload: any): AccessProfile {
  const role = payload?.role || '';
  let allowed = FALLBACK_BIRO_ACCESS[role];
  if (role === 'biro_pengusul' && payload?.nama_biro) allowed = [payload.nama_biro];
  return {
    permissions: DEFAULT_ROLE_PERMISSIONS[role] || [],
    all_biro: allowed === null,
    allowed_biros: Array.isArray(allowed) ? allowed : [],
    source: 'fallback',
  };
}

export async function loadAccessProfile(db: D1Database, payload: any): Promise<AccessProfile> {
  const fallback = fallbackProfile(payload);
  const role = payload?.role || '';

  // Lingkup biro bisa bergantung pada user (role generik biro_pengusul), jadi ikut jadi kunci cache.
  const cacheKey = role === 'biro_pengusul' ? `biro_pengusul:${payload?.nama_biro || ''}` : role;
  const now = Date.now();
  const cached = accessProfileCache.get(cacheKey);
  if (cached && cached.expiresAt > now) return cached.profile;

  try {
    // Satu round-trip D1: batch tiga query ringan sekaligus.
    const [permissionResult, settingResult, biroResult] = await db.batch([
      db.prepare('SELECT permission_key FROM role_permissions WHERE role = ? AND allowed = 1 ORDER BY permission_key').bind(role),
      db.prepare('SELECT all_biro FROM role_access_settings WHERE role = ?').bind(role),
      db.prepare('SELECT nama_biro FROM role_biro_access WHERE role = ? ORDER BY nama_biro').bind(role),
    ]);

    const permissions = ((permissionResult?.results || []) as any[]).map(r => String(r.permission_key));
    const allowedBiros = ((biroResult?.results || []) as any[]).map(r => String(r.nama_biro));
    const settingRow = ((settingResult?.results || []) as any[])[0];

    // Role belum pernah dikonfigurasi sama sekali -> pakai matriks bawaan (aman).
    if (!settingRow && permissions.length === 0 && allowedBiros.length === 0) {
      accessProfileCache.set(cacheKey, { profile: fallback, expiresAt: now + ACCESS_CACHE_TTL_MS });
      return fallback;
    }

    let scopedBiros = allowedBiros;
    // role biro_pengusul belum dipetakan ke master biro: gunakan biro milik user.
    if (role === 'biro_pengusul' && scopedBiros.length === 0 && payload?.nama_biro) {
      scopedBiros = [String(payload.nama_biro)];
    }

    const profile: AccessProfile = {
      permissions,
      all_biro: Number(settingRow?.all_biro || 0) === 1,
      allowed_biros: scopedBiros,
      source: 'database',
    };
    accessProfileCache.set(cacheKey, { profile, expiresAt: now + ACCESS_CACHE_TTL_MS });
    return profile;
  } catch {
    // Tabel belum ada (local/masa transisi deploy): gunakan matriks aman bawaan.
    return fallback;
  }
}

// Cache singkat per isolate untuk menekan rows read D1. Perubahan Admin berlaku maksimal
// setelah ACCESS_CACHE_TTL_MS; cache juga langsung dibersihkan di isolate yang menyimpan.
export function invalidateAccessCache(role?: string) {
  if (!role) { accessProfileCache.clear(); return; }
  for (const key of [...accessProfileCache.keys()]) {
    if (key === role || key.startsWith(`${role}:`)) accessProfileCache.delete(key);
  }
}

export function getJwtPayload(c: any): any {
  return c.get('jwtPayload') || {};
}

export function getAccessProfile(cOrPayload: any): AccessProfile {
  const payload = typeof cOrPayload?.get === 'function' ? getJwtPayload(cOrPayload) : (cOrPayload || {});
  return payload.access || fallbackProfile(payload);
}

export function hasPermission(cOrPayload: any, permission: string): boolean {
  return getAccessProfile(cOrPayload).permissions.includes(permission);
}

export function getAllowedBiroNames(payload: any): string[] | null {
  const access = getAccessProfile(payload);
  return access.all_biro ? null : access.allowed_biros;
}

export function canAccessBiro(payload: any, namaBiro?: string | null): boolean {
  if (!namaBiro) return true;
  const allowed = getAllowedBiroNames(payload);
  return allowed === null || allowed.includes(namaBiro);
}

export function assertBiroAccess(c: any, namaBiro?: string | null) {
  const payload = getJwtPayload(c);
  if (!canAccessBiro(payload, namaBiro)) {
    return c.json({ error: 'Akses biro ditolak untuk konfigurasi hak akses saat ini' }, 403);
  }
  return null;
}

export function addBiroScope(
  query: string,
  params: any[],
  payload: any,
  requestedBiro?: string | null,
  column = 'nama_biro',
): { query: string; params: any[]; denied: boolean } {
  const allowed = getAllowedBiroNames(payload);
  if (requestedBiro) {
    if (allowed !== null && !allowed.includes(requestedBiro)) return { query, params, denied: true };
    return { query: `${query} AND ${column} = ?`, params: [...params, requestedBiro], denied: false };
  }
  if (allowed !== null) {
    if (allowed.length === 0) return { query: `${query} AND 1=0`, params, denied: false };
    return {
      query: `${query} AND ${column} IN (${allowed.map(() => '?').join(',')})`,
      params: [...params, ...allowed],
      denied: false,
    };
  }
  return { query, params, denied: false };
}

async function readJson(c: any): Promise<any> {
  try { return await c.req.raw.clone().json(); } catch { return null; }
}

async function targetBiroFromResource(c: any, path: string, body: any): Promise<string | null> {
  if (body?.nama_biro) return body.nama_biro;
  if (Array.isArray(body?.items)) {
    const names = [...new Set(body.items.map((x: any) => x?.nama_biro).filter(Boolean))];
    if (names.length === 1) return String(names[0]);
  }

  let m = path.match(/^\/api\/(?:dokumen|dokumenrenja)\/([^/]+)$/);
  if (m && !['bulk', 'bulk-delete', 'stats'].includes(m[1])) {
    const row: any = await c.env.DB.prepare('SELECT nama_biro FROM dokumen_renja WHERE id = ?').bind(m[1]).first();
    return row?.nama_biro || null;
  }
  m = path.match(/^\/api\/(?:revisi|riwayatrevisi)\/([^/]+)$/);
  if (m && m[1] !== 'stats') {
    const row: any = await c.env.DB.prepare('SELECT nama_biro FROM riwayat_revisi WHERE id = ?').bind(m[1]).first();
    return row?.nama_biro || null;
  }
  m = path.match(/^\/api\/(?:pemeriksaan|skor|skordokumen)\/([^/]+)/);
  if (m && !['bulk', 'bulk-delete', 'reset', 'stats'].includes(m[1])) {
    const table = path.startsWith('/api/pemeriksaan') ? 'hasil_pemeriksaan' : 'skor_dokumen';
    const row: any = await c.env.DB.prepare(`SELECT nama_biro FROM ${table} WHERE id = ?`).bind(m[1]).first();
    return row?.nama_biro || null;
  }
  m = path.match(/^\/api\/perubahan\/submissions\/([^/]+)/);
  if (m) {
    const row: any = await c.env.DB.prepare('SELECT nama_biro FROM renja_perubahan_submissions WHERE id = ?').bind(m[1]).first();
    return row?.nama_biro || null;
  }
  m = path.match(/^\/api\/perubahan\/versions\/([^/]+)$/);
  if (m) {
    const row: any = await c.env.DB.prepare(
      'SELECT s.nama_biro FROM renja_perubahan_versions v JOIN renja_perubahan_submissions s ON s.id = v.submission_id WHERE v.id = ?'
    ).bind(m[1]).first();
    return row?.nama_biro || null;
  }
  if (body?.submission_id) {
    const row: any = await c.env.DB.prepare('SELECT nama_biro FROM renja_perubahan_submissions WHERE id = ?').bind(body.submission_id).first();
    return row?.nama_biro || null;
  }
  if (body?.version_id) {
    const row: any = await c.env.DB.prepare(
      'SELECT s.nama_biro FROM renja_perubahan_versions v JOIN renja_perubahan_submissions s ON s.id = v.submission_id WHERE v.id = ?'
    ).bind(body.version_id).first();
    return row?.nama_biro || null;
  }
  m = path.match(/^\/api\/perubahan\/findings\/([^/]+)$/);
  if (m) {
    const row: any = await c.env.DB.prepare('SELECT nama_biro FROM renja_perubahan_findings WHERE id = ?').bind(m[1]).first();
    return row?.nama_biro || null;
  }
  return null;
}

function requiredPermission(path: string, method: string): string | null {
  const deleting = method === 'DELETE' || path.includes('bulk-delete');
  if (path.startsWith('/api/access')) return 'access.manage';
  if (path.startsWith('/api/user')) return 'users.manage';
  if (path.startsWith('/api/biro')) return 'biro.manage';
  if (path.startsWith('/api/periode')) return 'period.manage';
  if (path.startsWith('/api/file-ref') || path.startsWith('/api/catatan-bappeda') || path.startsWith('/api/perubahan/references')) return 'references.manage';
  if (
    path.startsWith('/api/draft') || path.startsWith('/api/draftrenja') ||
    path === '/api/perubahan/setda/generate' || path.startsWith('/api/perubahan/sections') ||
    /\/api\/perubahan\/setda\/[^/]+\/(pemeriksaan|approve|resolve-conflict)$/.test(path) ||
    path === '/api/perubahan/programs/extract'
  ) return 'setda.manage';
  if (
    (path.startsWith('/api/pemeriksaan') && !['/api/pemeriksaan', '/api/pemeriksaan/bulk'].includes(path)) ||
    path.startsWith('/api/perubahan/findings') ||
    /^\/api\/perubahan\/submissions\/[^/]+$/.test(path) ||
    /\/api\/perubahan\/submissions\/[^/]+\/(return|final)$/.test(path)
  ) return 'verification.manage';
  if (path === '/api/perubahan/pemeriksaan') return 'verification.run';
  if (path.startsWith('/api/upload')) return deleting ? 'documents.delete' : 'documents.upload';
  if (path.startsWith('/api/dokumen') || path.startsWith('/api/revisi') || path.startsWith('/api/riwayatrevisi')) return deleting ? 'documents.delete' : 'documents.upload';
  if (path.startsWith('/api/perubahan/versions')) return deleting ? 'documents.delete' : 'documents.upload';
  if (path.startsWith('/api/perubahan/submissions')) return 'documents.upload';
  if (path.startsWith('/api/skor') || path.startsWith('/api/skordokumen')) return deleting ? 'documents.delete' : 'documents.upload';
  // Pemeriksaan AI hanya boleh dipicu pemegang izin verification.run (bukan sekadar pengunggah).
  if (path.startsWith('/api/llm')) return 'verification.run';
  if (path.startsWith('/api/pemeriksaan')) return 'documents.upload'; // hasil otomatis setelah upload biro
  return 'documents.upload';
}

// Otorisasi dinamis. Profil akses sudah dimuat authMiddleware pada setiap request.
export async function apiAuthorizationMiddleware(c: Context<{ Bindings: Bindings }>, next: Next) {
  const method = c.req.method.toUpperCase();
  const path = c.req.path;
  const payload = getJwtPayload(c);

  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    if ((path.startsWith('/api/draft') || path.startsWith('/api/draftrenja')) && !hasPermission(payload, 'setda.manage')) {
      return c.json({ error: 'Akses penyusunan Renja Setda ditolak' }, 403);
    }
    return next();
  }

  // Semua pengguna boleh menandai notifikasi yang tampil sudah dibaca.
  if (/^\/api\/perubahan\/notifications\/[^/]+\/read$/.test(path)) return next();

  const permission = requiredPermission(path, method);
  if (permission && !hasPermission(payload, permission)) {
    return c.json({ error: `Akses ditolak: izin ${permission} tidak diberikan` }, 403);
  }

  const body = await readJson(c);
  const targetBiro = await targetBiroFromResource(c, path, body);
  if (targetBiro && !canAccessBiro(payload, targetBiro)) {
    return c.json({ error: `Akses ke ${targetBiro} ditolak` }, 403);
  }

  if (Array.isArray(body?.items)) {
    for (const item of body.items) {
      if (item?.nama_biro && !canAccessBiro(payload, item.nama_biro)) {
        return c.json({ error: `Akses ke ${item.nama_biro} ditolak` }, 403);
      }
    }
  }

  await next();
}
