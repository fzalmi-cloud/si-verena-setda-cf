/**
 * Export Draft Renja Setda — DOCX & XLSX.
 * Tahan terhadap data lama: baris BAB kosong, sumber_data berupa teks JSON,
 * maupun draft yang belum punya BAB sama sekali (memakai kerangka Permendagri).
 */
import { buildSkeletonBab } from '@/lib/permendagriBab';

const BULAN_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

export function formatTanggalID(value, fallback = '') {
  const d = value ? new Date(value) : new Date();
  if (Number.isNaN(d.getTime())) return fallback || '-';
  return `${d.getDate()} ${BULAN_ID[d.getMonth()]} ${d.getFullYear()}`;
}

function parseSumberData(value) {
  if (Array.isArray(value)) return value.filter(Boolean).map(String);
  if (typeof value === 'string' && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed.filter(Boolean).map(String);
    } catch { /* bukan JSON: anggap teks biasa */ }
    return value.split(',').map(s => s.trim()).filter(Boolean);
  }
  return [];
}

export function normalizeBabList(rows) {
  const list = Array.isArray(rows) ? rows : [];
  return list
    .filter(b => b && typeof b === 'object' && (b.nomor_bab !== undefined || b.judul_bab !== undefined))
    .map((b, i) => ({
      ...b,
      nomor_bab: String(b.nomor_bab ?? ''),
      judul_bab: String(b.judul_bab ?? ''),
      isi_bab: typeof b.isi_bab === 'string' ? b.isi_bab : '',
      status_bab: b.status_bab || 'draft_otomatis',
      sumber_data: parseSumberData(b.sumber_data),
      catatan_verifikator: b.catatan_verifikator || '',
      urutan: Number.isFinite(Number(b.urutan)) ? Number(b.urutan) : i + 1,
    }))
    .sort((a, b) => a.urutan - b.urutan);
}

/** Pisahkan isi bab menjadi blok teks dan blok tabel (baris pipa). */
export function parseBlocks(text) {
  const lines = String(text || '').split('\n');
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    if (lines[i].split('|').length >= 3) {
      const rows = [];
      while (i < lines.length && lines[i].split('|').length >= 3) {
        const cells = lines[i].split('|').map(c => c.trim());
        // Buang sel kosong di ujung (akibat tanda pipa pembuka/penutup)
        if (cells[0] === '') cells.shift();
        if (cells[cells.length - 1] === '') cells.pop();
        if (cells.some(c => c && !/^[-:\s]+$/.test(c))) rows.push(cells);
        i++;
      }
      if (rows.length) blocks.push({ type: 'table', rows });
    } else {
      const paras = [];
      while (i < lines.length && lines[i].split('|').length < 3) {
        if (lines[i].trim()) paras.push(lines[i]);
        i++;
      }
      if (paras.length) blocks.push({ type: 'text', lines: paras });
    }
  }
  return blocks;
}

