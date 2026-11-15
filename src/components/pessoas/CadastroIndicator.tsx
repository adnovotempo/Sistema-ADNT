import { RequestMissingInformation } from './RequestMissingInformation';
import type { Pessoa } from '@/types/pessoa';
import { getMissingImportantFields } from '@/services/relatorios';
export function CadastroIndicator({ pessoa }: { pessoa: Pessoa }) {
  const missing = getMissingImportantFields(pessoa);
  const values = [pessoa.nome_preferencial, pessoa.foto_url, pessoa.data_nascimento, pessoa.sexo, pessoa.estado_civil, pessoa.cpf, pessoa.rg, pessoa.telefone, pessoa.whatsapp, pessoa.email, pessoa.cep, pessoa.endereco, pessoa.numero, pessoa.bairro, pessoa.cidade, pessoa.estado, pessoa.complemento, pessoa.conjuge_id, pessoa.pai_id, pessoa.mae_id, pessoa.data_batismo, pessoa.instrumento_musical, pessoa.observacoes];
  const onlyName = !values.some(value => value?.trim()) && !pessoa.batizado_aguas && !pessoa.dons_musicais?.length && !pessoa.cargos_eclesiasticos?.length && !pessoa.cargos_administrativos?.length;
  const label = missing.length === 0 ? 'Completo' : onlyName ? 'Somente nome' : 'Incompleto';
  const color = missing.length === 0 ? 'bg-green-600' : onlyName ? 'bg-red-600' : 'bg-yellow-500';
  return <div><details className="text-xs"><summary className="flex cursor-pointer items-center gap-2 whitespace-nowrap" aria-label={`Cadastro ${label}`}><span aria-hidden="true" className={`h-3 w-3 shrink-0 rounded-full ${color}`} />{label}</summary><p className="mt-2 max-w-xs leading-5 text-surface-600">{missing.length ? `Faltam: ${missing.join(', ')}.` : 'Todos os dados essenciais preenchidos.'}</p></details><RequestMissingInformation pessoa={pessoa} /></div>;
}
