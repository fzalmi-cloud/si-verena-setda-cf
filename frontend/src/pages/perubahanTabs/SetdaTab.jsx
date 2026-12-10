import React, { useState, useEffect } from 'react';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Layers, Sparkles, Loader2, ShieldCheck, CheckCircle2, Save, Bot, FileText, Download, Search, Lock, AlertTriangle, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import TahunSelect from '@/components/TahunSelect';

const STATUS_LABEL = { otomatis: 'OTOMATIS', perlu_review: 'PERLU REVIEW', disusun: 'DISUSUN MANUAL', belum_disusun: 'BELUM DISUSUN' };
const ROMAN = { '1': 'I', '2': 'II', '3': 'III', '4': 'IV', '5': 'V' };
const STATUS_COLOR = { otomatis: 'text-emerald-600', perlu_review: 'text-amber-600', disusun: 'text-blue-600', belum_disusun: 'text-muted-foreground' };
const statusLabel = s => STATUS_LABEL[s] || s || '—';
const statusColor = s => STATUS_COLOR[s] || 'text-muted-foreground';
const FIELD_LABEL = { pagu_perubahan: 'Pagu Perubahan', pagu_awal: 'Pagu Awal', nama: 'Nama', target_perubahan: 'Target Perubahan' };
const fieldLabel = f => FIELD_LABEL[f] || f;

// Pisahkan konten section menjadi blok paragraf & tabel (baris berisi >= 3 kolom '|')
function parseTableBlocks(text) {
  const lines = (text || '').split('\n');
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const isTable = lines[i].split('|').length >= 3;
    if (isTable) {
      const rows = [];
      while (i < lines.length && lines[i].split('|').length >= 3) {
        rows.push(lines[i].split('|').map(c => c.trim()));
        i++;
      }
      blocks.push({ type: 'table', rows });
    } else {
      const paras = [];
      while (i < lines.length && lines[i].split('|').length < 3) {
        if (lines[i].trim()) paras.push(lines[i]);
        i++;
      }
      blocks.push({ type: 'text', lines: paras });
    }
  }
  return blocks;
}

