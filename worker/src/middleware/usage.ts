import type { Context, Next } from 'hono';
import type { Bindings } from '../index';

const EXCLUDED_PREFIXES = ['/api/files', '/api/health', '/api/usage'];

export function utcDay(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Menghitung jumlah request API per hari (1 baris upsert per request).
 * Non-blocking: dijalankan lewat waitUntil agar tidak memperlambat respons.
 * Tabel usage_counters dibuat lewat ensure_usage_monitor.sql saat deploy.
 */
export async function usageCounterMiddleware(c: Context<{ Bindings: Bindings }>, next: Next) {
  await next();

  try {
    const path = c.req.path;
    if (!path.startsWith('/api/')) return;
    if (EXCLUDED_PREFIXES.some(p => path.startsWith(p))) return;
    if (!c.env.DB) return;

    const day = utcDay();
    const job = c.env.DB.prepare(
      `INSERT INTO usage_counters (day, metric, value) VALUES (?, 'requests', 1)
       ON CONFLICT(day, metric) DO UPDATE SET value = value + 1, updated_at = datetime('now')`
    ).bind(day).run();

    try {
      const ctx = c.executionCtx as ExecutionContext | undefined;
      if (ctx?.waitUntil) ctx.waitUntil(job);
      else await job;
    } catch {
      await job;
    }
  } catch {
    /* pencatatan pemakaian tidak boleh mengganggu request utama */
  }
}
