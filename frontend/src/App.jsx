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
import { ADMIN_ROLES, MANAGER_ROLES, OPERATOR_ROLES, SETDA_EDITOR_ROLES, VERIFICATION_ROLES } from '@/lib/roleAccess';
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
                <Route path="/pemeriksaan" element={<Pemeriksaan />} />
                <Route path="/status-pemeriksaan" element={<Pemeriksaan />} />
                <Route path="/hasil" element={<HasilVerifikasi />} />
                <Route path="/riwayat" element={<RiwayatRevisi />} />
                <Route path="/master-biro" element={<RoleGuard roles={MANAGER_ROLES}><MasterBiro /></RoleGuard>} />
                <Route path="/periode" element={<RoleGuard roles={MANAGER_ROLES}><PeriodeRenja /></RoleGuard>} />
                <Route path="/profil" element={<Profil />} />
                <Route path="/perubahan" element={<RenjaPerubahan />} />
                <Route path="/pengguna" element={<RoleGuard roles={ADMIN_ROLES}><KelolaPengguna /></RoleGuard>} />
                <Route path="/upload-renja" element={<RoleGuard roles={OPERATOR_ROLES}><UploadRenja /></RoleGuard>} />
                <Route path="/upload-revisi" element={<RoleGuard roles={OPERATOR_ROLES}><UploadRevisi /></RoleGuard>} />
                <Route path="/catatan-bappeda" element={<RoleGuard roles={MANAGER_ROLES}><CatatanVerifikasiBappeda /></RoleGuard>} />
                <Route path="/file-referensi" element={<RoleGuard roles={MANAGER_ROLES}><FileReferensi /></RoleGuard>} />
                <Route path="/dokumen-diunggah" element={<RoleGuard roles={VERIFICATION_ROLES}><DokumenDiunggah /></RoleGuard>} />
                <Route path="/penyusunan" element={<RoleGuard roles={SETDA_EDITOR_ROLES}><DashboardPenyusunan /></RoleGuard>} />
                <Route path="/penyusunan/kompilasi" element={<RoleGuard roles={SETDA_EDITOR_ROLES}><KompilasiRenjaBiro /></RoleGuard>} />
                <Route path="/penyusunan/validasi" element={<RoleGuard roles={SETDA_EDITOR_ROLES}><ValidasiDataSumber /></RoleGuard>} />
                <Route path="/penyusunan/generate" element={<RoleGuard roles={SETDA_EDITOR_ROLES}><GenerateDraft /></RoleGuard>} />
                <Route path="/penyusunan/editor/:id" element={<RoleGuard roles={SETDA_EDITOR_ROLES}><EditorDraft /></RoleGuard>} />
                <Route path="/penyusunan/riwayat" element={<RoleGuard roles={SETDA_EDITOR_ROLES}><RiwayatDraft /></RoleGuard>} />
                <Route path="/penyusunan/export" element={<RoleGuard roles={SETDA_EDITOR_ROLES}><ExportDokumen /></RoleGuard>} />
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
