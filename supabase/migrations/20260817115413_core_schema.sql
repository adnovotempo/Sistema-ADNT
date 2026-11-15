/*
# Core Schema — AD Novo Tempo (Fundação)

## Resumo
Cria a fundação do banco de dados para o sistema de gestão eclesiástica da
Igreja Evangélica Assembleia de Deus — Novo Tempo. Esta migration estabelece
enums, tabelas institucionais, tabelas de pessoas/famílias/departamentos/grupos
(preparadas mas sem interface), tabelas de usuários do sistema, permissões,
auditoria, índices e triggers de updated_at.

## Enums criados
- `public.user_scope` → global | congregation | department | group
- `public.user_role` → secretaria_geral | secretaria_congregacao | tesouraria_geral | tesouraria_congregacao | pastor | lider | usuario
- `public.person_status` → ativo | inativo | transferido | falecido

## Tabelas criadas
1. `congregacoes` — congregações institucionais (Sede + filiais). Sem
   `congregacao_id` em `familias` (uma família pode ter pessoas de congregações
   diferentes).
2. `familias` — núcleos familiares, sem congregação vinculada.
3. `pessoas` — membros/contatos, cada um pertence a exatamente uma congregação.
4. `departamentos` — departamentos por congregação (unique congregacao+nome).
5. `pessoa_departamentos` — relação N:N pessoas↔departamentos.
6. `grupos` — grupos por congregação, opcionalmente ligados a um departamento.
7. `pessoa_grupos` — relação N:N pessoas↔grupos.
8. `usuarios_sistema` — perfil administrativo vinculado 1:1 a `auth.users`.
   `pessoa_id` é opcional (um usuário não precisa ser cadastrado como pessoa).
   Valida escopo: global sem vínculos; congregation exige congregacao_id;
   department exige congregacao_id+departamento_id; group exige
   congregacao_id+grupo_id. Garante no máximo uma secretaria_geral ativa.
9. `permissoes` — catálogo de definições de permissões por módulo.
10. `usuario_permissoes` — permissões concedidas por usuário (unique usuário+permissão).
11. `audit_logs` — registro imutável de auditoria (sem UPDATE/DELETE/INSERT direto
    pelo cliente nesta etapa).

## Dados iniciais (institucionais, não fictícios)
- 2 congregações: Mococa – Sede e Casa Branca.
- Catálogo de permissões (21 definições) — apenas definições, sem concessões
  automáticas.

## Índices criados
- pessoas(congregacao_id), pessoas(familia_id), pessoas(nome_completo)
- departamentos(congregacao_id), grupos(congregacao_id), grupos(departamento_id)
- usuarios_sistema(congregacao_id)
- audit_logs(usuario_id), audit_logs(tabela, registro_id)

## Funções e triggers
- `public.set_updated_at()` — função reutilizável que atualiza `updated_at`.
- Triggers `before update` em todas as tabelas com `updated_at`.

## Segurança
- RLS habilitada em TODAS as tabelas (policies definidas na migration de
  autorização). Tabelas de módulos futuros permanecem bloqueadas por padrão
  (sem policy = acesso negado).

## Notas importantes
1. Não há concessões automáticas de permissões a usuários.
2. Não há usuário administrativo fictício — provisionamento manual descrito
   separadamente.
3. `familias` não possui `congregacao_id` (regra de negócio 4).
4. `usuarios_sistema.id` referencia exatamente `auth.users.id` (on delete cascade).
5. Auditoria definitiva (triggers de log) será implementada em etapa futura.
*/

-- ============================================================
-- ENUMS
-- ============================================================

DO $$ BEGIN
  CREATE TYPE public.user_scope AS ENUM ('global', 'congregation', 'department', 'group');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM (
    'secretaria_geral',
    'secretaria_congregacao',
    'tesouraria_geral',
    'tesouraria_congregacao',
    'pastor',
    'lider',
    'usuario'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.person_status AS ENUM ('ativo', 'inativo', 'transferido', 'falecido');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============================================================
-- FUNÇÃO REUTILIZÁVEL set_updated_at()
-- ============================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ============================================================
-- CONGREGACOES
-- ============================================================

CREATE TABLE IF NOT EXISTS public.congregacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  nome_curto text,
  cidade text,
  estado text,
  endereco text,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.congregacoes ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_congregacoes_updated_at ON public.congregacoes;
CREATE TRIGGER trg_congregacoes_updated_at
  BEFORE UPDATE ON public.congregacoes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================
-- FAMILIAS (sem congregacao_id — regra 4)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.familias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  observacoes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.familias ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_familias_updated_at ON public.familias;
CREATE TRIGGER trg_familias_updated_at
  BEFORE UPDATE ON public.familias
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================
-- PESSOAS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.pessoas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  familia_id uuid REFERENCES public.familias(id) ON DELETE SET NULL,
  congregacao_id uuid NOT NULL REFERENCES public.congregacoes(id) ON DELETE RESTRICT,
  nome_completo text NOT NULL,
  nome_preferencial text,
  data_nascimento date,
  sexo text,
  cpf text,
  rg text,
  telefone text,
  whatsapp text,
  email text,
  cep text,
  endereco text,
  numero text,
  complemento text,
  bairro text,
  cidade text,
  estado text,
  data_cadastro date NOT NULL DEFAULT current_date,
  data_batismo date,
  status public.person_status NOT NULL DEFAULT 'ativo',
  foto_url text,
  observacoes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.pessoas ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_pessoas_updated_at ON public.pessoas;
CREATE TRIGGER trg_pessoas_updated_at
  BEFORE UPDATE ON public.pessoas
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================
-- DEPARTAMENTOS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.departamentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  congregacao_id uuid NOT NULL REFERENCES public.congregacoes(id) ON DELETE RESTRICT,
  nome text NOT NULL,
  descricao text,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (congregacao_id, nome)
);

