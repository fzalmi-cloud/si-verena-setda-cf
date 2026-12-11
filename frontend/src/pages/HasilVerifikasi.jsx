import TahunSelect from '@/components/TahunSelect';
import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/AuthContext';
import { api } from '@/api/client';
import { filterBiroByRole, getSingleBiroForRole, isRestrictedRole } from '@/lib/roleAccess';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CHECKLIST_ITEMS, KATEGORI_LABELS, STATUS_LABELS } from '@/lib/pemeriksaanRules';
import ScoreGauge from '@/components/dashboard/ScoreGauge';
import ChecklistSection from '@/components/pemeriksaan/ChecklistSection';
import PerbandinganRevisi from '@/components/pemeriksaan/PerbandinganRevisi';
import { FileSearch, Printer, GitCompare, Sheet, FileText } from 'lucide-react';
import { calculateScore } from '@/lib/pemeriksaanRules';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { SETDA_NAME } from '@/pages/UploadRenja';
import LaporanPDFGenerator from '@/components/laporan/LaporanPDFGenerator';
import { exportVerifikasiExcel } from '@/components/laporan/ExportExcel';
import { exportVerifikasiWord } from '@/components/laporan/ExportWord';
import { useQueryClient } from '@tanstack/react-query';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { invalidateDataViews } from '@/lib/dataSync';
import { toast } from 'sonner';

