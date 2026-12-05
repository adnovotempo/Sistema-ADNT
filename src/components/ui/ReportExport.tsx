import { useState } from 'react';
import { Download, ImageDown } from 'lucide-react';
import { Button } from './Button';
import { useToast } from '@/hooks/useToast';

export function ReportExport({ target, filename, disabled = false, landscape = false, width = 1100, image = 'png' }: { target: string; filename: string; disabled?: boolean; landscape?: boolean; width?: number; image?: 'png' | 'jpg' }) {
  const [busy, setBusy] = useState(false);
  const { showToast } = useToast();
  const save = async (format: 'pdf' | 'png' | 'jpg') => {
    if (busy) return;
    setBusy(true);
    try {
      const { exportReport } = await import('@/utils/reportExport');
      await exportReport(target, filename, format, landscape, width);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Não foi possível exportar o relatório.', 'error');
    } finally { setBusy(false); }
  };
  return <div className="flex flex-wrap gap-2 print:hidden" data-export-hide><Button variant="outline" disabled={disabled || busy} onClick={() => void save('pdf')}><Download size={16} />{busy ? 'Preparando...' : 'Baixar PDF'}</Button><Button variant="outline" disabled={disabled || busy} onClick={() => void save(image)}><ImageDown size={16} />{image === 'jpg' ? 'Baixar JPG' : 'Baixar imagem'}</Button></div>;
}
