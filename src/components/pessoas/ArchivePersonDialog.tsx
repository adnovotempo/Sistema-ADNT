import { useEffect, useState } from 'react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Textarea } from '@/components/ui/Textarea';
import { useToast } from '@/hooks/useToast';
import { arquivarPessoa } from '@/services/pessoas';

interface ArchivePersonDialogProps {
  person: { id: string; nome_completo: string } | null;
  onClose: () => void;
  onArchived: () => void | Promise<void>;
}

/** Arquiva o cadastro (não exclui): a pessoa fica inativa e pode ser desarquivada depois. */
export function ArchivePersonDialog({ person, onClose, onArchived }: ArchivePersonDialogProps) {
  const { showToast } = useToast();
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => { setReason(''); }, [person?.id]);

  const confirm = async () => {
    if (!person) return;
    setSaving(true);
    try {
      await arquivarPessoa(person.id, reason);
      showToast('Cadastro arquivado. Ele pode ser desarquivado a qualquer momento.', 'success');
      await onArchived();
    } catch {
      showToast('Não foi possível arquivar este cadastro.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return <ConfirmDialog open={Boolean(person)} tone="archive" title="Arquivar cadastro?" confirmLabel="Arquivar" loading={saving} onCancel={onClose} onConfirm={() => void confirm()}
    description={person ? `${person.nome_completo} ficará inativo(a) e sairá das listas. Nada é excluído: vínculos, família e histórico ficam guardados. Se voltar, é só desarquivar.` : ''}>
    <Textarea label="Motivo (opcional)" name="motivo_arquivamento" rows={2} maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Ex.: mudou de cidade, afastado" />
  </ConfirmDialog>;
}
