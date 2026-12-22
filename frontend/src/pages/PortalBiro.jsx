import React, { useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/client';
import { useAuth } from '@/lib/AuthContext';
import { useUpload } from '@/hooks/useUpload';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import TahunSelect from '@/components/TahunSelect';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Upload, Trash2, Loader2, CheckCircle2, Clock, AlertTriangle, Eye, Info } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { invalidateDataViews } from '@/lib/dataSync';
import FilePreviewDialog from '@/components/preview/FilePreviewDialog';

const ITEM_MURNI = [
  { jenis: 'narasi_renja', label: 'Narasi Renja (Renja Murni/Awal)', desc: 'Dokumen narasi Renja lengkap format Word/PDF' },
  { jenis: 'matriks_renja', label: 'Matriks Renja', desc: 'Tabel matriks program, kegiatan, indikator, target, pagu' },
  { jenis: 'dokumen_pendukung', label: 'Dokumen Pendukung', desc: 'Lampiran pendukung (opsional)' },
];

const STAGE_OPTIONS = [
  { value: 'rancangan_perubahan', label: 'Rancangan Perubahan Renja' },
  { value: 'rancangan_akhir', label: 'Rancangan Akhir Perubahan Renja' },
  { value: 'dokumen_final', label: 'Renja Perubahan Final' },
];

