export const ADMIN_ROLES = ['admin'];
export const MANAGER_ROLES = ['admin', 'kabag', 'reviewer'];
export const VERIFIER_ROLES = ['verifikator', 'verifikator_1', 'verifikator_2', 'verifikator_3', 'reviewer'];
export const VERIFICATION_ROLES = [...MANAGER_ROLES, ...VERIFIER_ROLES];
export const SETDA_EDITOR_ROLES = [...MANAGER_ROLES, 'verifikator'];
export const BIRO_ROLES = ['biro_pengusul', 'biro_pemerintahan', 'biro_kesra', 'biro_hukum', 'biro_adpem', 'biro_perekonomian', 'biro_pbj', 'biro_adpim', 'biro_umum', 'biro_organisasi'];
export const OPERATOR_ROLES = [...VERIFICATION_ROLES, ...BIRO_ROLES];
export const ALL_APP_ROLES = [...OPERATOR_ROLES, 'pimpinan'];

export const canManageUsers = role => role === 'admin';
export const canManageConfiguration = role => MANAGER_ROLES.includes(role);
export const canVerify = role => VERIFICATION_ROLES.includes(role);
export const canManageSetda = role => SETDA_EDITOR_ROLES.includes(role);
export const canUpload = role => OPERATOR_ROLES.includes(role);
export const isReadOnlyRole = role => role === 'pimpinan';
export const isBiroRole = role => BIRO_ROLES.includes(role);

/**
 * Mapping role → nama biro yang boleh diakses.
 * null  = akses semua biro (admin, kabag, verifikator tanpa pembagian, pimpinan)
 * array = hanya biro-biro tersebut
 *
 * Nama biro harus cocok persis dengan field nama_biro di entitas Biro.
 */
export const ROLE_BIRO_ACCESS = {
  // Verifikator 1: Pemerintahan & Otda, Kesra, Hukum
  verifikator_1: [
    'Biro Pemerintahan dan Otonomi Daerah',
    'Biro Kesejahteraan Rakyat',
    'Biro Hukum',
  ],
  // Verifikator 2: PBJ, Perekonomian, Adm Pembangunan
  verifikator_2: [
    'Biro Pengadaan Barang dan Jasa',
    'Biro Perekonomian',
    'Biro Administrasi Pembangunan',
  ],
  // Verifikator 3: Adpim, Umum, Organisasi
  verifikator_3: [
    'Biro Administrasi Pimpinan',
    'Biro Umum',
    'Biro Organisasi',
  ],
  // Setiap biro hanya melihat dirinya sendiri
  biro_pemerintahan: ['Biro Pemerintahan dan Otonomi Daerah'],
  biro_kesra:        ['Biro Kesejahteraan Rakyat'],
  biro_hukum:        ['Biro Hukum'],
  biro_adpem:        ['Biro Administrasi Pembangunan'],
  biro_perekonomian: ['Biro Perekonomian'],
  biro_pbj:          ['Biro Pengadaan Barang dan Jasa'],
  biro_adpim:        ['Biro Administrasi Pimpinan'],
  biro_umum:         ['Biro Umum'],
  biro_organisasi:   ['Biro Organisasi'],
  biro_pengusul:     [], // akun generik belum mendapat akses sampai biro ditetapkan admin
};

/**
 * Kembalikan daftar nama biro yang boleh dilihat oleh role tertentu.
 * @param {string} role - role pengguna
 * @param {Array}  allBiro - array objek biro dari database { nama_biro, ... }
 * @returns {Array} array objek biro yang boleh diakses
 */
export function filterBiroByRole(role, allBiro) {
  if (!Array.isArray(allBiro)) return [];
  if (!role) return allBiro;
  const allowed = ROLE_BIRO_ACCESS[role];
  if (!allowed) return allBiro; // null atau role tidak terdaftar = semua
  return allBiro.filter(b => allowed.includes(b.nama_biro));
}

/**
 * Kembalikan nama biro tunggal untuk role biro (role yang hanya punya 1 biro).
 * Berguna untuk auto-select.
 */
export function getSingleBiroForRole(role) {
  const allowed = ROLE_BIRO_ACCESS[role];
  if (allowed && allowed.length === 1) return allowed[0];
  return null;
}

/**
 * Apakah role ini hanya boleh melihat biro-biro tertentu?
 */
export function isRestrictedRole(role) {
  const allowed = ROLE_BIRO_ACCESS[role];
  return Array.isArray(allowed);
}

export function getAllowedBiroNames(role, fallbackNamaBiro = '') {
  const allowed = ROLE_BIRO_ACCESS[role];
  if (Array.isArray(allowed)) return allowed;
  if (role === 'biro_pengusul' && fallbackNamaBiro) return [fallbackNamaBiro];
  return null;
}

export function canAccessBiro(role, namaBiro, fallbackNamaBiro = '') {
  const allowed = getAllowedBiroNames(role, fallbackNamaBiro);
  return allowed === null || allowed.includes(namaBiro);
}