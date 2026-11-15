/*
# Agenda administrativa e pública

Migration incremental. Cria eventos vinculados à congregação, com associação
opcional a departamento, grupo e responsável. A agenda pública é exposta por
uma função que retorna somente os campos seguros de eventos publicados.
*/

CREATE TABLE IF NOT EXISTS public.agenda_eventos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  congregacao_id uuid NOT NULL REFERENCES public.congregacoes(id) ON DELETE RESTRICT,
  departamento_id uuid REFERENCES public.departamentos(id) ON DELETE SET NULL,
  grupo_id uuid REFERENCES public.grupos(id) ON DELETE SET NULL,
  responsavel_pessoa_id uuid REFERENCES public.pessoas(id) ON DELETE SET NULL,
  titulo text NOT NULL,
  tipo text NOT NULL DEFAULT 'culto',
  descricao text,
  local text,
  data_inicio timestamptz NOT NULL,
  data_fim timestamptz NOT NULL,
  dia_inteiro boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'agendado',
  publico boolean NOT NULL DEFAULT true,
  destaque boolean NOT NULL DEFAULT false,
  observacoes text,
  criado_por uuid REFERENCES public.usuarios_sistema(id) ON DELETE SET NULL DEFAULT auth.uid(),
  atualizado_por uuid REFERENCES public.usuarios_sistema(id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (trim(titulo) <> ''),
  CHECK (tipo IN ('culto', 'reuniao', 'ensaio', 'ensino', 'evento', 'atendimento', 'outro')),
  CHECK (status IN ('agendado', 'concluido', 'cancelado')),
  CHECK (data_fim >= data_inicio)
);

CREATE INDEX IF NOT EXISTS idx_agenda_eventos_congregacao_inicio
  ON public.agenda_eventos(congregacao_id, data_inicio);
CREATE INDEX IF NOT EXISTS idx_agenda_eventos_status_inicio
  ON public.agenda_eventos(status, data_inicio);
CREATE INDEX IF NOT EXISTS idx_agenda_eventos_publicos
  ON public.agenda_eventos(data_inicio)
  WHERE publico = true AND status = 'agendado';
CREATE INDEX IF NOT EXISTS idx_agenda_eventos_departamento
  ON public.agenda_eventos(departamento_id);
CREATE INDEX IF NOT EXISTS idx_agenda_eventos_grupo
  ON public.agenda_eventos(grupo_id);

DROP TRIGGER IF EXISTS trg_agenda_eventos_updated_at ON public.agenda_eventos;
CREATE TRIGGER trg_agenda_eventos_updated_at
  BEFORE UPDATE ON public.agenda_eventos
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.validar_agenda_evento()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_congregacao uuid;
BEGIN
  NEW.titulo := trim(NEW.titulo);
  NEW.atualizado_por := auth.uid();

  IF NEW.data_fim < NEW.data_inicio THEN
    RAISE EXCEPTION 'A data final não pode ser anterior à data inicial.';
  END IF;

  IF NEW.departamento_id IS NOT NULL THEN
    SELECT congregacao_id INTO v_congregacao FROM public.departamentos WHERE id = NEW.departamento_id;
    IF v_congregacao IS NULL OR v_congregacao <> NEW.congregacao_id THEN
      RAISE EXCEPTION 'O departamento deve pertencer à mesma congregação do evento.';
    END IF;
  END IF;

  IF NEW.grupo_id IS NOT NULL THEN
    SELECT congregacao_id INTO v_congregacao FROM public.grupos WHERE id = NEW.grupo_id;
    IF v_congregacao IS NULL OR v_congregacao <> NEW.congregacao_id THEN
      RAISE EXCEPTION 'O grupo deve pertencer à mesma congregação do evento.';
    END IF;
  END IF;

  IF NEW.responsavel_pessoa_id IS NOT NULL THEN
    SELECT congregacao_id INTO v_congregacao FROM public.pessoas WHERE id = NEW.responsavel_pessoa_id;
    IF v_congregacao IS NULL OR v_congregacao <> NEW.congregacao_id THEN
      RAISE EXCEPTION 'O responsável deve pertencer à mesma congregação do evento.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validar_agenda_evento ON public.agenda_eventos;
CREATE TRIGGER trg_validar_agenda_evento
  BEFORE INSERT OR UPDATE ON public.agenda_eventos
  FOR EACH ROW EXECUTE FUNCTION public.validar_agenda_evento();

ALTER TABLE public.agenda_eventos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.agenda_eventos FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.agenda_eventos TO authenticated;

DROP POLICY IF EXISTS "agenda_eventos_select_by_permission_and_scope" ON public.agenda_eventos;
CREATE POLICY "agenda_eventos_select_by_permission_and_scope"
  ON public.agenda_eventos FOR SELECT TO authenticated
  USING (
    public.has_permission('agenda.visualizar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

DROP POLICY IF EXISTS "agenda_eventos_insert_by_permission_and_scope" ON public.agenda_eventos;
CREATE POLICY "agenda_eventos_insert_by_permission_and_scope"
  ON public.agenda_eventos FOR INSERT TO authenticated
  WITH CHECK (
    public.has_permission('agenda.gerenciar')
    AND criado_por = auth.uid()
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

DROP POLICY IF EXISTS "agenda_eventos_update_by_permission_and_scope" ON public.agenda_eventos;
CREATE POLICY "agenda_eventos_update_by_permission_and_scope"
  ON public.agenda_eventos FOR UPDATE TO authenticated
  USING (
    public.has_permission('agenda.gerenciar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  )
  WITH CHECK (
    public.has_permission('agenda.gerenciar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

DROP POLICY IF EXISTS "agenda_eventos_delete_by_permission_and_scope" ON public.agenda_eventos;
CREATE POLICY "agenda_eventos_delete_by_permission_and_scope"
  ON public.agenda_eventos FOR DELETE TO authenticated
  USING (
    public.has_permission('agenda.gerenciar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

CREATE OR REPLACE FUNCTION public.listar_agenda_publica(
  p_inicio timestamptz DEFAULT now(),
  p_fim timestamptz DEFAULT (now() + interval '1 year'),
  p_limite integer DEFAULT 100
)
RETURNS TABLE (
  id uuid,
  congregacao_id uuid,
  congregacao_nome text,
  congregacao_nome_curto text,
  titulo text,
  tipo text,
  descricao text,
  local text,
  data_inicio timestamptz,
  data_fim timestamptz,
  dia_inteiro boolean,
  destaque boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    e.id,
    e.congregacao_id,
    c.nome,
    c.nome_curto,
    e.titulo,
    e.tipo,
    e.descricao,
    e.local,
    e.data_inicio,
    e.data_fim,
    e.dia_inteiro,
    e.destaque
  FROM public.agenda_eventos e
  JOIN public.congregacoes c ON c.id = e.congregacao_id
  WHERE e.publico = true
    AND e.status = 'agendado'
    AND c.ativo = true
    AND e.data_fim >= p_inicio
    AND e.data_inicio <= p_fim
  ORDER BY e.destaque DESC, e.data_inicio ASC
  LIMIT LEAST(GREATEST(COALESCE(p_limite, 100), 1), 500);
$$;

REVOKE EXECUTE ON FUNCTION public.validar_agenda_evento() FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.listar_agenda_publica(timestamptz, timestamptz, integer) FROM public;
GRANT EXECUTE ON FUNCTION public.listar_agenda_publica(timestamptz, timestamptz, integer) TO anon, authenticated;