function TableBlock({ rows }) {
  return (
    <div className="mt-1 mb-2 overflow-x-auto border border-border rounded-lg">
      <table className="w-full text-[10px]">
        <thead><tr>{rows[0].map((c, ci) => <th key={ci} className="px-1.5 py-1 bg-muted/40 text-left font-semibold text-foreground border-b border-border whitespace-nowrap">{c}</th>)}</tr></thead>
        <tbody>{rows.slice(1).map((r, ri) => <tr key={ri} className="border-b border-border/40">{r.map((c, ci) => <td key={ci} className="px-1.5 py-1 align-top">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

export default function SetdaTab({ tahun, refreshKey, role, isAdminLike, isVerif, canCompile = false }) {
  const [tahunState, setTahunState] = useState(tahun);
  // Sinkronkan tahun dengan header halaman
  useEffect(() => { setTahunState(tahun); }, [tahun]);
  const [mode, setMode] = useState('draft');
  const [submissions, setSubmissions] = useState([]);
  const [setdaList, setSetdaList] = useState([]);
  const [selectedSetda, setSelectedSetda] = useState('');
  const [detail, setDetail] = useState(null);
  const [sections, setSections] = useState([]);
  const [editContent, setEditContent] = useState({});
  const [generating, setGenerating] = useState(false);
  const [checking, setChecking] = useState(false);
  const [finalOpen, setFinalOpen] = useState(false);
  const [sourceOpen, setSourceOpen] = useState(false);
  const [sourceData, setSourceData] = useState([]);
  const [exporting, setExporting] = useState('');
  const [matriks, setMatriks] = useState(null);
  const [matriksLoading, setMatriksLoading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [filterMatriks, setFilterMatriks] = useState('semua');
  const [findings, setFindings] = useState([]);

  useEffect(() => {
    if (!selectedSetda) { setFindings([]); return; }
    api.request(`/api/perubahan/setda/${selectedSetda}/findings`, { method: 'GET' })
      .then(r => setFindings(Array.isArray(r?.data) ? r.data : []))
      .catch(() => setFindings([]));
  }, [selectedSetda, refreshKey]);

  const loadMatriks = async () => {
    if (!selectedSetda) return;
    setMatriksLoading(true);
    try {
      const mm = await api.request(`/api/perubahan/setda/${selectedSetda}/matriks`, { method: 'GET' });
      setMatriks(mm);
    } catch { setMatriks(null); } finally { setMatriksLoading(false); }
  };
  useEffect(() => { if (selectedSetda) loadMatriks(); }, [selectedSetda, refreshKey]);

  const extractPrograms = async () => {
    if (!detail) return;
    setExtracting(true);
    try {
      // Ekstrak program dari versi FINAL setiap biro (versi terakhir)
      const subs = submissions.filter(s => s.status === 'final');
      if (subs.length === 0) { toast.info('Belum ada biro FINAL untuk diekstrak.'); return; }
      let total = 0;
      for (const s of subs) {
        const vr = await api.list('perubahan/versions', { submission_id: s.id });
        const vs = Array.isArray(vr?.data) ? vr.data : [];
        const latest = vs[0];
        if (!latest) continue;
        const r = await api.request('/api/perubahan/programs/extract', { method: 'POST', body: JSON.stringify({ version_id: latest.id }) });
        total += r.programs || 0;
      }
      toast.success(`Ekstraksi selesai: ${total} program/kegiatan dari ${subs.length} biro final`);
      await loadMatriks();
    } catch (err) { toast.error('Gagal ekstraksi: ' + err.message); } finally { setExtracting(false); }
  };

  const resolveConflict = async (c, pilih) => {
    try {
      await api.request(`/api/perubahan/setda/${selectedSetda}/resolve-conflict`, { method: 'POST', body: JSON.stringify({ kode: c.kode, pilih, field: c.field || 'pagu_perubahan', nilai_biro: c.nilai_biro, nilai_acuan: c.nilai_acuan, nama: c.nama }) });
      toast.success(`Keputusan dicatat: pakai ${pilih === 'acuan' ? 'nilai acuan' : 'nilai biro'}`);
      await loadMatriks();
    } catch (err) { toast.error('Gagal: ' + err.message); }
  };


  const loadSubs = () => {
    api.list('perubahan/submissions', { year: parseInt(tahunState) })
      .then(r => setSubmissions(Array.isArray(r?.data) ? r.data : []))
      .catch(() => {});
  };
  useEffect(() => { loadSubs(); }, [tahunState, refreshKey]);

  useEffect(() => {
    api.list('perubahan/setda', { year: parseInt(tahunState), limit: 20 })
      .then(r => {
        const list = Array.isArray(r?.data) ? r.data : [];
        setSetdaList(list);
        setSelectedSetda(prev => prev && list.some(s => s.id === prev) ? prev : (list[0]?.id || ''));
      })
      .catch(() => {});
  }, [tahunState, refreshKey]);

  useEffect(() => {
    if (!selectedSetda) { setDetail(null); setSections([]); setEditContent({}); return; }
    api.get('perubahan/setda', selectedSetda)
      .then(d => {
        setDetail(d);
        const sec = d.sections || [];
        setSections(sec);
        const ec = {};
        sec.forEach(s => { ec[s.id] = s.content || ''; });
        setEditContent(ec);
      })
      .catch(() => { setDetail(null); setSections([]); });
  }, [selectedSetda, refreshKey]);

  const finalCount = submissions.filter(s => s.status === 'final').length;
  const compiledCount = submissions.filter(s => (s.current_version || 0) > 0).length;
  const progress = submissions.length > 0 ? Math.round((finalCount / submissions.length) * 100) : 0;
  const belumFinal = submissions.filter(s => s.status !== 'final');

  const generate = async (regenerate = false) => {
    setGenerating(true);
    try {
      const payload = { year: parseInt(tahunState), mode };
      if (regenerate && detail) payload.setda_id = detail.id;
      const resp = await api.request('/api/perubahan/setda/generate', { method: 'POST', body: JSON.stringify(payload) });
      toast.success(resp.message || 'Draft dibuat');
      const r = await api.list('perubahan/setda', { year: parseInt(tahunState), limit: 20 });
      const list = Array.isArray(r?.data) ? r.data : [];
      setSetdaList(list);
      setSelectedSetda(resp.id || list[0]?.id || '');
    } catch (err) {
      toast.error(err.message);
    } finally { setGenerating(false); }
  };

  const saveSection = async (id) => {
    try {
      await api.update('perubahan/sections', id, { content: editContent[id] || '', status: 'disusun' });
      toast.success('Section disimpan');
      const d = await api.get('perubahan/setda', selectedSetda);
      setSections(d.sections || []);
    } catch (err) { toast.error('Gagal: ' + err.message); }
  };

  const runCheck = async () => {
    if (!selectedSetda) return;
    setChecking(true);
    try {
      const resp = await api.request(`/api/perubahan/setda/${selectedSetda}/pemeriksaan`, { method: 'POST', body: JSON.stringify({}) });
      toast.success(resp.message || 'Pemeriksaan selesai');
      const fr = await api.request(`/api/perubahan/setda/${selectedSetda}/findings`, { method: 'GET' });
      setFindings(Array.isArray(fr?.data) ? fr.data : []);
    } catch (err) { toast.error('Gagal: ' + err.message); } finally { setChecking(false); }
  };

  const approve = async (type) => {
    if (!selectedSetda) return;
    try {
      await api.request(`/api/perubahan/setda/${selectedSetda}/approve`, { method: 'POST', body: JSON.stringify({ type, note: type === 'final' ? 'Ditetapkan Final' : 'Disetujui' }) });
      toast.success(type === 'final' ? 'Renja Perubahan Setda ditetapkan FINAL' : 'Disetujui');
      const r = await api.list('perubahan/setda', { year: parseInt(tahunState), limit: 20 });
      setSetdaList(Array.isArray(r?.data) ? r.data : []);
    } catch (err) { toast.error('Gagal: ' + err.message); }
  };

  const openSources = () => {
    setSourceData(detail?.sources || []);
    setSourceOpen(true);
  };

  const exportSetda = async (type) => {
    if (!detail || sections.length === 0) return;
    setExporting(type);
    try {
      if (type === 'docx') {
        // Export berbasis TEMPLATE resmi template-renja-perubahan-setda.docx
        const { saveAs } = await import('file-saver');
        const JSZip = (await import('jszip')).default;
        const { buildDocxFromTemplate } = await import('@/lib/templateDocx');
        const tplResp = await fetch('/templates/template-renja-perubahan-setda.docx');
        if (!tplResp.ok) throw new Error('Template DOCX tidak ditemukan');
        const zip = await JSZip.loadAsync(await tplResp.arrayBuffer());
        // logo emblem utk sampul (versi hitam utk kertas putih)
        let logoBytes = null;
        try {
          const logoResp = await fetch('/logo-sumbar-emblem-black-v3.png');
          if (logoResp.ok) logoBytes = new Uint8Array(await logoResp.arrayBuffer());
        } catch { /* logo opsional */ }
        const outXml = await buildDocxFromTemplate(zip, sections, { logoBytes });
        zip.file('word/document.xml', outXml);
        const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
        saveAs(blob, `Renja_Perubahan_Setda_${tahunState}.docx`);
      } else if (type === 'xlsx') {
        const XLSX = await import('xlsx');
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
          ['Renja Perubahan Setda', tahunState],
          ['Status', detail.status],
          ['Jumlah Biro Final', detail.jumlah_biro_final],
          [''],
          ['BAB', 'Sub', 'Judul', 'Konten'],
          ...sections.map(s => [s.chapter, s.subchapter, s.judul, s.content || '']),
        ]), 'Struktur');
        // Satu sheet per tabel Permendagri 86/2017 yang ada di konten section
        // (Tabel 2.1–2.4 di BAB II, Tabel 3.1/3.3/3.4 di BAB III)
        sections.forEach(s => {
          const blocks = parseTableBlocks(s.content || '');
          let title = null;
          blocks.forEach(b => {
            if (b.type === 'text') {
              const m = b.lines.join('\n').match(/^(Tabel\s+\d\.\d[^\n]*)$/i);
              if (m) title = m[1].trim();
            } else if (b.type === 'table' && title) {
              const sheetName = title.replace(/^Tabel\s+(\d\.\d).*/i, 'Tabel $1').replace(/[\[\]:*?/\\]/g, '-').slice(0, 31);
              XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(b.rows), sheetName);
              title = null;
            }
          });
        });
        XLSX.writeFile(wb, `Renja_Perubahan_Setda_${tahunState}.xlsx`);
      } else {
        // Export PDF — meniru layout template-renja-perubahan-setda.pdf (sampul resmi + Daftar Isi + BAB)
        const { jsPDF } = await import('jspdf');
        const { default: autoTable } = await import('jspdf-autotable');
        const doc = new jsPDF();
        const statusLabel = detail.status === 'final' ? 'FINAL' : 'DRAFT';
        const W = 210;
        const M = 16;
        const CW = W - M * 2;

        // ── HALAMAN SAMPUL ──
        doc.setFillColor(30, 41, 59);
        doc.rect(0, 0, W, 297, 'F');
        doc.setTextColor(255, 255, 255);
        // Logo Provinsi Sumatera Barat (emblem) di tengah atas
        try {
          const logoResp = await fetch('/logo-sumbar-emblem-white-v3.png');
          if (logoResp.ok) {
            const buf = await logoResp.arrayBuffer();
            const bytes = new Uint8Array(buf);
            let bin = '';
            bytes.forEach(b => { bin += String.fromCharCode(b); });
            doc.addImage('data:image/png;base64,' + btoa(bin), 'PNG', W / 2 - 22, 22, 44, 47);
          }
        } catch { /* logo opsional */ }
        doc.setFont('times', 'bold');
        doc.setFontSize(20);
        doc.text('PEMERINTAH PROVINSI SUMATERA BARAT', W / 2, 90, { align: 'center' });
        doc.setFontSize(16);
        doc.text('SEKRETARIAT DAERAH', W / 2, 100, { align: 'center' });
        doc.setDrawColor(255, 255, 255);
        doc.setLineWidth(0.6);
        doc.line(50, 108, 160, 108);
        doc.setFontSize(22);
        doc.text('DOKUMEN RENCANA KERJA PERUBAHAN', W / 2, 128, { align: 'center' });
        doc.text('(RENJA PERUBAHAN)', W / 2, 140, { align: 'center' });
        doc.setFontSize(14);
        doc.text('SEKRETARIAT DAERAH PROVINSI SUMATERA BARAT', W / 2, 162, { align: 'center' });
        doc.text(`TAHUN ANGGARAN ${tahunState}`, W / 2, 172, { align: 'center' });
        doc.setFont('times', 'normal');
        doc.setFontSize(10);
        doc.text(`STATUS DOKUMEN: ${statusLabel} — VERIFIKASI SIVERENA.ID`, W / 2, 190, { align: 'center' });
        doc.text(`PADANG ${tahunState}`, W / 2, 250, { align: 'center' });

        // ── DAFTAR ISI ──
        doc.addPage();
        let y = 24;
        doc.setTextColor(30, 41, 59);
        doc.setFont('times', 'bold');
        doc.setFontSize(16);
        doc.text('DAFTAR ISI', W / 2, y, { align: 'center' });
        y += 12;
        doc.setFontSize(10);
        let lastChapter = '';
        sections.forEach(s => {
          if (s.chapter !== lastChapter) {
            doc.setFont('times', 'bold');
            doc.text(`BAB ${ROMAN[s.chapter] || s.chapter}`, M, y);
            y += 6;
            lastChapter = s.chapter;
          }
          doc.setFont('times', 'normal');
          doc.text(`${s.subchapter} ${s.judul}`, M + 6, y);
          y += 5;
          if (y > 275) { doc.addPage(); y = 20; }
        });

        // ── ISI BAB ──
        doc.addPage(); // halaman baru agar Daftar Isi tidak bertumpuk
        lastChapter = '';
        y = 24;
        sections.forEach(s => {
          if (s.chapter !== lastChapter) {
            if (y > 60) { doc.addPage(); y = 24; }
            doc.setFillColor(88, 28, 135);
            doc.rect(M, y - 5, CW, 8, 'F');
            doc.setTextColor(255, 255, 255);
            doc.setFont('times', 'bold');
            doc.setFontSize(11);
            doc.text(`BAB ${ROMAN[s.chapter] || s.chapter}`, M + 3, y);
            y += 14;
            lastChapter = s.chapter;
          }
          doc.setTextColor(30, 41, 59);
          doc.setFont('times', 'bold');
          doc.setFontSize(11);
          if (y > 280) { doc.addPage(); y = 20; }
          doc.text(`${s.subchapter} ${s.judul}`, M, y);
          y += 7;
          doc.setFont('times', 'normal');
          doc.setFontSize(9);
          parseTableBlocks(s.content).forEach(b => {
            if (b.type === 'table') {
              autoTable(doc, {
                startY: y,
                head: [b.rows[0]],
                body: b.rows.slice(1),
                theme: 'grid',
                styles: { font: 'times', fontSize: 6.5, cellPadding: 1 },
                headStyles: { fillColor: [88, 28, 135], fontSize: 7, textColor: 255 },
                margin: { left: M, right: M },
              });
              y = doc.lastAutoTable.finalY + 5;
            } else {
              const lines = doc.splitTextToSize(b.lines.join('\n'), CW);
              for (const l of lines) { if (y > 282) { doc.addPage(); y = 20; } doc.setTextColor(30, 41, 59); doc.text(l, M, y); y += 4.6; }
            }
          });
          y += 4;
        });

        // footer halaman
        const pages = doc.getNumberOfPages();
        for (let i = 1; i <= pages; i++) {
          doc.setPage(i);
          if (i === 1) continue; // sampul tanpa footer
          doc.setFontSize(7);
          doc.setTextColor(120, 120, 120);
          doc.text(`SI-VERENA SETDA — Renja Perubahan Setda ${tahunState} (${statusLabel}) | Halaman ${i} dari ${pages}`, W / 2, 290, { align: 'center' });
        }
        doc.save(`Renja_Perubahan_Setda_${tahunState}.pdf`);
      }
      toast.success(`Export ${type.toUpperCase()} berhasil`);
    } catch (err) {
      console.error('[exportSetda]', type, err);
      toast.error(`Gagal export ${type.toUpperCase()}: ${err?.message || err}${err?.stack ? ' — lihat konsol (F12)' : ''}`);
    } finally { setExporting(''); }
  };

  const isFinal = detail?.status === 'final';

  return (
    <div className="space-y-4">
      {/* Status kesiapan */}
      <div className="bg-card border border-border rounded-xl p-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h3 className="text-sm font-semibold flex items-center gap-2"><Layers className="w-4 h-4 text-primary" /> Renja Perubahan Sekretariat Daerah</h3>
            <p className="text-xs text-muted-foreground mt-0.5">{compiledCount} dari {submissions.length || 0} Biro Dikompilasi ({finalCount} Final)</p>
          </div>
          <div className="flex items-center gap-2">
            <TahunSelect value={tahunState} onValueChange={setTahunState} />
            {canCompile && (
              <>
                <Select value={mode} onValueChange={setMode}>
                  <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">DRAFT (boleh belum lengkap)</SelectItem>
                    <SelectItem value="final">FINAL (semua biro harus Final)</SelectItem>
                  </SelectContent>
                </Select>
                <Button onClick={() => generate(false)} disabled={generating || compiledCount === 0} className="bg-purple-600 hover:bg-purple-700">
                  {generating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Sparkles className="w-4 h-4 mr-2" />}
                  {generating ? 'Mengompilasi...' : 'KOMPILASI DRAFT'}
                </Button>
                {detail && (
                  <Button onClick={() => generate(true)} disabled={generating} variant="outline" className="text-purple-700 border-purple-300">
                    {generating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <RefreshCw className="w-4 h-4 mr-2" />}
                    {generating ? 'Memperbarui...' : `PERBARUI DRAFT V${detail.version}`}
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
        <div className="mt-3 h-3 bg-muted rounded-full overflow-hidden">
          <div className="h-full bg-purple-500 rounded-full transition-all" style={{ width: `${progress}%` }} />
        </div>
        {belumFinal.length > 0 && mode === 'final' && (
          <p className="mt-2 text-xs text-amber-600">Biro belum Final: {belumFinal.map(b => b.nama_biro).join(', ')}</p>
        )}
      </div>

      {/* Daftar setda */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs font-medium text-muted-foreground">Pilih draft:</span>
        <Select value={selectedSetda} onValueChange={setSelectedSetda}>
          <SelectTrigger className="w-72"><SelectValue placeholder="Pilih draft..." /></SelectTrigger>
          <SelectContent>
            {setdaList.map(s => <SelectItem key={s.id} value={s.id}>V{s.version} · {s.year} · {s.status}</SelectItem>)}
          </SelectContent>
        </Select>
        {detail && (
          <>
            <Badge variant="outline" className={`text-[10px] ${detail.status === 'final' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-50 text-amber-700'}`}>{detail.status === 'final' ? 'FINAL' : detail.mode === 'draft_konsolidasi' ? 'DRAFT — BELUM LENGKAP' : 'DRAFT'}</Badge>
            <Button size="sm" variant="outline" onClick={openSources}><Search className="w-3.5 h-3.5 mr-1" /> Lihat Sumber</Button>
            {isVerif && <Button size="sm" variant="outline" onClick={() => runCheck()} disabled={checking}>{checking ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Bot className="w-3.5 h-3.5 mr-1" />} Periksa Setda</Button>}
            <Button size="sm" variant="outline" onClick={() => exportSetda('docx')} disabled={!!exporting}><FileText className="w-3.5 h-3.5 mr-1" /> DOCX</Button>
            <Button size="sm" variant="outline" onClick={() => exportSetda('pdf')} disabled={!!exporting}><Download className="w-3.5 h-3.5 mr-1" /> PDF</Button>
            <Button size="sm" variant="outline" onClick={() => exportSetda('xlsx')} disabled={!!exporting}><FileText className="w-3.5 h-3.5 mr-1" /> XLSX</Button>
            {isVerif && !isFinal && (
              <>
                <Button size="sm" variant="outline" className="text-emerald-700 border-emerald-300" onClick={() => approve('approve')} disabled={detail.status === 'disetujui'}><CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Setujui</Button>
                <Button size="sm" className="bg-primary" onClick={() => setFinalOpen(true)} disabled={detail.status !== 'disetujui'}><ShieldCheck className="w-3.5 h-3.5 mr-1" /> Tetapkan Final</Button>
              </>
            )}
            {isFinal && <Badge className="bg-emerald-100 text-emerald-800"><Lock className="w-3 h-3 mr-1" /> Versi Final Terkunci</Badge>}
          </>
        )}
      </div>

      {/* Editor section */}
      {detail && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-1 bg-card border border-border rounded-xl overflow-y-auto max-h-[70vh]">
            <div className="px-4 py-3 border-b border-border bg-muted/30 text-xs font-semibold">Daftar BAB / SubBAB</div>
            <div className="divide-y divide-border">
              {sections.map(s => (
                <button key={s.id} className="w-full text-left px-4 py-2.5 hover:bg-muted/20 text-xs"
                  onClick={() => { const el = document.getElementById('sec-' + s.id); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }}>
                  <span className="font-semibold text-primary">{s.chapter}.{s.subchapter}</span> {s.judul}
                  <span className={`block text-[9px] ${statusColor(s.status)}`}>{statusLabel(s.status)}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="lg:col-span-2 space-y-4">
            {sections.map(s => (
              <div key={s.id} id={'sec-' + s.id} className="bg-card border border-border rounded-xl p-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <p className="text-sm font-semibold">{s.chapter}.{s.subchapter} {s.judul}</p>
                  <Badge variant="outline" className={`text-[9px] ${statusColor(s.status)}`}>{statusLabel(s.status)}</Badge>
                </div>
                {isVerif && !isFinal ? (
                  <>
                    <Textarea rows={4} className="mt-2 text-xs font-mono" value={editContent[s.id] || ''}
                      onChange={e => setEditContent(prev => ({ ...prev, [s.id]: e.target.value }))}
                      placeholder="Data Belum Tersedia" />
                    <Button size="sm" className="mt-2" onClick={() => saveSection(s.id)}><Save className="w-3.5 h-3.5 mr-1" /> Simpan</Button>
                  </>
                ) : (
                  <div className="mt-2 text-xs text-muted-foreground">
                    {parseTableBlocks(s.content).map((b, bi) => b.type === 'table'
                      ? <TableBlock key={bi} rows={b.rows} />
                      : <div key={bi} className="whitespace-pre-wrap">{b.lines.join('\n')}</div>)}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {!selectedSetda && (
        <div className="text-center py-14 text-muted-foreground border-2 border-dashed border-border rounded-xl">
          <Layers className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="text-sm">Renja Perubahan Setda Belum Siap Disusun</p>
          <p className="text-xs mt-1">{compiledCount} dari {submissions.length || 0} Biro telah mengunggah dokumen. Klik "Kompilasi Draft" untuk mulai — biro belum final tetap dikompilasi sebagai draft awal.</p>
        </div>
      )}

      {/* Matriks & Konflik Data */}
      {detail && (
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="text-sm font-semibold flex items-center gap-2"><FileText className="w-4 h-4 text-primary" /> Matriks Renja Perubahan Setda</h3>
            <div className="flex items-center gap-2">
              <Select value={filterMatriks} onValueChange={setFilterMatriks}>
                <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="semua">Semua Biro</SelectItem>
                  {(matriks?.biroNames || []).map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                </SelectContent>
              </Select>
              {canCompile && (
                <Button size="sm" variant="outline" onClick={extractPrograms} disabled={extracting}>
                  {extracting ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 mr-1" />}
                  {extracting ? 'Mengekstrak...' : 'Ekstrak Program (Biro Final)'}
                </Button>
              )}
            </div>
          </div>

          {matriksLoading ? <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div> :
           !matriks ? <p className="text-xs text-muted-foreground text-center py-6">Belum ada data matriks. Klik "Kompilasi Draft" untuk mengekstrak program dari semua biro.</p> : (
            <>
              {/* Total Setda */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {[['Total Pagu Awal', matriks.totalPaguAwal], ['Total Pagu Perubahan', matriks.totalPaguPerubahan], ['Selisih', matriks.totalSelisih], ['Jumlah Baris', matriks.rows.length]].map(([l, v]) => (
                  <div key={l} className="p-3 rounded-lg border border-border text-center">
                    <p className="text-lg font-bold text-primary">{typeof v === 'number' && l.includes('Pagu') ? 'Rp ' + new Intl.NumberFormat('id-ID').format(v || 0) : v}</p>
                    <p className="text-[10px] text-muted-foreground">{l}</p>
                  </div>
                ))}
              </div>

              {/* Total per Biro */}
              <div className="flex items-center gap-2 flex-wrap">
                {Object.entries(matriks.perBiro || {}).map(([b, d]) => (
                  <Badge key={b} variant="outline" className="text-[10px]">{b}: Rp {new Intl.NumberFormat('id-ID').format(d.pagu_perubahan || 0)} ({d.program} prog)</Badge>
                ))}
              </div>

              {/* Konflik Data */}
              {matriks.conflicts && matriks.conflicts.length > 0 && (
                <div className="p-3 rounded-lg border border-red-200 bg-red-50/50">
                  <p className="text-xs font-bold text-red-700 mb-2 flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5" /> KONFLIK DATA ({matriks.conflicts.length})</p>
                  <div className="space-y-1.5">
                    {matriks.conflicts.map((c, i) => (
                      <div key={i} className="flex items-center justify-between flex-wrap gap-2 p-2 rounded-lg border border-red-200 bg-white text-xs">
                        <div>
                          <p className="font-medium">{c.nama} ({c.kode}) <span className="text-muted-foreground">— {fieldLabel(c.field)}</span></p>
                          {c.tipe === 'informasi' ? (
                            <p className="text-muted-foreground">Perbedaan {fieldLabel(c.field).toLowerCase()} antar biro: {c.nama_biro} vs {c.acuan_source || 'biro lain'} (informasi)</p>
                          ) : (
                            <p className="text-muted-foreground">Biro: Rp {new Intl.NumberFormat('id-ID').format(c.nilai_biro)} · {c.nama_biro} vs Rp {new Intl.NumberFormat('id-ID').format(c.nilai_acuan)} · {c.acuan_source || 'sumber lain'}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          {c.keputusan ? (
                            <Badge className="text-[10px] bg-emerald-100 text-emerald-800 border-emerald-200">✓ Diputuskan: pakai {c.keputusan === 'acuan' ? 'nilai acuan' : 'nilai biro'}</Badge>
                          ) : c.tipe === 'angka' ? (
                            <>
                              {isVerif && (
                                <>
                                  <Button size="sm" variant="outline" className="h-6 text-[10px]" onClick={() => resolveConflict(c, 'biro')}>Pakai Nilai Biro</Button>
                                  <Button size="sm" variant="outline" className="h-6 text-[10px]" onClick={() => resolveConflict(c, 'acuan')}>Pakai Nilai Acuan</Button>
                                </>
                              )}
                            </>
                          ) : (
                            <span className="text-[9px] text-muted-foreground">informasi — tidak perlu diputuskan</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tabel matriks */}
              <div className="bg-card border border-border rounded-xl overflow-x-auto">
                <table className="w-full text-xs">
                  <thead><tr className="bg-muted/30 text-left text-muted-foreground border-b border-border">
                    <th className="px-2 py-2 font-medium">Kode</th>
                    <th className="px-2 py-2 font-medium">Program/Kegiatan/Subkegiatan</th>
                    <th className="px-2 py-2 font-medium">Indikator</th>
                    <th className="px-2 py-2 font-medium">Target Awal</th>
                    <th className="px-2 py-2 font-medium">Target Perubahan</th>
                    <th className="px-2 py-2 font-medium text-right">Pagu Awal</th>
                    <th className="px-2 py-2 font-medium text-right">Pagu Perubahan</th>
                    <th className="px-2 py-2 font-medium text-right">+/-</th>
                    <th className="px-2 py-2 font-medium">Biro</th>
                  </tr></thead>
                  <tbody className="divide-y divide-border">
                    {matriks.rows
                      .filter(r => filterMatriks === 'semua' || (r.biro || '').includes(filterMatriks))
                      .map((r, i) => (
                      <tr key={i} className="hover:bg-muted/20">
                        <td className="px-2 py-1.5">{r.kode}</td>
                        <td className="px-2 py-1.5 max-w-[220px]">{r.program}{r.kegiatan ? ' — ' + r.kegiatan : ''}{r.subkegiatan ? ' — ' + r.subkegiatan : ''}</td>
                        <td className="px-2 py-1.5 max-w-[120px] text-muted-foreground">{r.indikator || '-'}</td>
                        <td className="px-2 py-1.5">{r.target_awal || '-'}</td>
                        <td className="px-2 py-1.5">{r.target_perubahan || '-'}</td>
                        <td className="px-2 py-1.5 text-right">{new Intl.NumberFormat('id-ID').format(r.pagu_awal)}</td>
                        <td className="px-2 py-1.5 text-right font-semibold">{new Intl.NumberFormat('id-ID').format(r.pagu_perubahan)}</td>
                        <td className={`px-2 py-1.5 text-right font-bold ${r.selisih >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>{r.selisih >= 0 ? '+' : ''}{new Intl.NumberFormat('id-ID').format(r.selisih)}</td>
                        <td className="px-2 py-1.5">{r.biro}{r.duplikat ? <span className="text-[9px] text-amber-600 ml-1">(multi-biro)</span> : ''}
                          {(() => {
                            const bs = (r.biro || '').split(', ').map(b => matriks?.biroStatus?.[b]).filter(Boolean);
                            const nonFinal = bs.filter(x => x.status !== 'final');
                            if (nonFinal.length) return <span className="block text-[9px] text-amber-600 mt-0.5">⚠ {nonFinal.length} biro belum final</span>;
                            if (bs.length) return <span className="block text-[9px] text-emerald-600 mt-0.5">✓ semua final</span>;
                            return null;
                          })()}
                          {r.sumber && <span className="block text-[9px] text-muted-foreground mt-0.5">Sumber: {r.sumber}</span>}
                          {r.sesuai_acuan !== undefined && (
                            <span className={`block text-[9px] mt-0.5 ${r.sesuai_acuan ? 'text-emerald-600' : 'text-amber-600'}`}>
                              {r.sesuai_acuan ? '✓ sesuai dokumen acuan' : '⚠ belum sesuai dokumen acuan'}
                            </span>
                          )}
                          {r.keputusan && <span className="block text-[9px] text-blue-600 mt-0.5">Keputusan: pakai {r.keputusan.pilih === 'acuan' ? 'nilai acuan' : 'nilai biro'} ({fieldLabel(r.keputusan.field)})</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* Temuan Pemeriksaan Setda (Fase 4) */}
      {detail && findings.length > 0 && (
        <div className="p-3 rounded-lg border border-amber-200 bg-amber-50/50">
          <p className="text-xs font-bold text-amber-800 mb-2 flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5" /> TEMUAN PEMERIKSAAN SETDA ({findings.length})</p>
          <div className="space-y-1.5">
            {findings.map(f => (
              <div key={f.id} className="p-2 rounded-lg border border-amber-200 bg-white text-xs">
                <p className="font-medium">[{String(f.severity || 'minor').toUpperCase()}] {f.item || '-'}{f.chapter ? ` (BAB ${f.chapter})` : ''}</p>
                <p className="text-muted-foreground mt-0.5">{f.description}</p>
                {f.recommendation && <p className="text-blue-700 mt-0.5">Rekomendasi: {f.recommendation}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Dialog sumber */}
      <Dialog open={sourceOpen} onOpenChange={setSourceOpen}>
        <DialogContent className="max-w-lg max-h-[70vh] overflow-y-auto" aria-describedby={undefined}>
          <DialogHeader><DialogTitle>Traceability — Sumber Data</DialogTitle></DialogHeader>
          <div className="space-y-1.5">
            {sourceData.length === 0 && <p className="text-sm text-muted-foreground text-center py-6">Belum ada sumber.</p>}
            {sourceData.map(s => (
              <div key={s.id} className="p-2.5 rounded-lg border border-border text-xs">
                <p className="font-medium">Sumber: {s.source_location || s.nama_biro}</p>
                <p className="text-muted-foreground">Biro: {s.nama_biro} · V{s.version_number} · {s.source_type === 'renja_perubahan_biro_final' ? 'FINAL ✓' : 'DRAFT ⚠ (belum final)'}</p>
                {s.data_value && <p className="text-[10px] text-muted-foreground mt-0.5">{s.data_value}</p>}
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog final */}
      <AlertDialog open={finalOpen} onOpenChange={setFinalOpen}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Tetapkan Renja Perubahan Setda sebagai FINAL?</AlertDialogTitle>
            <AlertDialogDescription>Semua Biro wajib sudah Final. Versi final dikunci dan siap diekspor.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction className="bg-primary" onClick={() => { approve('final'); setFinalOpen(false); }}>Tetapkan Final</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
