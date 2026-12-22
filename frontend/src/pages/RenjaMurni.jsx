import React, { useState } from 'react';
import { useAuth } from '@/lib/AuthContext';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BookMarked } from 'lucide-react';
import TahunSelect from '@/components/TahunSelect';

import Dashboard from '@/pages/Dashboard';
import UploadRenja from '@/pages/UploadRenja';
import UploadRevisi from '@/pages/UploadRevisi';
import StatusPemeriksaan from '@/pages/StatusPemeriksaan';
import HasilVerifikasi from '@/pages/HasilVerifikasi';
import RiwayatRevisi from '@/pages/RiwayatRevisi';
import DokumenDiunggah from '@/pages/DokumenDiunggah';
import FileReferensi from '@/pages/FileReferensi';
import PenyusunanTabs from '@/pages/penyusunan/PenyusunanTabs';
import PortalBiro from '@/pages/PortalBiro';
import { isBiroRole } from '@/lib/roleAccess';
import ErrorBoundary from '@/components/ErrorBoundary';

const BASE_TABS = [
  { value: 'dashboard', label: 'Dashboard', component: Dashboard },
  { value: 'upload-renja', label: 'Upload Renja', component: UploadRenja },
  { value: 'upload-revisi', label: 'Upload Revisi', component: UploadRevisi },
  { value: 'pemeriksaan', label: 'Pemeriksaan', component: StatusPemeriksaan },
  { value: 'hasil-verifikasi', label: 'Hasil Verifikasi', component: HasilVerifikasi },
  { value: 'riwayat-revisi', label: 'Riwayat Revisi', component: RiwayatRevisi },
];

export default function RenjaMurni() {
  const { user, hasPermission } = useAuth();
  const role = user?.role || 'biro_pengusul';
  const [tab, setTab] = useState(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    return t || 'dashboard';
  });

  // Tahun aktif dibagikan ke SEMUA tab agar dashboard, upload, revisi,
  // pemeriksaan, hasil verifikasi, riwayat, dan referensi menampilkan data yang sama.
  const [tahun, setTahun] = useState(() => {
    const t = new URLSearchParams(window.location.search).get('tahun');
    return t || '2027';
  });

  const setTahunAndUrl = (v) => {
    setTahun(String(v));
    const u = new URLSearchParams(window.location.search);
    u.set('tahun', String(v));
    window.history.replaceState({}, '', `?${u.toString()}`);
  };

  // Sinkronkan tab ke URL (mis. ?tab=upload-renja) agar refresh tidak kehilangan posisi
  const setTabAndUrl = (v) => {
    setTab(v);
    const u = new URLSearchParams(window.location.search);
    u.set('tab', v);
    window.history.replaceState({}, '', `?${u.toString()}`);
  };

  const isBiro = isBiroRole(role);

  // Biro memakai Portal Biro (checklist Upload/Perbaiki/Batalkan) — tidak lagi memakai
  // halaman Upload Renja/Upload Revisi terpisah, dan tidak dapat memicu pemeriksaan AI.
  if (isBiro) {
    const biroTabs = [
      BASE_TABS.find(t => t.value === 'dashboard'),
      { value: 'portal-biro', label: 'Portal Biro', component: PortalBiro },
      BASE_TABS.find(t => t.value === 'pemeriksaan'),
      BASE_TABS.find(t => t.value === 'hasil-verifikasi'),
      BASE_TABS.find(t => t.value === 'riwayat-revisi'),
    ].filter(Boolean);
    const activeBiroTab = biroTabs.some(t => t.value === tab) ? tab : biroTabs[0]?.value;
    return (
      <div className="space-y-5">
        <div className="bg-gradient-to-r from-primary/5 to-primary/10 border border-primary/20 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                <BookMarked className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h1 className="text-xl font-display font-bold">RENJA (MURNI/AWAL)</h1>
                <p className="text-xs text-muted-foreground mt-0.5">Portal Biro — kirim dan perbaiki dokumen Renja unit Anda</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-[10px] text-muted-foreground uppercase tracking-wide">Tahun Aktif</label>
              <div className="w-28">
                <TahunSelect value={tahun} onValueChange={setTahunAndUrl} />
              </div>
            </div>
          </div>
        </div>
        <Tabs value={activeBiroTab} onValueChange={setTabAndUrl}>
          <TabsList className="flex flex-wrap h-auto gap-1 bg-muted/50 p-1 rounded-xl overflow-x-auto">
            {biroTabs.map(t => (
              <TabsTrigger key={t.value} value={t.value} className="text-xs px-3 py-2 data-[state=active]:bg-card whitespace-nowrap">
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
          {biroTabs.map(t => (
            <TabsContent key={t.value} value={t.value} className="mt-4">
              <ErrorBoundary key={`${t.value}-${tahun}`} label={t.label}>
                <t.component tahun={tahun} onTahunChange={setTahunAndUrl} />
              </ErrorBoundary>
            </TabsContent>
          ))}
        </Tabs>
      </div>
    );
  }

  const tabs = BASE_TABS.filter(t => !['upload-renja', 'upload-revisi'].includes(t.value) || hasPermission('documents.upload'));
  if (hasPermission('documents.all')) tabs.push({ value: 'semua-dokumen', label: 'Semua Dokumen', component: DokumenDiunggah });
  if (hasPermission('setda.manage')) tabs.push({ value: 'penyusunan', label: 'Penyusunan Renja Setda', component: PenyusunanTabs });
  if (hasPermission('references.manage')) tabs.push({ value: 'file-referensi', label: 'File Referensi AI', component: FileReferensi });
  // Default tab pertama yang tersedia
  const activeTab = tabs.some(t => t.value === tab) ? tab : tabs[0]?.value;

  return (
    <div className="space-y-5">
      {/* Header halaman gabungan */}
      <div className="bg-gradient-to-r from-primary/5 to-primary/10 border border-primary/20 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
              <BookMarked className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h1 className="text-xl font-display font-bold">RENJA (MURNI/AWAL)</h1>
              <p className="text-xs text-muted-foreground mt-0.5">
                Sistem penyusunan, verifikasi dan monitoring Renja Murni/Awal — {isBiro ? 'untuk Biro' : 'untuk Biro, Verifikator dan Administrator'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-[10px] text-muted-foreground uppercase tracking-wide">Tahun Aktif</label>
            <div className="w-28">
              <TahunSelect value={tahun} onValueChange={setTahunAndUrl} />
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setTabAndUrl}>
        <TabsList className="flex flex-wrap h-auto gap-1 bg-muted/50 p-1 rounded-xl overflow-x-auto">
          {tabs.map(t => (
            <TabsTrigger key={t.value} value={t.value} className="text-xs px-3 py-2 data-[state=active]:bg-card whitespace-nowrap">
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {tabs.map(t => (
          <TabsContent key={t.value} value={t.value} className="mt-4">
            <ErrorBoundary key={`${t.value}-${tahun}`} label={t.label}>
              <t.component tahun={tahun} onTahunChange={setTahunAndUrl} />
            </ErrorBoundary>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
