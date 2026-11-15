import { Badge } from '@/components/ui/Badge';
import { PESSOA_STATUS_LABELS, type PessoaStatus } from '@/types/pessoa';

const tones: Record<PessoaStatus, 'success' | 'neutral' | 'warning' | 'error'> = {
  ativo: 'success',
  inativo: 'neutral',
  transferido: 'warning',
  falecido: 'error',
};

export function PessoaStatusBadge({ status }: { status: PessoaStatus }) {
  return <Badge tone={tones[status]}>{PESSOA_STATUS_LABELS[status]}</Badge>;
}
