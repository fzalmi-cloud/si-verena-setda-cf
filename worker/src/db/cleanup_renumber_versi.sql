-- RAPIKAN VERSI DOKUMEN_RENJA (one-off, aman diulang)
-- Latar belakang: sebelum fix backend menyimpan kolom versi, seluruh INSERT dokumen_renja
-- memakai default kolom versi = 1. Akibatnya seri revisi (nama_biro + periode_tahun + jenis_dokumen)
-- memiliki banyak baris dengan versi sama (1,1,1,...).
-- SQL ini menomori ulang tiap seri menjadi 1..N sesuai urutan upload (created_at, lalu rowid).
UPDATE dokumen_renja
SET versi = (
  SELECT COUNT(*)
  FROM dokumen_renja AS d
  WHERE d.nama_biro = dokumen_renja.nama_biro
    AND d.periode_tahun = dokumen_renja.periode_tahun
    AND d.jenis_dokumen = dokumen_renja.jenis_dokumen
    AND (d.created_at < dokumen_renja.created_at
      OR (d.created_at = dokumen_renja.created_at AND d.rowid <= dokumen_renja.rowid))
);
