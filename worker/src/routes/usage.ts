import { Hono } from 'hono';
import type { Bindings } from '../index';
import { hasPermission } from '../middleware/rbac';
import { utcDay } from '../middleware/usage';

export const usageRoutes = new Hono<{ Bindings: Bindings }>();

// Batas kuota GRATIS (perkiraan; dapat berubah — cek dashboard Cloudflare).
const FREE_LIMITS = {
  workersRequestsPerDay: 100000,
  d1RowsReadPerDay: 5000000,
  d1RowsWrittenPerDay: 100000,
  r2StorageBytes: 10 * 1024 ** 3, // 10 GB
};

async function safeCount(db: D1Database, sql: string, binds: any[] = []): Promise<number> {
  try {
    const row: any = await db.prepare(sql).bind(...binds).first();
    return Number(row?.n || 0);
  } catch {
    return 0;
  }
}

export async function getR2Usage(r2: R2Bucket | undefined): Promise<{ objects: number; bytes: number; partial: boolean }> {
  if (!r2) return { objects: 0, bytes: 0, partial: false };
  let objects = 0;
  let bytes = 0;
  let cursor: string | undefined;
  let partial = false;

  // Batasi 10 halaman × 1000 objek agar tidak lama bila isi bucket sangat banyak.
  for (let page = 0; page < 10; page++) {
    const res: any = await r2.list({ limit: 1000, cursor });
    const list = res?.objects || [];
    for (const obj of list) {
      objects += 1;
      bytes += Number(obj.size || 0);
    }
    if (!res?.truncated) { cursor = undefined; break; }
    cursor = res.cursor;
    if (page === 9) partial = true;
  }
  return { objects, bytes, partial };
}

usageRoutes.get('/summary', async (c) => {
  if (!hasPermission(c, 'audit.view')) return c.json({ error: 'Akses ditolak' }, 403);

  const db = c.env.DB;
  const today = utcDay();
  const monthPrefix = today.slice(0, 7);

  const [
    requestsToday,
    aiToday,
    aiMonth,
    itemsToday,
    users,
    biro,
    dokumen,
    hasil,
    skor,
    referensi,
    draftSetda,
    subPerubahan,
    r2,
  ] = await Promise.all([
    safeCount(db, "SELECT value AS n FROM usage_counters WHERE day = ? AND metric = 'requests'", [today]),
    safeCount(db, 'SELECT COUNT(*) AS n FROM skor_dokumen WHERE date(tanggal_pemeriksaan) = ?', [today]),
    safeCount(db, "SELECT COUNT(*) AS n FROM skor_dokumen WHERE strftime('%Y-%m', tanggal_pemeriksaan) = ?", [monthPrefix]),
    safeCount(db, 'SELECT COUNT(*) AS n FROM hasil_pemeriksaan WHERE date(created_at) = ?', [today]),
    safeCount(db, "SELECT COUNT(*) AS n FROM users WHERE is_active = 1"),
    safeCount(db, 'SELECT COUNT(*) AS n FROM biro'),
    safeCount(db, 'SELECT COUNT(*) AS n FROM dokumen_renja'),
    safeCount(db, 'SELECT COUNT(*) AS n FROM hasil_pemeriksaan'),
    safeCount(db, 'SELECT COUNT(*) AS n FROM skor_dokumen'),
    safeCount(db, 'SELECT COUNT(*) AS n FROM file_referensi'),
    safeCount(db, 'SELECT COUNT(*) AS n FROM draft_renja_setda'),
    safeCount(db, 'SELECT COUNT(*) AS n FROM renja_perubahan_submissions'),
    getR2Usage(c.env.R2),
  ]);

  let harian: { day: string; requests: number }[] = [];
  try {
    const { results } = await db.prepare(
      "SELECT day, value FROM usage_counters WHERE metric = 'requests' ORDER BY day DESC LIMIT 14"
    ).all();
    harian = (results as any[]).map(r => ({ day: r.day, requests: Number(r.value || 0) })).reverse();
  } catch { /* tabel belum ada */ }

  const totalReq14 = harian.reduce((a, b) => a + b.requests, 0);

  return c.json({
    generated_at: new Date().toISOString(),
    today,
    requests: { today: requestsToday, last14Days: totalReq14, daily: harian },
    ai: { examinationsToday: aiToday, examinationsThisMonth: aiMonth, findingItemsToday: itemsToday },
    storage: { r2Objects: r2.objects, r2Bytes: r2.bytes, r2Partial: r2.partial },
    tables: {
      users, biro, dokumen, hasil, skor, referensi, draftSetda, subPerubahan,
    },
    limits: FREE_LIMITS,
  });
});
