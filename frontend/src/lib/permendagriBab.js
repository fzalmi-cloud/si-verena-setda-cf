/**
 * Struktur BAB & tabel wajib Renja Perangkat Daerah (Permendagri 86/2017).
 * Dipakai bersama oleh Generate Draft dan Export Dokumen agar konsisten.
 */

export const BAB_STRUKTUR = [
  { nomor: '1', judul: 'PENDAHULUAN', sub: [
    { nomor: '1.1', judul: 'Latar Belakang' },
    { nomor: '1.2', judul: 'Landasan Hukum' },
    { nomor: '1.3', judul: 'Maksud dan Tujuan' },
    { nomor: '1.4', judul: 'Sistematika Penulisan' },
  ]},
  { nomor: '2', judul: 'HASIL EVALUASI RENJA SEKRETARIAT DAERAH TAHUN LALU', sub: [
    { nomor: '2.1', judul: 'Evaluasi Pelaksanaan Renja dan Capaian Renstra' },
    { nomor: '2.2', judul: 'Analisis Kinerja Pelayanan Sekretariat Daerah' },
    { nomor: '2.3', judul: 'Isu-Isu Penting Penyelenggaraan Tugas dan Fungsi' },
    { nomor: '2.4', judul: 'Review terhadap Rancangan Awal RKPD' },
    { nomor: '2.5', judul: 'Penelaahan Usulan Program dan Kegiatan' },
  ]},
  { nomor: '3', judul: 'TUJUAN DAN SASARAN SEKRETARIAT DAERAH', sub: [
    { nomor: '3.1', judul: 'Telaahan terhadap Kebijakan Nasional dan Daerah' },
    { nomor: '3.2', judul: 'Tujuan dan Sasaran Renja Sekretariat Daerah' },
    { nomor: '3.3', judul: 'Program, Kegiatan, dan Subkegiatan' },
  ]},
  { nomor: '4', judul: 'RENCANA KERJA DAN PENDANAAN SEKRETARIAT DAERAH', sub: [
    { nomor: '4.1', judul: 'Rencana Program, Kegiatan, Indikator, Target, Lokasi, dan Pendanaan' },
    { nomor: '4.2', judul: 'Rekapitulasi Berdasarkan Biro' },
    { nomor: '4.3', judul: 'Rekapitulasi Dukungan terhadap Prioritas Pembangunan' },
    { nomor: '4.4', judul: 'Prakiraan Maju Tahun Berikutnya' },
  ]},
  { nomor: '5', judul: 'PENUTUP', sub: [
    { nomor: '5.1', judul: 'Catatan Penting' },
    { nomor: '5.2', judul: 'Kaidah Pelaksanaan' },
    { nomor: '5.3', judul: 'Rencana Tindak Lanjut' },
  ]},
];

