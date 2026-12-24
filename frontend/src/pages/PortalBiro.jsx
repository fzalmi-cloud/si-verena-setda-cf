import React, { useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/client';
import { useAuth } from '@/lib/AuthContext';
import { useUpload } from '@/hooks/useUpload';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import TahunSelect from '@/components/TahunSelect';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Upload, Trash2, Loader2, CheckCircle2, Clock, AlertTriangle, Eye, Info } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { invalidateDataViews } from '@/lib/dataSync';
import FilePreviewDialog from '@/components/preview/FilePreviewDialog';

/**
 * Grup checklist Portal Biro.
 * - `jenis`: daftar jenis_dokumen yang dianggap cocok untuk item ini
 * - `subJenis`: dipakai untuk membedakan kelengkapan dokumen pendukung
 */
const CHECKLIST_GROUPS = [
  {
    key: 'pokok',
    title: 'Dokumen Pokok Renja Murni',
    desc: 'Dokumen utama yang wajib dikirim setiap biro.',
    items: [
      { key: 'narasi', label: 'Narasi Renja (Renja Murni/Awal)', desc: 'Dokumen narasi Renja lengkap (Word/PDF)', jenis: ['renja_biro', 'narasi_renja'], subJenis: undefined, wajib: true },
      { key: 'matriks', label: 'Matriks Renja', desc: 'Tabel matriks program, kegiatan, indikator, target, pagu', jenis: ['matriks_renja'], subJenis: undefined, wajib: true },
    ],
  },
  {
    key: 'pendukung',
    title: 'Kelengkapan Dokumen Pendukung',
    desc: 'Dokumen pendukung proses penyusunan Renja (Permendagri 86/2017).',
    items: [
      { key: 'sk_tim_penyusun', label: 'SK Tim Penyusun Renja', jenis: ['dokumen_pendukung'], subJenis: 'sk_tim_penyusun' },
      { key: 'bukti_orientasi', label: 'Bukti Pelaksanaan Orientasi', jenis: ['dokumen_pendukung'], subJenis: 'bukti_orientasi' },
      { key: 'undangan_forum', label: 'Undangan Forum Perangkat Daerah', jenis: ['dokumen_pendukung'], subJenis: 'undangan_forum' },
      { key: 'berita_acara_forum', label: 'Berita Acara Forum Perangkat Daerah', jenis: ['dokumen_pendukung'], subJenis: 'berita_acara_forum' },
      { key: 'notulen_rapat', label: 'Notulen Rapat', jenis: ['dokumen_pendukung'], subJenis: 'notulen_rapat' },
      { key: 'dokumentasi_kegiatan', label: 'Dokumentasi Kegiatan', jenis: ['dokumen_pendukung'], subJenis: 'dokumentasi_kegiatan' },
      { key: 'hasil_input_sipd', label: 'Hasil Input SIPD', jenis: ['dokumen_pendukung'], subJenis: 'hasil_input_sipd' },
      { key: 'tabel_tc29', label: 'Tabel T-C.29', jenis: ['dokumen_pendukung'], subJenis: 'tabel_tc29' },
      { key: 'tabel_tc30', label: 'Tabel T-C.30', jenis: ['dokumen_pendukung'], subJenis: 'tabel_tc30' },
      { key: 'tabel_tc31', label: 'Tabel T-C.31', jenis: ['dokumen_pendukung'], subJenis: 'tabel_tc31' },
      { key: 'tabel_tc32', label: 'Tabel T-C.32', jenis: ['dokumen_pendukung'], subJenis: 'tabel_tc32' },
      { key: 'tabel_tc33', label: 'Tabel T-C.33', jenis: ['dokumen_pendukung'], subJenis: 'tabel_tc33' },
      { key: 'lainnya', label: 'Dokumen Pendukung Lainnya', jenis: ['dokumen_pendukung'], subJenis: 'lainnya' },
    ],
  },
];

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
  const fileInputs = useRef({});

  const { data: dokResp, refetch: refetchDok } = useQuery({
    queryKey: ['dokumen-renja-upload', biroSaya, tahun],
    queryFn: () => api.list('dokumen', { nama_biro: biroSaya, tahun: tahunNum, limit: 200 }),
    enabled: !!biroSaya,
  });
  const dokumen = Array.isArray(dokResp?.data) ? dokResp.data : [];

  // Kelompokkan dokumen per item checklist
  const dokPerItem = useMemo(() => {
    const map = {};
    for (const group of CHECKLIST_GROUPS) {
      for (const item of group.items) {
        const cocok = dokumen.filter(d => {
          if (!item.jenis.includes(d.jenis_dokumen)) return false;
          if (item.subJenis) return (d.sub_jenis || 'lainnya') === item.subJenis;
          return true;
        }).sort((a, b) => new Date(b.created_at || b.created_date || 0) - new Date(a.created_at || a.created_date || 0));
        map[item.key] = cocok;
      }
    }
    return map;
  }, [dokumen]);

  const segarkan = async () => {
    invalidateDataViews(qc);
    await refetchDok();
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

  const pilihFile = (itemKey) => {
    const el = fileInputs.current[itemKey];
    if (el) { el.value = ''; el.click(); }
  };

  const handleUpload = async (item, file) => {
    if (!file) return;
    setBusyKey(item.key);
    try {
      const hasil = await upload(file, 'dokumen');
      const seri = dokPerItem[item.key] || [];
      const versiBaru = seri.reduce((m, d) => Math.max(m, Number(d.versi) || 0), 0) + 1;

      await api.create('dokumen', {
        nama_biro: biroSaya,
        periode_tahun: tahunNum,
        jenis_dokumen: item.jenis[0],
        sub_jenis: item.subJenis,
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

  const handleBatalkan = async () => {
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

  const ringkasan = CHECKLIST_GROUPS.map(g => {
    const total = g.items.length;
    const terisi = g.items.filter(it => (dokPerItem[it.key] || []).length > 0).length;
    return { key: g.key, title: g.title, terisi, total };
  });
  const totalItem = ringkasan.reduce((a, r) => a + r.total, 0);
  const totalTerisi = ringkasan.reduce((a, r) => a + r.terisi, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold">Portal Biro</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Checklist kelengkapan dokumen Renja untuk <strong>{biroSaya}</strong>. Pemeriksaan AI dilakukan oleh verifikator.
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
          tidak ada pemeriksaan AI otomatis dari sisi biro. Untuk <strong>Renja Perubahan</strong>, gunakan modul
          <strong> Renja Perubahan</strong> di menu samping.
        </p>
      </div>

      {/* Ringkasan kelengkapan */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="bg-card border border-border rounded-xl p-4 text-center">
          <p className="text-2xl font-display font-bold text-primary tabular-nums">{totalTerisi}/{totalItem}</p>
          <p className="text-xs text-muted-foreground mt-1">Item terisi</p>
        </div>
        {ringkasan.map(r => (
          <div key={r.key} className="bg-card border border-border rounded-xl p-4 text-center">
            <p className={`text-2xl font-display font-bold tabular-nums ${r.terisi === r.total ? 'text-emerald-600' : 'text-amber-600'}`}>
              {r.terisi}/{r.total}
            </p>
            <p className="text-[11px] text-muted-foreground mt-1">{r.title}</p>
          </div>
        ))}
      </div>

      {/* Grup checklist */}
      {CHECKLIST_GROUPS.map(group => (
        <div key={group.key} className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-border bg-muted/30">
            <h2 className="text-sm font-semibold">{group.title}</h2>
            <p className="text-[11px] text-muted-foreground">{group.desc}</p>
          </div>
          <div className="divide-y divide-border">
            {group.items.map(item => {
              const seri = dokPerItem[item.key] || [];
              const terbaru = seri[0] || null;
              const sibuk = busyKey === item.key;
              const perluPerbaikan = terbaru && terbaru.status_upload === 'gagal';
              return (
                <div key={item.key} className="px-4 py-3.5 flex items-start gap-3 flex-wrap">
                  <input
                    ref={el => { fileInputs.current[item.key] = el; }}
                    type="file"
                    accept=".pdf,.doc,.docx,.xls,.xlsx"
                    className="hidden"
                    onChange={e => { const f = e.target.files?.[0]; if (f) handleUpload(item, f); }}
                  />

                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${terbaru ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-400'}`}>
                    {terbaru ? <CheckCircle2 className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                  </div>

                  <div className="flex-1 min-w-[200px]">
                    <p className="text-sm font-semibold flex items-center gap-1.5">
                      {item.label}
                      {item.wajib && <span className="text-[9px] px-1.5 py-0.5 rounded bg-red-50 text-red-600 border border-red-200">wajib</span>}
                    </p>
                    {item.desc && <p className="text-[11px] text-muted-foreground">{item.desc}</p>}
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
                      onClick={() => pilihFile(item.key)}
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
                        onClick={() => setBatalTarget(terbaru)}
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
      ))}

      <AlertDialog open={!!batalTarget} onOpenChange={(o) => { if (!o) setBatalTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Batalkan pengajuan?</AlertDialogTitle>
            <AlertDialogDescription>
              {batalTarget?.nama_file || 'dokumen'} (v{batalTarget?.versi || 1}) akan dihapus dan tidak dapat dikembalikan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={!!busyKey}>Kembali</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive hover:bg-destructive/90"
              disabled={!!busyKey}
              onClick={handleBatalkan}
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
