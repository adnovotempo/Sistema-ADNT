import { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { QrCode, Save } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useToast } from '@/hooks/useToast';
import { cardErrorText, cardMoney, getCardConfig, saveCardConfig, CARD_PIX_KEY_LABELS, type CardPixKeyType } from '@/services/memberCardRequests';
import { magazinePixPayload } from '@/utils/magazinePix';
import { centsFromCurrencyInput, currencyInputFromCents, formatCurrencyInput } from '@/utils/money';

const empty = { aceita: false, valor: '', tipo: 'cpf' as CardPixKeyType, chave: '', beneficiario: '', banco: '', cidade: '', instrucoes: '' };
const KEY_HINT: Record<CardPixKeyType, string> = { cpf: '000.000.000-00', cnpj: '00.000.000/0000-00', email: 'secretaria@igreja.com', telefone: '+55 19 99999-9999', aleatoria: '00000000-0000-0000-0000-000000000000' };

/** Configurações do cartão impresso: taxa de emissão e dados do Pix da secretaria. */
export function CardSettingsPanel({ congregacaoId, canManage }: { congregacaoId: string; canManage: boolean }) {
  const { showToast } = useToast();
  const [form, setForm] = useState(empty);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState('');
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState('');
  const set = (patch: Partial<typeof empty>) => { setForm((current) => ({ ...current, ...patch })); setPreview(''); };

  const load = useCallback(async () => {
    setLoading(true); setFailure(''); setPreview('');
    try {
      const config = await getCardConfig(congregacaoId);
      setForm(config ? {
        aceita: config.aceita_pedidos, valor: config.valor_centavos ? currencyInputFromCents(config.valor_centavos) : '', tipo: config.pix_tipo ?? 'cpf',
        chave: config.pix_chave ?? '', beneficiario: config.pix_beneficiario ?? '', banco: config.pix_banco ?? '', cidade: config.pix_cidade ?? '', instrucoes: config.instrucoes ?? '',
      } : empty);
    } catch (error) { setFailure(cardErrorText(error, 'Não foi possível carregar as configurações.')); }
    finally { setLoading(false); }
  }, [congregacaoId]);
  useEffect(() => { void load(); }, [load]);

  const cents = centsFromCurrencyInput(form.valor);
  const hasKey = Boolean(form.chave.trim());
  const pix = { congregacao_id: congregacaoId, chave: form.chave, tipo: form.tipo, beneficiario: form.beneficiario, banco: form.banco, cidade: form.cidade };
  // O mesmo gerador usado no Portal valida a chave: se ele recusa, o membro não conseguiria pagar.
  const pixProblem = (): string => {
    if (!hasKey) return '';
    try { magazinePixPayload(pix, cents > 0 ? cents : 100); return ''; }
    catch (error) { return (error as Error).message.replace(' e saldo para gerar o Pix', ' para o Pix'); }
  };

  const save = async () => {
    if (cents > 100000) { showToast('Informe um valor de até R$ 1.000,00.', 'error'); return; }
    const problem = pixProblem();
    if (problem) { showToast(problem, 'error'); return; }
    setSaving(true);
    try {
      await saveCardConfig(congregacaoId, {
        aceita_pedidos: form.aceita, valor_centavos: cents, pix_chave: form.chave.trim() || null, pix_tipo: hasKey ? form.tipo : null,
        pix_beneficiario: form.beneficiario.trim() || null, pix_banco: form.banco.trim() || null, pix_cidade: form.cidade.trim() || null, instrucoes: form.instrucoes.trim() || null,
      });
      showToast('Configurações salvas.', 'success');
    } catch (error) { showToast(cardErrorText(error, 'Não foi possível salvar as configurações.'), 'error'); }
    finally { setSaving(false); }
  };

  const showPreview = async () => {
    const problem = pixProblem();
    if (problem) { showToast(problem, 'error'); return; }
    try { setPreview(await QRCode.toDataURL(magazinePixPayload(pix, cents), { errorCorrectionLevel: 'M', margin: 4, width: 320 })); }
    catch { showToast('Não foi possível gerar o QR Code.', 'error'); }
  };

  if (loading) return <div className="mt-6 max-w-3xl space-y-3">{[0, 1].map((index) => <div key={index} className="h-40 animate-pulse rounded-2xl bg-surface-100" />)}</div>;
  if (failure) return <Card className="mt-6 max-w-3xl p-5"><p role="alert" className="text-sm text-surface-700">{failure}</p><Button className="mt-3" variant="outline" onClick={() => void load()}>Tentar novamente</Button></Card>;

  return <section className="mt-6 max-w-3xl space-y-5">
    {!canManage && <p className="rounded-xl bg-surface-100 px-4 py-3 text-sm text-surface-700">Você pode ver as configurações, mas só quem gerencia os cartões pode alterá-las.</p>}
    <Card className="p-5 sm:p-6">
      <h3 className="font-bold text-surface-950">Cartão impresso pelo Portal</h3>
      <p className="mt-1 text-sm leading-6 text-surface-600">Com os pedidos abertos, o membro batizado vê o botão “Pedir cartão impresso” na aba do cartão, no Portal do Membro.</p>
      <label className={`mt-4 flex gap-3 rounded-xl border p-4 text-sm ${form.aceita ? 'border-primary-300 bg-primary-50/60' : 'border-surface-200'} ${canManage ? 'cursor-pointer' : ''}`}><input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-orange-600" checked={form.aceita} disabled={!canManage} onChange={(event) => set({ aceita: event.target.checked })} /><span><strong className="block text-surface-900">Aceitar pedidos de cartão impresso</strong><span className="text-surface-600">{form.aceita ? 'Os membros batizados podem pedir pelo Portal.' : 'O botão de pedido fica escondido no Portal.'}</span></span></label>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div><Input label="Valor da emissão do cartão impresso" name="cartao_valor" inputMode="numeric" value={form.valor} disabled={!canManage} onChange={(event) => set({ valor: formatCurrencyInput(event.target.value) })} placeholder="R$ 0,00" aria-describedby="cartao_valor_ajuda" /><p id="cartao_valor_ajuda" className="mt-1.5 text-xs leading-5 text-surface-500">{cents > 0 ? `O membro paga ${cardMoney(cents)} por cartão impresso.` : 'Sem valor, o pedido não tem taxa e já entra na fila de impressão.'}</p></div>
      </div>
      <div className="mt-4"><Textarea label="Orientações para o membro (opcional)" name="cartao_instrucoes" rows={2} maxLength={500} value={form.instrucoes} disabled={!canManage} onChange={(event) => set({ instrucoes: event.target.value })} placeholder="Ex.: os cartões são impressos às sextas e retirados na secretaria, no culto de domingo." /></div>
    </Card>

    <Card className="p-5 sm:p-6">
      <h3 className="font-bold text-surface-950">Pix para o pagamento</h3>
      <p className="mt-1 text-sm leading-6 text-surface-600">O membro paga com o QR Code ou o código “copia e cola” gerado com esta chave e avisa pelo Portal. O secretário confere na conta e confirma o pagamento.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Select label="Tipo de chave" name="cartao_pix_tipo" value={form.tipo} disabled={!canManage} onChange={(event) => set({ tipo: event.target.value as CardPixKeyType })}>{Object.entries(CARD_PIX_KEY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
        <Input label="Chave Pix" name="cartao_pix_chave" value={form.chave} maxLength={120} disabled={!canManage} onChange={(event) => set({ chave: event.target.value })} placeholder={KEY_HINT[form.tipo]} autoComplete="off" />
        <Input label="Beneficiário (nome da conta)" name="cartao_pix_beneficiario" value={form.beneficiario} maxLength={120} disabled={!canManage} onChange={(event) => set({ beneficiario: event.target.value })} placeholder="Ex.: Igreja AD Novo Tempo" />
        <Input label="Cidade da conta" name="cartao_pix_cidade" value={form.cidade} maxLength={60} disabled={!canManage} onChange={(event) => set({ cidade: event.target.value })} placeholder="Ex.: Mococa" />
        <Input label="Banco (opcional)" name="cartao_pix_banco" value={form.banco} maxLength={80} disabled={!canManage} onChange={(event) => set({ banco: event.target.value })} placeholder="Ex.: Sicredi" />
      </div>
      {!hasKey && cents > 0 && <p className="mt-4 rounded-xl bg-warning-50 px-4 py-3 text-sm text-warning-900">Sem chave Pix, o membro só poderá escolher o pagamento em dinheiro.</p>}
      {hasKey && cents > 0 && <div className="mt-4"><Button variant="outline" size="sm" onClick={() => void showPreview()}><QrCode size={15} />Conferir o QR Code de {cardMoney(cents)}</Button>
        {preview && <div className="mt-3 flex flex-col items-start gap-3 rounded-xl border border-surface-200 p-4 sm:flex-row sm:items-center"><img src={preview} alt={`QR Code Pix de ${cardMoney(cents)}`} className="h-40 w-40 rounded-lg border border-surface-200" /><p className="text-sm leading-6 text-surface-600">É este o QR Code que o membro verá. Leia com o aplicativo do banco e confira o nome do beneficiário e o valor <strong>antes de pagar</strong>; não é preciso concluir o pagamento.</p></div>}
      </div>}
    </Card>

    {canManage && <div className="flex justify-end"><Button loading={saving} onClick={() => void save()}><Save size={16} />Salvar configurações</Button></div>}
  </section>;
}