function stripMarkdown(text) {
  return String(text || '')
    .replace(/^#+\s*/, '')
    .replace(/\*\*/g, '')
    .replace(/\*/g, '')
    .trim();
}

/** Daftar bab beserta fallback kerangka Permendagri bila kosong. */
export function resolveBabList(babList, tahun) {
  const normalized = normalizeBabList(babList);
  const mainBabs = normalized.filter(b => /^\d+$/.test(b.nomor_bab));
  if (mainBabs.length > 0) return normalized;
  return normalizeBabList(buildSkeletonBab(tahun));
}

export async function exportRenjaDOCX({ draft, babList, includeTanggal = true }) {
  const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, Table, TableRow, TableCell, WidthType, BorderStyle } = await import('docx');
  const { saveAs } = await import('file-saver');

  const tahun = draft?.tahun || '';
  const rows = resolveBabList(babList, tahun);
  const mainBabs = rows.filter(b => /^\d+$/.test(b.nomor_bab));
  const tanggalTerbit = formatTanggalID(draft?.generated_at || draft?.created_at || new Date());

  const children = [];

  // ── Sampul ──────────────────────────────────────────────
  children.push(new Paragraph({ text: '', spacing: { after: 1200 } }));
  children.push(new Paragraph({ text: 'RENCANA KERJA (RENJA)', heading: HeadingLevel.TITLE, alignment: AlignmentType.CENTER }));
  children.push(new Paragraph({ text: 'SEKRETARIAT DAERAH', heading: HeadingLevel.HEADING_1, alignment: AlignmentType.CENTER }));
  children.push(new Paragraph({ text: 'PROVINSI SUMATERA BARAT', heading: HeadingLevel.HEADING_1, alignment: AlignmentType.CENTER }));
  children.push(new Paragraph({ text: '', spacing: { after: 200 } }));
  children.push(new Paragraph({ text: `TAHUN ANGGARAN ${tahun}`, heading: HeadingLevel.HEADING_2, alignment: AlignmentType.CENTER }));
  children.push(new Paragraph({ text: '', spacing: { after: 600 } }));
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: `Dokumen dibuat: ${tanggalTerbit}`, italics: true, size: 20 })],
  }));
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: `Versi ${draft?.versi ?? 1} · Status: ${draft?.status || 'draft_otomatis'}`, italics: true, size: 20 })],
  }));
  children.push(new Paragraph({ pageBreakBefore: true, text: '' }));

  // ── Daftar isi ringkas ──────────────────────────────────
  children.push(new Paragraph({ text: 'DAFTAR ISI', heading: HeadingLevel.HEADING_1, alignment: AlignmentType.CENTER }));
  children.push(new Paragraph({ text: '' }));
  for (const bab of mainBabs) {
    children.push(new Paragraph({
      children: [new TextRun({ text: `${bab.judul_bab}`, bold: true, size: 22 })],
      spacing: { after: 60 },
    }));
    rows
      .filter(s => s.nomor_bab.startsWith(`${bab.nomor_bab}.`))
      .forEach(s => children.push(new Paragraph({
        children: [new TextRun({ text: `    ${s.nomor_bab} ${s.judul_bab}`, size: 20 })],
        spacing: { after: 20 },
      })));
  }
  children.push(new Paragraph({ pageBreakBefore: true, text: '' }));

  // ── Isi BAB ─────────────────────────────────────────────
  const border = { style: BorderStyle.SINGLE, size: 4, color: '808080' };
  const borders = { top: border, bottom: border, left: border, right: border, insideHorizontal: border, insideVertical: border };

  const cell = (text, { bold = false, shade = null } = {}) => new TableCell({
    shading: shade ? { fill: shade } : undefined,
    margins: { top: 40, bottom: 40, left: 60, right: 60 },
    children: [new Paragraph({
      spacing: { before: 0, after: 0 },
      children: [new TextRun({ text: String(text ?? ''), bold, size: 16 })],
    })],
  });

  for (const bab of mainBabs) {
    if (children.length) children.push(new Paragraph({ pageBreakBefore: true, text: '' }));
    children.push(new Paragraph({
      text: /^BAB\s/i.test(bab.judul_bab) ? bab.judul_bab.toUpperCase() : `BAB ${bab.nomor_bab} ${bab.judul_bab}`.toUpperCase(),
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 200 },
    }));

    for (const block of parseBlocks(bab.isi_bab)) {
      if (block.type === 'table') {
        const [head, ...body] = block.rows;
        const lebar = Math.floor(100 / Math.max(1, head?.length || 1));
        children.push(new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          borders,
          rows: [
            new TableRow({
              tableHeader: true,
              children: (head || []).map(h => cell(stripMarkdown(h), { bold: true, shade: 'D9E2F3' })),
            }),
            ...body.map(r => new TableRow({
              children: Array.from({ length: head?.length || r.length }, (_, i) => cell(stripMarkdown(r[i] ?? ''))),
            })),
          ],
          columnWidths: undefined,
        }));
        children.push(new Paragraph({ text: '', spacing: { after: 120 } }));
        void lebar;
      } else {
        for (const line of block.lines) {
          const trimmed = line.trim();
          const isHeading = trimmed.startsWith('#');
          children.push(new Paragraph({
            heading: isHeading ? HeadingLevel.HEADING_2 : undefined,
            alignment: AlignmentType.JUSTIFIED,
            spacing: { after: isHeading ? 120 : 80 },
            children: [new TextRun({ text: stripMarkdown(trimmed), size: isHeading ? 24 : 22, bold: isHeading })],
          }));
        }
      }
    }

    if (bab.sumber_data.length) {
      children.push(new Paragraph({
        spacing: { before: 120 },
        children: [new TextRun({ text: `Sumber data: ${bab.sumber_data.join('; ')}`, italics: true, color: '666666', size: 18 })],
      }));
    }
    if (bab.catatan_verifikator) {
      children.push(new Paragraph({
        children: [new TextRun({ text: `Catatan verifikator: ${bab.catatan_verifikator}`, italics: true, color: '7F6000', size: 18 })],
      }));
    }
  }

  // ── Tanda tangan ────────────────────────────────────────
  children.push(new Paragraph({ pageBreakBefore: true, text: '' }));
  children.push(new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: `Padang, ${tanggalTerbit}`, size: 22 })] }));
  children.push(new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: 'SEKRETARIS DAERAH', bold: true, size: 22 })] }));
  children.push(new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: 'PROVINSI SUMATERA BARAT', bold: true, size: 22 })] }));
  children.push(new Paragraph({ text: '', spacing: { after: 900 } }));
  children.push(new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: '(............................................)', size: 22 })] }));
  children.push(new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: 'NIP. ................................', size: 20 })] }));

  const doc = new Document({ sections: [{ children }] });
  const blob = await Packer.toBlob(doc);
  const tglFile = formatTanggalID(new Date()).replace(/\s/g, '-');
  saveAs(blob, `Renja_Setda_${tahun}_v${draft?.versi ?? 1}_${tglFile}.docx`);
  void includeTanggal;
}

