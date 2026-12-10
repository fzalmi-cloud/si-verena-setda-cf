-- Kolom tambahan file_referensi: tahun dokumen & jenjang/derajat peraturan.
-- ALTER TABLE di SQLite/D1 tidak mendukung IF NOT EXISTS, jadi langkah ini dijalankan
-- oleh workflow dengan toleransi error "duplicate column name" agar idempotent.
ALTER TABLE file_referensi ADD COLUMN tahun INTEGER;
ALTER TABLE file_referensi ADD COLUMN tingkat TEXT;

CREATE INDEX IF NOT EXISTS idx_file_ref_tahun ON file_referensi(tahun);
CREATE INDEX IF NOT EXISTS idx_file_ref_tingkat ON file_referensi(tingkat);
