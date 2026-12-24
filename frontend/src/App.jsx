import React from 'react';
import { BrowserRouter as Router, Route, Routes, Navigate, Outlet } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from "@/components/ui/toaster";
import { Toaster as SonnerToaster } from "sonner";
import { queryClientInstance } from '@/lib/query-client';

import Login from '@/pages/Login';
import Register from '@/pages/Register';
import ForgotPassword from '@/pages/ForgotPassword';
import ResetPassword from '@/pages/ResetPassword';
import Dashboard from '@/pages/Dashboard';

import AppLayout from '@/components/layout/AppLayout';
import ProtectedRoute from '@/components/ProtectedRoute';
import RoleGuard from '@/components/RoleGuard';
import { STAFF_ROLES } from '@/lib/roleAccess';
import Pemeriksaan from '@/pages/StatusPemeriksaan';
import HasilVerifikasi from '@/pages/HasilVerifikasi';
import RiwayatRevisi from '@/pages/RiwayatRevisi';
import MasterBiro from '@/pages/MasterBiro';
import KelolaPengguna from '@/pages/KelolaPengguna';
import PeriodeRenja from '@/pages/PeriodeRenja';
import Profil from '@/pages/Profil';
import RenjaPerubahan from '@/pages/perubahan/RenjaPerubahan';
import RenjaMurni from '@/pages/RenjaMurni';
import UploadRenja from '@/pages/UploadRenja';
import UploadRevisi from '@/pages/UploadRevisi';
import CatatanVerifikasiBappeda from '@/pages/FileReferensi';
import FileReferensi from '@/pages/FileReferensi';
import DokumenDiunggah from '@/pages/DokumenDiunggah';
import KelolaHakAkses from '@/pages/KelolaHakAkses';
import MonitoringPenggunaan from '@/pages/MonitoringPenggunaan';
import DashboardPenyusunan from '@/pages/penyusunan/DashboardPenyusunan';
import KompilasiRenjaBiro from '@/pages/penyusunan/KompilasiRenjaBiro';
import ValidasiDataSumber from '@/pages/penyusunan/ValidasiDataSumber';
import GenerateDraft from '@/pages/penyusunan/GenerateDraft';
import EditorDraft from '@/pages/penyusunan/EditorDraft';
import RiwayatDraft from '@/pages/penyusunan/RiwayatDraft';
import ExportDokumen from '@/pages/penyusunan/ExportDokumen';
import PageNotFound from '@/lib/PageNotFound';

function App() {
  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />

            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/" element={<Navigate to="/renja" replace />} />
                <Route path="/renja" element={<RenjaMurni />} />
                <Route path="/pemeriksaan" element={<RoleGuard roles={STAFF_ROLES}><Pemeriksaan /></RoleGuard>} />
                <Route path="/status-pemeriksaan" element={<RoleGuard roles={STAFF_ROLES}><Pemeriksaan /></RoleGuard>} />
                <Route path="/hasil" element={<HasilVerifikasi />} />
                <Route path="/riwayat" element={<RiwayatRevisi />} />
                <Route path="/master-biro" element={<RoleGuard permission="biro.manage"><MasterBiro /></RoleGuard>} />
                <Route path="/periode" element={<RoleGuard permission="period.manage"><PeriodeRenja /></RoleGuard>} />
                <Route path="/profil" element={<Profil />} />
                <Route path="/perubahan" element={<RenjaPerubahan />} />
                <Route path="/pengguna" element={<RoleGuard permission="users.manage"><KelolaPengguna /></RoleGuard>} />
                <Route path="/hak-akses" element={<RoleGuard permission="access.manage"><KelolaHakAkses /></RoleGuard>} />
                <Route path="/monitoring" element={<RoleGuard permission="audit.view"><MonitoringPenggunaan /></RoleGuard>} />
                <Route path="/upload-renja" element={<RoleGuard permission="documents.upload"><UploadRenja /></RoleGuard>} />
                <Route path="/upload-revisi" element={<RoleGuard permission="documents.upload"><UploadRevisi /></RoleGuard>} />
                <Route path="/catatan-bappeda" element={<RoleGuard permission="references.manage"><CatatanVerifikasiBappeda /></RoleGuard>} />
                <Route path="/file-referensi" element={<RoleGuard permission="references.manage"><FileReferensi /></RoleGuard>} />
                <Route path="/dokumen-diunggah" element={<RoleGuard permission="documents.all"><DokumenDiunggah /></RoleGuard>} />
                <Route path="/penyusunan" element={<RoleGuard permission="setda.manage"><DashboardPenyusunan /></RoleGuard>} />
                <Route path="/penyusunan/kompilasi" element={<RoleGuard permission="setda.manage"><KompilasiRenjaBiro /></RoleGuard>} />
                <Route path="/penyusunan/validasi" element={<RoleGuard permission="setda.manage"><ValidasiDataSumber /></RoleGuard>} />
                <Route path="/penyusunan/generate" element={<RoleGuard permission="setda.manage"><GenerateDraft /></RoleGuard>} />
                <Route path="/penyusunan/editor/:id" element={<RoleGuard permission="setda.manage"><EditorDraft /></RoleGuard>} />
                <Route path="/penyusunan/riwayat" element={<RoleGuard permission="setda.manage"><RiwayatDraft /></RoleGuard>} />
                <Route path="/penyusunan/export" element={<RoleGuard permission="setda.manage"><ExportDokumen /></RoleGuard>} />
              </Route>
            </Route>

            <Route path="*" element={<PageNotFound />} />
          </Routes>
        </Router>
        <Toaster />
        <SonnerToaster position="top-right" />
      </QueryClientProvider>
    </AuthProvider>
  );
}

export default App;
