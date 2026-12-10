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
export const OPERATOR_ROLES = [...VERIFIER_ROLES, ...BIRO_ROLES];

const ROLE_BIRO_ACCESS: Record<string, string[] | null> = {
  verifikator_1: [
    'Biro Pemerintahan dan Otonomi Daerah',
    'Biro Kesejahteraan Rakyat',
    'Biro Hukum',
  ],
  verifikator_2: [
    'Biro Pengadaan Barang dan Jasa',
    'Biro Perekonomian',
    'Biro Administrasi Pembangunan',
  ],
  verifikator_3: [
    'Biro Administrasi Pimpinan',
    'Biro Umum',
    'Biro Organisasi',
  ],
};

export function getJwtPayload(c: any): any {
  return c.get('jwtPayload') || {};
}

export function getAllowedBiroNames(payload: any): string[] | null {
  if (!payload) return [];
  if (ROLE_BIRO_ACCESS[payload.role]) return ROLE_BIRO_ACCESS[payload.role];
  if (BIRO_ROLES.includes(payload.role)) return payload.nama_biro ? [payload.nama_biro] : [];
  return null; // admin, kabag, verifikator utama, reviewer, pimpinan: semua biro untuk baca
}

export function canAccessBiro(payload: any, namaBiro?: string | null): boolean {
  if (!namaBiro) return true;
  const allowed = getAllowedBiroNames(payload);
  return allowed === null || allowed.includes(namaBiro);
}

export function assertBiroAccess(c: any, namaBiro?: string | null) {
  const payload = getJwtPayload(c);
  if (!canAccessBiro(payload, namaBiro)) {
    return c.json({ error: 'Akses biro ditolak untuk role ini' }, 403);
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

function hasRole(role: string, roles: string[]) {
  return roles.includes(role);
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

// Otorisasi mutasi terpusat. GET tetap dibatasi di query route masing-masing.
export async function apiAuthorizationMiddleware(c: Context<{ Bindings: Bindings }>, next: Next) {
  const method = c.req.method.toUpperCase();
  const path = c.req.path;
  const payload = getJwtPayload(c);
  const role = payload?.role || '';

  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    if ((path.startsWith('/api/draft') || path.startsWith('/api/draftrenja')) && !SETDA_EDITOR_ROLES.includes(role)) {
      return c.json({ error: 'Akses penyusunan Renja Setda ditolak untuk role ini' }, 403);
    }
    return next();
  }

  // Semua pengguna boleh menandai notifikasi miliknya sudah dibaca.
  if (/^\/api\/perubahan\/notifications\/[^/]+\/read$/.test(path)) return next();

  // Pimpinan sepenuhnya read-only.
  if (role === 'pimpinan') return c.json({ error: 'Akun Pimpinan bersifat hanya-baca' }, 403);

  let allowedRoles = OPERATOR_ROLES;

  if (path.startsWith('/api/user')) allowedRoles = ADMIN_ROLES;
  else if (
    path.startsWith('/api/biro') ||
    path.startsWith('/api/periode') ||
    path.startsWith('/api/file-ref') ||
    path.startsWith('/api/catatan-bappeda') ||
    path.startsWith('/api/perubahan/references')
  ) allowedRoles = MANAGER_ROLES;
  else if (
    path.startsWith('/api/draft') ||
    path.startsWith('/api/draftrenja') ||
    path === '/api/perubahan/setda/generate' ||
    path.startsWith('/api/perubahan/sections') ||
    /\/api\/perubahan\/setda\/[^/]+\/(pemeriksaan|approve|resolve-conflict)$/.test(path) ||
    path === '/api/perubahan/programs/extract'
  ) allowedRoles = SETDA_EDITOR_ROLES;
  else if (
    (path.startsWith('/api/pemeriksaan') && !['/api/pemeriksaan', '/api/pemeriksaan/bulk'].includes(path)) ||
    path.startsWith('/api/perubahan/findings') ||
    path === '/api/perubahan/pemeriksaan' ||
    /^\/api\/perubahan\/submissions\/[^/]+$/.test(path) ||
    /\/api\/perubahan\/submissions\/[^/]+\/(return|final)$/.test(path)
  ) allowedRoles = VERIFIER_ROLES;

  if (!hasRole(role, allowedRoles)) return c.json({ error: 'Akses ditolak untuk role ini' }, 403);

  const body = await readJson(c);
  const targetBiro = await targetBiroFromResource(c, path, body);
  if (targetBiro && !canAccessBiro(payload, targetBiro)) {
    return c.json({ error: `Akses ke ${targetBiro} ditolak untuk role ini` }, 403);
  }

  if (Array.isArray(body?.items)) {
    for (const item of body.items) {
      if (item?.nama_biro && !canAccessBiro(payload, item.nama_biro)) {
        return c.json({ error: `Akses ke ${item.nama_biro} ditolak untuk role ini` }, 403);
      }
    }
  }

  await next();
}