export default function HasilVerifikasi({ tahun: tahunProp, onTahunChange }) {
  const { user, access, hasPermission } = useAuth();
  const role = user?.role;
  const qc = useQueryClient();
  const urlParams = new URLSearchParams(window.location.search);
  const [selectedBiro, setSelectedBiro] = useState(urlParams.get('biro') || getSingleBiroForRole(role, access) || '');
  const [tahunLokal, setTahunLokal] = useState('2027');
  const tahun = tahunProp ?? tahunLokal;
  const setTahun = onTahunChange ?? setTahunLokal;

  // ── Edit temuan / kelengkapan dokumen pendukung (khusus verifikator) ──
  const bolehEdit = hasPermission('verification.manage');
  const [tabAktif, setTabAktif] = useState('detail');
  const [filterReview, setFilterReview] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [editStatus, setEditStatus] = useState('perlu_review_manual');
  const [editNote, setEditNote] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const { data: allBiroResp } = useQuery({
    queryKey: ['biro-list'],
    queryFn: () => api.list("biro"),
  });
  const allBiroList = Array.isArray(allBiroResp?.data) ? allBiroResp.data : [];
  const biroList = filterBiroByRole(role, allBiroList, access);

  const { data: resultsResp } = useQuery({
    queryKey: ['hasil-read', selectedBiro, tahun],
    queryFn: () => selectedBiro
      ? api.list('pemeriksaan', { nama_biro: selectedBiro, tahun: parseInt(tahun), limit: 200 })
      : { data: [] },
    enabled: !!selectedBiro,
  });
  const results = Array.isArray(resultsResp?.data) ? resultsResp.data : [];

  // Semua riwayat (termasuk duplikat per item) untuk perbandingan revisi
  const { data: allResultsResp } = useQuery({
    queryKey: ['hasil-all', selectedBiro, tahun],
    queryFn: () => selectedBiro
      ? api.list('pemeriksaan', { nama_biro: selectedBiro, tahun: parseInt(tahun), limit: 500 })
      : { data: [] },
    enabled: !!selectedBiro,
  });
  const allResults = Array.isArray(allResultsResp?.data) ? allResultsResp.data : [];

  const { data: skorDataResp } = useQuery({
    queryKey: ['skor-read', selectedBiro, tahun],
    queryFn: () => selectedBiro
      ? api.list('skor', { nama_biro: selectedBiro, tahun: parseInt(tahun) })
      : { data: [] },
    enabled: !!selectedBiro,
  });
  const skorData = Array.isArray(skorDataResp?.data) ? skorDataResp.data : [];

  const skorDb = skorData[0];

  // Deduplikasi: ambil hanya record terbaru per (kategori + item_pemeriksaan)
  // results sudah diurutkan -created_date, jadi cukup ambil yang pertama muncul per kombinasi
  const latestResults = React.useMemo(() => {
    const seen = new Set();
    return results.filter(r => {
      const key = `${r.kategori}||${r.item_pemeriksaan}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [results]);

  // Hitung skor live dari latestResults agar selalu sinkron dengan Pemeriksaan Detail
  const liveScores = useMemo(() => calculateScore(latestResults), [latestResults]);
  const skor = latestResults.length > 0 ? {
    ...liveScores,
    status_final: skorDb?.status_final,
  } : skorDb;

  const getStatusSummary = () => {
    const summary = {};
    Object.keys(STATUS_LABELS).forEach(s => {
      summary[s] = latestResults.filter(r => r.status === s).length;
    });
    return summary;
  };
  const summary = getStatusSummary();

  // Buka editor untuk satu item checklist (kelengkapan dokumen pendukung).
  const bukaEdit = (kategori, item) => {
    const res = latestResults.find(r => r.item_pemeriksaan === item.item && r.kategori === kategori);
    setEditItem({ kategori, item, resultId: res?.id || null });
    setEditStatus(res?.status || 'perlu_review_manual');
    setEditNote(res?.catatan_verifikator || '');
  };

  const simpanEdit = async () => {
    if (!editItem) return;
    setSavingEdit(true);
    try {
      const payload = {
        nama_biro: selectedBiro,
        periode_tahun: parseInt(tahun),
        kategori: editItem.kategori,
        item_pemeriksaan: editItem.item.item,
        status: editStatus,
        catatan_verifikator: editNote.trim() || null,
        status_validasi: 'divalidasi',
        divalidasi_oleh: user?.full_name || user?.email || null,
      };
      if (editItem.resultId) await api.update('pemeriksaan', editItem.resultId, payload);
      else await api.create('pemeriksaan', payload);

      invalidateDataViews(qc);
      qc.invalidateQueries({ queryKey: ['hasil-read'] });
      qc.invalidateQueries({ queryKey: ['hasil-all'] });
      qc.invalidateQueries({ queryKey: ['skor-read'] });
      toast.success('Kelengkapan dokumen pendukung diperbarui');
      setEditItem(null);
    } catch (err) {
      toast.error('Gagal menyimpan: ' + err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  const itemPerluReview = (kategori, item) =>
    latestResults.find(r => r.kategori === kategori && r.item_pemeriksaan === item.item)?.status === 'perlu_review_manual';

  const jumlahPerluReview = Object.entries(CHECKLIST_ITEMS).reduce(
    (n, [kategori, items]) => n + items.filter(it => itemPerluReview(kategori, it)).length,
    0,
  );

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold">Hasil Verifikasi</h1>
          <p className="text-sm text-muted-foreground mt-1">Laporan hasil pra-verifikasi dokumen Renja</p>
        </div>
        {latestResults.length > 0 && (
          <div className="flex items-center gap-2">
            <LaporanPDFGenerator
              selectedBiro={selectedBiro}
              tahun={tahun}
              skor={skor}
              results={latestResults}
              summary={summary}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => exportVerifikasiExcel({ selectedBiro, tahun, skor, results: latestResults })}
            >
              <Sheet className="w-4 h-4 mr-2" /> Export Excel
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => exportVerifikasiWord({ selectedBiro, tahun, skor, results: latestResults })}
            >
              <FileText className="w-4 h-4 mr-2" /> Export Word
            </Button>
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="w-4 h-4 mr-2" /> Cetak
            </Button>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex items-end gap-4 bg-card rounded-xl border border-border p-4">
        <div className="flex-1 max-w-xs">
          <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Biro / Unit</label>
          <Select value={selectedBiro} onValueChange={setSelectedBiro}>
            <SelectTrigger><SelectValue placeholder="Pilih biro/unit" /></SelectTrigger>
            <SelectContent>
              {biroList.map(b => (
                <SelectItem key={b.id} value={b.nama_biro}>{b.nama_biro}</SelectItem>
              ))}
              {!isRestrictedRole(role, access) && <SelectItem value={SETDA_NAME}>{SETDA_NAME}</SelectItem>}
            </SelectContent>
          </Select>
        </div>
        <div className="w-32">
          <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Tahun</label>
          <TahunSelect value={tahun} onValueChange={setTahun} />
        </div>
      </div>

      {latestResults.length > 0 && (
        <>
          {/* Score overview */}
          <div className="bg-card rounded-xl border border-border p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-lg font-display font-bold">{selectedBiro}</h2>
                <p className="text-sm text-muted-foreground">Renja Tahun {tahun}</p>
              </div>
              <Badge variant="outline" className={cn("text-sm px-3 py-1",
                liveScores.skor_total >= 90 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                liveScores.skor_total >= 75 ? 'bg-blue-50 text-blue-700 border-blue-200' :
                liveScores.skor_total >= 60 ? 'bg-amber-50 text-amber-700 border-amber-200' :
                'bg-red-50 text-red-700 border-red-200'
              )}>
                {liveScores.level_kesiapan?.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
              </Badge>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-4">
              <ScoreGauge score={liveScores.skor_total || 0} label="Total" />
              <ScoreGauge score={liveScores.skor_kelengkapan || 0} size="sm" label="Kelengkapan" />
              <ScoreGauge score={liveScores.skor_sistematika || 0} size="sm" label="Sistematika" />
              <ScoreGauge score={liveScores.skor_tabel || 0} size="sm" label="Tabel" />
              <ScoreGauge score={liveScores.skor_matriks || 0} size="sm" label="Matriks" />
              <ScoreGauge score={liveScores.skor_konsistensi || 0} size="sm" label="Konsistensi" />
              <ScoreGauge score={liveScores.skor_substansi || 0} size="sm" label="Substansi" />
              <div className="flex flex-col items-center justify-center">
                <div className="text-center">
                  <p className="text-xs text-muted-foreground mb-1">Ringkasan</p>
                  <div className="space-y-0.5 text-[10px]">
                    <p className="text-emerald-600">✓ Sesuai: {summary.sesuai}</p>
                    <p className="text-amber-600">⚠ Perbaikan: {summary.perlu_perbaikan}</p>
                    <p className="text-red-600">✗ Tidak ada: {summary.tidak_ditemukan}</p>
                    <button
                      type="button"
                      onClick={() => { setTabAktif('detail'); setFilterReview(true); }}
                      className={`text-left hover:underline ${jumlahPerluReview > 0 ? 'text-blue-600 font-semibold' : 'text-blue-600'}`}
                      title="Tampilkan item Perlu Review Manual"
                    >
                      ◎ Perlu Review Manual: {summary.perlu_review_manual} {jumlahPerluReview > 0 ? '›' : ''}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Tabs: Detail & Perbandingan */}
          <Tabs value={tabAktif} onValueChange={setTabAktif}>
            <TabsList className="bg-muted/50 rounded-xl p-1">
              <TabsTrigger value="detail" className="text-xs px-4 py-1.5 data-[state=active]:bg-card">
                Detail Temuan
              </TabsTrigger>
              <TabsTrigger value="perbandingan" className="text-xs px-4 py-1.5 data-[state=active]:bg-card flex items-center gap-1.5">
                <GitCompare className="w-3 h-3" /> Perbandingan Revisi
              </TabsTrigger>
            </TabsList>

            <TabsContent value="detail" className="mt-4 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2 bg-card border border-border rounded-xl px-4 py-2.5">
                <p className="text-xs text-muted-foreground">
                  {bolehEdit
                    ? 'Klik item mana pun untuk mengubah status dan catatan kelengkapan dokumen pendukung.'
                    : 'Hanya verifikator yang dapat mengubah status temuan.'}
                </p>
                <Button
                  size="sm"
                  variant={filterReview ? 'default' : 'outline'}
                  className="h-7 text-xs"
                  onClick={() => setFilterReview(v => !v)}
                >
                  {filterReview ? 'Tampilkan Semua Item' : `Hanya Perlu Review (${jumlahPerluReview})`}
                </Button>
              </div>

              {Object.entries(CHECKLIST_ITEMS).map(([key, items]) => {
                const tampil = filterReview ? items.filter(it => itemPerluReview(key, it)) : items;
                if (tampil.length === 0) return null;
                return (
                  <ChecklistSection
                    key={key}
                    kategori={key}
                    label={KATEGORI_LABELS[key]}
                    items={tampil}
                    results={latestResults}
                    readOnly={true}
                    onStatusChange={() => {}}
                    onNoteChange={() => {}}
                    onItemClick={bolehEdit ? (item) => bukaEdit(key, item) : undefined}
                  />
                );
              })}

              {filterReview && jumlahPerluReview === 0 && (
                <div className="text-center py-10 text-sm text-muted-foreground border-2 border-dashed border-border rounded-xl">
                  Tidak ada item yang perlu direview. Semua sudah diberi keputusan.
                </div>
              )}
            </TabsContent>

            <TabsContent value="perbandingan" className="mt-4">
              <PerbandinganRevisi allResults={allResults} />
            </TabsContent>
          </Tabs>
        </>
      )}

      {!selectedBiro && (
        <div className="text-center py-16 text-muted-foreground">
          <FileSearch className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="text-sm">Pilih biro/unit untuk melihat hasil verifikasi</p>
        </div>
      )}

      {selectedBiro && latestResults.length === 0 && (
        <div className="text-center py-16 text-muted-foreground">
          <FileSearch className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="text-sm">Belum ada hasil pemeriksaan untuk unit ini</p>
        </div>
      )}

      {/* Dialog edit kelengkapan dokumen pendukung */}
      <Dialog open={!!editItem} onOpenChange={(open) => { if (!open && !savingEdit) setEditItem(null); }}>
        <DialogContent className="max-w-lg" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle className="text-base">Kelengkapan Dokumen Pendukung</DialogTitle>
          </DialogHeader>

          {editItem && (
            <div className="space-y-4">
              <div className="bg-muted/40 rounded-lg p-3">
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{KATEGORI_LABELS[editItem.kategori] || editItem.kategori}</p>
                <p className="text-sm font-medium mt-0.5">{editItem.item.item}</p>
                {editItem.item.catatan_auto && (
                  <p className="text-xs text-muted-foreground mt-1 italic">{editItem.item.catatan_auto}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium">Status Kelengkapan</label>
                <Select value={editStatus} onValueChange={setEditStatus}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sesuai">Sesuai / Lengkap</SelectItem>
                    <SelectItem value="perlu_perbaikan">Perlu Perbaikan</SelectItem>
                    <SelectItem value="tidak_ditemukan">Tidak Ditemukan</SelectItem>
                    <SelectItem value="perlu_review_manual">Perlu Review Manual</SelectItem>
                    <SelectItem value="tidak_berlaku">Tidak Berlaku</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium">Catatan / Dokumen Pendukung</label>
                <Textarea
                  value={editNote}
                  onChange={e => setEditNote(e.target.value)}
                  rows={3}
                  placeholder="Contoh: Dokumen pendukung sudah dilampirkan (SE Gubernur No. ...)"
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditItem(null)} disabled={savingEdit}>Batalkan</Button>
            <Button onClick={simpanEdit} disabled={savingEdit}>
              {savingEdit ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null} Simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}