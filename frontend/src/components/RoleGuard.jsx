import React from 'react';
import { Navigate } from 'react-router-dom';
import { ShieldX } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';

export function AccessDenied() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="max-w-md text-center border border-border rounded-2xl bg-card p-8">
        <div className="w-14 h-14 mx-auto rounded-full bg-red-50 flex items-center justify-center">
          <ShieldX className="w-7 h-7 text-red-600" />
        </div>
        <h1 className="text-xl font-bold mt-4">Akses Ditolak</h1>
        <p className="text-sm text-muted-foreground mt-2">
          Akun Anda tidak memiliki kewenangan untuk membuka halaman ini.
        </p>
      </div>
    </div>
  );
}

export default function RoleGuard({ roles, permission, children, redirect = false }) {
  const { user, hasPermission } = useAuth();
  const allowed = permission ? hasPermission(permission) : roles?.includes(user?.role);
  if (!allowed) {
    return redirect ? <Navigate to="/renja" replace /> : <AccessDenied />;
  }
  return children;
}