// Definisi tabel wajib per BAB (format baris-pipa agar bisa dirender jadi tabel Word/PDF).
export const TABEL_PER_BAB = {
  '2': [
    { kode: 'Tabel 2.1', judul: 'Rekapitulasi Evaluasi Hasil Pelaksanaan Renja Setda dan Pencapaian Renstra s.d. Tahun Lalu',
      kolom: ['Kode', 'Urusan/Bidang Urusan/Program/Kegiatan', 'Indikator Kinerja Program/Kegiatan', 'Target Renstra', 'Realisasi Renja s.d. Tahun Lalu', 'Tingkat Realisasi (%)', 'Realisasi Capaian s.d. Tahun Lalu', 'Target Kinerja dan Anggaran Renja Tahun Berjalan', 'Realisasi Kinerja dan Anggaran s.d. Triwulan II', 'Tingkat Capaian', 'Unit Kerja Penanggung Jawab'] },
    { kode: 'Tabel 2.2', judul: 'Pencapaian Kinerja Pelayanan Sekretariat Daerah',
      kolom: ['Indikator', 'SPM/Standar Nasional', 'IKK', 'Target Renstra', 'Realisasi', 'Capaian (%)', 'Proyeksi', 'Catatan Analisis'] },
    { kode: 'Tabel 2.3', judul: 'Review terhadap Rancangan Awal RKPD',
      kolom: ['Rancangan Awal RKPD — Program/Kegiatan', 'Lokasi', 'Target Capaian Kinerja', 'Pagu Indikatif', 'Hasil Analisis Kebutuhan — Program/Kegiatan', 'Lokasi', 'Target Capaian Kinerja', 'Kebutuhan Dana', 'Catatan Penting'] },
    { kode: 'Tabel 2.4', judul: 'Usulan Program dan Kegiatan dari Para Pemangku Kepentingan',
      kolom: ['No', 'Program/Kegiatan', 'Lokasi', 'Indikator Kinerja', 'Besaran/Volume', 'Catatan'] },
  ],
  '3': [
    { kode: 'Tabel 3.1', judul: 'Rumusan Tujuan dan Sasaran Renja Sekretariat Daerah',
      kolom: ['No', 'Tujuan', 'Sasaran', 'Indikator Tujuan/Sasaran', 'Target Kinerja'] },
  ],
  '4': [
    { kode: 'Tabel 4.1', judul: 'Rekapitulasi Rencana Program, Kegiatan, Subkegiatan, Indikator, Target, Lokasi dan Pendanaan (Matriks Renja)',
      kolom: ['Kode', 'Urusan/Bidang Urusan/Program/Kegiatan/Subkegiatan', 'Indikator Kinerja', 'Target', 'Satuan', 'Pagu (Rp)', 'Sumber Dana', 'Lokasi', 'Unit Kerja Penanggung Jawab'] },
    { kode: 'Tabel 4.2', judul: 'Rekapitulasi Per Biro',
      kolom: ['No', 'Biro / Unit Kerja', 'Jumlah Program', 'Jumlah Kegiatan', 'Pagu (Rp)'] },
    { kode: 'Tabel 4.3', judul: 'Dukungan terhadap Prioritas Pembangunan Daerah',
      kolom: ['No', 'Prioritas Pembangunan', 'Program/Kegiatan Pendukung', 'Pagu (Rp)'] },
    { kode: 'Tabel 4.4', judul: 'Prakiraan Maju Tahun Berikutnya',
      kolom: ['Kode', 'Program/Kegiatan', 'Prakiraan Maju (Rp)', 'Keterangan'] },
  ],
};

/** Baris pipa tabel kosong berisi penanda data belum tersedia. */
export function tabelPlaceholder(tabel) {
  const judul = `${tabel.kode} — ${tabel.judul}`;
  const header = `| ${tabel.kolom.join(' | ')} |`;
  const baris = `| ${tabel.kolom.map(() => '[Data belum tersedia]').join(' | ')} |`;
  return `${judul}\n${header}\n${baris}`;
}

/** Kerangka BAB lengkap untuk draft yang belum punya isi (atau data lama). */
export function buildSkeletonBab(tahun = 2027) {
  const items = [];
  let urutan = 1;
  for (const bab of BAB_STRUKTUR) {
    const tabel = TABEL_PER_BAB[bab.nomor] || [];
    const isi = [
      `## BAB ${bab.nomor} ${bab.judul}`,
      '',
      ...bab.sub.flatMap(sub => [
        `### ${sub.nomor} ${sub.judul}`,
        '[Data belum tersedia di sistem] — perlu dilengkapi verifikator.',
        '',
      ]),
      ...(tabel.length ? ['', ...tabel.flatMap(t => [tabelPlaceholder(t), ''])] : []),
      `Tahun anggaran: ${tahun}`,
    ].join('\n');

    items.push({
      nomor_bab: String(bab.nomor),
      judul_bab: `BAB ${bab.nomor} ${bab.judul}`,
      isi_bab: isi,
      status_bab: 'draft_otomatis',
      sumber_data: [],
      urutan,
    });

    let subIdx = 1;
    for (const sub of bab.sub) {
      items.push({
        nomor_bab: String(sub.nomor),
        judul_bab: String(sub.judul),
        isi_bab: `[Lihat narasi di BAB ${bab.nomor}]`,
        status_bab: 'draft_otomatis',
        sumber_data: [],
        urutan: urutan + subIdx / 10,
      });
      subIdx++;
    }
    urutan++;
  }
  return items;
}
