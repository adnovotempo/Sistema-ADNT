import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Save } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Textarea } from '@/components/ui/Textarea';
import { useToast } from '@/hooks/useToast';
import { atualizarFamilia, buscarFamiliaPorId, criarFamilia } from '@/services/familias';

export function FamiliaFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [nome, setNome] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [nomeError, setNomeError] = useState('');
  const [loading, setLoading] = useState(editing);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    setLoadError(false);
    void buscarFamiliaPorId(id)
      .then((familia) => {
        if (!active) return;
        if (!familia) {
          setLoadError(true);
          return;
        }
        setNome(familia.nome);
        setObservacoes(familia.observacoes ?? '');
      })
      .catch(() => { if (active) setLoadError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!nome.trim()) {
      setNomeError('Informe o nome da família.');
      return;
    }
    if (saving) return;
    setSaving(true);
    try {
      const input = { nome: nome.trim(), observacoes: observacoes.trim() || null };
      const familia = id ? await atualizarFamilia(id, input) : await criarFamilia(input);
      showToast(id ? 'Família atualizada com sucesso.' : 'Família cadastrada com sucesso.', 'success');
      navigate(`/dashboard/familias/${familia.id}`, { replace: true });
    } catch {
      showToast('Não foi possível salvar a família. Verifique os dados e tente novamente.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="container-page py-10"><div className="h-9 w-64 animate-pulse rounded-lg bg-surface-200" /><div className="mt-7 h-72 animate-pulse rounded-2xl bg-surface-100" /></div>;
  if (loadError) return <div className="container-page py-10"><Card className="p-8 text-center"><h1 className="text-xl font-bold text-surface-950">Família não encontrada</h1><p className="mt-2 text-sm text-surface-600">Não foi possível carregar este cadastro.</p><Button className="mt-5" variant="outline" onClick={() => navigate('/dashboard/familias')}>Voltar para Famílias</Button></Card></div>;

  return (
    <div className="container-page py-8 sm:py-10">
      <button type="button" onClick={() => navigate(editing && id ? `/dashboard/familias/${id}` : '/dashboard/familias')} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-surface-600 hover:text-primary-700"><ArrowLeft size={17} />Voltar</button>
      <SectionHeading eyebrow="Famílias" title={editing ? 'Editar família' : 'Nova família'} description={editing ? 'Atualize os dados necessários e salve as alterações.' : 'Cadastre um núcleo familiar para vincular pessoas.'} />

      <form className="mt-7" onSubmit={(event) => void handleSubmit(event)} noValidate>
        <Card className="p-5 sm:p-6">
          <div className="grid gap-5">
            <Input name="nome" label="Nome da família *" value={nome} error={nomeError} onChange={(event) => { setNome(event.target.value); if (nomeError) setNomeError(''); }} placeholder="Ex.: Família Silva" autoFocus />
            <Textarea name="observacoes" label="Observações" value={observacoes} onChange={(event) => setObservacoes(event.target.value)} placeholder="Informações úteis sobre esta família" rows={6} />
          </div>
        </Card>

        <div className="mt-6 flex flex-col-reverse gap-3 border-t border-surface-200 pt-6 sm:flex-row sm:justify-end"><Button variant="outline" onClick={() => navigate(editing && id ? `/dashboard/familias/${id}` : '/dashboard/familias')} disabled={saving}>Cancelar</Button><Button type="submit" loading={saving}><Save size={17} />Salvar família</Button></div>
      </form>
    </div>
  );
}
