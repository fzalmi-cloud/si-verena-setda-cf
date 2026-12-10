-- RBAC dinamis SI-VERENA — aman dijalankan berulang (idempotent)
CREATE TABLE IF NOT EXISTS app_permissions (
  permission_key TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  group_name TEXT NOT NULL,
  description TEXT,
  sort_order INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS role_permissions (
  role TEXT NOT NULL,
  permission_key TEXT NOT NULL,
  allowed INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (role, permission_key),
  FOREIGN KEY (permission_key) REFERENCES app_permissions(permission_key)
);

CREATE TABLE IF NOT EXISTS role_access_settings (
  role TEXT PRIMARY KEY,
  all_biro INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS role_biro_access (
  role TEXT NOT NULL,
  nama_biro TEXT NOT NULL,
  PRIMARY KEY (role, nama_biro)
);

INSERT OR IGNORE INTO app_permissions (permission_key, label, group_name, description, sort_order) VALUES
('renja_murni.view', 'Buka Renja Murni/Awal', 'Menu', 'Menampilkan modul Renja Murni/Awal', 10),
('renja_perubahan.view', 'Buka Renja Perubahan', 'Menu', 'Menampilkan modul Renja Perubahan', 20),
('documents.upload', 'Upload dan ubah dokumen', 'Dokumen', 'Upload dokumen, revisi, dan memperbarui data dokumen', 30),
('documents.delete', 'Hapus dokumen/versi', 'Dokumen', 'Menghapus dokumen, revisi, dan versi yang salah', 40),
('documents.all', 'Lihat Semua Dokumen', 'Dokumen', 'Membuka tab Semua Dokumen sesuai lingkup biro', 50),
('verification.run', 'Jalankan pemeriksaan AI', 'Verifikasi', 'Menjalankan pemeriksaan dokumen dan perbandingan', 60),
('verification.manage', 'Kelola hasil dan finalisasi biro', 'Verifikasi', 'Ubah temuan, kembalikan dokumen, dan tetapkan final biro', 70),
('setda.manage', 'Kelola Penyusunan Renja Setda', 'Setda', 'Kompilasi, edit, periksa, setujui, dan finalisasi Renja Setda', 80),
('references.manage', 'Kelola dokumen acuan/referensi', 'Konfigurasi', 'Upload, ubah, dan hapus dokumen acuan serta referensi AI', 90),
('biro.manage', 'Kelola Master Biro', 'Konfigurasi', 'Tambah, ubah, dan hapus master biro', 100),
('period.manage', 'Kelola Periode Renja', 'Konfigurasi', 'Tambah, ubah, kunci, dan hapus periode', 110),
('users.manage', 'Kelola Pengguna', 'Administrasi', 'Tambah, edit, reset password, dan hapus pengguna', 120),
('access.manage', 'Kelola Hak Akses', 'Administrasi', 'Mengubah izin role dan lingkup biro', 130),
('audit.view', 'Lihat riwayat aktivitas', 'Monitoring', 'Melihat audit aktivitas sistem', 140),
('export.use', 'Export dokumen/laporan', 'Monitoring', 'Mengunduh DOCX, PDF, dan XLSX', 150);

-- Default izin: hanya diisi bila belum ada, sehingga perubahan Admin tidak ditimpa deploy berikutnya.
INSERT OR IGNORE INTO role_permissions (role, permission_key, allowed)
SELECT 'admin', permission_key, 1 FROM app_permissions;

INSERT OR IGNORE INTO role_permissions (role, permission_key, allowed) VALUES
-- Kabag / Reviewer
('kabag','renja_murni.view',1),('kabag','renja_perubahan.view',1),('kabag','documents.upload',1),('kabag','documents.delete',1),('kabag','documents.all',1),('kabag','verification.run',1),('kabag','verification.manage',1),('kabag','setda.manage',1),('kabag','references.manage',1),('kabag','biro.manage',1),('kabag','period.manage',1),('kabag','audit.view',1),('kabag','export.use',1),
('reviewer','renja_murni.view',1),('reviewer','renja_perubahan.view',1),('reviewer','documents.upload',1),('reviewer','documents.delete',1),('reviewer','documents.all',1),('reviewer','verification.run',1),('reviewer','verification.manage',1),('reviewer','setda.manage',1),('reviewer','references.manage',1),('reviewer','biro.manage',1),('reviewer','period.manage',1),('reviewer','audit.view',1),('reviewer','export.use',1),
-- Verifikator utama
('verifikator','renja_murni.view',1),('verifikator','renja_perubahan.view',1),('verifikator','documents.upload',1),('verifikator','documents.delete',1),('verifikator','documents.all',1),('verifikator','verification.run',1),('verifikator','verification.manage',1),('verifikator','setda.manage',1),('verifikator','audit.view',1),('verifikator','export.use',1),
-- Verifikator kelompok
('verifikator_1','renja_murni.view',1),('verifikator_1','renja_perubahan.view',1),('verifikator_1','documents.upload',1),('verifikator_1','documents.delete',1),('verifikator_1','documents.all',1),('verifikator_1','verification.run',1),('verifikator_1','verification.manage',1),('verifikator_1','audit.view',1),('verifikator_1','export.use',1),
('verifikator_2','renja_murni.view',1),('verifikator_2','renja_perubahan.view',1),('verifikator_2','documents.upload',1),('verifikator_2','documents.delete',1),('verifikator_2','documents.all',1),('verifikator_2','verification.run',1),('verifikator_2','verification.manage',1),('verifikator_2','audit.view',1),('verifikator_2','export.use',1),
('verifikator_3','renja_murni.view',1),('verifikator_3','renja_perubahan.view',1),('verifikator_3','documents.upload',1),('verifikator_3','documents.delete',1),('verifikator_3','documents.all',1),('verifikator_3','verification.run',1),('verifikator_3','verification.manage',1),('verifikator_3','audit.view',1),('verifikator_3','export.use',1),
-- Pimpinan read-only
('pimpinan','renja_murni.view',1),('pimpinan','renja_perubahan.view',1),('pimpinan','export.use',1);

-- Seluruh role biro: pola izin sama, data dibatasi oleh role_biro_access.
INSERT OR IGNORE INTO role_permissions (role, permission_key, allowed) VALUES
('biro_pengusul','renja_murni.view',1),
('biro_pengusul','renja_perubahan.view',1),
('biro_pengusul','documents.upload',1),
('biro_pengusul','documents.delete',1),
('biro_pengusul','export.use',1),
('biro_pemerintahan','renja_murni.view',1),
('biro_pemerintahan','renja_perubahan.view',1),
('biro_pemerintahan','documents.upload',1),
('biro_pemerintahan','documents.delete',1),
('biro_pemerintahan','export.use',1),
('biro_kesra','renja_murni.view',1),
('biro_kesra','renja_perubahan.view',1),
('biro_kesra','documents.upload',1),
('biro_kesra','documents.delete',1),
('biro_kesra','export.use',1),
('biro_hukum','renja_murni.view',1),
('biro_hukum','renja_perubahan.view',1),
('biro_hukum','documents.upload',1),
('biro_hukum','documents.delete',1),
('biro_hukum','export.use',1),
('biro_adpem','renja_murni.view',1),
('biro_adpem','renja_perubahan.view',1),
('biro_adpem','documents.upload',1),
('biro_adpem','documents.delete',1),
('biro_adpem','export.use',1),
('biro_perekonomian','renja_murni.view',1),
('biro_perekonomian','renja_perubahan.view',1),
('biro_perekonomian','documents.upload',1),
('biro_perekonomian','documents.delete',1),
('biro_perekonomian','export.use',1),
('biro_pbj','renja_murni.view',1),
('biro_pbj','renja_perubahan.view',1),
('biro_pbj','documents.upload',1),
('biro_pbj','documents.delete',1),
('biro_pbj','export.use',1),
('biro_adpim','renja_murni.view',1),
('biro_adpim','renja_perubahan.view',1),
('biro_adpim','documents.upload',1),
('biro_adpim','documents.delete',1),
('biro_adpim','export.use',1),
('biro_umum','renja_murni.view',1),
('biro_umum','renja_perubahan.view',1),
('biro_umum','documents.upload',1),
('biro_umum','documents.delete',1),
('biro_umum','export.use',1),
('biro_organisasi','renja_murni.view',1),
('biro_organisasi','renja_perubahan.view',1),
('biro_organisasi','documents.upload',1),
('biro_organisasi','documents.delete',1),
('biro_organisasi','export.use',1);

INSERT OR IGNORE INTO role_access_settings (role, all_biro) VALUES
('admin',1),('kabag',1),('reviewer',1),('verifikator',1),('pimpinan',1),
('verifikator_1',0),('verifikator_2',0),('verifikator_3',0),
('biro_pengusul',0),('biro_pemerintahan',0),('biro_kesra',0),('biro_hukum',0),('biro_adpem',0),
('biro_perekonomian',0),('biro_pbj',0),('biro_adpim',0),('biro_umum',0),('biro_organisasi',0);

INSERT OR IGNORE INTO role_biro_access (role, nama_biro) VALUES
('verifikator_1','Biro Pemerintahan dan Otonomi Daerah'),('verifikator_1','Biro Kesejahteraan Rakyat'),('verifikator_1','Biro Hukum'),
('verifikator_2','Biro Pengadaan Barang dan Jasa'),('verifikator_2','Biro Perekonomian'),('verifikator_2','Biro Administrasi Pembangunan'),
('verifikator_3','Biro Administrasi Pimpinan'),('verifikator_3','Biro Umum'),('verifikator_3','Biro Organisasi'),
('biro_pemerintahan','Biro Pemerintahan dan Otonomi Daerah'),('biro_kesra','Biro Kesejahteraan Rakyat'),
('biro_hukum','Biro Hukum'),('biro_adpem','Biro Administrasi Pembangunan'),('biro_perekonomian','Biro Perekonomian'),
('biro_pbj','Biro Pengadaan Barang dan Jasa'),('biro_adpim','Biro Administrasi Pimpinan'),('biro_umum','Biro Umum'),
('biro_organisasi','Biro Organisasi');
