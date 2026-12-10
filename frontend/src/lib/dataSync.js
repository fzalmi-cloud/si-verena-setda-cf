/**
 * Sinkronisasi data antar-tab modul Renja (Murni/Awal).
 *
 * Masalah sebelumnya: tiap tab memakai nama query key sendiri-sendiri dan hanya
 * meng-invalidate sebagian. Akibatnya Dashboard/Upload/Pemeriksaan/Referensi
 * menampilkan angka yang berbeda sampai halaman di-refresh manual.
 *
 * Solusi:
 * 1. Semua query key didaftarkan di satu tempat (QUERY_KEYS).
 * 2. Setiap mutasi memanggil invalidateDataViews() sehingga SELURUH tampilan
 *    data ikut diperbarui, bukan hanya satu tab.
 */

// Prefix query key (invalidateQueries mencocokkan prefix, jadi aman untuk key berparameter).
export const QUERY_KEYS = {
  biro: 'biro-list',
  dokumen: 'dokumen-renja',
  dokumenUpload: 'dokumen-renja-upload',
  dokumenRevisi: 'dokumen-revisi-list',
  dokumenNarasi: 'dokumen-narasi',
  dokumenAll: 'dokumen-renja-all',
  dokumenRiwayat: 'dokumen-riwayat',
  revisi: 'revisi-list',
  skor: 'skor-dokumen',
  skorRead: 'skor-read',
  hasil: 'hasil-pemeriksaan',
  hasilAll: 'hasil-all',
  hasilRead: 'hasil-read',
  hasilRevisi: 'hasil-revisi',
  referensi: 'file-referensi',
  catatanBappeda: 'catatan-bappeda-list',
};

// Semua key yang menampilkan data Renja dan harus ikut segar setelah mutasi.
export const DATA_VIEW_KEYS = [
  QUERY_KEYS.dokumen,
  QUERY_KEYS.dokumenUpload,
  QUERY_KEYS.dokumenRevisi,
  QUERY_KEYS.dokumenNarasi,
  QUERY_KEYS.dokumenAll,
  QUERY_KEYS.dokumenRiwayat,
  QUERY_KEYS.revisi,
  QUERY_KEYS.skor,
  QUERY_KEYS.skorRead,
  QUERY_KEYS.hasil,
  QUERY_KEYS.hasilAll,
  QUERY_KEYS.hasilRead,
  QUERY_KEYS.hasilRevisi,
  QUERY_KEYS.referensi,
  QUERY_KEYS.catatanBappeda,
];

/**
 * Invalidasi seluruh tampilan data Renja sekaligus.
 * Panggil setelah upload dokumen, simpan hasil pemeriksaan, hapus dokumen/versi,
 * maupun perubahan referensi AI.
 */
export function invalidateDataViews(queryClient, extraKeys = []) {
  if (!queryClient) return;
  for (const key of DATA_VIEW_KEYS) {
    queryClient.invalidateQueries({ queryKey: [key] });
  }
  for (const key of extraKeys) {
    queryClient.invalidateQueries({ queryKey: Array.isArray(key) ? key : [key] });
  }
}
