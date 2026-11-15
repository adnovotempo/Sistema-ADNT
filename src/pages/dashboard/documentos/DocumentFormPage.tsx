import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, FileUp, Paperclip, Save, X } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useCongregation } from '@/hooks/useCongregation';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useToast } from '@/hooks/useToast';
import { listDepartments } from '@/services/departamentos';
import { createChurchDocument, getChurchDocumentById, updateChurchDocument } from '@/services/documentos';
import { listGroups } from '@/services/grupos';
import type { ChurchDocument, DocumentMetadataInput, DocumentStatus } from '@/types/documento';
import { DEFAULT_DOCUMENT_CATEGORIES, DOCUMENT_STATUS_LABELS } from '@/types/documento';
import type { Department, Group } from '@/types/organizacao';
import { formatCongregationLabel } from '@/utils/format';

const empty = { congregacao_id: '', departamento_id: '', grupo_id: '', titulo: '', categoria: '', descricao: '', numero_documento: '', data_documento: '', validade_em: '', status: 'ativo' as DocumentStatus };
const nullable = (value: string) => value.trim() || null;

export function DocumentFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { congregacoes, congregacaoAtualId } = useCongregation();
  const { usuario } = useCurrentUser();
  const { showToast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const isGlobal = usuario?.scope === 'global';
  const [form, setForm] = useState({ ...empty, congregacao_id: isGlobal ? congregacaoAtualId ?? '' : usuario?.congregacao_id ?? '' });
  const [current, setCurrent] = useState<ChurchDocument | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(Boolean(id));
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    void getChurchDocumentById(id).then((item) => {
      if (!active || !item) { if (active) setLoadError(true); return; }
      setCurrent(item);
      setForm({ congregacao_id: item.congregacao_id, departamento_id: item.departamento_id ?? '', grupo_id: item.grupo_id ?? '', titulo: item.titulo, categoria: item.categoria, descricao: item.descricao ?? '', numero_documento: item.numero_documento ?? '', data_documento: item.data_documento ?? '', validade_em: item.validade_em ?? '', status: item.status });
    }).catch(() => { if (active) setLoadError(true); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    if (!form.congregacao_id) { setDepartments([]); setGroups([]); return; }
    let active = true;
    void Promise.allSettled([listDepartments(form.congregacao_id), listGroups(form.congregacao_id)]).then((results) => {
      if (!active) return;
      setDepartments(results[0].status === 'fulfilled' ? results[0].value.filter((item) => item.ativo) : []);
      setGroups(results[1].status === 'fulfilled' ? results[1].value.filter((item) => item.ativo) : []);
    });
    return () => { active = false; };
  }, [form.congregacao_id]);

  const selectFile = (selected: File | undefined) => {
    if (!selected) return;
    if (selected.size > 20 * 1024 * 1024) { showToast('O arquivo deve ter no máximo 20 MB.', 'error'); return; }
    setFile(selected);
  };

  const submit = async () => {
    if (!form.congregacao_id || !form.titulo.trim() || !form.categoria.trim()) { showToast('Informe a congregação, o título e a categoria.', 'error'); return; }
    if (!current && !file) { showToast('Selecione o arquivo do documento.', 'error'); return; }
    if (form.validade_em && form.data_documento && form.validade_em < form.data_documento) { showToast('A validade não pode ser anterior à data do documento.', 'error'); return; }
    const payload: DocumentMetadataInput = { congregacao_id: form.congregacao_id, departamento_id: form.departamento_id || null, grupo_id: form.grupo_id || null, titulo: form.titulo.trim(), categoria: form.categoria.trim(), descricao: nullable(form.descricao), numero_documento: nullable(form.numero_documento), data_documento: form.data_documento || null, validade_em: form.validade_em || null, status: form.status };
    setSaving(true);
    try { if (current) await updateChurchDocument(current, payload, file); else if (file) await createChurchDocument(payload, file); showToast(current ? 'Documento atualizado.' : 'Documento enviado com segurança.', 'success'); navigate('/dashboard/documentos', { replace: true }); }
    catch (cause) { showToast(cause instanceof Error ? cause.message : 'Não foi possível salvar o documento.', 'error'); }
    finally { setSaving(false); }
  };

  if (loading) return <div className="container-page py-10"><div className="h-[620px] animate-pulse rounded-2xl bg-surface-100" /></div>;
  if (loadError) return <div className="container-page py-10"><Card className="p-8 text-center"><h1 className="text-xl font-bold">Documento não encontrado</h1><Button className="mt-5" variant="outline" onClick={() => navigate('/dashboard/documentos')}>Voltar</Button></Card></div>;

  return <div className="container-page py-8 sm:py-10"><button type="button" onClick={() => navigate('/dashboard/documentos')} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-surface-600 hover:text-primary-700"><ArrowLeft size={17} />Voltar aos documentos</button><div className="flex items-center gap-4"><div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-100 text-primary-700"><FileUp size={27} /></div><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-600">Arquivo institucional</p><h1 className="mt-1 text-3xl font-extrabold text-surface-950">{current ? 'Editar documento' : 'Novo documento'}</h1></div></div>

    <Card className="mt-8 p-5 sm:p-7"><h2 className="text-lg font-bold text-surface-950">Identificação</h2><div className="mt-5 grid gap-5 md:grid-cols-2">{isGlobal ? <Select label="Congregação *" name="congregacao" value={form.congregacao_id} disabled={Boolean(current)} onChange={(event) => setForm((value) => ({ ...value, congregacao_id: event.target.value, departamento_id: '', grupo_id: '' }))}><option value="">Selecione</option>{congregacoes.map((item) => <option key={item.id} value={item.id}>{formatCongregationLabel(item.nome_curto, item.nome)}</option>)}</Select> : <Input label="Congregação" value={congregacoes.find((item) => item.id === form.congregacao_id)?.nome_curto || 'Congregação do usuário'} disabled />}<Select label="Situação" name="status" value={form.status} onChange={(event) => setForm((value) => ({ ...value, status: event.target.value as DocumentStatus }))}>{Object.entries(DOCUMENT_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select><Input label="Título *" value={form.titulo} onChange={(event) => setForm((value) => ({ ...value, titulo: event.target.value }))} placeholder="Ex.: Estatuto social atualizado" containerClassName="md:col-span-2" /><Input label="Categoria *" list="document-categories" value={form.categoria} onChange={(event) => setForm((value) => ({ ...value, categoria: event.target.value }))} placeholder="Selecione ou digite uma categoria" /><datalist id="document-categories">{DEFAULT_DOCUMENT_CATEGORIES.map((category) => <option key={category} value={category} />)}</datalist><Input label="Número / referência" value={form.numero_documento} onChange={(event) => setForm((value) => ({ ...value, numero_documento: event.target.value }))} placeholder="Ex.: ATA-2026-08" /><div className="md:col-span-2"><Textarea label="Descrição" rows={4} value={form.descricao} onChange={(event) => setForm((value) => ({ ...value, descricao: event.target.value }))} placeholder="Resumo do conteúdo e observações para localização futura." /></div></div></Card>

    <Card className="mt-6 p-5 sm:p-7"><h2 className="text-lg font-bold text-surface-950">Datas e vínculo</h2><div className="mt-5 grid gap-5 md:grid-cols-2"><Input label="Data do documento" type="date" value={form.data_documento} onChange={(event) => setForm((value) => ({ ...value, data_documento: event.target.value }))} /><Input label="Validade" type="date" value={form.validade_em} onChange={(event) => setForm((value) => ({ ...value, validade_em: event.target.value }))} /><Select label="Departamento relacionado" name="departamento" value={form.departamento_id} onChange={(event) => setForm((value) => ({ ...value, departamento_id: event.target.value }))}><option value="">Nenhum</option>{departments.map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}</Select><Select label="Grupo relacionado" name="grupo" value={form.grupo_id} onChange={(event) => setForm((value) => ({ ...value, grupo_id: event.target.value }))}><option value="">Nenhum</option>{groups.map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}</Select></div></Card>

    <Card className="mt-6 p-5 sm:p-7"><h2 className="text-lg font-bold text-surface-950">Arquivo privado</h2><p className="mt-1 text-sm text-surface-500">PDF, Word, Excel, imagem ou TXT, com no máximo 20 MB. O download exige usuário autenticado e permissão.</p><input ref={inputRef} type="file" className="hidden" accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.webp,.txt" onChange={(event) => selectFile(event.target.files?.[0])} /><button type="button" onClick={() => inputRef.current?.click()} className="mt-5 flex min-h-32 w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-surface-300 bg-surface-50 px-5 py-6 text-center transition hover:border-primary-400 hover:bg-primary-50"><FileUp size={28} className="text-primary-600" /><span className="mt-3 text-sm font-bold text-surface-900">{current ? 'Selecionar novo arquivo (opcional)' : 'Selecionar arquivo'}</span><span className="mt-1 text-xs text-surface-500">O arquivo não fica público na internet.</span></button>{(file || current) && <div className="mt-4 flex items-center gap-3 rounded-xl border border-surface-200 p-4"><Paperclip size={18} className="shrink-0 text-primary-600" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-surface-900">{file?.name || current?.nome_arquivo}</p><p className="mt-1 text-xs text-surface-500">{file ? 'Novo arquivo selecionado' : 'Arquivo atual preservado'}</p></div>{file && <button type="button" onClick={() => { setFile(null); if (inputRef.current) inputRef.current.value = ''; }} className="rounded-lg p-2 text-surface-500 hover:bg-surface-100" aria-label="Remover arquivo selecionado"><X size={17} /></button>}</div>}</Card>

    <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><Button variant="outline" onClick={() => navigate('/dashboard/documentos')}>Cancelar</Button><Button onClick={() => void submit()} loading={saving}><Save size={17} />Salvar documento</Button></div>
  </div>;
}
