import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/lib/AuthContext';
import { api } from '@/api/client';
import { getFileUrl } from "@/lib/utils";
import { filterBiroByRole, getSingleBiroForRole, isRestrictedRole } from '@/lib/roleAccess';
import { invalidateDataViews } from '@/lib/dataSync';
import TahunSelect from '@/components/TahunSelect';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { History, ExternalLink, Trash2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { SETDA_NAME } from '@/pages/UploadRenja';
import { format } from 'date-fns';

export default function RiwayatRevisi({ tahun: tahunProp, onTahunChange }) {
  const { user, access, hasPermission } = useAuth();
  const role = user?.role;
  const queryClient = useQueryClient();
  const [tahunLokal, setTahunLokal] = useState('2027');
  const tahun = tahunProp ?? tahunLokal;
  const setTahun = onTahunChange ?? setTahunLokal;
  const [deleting, setDeleting] = useState(null);
  const [selectedBiro, setSelectedBiro] = useState(getSingleBiroForRole(role, access) || '');
  const readOnly = !hasPermission('documents.delete');

  const { data: allBiroResp } = useQuery({
    queryKey: ['biro-list'],
    queryFn: () => api.list("biro"),
  });
  const allBiroList = Array.isArray(allBiroResp?.data) ? allBiroResp.data : [];
  const biroList = filterBiroByRole(role, allBiroList, access);

  const { data: dokumenResp } = useQuery({
    queryKey: ['dokumen-riwayat', selectedBiro, tahun],
    queryFn: () => selectedBiro
      ? api.list("dokumenrenja", { nama_biro: selectedBiro, tahun: parseInt(tahun), limit: 100 })
      : { data: [] },
    enabled: !!selectedBiro,
  });
  const dokumen = Array.isArray(dokumenResp?.data) ? dokumenResp.data : [];

  const { data: revisiResp } = useQuery({
    queryKey: ['revisi-list', selectedBiro, tahun],
    queryFn: () => selectedBiro
      ? api.list("riwayatrevisi", { nama_biro: selectedBiro, tahun: parseInt(tahun), limit: 50 })
      : { data: [] },
    enabled: !!selectedBiro,
  });
  const revisi = Array.isArray(revisiResp?.data) ? revisiResp.data : [];

  const allItems = [
    ...dokumen.map(d => ({ ...d, type: 'dokumen' })),
    ...revisi.map(r => ({ ...r, type: 'revisi' })),
  ].sort((a, b) => new Date(b.created_date) - new Date(a.created_date));

  // Hapus riwayat (type revisi -> riwayat_revisi; type dokumen -> dokumen_renja)
  const handleDelete = async (item) => {
    if (!window.confirm(`Hapus riwayat "${item.nama_file || item.jenis_dokumen}"?`)) return;
    setDeleting(item.id);
    try {
      if (item.type === 'revisi') await api.delete('revisi', item.id);
      else await api.delete('dokumenrenja', item.id);
      toast.success('Riwayat dihapus');
      invalidateDataViews(queryClient);
    } catch (err) {
      toast.error('Gagal hapus: ' + err.message);
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold">Riwayat Revisi</h1>
        <p className="text-sm text-muted-foreground mt-1">Tracking riwayat upload dan revisi dokumen Renja</p>
      </div>

      <div className="flex items-end gap-4 bg-card rounded-xl border border-border p-4">
        <div className="flex-1 max-w-xs">
          <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Biro / Unit</label>
          <Select value={selectedBiro} onValueChange={setSelectedBiro}>
            <SelectTrigger><SelectValue placeholder="Pilih biro/unit" /></SelectTrigger>
            <SelectContent>
              {biroList.map(b => (
                <SelectItem key={b.id} value={b.nama_biro}>{b.nama_biro}</SelectItem>
              ))}
              {!isRestrictedRole(role, access) && <SelectItem value={SETDA_NAME}>{SETDA_NAME}</SelectItem>}
            </SelectContent>
          </Select>
        </div>
        <div className="w-32">
          <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Tahun</label>
          <TahunSelect value={tahun} onValueChange={setTahun} />
        </div>
      </div>

      {allItems.length > 0 ? (
        <div className="bg-card rounded-xl border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/30">
                <TableHead className="text-xs font-semibold">Tanggal</TableHead>
                <TableHead className="text-xs font-semibold">Jenis</TableHead>
                <TableHead className="text-xs font-semibold">Nama File</TableHead>
                <TableHead className="text-xs font-semibold">Versi</TableHead>
                <TableHead className="text-xs font-semibold">Catatan</TableHead>
                <TableHead className="text-xs font-semibold text-center">File</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {allItems.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="text-xs">
                    {item.created_date ? format(new Date(item.created_date), 'dd MMM yyyy HH:mm') : '-'}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-[10px]">
                      {item.type === 'revisi' ? 'Revisi' : item.jenis_dokumen?.replace(/_/g, ' ') || '-'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm font-medium">
                    {item.nama_file || item.jenis_dokumen || '-'}
                  </TableCell>
                  <TableCell className="text-sm">v{item.versi || 1}</TableCell>
                  <TableCell className="text-xs text-muted-foreground max-w-xs truncate">
                    {item.catatan_upload || item.catatan_revisi || '-'}
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="flex items-center justify-center gap-1">
                      {item.file_url && (
                        <a href={getFileUrl(item.file_url)} target="_blank" rel="noopener noreferrer"
                          className="text-primary hover:text-primary/80">
                          <ExternalLink className="w-4 h-4 inline" />
                        </a>
                      )}
                      {!readOnly && (
                        <button
                          title="Hapus riwayat"
                          className="text-muted-foreground hover:text-destructive transition-colors"
                          onClick={() => handleDelete(item)}
                          disabled={deleting === item.id}
                        >
                          {deleting === item.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                        </button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="text-center py-16 text-muted-foreground">
          <History className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="text-sm">{selectedBiro ? 'Belum ada riwayat untuk unit ini' : 'Pilih biro/unit untuk melihat riwayat'}</p>
        </div>
      )}
    </div>
  );
}