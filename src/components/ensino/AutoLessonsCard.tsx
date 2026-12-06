import { useEffect, useState } from 'react';
import { CalendarClock, Save } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/hooks/useToast';
import { DEFAULT_EBD_LESSON_SETTINGS, getEbdLessonSettings, saveEbdLessonSettings, type EbdLessonSettings } from '@/services/ensino';
import { WEEKDAY_LABELS } from '@/types/ensino';

/** Aulas criadas sozinhas toda semana, para o secretário só abrir e fazer a chamada. */
export function AutoLessonsCard({ congregacaoId }: { congregacaoId: string }) {
  const { showToast } = useToast();
  const [settings, setSettings] = useState<EbdLessonSettings>({ congregacao_id: congregacaoId, ...DEFAULT_EBD_LESSON_SETTINGS });
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    setLoaded(false);
    getEbdLessonSettings(congregacaoId)
      .then((result) => { if (active) { setSettings(result); setLoaded(true); } })
      .catch(() => { if (active) { setSettings({ congregacao_id: congregacaoId, ...DEFAULT_EBD_LESSON_SETTINGS }); setLoaded(true); } });
    return () => { active = false; };
  }, [congregacaoId]);

  const save = async () => {
    setSaving(true);
    try { await saveEbdLessonSettings(settings); showToast(settings.aulas_automaticas ? 'Aulas automáticas salvas.' : 'Aulas automáticas desligadas.', 'success'); }
    catch { showToast('Não foi possível salvar. Confira se a atualização do banco foi aplicada.', 'error'); }
    finally { setSaving(false); }
  };

  return <Card className="mt-5 p-4 sm:p-5">
    <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-100 text-primary-700"><CalendarClock size={20} /></span>
        <div><h2 className="font-bold text-surface-950">Aulas automáticas</h2>
          <p className="mt-0.5 text-sm text-surface-600">A aula de cada classe ativa é criada sozinha e o professor e o secretário recebem o aviso para fazer a chamada pelo app. Se a classe já tiver aula no dia, nada é duplicado.</p></div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3 lg:w-[34rem]">
        <Select label="Criar aulas" name="aulas_automaticas" value={settings.aulas_automaticas ? 'sim' : 'nao'} disabled={!loaded} onChange={(event) => setSettings((current) => ({ ...current, aulas_automaticas: event.target.value === 'sim' }))}><option value="sim">Sim</option><option value="nao">Não</option></Select>
        <Select label="Dia" name="aulas_dia" value={String(settings.dia_semana)} disabled={!loaded || !settings.aulas_automaticas} onChange={(event) => setSettings((current) => ({ ...current, dia_semana: Number(event.target.value) }))}>{Object.entries(WEEKDAY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
        <Select label="A partir das" name="aulas_hora" value={String(settings.hora)} disabled={!loaded || !settings.aulas_automaticas} onChange={(event) => setSettings((current) => ({ ...current, hora: Number(event.target.value) }))}>{Array.from({ length: 24 }, (_, hour) => <option key={hour} value={hour}>{String(hour).padStart(2, '0')}h</option>)}</Select>
      </div>
      <Button onClick={() => void save()} loading={saving} disabled={!loaded}><Save size={16} />Salvar</Button>
    </div>
  </Card>;
}
