import React from 'react';
import { getFileUrl } from '@/lib/utils';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Download, ExternalLink, X } from 'lucide-react';

/**
 * Pratinjau dokumen TANPA pindah/buka halaman baru.
 * Pengguna tetap di halaman asal, bisa menutup dengan tombol Tutup/Esc.
 */
export default function FilePreviewDialog({ open, onClose, fileUrl, namaFile, onDownload }) {
  const src = fileUrl ? `${getFileUrl(fileUrl)}${getFileUrl(fileUrl).includes('?') ? '&' : '?'}inline=1` : '';

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose?.(); }}>
      <DialogContent className="max-w-5xl w-[95vw] h-[85vh] flex flex-col p-0 gap-0" aria-describedby={undefined}>
        <DialogHeader className="px-4 py-3 border-b border-border">
          <DialogTitle className="text-sm truncate pr-8">{namaFile || 'Pratinjau Dokumen'}</DialogTitle>
        </DialogHeader>

        <div className="flex-1 min-h-0 bg-muted/30">
          {src ? (
            <iframe
              src={src}
              title={namaFile || 'Pratinjau Dokumen'}
              className="w-full h-full border-0 bg-white"
            />
          ) : (
            <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
              Dokumen tidak tersedia
            </div>
          )}
        </div>

        <DialogFooter className="px-4 py-3 border-t border-border flex-row items-center justify-between sm:justify-between gap-2">
          <p className="text-[11px] text-muted-foreground hidden sm:block">
            Jika pratinjau kosong (format DOC/XLS), gunakan tombol Unduh.
          </p>
          <div className="flex items-center gap-2 ml-auto">
            {src && (
              <a href={src} target="_blank" rel="noopener noreferrer">
                <Button variant="outline" size="sm" className="gap-1 text-xs">
                  <ExternalLink className="w-3.5 h-3.5" /> Tab Baru
                </Button>
              </a>
            )}
            {onDownload && (
              <Button variant="outline" size="sm" className="gap-1 text-xs" onClick={onDownload}>
                <Download className="w-3.5 h-3.5" /> Unduh
              </Button>
            )}
            <Button size="sm" className="gap-1 text-xs" onClick={onClose}>
              <X className="w-3.5 h-3.5" /> Tutup
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
