import TahunSelect from '@/components/TahunSelect';
import { useAuth } from '@/lib/AuthContext';
import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '@/api/client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { getFileUrl } from '@/lib/utils';
import { 
  FileText, CheckCircle2, AlertTriangle, XCircle, Eye, ArrowRight, 
  ChevronRight, Clock, Star, Download, Save, Undo2, MessageSquare
} from 'lucide-react';
import { format } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { toast } from 'sonner';
import { fmt2, toNumber } from '@/lib/format';
import { invalidateDataViews } from '@/lib/dataSync';
import FilePreviewDialog from '@/components/preview/FilePreviewDialog';

const BIRO_LIST = [
  'Biro Pemerintahan dan Otonomi Daerah',
  'Biro Kesejahteraan Rakyat',
  'Biro Hukum',
  'Biro Pengadaan Barang dan Jasa',
  'Biro Perekonomian',
  'Biro Administrasi Pembangunan',
  'Biro Administrasi Pimpinan',
  'Biro Umum',
  'Biro Organisasi',
];
const SETDA_NAME = 'Sekretariat Daerah / SETDA';

const STATUS_DOK = {
  selesai_diproses: { label: 'Terverifikasi', cls: 'bg-emerald-100 text-emerald-700 border-emerald-200', icon: CheckCircle2 },
  layak_kirim: { label: 'Layak Kirim', cls: 'bg-emerald-100 text-emerald-700 border-emerald-200', icon: CheckCircle2 },
  sudah_dikirim: { label: 'Sudah Dikirim', cls: 'bg-primary/10 text-primary border-primary/20', icon: Star },
  sedang_diperiksa: { label: 'Sedang Diperiksa', cls: 'bg-blue-100 text-blue-700 border-blue-200', icon: Clock },
  diunggah: { label: 'Diunggah', cls: 'bg-slate-100 text-slate-600 border-slate-200', icon: FileText },
  perlu_revisi: { label: 'Perlu Revisi', cls: 'bg-amber-100 text-amber-700 border-amber-200', icon: AlertTriangle },
};

function statusKelayakan(dokumen, skor) {
  if (!dokumen) return { label: 'Belum Upload', cls: 'bg-red-100 text-red-700', icon: XCircle, siap: false };
  const s = skor?.status_final;
  if (s === 'layak_kirim' || s === 'sudah_dikirim') return { label: 'Siap Dikompilasi', cls: 'bg-emerald-100 text-emerald-700', icon: CheckCircle2, siap: true };
  if (s === 'sedang_diperiksa') return { label: 'Sedang Diperiksa', cls: 'bg-blue-100 text-blue-700', icon: Clock, siap: false };
  if (s === 'perlu_revisi') return { label: 'Perlu Revisi', cls: 'bg-amber-100 text-amber-700', icon: AlertTriangle, siap: false };
  return { label: 'Perlu Review', cls: 'bg-amber-100 text-amber-700', icon: AlertTriangle, siap: false };
}

