import { IMPORTANT_FIELDS, fieldIsEmpty } from '@/utils/memberCompleteness';
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, ImagePlus, Loader2, Save, Trash2, UserRound } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { BrazilianDateInput } from '@/components/ui/BrazilianDateInput';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useCongregation } from '@/hooks/useCongregation';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useToast } from '@/hooks/useToast';
import { buscarEnderecoPorCep, CepNaoEncontradoError } from '@/services/cep';
import { listarFamiliasParaSelecao } from '@/services/familias';
import { criarUrlFotoPessoa, excluirFotoPessoa, processarFotoPessoa, uploadFotoPessoa, validarFotoPessoa } from '@/services/pessoaFotos';
import { atualizarPessoa, buscarPessoaPorId, criarPessoa, listarPessoasParaSelecao, salvarRelacoesFamilia } from '@/services/pessoas';
import type { Familia } from '@/types/familia';
import { ADMINISTRATIVE_OFFICES, ECCLESIASTICAL_OFFICES, GIFTS_AND_SKILLS, MUSICAL_INSTRUMENTS } from '@/types/membership';
import {
  PESSOA_ESTADO_CIVIL_LABELS,
  PESSOA_PAPEL_FAMILIA_LABELS,
  PESSOA_STATUS_LABELS,
  type PessoaCreateInput,
  type PessoaEstadoCivil,
  type PessoaPapelFamilia,
  type PessoaSelectOption,
  type PessoaStatus,
} from '@/types/pessoa';
import { isoDateToBrazilian, parseBrazilianDate, todayIsoDate } from '@/utils/date';
import { formatCongregationLabel } from '@/utils/format';
import { formatCep, formatCpf, formatPhoneBr, formatRg, getLocalPhoneDigits, isValidEmail, onlyDigits } from '@/utils/masks';

interface PessoaFormData {
  familia_id: string;
  congregacao_id: string;
  nome_completo: string;
  nome_preferencial: string;
  data_nascimento: string;
  sexo: string;
  estado_civil: '' | PessoaEstadoCivil;
  conjuge_convertido: '' | 'sim' | 'nao';
  conjuge_id: string;
  pai_id: string;
  mae_id: string;
  cpf: string;
  rg: string;
  telefone: string;
  whatsapp: string;
  email: string;
  cep: string;
  endereco: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  estado: string;
  data_cadastro: string;
  data_batismo: string;
  batizado_aguas: boolean;
  dons_musicais: string[];
  instrumento_musical: string;
  cargos_eclesiasticos: string[];
  cargos_administrativos: string[];
  status: PessoaStatus;
  observacoes: string;
  papel_familia: '' | PessoaPapelFamilia;
}

const hojeIso = todayIsoDate();
const hoje = isoDateToBrazilian(hojeIso);
const EMPTY_FORM: PessoaFormData = {
  familia_id: '', congregacao_id: '', nome_completo: '', nome_preferencial: '',
  data_nascimento: '', sexo: '', estado_civil: '', conjuge_convertido: '', conjuge_id: '', pai_id: '', mae_id: '',
  cpf: '', rg: '', telefone: '', whatsapp: '',
  email: '', cep: '', endereco: '', numero: '', complemento: '', bairro: '',
  cidade: '', estado: '', data_cadastro: hoje, data_batismo: '', batizado_aguas: false,
  dons_musicais: [], instrumento_musical: '', cargos_eclesiasticos: [], cargos_administrativos: [], status: 'ativo',
  observacoes: '', papel_familia: '',
};

const nullable = (value: string): string | null => value.trim() || null;