ALTER TABLE public.departamentos ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_departamentos_updated_at ON public.departamentos;
CREATE TRIGGER trg_departamentos_updated_at
  BEFORE UPDATE ON public.departamentos
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================
-- PESSOA_DEPARTAMENTOS (N:N)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.pessoa_departamentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pessoa_id uuid NOT NULL REFERENCES public.pessoas(id) ON DELETE CASCADE,
  departamento_id uuid NOT NULL REFERENCES public.departamentos(id) ON DELETE CASCADE,
  funcao text,
  data_entrada date,
  data_saida date,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.pessoa_departamentos ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_pessoa_departamentos_updated_at ON public.pessoa_departamentos;
CREATE TRIGGER trg_pessoa_departamentos_updated_at
  BEFORE UPDATE ON public.pessoa_departamentos
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================
-- GRUPOS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.grupos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  congregacao_id uuid NOT NULL REFERENCES public.congregacoes(id) ON DELETE RESTRICT,
  departamento_id uuid REFERENCES public.departamentos(id) ON DELETE SET NULL,
  nome text NOT NULL,
  descricao text,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (congregacao_id, nome)
);

ALTER TABLE public.grupos ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_grupos_updated_at ON public.grupos;
CREATE TRIGGER trg_grupos_updated_at
  BEFORE UPDATE ON public.grupos
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================
-- PESSOA_GRUPOS (N:N)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.pessoa_grupos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pessoa_id uuid NOT NULL REFERENCES public.pessoas(id) ON DELETE CASCADE,
  grupo_id uuid NOT NULL REFERENCES public.grupos(id) ON DELETE CASCADE,
  funcao text,
  data_entrada date,
  data_saida date,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.pessoa_grupos ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_pessoa_grupos_updated_at ON public.pessoa_grupos;
CREATE TRIGGER trg_pessoa_grupos_updated_at
  BEFORE UPDATE ON public.pessoa_grupos
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================
-- USUARIOS_SISTEMA
-- ============================================================

CREATE TABLE IF NOT EXISTS public.usuarios_sistema (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  pessoa_id uuid REFERENCES public.pessoas(id) ON DELETE SET NULL,
  nome_exibicao text,
  role public.user_role NOT NULL DEFAULT 'usuario',
  scope public.user_scope NOT NULL,
  congregacao_id uuid REFERENCES public.congregacoes(id) ON DELETE RESTRICT,
  departamento_id uuid REFERENCES public.departamentos(id) ON DELETE SET NULL,
  grupo_id uuid REFERENCES public.grupos(id) ON DELETE SET NULL,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.usuarios_sistema ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_usuarios_sistema_updated_at ON public.usuarios_sistema;
CREATE TRIGGER trg_usuarios_sistema_updated_at
  BEFORE UPDATE ON public.usuarios_sistema
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Validações coerentes de escopo
ALTER TABLE public.usuarios_sistema
  ADD CONSTRAINT chk_usuarios_scope_global
  CHECK (
    NOT (scope = 'global' AND (congregacao_id IS NOT NULL OR departamento_id IS NOT NULL OR grupo_id IS NOT NULL))
  );

ALTER TABLE public.usuarios_sistema
  ADD CONSTRAINT chk_usuarios_scope_congregation
  CHECK (
    NOT (scope = 'congregation' AND congregacao_id IS NULL)
  );

ALTER TABLE public.usuarios_sistema
  ADD CONSTRAINT chk_usuarios_scope_department
  CHECK (
    NOT (scope = 'department' AND (congregacao_id IS NULL OR departamento_id IS NULL))
  );

ALTER TABLE public.usuarios_sistema
  ADD CONSTRAINT chk_usuarios_scope_group
  CHECK (
    NOT (scope = 'group' AND (congregacao_id IS NULL OR grupo_id IS NULL))
  );

-- Garante no máximo uma secretaria_geral ativa
CREATE UNIQUE INDEX IF NOT EXISTS uniq_secretaria_geral_ativa
  ON public.usuarios_sistema ((1))
  WHERE role = 'secretaria_geral' AND ativo = true;

-- ============================================================
-- PERMISSOES (catálogo de definições)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.permissoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo text NOT NULL UNIQUE,
  nome text NOT NULL,
  descricao text,
  modulo text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.permissoes ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- USUARIO_PERMISSOES
-- ============================================================

CREATE TABLE IF NOT EXISTS public.usuario_permissoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id uuid NOT NULL REFERENCES public.usuarios_sistema(id) ON DELETE CASCADE,
  permissao_id uuid NOT NULL REFERENCES public.permissoes(id) ON DELETE CASCADE,
  permitido boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (usuario_id, permissao_id)
);

