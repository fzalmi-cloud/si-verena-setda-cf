import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Activity, Bot, Database, HardDrive, RefreshCw, Loader2, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { fmt2 } from '@/lib/format';

function formatBytes(bytes) {
  const n = Number(bytes || 0);
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${fmt2(n / 1024)} KB`;
  if (n < 1024 ** 3) return `${fmt2(n / 1024 ** 2)} MB`;
  return `${fmt2(n / 1024 ** 3)} GB`;
}

function UsageBar({ label, value, limit, unit = '', note }) {
  const pct = limit > 0 ? Math.min(100, (Number(value || 0) / limit) * 100) : 0;
  const color = pct >= 85 ? 'bg-red-500' : pct >= 60 ? 'bg-amber-500' : 'bg-emerald-500';
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-semibold">
          {fmt2(value)} {unit}
          <span className="text-muted-foreground font-normal"> / {fmt2(limit)} {unit}</span>
        </span>
      </div>
      <div className="h-2 rounded-full bg-muted overflow-hidden">
        <div className={`h-full ${color} transition-all`} style={{ width: `${pct}%` }} />
      </div>
      <p className="text-[10px] text-muted-foreground">
        {fmt2(pct)}% terpakai{note ? ` · ${note}` : ''}
      </p>
    </div>
  );
}

export default function MonitoringPenggunaan() {
  const [refreshing, setRefreshing] = useState(false);

  const { data, isLoading, refetch, dataUpdatedAt } = useQuery({
    queryKey: ['usage-summary'],
    queryFn: () => api.request('/api/usage/summary'),
    refetchInterval: 60000,
  });

  const muatUlang = async () => {
    setRefreshing(true);
    try { await refetch(); } finally { setRefreshing(false); }
  };

  if (isLoading) {
    return <div className="flex justify-center py-20"><Loader2 className="w-7 h-7 animate-spin text-primary" /></div>;
  }

  if (!data) {
    return (
      <div className="text-center py-16 text-muted-foreground">
        <AlertTriangle className="w-10 h-10 mx-auto mb-2 opacity-40" />
        <p className="text-sm">Data pemakaian belum tersedia.</p>
      </div>
    );
  }

  const req = data.requests || {};
  const ai = data.ai || {};
  const storage = data.storage || {};
  const tables = data.tables || {};
  const limits = data.limits || {};
  const harian = req.daily || [];
  const maxHarian = Math.max(1, ...harian.map(h => h.requests));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold flex items-center gap-2">
            <Activity className="w-6 h-6 text-primary" /> Monitoring Penggunaan
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Perkiraan pemakaian layanan Cloudflare untuk SI-VERENA. Diperbarui otomatis tiap 60 detik.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-muted-foreground">
            Terakhir: {dataUpdatedAt ? new Date(dataUpdatedAt).toLocaleTimeString('id-ID') : '-'}
          </span>
          <Button variant="outline" size="sm" onClick={muatUlang} disabled={refreshing}>
            {refreshing ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <RefreshCw className="w-4 h-4 mr-1" />}
            Muat Ulang
          </Button>
        </div>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 flex items-start gap-2 text-xs text-blue-800">
        <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
        <p>
          Angka di sini adalah <strong>perkiraan</strong> berdasarkan data di database SI-VERENA.
          Batas kuota gratis dapat berubah — angka resmi selalu ada di dashboard Cloudflare
          (Workers &amp; Pages → Usage, D1 → Metrics, Workers AI → Usage, Billing).
        </p>
      </div>

      {/* Kartu ringkas */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Activity className="w-4 h-4" /> Request API hari ini
          </div>
          <p className="text-2xl font-display font-bold mt-1 tabular-nums">{fmt2(req.today)}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            14 hari terakhir: {fmt2(req.last14Days)} request
          </p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Bot className="w-4 h-4" /> Pemeriksaan AI
          </div>
          <p className="text-2xl font-display font-bold mt-1 tabular-nums">{fmt2(ai.examinationsToday)}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Bulan ini: {fmt2(ai.examinationsThisMonth)} · Item temuan hari ini: {fmt2(ai.findingItemsToday)}
          </p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <HardDrive className="w-4 h-4" /> Penyimpanan R2
          </div>
          <p className="text-2xl font-display font-bold mt-1 tabular-nums">{formatBytes(storage.r2Bytes)}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {fmt2(storage.r2Objects)} objek{storage.r2Partial ? ' (penghitungan dibatasi)' : ''}
          </p>
        </div>
      </div>

      {/* Kuota */}
      <div className="bg-card border border-border rounded-xl p-5 space-y-5">
        <h3 className="text-sm font-semibold">Perkiraan Kuota Gratis</h3>
        <UsageBar
          label="Request Workers (harian)"
          value={req.today}
          limit={limits.workersRequestsPerDay}
          note="kuota yang terlacak sejak monitoring aktif"
        />
        <UsageBar
          label="Penyimpanan R2"
          value={storage.r2Bytes}
          limit={limits.r2StorageBytes}
          unit="byte"
          note="termasuk semua file dokumen & lampiran"
        />
        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="text-xs p-3 rounded-lg bg-muted/40">
            <p className="text-muted-foreground">Batas baca D1 (harian)</p>
            <p className="font-semibold tabular-nums">± {fmt2(limits.d1RowsReadPerDay)} baris</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Belum diukur langsung — lihat dashboard Cloudflare</p>
          </div>
          <div className="text-xs p-3 rounded-lg bg-muted/40">
            <p className="text-muted-foreground">Batas tulis D1 (harian)</p>
            <p className="font-semibold tabular-nums">± {fmt2(limits.d1RowsWrittenPerDay)} baris</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Tiap request API menambah 1 baris penghitung</p>
          </div>
        </div>
      </div>

      {/* Grafik 14 hari */}
      <div className="bg-card border border-border rounded-xl p-5">
        <h3 className="text-sm font-semibold mb-3">Request API — 14 Hari Terakhir</h3>
        {harian.length === 0 ? (
          <p className="text-xs text-muted-foreground">Belum ada data harian.</p>
        ) : (
          <div className="flex items-end gap-1.5 h-32">
            {harian.map(h => (
              <div key={h.day} className="flex-1 flex flex-col items-center justify-end gap-1" title={`${h.day}: ${h.requests} request`}>
                <span className="text-[9px] text-muted-foreground tabular-nums">{h.requests}</span>
                <div
                  className="w-full rounded-t bg-primary/70"
                  style={{ height: `${Math.max(4, (h.requests / maxHarian) * 100)}%` }}
                />
                <span className="text-[9px] text-muted-foreground">{h.day.slice(8)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Jumlah data */}
      <div className="bg-card border border-border rounded-xl p-5">
        <h3 className="text-sm font-semibold mb-3 flex items-center gap-2"><Database className="w-4 h-4" /> Jumlah Data di Database</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          {[
            ['Pengguna aktif', tables.users],
            ['Biro', tables.biro],
            ['Dokumen Renja', tables.dokumen],
            ['Temuan pemeriksaan', tables.hasil],
            ['Skor dokumen', tables.skor],
            ['File referensi', tables.referensi],
            ['Draft Renja Setda', tables.draftSetda],
            ['Submisi Renja Perubahan', tables.subPerubahan],
          ].map(([label, val]) => (
            <div key={label} className="p-3 rounded-lg border border-border">
              <p className="text-lg font-bold tabular-nums">{fmt2(val)}</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">{label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Saran */}
      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-xs text-emerald-800 flex items-start gap-2">
        <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold">Tips menghemat kuota</p>
          <ul className="list-disc pl-4 mt-1 space-y-0.5">
            <li>Jalankan pemeriksaan AI hanya saat dokumen sudah final diunggah.</li>
            <li>Hapus versi/draft yang tidak dipakai agar penyimpanan R2 tidak menumpuk.</li>
            <li>Hindari membuka halaman yang memicu muat ulang data terus-menerus.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
