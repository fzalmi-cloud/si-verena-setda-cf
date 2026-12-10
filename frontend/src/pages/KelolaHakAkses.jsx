import React, { useEffect, useMemo, useState } from 'react';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { AlertTriangle, Check, Loader2, Lock, RotateCcw, Save, Search, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';

const ROLE_LABELS = {
  admin: 'Administrator',
  kabag: 'Kepala Bagian (Kabag)',
  reviewer: 'Reviewer',
  verifikator: 'Verifikator Utama',
  verifikator_1: 'Verifikator 1',
  verifikator_2: 'Verifikator 2',
  verifikator_3: 'Verifikator 3',
  pimpinan: 'Pimpinan',
  biro_pengusul: 'Biro (generik)',
  biro_pemerintahan: 'Biro Pemerintahan & Otda',
  biro_kesra: 'Biro Kesra',
  biro_hukum: 'Biro Hukum',
  biro_adpem: 'Biro Administrasi Pembangunan',
  biro_perekonomian: 'Biro Perekonomian',
  biro_pbj: 'Biro PBJ',
  biro_adpim: 'Biro Administrasi Pimpinan',
  biro_umum: 'Biro Umum',
  biro_organisasi: 'Biro Organisasi',
};

const roleLabel = (role) => ROLE_LABELS[role] || role;

export default function KelolaHakAkses() {
  const [loading, setLoading] = useState(true);
  const [savingRole, setSavingRole] = useState('');
  const [permissions, setPermissions] = useState([]);
  const [roles, setRoles] = useState([]);
  const [biros, setBiros] = useState([]);
  const [selectedRole, setSelectedRole] = useState('');
  const [draft, setDraft] = useState({ permissions: [], all_biro: false, allowed_biros: [] });
  const [dirty, setDirty] = useState(false);
  const [search, setSearch] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const config = await api.getAccessConfig();
      setPermissions(Array.isArray(config?.permissions) ? config.permissions : []);
      setRoles(Array.isArray(config?.roles) ? config.roles : []);
      setBiros(Array.isArray(config?.biros) ? config.biros : []);
      const first = config?.roles?.[0]?.role || '';
      setSelectedRole(prev => prev || first);
    } catch (err) {
      toast.error('Gagal memuat konfigurasi hak akses: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const activeRole = useMemo(() => roles.find(r => r.role === selectedRole) || null, [roles, selectedRole]);

  useEffect(() => {
    if (!activeRole) {
      setDraft({ permissions: [], all_biro: false, allowed_biros: [] });
      setDirty(false);
      return;
    }
    setDraft({
      permissions: [...(activeRole.permissions || [])],
      all_biro: !!activeRole.all_biro,
      allowed_biros: [...(activeRole.allowed_biros || [])],
    });
    setDirty(false);
  }, [activeRole]);

  const grouped = useMemo(() => {
    const filtered = permissions.filter(p =>
      !search || p.label.toLowerCase().includes(search.toLowerCase()) || p.permission_key.includes(search.toLowerCase())
    );
    const map = new Map();
    for (const p of filtered) {
      if (!map.has(p.group_name)) map.set(p.group_name, []);
      map.get(p.group_name).push(p);
    }
    return [...map.entries()];
  }, [permissions, search]);

  const togglePermission = (key) => {
    const locked = selectedRole === 'admin' && ['access.manage', 'users.manage'].includes(key);
    if (locked) return;
    setDraft(prev => ({
      ...prev,
      permissions: prev.permissions.includes(key)
        ? prev.permissions.filter(p => p !== key)
        : [...prev.permissions, key],
    }));
    setDirty(true);
  };

  const toggleBiro = (nama) => {
    setDraft(prev => ({
      ...prev,
      allowed_biros: prev.allowed_biros.includes(nama)
        ? prev.allowed_biros.filter(b => b !== nama)
        : [...prev.allowed_biros, nama],
    }));
    setDirty(true);
  };

  const save = async () => {
    if (!selectedRole) return;
    setSavingRole(selectedRole);
    try {
      const result = await api.updateRoleAccess(selectedRole, draft);
      setRoles(prev => prev.map(r => r.role === selectedRole ? {
        ...r,
        permissions: result.permissions || [],
        all_biro: !!result.all_biro,
        allowed_biros: result.allowed_biros || [],
      } : r));
      setDirty(false);
      toast.success(`Hak akses ${roleLabel(selectedRole)} tersimpan. Berlaku maks. 30 detik; pengguna perlu refresh halaman.`);
    } catch (err) {
      toast.error('Gagal menyimpan: ' + err.message);
    } finally {
      setSavingRole('');
    }
  };

  if (loading) {
    return <div className="flex justify-center py-20"><Loader2 className="w-7 h-7 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-primary" /> Kelola Hak Akses
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Atur izin fitur dan lingkup biro untuk setiap role. Perubahan berlaku tanpa deploy ulang.
          </p>
        </div>
        <Button variant="outline" onClick={load}><RotateCcw className="w-4 h-4 mr-2" /> Muat Ulang</Button>
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start gap-2 text-xs text-amber-800">
        <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
        <p>
          Perubahan berlaku maksimal <strong>±30 detik</strong> setelah disimpan. Pengguna yang sedang login perlu
          <strong>refresh halaman</strong> agar menu menyesuaikan. Role <strong>Administrator</strong> selalu menyimpan izin
          Kelola Pengguna dan Kelola Hak Akses untuk mencegah sistem terkunci.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-card border border-border rounded-xl p-4 space-y-2">
          <label className="text-xs font-medium text-muted-foreground">Role</label>
          <Select value={selectedRole} onValueChange={setSelectedRole}>
            <SelectTrigger><SelectValue placeholder="Pilih role..." /></SelectTrigger>
            <SelectContent>
              {roles.map(r => <SelectItem key={r.role} value={r.role}>{roleLabel(r.role)}</SelectItem>)}
            </SelectContent>
          </Select>
          {dirty && <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">Belum disimpan</Badge>}
        </div>

        <div className="bg-card border border-border rounded-xl p-4 space-y-2">
          <label className="text-xs font-medium text-muted-foreground">Lingkup Biro</label>
          <Select
            value={draft.all_biro ? 'semua' : 'tertentu'}
            onValueChange={(v) => { setDraft(p => ({ ...p, all_biro: v === 'semua' })); setDirty(true); }}
          >
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="semua">Semua biro</SelectItem>
              <SelectItem value="tertentu">Biro tertentu</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-[11px] text-muted-foreground">
            {draft.all_biro ? 'Dapat melihat seluruh biro.' : `${draft.allowed_biros.length} biro dipilih.`}
          </p>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 space-y-2">
          <label className="text-xs font-medium text-muted-foreground">Ringkasan Izin</label>
          <p className="text-2xl font-bold text-primary">{draft.permissions.length}<span className="text-sm text-muted-foreground font-normal"> / {permissions.length}</span></p>
          <p className="text-[11px] text-muted-foreground">izin aktif untuk role ini</p>
        </div>
      </div>

      {!draft.all_biro && (
        <div className="bg-card border border-border rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className="text-sm font-semibold">Pilih Biro yang Boleh Diakses</p>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => { setDraft(p => ({ ...p, allowed_biros: [...biros] })); setDirty(true); }}>Pilih semua</Button>
              <Button size="sm" variant="outline" onClick={() => { setDraft(p => ({ ...p, allowed_biros: [] })); setDirty(true); }}>Kosongkan</Button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {biros.map(nama => (
              <label key={nama} className="flex items-start gap-2 p-2.5 rounded-lg border border-border hover:bg-muted/30 cursor-pointer text-xs">
                <Checkbox checked={draft.allowed_biros.includes(nama)} onCheckedChange={() => toggleBiro(nama)} className="mt-0.5" />
                <span>{nama}</span>
              </label>
            ))}
          </div>
          {draft.allowed_biros.length === 0 && (
            <p className="text-xs text-destructive">Role ini tidak akan dapat melihat data biro apa pun.</p>
          )}
        </div>
      )}

      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="p-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-semibold">Izin Fitur — {roleLabel(selectedRole)}</p>
          <div className="relative w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Cari izin..." className="pl-9 h-8 text-xs" />
          </div>
        </div>

        <div className="divide-y divide-border">
          {grouped.map(([group, items]) => (
            <div key={group} className="p-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{group}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {items.map(p => {
                  const checked = draft.permissions.includes(p.permission_key);
                  const locked = selectedRole === 'admin' && ['access.manage', 'users.manage'].includes(p.permission_key);
                  return (
                    <label
                      key={p.permission_key}
                      className={`flex items-start gap-3 p-3 rounded-lg border text-xs transition-colors ${checked ? 'border-primary/30 bg-primary/5' : 'border-border hover:bg-muted/30'} ${locked ? 'opacity-80' : 'cursor-pointer'}`}
                    >
                      <Checkbox checked={checked} disabled={locked} onCheckedChange={() => togglePermission(p.permission_key)} className="mt-0.5" />
                      <div className="space-y-0.5">
                        <p className="font-medium flex items-center gap-1">
                          {p.label}
                          {locked && <Lock className="w-3 h-3 text-muted-foreground" />}
                        </p>
                        <p className="text-muted-foreground">{p.description}</p>
                        <p className="text-[10px] font-mono text-muted-foreground/70">{p.permission_key}</p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="p-4 border-t border-border bg-muted/20 flex items-center justify-between gap-3 flex-wrap">
          <p className="text-xs text-muted-foreground">
            {dirty ? 'Ada perubahan yang belum disimpan.' : 'Konfigurasi sama dengan yang tersimpan.'}
          </p>
          <div className="flex items-center gap-2">
            <Button variant="outline" disabled={!dirty} onClick={() => {
              setDraft({
                permissions: [...(activeRole?.permissions || [])],
                all_biro: !!activeRole?.all_biro,
                allowed_biros: [...(activeRole?.allowed_biros || [])],
              });
              setDirty(false);
            }}>Batal</Button>
            <Button disabled={!dirty || savingRole === selectedRole} onClick={save}>
              {savingRole === selectedRole ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
              Simpan Hak Akses
            </Button>
          </div>
        </div>
      </div>

      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="p-4 border-b border-border">
          <p className="text-sm font-semibold">Ringkasan Semua Role</p>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/30">
                <TableHead className="text-xs font-semibold">Role</TableHead>
                <TableHead className="text-xs font-semibold">Jumlah Izin</TableHead>
                <TableHead className="text-xs font-semibold">Lingkup Biro</TableHead>
                <TableHead className="text-xs font-semibold">Izin Kunci</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {roles.map(r => (
                <TableRow key={r.role} className={r.role === selectedRole ? 'bg-primary/5' : ''}>
                  <TableCell className="text-xs font-medium">{roleLabel(r.role)}</TableCell>
                  <TableCell className="text-xs">{r.permissions?.length || 0}</TableCell>
                  <TableCell className="text-xs">
                    {r.all_biro ? <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">Semua biro</Badge> : <span>{r.allowed_biros?.length || 0} biro</span>}
                  </TableCell>
                  <TableCell className="text-xs">
                    <div className="flex flex-wrap gap-1">
                      {['access.manage', 'users.manage', 'setda.manage', 'verification.manage'].filter(k => r.permissions?.includes(k)).map(k => (
                        <Badge key={k} variant="outline" className="text-[9px] flex items-center gap-1"><Check className="w-2.5 h-2.5" />{k}</Badge>
                      ))}
                      {(!r.permissions || r.permissions.length === 0) && <span className="text-muted-foreground">-</span>}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