ALTER TABLE public.usuario_permissoes ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- AUDIT_LOGS (imutável, sem INSERT/UPDATE/DELETE direto pelo cliente)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id uuid REFERENCES public.usuarios_sistema(id) ON DELETE SET NULL,
  acao text NOT NULL,
  tabela text NOT NULL,
  registro_id uuid,
  dados_anteriores jsonb,
  dados_novos jsonb,
  ip_address inet,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- ÍNDICES
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_pessoas_congregacao_id ON public.pessoas(congregacao_id);
CREATE INDEX IF NOT EXISTS idx_pessoas_familia_id ON public.pessoas(familia_id);
CREATE INDEX IF NOT EXISTS idx_pessoas_nome_completo ON public.pessoas(nome_completo);
CREATE INDEX IF NOT EXISTS idx_departamentos_congregacao_id ON public.departamentos(congregacao_id);
CREATE INDEX IF NOT EXISTS idx_grupos_congregacao_id ON public.grupos(congregacao_id);
CREATE INDEX IF NOT EXISTS idx_grupos_departamento_id ON public.grupos(departamento_id);
CREATE INDEX IF NOT EXISTS idx_usuarios_sistema_congregacao_id ON public.usuarios_sistema(congregacao_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_usuario_id ON public.audit_logs(usuario_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_tabela_registro ON public.audit_logs(tabela, registro_id);

-- ============================================================
-- SEED: CONGREGAÇÕES INSTITUCIONAIS
-- ============================================================

INSERT INTO public.congregacoes (nome, nome_curto, cidade, estado)
VALUES
  ('Igreja Evangélica Assembleia de Deus – Novo Tempo – Mococa', 'Mococa – Sede', 'Mococa', 'SP'),
  ('Igreja Evangélica Assembleia de Deus – Novo Tempo – Casa Branca', 'Casa Branca', 'Casa Branca', 'SP')
ON CONFLICT DO NOTHING;

-- ============================================================
-- SEED: CATÁLOGO DE PERMISSÕES (apenas definições)
-- ============================================================

INSERT INTO public.permissoes (codigo, nome, descricao, modulo)
VALUES
  ('pessoas.visualizar', 'Visualizar pessoas', 'Permite visualizar registros de pessoas', 'pessoas'),
  ('pessoas.criar', 'Criar pessoas', 'Permite cadastrar novas pessoas', 'pessoas'),
  ('pessoas.editar', 'Editar pessoas', 'Permite editar dados de pessoas', 'pessoas'),
  ('pessoas.excluir', 'Excluir pessoas', 'Permite excluir registros de pessoas', 'pessoas'),
  ('departamentos.visualizar', 'Visualizar departamentos', 'Permite visualizar departamentos', 'departamentos'),
  ('departamentos.gerenciar', 'Gerenciar departamentos', 'Permite criar, editar e excluir departamentos', 'departamentos'),
  ('grupos.visualizar', 'Visualizar grupos', 'Permite visualizar grupos', 'grupos'),
  ('grupos.gerenciar', 'Gerenciar grupos', 'Permite criar, editar e excluir grupos', 'grupos'),
  ('patrimonio.visualizar', 'Visualizar patrimônio', 'Permite visualizar itens de patrimônio', 'patrimonio'),
  ('patrimonio.criar', 'Criar patrimônio', 'Permite cadastrar itens de patrimônio', 'patrimonio'),
  ('patrimonio.editar', 'Editar patrimônio', 'Permite editar itens de patrimônio', 'patrimonio'),
  ('patrimonio.excluir', 'Excluir patrimônio', 'Permite excluir itens de patrimônio', 'patrimonio'),
  ('financeiro.visualizar', 'Visualizar financeiro', 'Permite visualizar dados financeiros', 'financeiro'),
  ('financeiro.criar', 'Criar lançamentos financeiros', 'Permite criar lançamentos financeiros', 'financeiro'),
  ('financeiro.editar', 'Editar lançamentos financeiros', 'Permite editar lançamentos financeiros', 'financeiro'),
  ('financeiro.excluir', 'Excluir lançamentos financeiros', 'Permite excluir lançamentos financeiros', 'financeiro'),
  ('agenda.visualizar', 'Visualizar agenda', 'Permite visualizar a agenda', 'agenda'),
  ('agenda.gerenciar', 'Gerenciar agenda', 'Permite criar, editar e excluir eventos da agenda', 'agenda'),
  ('documentos.visualizar', 'Visualizar documentos', 'Permite visualizar documentos', 'documentos'),
  ('documentos.gerenciar', 'Gerenciar documentos', 'Permite criar, editar e excluir documentos', 'documentos'),
  ('relatorios.visualizar', 'Visualizar relatórios', 'Permite visualizar relatórios', 'relatorios')
ON CONFLICT (codigo) DO NOTHING;
