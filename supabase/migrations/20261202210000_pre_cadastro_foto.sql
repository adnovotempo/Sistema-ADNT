/*
# Foto no pré-cadastro público

A foto já recortada acompanha o pré-cadastro, sem liberar upload anônimo no
Storage. Somente quem já pode ler pre_cadastros_membros a enxerga. Ao aprovar ou
rejeitar, a cópia é apagada: na aprovação, a secretaria a grava antes no bucket
privado pessoas-fotos.
*/

ALTER TABLE public.pre_cadastros_membros ADD COLUMN IF NOT EXISTS foto_base64 text;

ALTER TABLE public.pre_cadastros_membros DROP CONSTRAINT IF EXISTS pre_cadastros_membros_foto_check;
ALTER TABLE public.pre_cadastros_membros ADD CONSTRAINT pre_cadastros_membros_foto_check CHECK (
  foto_base64 IS NULL
  OR (length(foto_base64) <= 400000 AND foto_base64 ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+=*$')
);

-- Reaproveita todas as validações de enviar_pre_cadastro_membro.
CREATE OR REPLACE FUNCTION public.enviar_pre_cadastro_membro_com_foto(p_dados jsonb, p_foto text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
BEGIN
  IF p_foto IS NULL OR length(p_foto) > 400000 THEN
    RAISE EXCEPTION 'A foto enviada é inválida ou muito grande.';
  END IF;
  v_id := public.enviar_pre_cadastro_membro(p_dados);
  UPDATE public.pre_cadastros_membros SET foto_base64 = p_foto WHERE id = v_id;
  RETURN v_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.enviar_pre_cadastro_membro_com_foto(jsonb, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.enviar_pre_cadastro_membro_com_foto(jsonb, text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.limpar_foto_pre_cadastro()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.status <> 'pendente' THEN NEW.foto_base64 := NULL; END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_pre_cadastros_limpar_foto ON public.pre_cadastros_membros;
CREATE TRIGGER trg_pre_cadastros_limpar_foto BEFORE UPDATE ON public.pre_cadastros_membros
  FOR EACH ROW EXECUTE FUNCTION public.limpar_foto_pre_cadastro();

NOTIFY pgrst, 'reload schema';