export default function KompilasiRenjaBiro() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [tahun, setTahun] = useState('2027');
  const [selected, setSelected] = useState([]);
  // Verifikasi & review temuan
  const [verifyRow, setVerifyRow] = useState(null);
  const [reviewId, setReviewId] = useState(null);
  const [reviewNote, setReviewNote] = useState('');
  const [reviewOriginal, setReviewOriginal] = useState('');
  const [savingReview, setSavingReview] = useState(false);
  const [preview, setPreview] = useState(null);

  const { data: allDokumenResp } = useQuery({
    queryKey: ['dokumen-renja-kompilasi', tahun],
    queryFn: () => api.list('dokumen', { tahun: parseInt(tahun), limit: 200 }),
  });
  const allDokumen = Array.isArray(allDokumenResp?.data) ? allDokumenResp.data : [];

  const { data: skorListResp } = useQuery({
    queryKey: ['skor-dokumen-kompilasi', tahun],
    queryFn: () => api.list('skor', { tahun: parseInt(tahun) }),
  });
  const skorList = Array.isArray(skorListResp?.data) ? skorListResp.data : [];

  const { data: hasilListResp } = useQuery({
    queryKey: ['hasil-kompilasi', tahun],
    queryFn: () => api.list('pemeriksaan', { tahun: parseInt(tahun) }),
  });
  const hasilList = Array.isArray(hasilListResp?.data) ? hasilListResp.data : [];

  // Ambil dokumen terbaru per biro (prioritas: terverifikasi/layak/final_internal)
  function getLatestDokBiro(namaBiro) {
    const docs = allDokumen
      .filter(d => d.nama_biro === namaBiro && ['renja_biro', 'draft_renja_setda', 'revisi_renja'].includes(d.jenis_dokumen))
      .sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
    const final = docs.find(d => ['selesai_diproses'].includes(d.status_upload));
    return final || docs[0] || null;
  }

  function getSkor(namaBiro) {
    return skorList.find(s => s.nama_biro === namaBiro) || null;
  }

  function getCatatanBelumSelesai(namaBiro) {
    return hasilList.filter(h => h.nama_biro === namaBiro && h.status === 'perlu_perbaikan').length;
  }

  const allBiros = [...BIRO_LIST, SETDA_NAME];
  const rows = allBiros.map(nama => {
    const dok = getLatestDokBiro(nama);
    const skor = getSkor(nama);
    const kel = statusKelayakan(dok, skor);
    const catatan = getCatatanBelumSelesai(nama);
    return { nama, dok, skor, kel, catatan };
  });

  const siapCount = rows.filter(r => r.kel.siap).length;

  // ── Verifikasi & review ──────────────────────────────────────────
  const temuanBiro = verifyRow
    ? hasilList.filter(h => h.nama_biro === verifyRow.nama)
    : [];

  const perluDireview = (h) => ['perlu_review_manual', 'perlu_perbaikan', 'tidak_sesuai', 'tidak_ditemukan'].includes(h.status);

  const openVerify = (row) => {
    setVerifyRow(row);
    setReviewId(null);
    setReviewNote('');
    setReviewOriginal('');
  };

  const bukaReview = (h) => {
    setReviewId(h.id);
    setReviewNote(h.catatan_verifikator || '');
    setReviewOriginal(h.catatan_verifikator || '');
  };

  const simpanReview = async () => {
    const item = temuanBiro.find(h => h.id === reviewId);
    if (!item) return;
    setSavingReview(true);
    try {
      await api.update('pemeriksaan', item.id, {
        catatan_verifikator: reviewNote.trim() || null,
        status_validasi: 'divalidasi',
        divalidasi_oleh: user?.full_name || user?.email || null,
      });
      invalidateDataViews(qc);
      qc.invalidateQueries({ queryKey: ['hasil-kompilasi'] });
      toast.success('Catatan review disimpan');
      setReviewId(null);
      setReviewNote('');
      setReviewOriginal('');
    } catch (err) {
      toast.error('Gagal menyimpan review: ' + err.message);
    } finally {
      setSavingReview(false);
    }
  };

  const undoReview = () => setReviewNote(reviewOriginal);
  const batalkanReview = () => { setReviewId(null); setReviewNote(''); setReviewOriginal(''); };

  const unduhDokumen = async (dok) => {
    if (!dok?.file_url) return;
    try {
      const res = await fetch(getFileUrl(dok.file_url));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const { saveAs } = await import('file-saver');
      saveAs(blob, dok.nama_file || 'dokumen-renja');
    } catch (err) {
      toast.error('Gagal mengunduh dokumen: ' + err.message);
    }
  };

  const toggleSelect = (nama) => {
    setSelected(prev => prev.includes(nama) ? prev.filter(n => n !== nama) : [...prev, nama]);
  };
  const selectAll = () => setSelected(rows.filter(r => r.kel.siap).map(r => r.nama));

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold">Kompilasi Renja 9 Biro</h1>
          <p className="text-sm text-muted-foreground mt-1">Status dokumen terakhir setiap biro untuk tahun {tahun}</p>
        </div>
        <div className="flex items-center gap-2">
          <TahunSelect value={tahun} onValueChange={setTahun} />
          <Link to="/penyusunan/validasi">
            <Button disabled={siapCount === 0}>
              Lanjut Validasi <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </Link>
        </div>
      </div>

      {/* Ringkasan */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total Unit', val: rows.length, cls: 'text-primary' },
          { label: 'Siap Dikompilasi', val: siapCount, cls: 'text-emerald-600' },
          { label: 'Perlu Review', val: rows.filter(r => !r.kel.siap && r.dok).length, cls: 'text-amber-600' },
          { label: 'Belum Upload', val: rows.filter(r => !r.dok).length, cls: 'text-red-600' },
        ].map(({ label, val, cls }) => (
          <div key={label} className="bg-card border border-border rounded-xl p-4 text-center">
            <p className={`text-2xl font-display font-bold ${cls}`}>{val}</p>
            <p className="text-xs text-muted-foreground mt-1">{label}</p>
          </div>
        ))}
      </div>

      {/* Tabel */}
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="px-5 py-3 border-b border-border flex items-center justify-between">
          <h3 className="text-sm font-semibold">Daftar Unit dan Status Dokumen</h3>
          <button onClick={selectAll} className="text-xs text-primary hover:underline">
            Pilih semua yang siap
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/30 text-xs text-muted-foreground">
                <th className="px-4 py-2.5 text-left w-8"></th>
                <th className="px-4 py-2.5 text-left">Nama Unit</th>
                <th className="px-4 py-2.5 text-center">Tahun</th>
                <th className="px-4 py-2.5 text-center">Upload Terakhir</th>
                <th className="px-4 py-2.5 text-center">Skor</th>
                <th className="px-4 py-2.5 text-center">Catatan Terbuka</th>
                <th className="px-4 py-2.5 text-center">Kelayakan</th>
                <th className="px-4 py-2.5 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map(({ nama, dok, skor, kel, catatan }) => {
                const KelIcon = kel.icon;
                const isSetda = nama === SETDA_NAME;
                return (
                  <tr key={nama} className={`hover:bg-muted/20 ${selected.includes(nama) ? 'bg-primary/5' : ''}`}>
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selected.includes(nama)}
                        onChange={() => toggleSelect(nama)}
                        className="rounded"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${isSetda ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>
                          {isSetda ? 'SETDA' : 'BIRO'}
                        </span>
                        <span className="font-medium text-sm">{nama.replace(/^Biro\s+/i, '')}</span>
                      </div>
                      {!dok && (
                        <p className="text-xs text-red-500 mt-0.5 flex items-center gap-1">
                          <XCircle className="w-3 h-3" /> Belum ada dokumen
                        </p>
                      )}
                      {dok && !kel.siap && (
                        <p className="text-xs text-amber-600 mt-0.5">
                          ⚠ Belum tervalidasi, perlu review sebelum digunakan
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center text-muted-foreground">{dok?.periode_tahun || '—'}</td>
                    <td className="px-4 py-3 text-center text-xs text-muted-foreground">
                      {dok?.created_date ? format(new Date(dok.created_date), 'd MMM yyyy', { locale: idLocale }) : '—'}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {skor?.skor_total != null ? (
                        <span className={`font-bold text-base tabular-nums ${toNumber(skor.skor_total) >= 75 ? 'text-emerald-600' : toNumber(skor.skor_total) >= 60 ? 'text-blue-600' : 'text-amber-600'}`}>
                          {fmt2(skor.skor_total)}
                        </span>
                      ) : '—'}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {catatan > 0 ? (
                        <span className="text-xs font-semibold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">{catatan} catatan</span>
                      ) : (
                        <span className="text-xs text-emerald-600">Bersih</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${kel.cls}`}>
                        <KelIcon className="w-3 h-3" /> {kel.label}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-1">
                        {dok?.file_url && (
                          <>
                            <Button
                              size="sm" variant="ghost" className="h-7 w-7 p-0"
                              title="Pratinjau dokumen (tanpa pindah halaman)"
                              onClick={() => setPreview(dok)}
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              size="sm" variant="ghost" className="h-7 w-7 p-0"
                              title="Unduh dokumen"
                              onClick={() => unduhDokumen(dok)}
                            >
                              <Download className="w-3.5 h-3.5" />
                            </Button>
                          </>
                        )}
                        <Button
                          size="sm" variant="ghost"
                          className="h-7 text-xs gap-1"
                          title="Buka verifikasi dokumen"
                          onClick={() => openVerify({ nama, dok, skor, kel, catatan })}
                        >
                          <FileText className="w-3 h-3" /> Verifikasi
                        </Button>
                        {catatan > 0 && (
                          <Button
                            size="sm" variant="ghost"
                            className="h-7 text-xs gap-1 text-amber-700"
                            title="Item yang perlu direview"
                            onClick={() => openVerify({ nama, dok, skor, kel, catatan })}
                          >
                            <MessageSquare className="w-3 h-3" /> Perlu Direview
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {selected.length > 0 && (
        <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 flex items-center justify-between">
          <p className="text-sm font-medium text-primary">{selected.length} unit dipilih sebagai sumber Draft Renja Setda</p>
          <Link to={`/penyusunan/validasi?tahun=${tahun}`}>
            <Button size="sm">
              Lanjut Validasi Data <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          </Link>
        </div>
      )}

              {/* Dialog Verifikasi & Review ─────────────────────────── */}
      <Dialog open={!!verifyRow} onOpenChange={(open) => { if (!open) { setVerifyRow(null); setReviewId(null); } }}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>Verifikasi — {verifyRow?.nama?.replace(/^Biro\s+/i, '')}</DialogTitle>
          </DialogHeader>

          {verifyRow && (
            <div className="space-y-4">
              {/* Ringkasan */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="p-2.5 rounded-lg border border-border text-center">
                  <p className="text-muted-foreground">Skor</p>
                  <p className="font-bold text-base tabular-nums">{verifyRow.skor?.skor_total != null ? fmt2(verifyRow.skor.skor_total) : '—'}</p>
                </div>
                <div className="p-2.5 rounded-lg border border-border text-center">
                  <p className="text-muted-foreground">Kelayakan</p>
                  <p className="font-semibold">{verifyRow.kel?.label || '—'}</p>
                </div>
                <div className="p-2.5 rounded-lg border border-border text-center">
                  <p className="text-muted-foreground">Temuan</p>
                  <p className="font-semibold">{temuanBiro.length}</p>
                </div>
                <div className="p-2.5 rounded-lg border border-border text-center">
                  <p className="text-muted-foreground">Perlu Review</p>
                  <p className="font-semibold text-amber-600">{temuanBiro.filter(perluDireview).length}</p>
                </div>
              </div>

              {verifyRow.dok?.file_url && (
                <div className="flex items-center gap-2 flex-wrap">
                  <a href={getFileUrl(verifyRow.dok.file_url)} target="_blank" rel="noopener noreferrer">
                    <Button size="sm" variant="outline" className="gap-1 text-xs"><Eye className="w-3.5 h-3.5" /> Buka Dokumen</Button>
                  </a>
                  <Button size="sm" variant="outline" className="gap-1 text-xs" onClick={() => unduhDokumen(verifyRow.dok)}>
                    <Download className="w-3.5 h-3.5" /> Unduh
                  </Button>
                  <span className="text-xs text-muted-foreground truncate">{verifyRow.dok.nama_file}</span>
                </div>
              )}

              {/* Daftar temuan */}
              {temuanBiro.length === 0 ? (
                <div className="text-center py-10 text-sm text-muted-foreground border-2 border-dashed border-border rounded-xl">
                  Belum ada temuan pemeriksaan untuk unit ini.
                </div>
              ) : (
                <div className="space-y-2">
                  {temuanBiro.map((h) => {
                    const aktif = reviewId === h.id;
                    const butuhReview = perluDireview(h);
                    return (
                      <div key={h.id} className={`rounded-lg border p-3 ${aktif ? 'border-primary/40 bg-primary/5' : 'border-border'}`}>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-medium">{h.item_pemeriksaan || h.kategori || 'Temuan'}</p>
                            {h.catatan_otomatis && <p className="text-xs text-muted-foreground mt-0.5">{h.catatan_otomatis}</p>}
                            {h.catatan_verifikator && (
                              <p className="text-xs text-primary mt-1">Catatan verifikator: {h.catatan_verifikator}</p>
                            )}
                          </div>
                          <Badge variant="outline" className="text-[10px] whitespace-nowrap">
                            {h.status === 'perlu_review_manual' ? 'Perlu Direview' : (h.status || '-')}
                          </Badge>
                        </div>

                        <div className="mt-2 flex items-center gap-2">
                          <Button
                            size="sm" variant="outline"
                            className="h-7 text-xs gap-1"
                            onClick={() => (aktif ? batalkanReview() : bukaReview(h))}
                          >
                            <MessageSquare className="w-3 h-3" />
                            {aktif ? 'Tutup Review' : (butuhReview ? 'Perlu Direview' : 'Beri Catatan')}
                          </Button>
                        </div>

                        {/* Kolom review */}
                        {aktif && (
                          <div className="mt-2 space-y-2">
                            <Textarea
                              value={reviewNote}
                              onChange={(e) => setReviewNote(e.target.value)}
                              rows={3}
                              placeholder="Tulis hasil review / catatan verifikator..."
                              className="text-xs"
                            />
                            <div className="flex items-center gap-2 flex-wrap">
                              <Button size="sm" className="h-7 text-xs gap-1" onClick={simpanReview} disabled={savingReview}>
                                {savingReview ? null : <Save className="w-3 h-3" />} Simpan
                              </Button>
                              <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={undoReview} disabled={savingReview}>
                                <Undo2 className="w-3 h-3" /> Undo
                              </Button>
                              <Button size="sm" variant="ghost" className="h-7 text-xs gap-1" onClick={batalkanReview} disabled={savingReview}>
                                <XCircle className="w-3 h-3" /> Batalkan
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <FilePreviewDialog
        open={!!preview}
        onClose={() => setPreview(null)}
        fileUrl={preview?.file_url}
        namaFile={preview?.nama_file}
        onDownload={preview ? () => unduhDokumen(preview) : undefined}
      />
    </div>
  );
}