/**
 * Hierarki (derajat) dokumen referensi.
 * rank makin besar = makin tinggi kedudukannya.
 * Dipakai untuk sort/urutan di File Referensi AI.
 */
export const TINGKAT_DOKUMEN = [
  { value: 'uud', label: 'UUD 1945', rank: 100 },
  { value: 'tap_mpr', label: 'TAP MPR', rank: 90 },
  { value: 'uu', label: 'Undang-Undang (UU)', rank: 80 },
  { value: 'pp', label: 'Peraturan Pemerintah (PP)', rank: 70 },
  { value: 'perpres', label: 'Peraturan Presiden (Perpres)', rank: 60 },
  { value: 'permendagri', label: 'Peraturan Menteri (Permen)', rank: 50 },
  { value: 'perda', label: 'Peraturan Daerah (Perda)', rank: 45 },
  { value: 'pergub', label: 'Peraturan Gubernur (Pergub)', rank: 40 },
  { value: 'kepgub', label: 'Keputusan Gubernur', rank: 35 },
  { value: 'se', label: 'Surat Edaran (SE)', rank: 30 },
  { value: 'pedoman', label: 'Pedoman / Juknis', rank: 20 },
  { value: 'lainnya', label: 'Lainnya', rank: 10 },
];

export const TINGKAT_MAP = Object.fromEntries(TINGKAT_DOKUMEN.map(t => [t.value, t]));

export const TINGKAT_LABEL = Object.fromEntries(TINGKAT_DOKUMEN.map(t => [t.value, t.label]));

export const tingkatRank = (value) => TINGKAT_MAP[value]?.rank ?? 0;

export const SORT_OPTIONS = [
  { value: 'tingkat_desc', label: 'Jenjang tertinggi → terendah' },
  { value: 'tingkat_asc', label: 'Jenjang terendah → tertinggi' },
  { value: 'tahun_desc', label: 'Tahun terbaru → terlama' },
  { value: 'tahun_asc', label: 'Tahun terlama → terbaru' },
  { value: 'created_desc', label: 'Terakhir diunggah' },
];

/**
 * Urutkan daftar file referensi di sisi klien (cadangan/instan).
 * sort: tingkat_desc | tingkat_asc | tahun_desc | tahun_asc | created_desc
 */
export function sortFiles(files, sort = 'tingkat_desc') {
  const rows = Array.isArray(files) ? [...files] : [];
  const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v));
  const byCreated = (a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0);

  switch (sort) {
    case 'tahun_asc':
      return rows.sort((a, b) => {
        const ta = num(a.tahun), tb = num(b.tahun);
        if (ta === null && tb === null) return byCreated(a, b);
        if (ta === null) return 1;
        if (tb === null) return -1;
        return ta - tb || byCreated(a, b);
      });
    case 'tahun_desc':
      return rows.sort((a, b) => {
        const ta = num(a.tahun), tb = num(b.tahun);
        if (ta === null && tb === null) return byCreated(a, b);
        if (ta === null) return 1;
        if (tb === null) return -1;
        return tb - ta || byCreated(a, b);
      });
    case 'tingkat_asc':
      return rows.sort((a, b) => tingkatRank(a.tingkat) - tingkatRank(b.tingkat) || byCreated(a, b));
    case 'created_desc':
      return rows.sort(byCreated);
    case 'tingkat_desc':
    default:
      return rows.sort((a, b) => tingkatRank(b.tingkat) - tingkatRank(a.tingkat) || byCreated(a, b));
  }
}
