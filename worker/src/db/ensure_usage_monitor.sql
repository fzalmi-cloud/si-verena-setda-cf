-- Pemantau pemakaian sederhana (tanpa layanan tambahan/berbayar)
CREATE TABLE IF NOT EXISTS usage_counters (
  day TEXT NOT NULL,
  metric TEXT NOT NULL,
  value INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (day, metric)
);
CREATE INDEX IF NOT EXISTS idx_usage_day ON usage_counters(day);
