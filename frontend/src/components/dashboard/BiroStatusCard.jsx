import React from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { fmt2, toNumber } from '@/lib/format';
import { CheckCircle2, AlertTriangle, Clock, Send, FileText, Eye } from 'lucide-react';

const STATUS_CONFIG = {
  draft: {
    label: 'Belum Diperiksa',
    icon: Clock,
    bg: 'bg-slate-50',
    border: 'border-slate-200',
    iconColor: 'text-slate-400',
    badgeCls: 'bg-slate-100 text-slate-600',
    barColor: 'bg-slate-300',
  },
  sedang_diperiksa: {
    label: 'Sedang Diperiksa',
    icon: Clock,
    bg: 'bg-blue-50',
    border: 'border-blue-200',
    iconColor: 'text-blue-500',
    badgeCls: 'bg-blue-100 text-blue-700',
    barColor: 'bg-blue-400',
  },
  perlu_revisi: {
    label: 'Perlu Revisi',
    icon: AlertTriangle,
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    iconColor: 'text-amber-500',
    badgeCls: 'bg-amber-100 text-amber-700',
    barColor: 'bg-amber-400',
  },
  layak_kirim: {
    label: 'Layak Kirim',
    icon: CheckCircle2,
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
    iconColor: 'text-emerald-500',
    badgeCls: 'bg-emerald-100 text-emerald-700',
    barColor: 'bg-emerald-400',
  },
  sudah_dikirim: {
    label: 'Sudah Dikirim',
    icon: Send,
    bg: 'bg-primary/5',
    border: 'border-primary/20',
    iconColor: 'text-primary',
    badgeCls: 'bg-primary/10 text-primary',
    barColor: 'bg-primary',
  },
};

const SCORE_COLOR = (s) =>
  s >= 75 ? 'text-emerald-600' : s >= 60 ? 'text-blue-600' : s >= 40 ? 'text-amber-600' : 'text-red-600';

const DIM_LABELS = {
  skor_kelengkapan: 'Kelengkapan',
  skor_sistematika: 'Sistematika',
  skor_tabel: 'Tabel',
  skor_matriks: 'Matriks',
  skor_konsistensi: 'Konsistensi',
  skor_substansi: 'Substansi',
};

export default function BiroStatusCard({ skor, dokumenCount = 0 }) {
  const cfg = STATUS_CONFIG[skor?.status_final] || STATUS_CONFIG.draft;
  const StatusIcon = cfg.icon;
  const total = skor?.skor_total ?? null;

  const dims = Object.entries(DIM_LABELS).map(([key, label]) => ({
    label,
    value: skor?.[key] ?? null,
  }));

  // Singkat nama biro (hapus prefix "Biro ")
  const shortName = (skor?.nama_biro || '').replace(/^Biro\s+/i, '');

  return (
    <div className={cn('rounded-xl border p-4 flex flex-col gap-3 transition-all hover:shadow-md', cfg.bg, cfg.border)}>
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wide leading-none mb-0.5">Biro</p>
          <h4 className="text-sm font-bold text-foreground leading-tight line-clamp-2">{shortName}</h4>
        </div>
        <div className={cn('flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center', cfg.bg)}>
          <StatusIcon className={cn('w-4 h-4', cfg.iconColor)} />
        </div>
      </div>

      {/* Skor besar */}
      <div className="flex items-end justify-between gap-2 flex-wrap">
        <div className="flex items-end gap-1.5 min-w-0">
          {total !== null ? (
            <>
              <span className={cn('text-3xl font-display font-bold leading-none tabular-nums', SCORE_COLOR(total))}>
                {fmt2(total)}
              </span>
              <span className="text-xs text-muted-foreground mb-0.5">/100</span>
            </>
          ) : (
            <span className="text-2xl font-display font-bold text-muted-foreground/40">—</span>
          )}
        </div>
        <span className={cn('text-[10px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap', cfg.badgeCls)}>
          {cfg.label}
        </span>
      </div>

      {/* Progress bar skor total */}
      <div className="w-full h-2 bg-black/10 rounded-full overflow-hidden">
        <div
          className={cn('h-full rounded-full transition-all duration-700', cfg.barColor)}
          style={{ width: `${toNumber(total)}%` }}
        />
      </div>

      {/* Dimensi mini — tiap baris: label (lebar tetap) · bar (fleksibel) · nilai (lebar tetap) */}
      {skor && (
        <div className="space-y-1.5">
          {dims.map(({ label, value }) => {
            const adaNilai = value !== null && value !== undefined && value !== '';
            const pct = Math.max(0, Math.min(100, toNumber(value)));
            return (
              <div key={label} className="flex items-center gap-2" title={`${label}: ${adaNilai ? fmt2(value) : 'belum ada'}`}>
                <span className="w-[76px] shrink-0 truncate text-[9px] font-medium uppercase tracking-tight text-muted-foreground leading-none">{label}</span>
                <div className="h-1 flex-1 min-w-0 rounded-full bg-black/10 overflow-hidden">
                  <div
                    className={cn('h-full rounded-full', cfg.barColor)}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="w-9 shrink-0 text-right text-[9px] font-semibold tabular-nums text-foreground/70 leading-none">
                  {adaNilai ? fmt2(value) : '–'}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between pt-1 border-t border-black/5">
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <FileText className="w-3 h-3" />
          <span>{dokumenCount} dok</span>
        </div>
        {skor && (
          <Link
            to={`/hasil?biro=${encodeURIComponent(skor.nama_biro)}`}
            className="flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
          >
            <Eye className="w-3 h-3" /> Detail
          </Link>
        )}
      </div>
    </div>
  );
}