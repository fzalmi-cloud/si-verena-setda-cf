import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Download, FileText, Table2, Loader2, ChevronLeft, CheckCircle2, Trash2, AlertTriangle, CalendarDays, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { exportRenjaDOCX, exportRenjaXLSX, formatTanggalID, normalizeBabList } from './exportRenjaSetda';
import { invalidateDataViews } from '@/lib/dataSync';

export default function ExportDokumen() {
  const queryClient = useQueryClient();
  const [selectedDraftId, setSelectedDraftId] = useState('');
  const [exporting, setExporting] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const { data: draftListResp, refetch: refetchDraftList } = useQuery({
    queryKey: ['draft-renja-list'],
    queryFn: () => api.list('draft', { limit: 50 }),
  });
  const draftList = Array.isArray(draftListResp?.data) ? draftListResp.data : [];

  const selectedDraft = draftList.find(d => d.id === selectedDraftId) || draftList[0];

  const { data: babListResp, refetch: refetchBab } = useQuery({
    queryKey: ['draft-bab-export', selectedDraft?.id],
    queryFn: () => api.list(`draft/${selectedDraft.id}/bab`),
    enabled: !!selectedDraft?.id,
  });
  const babList = useMemo(() => normalizeBabList(babListResp?.data), [babListResp]);
  const jumlahBabUtama = babList.filter(b => /^\d+$/.test(b.nomor_bab)).length;
  const isiKosong = jumlahBabUtama === 0;

  const daftarTanggal = useMemo(
    () => draftList.map(d => ({ id: d.id, tanggal: formatTanggalID(d.generated_at || d.created_at, '-') })),
    [draftList],
  );

  const handleExportDOCX = async () => {
    if (!selectedDraft) return;
    setExporting('docx');
    try {
      await exportRenjaDOCX({ draft: selectedDraft, babList });
      toast.success(isiKosong
        ? 'Dokumen diekspor dengan kerangka Permendagri (draft belum memiliki isi BAB).'
        : 'Dokumen Renja berhasil diekspor');
    } catch (err) {
      toast.error('Gagal export DOCX: ' + (err?.message || err));
      console.error('[exportRenjaDOCX]', err);
    } finally {
      setExporting('');
    }
  };

  const handleExportXLSX = async (mode) => {
    if (!selectedDraft) return;
    setExporting(mode);
    try {
      await exportRenjaXLSX({ draft: selectedDraft, babList, mode });
      toast.success('XLSX berhasil diekspor');
    } catch (err) {
      toast.error('Gagal export XLSX: ' + (err?.message || err));
      console.error('[exportRenjaXLSX]', err);
    } finally {
      setExporting('');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete('draftrenjasetda', deleteTarget.id);
      invalidateDataViews(queryClient);
      queryClient.invalidateQueries({ queryKey: ['draft-renja-list'] });
      await refetchDraftList();
      toast.success('Draft dihapus');
      if (selectedDraft?.id === deleteTarget.id) setSelectedDraftId('');
      setDeleteTarget(null);
    } catch (err) {
      toast.error('Gagal menghapus draft: ' + err.message);
    } finally {
      setDeleting(false);
    }
  };

  const exportOptions = [
    { id: 'docx', label: 'Dokumen Renja Lengkap (DOCX)', desc: 'Sampul bertanggal, daftar isi, seluruh BAB, dan tabel Permendagri', icon: FileText, color: 'border-blue-200 bg-blue-50 text-blue-700', action: handleExportDOCX },
    { id: 'pdf', label: 'Dokumen PDF', desc: 'Cetak/simpan PDF melalui dialog print browser', icon: FileText, color: 'border-red-200 bg-red-50 text-red-700', action: () => { toast.info('Membuka dialog print...'); window.print(); } },
    { id: 'rekap', label: 'Rekap BAB (XLSX)', desc: 'Daftar BAB/SubBAB, status, sumber data, dan catatan', icon: Table2, color: 'border-emerald-200 bg-emerald-50 text-emerald-700', action: () => handleExportXLSX('rekap') },
    { id: 'tabel', label: 'Tabel Permendagri (XLSX)', desc: 'Semua tabel dari tiap BAB dalam bentuk baris data', icon: Table2, color: 'border-indigo-200 bg-indigo-50 text-indigo-700', action: () => handleExportXLSX('tabel') },
    { id: 'info', label: 'Info Draft (XLSX)', desc: 'Metadata draft, tanggal, versi, dan daftar biro', icon: Table2, color: 'border-amber-200 bg-amber-50 text-amber-700', action: () => handleExportXLSX('info') },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link to="/penyusunan">
          <Button variant="ghost" size="icon" className="h-8 w-8"><ChevronLeft className="w-4 h-4" /></Button>
        </Link>
        <div>
          <h1 className="text-2xl font-display font-bold">Export Dokumen</h1>
          <p className="text-sm text-muted-foreground">Export draft Renja Setda ke Word, PDF, dan Excel</p>
        </div>
      </div>

      {/* Pilih draft + hapus */}
      <div className="bg-card border border-border rounded-xl p-5 space-y-3">
        <label className="text-sm font-semibold">Pilih Draft yang Akan Diekspor</label>
        {draftList.length > 0 ? (
          <>
            <div className="flex items-center gap-2">
              <div className="flex-1 min-w-0">
                <Select value={selectedDraftId || draftList[0]?.id} onValueChange={setSelectedDraftId}>
                  <SelectTrigger><SelectValue placeholder="Pilih draft..." /></SelectTrigger>
                  <SelectContent>
                    {draftList.map(d => {
                      const tgl = daftarTanggal.find(x => x.id === d.id)?.tanggal;
                      return (
                        <SelectItem key={d.id} value={d.id}>
                          v{d.versi} — {tgl} — {d.status}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>
              <Button
                variant="outline" size="icon"
                className="text-destructive hover:bg-destructive/10 flex-shrink-0"
                title="Hapus draft ini"
                disabled={!selectedDraft}
                onClick={() => setDeleteTarget(selectedDraft)}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
              <Button
                variant="outline" size="icon" title="Muat ulang daftar"
                onClick={async () => { await refetchDraftList(); await refetchBab(); toast.success('Daftar dimuat ulang'); }}
              >
                <RefreshCw className="w-4 h-4" />
              </Button>
            </div>

            {selectedDraft && (
              <div className="text-xs text-muted-foreground bg-muted/30 rounded-lg p-3 grid grid-cols-2 gap-y-1">
                <p className="col-span-2 font-medium text-foreground truncate">{selectedDraft.judul}</p>
                <p className="flex items-center gap-1">
                  <CalendarDays className="w-3 h-3" /> Tanggal: <span className="font-medium">{formatTanggalID(selectedDraft.generated_at || selectedDraft.created_at)}</span>
                </p>
                <p>Status: <span className="font-medium">{selectedDraft.status}</span></p>
                <p>Versi: <span className="font-medium">v{selectedDraft.versi}</span></p>
                <p>Biro: <span className="font-medium">{selectedDraft.jumlah_biro ?? '-'}</span></p>
                <p className="col-span-2">
                  Isi dokumen: <span className="font-medium">{isiKosong ? 'kerangka Permendagri (belum ada isi BAB)' : `${jumlahBabUtama} BAB + ${babList.length - jumlahBabUtama} sub-bab`}</span>
                </p>
                {selectedDraft.status !== 'final' && (
                  <p className="col-span-2 text-amber-600">⚠ Draft belum final. Disarankan finalisasi di Editor sebelum export resmi.</p>
                )}
              </div>
            )}

            {isiKosong && (
              <div className="flex items-start gap-2 text-xs bg-amber-50 border border-amber-200 text-amber-800 rounded-lg p-3">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <p>
                  Draft ini belum memiliki isi BAB (kemungkinan dibuat saat fitur generate masih bermasalah).
                  Export tetap akan menghasilkan dokumen lengkap dengan <strong>kerangka Permendagri dan tabel kosong</strong>.
                  Untuk isi otomatis, buat draft baru di <Link to="/penyusunan/generate" className="underline font-medium">Generate Draft</Link>, atau hapus draft ini.
                </p>
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-8 text-muted-foreground text-sm">
            Belum ada draft. <Link to="/penyusunan/generate" className="text-primary hover:underline">Buat draft terlebih dahulu</Link>
          </div>
        )}
      </div>

      {/* Opsi export */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {exportOptions.map(opt => {
          const Icon = opt.icon;
          return (
            <div key={opt.id} className={`rounded-xl border p-4 ${opt.color}`}>
              <div className="flex items-start gap-3">
                <Icon className="w-5 h-5 mt-0.5 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm">{opt.label}</p>
                  <p className="text-xs opacity-70 mt-0.5">{opt.desc}</p>
                  <Button
                    size="sm" variant="outline"
                    className="mt-3 gap-1 text-xs"
                    disabled={!selectedDraft || exporting === opt.id}
                    onClick={opt.action}
                  >
                    {exporting === opt.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                    {exporting === opt.id ? 'Mengekspor...' : 'Download'}
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {selectedDraft?.status === 'final' && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center gap-3 text-emerald-700">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
          <p className="text-sm font-medium">Draft ini sudah berstatus Final dan siap diekspor sebagai dokumen resmi.</p>
        </div>
      )}

      {/* Konfirmasi hapus */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus draft ini?</AlertDialogTitle>
            <AlertDialogDescription>
              Draft <strong>{deleteTarget?.judul}</strong> (v{deleteTarget?.versi}, {formatTanggalID(deleteTarget?.generated_at || deleteTarget?.created_at, '-')}) akan dihapus
              beserta seluruh BAB dan rekapnya. Tindakan ini tidak dapat dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Batal</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive hover:bg-destructive/90" onClick={handleDelete} disabled={deleting}>
              {deleting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Trash2 className="w-4 h-4 mr-2" />}
              Hapus Draft
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
