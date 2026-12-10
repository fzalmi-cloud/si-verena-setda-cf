/**
 * Utilitas format angka SI-VERENA.
 * Aturan tampilan: maksimal 2 angka di belakang koma (locale Indonesia).
 */

export function toNumber(value) {
  const n = typeof value === 'number' ? value : parseFloat(value);
  return Number.isFinite(n) ? n : 0;
}

/** Bulatkan ke maksimal 2 desimal (untuk perhitungan, bukan tampilan). */
export function round2(value) {
  return Math.round(toNumber(value) * 100) / 100;
}

/** Tampilkan angka dengan maksimal 2 desimal. Contoh: 85.2567 -> "85,26"; 85 -> "85". */
export function fmt2(value, fallback = '0') {
  if (value === null || value === undefined || value === '') return fallback;
  const n = typeof value === 'number' ? value : parseFloat(value);
  if (!Number.isFinite(n)) return fallback;
  return n.toLocaleString('id-ID', { maximumFractionDigits: 2 });
}

/** Format persen dengan maksimal 2 desimal. */
export function fmtPercent(value, suffix = '%') {
  return `${fmt2(value)}${suffix}`;
}

/** Format rupiah ringkas dengan maksimal 2 desimal (jika ada pecahan). */
export function fmtRupiah(value) {
  const n = toNumber(value);
  return `Rp ${n.toLocaleString('id-ID', { maximumFractionDigits: 2 })}`;
}

/**
 * Gabungkan deret angka: hasil dibulatkan maksimal 2 desimal.
 * Mengembalikan 0 bila tidak ada data.
 */
export function average2(values = []) {
  const nums = (Array.isArray(values) ? values : []).map(toNumber).filter(n => Number.isFinite(n));
  if (nums.length === 0) return 0;
  return round2(nums.reduce((a, b) => a + b, 0) / nums.length);
}