export async function exportRenjaXLSX({ draft, babList, mode = 'rekap' }) {
  const XLSX = await import('xlsx');
  const { saveAs } = await import('file-saver');
  const rows = resolveBabList(babList, draft?.tahun);
  const tahun = draft?.tahun || '';

  let data = [];
  let sheetName = 'Data';

  if (mode === 'rekap') {
    data = [['Nomor', 'Judul BAB/SubBAB', 'Status', 'Sumber Data', 'Catatan Verifikator']];
    rows
      .filter(b => /^\d+(\.\d+)*$/.test(b.nomor_bab))
      .forEach(b => data.push([b.nomor_bab, b.judul_bab, b.status_bab, b.sumber_data.join('; '), b.catatan_verifikator]));
    sheetName = 'Rekap BAB';
  } else if (mode === 'tabel') {
    data = [['BAB', 'Tabel', 'Baris', 'Isi']];
    for (const bab of rows.filter(b => /^\d+$/.test(b.nomor_bab))) {
      for (const block of parseBlocks(bab.isi_bab)) {
        if (block.type !== 'table') continue;
        block.rows.forEach((r, idx) => data.push([bab.nomor_bab, bab.judul_bab, idx === 0 ? 'header' : idx, r.join(' | ')]));
      }
    }
    sheetName = 'Tabel Permendagri';
  } else {
    data = [['Komponen', 'Nilai']];
    data.push(['Judul Draft', draft?.judul || '']);
    data.push(['Tahun Anggaran', tahun]);
    data.push(['Versi', draft?.versi ?? 1]);
    data.push(['Status', draft?.status || '']);
    data.push(['Dibuat Oleh', draft?.generated_by || '']);
    data.push(['Tanggal Dibuat', formatTanggalID(draft?.generated_at || draft?.created_at)]);
    data.push(['Jumlah Biro', draft?.jumlah_biro ?? '']);
    data.push(['Biro Digunakan', draft?.biro_digunakan || '']);
    data.push(['Jumlah BAB', rows.filter(b => /^\d+$/.test(b.nomor_bab)).length]);
    sheetName = 'Info Draft';
  }

  const ws = XLSX.utils.aoa_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  saveAs(new Blob([buf]), `Renja_${mode}_${tahun}.xlsx`);
}