const SUB_STATUS = {
  belum_upload: { label: 'Belum Ada', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
  sedang_diproses: { label: 'Sedang Diproses', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  sedang_diperiksa: { label: 'Sedang Diperiksa', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  menunggu_verifikator: { label: 'Menunggu Verifikator', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  selesai_diperiksa: { label: 'Selesai Diperiksa', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  perlu_perbaikan: { label: 'Perlu Perbaikan', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  dikembalikan: { label: 'Dikembalikan untuk Perbaikan', cls: 'bg-orange-50 text-orange-700 border-orange-200' },
  sudah_diperbaiki: { label: 'Sudah Diperbaiki', cls: 'bg-cyan-50 text-cyan-700 border-cyan-200' },
  final: { label: 'Final', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
};

export default function PortalBiro({ tahun: tahunProp, onTahunChange }) {
  const { user } = useAuth();
  const biroSaya = user?.nama_biro || '';
  const qc = useQueryClient();
  const { upload, uploading } = useUpload();

  const [tahunLokal, setTahunLokal] = useState('2027');
  const tahun = tahunProp ?? tahunLokal;
  const setTahun = onTahunChange ?? setTahunLokal;
  const tahunNum = parseInt(tahun, 10);

  const [busyKey, setBusyKey] = useState('');
  const [batalTarget, setBatalTarget] = useState(null);
  const [preview, setPreview] = useState(null);
  const [stage, setStage] = useState('rancangan_perubahan');
  const fileInputs = useRef({});

  // ── Data Renja Murni (dokumen_renja) ──────────────────────────────
  const { data: dokResp, refetch: refetchDok } = useQuery({
    queryKey: ['dokumen-renja-upload', biroSaya, tahun],
    queryFn: () => api.list('dokumen', { nama_biro: biroSaya, tahun: tahunNum, limit: 100 }),
    enabled: !!biroSaya,
  });
  const dokumen = Array.isArray(dokResp?.data) ? dokResp.data : [];

  const perJenis = useMemo(() => {
    const map = {};
    for (const d of dokumen) {
      const arr = map[d.jenis_dokumen] || [];
      arr.push(d);
      map[d.jenis_dokumen] = arr;
    }
    for (const k of Object.keys(map)) {
      map[k].sort((a, b) => new Date(b.created_at || b.created_date || 0) - new Date(a.created_at || a.created_date || 0));
    }
    return map;
  }, [dokumen]);

  // ── Data Renja Perubahan (submission + versi) ─────────────────────
  const { data: subResp, refetch: refetchSub } = useQuery({
    queryKey: ['rp-submission-biro', biroSaya, tahun],
    queryFn: () => api.list('perubahan/submissions', { year: tahunNum, nama_biro: biroSaya }),
    enabled: !!biroSaya,
  });
  const submission = (Array.isArray(subResp?.data) ? subResp.data : [])[0] || null;

  const { data: verResp, refetch: refetchVer } = useQuery({
    queryKey: ['rp-versions-biro', submission?.id],
    queryFn: () => api.list('perubahan/versions', { submission_id: submission.id }),
    enabled: !!submission?.id,
  });
  const versions = Array.isArray(verResp?.data) ? verResp.data : [];
  const latestVersion = versions[0] || null;

  const segarkan = async () => {
    invalidateDataViews(qc);
    qc.invalidateQueries({ queryKey: ['rp-submission-biro'] });
    qc.invalidateQueries({ queryKey: ['rp-versions-biro'] });
    await Promise.all([refetchDok(), refetchSub(), refetchVer()]);
  };

  if (!biroSaya) {
    return (
      <div className="max-w-2xl mx-auto text-center py-16 space-y-3">
        <AlertTriangle className="w-10 h-10 mx-auto text-amber-500 opacity-80" />
        <p className="font-medium">Akun Anda belum terhubung ke biro/unit</p>
        <p className="text-xs text-muted-foreground">
          Minta Administrator mengatur Biro/Unit pada menu Kelola Pengguna agar dapat mengirim dokumen.
        </p>
      </div>
    );
  }

  // ── Aksi Renja Murni ──────────────────────────────────────────────
  const pilihFileMurni = (jenis) => {
    const el = fileInputs.current[jenis];
    if (el) { el.value = ''; el.click(); }
  };

  const handleUploadMurni = async (item, file) => {
    if (!file) return;
    setBusyKey(item.jenis);
    try {
      const hasil = await upload(file, 'dokumen');
      const seri = perJenis[item.jenis] || [];
      const versiBaru = seri.reduce((m, d) => Math.max(m, Number(d.versi) || 0), 0) + 1;

      await api.create('dokumen', {
        nama_biro: biroSaya,
        periode_tahun: tahunNum,
        jenis_dokumen: item.jenis,
        sub_jenis: item.jenis === 'narasi_renja' ? 'dokumen_narasi_word_pdf' : undefined,
        level_unit: 'biro',
        status_dokumen: 'dokumen_biro',
        nama_file: hasil.nama_file || file.name,
        file_url: hasil.file_url,
        file_key: hasil.file_key,
        file_size: hasil.file_size || file.size,
        catatan_upload: `${seri.length ? 'Perbaikan' : 'Pengajuan awal'} v${versiBaru}`,
        status_upload: 'diunggah',
        versi: versiBaru,
      });

      await segarkan();
      toast.success(`${item.label} terkirim (v${versiBaru}). Menunggu verifikasi verifikator.`);
    } catch (err) {
      toast.error('Gagal mengirim: ' + err.message);
    } finally {
      setBusyKey('');
    }
  };

  const handleBatalkanMurni = async () => {
    if (!batalTarget) return;
    setBusyKey('batal-' + batalTarget.id);
    try {
      await api.delete('dokumenrenja', batalTarget.id);
      await segarkan();
      toast.success('Pengajuan dibatalkan');
      setBatalTarget(null);
    } catch (err) {
      toast.error('Gagal membatalkan: ' + err.message);
    } finally {
      setBusyKey('');
    }
  };

  // ── Aksi Renja Perubahan ─────────────────────────────────────────
  const handleUploadPerubahan = async (file) => {
    if (!file) return;
    setBusyKey('rp-upload');
    try {
      let subId = submission?.id;
      if (!subId) {
        const created = await api.create('perubahan/submissions', {
          nama_biro: biroSaya,
          year: tahunNum,
          stage,
        });
        subId = created?.id;
      }

      const hasil = await upload(file, 'rp_dokumen');
      await api.request('/api/perubahan/versions', {
        method: 'POST',
        body: JSON.stringify({
          submission_id: subId,
          stage,
          main_file_url: hasil.file_url,
          main_file_name: hasil.nama_file || file.name,
          catatan: `Dikirim melalui Portal Biro`,
        }),
      });

      await segarkan();
      toast.success('Renja Perubahan terkirim. Menunggu verifikasi verifikator.');
    } catch (err) {
      toast.error('Gagal mengirim: ' + err.message);
    } finally {
      setBusyKey('');
    }
  };

  const handleBatalkanPerubahan = async () => {
    if (!batalTarget) return;
    setBusyKey('batal-' + batalTarget.id);
    try {
      await api.delete('perubahan/versions', batalTarget.id);
      await segarkan();
      toast.success('Pengajuan versi dibatalkan');
      setBatalTarget(null);
    } catch (err) {
      toast.error('Gagal membatalkan: ' + err.message);
    } finally {
      setBusyKey('');
    }
  };

  const st = SUB_STATUS[submission?.status || 'belum_upload'] || SUB_STATUS.belum_upload;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold">Portal Biro</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Kirim dan perbaiki dokumen Renja untuk <strong>{biroSaya}</strong>. Pemeriksaan AI dilakukan oleh verifikator.
          </p>
        </div>
        <div className="w-32">
          <label className="text-[10px] text-muted-foreground uppercase tracking-wide block mb-1">Tahun</label>
          <TahunSelect value={tahun} onValueChange={setTahun} />
        </div>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 flex items-start gap-2 text-xs text-blue-800">
        <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
        <p>
          Dokumen yang Anda kirim akan diperiksa oleh verifikator. Anda hanya mengunggah, memperbaiki, atau membatalkan pengajuan —
          tidak ada pemeriksaan AI otomatis dari sisi biro.
        </p>
      </div>

      {/* ── Bagian 1: Renja Murni / Awal ── */}
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-border bg-muted/30">
          <h2 className="text-sm font-semibold">Renja Murni / Awal</h2>
          <p className="text-[11px] text-muted-foreground">Checklist dokumen yang harus dikirim</p>
        </div>
        <div className="divide-y divide-border">
          {ITEM_MURNI.map(item => {
            const seri = perJenis[item.jenis] || [];
            const terbaru = seri[0] || null;
            const sibuk = busyKey === item.jenis;
            const perluPerbaikan = terbaru && (terbaru.status_upload === 'gagal');
            return (
              <div key={item.jenis} className="px-4 py-3.5 flex items-start gap-3 flex-wrap">
                <input
                  ref={el => { fileInputs.current[item.jenis] = el; }}
                  type="file"
                  accept=".pdf,.doc,.docx,.xls,.xlsx"
                  className="hidden"
                  onChange={e => { const f = e.target.files?.[0]; if (f) handleUploadMurni(item, f); }}
                />

                <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${terbaru ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-400'}`}>
                  {terbaru ? <CheckCircle2 className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                </div>

                <div className="flex-1 min-w-[200px]">
                  <p className="text-sm font-semibold">{item.label}</p>
                  <p className="text-[11px] text-muted-foreground">{item.desc}</p>
                  {terbaru ? (
                    <div className="mt-1 flex items-center gap-2 flex-wrap">
                      <Badge variant="outline" className="text-[10px]">v{terbaru.versi || 1}</Badge>
                      <span className="text-xs text-muted-foreground truncate max-w-[240px]">{terbaru.nama_file}</span>
                      <span className="text-[11px] text-muted-foreground">
                        {terbaru.created_at || terbaru.created_date
                          ? format(new Date(terbaru.created_at || terbaru.created_date), 'd MMM yyyy', { locale: idLocale })
                          : ''}
                      </span>
                      {seri.length > 1 && (
                        <Badge variant="outline" className="text-[10px] bg-muted">{seri.length} versi tersimpan</Badge>
                      )}
                      {perluPerbaikan && (
                        <Badge variant="outline" className="text-[10px] bg-amber-50 text-amber-700 border-amber-200">Perlu perbaikan</Badge>
                      )}
                    </div>
                  ) : (
                    <p className="mt-1 text-xs text-muted-foreground">Belum ada dokumen.</p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {terbaru?.file_url && (
                    <Button variant="ghost" size="icon" className="h-8 w-8" title="Pratinjau" onClick={() => setPreview(terbaru)}>
                      <Eye className="w-4 h-4" />
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant={terbaru ? 'outline' : 'default'}
                    className="h-8 text-xs gap-1"
                    disabled={sibuk || uploading}
                    onClick={() => pilihFileMurni(item.jenis)}
                  >
                    {sibuk ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                    {terbaru ? 'Perbaiki' : 'Upload'}
                  </Button>
                  {terbaru && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs gap-1 text-destructive hover:bg-destructive/10"
                      disabled={sibuk}
                      onClick={() => setBatalTarget({ ...terbaru, __type: 'dokumen' })}
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Batalkan
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Bagian 2: Renja Perubahan ── */}
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-border bg-muted/30 flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-sm font-semibold">Renja Perubahan</h2>
            <p className="text-[11px] text-muted-foreground">Kirim rancangan perubahan Renja biro Anda</p>
          </div>
          <Badge variant="outline" className={`text-[10px] ${st.cls}`}>{st.label}</Badge>
        </div>

        <div className="p-4 space-y-3">
          <div className="flex flex-wrap items-end gap-2">
            <div className="w-56">
              <label className="text-[10px] text-muted-foreground uppercase tracking-wide block mb-1">Tahap Dokumen</label>
              <Select value={stage} onValueChange={setStage}>
                <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STAGE_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Button
              size="sm"
              variant={latestVersion ? 'outline' : 'default'}
              className="h-9 text-xs gap-1"
              disabled={busyKey === 'rp-upload' || uploading}
              onClick={() => {
                const el = fileInputs.current['rp'];
                if (el) { el.value = ''; el.click(); }
              }}
            >
              {busyKey === 'rp-upload' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              {latestVersion ? 'Perbaiki / Kirim Versi Baru' : 'Upload Renja Perubahan'}
            </Button>
            {latestVersion && (
              <Button
                size="sm"
                variant="outline"
                className="h-9 text-xs gap-1 text-destructive hover:bg-destructive/10"
                disabled={busyKey === `batal-${latestVersion.id}`}
                onClick={() => setBatalTarget({ ...latestVersion, __type: 'perubahan' })}
              >
                <Trash2 className="w-3.5 h-3.5" /> Batalkan Versi Terakhir
              </Button>
            )}
            <input
              ref={el => { fileInputs.current['rp'] = el; }}
              type="file"
              accept=".pdf,.doc,.docx"
              className="hidden"
              onChange={e => { const f = e.target.files?.[0]; if (f) handleUploadPerubahan(f); }}
            />
          </div>

          {submission?.status === 'dikembalikan' && submission?.approval_note && (
            <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 text-xs text-orange-800">
              <p className="font-semibold">Catatan verifikator:</p>
              <p className="mt-0.5">{submission.approval_note}</p>
            </div>
          )}

          {versions.length === 0 ? (
            <p className="text-xs text-muted-foreground">Belum ada dokumen Renja Perubahan yang dikirim.</p>
          ) : (
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium text-muted-foreground">Riwayat versi</p>
              {versions.slice(0, 5).map(v => (
                <div key={v.id} className="flex items-center gap-2 text-xs p-2 rounded-lg border border-border">
                  <Badge variant="outline" className="text-[10px]">v{v.version_number}</Badge>
                  <span className="truncate flex-1 text-muted-foreground">{v.main_file_name || '-'}</span>
                  <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                    {v.created_at ? format(new Date(v.created_at), 'd MMM yyyy HH:mm', { locale: idLocale }) : '-'}
                  </span>
                  {v.main_file_url && (
                    <Button variant="ghost" size="icon" className="h-7 w-7" title="Pratinjau"
                      onClick={() => setPreview({ file_url: v.main_file_url, nama_file: v.main_file_name })}>
                      <Eye className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Dialog batalkan */}
      <AlertDialog open={!!batalTarget} onOpenChange={(o) => { if (!o) setBatalTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Batalkan pengajuan?</AlertDialogTitle>
            <AlertDialogDescription>
              {batalTarget?.__type === 'perubahan'
                ? `Versi ${batalTarget?.version_number} — ${batalTarget?.main_file_name || 'dokumen'} akan dihapus.`
                : `${batalTarget?.nama_file || 'dokumen'} (v${batalTarget?.versi || 1}) akan dihapus dan tidak dapat dikembalikan.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={!!busyKey}>Kembali</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive hover:bg-destructive/90"
              disabled={!!busyKey}
              onClick={() => (batalTarget?.__type === 'perubahan' ? handleBatalkanPerubahan() : handleBatalkanMurni())}
            >
              {busyKey ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Trash2 className="w-4 h-4 mr-2" />}
              Batalkan Pengajuan
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <FilePreviewDialog
        open={!!preview}
        onClose={() => setPreview(null)}
        fileUrl={preview?.file_url}
        namaFile={preview?.nama_file}
      />
    </div>
  );
}