export function PessoaFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const { congregacoes, congregacaoAtualId } = useCongregation();
  const { usuario } = useCurrentUser();
  // Cargos (inclusive Maestro do Coral e Líder do Diaconato) só pela secretaria e pelo pastor.
  const canSetOffices = ['secretaria_geral', 'secretaria_congregacao', 'pastor'].includes(usuario?.role ?? '');
  const { showToast } = useToast();
  const isGlobal = usuario?.scope === 'global';
  const numeroInputRef = useRef<HTMLInputElement>(null);
  const cepRequestRef = useRef<AbortController | null>(null);
  const lastCepRef = useRef('');

  const [form, setForm] = useState<PessoaFormData>(EMPTY_FORM);
  const [notApplicable, setNotApplicable] = useState<string[]>([]);
  const [fotoUrl, setFotoUrl] = useState<string | null>(null);
  const [fotoFile, setFotoFile] = useState<File | null>(null);
  const [fotoPreview, setFotoPreview] = useState<string | null>(null);
  const [removerFoto, setRemoverFoto] = useState(false);
  const [fotoError, setFotoError] = useState('');
  const [fotoProcessing, setFotoProcessing] = useState(false);
  const [familias, setFamilias] = useState<Array<Pick<Familia, 'id' | 'nome'>>>([]);
  const [pessoas, setPessoas] = useState<PessoaSelectOption[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(editing);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cepLoading, setCepLoading] = useState(false);

  useEffect(() => {
    if (editing || !usuario) return;
    const defaultCongregacao = isGlobal ? congregacaoAtualId ?? congregacoes[0]?.id ?? '' : usuario.congregacao_id ?? '';
    setForm((current) => ({ ...current, congregacao_id: defaultCongregacao }));
  }, [congregacaoAtualId, congregacoes, editing, isGlobal, usuario]);

  useEffect(() => {
    let active = true;
    void Promise.allSettled([listarFamiliasParaSelecao(), listarPessoasParaSelecao()])
      .then(([familyResult, personResult]) => {
        if (!active) return;
        if (familyResult.status === 'fulfilled') setFamilias(familyResult.value);
        else {
          console.error('Carregamento de famílias para vínculo:', familyResult.reason);
          showToast('Não foi possível carregar a lista de famílias. Os vínculos atuais foram preservados.', 'error');
        }
        if (personResult.status === 'fulfilled') setPessoas(personResult.value);
        else {
          console.error('Carregamento de pessoas para vínculo:', personResult.reason);
          showToast('Não foi possível carregar a lista de parentes. Os vínculos atuais foram preservados.', 'error');
        }
      });
    return () => { active = false; };
  }, [showToast]);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    setLoadError(false);
    void buscarPessoaPorId(id)
      .then((pessoa) => {
        if (!active) return;
        if (!pessoa) {
          setLoadError(true);
          return;
        }
        setFotoUrl(pessoa.foto_url);
        setNotApplicable(pessoa.dados_nao_aplicaveis ?? []);
        setForm({
          familia_id: pessoa.familia_id ?? '', congregacao_id: pessoa.congregacao_id,
          nome_completo: pessoa.nome_completo, nome_preferencial: pessoa.nome_preferencial ?? '',
          data_nascimento: isoDateToBrazilian(pessoa.data_nascimento), sexo: pessoa.sexo ?? '',
          estado_civil: pessoa.estado_civil ?? '',
          conjuge_convertido: pessoa.conjuge_convertido === null ? '' : pessoa.conjuge_convertido ? 'sim' : 'nao',
          conjuge_id: pessoa.conjuge_id ?? '', pai_id: pessoa.pai_id ?? '', mae_id: pessoa.mae_id ?? '', cpf: formatCpf(pessoa.cpf ?? ''),
          rg: formatRg(pessoa.rg ?? ''), telefone: formatPhoneBr(pessoa.telefone ?? ''), whatsapp: formatPhoneBr(pessoa.whatsapp ?? ''),
          email: pessoa.email ?? '', cep: formatCep(pessoa.cep ?? ''), endereco: pessoa.endereco ?? '',
          numero: pessoa.numero ?? '', complemento: pessoa.complemento ?? '', bairro: pessoa.bairro ?? '',
          cidade: pessoa.cidade ?? '', estado: pessoa.estado ?? '', data_cadastro: isoDateToBrazilian(pessoa.data_cadastro),
          data_batismo: isoDateToBrazilian(pessoa.data_batismo), batizado_aguas: pessoa.batizado_aguas,
          dons_musicais: pessoa.dons_musicais?.slice(0, 1) ?? [], instrumento_musical: pessoa.instrumento_musical ?? '',
          cargos_eclesiasticos: pessoa.cargos_eclesiasticos?.slice(0, 1) ?? [],
          cargos_administrativos: pessoa.cargos_administrativos ?? [], status: pessoa.status, observacoes: pessoa.observacoes ?? '',
          papel_familia: pessoa.papel_familia ?? '',
        });
      })
      .catch(() => { if (active) setLoadError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    if (!fotoFile) return;
    const objectUrl = URL.createObjectURL(fotoFile);
    setFotoPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [fotoFile]);

  useEffect(() => {
    if (!fotoUrl || fotoFile || removerFoto) return;
    let active = true;
    void criarUrlFotoPessoa(fotoUrl)
      .then((url) => { if (active) setFotoPreview(url); })
      .catch(() => { if (active) setFotoPreview(null); });
    return () => { active = false; };
  }, [fotoFile, fotoUrl, removerFoto]);

  useEffect(() => () => cepRequestRef.current?.abort(), []);

  const title = editing ? 'Editar pessoa' : 'Nova pessoa';
  const selectedCongregacao = useMemo(() => congregacoes.find((item) => item.id === form.congregacao_id), [congregacoes, form.congregacao_id]);

  const updateField = (field: keyof PessoaFormData, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    if (errors[field]) setErrors((current) => ({ ...current, [field]: '' }));
  };

  const consultarCep = async (value: string) => {
    const digits = onlyDigits(value);
    if (digits.length !== 8 || lastCepRef.current === digits) return;

    cepRequestRef.current?.abort();
    const controller = new AbortController();
    cepRequestRef.current = controller;
    lastCepRef.current = digits;
    setCepLoading(true);
    setErrors((current) => ({ ...current, cep: '' }));

    try {
      const endereco = await buscarEnderecoPorCep(value, controller.signal);
      setForm((current) => ({
        ...current,
        cep: formatCep(endereco.cep),
        endereco: endereco.endereco,
        complemento: endereco.complemento || current.complemento,
        bairro: endereco.bairro,
        cidade: endereco.cidade,
        estado: endereco.estado.toUpperCase(),
      }));
      window.setTimeout(() => numeroInputRef.current?.focus(), 0);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      lastCepRef.current = '';
      const message = error instanceof CepNaoEncontradoError
        ? error.message
        : 'Não foi possível consultar o CEP. Preencha o endereço manualmente.';
      setErrors((current) => ({ ...current, cep: message }));
    } finally {
      if (cepRequestRef.current === controller) setCepLoading(false);
    }
  };

  const handleCepChange = (value: string) => {
    const masked = formatCep(value);
    updateField('cep', masked);
    const digits = onlyDigits(masked);
    if (digits.length < 8) {
      lastCepRef.current = '';
      cepRequestRef.current?.abort();
      setCepLoading(false);
      return;
    }
    void consultarCep(masked);
  };

  const handleFotoChange = async (file?: File) => {
    if (!file) return;
    const validationError = validarFotoPessoa(file);
    if (validationError) {
      setFotoError(validationError);
      return;
    }
    setFotoProcessing(true);
    setFotoError('');
    try {
      const processedFile = await processarFotoPessoa(file);
      setRemoverFoto(false);
      setFotoFile(processedFile);
    } catch (error) {
      setFotoFile(null);
      setFotoError(error instanceof Error ? error.message : 'Não foi possível preparar a imagem selecionada.');
    } finally {
      setFotoProcessing(false);
    }
  };

  const handleRemoveFoto = () => {
    setFotoFile(null);
    setFotoPreview(null);
    setFotoError('');
    setRemoverFoto(Boolean(fotoUrl));
  };

  const validate = () => {
    const next: Record<string, string> = {};
    if (!form.nome_completo.trim()) next.nome_completo = 'Informe o nome completo.';
    const congregacaoId = isGlobal ? form.congregacao_id : usuario?.congregacao_id;
    if (!congregacaoId) next.congregacao_id = 'Selecione uma congregação.';
    if (form.cpf && onlyDigits(form.cpf).length !== 11) next.cpf = 'Informe os 11 dígitos do CPF.';
    if (form.rg && form.rg.replace(/[^\dX]/gi, '').length !== 9) next.rg = 'Informe os 9 caracteres do RG.';
    if (form.telefone && ![10, 11].includes(getLocalPhoneDigits(form.telefone).length)) next.telefone = 'Informe DDD e número do telefone.';
    if (form.whatsapp && ![10, 11].includes(getLocalPhoneDigits(form.whatsapp).length)) next.whatsapp = 'Informe DDD e número do WhatsApp.';
    if (form.email && !isValidEmail(form.email)) next.email = 'Informe um e-mail válido com @ e domínio.';
    if (form.cep && onlyDigits(form.cep).length !== 8) next.cep = 'Informe os 8 dígitos do CEP.';
    const birthDate = parseBrazilianDate(form.data_nascimento);
    if (birthDate.error) next.data_nascimento = birthDate.error;
    const registrationDate = parseBrazilianDate(form.data_cadastro);
    if (!form.data_cadastro) next.data_cadastro = 'Informe a data de cadastro.';
    else if (registrationDate.error) next.data_cadastro = registrationDate.error.replace('nascimento', 'cadastro');
    const baptismDate = parseBrazilianDate(form.data_batismo);
    if (form.data_batismo && baptismDate.error) next.data_batismo = baptismDate.error.replace('nascimento', 'batismo');
    if (form.estado_civil === 'casado' && !form.conjuge_convertido) next.conjuge_convertido = 'Informe se o cônjuge é convertido.';
    if (form.conjuge_id && form.conjuge_id === id) next.conjuge_id = 'A pessoa não pode ser vinculada como o próprio cônjuge.';
    if (form.dons_musicais[0] === 'Instrumento Musical' && !form.instrumento_musical) next.instrumento_musical = 'Selecione o instrumento.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving || fotoProcessing || !validate()) return;
    const congregacaoId = isGlobal ? form.congregacao_id : usuario?.congregacao_id ?? '';
    setSaving(true);
    let uploadedFotoPath: string | null = null;
    let savedPessoaId: string | null = null;
    try {
      let nextFotoUrl = removerFoto ? null : fotoUrl;
      if (fotoFile) {
        uploadedFotoPath = await uploadFotoPessoa(fotoFile, congregacaoId);
        nextFotoUrl = uploadedFotoPath;
      }

      const input: PessoaCreateInput = {
        familia_id: nullable(form.familia_id),
        congregacao_id: congregacaoId,
        nome_completo: form.nome_completo.trim(),
        nome_preferencial: nullable(form.nome_preferencial),
        data_nascimento: parseBrazilianDate(form.data_nascimento).iso,
        sexo: nullable(form.sexo),
        estado_civil: form.estado_civil || null,
        conjuge_convertido: form.estado_civil === 'casado' ? form.conjuge_convertido === 'sim' : null,
        conjuge_id: form.estado_civil === 'casado' ? nullable(form.conjuge_id) : null,
        cpf: nullable(form.cpf),
        rg: nullable(form.rg),
        telefone: nullable(form.telefone),
        whatsapp: nullable(form.whatsapp),
        email: nullable(form.email),
        cep: nullable(form.cep),
        endereco: nullable(form.endereco),
        numero: nullable(form.numero),
        complemento: nullable(form.complemento),
        bairro: nullable(form.bairro),
        cidade: nullable(form.cidade),
        estado: nullable(form.estado)?.toUpperCase() ?? null,
        data_cadastro: parseBrazilianDate(form.data_cadastro).iso ?? hojeIso,
        data_batismo: parseBrazilianDate(form.data_batismo).iso,
        batizado_aguas: form.batizado_aguas,
        dons_musicais: form.dons_musicais,
        instrumento_musical: form.dons_musicais[0] === 'Instrumento Musical' ? nullable(form.instrumento_musical) : null,
        cargos_eclesiasticos: form.cargos_eclesiasticos,
        cargos_administrativos: form.cargos_administrativos,
        status: form.status,
        foto_url: nextFotoUrl,
        observacoes: nullable(form.observacoes),
        papel_familia: form.familia_id ? form.papel_familia || null : null,
      };

      input.dados_nao_aplicaveis = notApplicable.filter(key => {
        const field = IMPORTANT_FIELDS.find(([k]) => k === key);
        return field && fieldIsEmpty(input, field[0]);
      });
      // Spouse reciprocity is updated by the existing RPC, not overwritten before it reads the old link.
      const { conjuge_id: desiredSpouse, estado_civil: desiredStatus, conjuge_convertido: desiredConverted, ...personInput } = input;
      const pessoa = id ? await atualizarPessoa(id, personInput) : await criarPessoa({ ...personInput, conjuge_id: null, estado_civil: desiredStatus, conjuge_convertido: desiredConverted });
      savedPessoaId = pessoa.id;
      await salvarRelacoesFamilia(
        pessoa.id,
        form.estado_civil || null,
        form.estado_civil === 'casado' ? form.conjuge_convertido === 'sim' : null,
        desiredSpouse, nullable(form.pai_id), nullable(form.mae_id),
      );
      if (fotoUrl && fotoUrl !== nextFotoUrl) {
        try {
          await excluirFotoPessoa(fotoUrl);
        } catch {
          // A pessoa foi salva; uma falha de limpeza da foto antiga não deve desfazer o cadastro.
        }
      }
      showToast(id ? 'Pessoa atualizada com sucesso.' : 'Pessoa cadastrada com sucesso.', 'success');
      navigate(`/dashboard/pessoas/${pessoa.id}`, { replace: true });
    } catch (error) {
      if (savedPessoaId) {
        showToast(error && typeof error === 'object' && 'message' in error && String(error.message).includes('família') ? String(error.message) : 'O cadastro foi salvo, mas os vínculos familiares não foram concluídos. Revise a família e tente salvar novamente.', 'error');
        if (!id) navigate(`/dashboard/pessoas/${savedPessoaId}/editar`, {replace:true});
        return;
      }
      if (uploadedFotoPath) {
        try {
          await excluirFotoPessoa(uploadedFotoPath);
        } catch {
          // O upload órfão continuará privado e pode ser removido posteriormente.
        }
      }
      showToast(error && typeof error === 'object' && 'message' in error && String(error.message).startsWith('Somente a secretaria') ? String(error.message) : 'Não foi possível salvar o cadastro ou enviar a foto. Verifique os dados e tente novamente.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="container-page py-10"><div className="h-9 w-64 animate-pulse rounded-lg bg-surface-200" /><div className="mt-7 h-[520px] animate-pulse rounded-2xl bg-surface-100" /></div>;
  if (loadError) return <div className="container-page py-10"><Card className="p-8 text-center"><h1 className="text-xl font-bold text-surface-950">Cadastro não encontrado</h1><p className="mt-2 text-sm text-surface-600">Não foi possível carregar esta pessoa.</p><Button className="mt-5" variant="outline" onClick={() => navigate('/dashboard/pessoas')}>Voltar para Pessoas</Button></Card></div>;

  return (
    <div className="container-page py-8 sm:py-10">
      <button type="button" onClick={() => navigate(editing && id ? `/dashboard/pessoas/${id}` : '/dashboard/pessoas')} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-surface-600 hover:text-primary-700"><ArrowLeft size={17} />Voltar</button>
      <SectionHeading eyebrow="Pessoas" title={title} description={editing ? 'Atualize os dados necessários e salve as alterações.' : 'Preencha os dados disponíveis. Os campos obrigatórios estão identificados.'} />

      <form className="mt-7 space-y-6" onSubmit={(event) => void handleSubmit(event)} noValidate>
        <FormSection title="Foto da pessoa">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="flex h-32 w-32 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-surface-200 bg-surface-100 text-surface-400">
              {fotoPreview
                ? <img src={fotoPreview} alt={`Foto de ${form.nome_completo || 'pessoa'}`} className="h-full w-full object-cover" />
                : <UserRound size={44} aria-hidden="true" />}
            </div>
            <div>
              <p className="text-sm font-semibold text-surface-800">Imagem de perfil</p>
              <p className="mt-1 max-w-xl text-sm leading-6 text-surface-600">Selecione uma foto JPG, PNG ou WebP. O sistema corrige a orientação, reduz proporcionalmente para no máximo 1000 × 1000 px e comprime a imagem antes do envio.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <input id="foto_pessoa" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={saving || fotoProcessing} onChange={(event) => { void handleFotoChange(event.target.files?.[0]); event.currentTarget.value = ''; }} />
                <label htmlFor="foto_pessoa" aria-disabled={saving || fotoProcessing} className={`inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-surface-300 bg-white px-4 text-sm font-semibold text-surface-800 transition ${saving || fotoProcessing ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:border-primary-400 hover:bg-primary-50 hover:text-primary-800'}`}>
                  {fotoProcessing ? <Loader2 size={17} className="animate-spin" /> : <ImagePlus size={17} />}{fotoProcessing ? 'Preparando foto...' : fotoPreview ? 'Trocar foto' : 'Selecionar foto'}
                </label>
                {fotoPreview && <Button variant="ghost" onClick={handleRemoveFoto} disabled={saving || fotoProcessing}><Trash2 size={16} />Remover</Button>}
              </div>
              {fotoError && <p className="mt-2 text-xs font-medium text-error-700">{fotoError}</p>}
            </div>
          </div>
        </FormSection>

        <FormSection title="Identificação">
          <div className="grid gap-4 md:grid-cols-2">
            <Input name="nome_completo" label="Nome completo *" value={form.nome_completo} error={errors.nome_completo} onChange={(event) => updateField('nome_completo', event.target.value)} />
            <Input name="nome_preferencial" label="Nome preferencial" value={form.nome_preferencial} onChange={(event) => updateField('nome_preferencial', event.target.value)} />
            <BrazilianDateInput name="data_nascimento" label="Data de nascimento" value={form.data_nascimento} error={errors.data_nascimento} onChange={(value) => updateField('data_nascimento', value)} />
            <Select name="pai_id" label="Pai (pessoa cadastrada)" value={form.pai_id} onChange={event => updateField('pai_id', event.target.value)}><option value="">Não vinculado</option>{pessoas.filter(p => p.id !== id && p.id !== form.mae_id && p.id !== form.conjuge_id).map(p => <option key={p.id} value={p.id}>{p.nome_completo}</option>)}</Select>
            <Select name="mae_id" label="Mãe (pessoa cadastrada)" value={form.mae_id} onChange={event => updateField('mae_id', event.target.value)}><option value="">Não vinculada</option>{pessoas.filter(p => p.id !== id && p.id !== form.pai_id && p.id !== form.conjuge_id).map(p => <option key={p.id} value={p.id}>{p.nome_completo}</option>)}</Select>
            <p className="text-xs leading-6 text-surface-500 sm:col-span-2">Vincule os pais no cadastro dos filhos. Ao salvar, o sistema cria ou completa o núcleo familiar. Famílias diferentes não são unidas automaticamente; revise os vínculos na aba Famílias. Remover a filiação não exclui a família existente.</p>
            <Select name="sexo" label="Sexo" value={form.sexo} onChange={(event) => updateField('sexo', event.target.value)}><option value="">Não informado</option><option value="masculino">Masculino</option><option value="feminino">Feminino</option></Select>
            <Select
              name="estado_civil"
              label="Estado civil"
              value={form.estado_civil}
              onChange={(event) => {
                const value = event.target.value as PessoaFormData['estado_civil'];
                setForm((current) => ({
                  ...current,
                  estado_civil: value,
                  conjuge_convertido: value === 'casado' ? current.conjuge_convertido : '',
                  conjuge_id: value === 'casado' ? current.conjuge_id : '',
                }));
              }}
            >
              <option value="">Não informado</option>
              {Object.entries(PESSOA_ESTADO_CIVIL_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
            {form.estado_civil === 'casado' && (
              <Select name="conjuge_convertido" label="O cônjuge é convertido? *" value={form.conjuge_convertido} error={errors.conjuge_convertido} onChange={(event) => {
                const value = event.target.value;
                setForm((current) => ({ ...current, conjuge_convertido: value as PessoaFormData['conjuge_convertido'], conjuge_id: value === 'nao' ? '' : current.conjuge_id }));
              }}>
                <option value="">Selecione</option>
                <option value="sim">Sim</option>
                <option value="nao">Não</option>
              </Select>
            )}
            {form.estado_civil === 'casado' && (
              <Select name="conjuge_id" label="Cônjuge cadastrado na igreja" value={form.conjuge_id} error={errors.conjuge_id} onChange={(event) => {
                updateField('conjuge_id', event.target.value);
                if (event.target.value) updateField('conjuge_convertido', 'sim');
              }}>
                <option value="">O cônjuge não está cadastrado</option>
                {pessoas.filter((pessoa) => pessoa.id !== id).map((pessoa) => <option key={pessoa.id} value={pessoa.id}>{pessoa.nome_completo}</option>)}
              </Select>
            )}
            <Input name="cpf" label="CPF" value={form.cpf} error={errors.cpf} onChange={(event) => updateField('cpf', formatCpf(event.target.value))} inputMode="numeric" maxLength={14} placeholder="000.000.000-00" />
            <Input name="rg" label="RG" value={form.rg} error={errors.rg} onChange={(event) => updateField('rg', formatRg(event.target.value))} maxLength={12} placeholder="00.000.000-0" />
            <Select name="status" label="Status" value={form.status} onChange={(event) => updateField('status', event.target.value)}>{(Object.entries(PESSOA_STATUS_LABELS) as Array<[PessoaStatus, string]>).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
          </div>
        </FormSection>

        <FormSection title="Igreja">
          <div className="grid gap-4 md:grid-cols-2">
            {isGlobal ? <Select name="congregacao_id" label="Congregação *" value={form.congregacao_id} error={errors.congregacao_id} onChange={(event) => updateField('congregacao_id', event.target.value)}><option value="">Selecione</option>{congregacoes.map((item) => <option key={item.id} value={item.id}>{formatCongregationLabel(item.nome_curto, item.nome)}</option>)}</Select> : <Input label="Congregação *" value={selectedCongregacao ? formatCongregationLabel(selectedCongregacao.nome_curto, selectedCongregacao.nome) : 'Congregação do usuário'} disabled error={errors.congregacao_id} />}
            <Select name="familia_id" label="Família" value={form.familia_id} onChange={(event) => {
              updateField('familia_id', event.target.value);
              if (!event.target.value) setForm((current) => ({ ...current, papel_familia: '' }));
            }}><option value="">Sem família vinculada</option>{familias.map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}</Select>
            {form.familia_id && <Select name="papel_familia" label="Papel na família" value={form.papel_familia} onChange={(event) => updateField('papel_familia', event.target.value)}><option value="">Não definido</option>{Object.entries(PESSOA_PAPEL_FAMILIA_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>}
            <BrazilianDateInput name="data_cadastro" label="Data de cadastro *" value={form.data_cadastro} error={errors.data_cadastro} autoComplete="off" onChange={(value) => updateField('data_cadastro', value)} />
            <label className="flex min-h-11 items-center gap-3 rounded-xl border border-surface-200 bg-surface-50 px-4 py-3">
              <input type="checkbox" checked={form.batizado_aguas} onChange={(event) => setForm((current) => ({ ...current, batizado_aguas: event.target.checked, data_batismo: event.target.checked ? current.data_batismo : '' }))} className="h-4 w-4 accent-primary-600" />
              <span><span className="block text-sm font-bold text-surface-900">Batizado nas águas</span><span className="text-xs text-surface-500">Marque quando o membro já tiver sido batizado.</span></span>
            </label>
            {form.batizado_aguas && <BrazilianDateInput name="data_batismo" label="Data de batismo" value={form.data_batismo} error={errors.data_batismo} autoComplete="off" onChange={(value) => updateField('data_batismo', value)} />}
          </div>
          <div className="mt-6 space-y-6 border-t border-surface-100 pt-6">
            {!canSetOffices && <p className="rounded-xl bg-surface-50 px-4 py-3 text-xs font-semibold text-surface-600">Somente a secretaria ou o pastor podem alterar cargos.</p>}
            <Select name="cargo_eclesiastico" label="Cargo eclesiástico" disabled={!canSetOffices} value={form.cargos_eclesiasticos[0] ?? ''} onChange={(event) => setForm((current) => ({ ...current, cargos_eclesiasticos: event.target.value ? [event.target.value] : [] }))}>
              <option value="">Nenhum cargo eclesiástico</option>
              {ECCLESIASTICAL_OFFICES.map((office) => <option key={office} value={office}>{office}</option>)}
            </Select>
            <ChoiceGrid title="Cargos administrativos" disabled={!canSetOffices} options={ADMINISTRATIVE_OFFICES} selected={form.cargos_administrativos} onChange={(items) => setForm((current) => ({ ...current, cargos_administrativos: items }))} />
          </div>
        </FormSection>

        <FormSection title="Dons e Habilidades">
          <p className="mb-4 text-sm leading-6 text-surface-600">Selecione a principal habilidade com que esta pessoa pode contribuir na igreja. Use a pesquisa dentro da lista para localizar rapidamente.</p>
          <div className="grid gap-4 md:grid-cols-2">
            <Select name="dom_habilidade" label="Dom ou habilidade" value={form.dons_musicais[0] ?? ''} onChange={(event) => setForm((current) => ({ ...current, dons_musicais: event.target.value ? [event.target.value] : [], instrumento_musical: event.target.value === 'Instrumento Musical' ? current.instrumento_musical : '' }))}>
              <option value="">Não informado</option>
              {GIFTS_AND_SKILLS.map((skill) => <option key={skill} value={skill}>{skill}</option>)}
            </Select>
            {form.dons_musicais[0] === 'Instrumento Musical' && (
              <Select name="instrumento_musical" label="Instrumento musical *" value={form.instrumento_musical} error={errors.instrumento_musical} onChange={(event) => updateField('instrumento_musical', event.target.value)}>
                <option value="">Selecione o instrumento</option>
                {MUSICAL_INSTRUMENTS.map((instrument) => <option key={instrument} value={instrument}>{instrument}</option>)}
              </Select>
            )}
          </div>
        </FormSection>

        <FormSection title="Contato">
          <div className="grid gap-4 md:grid-cols-3"><Input name="telefone" label="Telefone" value={form.telefone} error={errors.telefone} onChange={(event) => updateField('telefone', formatPhoneBr(event.target.value))} inputMode="tel" maxLength={19} placeholder="+55 (19) 99999-9999" /><Input name="whatsapp" label="WhatsApp" value={form.whatsapp} error={errors.whatsapp} onChange={(event) => updateField('whatsapp', formatPhoneBr(event.target.value))} inputMode="tel" maxLength={19} placeholder="+55 (19) 99999-9999" /><Input name="email" type="email" label="E-mail" value={form.email} error={errors.email} onChange={(event) => updateField('email', event.target.value)} inputMode="email" autoComplete="email" placeholder="nome@exemplo.com" /></div>
        </FormSection>

        <FormSection title="Endereço">
          <div className="grid gap-4 md:grid-cols-6">
            <div className="md:col-span-2"><Input name="cep" label="CEP" value={form.cep} error={errors.cep} onChange={(event) => handleCepChange(event.target.value)} onBlur={() => void consultarCep(form.cep)} inputMode="numeric" maxLength={9} placeholder="00000-000" aria-busy={cepLoading} />{cepLoading && <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-primary-700"><Loader2 size={13} className="animate-spin" />Buscando endereço...</p>}</div>
            <Input name="endereco" label="Endereço" value={form.endereco} onChange={(event) => updateField('endereco', event.target.value)} containerClassName="md:col-span-4" />
            <Input ref={numeroInputRef} name="numero" label="Número" value={form.numero} onChange={(event) => updateField('numero', event.target.value)} containerClassName="md:col-span-1" />
            <Input name="complemento" label="Complemento" value={form.complemento} onChange={(event) => updateField('complemento', event.target.value)} containerClassName="md:col-span-2" />
            <Input name="bairro" label="Bairro" value={form.bairro} onChange={(event) => updateField('bairro', event.target.value)} containerClassName="md:col-span-3" />
            <Input name="cidade" label="Cidade" value={form.cidade} onChange={(event) => updateField('cidade', event.target.value)} containerClassName="md:col-span-4" />
            <Input name="estado" label="UF" value={form.estado} maxLength={2} onChange={(event) => updateField('estado', event.target.value.toUpperCase())} className="uppercase" containerClassName="md:col-span-2" />
          </div>
        </FormSection>

        <FormSection title="Dados que a pessoa não possui ou que não se aplicam">
          <p className="mb-4 text-sm text-surface-600">Marque somente quando a pessoa ou responsável confirmar. Esses campos deixam de contar como pendência e não serão pedidos no WhatsApp. Desmarque para voltar a solicitar.</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{IMPORTANT_FIELDS.filter(([key]) => key !== 'nome_completo').map(([key, label]) => {
            const empty = fieldIsEmpty({ ...form, estado_civil: form.estado_civil || null, conjuge_convertido: form.conjuge_convertido === '' ? null : form.conjuge_convertido === 'sim', foto_url: fotoFile ? 'nova-foto' : removerFoto ? null : fotoUrl }, key);
            return <label key={key} className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${!empty ? 'opacity-50' : ''}`}><input type="checkbox" className="mt-1" checked={empty && notApplicable.includes(key)} disabled={saving || !empty} onChange={event => setNotApplicable(current => event.target.checked ? [...current, key] : current.filter(item => item !== key))} /><span>{label}<span className="block text-xs text-surface-500">{empty ? 'Não possui / não se aplica' : 'Dado já preenchido'}</span></span></label>;
          })}</div>
        </FormSection>
        <FormSection title="Informações adicionais"><Textarea name="observacoes" label="Observações" value={form.observacoes} onChange={(event) => updateField('observacoes', event.target.value)} /></FormSection>

        <div className="flex flex-col-reverse gap-3 border-t border-surface-200 pt-6 sm:flex-row sm:justify-end"><Button variant="outline" onClick={() => navigate(editing && id ? `/dashboard/pessoas/${id}` : '/dashboard/pessoas')} disabled={saving || fotoProcessing}>Cancelar</Button><Button type="submit" loading={saving} disabled={fotoProcessing}><Save size={17} />Salvar pessoa</Button></div>
      </form>
    </div>
  );
}

function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return <Card className="p-5 sm:p-6"><h2 className="mb-5 text-lg font-bold text-surface-950">{title}</h2>{children}</Card>;
}

function ChoiceGrid({ title, options, selected, onChange, disabled = false }: { title: string; options: readonly string[]; selected: string[]; onChange: (items: string[]) => void; disabled?: boolean }) {
  const toggle = (option: string) => onChange(selected.includes(option) ? selected.filter((item) => item !== option) : [...selected, option]);
  return <fieldset><legend className="mb-3 text-sm font-bold text-surface-800">{title}</legend><div className={`grid gap-2 sm:grid-cols-2 lg:grid-cols-3 ${disabled ? 'pointer-events-none opacity-60' : ''}`}>{options.map((option) => <label key={option} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 text-sm font-semibold transition ${selected.includes(option) ? 'border-primary-300 bg-primary-50 text-primary-900' : 'border-surface-200 bg-white text-surface-700 hover:border-surface-300 hover:bg-surface-50'}`}><input type="checkbox" disabled={disabled} checked={selected.includes(option)} onChange={() => toggle(option)} className="h-4 w-4 accent-primary-600" /><span>{option}</span></label>)}</div></fieldset>;
}
