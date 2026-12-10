import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import { useAuth } from '@/lib/AuthContext';
import { FileText, CheckCircle, AlertTriangle, Clock, Gauge, Loader2 } from 'lucide-react';
import StatCard from '@/components/dashboard/StatCard';
import ScoreGauge from '@/components/dashboard/ScoreGauge';
import BiroProgressTable from '@/components/dashboard/BiroProgressTable';
import BiroStatusGrid from '@/components/dashboard/BiroStatusGrid';
import ReadinessBarChart from '@/components/dashboard/ReadinessBarChart';
import StatusDonutChart from '@/components/dashboard/StatusDonutChart';
import TahunSelect from '@/components/TahunSelect';
import { filterBiroByRole, isRestrictedRole } from '@/lib/roleAccess';
import { QUERY_KEYS } from '@/lib/dataSync';
import { average2, fmt2, round2 } from '@/lib/format';

export default function Dashboard({ tahun: tahunProp, onTahunChange }) {
  const { user, access } = useAuth();
  const role = user?.role;

  // Tahun mengikuti header Renja (sinkron dengan tab Upload/Pemeriksaan/Referensi).
  const [tahunLokal, setTahunLokal] = React.useState('2027');
  const tahun = tahunProp ?? tahunLokal;
  const setTahun = onTahunChange ?? setTahunLokal;
  const tahunParam = parseInt(tahun, 10);

  const { data: biroResponse } = useQuery({
    queryKey: [QUERY_KEYS.biro],
    queryFn: () => api.list('biro'),
  });

  const { data: skorResponse, isFetching: skorFetching } = useQuery({
    queryKey: [QUERY_KEYS.skor, 'dashboard', tahunParam],
    queryFn: () => api.list('skor', { tahun: tahunParam, limit: 100 }),
  });

  const { data: dokumenResponse, isFetching: dokFetching } = useQuery({
    queryKey: [QUERY_KEYS.dokumen, 'dashboard', tahunParam],
    queryFn: () => api.list('dokumen', { tahun: tahunParam, limit: 200 }),
  });

  const { data: hasilResponse, isFetching: hasilFetching } = useQuery({
    queryKey: [QUERY_KEYS.hasil, 'dashboard', tahunParam],
    queryFn: () => api.list('pemeriksaan', { tahun: tahunParam, limit: 300 }),
  });

  const biroList = Array.isArray(biroResponse?.data) ? biroResponse.data : [];
  const skorData = Array.isArray(skorResponse?.data) ? skorResponse.data : [];
  const dokumenData = Array.isArray(dokumenResponse?.data) ? dokumenResponse.data : [];
  const hasilData = Array.isArray(hasilResponse?.data) ? hasilResponse.data : [];

  const isLoading = skorFetching || dokFetching || hasilFetching;

  const filteredBiroList = filterBiroByRole(role, biroList, access);
  const allowedBiro = Array.isArray(filteredBiroList) ? filteredBiroList.map(b => b.nama_biro) : [];

  const filterByBiro = (arr) => {
    if (!Array.isArray(arr)) return [];
    return isRestrictedRole(role, access)
      ? arr.filter(item => allowedBiro.includes(item.nama_biro))
      : arr;
  };

  // Skor terbaru per biro untuk tahun aktif (hindari dobel hitung bila ada >1 baris).
  const latestSkorPerBiro = useMemo(() => {
    const map = new Map();
    for (const s of filterByBiro(skorData)) {
      const key = s.nama_biro;
      const prev = map.get(key);
      const ts = new Date(s.tanggal_pemeriksaan || s.created_at || s.created_date || 0).getTime();
      const prevTs = prev ? new Date(prev.tanggal_pemeriksaan || prev.created_at || prev.created_date || 0).getTime() : -1;
      if (!prev || ts >= prevTs) map.set(key, s);
    }
    return [...map.values()];
  }, [skorData, role, access]);

  const filteredDokumenData = filterByBiro(dokumenData);
  const filteredHasilData = filterByBiro(hasilData);

  const totalDokumen = filteredDokumenData.length;
  const sudahDiperiksa = latestSkorPerBiro.filter(s => s.status_final && s.status_final !== 'draft').length;
  const perluRevisi = latestSkorPerBiro.filter(s => s.status_final === 'perlu_revisi').length;
  const layakKirim = latestSkorPerBiro.filter(s => s.status_final === 'layak_kirim' || s.status_final === 'sudah_dikirim').length;

  const avgScore = average2(latestSkorPerBiro.map(s => s.skor_total));
  const temuanTotal = filteredHasilData.length;
  const temuanPerluPerbaikan = filteredHasilData.filter(h =>
    ['perlu_perbaikan', 'tidak_ditemukan', 'tidak_sesuai', 'perlu_review_manual'].includes(h.status)
  ).length;

  const progressVerifikasi = totalDokumen > 0 ? round2((sudahDiperiksa / totalDokumen) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold text-foreground">Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Ringkasan status pra-verifikasi dokumen Renja Setda — tahun anggaran {tahun}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-32">
            <label className="text-[10px] text-muted-foreground uppercase tracking-wide block mb-1">Tahun</label>
            <TahunSelect value={tahun} onValueChange={setTahun} />
          </div>
          <div className="text-right">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Progress Verifikasi</p>
            <p className="text-sm font-semibold text-primary flex items-center justify-end gap-1">
              {isLoading && <Loader2 className="w-3 h-3 animate-spin" />}
              {fmt2(progressVerifikasi)}%
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Dokumen" value={fmt2(totalDokumen)} icon={FileText} color="primary" />
        <StatCard title="Sudah Diperiksa" value={fmt2(sudahDiperiksa)} icon={CheckCircle} color="success" />
        <StatCard title="Perlu Revisi" value={fmt2(perluRevisi)} icon={AlertTriangle} color="warning" />
        <StatCard title="Layak Kirim" value={fmt2(layakKirim)} icon={Clock} color="accent" />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Biro Dipantau', val: fmt2(filteredBiroList.length), cls: 'text-primary' },
          { label: 'Temuan Pemeriksaan', val: fmt2(temuanTotal), cls: 'text-sky-600' },
          { label: 'Temuan Perlu Perbaikan', val: fmt2(temuanPerluPerbaikan), cls: 'text-amber-600' },
          { label: 'Rata-rata Skor', val: fmt2(avgScore), cls: 'text-emerald-600' },
        ].map(({ label, val, cls }) => (
          <div key={label} className="bg-card border border-border rounded-xl p-4 text-center">
            <p className={`text-2xl font-bold ${cls}`}>{val}</p>
            <p className="text-xs text-muted-foreground mt-1">{label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-card rounded-xl border border-border p-6">
          <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
            <Gauge className="w-4 h-4 text-primary" /> Rata-rata Skor Kesiapan
          </h3>
          <div className="flex justify-center">
            <ScoreGauge score={avgScore} label={`Skor ${tahun}`} />
          </div>
        </div>
        <div className="lg:col-span-2">
          <BiroStatusGrid
            biroList={filteredBiroList}
            skorData={latestSkorPerBiro}
            dokumenData={filteredDokumenData}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-card rounded-xl border border-border p-6">
          <h3 className="text-sm font-semibold text-foreground mb-1 flex items-center gap-2">
            <Gauge className="w-4 h-4 text-primary" /> Skor Kesiapan per Biro
          </h3>
          <p className="text-[11px] text-muted-foreground mb-4">
            Hijau ≥75 · Biru 60–74 · Kuning 40–59 · Merah &lt;40 · Tahun {tahun}
          </p>
          <ReadinessBarChart biroList={filteredBiroList} skorData={latestSkorPerBiro} />
        </div>
        <div className="bg-card rounded-xl border border-border p-6">
          <h3 className="text-sm font-semibold text-foreground mb-4">Distribusi Status Verifikasi</h3>
          <StatusDonutChart skorData={latestSkorPerBiro} biroList={filteredBiroList} />
        </div>
      </div>

      <div className="bg-card rounded-xl border border-border p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-foreground">Tabel Progres Kesiapan Dokumen Per Biro</h3>
          <span className="text-[11px] text-muted-foreground">Tahun {tahun}</span>
        </div>
        <BiroProgressTable skorData={latestSkorPerBiro} />
      </div>
    </div>
  );
}
