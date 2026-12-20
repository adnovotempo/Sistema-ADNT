// Install the isolated test runtime: npm install --prefix .validation @electric-sql/pglite@0.3.14
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '../.validation/node_modules/@electric-sql/pglite/dist/index.js';
const db = new PGlite();
await db.exec(`
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid',true),'')::uuid $$;
CREATE SCHEMA storage; CREATE TABLE storage.objects(bucket_id text,name text); ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.has_permission(code text) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT coalesce(current_setting('test.denied',true),'')<>code $$;
CREATE FUNCTION public.is_global_user() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT coalesce(current_setting('test.global',true),'true')='true' $$;
CREATE FUNCTION public.get_current_user_congregacao() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.cid',true),'')::uuid $$;
CREATE FUNCTION public.get_current_user_role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT 'secretaria_geral'::text $$;
CREATE FUNCTION public.get_current_member_person_id() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.pid',true),'')::uuid $$;
CREATE TABLE public.congregacoes(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),nome text,ativo boolean DEFAULT true);
CREATE TABLE public.pessoas(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),congregacao_id uuid REFERENCES congregacoes(id),nome_completo text,nome_preferencial text,foto_url text,telefone text,whatsapp text,email text,data_nascimento date,data_batismo date,cargos_eclesiasticos text[] DEFAULT '{}',status text DEFAULT 'ativo',estado_civil text,conjuge_convertido boolean,sexo text,cpf text,rg text,cep text,endereco text,numero text,bairro text,cidade text,estado text,data_cadastro date DEFAULT current_date);
CREATE TABLE public.permissoes(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),codigo text UNIQUE,nome text,descricao text,modulo text);
CREATE TABLE public.usuarios_sistema(id uuid PRIMARY KEY REFERENCES auth.users(id),pessoa_id uuid,ativo boolean DEFAULT true,role text,scope text,congregacao_id uuid);
CREATE TABLE public.usuario_permissoes(usuario_id uuid,permissao_id uuid,permitido boolean,PRIMARY KEY(usuario_id,permissao_id));
CREATE TABLE public.agenda_eventos(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),congregacao_id uuid,titulo text,data_inicio timestamptz,data_fim timestamptz,dia_inteiro boolean DEFAULT false,local text,status text DEFAULT 'agendado',tipo text DEFAULT 'culto');
CREATE TABLE public.departamentos(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),congregacao_id uuid,ativo boolean DEFAULT true,idade_minima integer,idade_maxima integer);
CREATE TABLE public.departamento_lideranca(departamento_id uuid,pessoa_id uuid,ativo boolean DEFAULT true,funcao text);
CREATE TABLE public.grupos(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),departamento_id uuid,ativo boolean DEFAULT true);
CREATE TABLE public.pessoa_grupos(grupo_id uuid,pessoa_id uuid,ativo boolean DEFAULT true,funcao text);
CREATE TABLE public.notificacoes_usuario(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),auth_user_id uuid,titulo text,mensagem text,tipo text,link_url text,chave_unica text UNIQUE);
CREATE TABLE public.louvor_ensaios(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),congregacao_id uuid,inicio timestamptz,status text DEFAULT 'agendado');
CREATE TABLE public.coral_ensaios(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),congregacao_id uuid,inicio timestamptz,status text DEFAULT 'agendado',tipo text DEFAULT 'ensaio');
CREATE TABLE public.louvor_escalas(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),ensaio_id uuid,pessoa_id uuid,funcao text,confirmado boolean DEFAULT false);
CREATE TABLE public.coral_escalas(LIKE public.louvor_escalas INCLUDING ALL);
CREATE TABLE public.ensino_turmas(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),congregacao_id uuid,tipo text DEFAULT 'ebd');
CREATE TABLE public.ensino_aulas(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),turma_id uuid,data_aula date,status text,matriculados integer);
CREATE TABLE public.ensino_presencas(aula_id uuid,matricula_id uuid,status text);
CREATE TABLE public.ensino_matriculas(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),turma_id uuid,data_matricula date DEFAULT current_date,status text DEFAULT 'ativa');
CREATE SCHEMA cron; CREATE FUNCTION cron.schedule(text,text,text) RETURNS bigint LANGUAGE sql AS $$ SELECT 1::bigint $$;
`);
const insert = async (table, fields) => (await db.query(`INSERT INTO ${table}(${Object.keys(fields).join(',')}) VALUES(${Object.keys(fields).map((_,i)=>'$'+(i+1)).join(',')}) RETURNING id`,Object.values(fields))).rows[0].id;
const cid = await insert('congregacoes',{nome:'Teste A'}), otherCid=await insert('congregacoes',{nome:'Teste B'});
const pid=await insert('pessoas',{nome_completo:'Ana teste',congregacao_id:cid}), pid2=await insert('pessoas',{nome_completo:'João teste',congregacao_id:cid});
const admin=await insert('auth.users',{id:crypto.randomUUID()}), secretary=await insert('auth.users',{id:crypto.randomUUID()});
await db.query("INSERT INTO usuarios_sistema(id,role,scope,pessoa_id,congregacao_id) VALUES($1,'secretaria_geral','global',$2,null),($3,'lider','congregation',$4,$5)",[admin,pid,secretary,pid2,cid]);
const dept=await insert('departamentos',{congregacao_id:cid,idade_minima:12,idade_maxima:30});
await db.query("INSERT INTO departamento_lideranca(departamento_id,pessoa_id,funcao) VALUES($1,$2,'Secretário(a)')",[dept,pid2]);
for(const file of ['20261108232622_visitantes_pedidos_oracao.sql','20261115233105_diaconato.sql','20261115233121_diaconato_funcoes.sql','20261115233126_pessoas_dados_nao_aplicaveis.sql','20261115233131_portal_dados_pessoais.sql','20261115233135_visitantes_acompanhamento.sql','20261115233139_relatorio_geral_assiduidade.sql']) {
  // pg_cron scheduling is tested on Supabase; the in-memory engine has no background scheduler.
  const sql=readFileSync(new URL('../supabase/migrations/'+file,import.meta.url),'utf8').replace('CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;','');
  try { await db.exec(sql); } catch(e) { console.error('Migration failed:',file,e.message); throw e; }
}
await db.query("SELECT set_config('test.uid',$1,false),set_config('test.cid',$2,false),set_config('test.pid',$3,false)",[admin,cid,pid]);
const call = async (sql,args=[]) => (await db.query(sql,args)).rows[0];
assert.equal((await call('SELECT jsonb_array_length(listar_diaconato_v2($1,now()-interval \'1 day\',now()+interval \'1 day\')->\'funcoes\') n',[cid])).n,5);
const member1=(await call("SELECT salvar_integrante_diaconato($1,$2,'Diácono','',true) id",[cid,pid])).id;
const member2=(await call("SELECT salvar_integrante_diaconato($1,$2,'Diácono','',true) id",[cid,pid2])).id;
const event=await insert('agenda_eventos',{congregacao_id:cid,titulo:'Culto teste',data_inicio:new Date().toISOString()});
const duties=[{funcao:'Recepção',integrante_id:member1},{funcao:'Recepção',integrante_id:member2}];
await call("SELECT salvar_escala_diaconato($1,0,'definida','',$2)",[event,JSON.stringify(duties)]);
assert.equal((await call('SELECT count(*)::integer n FROM diaconato_funcoes')).n,2);
await assert.rejects(()=>call("SELECT salvar_escala_diaconato($1,0,'definida','',$2)",[event,JSON.stringify(duties)]),/alterada/);
await assert.rejects(()=>call("SELECT salvar_escala_diaconato($1,1,'definida','',$2)",[event,JSON.stringify([duties[0],duties[0]])]),/diaconato_funcao_pessoa_unica/);
await assert.rejects(()=>call("SELECT salvar_funcao_diaconato($1,null,' recepção ','Texto',true,0)",[cid]),/Já existe/);
await db.exec("SET test.global='false';");
await assert.rejects(()=>call("SELECT listar_diaconato_v2($1,now()-interval '1 day',now()+interval '1 day')",[otherCid]),/Sem permissão/);
await db.exec("SET test.global='true';");
await call('SELECT atualizar_dados_proprios_membro($1)',[JSON.stringify({data_nascimento:'2000-01-01',sexo:'feminino',email:'',dados_nao_aplicaveis:['email','contato']})]);
assert.deepEqual((await call('SELECT dados_nao_aplicaveis FROM pessoas WHERE id=$1',[pid])).dados_nao_aplicaveis,['email','contato']);
await assert.rejects(()=>call('SELECT atualizar_dados_proprios_membro($1)',[JSON.stringify({dados_nao_aplicaveis:['nome_completo']})]),/pessoas_dados_nao_aplicaveis_validos/);
await call("SELECT registrar_visita($1,'Visitante teste','11999999999','Rua teste 10',now()-interval '13 hours',18)",[cid]);
await call("SELECT registrar_visita($1,'Visitante recente','11999999998','Rua teste 10',now()-interval '1 hour',18)",[cid]);
await call("SELECT registrar_visita($1,'Visitante idoso','11999999997','Rua teste 10',now()-interval '13 hours',80)",[cid]);
assert.equal((await call('SELECT processar_lembretes_visitantes() n')).n,3);
assert.equal((await call('SELECT processar_lembretes_visitantes() n')).n,0);
assert.equal((await call('SELECT count(*)::integer n FROM notificacoes_usuario WHERE auth_user_id=$1',[secretary])).n,1);
const visitor=(await call("SELECT id FROM pre_cadastros_visitantes WHERE nome='Visitante teste'")).id;
await call('SELECT marcar_contato_visitante($1)',[visitor]);
assert((await call('SELECT contato_em FROM pre_cadastros_visitantes WHERE id=$1',[visitor])).contato_em);
const rehearsal=await insert('louvor_ensaios',{congregacao_id:cid,inicio:new Date(Date.now()-3600000).toISOString()});
for(const role of ['Vocal','Apoio']) await insert('louvor_escalas',{ensaio_id:rehearsal,pessoa_id:pid,funcao:role});
await call('SELECT salvar_chamada_ensaio($1,$2,$3)',['louvor',rehearsal,JSON.stringify([{pessoa_id:pid,presenca:'presente'}])]);
assert.equal((await call('SELECT count(*)::integer n FROM louvor_escalas WHERE presenca=\'presente\'')).n,2);
await assert.rejects(()=>call('SELECT salvar_chamada_ensaio($1,$2,$3)',['louvor',rehearsal,'[]']),/todos os integrantes/);
const report=(await call("SELECT relatorio_geral_igreja($1,(now()-interval '1 day')::date,(now()+interval '1 day')::date) r",[cid])).r;
assert.equal(report.atual.ativos,2);
assert.equal(report.ativos_inicio,null);
assert.equal(report.frequencia.find(r=>r.atividade==='Louvor').presentes,1);
assert.equal(report.frequencia.find(r=>r.atividade==='Louvor').faltas,0);
await db.query("UPDATE pessoas SET status='inativo' WHERE id=$1",[pid]);
assert.equal((await call("SELECT count(*)::integer n FROM membros_historico WHERE pessoa_id=$1",[pid])).n,2);
await db.exec("SET test.denied='relatorios.geral';");
await assert.rejects(()=>call("SELECT relatorio_geral_igreja($1,current_date,current_date)",[cid]),/Sem permissão/);
// Aniversariantes: Secretaria Geral e secretários do departamento/grupo, sem repetir.
await db.exec('CREATE TABLE IF NOT EXISTS pessoa_departamentos(pessoa_id uuid,departamento_id uuid,ativo boolean DEFAULT true,funcao text); CREATE TABLE IF NOT EXISTS portal_membros(auth_user_id uuid,pessoa_id uuid,ativo boolean DEFAULT true);');
await db.exec(readFileSync(new URL('../supabase/migrations/20261202220000_notificacao_aniversariantes.sql',import.meta.url),'utf8').replace('CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;',''));
const bday=await insert('pessoas',{nome_completo:'Bia aniversariante',congregacao_id:cid,data_nascimento:'1990-06-15'});
const leapPerson=await insert('pessoas',{nome_completo:'Léo bissexto',congregacao_id:cid,data_nascimento:'1992-02-29'});
await insert('pessoas',{nome_completo:'Inativo',congregacao_id:cid,data_nascimento:'1990-06-15',status:'inativo'});
const groupSecretary=await insert('pessoas',{nome_completo:'Secretária do grupo',congregacao_id:cid}), groupUser=await insert('auth.users',{id:crypto.randomUUID()});
await db.query('INSERT INTO portal_membros(auth_user_id,pessoa_id) VALUES($1,$2)',[groupUser,groupSecretary]);
const group=await insert('grupos',{departamento_id:dept});
await db.query("INSERT INTO pessoa_grupos(grupo_id,pessoa_id,funcao) VALUES($1,$2,'Membro'),($1,$3,'Secretária')",[group,bday,groupSecretary]);
const notify=async day=>(await call('SELECT processar_aniversariantes_do_dia($1::date) n',[day])).n;
assert.equal(await notify('2027-06-15'),3);
assert.equal(await notify('2027-06-15'),0);
assert.deepEqual((await db.query("SELECT auth_user_id,link_url FROM notificacoes_usuario WHERE chave_unica LIKE 'aniversario-%' ORDER BY link_url,auth_user_id")).rows.map(r=>r.auth_user_id+r.link_url).sort(),[admin+'/dashboard',secretary+'/dashboard',groupUser+'/membro'].sort());
assert.equal(await notify('2027-02-28'),1); // sem departamento: só a Secretaria Geral
assert.equal(await notify('2028-02-28'),0);
assert.equal(await notify('2028-02-29'),1);
await db.query("UPDATE pessoas SET data_nascimento='1980-09-10' WHERE id=$1",[pid2]);
assert.equal(await notify('2027-09-10'),1); // o secretário não é avisado do próprio aniversário
assert(leapPerson);
// Escalas do Louvor e do Coral.
for(const module of ['louvor','coral']) await db.exec('ALTER TABLE '+module+'_ensaios ADD COLUMN titulo text,ADD COLUMN fim timestamptz,ADD COLUMN local text,ADD COLUMN observacoes text; CREATE UNIQUE INDEX ON '+module+'_escalas(ensaio_id,pessoa_id,funcao); CREATE TABLE '+module+'_integrantes(congregacao_id uuid,pessoa_id uuid,ativo boolean DEFAULT true,funcao text DEFAULT \'Integrante\')');
await db.exec('ALTER TABLE notificacoes_usuario ADD COLUMN IF NOT EXISTS lida_em timestamptz,ADD COLUMN IF NOT EXISTS push_enviado_em timestamptz,ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now(); CREATE TABLE louvor_repertorio(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),congregacao_id uuid,titulo text); CREATE TABLE coral_hinos(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),congregacao_id uuid,titulo text); CREATE TABLE louvor_ensaio_repertorio(ensaio_id uuid,repertorio_id uuid,ordem integer); CREATE TABLE coral_ensaio_hinos(ensaio_id uuid,hino_id uuid,ordem integer); CREATE TABLE coral_configuracoes(congregacao_id uuid PRIMARY KEY,maestro_id uuid); GRANT ALL ON coral_configuracoes TO authenticated;');
for(const [fn,table] of [['praise','louvor'],['coral','coral']]) await db.exec("CREATE FUNCTION is_current_member_in_"+fn+"(c uuid) RETURNS boolean LANGUAGE sql STABLE AS 'SELECT EXISTS(SELECT 1 FROM public."+table+"_integrantes WHERE congregacao_id=c AND pessoa_id=public.get_current_member_person_id())'");
await db.exec(readFileSync(new URL('../supabase/migrations/20261202230000_escalas_louvor_coral.sql',import.meta.url),'utf8').replace('CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;',''));
const memberUser=await insert('auth.users',{id:crypto.randomUUID()});
await db.query('INSERT INTO portal_membros(auth_user_id,pessoa_id) VALUES($1,$2)',[memberUser,pid2]);
const permission=await insert('permissoes',{codigo:'louvor.gerenciar',nome:'x'});
await db.query('INSERT INTO usuario_permissoes VALUES($1,$2,true)',[admin,permission]);
for(const [module,songTable,link,column] of [['louvor','louvor_repertorio','louvor_ensaio_repertorio','repertorio_id'],['coral','coral_hinos','coral_ensaio_hinos','hino_id']]){
  await db.query('INSERT INTO '+module+'_integrantes(congregacao_id,pessoa_id) VALUES($1,$2),($1,$3)',[cid,pid,pid2]);
  const s1=await insert(songTable,{congregacao_id:cid,titulo:'A'}),s2=await insert(songTable,{congregacao_id:cid,titulo:'B'});
  const at=h=>new Date(Date.now()+h*3600000).toISOString();
  const data={congregacao_id:cid,tipo:'culto',titulo:'Culto',inicio:at(20),fim:at(22),local:'Sede',observacoes:'',roteiro:[{titulo:'Abertura',minutos:10}],pessoas:[{pessoa_id:pid2,funcao:'Vocal'}],musicas:[{id:s2,tom:'G'},{id:s1,tom:''}],proximas:[{inicio:at(188),fim:at(190)},{inicio:at(356),fim:at(358)}]};
  const save=async d=>(await call('SELECT salvar_escala_ministerio($1,$2) id',[module,JSON.stringify(d)])).id;
  const answer=async id=>(await call('SELECT resposta FROM '+module+'_escalas WHERE ensaio_id=$1 AND pessoa_id=$2',[id,pid2])).resposta;
  const id=await save(data);
  assert.equal((await call('SELECT count(*)::int n FROM '+module+'_ensaios WHERE serie_id IS NOT NULL')).n,3);
  assert.deepEqual((await db.query('SELECT '+column+' AS id,tom FROM '+link+' WHERE ensaio_id=$1 ORDER BY ordem',[id])).rows,[{id:s2,tom:'G'},{id:s1,tom:null}]);
  assert.equal((await call('SELECT notificar_escala_ministerio($1,$2) n',[module,id])).n,1);
  assert.equal((await call('SELECT processar_lembretes_escalas() n')).n,1);
  assert.equal((await call('SELECT processar_lembretes_escalas() n')).n,0);
  await db.query("SELECT set_config('test.pid',$1,false)",[pid2]);
  await call('SELECT responder_escala_ministerio($1,$2,$3)',[module,id,'confirmado']);
  assert.equal((await call('SELECT escalas_do_membro($1) v',[module])).v[0].resposta,'confirmado');
  await save({...data,id,proximas:[],pessoas:[{pessoa_id:pid2,funcao:'Vocal'},{pessoa_id:pid,funcao:'Vocal'}]});
  assert.equal(await answer(id),'confirmado'); // editar a equipe preserva a resposta
  await save({...data,id,proximas:[],inicio:at(21)});
  assert.equal(await answer(id),'pendente'); // mudar o horário pede nova confirmação
  await call('SELECT responder_escala_ministerio($1,$2,$3,$4)',[module,id,'recusado','Viagem']);
  await assert.rejects(()=>call('SELECT responder_escala_ministerio($1,$2,$3)',[module,crypto.randomUUID(),'confirmado']),/não aceita/);
  await assert.rejects(()=>save({...data,pessoas:[{pessoa_id:bday,funcao:'Vocal'}]}),/não fazem parte/);
  await db.query("SELECT set_config('test.denied',$1,false)",[module+'.gerenciar']);
  await assert.rejects(()=>save(data),/não autorizado/);
  await db.exec("SET test.denied=''");
}
assert.equal((await call("SELECT count(*)::int n FROM notificacoes_usuario WHERE chave_unica LIKE 'recusa-louvor-%'")).n,1);
await db.exec('SET ROLE authenticated');
await assert.rejects(()=>db.query('UPDATE coral_configuracoes SET maestro_id=NULL'),/permission denied/);
await assert.rejects(()=>db.query('SELECT * FROM ministerio_escalas_interna'),/permission denied/);
await db.exec('RESET ROLE');
// Liderança pelo Portal: cada líder gerencia só o próprio grupo.
await db.exec("ALTER TABLE ensino_turmas ADD COLUMN professor_pessoa_id uuid,ADD COLUMN nome text,ADD COLUMN status text DEFAULT 'ativa'; ALTER TABLE ensino_matriculas ADD COLUMN pessoa_id uuid; ALTER TABLE departamentos ADD COLUMN nome text; CREATE TABLE comunicados(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),congregacao_id uuid,departamento_id uuid,grupo_id uuid,titulo text,mensagem text,tipo text,publico_alvo text,publicado_em timestamptz,expira_em timestamptz,fixado boolean,ativo boolean,link_url text,link_rotulo text,criado_por uuid,atualizado_por uuid); CREATE TABLE fila_comunicados(id uuid); CREATE FUNCTION enfileirar_notificacoes_comunicados(p uuid) RETURNS integer LANGUAGE sql AS 'INSERT INTO fila_comunicados VALUES(p) RETURNING 1';");
await db.exec(readFileSync(new URL('../supabase/migrations/20261204120000_lideranca_portal.sql',import.meta.url),'utf8'));
const leader=pid2, other=pid;
await db.query("UPDATE louvor_integrantes SET funcao='Líder' WHERE pessoa_id=$1",[leader]);
const song=await insert('louvor_repertorio',{congregacao_id:cid,titulo:'Líder'});
const asMember=async person=>{await db.query("SELECT set_config('test.pid',$1,false)",[person]); await db.exec("SET test.denied='louvor.gerenciar'");};
const leaderSave=()=>call('SELECT salvar_escala_ministerio($1,$2) id',['louvor',JSON.stringify({congregacao_id:cid,tipo:'culto',titulo:'Pelo Portal',inicio:new Date(Date.now()+86400000).toISOString(),fim:null,local:'',observacoes:'',roteiro:[],pessoas:[{pessoa_id:other,funcao:'Vocal'}],musicas:[{id:song,tom:''}],proximas:[]})]);
await asMember(leader);
assert((await leaderSave()).id);
assert((await call("SELECT minhas_liderancas() v")).v.some(item=>item.tipo==='louvor'));
assert.equal((await call('SELECT lidera_coral($1) v',[cid])).v,false);
await asMember(other);
await assert.rejects(leaderSave,/não autorizado/);
assert.deepEqual((await call("SELECT minhas_liderancas() v")).v,[]);
// EBD: professor e secretário da classe.
const turma=await insert('ensino_turmas',{congregacao_id:cid,nome:'Jovens',professor_pessoa_id:leader});
await db.query('UPDATE ensino_turmas SET secretario_pessoa_id=$1 WHERE id=$2',[other,turma]);
const studentUser=await insert('auth.users',{id:crypto.randomUUID()});
const student=await insert('pessoas',{nome_completo:'Aluno',congregacao_id:cid});
await db.query('INSERT INTO portal_membros(auth_user_id,pessoa_id) VALUES($1,$2)',[studentUser,student]);
await db.query("INSERT INTO ensino_matriculas(turma_id,pessoa_id) VALUES($1,$2)",[turma,student]);
for(const person of [leader,other]){ await asMember(person); assert.equal((await call('SELECT lidera_turma($1) v',[turma])).v,true); assert.equal((await call("SELECT enviar_recado_turma($1,'Aula','Tragam a Bíblia') n",[turma])).n,1); }
await asMember(bday);
assert.equal((await call('SELECT lidera_turma($1) v',[turma])).v,false);
await db.exec("SET test.denied='ensino.gerenciar'");
await assert.rejects(()=>call("SELECT enviar_recado_turma($1,'x','y')",[turma]),/não autorizado/);
// Departamento: líder publica só para o próprio departamento.
const dept2=await insert('departamentos',{congregacao_id:cid,nome:'Jovens'});
await db.query("INSERT INTO departamento_lideranca(departamento_id,pessoa_id,funcao) VALUES($1,$2,'Líder')",[dept2,leader]);
await asMember(leader);
const notice=(await call('SELECT salvar_comunicado_departamento($1,$2) id',[dept2,JSON.stringify({titulo:'Ensaio',mensagem:'Sábado',tipo:'aviso'})])).id;
assert.equal((await call('SELECT publico_alvo,departamento_id,criado_por FROM comunicados WHERE id=$1',[notice])).publico_alvo,'departamento');
assert.equal((await call('SELECT count(*)::int n FROM fila_comunicados')).n,1);
assert.equal((await db.query('SELECT * FROM comunicados_departamento_lider($1)',[dept2])).rows.length,1);
await assert.rejects(()=>call('SELECT salvar_comunicado_departamento($1,$2)',[dept,JSON.stringify({titulo:'x',mensagem:'y'})]),/não autorizado/);
await asMember(other);
assert.equal((await db.query('SELECT * FROM comunicados_departamento_lider($1)',[dept2])).rows.length,0);
await db.exec("SET test.denied=''");
// Grupos: maestro e diaconato pelo cadastro, secretário do grupo e lembrete mensal.
await db.exec("ALTER TABLE pessoas ADD COLUMN cargos_administrativos text[] NOT NULL DEFAULT '{}'; ALTER TABLE coral_configuracoes ADD COLUMN created_at timestamptz DEFAULT now(),ADD COLUMN updated_at timestamptz DEFAULT now(); CREATE UNIQUE INDEX ON coral_integrantes(congregacao_id,pessoa_id); ALTER TABLE departamentos ADD COLUMN descricao text,ADD COLUMN logo_path text; ALTER TABLE pessoa_departamentos ADD COLUMN data_entrada date,ADD COLUMN data_saida date,ADD COLUMN created_at timestamptz DEFAULT now();");
await db.query("SELECT set_config('test.uid',$1,false),set_config('test.pid',$2,false)",[admin,pid]);
await db.exec(readFileSync(new URL('../supabase/migrations/20261205120000_grupos_diaconato_secretarios.sql',import.meta.url),'utf8').replace('CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;',''));
assert.deepEqual((await call('SELECT cargos_eclesiasticos c FROM pessoas WHERE id=$1',[pid])).c,['Diácono']); // equipe anterior preservada
const coop=await insert('pessoas',{nome_completo:'Carla cooperadora',congregacao_id:cid});
await db.query("UPDATE pessoas SET cargos_eclesiasticos='{Cooperadora}' WHERE id=$1",[coop]);
assert.equal((await call('SELECT classificacao,ativo FROM diaconato_integrantes WHERE pessoa_id=$1',[coop])).classificacao,'Cooperadora');
await db.query("UPDATE pessoas SET cargos_eclesiasticos='{}' WHERE id=$1",[coop]);
assert.equal((await call('SELECT ativo FROM diaconato_integrantes WHERE pessoa_id=$1',[coop])).ativo,false);
await db.query("UPDATE pessoas SET cargos_administrativos='{Maestro do Coral}' WHERE id=$1",[coop]);
assert.equal((await call('SELECT maestro_id FROM coral_configuracoes WHERE congregacao_id=$1',[cid])).maestro_id,coop);
assert.equal((await call('SELECT funcao FROM coral_integrantes WHERE pessoa_id=$1',[coop])).funcao,'Maestro');
await db.query("UPDATE pessoas SET cargos_administrativos='{}' WHERE id=$1",[coop]);
assert.equal((await call('SELECT maestro_id FROM coral_configuracoes WHERE congregacao_id=$1',[cid])).maestro_id,null);
await db.query("SELECT set_config('test.uid',$1,false)",[secretary]); // papel 'lider' não altera cargos
await assert.rejects(()=>db.query("UPDATE pessoas SET cargos_administrativos='{Líder do Diaconato}' WHERE id=$1",[pid2]),/Somente a secretaria/);
await db.query("SELECT set_config('test.uid',$1,false)",[admin]);
await db.query("UPDATE pessoas SET cargos_administrativos='{Líder do Diaconato}' WHERE id=$1",[pid2]);
await asMember(pid2); await db.exec("SET test.denied='diaconato.visualizar'");
assert.equal((await call('SELECT diaconato_acesso($1,true) v',[cid])).v,true);
assert((await call('SELECT minhas_liderancas() v')).v.some(item=>item.tipo==='diaconato'));
assert.equal((await call("SELECT salvar_integrante_diaconato($1,$2,'x','Chega cedo',true) id",[cid,pid])).id,member1);
await assert.rejects(()=>call("SELECT salvar_integrante_diaconato($1,$2,'Obreiro','',true)",[cid,bday]),/cadastro de membros/);
await asMember(pid); await db.exec("SET test.denied='diaconato.visualizar'");
assert.equal((await call('SELECT diaconato_acesso($1,true) v',[cid])).v,false);
assert.equal((await call('SELECT diaconato_acesso($1) v',[cid])).v,false);
await assert.rejects(()=>call("SELECT salvar_escala_diaconato($1,2,'rascunho','','[]')",[event]),/Sem permissão/);
assert.equal((await call('SELECT meus_grupos_portal() v')).v.diaconato,null); // cadastro inativo sai da equipe
await asMember(pid2); assert.equal((await call('SELECT meus_grupos_portal() v')).v.diaconato.classificacao,'Diácono'); await asMember(pid); await db.exec("SET test.denied='diaconato.visualizar'");
// Secretário(a) do departamento: vê e edita só quem é do grupo; inclui pessoas já cadastradas.
await db.query('INSERT INTO pessoa_departamentos(pessoa_id,departamento_id) VALUES($1,$2)',[bday,dept]);
await asMember(pid2);
assert.equal((await call('SELECT jsonb_array_length(membros_departamento_secretario($1)) n',[dept])).n,1);
await call('SELECT atualizar_dados_membro_departamento($1,$2,$3)',[dept,bday,JSON.stringify({email:'bia@exemplo.com',cidade:'Hortolândia'})]);
assert.equal((await call('SELECT email FROM pessoas WHERE id=$1',[bday])).email,'bia@exemplo.com');
await assert.rejects(()=>call('SELECT atualizar_dados_membro_departamento($1,$2,$3)',[dept,coop,'{}']),/somente membros do seu grupo/);
await call('SELECT adicionar_membro_departamento($1,$2)',[dept,coop]);
assert.equal((await call('SELECT jsonb_array_length(membros_departamento_secretario($1)) n',[dept])).n,2);
assert((await call('SELECT pessoa_visivel_para_lider($1) v',[coop])).v);
await asMember(pid);
await assert.rejects(()=>call('SELECT membros_departamento_secretario($1)',[dept]),/Sem permissão/);
assert.equal((await call("SELECT jsonb_array_length(meus_grupos_portal()->'departamentos') n")).n,0);
await db.exec("SET test.denied=''");
assert.equal((await call("SELECT lembrar_dizimistas_do_mes('2026-12-01') n")).n,1);
assert.equal((await call("SELECT lembrar_dizimistas_do_mes('2026-12-01') n")).n,0);
assert.equal((await call("SELECT link_url FROM notificacoes_usuario WHERE chave_unica LIKE 'dizimistas-%'")).link_url,'/dashboard/financeiro/relatorios?dizimistas=2026-11');
// Arquivo de cadastros, aniversário para a Secretaria Local e recomendações por critério.
await db.exec("CREATE TYPE public.person_status AS ENUM ('ativo','inativo','transferido','falecido'); ALTER TABLE departamentos ADD COLUMN IF NOT EXISTS nome text, ADD COLUMN IF NOT EXISTS criterio_sexo text NOT NULL DEFAULT 'todos', ADD COLUMN IF NOT EXISTS criterio_estado_civil text NOT NULL DEFAULT 'todos'; SET test.denied='';");
await db.query("SELECT set_config('test.uid',$1,false),set_config('test.pid',$2,false)",[admin,pid]);
await db.exec(readFileSync(new URL('../supabase/migrations/20261206120000_arquivo_aniversario_recomendacoes.sql',import.meta.url),'utf8'));
await call("SELECT arquivar_pessoa($1,' Mudou de cidade ')",[coop]);
assert.deepEqual({...(await call('SELECT status,status_antes_arquivo,motivo_arquivamento,arquivado_por FROM pessoas WHERE id=$1',[coop]))},{status:'inativo',status_antes_arquivo:'ativo',motivo_arquivamento:'Mudou de cidade',arquivado_por:admin});
await assert.rejects(()=>call('SELECT arquivar_pessoa($1)',[coop]),/já arquivado/);
await call('SELECT desarquivar_pessoa($1)',[coop]);
assert.deepEqual({...(await call('SELECT status,arquivado_em,status_antes_arquivo FROM pessoas WHERE id=$1',[coop]))},{status:'ativo',arquivado_em:null,status_antes_arquivo:null});
await assert.rejects(()=>call('SELECT desarquivar_pessoa($1)',[coop]),/não está arquivado/);
const moved=await insert('pessoas',{nome_completo:'Transferido',congregacao_id:cid,status:'transferido'});
await call('SELECT arquivar_pessoa($1)',[moved]); await call('SELECT desarquivar_pessoa($1)',[moved]);
assert.equal((await call('SELECT status FROM pessoas WHERE id=$1',[moved])).status,'transferido'); // volta como estava
await db.exec("SET test.denied='pessoas.editar'");
await assert.rejects(()=>call('SELECT arquivar_pessoa($1)',[coop]),/Permissão insuficiente/);
await db.exec("SET test.denied=''");
const localUser=await insert('auth.users',{id:crypto.randomUUID()}), otherLocal=await insert('auth.users',{id:crypto.randomUUID()});
await db.query("INSERT INTO usuarios_sistema(id,role,scope,congregacao_id) VALUES($1,'secretaria_congregacao','congregation',$2),($3,'secretaria_congregacao','congregation',$4)",[localUser,cid,otherLocal,otherCid]);
await db.query("UPDATE pessoas SET data_nascimento='1990-06-15' WHERE id=$1",[bday]); // o teste do secretário enviou o formulário parcial
assert.equal(await notify('2028-06-15'),4); // Geral, Local, secretário do departamento e do grupo
const links=Object.fromEntries((await db.query("SELECT auth_user_id,link_url FROM notificacoes_usuario WHERE chave_unica LIKE 'aniversario-%-2028-06-15-%'")).rows.map(r=>[r.auth_user_id,r.link_url]));
assert.equal(links[localUser],'/dashboard/pessoas/'+bday); assert.equal(links[admin],'/dashboard/pessoas/'+bday);
assert.equal(links[otherLocal],undefined); // outra congregação não é avisada
const yearsAgo=n=>{const d=new Date();d.setFullYear(d.getFullYear()-n);return d.toISOString().slice(0,10);};
const rita=await insert('pessoas',{nome_completo:'Rita jovem',congregacao_id:cid,sexo:'feminino',estado_civil:'nao_casado',data_nascimento:yearsAgo(20)});
await insert('pessoas',{nome_completo:'Rafael jovem',congregacao_id:cid,sexo:'masculino',estado_civil:'nao_casado',data_nascimento:yearsAgo(20)});
await insert('pessoas',{nome_completo:'Dona Lurdes',congregacao_id:cid,sexo:'feminino',estado_civil:'casado',data_nascimento:yearsAgo(70)});
await insert('pessoas',{nome_completo:'Sem nascimento',congregacao_id:cid,sexo:'feminino'});
await db.query("UPDATE departamentos SET criterio_sexo='feminino' WHERE id=$1",[dept]);
const recommended=async()=>(await db.query('SELECT * FROM recomendacoes_departamento($1)',[dept])).rows;
assert.deepEqual((await recommended()).map(r=>[r.pessoa_id,r.idade]),[[rita,20]]);
await db.query("UPDATE departamentos SET criterio_estado_civil='casado_ou_viuvo' WHERE id=$1",[dept]);
assert.equal((await recommended()).length,0);
await db.query("UPDATE departamentos SET idade_minima=null,idade_maxima=null,criterio_sexo='todos',criterio_estado_civil='todos' WHERE id=$1",[dept]);
assert.equal((await recommended()).length,0); // sem critério, sem recomendação
await db.query("UPDATE departamentos SET idade_minima=12,idade_maxima=30 WHERE id=$1",[dept]);
await asMember(pid2); await db.exec("SET test.denied='departamentos.gerenciar'");
assert((await recommended()).some(r=>r.pessoa_id===rita)); // secretário do departamento também vê
await asMember(pid); await db.exec("SET test.denied='departamentos.gerenciar'");
await assert.rejects(()=>recommended(),/Sem permissão/);
await db.exec("SET test.denied=''");
// EBD no app de gestão, Loja do Portal e revistas pelo Portal.
await db.exec(`SET test.denied=''; SET test.global='true';
CREATE TYPE public.contribution_kind AS ENUM ('dizimo','oferta','contribuicao');
ALTER TABLE congregacoes ADD COLUMN IF NOT EXISTS nome_curto text;
CREATE TABLE IF NOT EXISTS familias(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),nome text);
ALTER TABLE pessoas ADD COLUMN IF NOT EXISTS familia_id uuid;
ALTER TABLE ensino_turmas ADD COLUMN IF NOT EXISTS data_inicio date,ADD COLUMN IF NOT EXISTS data_fim date,ADD COLUMN IF NOT EXISTS ordem integer NOT NULL DEFAULT 2147483647;
ALTER TABLE ensino_aulas ADD COLUMN IF NOT EXISTS titulo text,ADD COLUMN IF NOT EXISTS ofertas numeric DEFAULT 0,ADD COLUMN IF NOT EXISTS visitantes integer DEFAULT 0;
CREATE TABLE contribuicoes_pix(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tipo contribution_kind,status text,pago_em timestamptz);
CREATE TABLE lancamentos_financeiros(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),categoria text NOT NULL,descricao text NOT NULL,contribuicao_pix_id uuid);
CREATE TABLE ebd_revista_periodos(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),congregacao_id uuid,ano int,trimestre int,encerrado boolean NOT NULL DEFAULT false);
CREATE TABLE ebd_revista_pix(congregacao_id uuid PRIMARY KEY,chave text,tipo text,beneficiario text,banco text,cidade text);
CREATE TABLE ebd_revista_tipos(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),periodo_id uuid,nome text,preco_centavos int,recebido int NOT NULL DEFAULT 0);
CREATE TABLE ebd_revista_pedidos(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),periodo_id uuid,tipo_id uuid,pessoa_id uuid,turma_id uuid NOT NULL,familia_id uuid,quantidade int,entregue int NOT NULL DEFAULT 0,preco_centavos int,confirmado boolean NOT NULL DEFAULT false,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(periodo_id,pessoa_id,tipo_id));
CREATE TABLE ebd_revista_pagamentos(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),periodo_id uuid,grupo_id uuid,valor_centavos int,created_at timestamptz NOT NULL DEFAULT now());
CREATE FUNCTION ebd_revistas_acesso(p uuid,e boolean DEFAULT false) RETURNS boolean LANGUAGE sql AS $$ SELECT has_permission(CASE WHEN e THEN 'ensino.gerenciar' ELSE 'ensino.visualizar' END) $$;`);
await db.query("SELECT set_config('test.uid',$1,false),set_config('test.pid',$2,false)",[admin,pid]);
await db.exec(readFileSync(new URL('../supabase/migrations/20261207120000_loja_ebd_app.sql',import.meta.url),'utf8').replace('CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;',''));
// Aulas automáticas: domingo às 8h de Brasília, uma vez por classe e data.
await insert('ensino_turmas',{congregacao_id:cid,nome:'Encerrada',data_fim:'2026-01-01'});
const gen=async at=>(await call('SELECT gerar_aulas_ebd($1) n',[at])).n;
assert.equal(await gen('2026-12-06T10:30:00Z'),0); // 07h30 em Brasília
assert.equal(await gen('2026-12-06T11:30:00Z'),1);
assert.equal(await gen('2026-12-06T12:30:00Z'),0);
const autoLesson=await call("SELECT id,titulo,status,matriculados FROM ensino_aulas WHERE turma_id=$1 AND data_aula='2026-12-06'",[turma]);
assert.deepEqual([autoLesson.titulo,autoLesson.status,autoLesson.matriculados],['Aula de 06/12/2026','planejada',null]);
const lessonLinks=(await db.query("SELECT auth_user_id,link_url FROM notificacoes_usuario WHERE chave_unica LIKE 'aula-ebd-%'")).rows;
assert.equal(lessonLinks.find(r=>r.auth_user_id===secretary).link_url,`/dashboard/lideranca/turmas/${turma}/aulas/${autoLesson.id}/presenca`);
assert.equal(lessonLinks.some(r=>r.auth_user_id===memberUser),false); // um aviso por pessoa, pelo app de gestão
await db.query('DELETE FROM ensino_aulas WHERE id=$1',[autoLesson.id]);
assert.equal(await gen('2026-12-06T13:30:00Z'),0); // aula excluída não volta
await call('SELECT salvar_configuracao_aulas_ebd($1,false,0::smallint,8::smallint)',[cid]);
assert.equal(await gen('2026-12-13T11:30:00Z'),0);
await call('SELECT salvar_configuracao_aulas_ebd($1,true,6::smallint,19::smallint)',[cid]);
assert.equal(await gen('2026-12-12T22:30:00Z'),1); // sábado 19h30
assert((await call('SELECT aulas_ebd_painel() v')).v.some(item=>item.turma_id===turma));
// Recomendações pela faixa etária da classe.
await db.query('UPDATE ensino_turmas SET idade_minima=18,idade_maxima=25 WHERE id=$1',[turma]);
const classRecs=(await db.query('SELECT * FROM recomendacoes_turma($1)',[turma])).rows;
assert(classRecs.some(r=>r.pessoa_id===rita)); assert(classRecs.every(r=>r.idade>=18&&r.idade<=25));
await asMember(bday); await db.exec("SET test.denied='ensino.gerenciar'");
await assert.rejects(()=>db.query('SELECT * FROM recomendacoes_turma($1)',[turma]),/Sem permissão/);
await db.exec("SET test.denied=''");
// Loja: pedido para a família, Pix da igreja e atendimento.
const fam=await insert('familias',{nome:'Família Souza'});
const marta=await insert('pessoas',{nome_completo:'Marta Souza',congregacao_id:cid,familia_id:fam,data_nascimento:yearsAgo(40)});
const pedro=await insert('pessoas',{nome_completo:'Pedro Souza',congregacao_id:cid,familia_id:fam,data_nascimento:yearsAgo(10)});
const martaUser=await insert('auth.users',{id:crypto.randomUUID()});
await db.query('INSERT INTO portal_membros(auth_user_id,pessoa_id) VALUES($1,$2)',[martaUser,marta]);
await db.query("SELECT set_config('test.pid',$1,false)",[marta]);
assert.deepEqual((await call('SELECT minha_familia_portal() v')).v.map(p=>[p.id,p.eu]),[[marta,true],[pedro,false]]);
const bible=await insert('loja_itens',{congregacao_id:cid,categoria:'biblia',nome:'Bíblia',preco_centavos:5000});
await db.query("SELECT set_config('test.pid',$1,false),set_config('test.uid',$2,false)",[marta,martaUser]);
const order=(await call("SELECT loja_criar_pedido($1,'pix') id",[JSON.stringify([{item_id:bible,quantidade:2,para_pessoa_id:pedro}])])).id;
assert.equal((await call('SELECT total_centavos FROM loja_pedidos WHERE id=$1',[order])).total_centavos,10000);
assert.equal((await call("SELECT link_url FROM notificacoes_usuario WHERE chave_unica=$1",['loja-pedido-'+order+'-'+admin])).link_url,'/dashboard/loja');
await assert.rejects(()=>call("SELECT loja_criar_pedido($1,'pix')",[JSON.stringify([{item_id:bible,quantidade:1,para_pessoa_id:rita}])]),/sua família/);
const charge=await insert('contribuicoes_pix',{tipo:'loja',status:'aguardando_pagamento',loja_pedido_id:order});
await db.query("UPDATE contribuicoes_pix SET status='pago',pago_em=now() WHERE id=$1",[charge]);
assert.deepEqual({...(await call('SELECT status,pago_via FROM loja_pedidos WHERE id=$1',[order]))},{status:'pago',pago_via:'pix'});
assert(await call("SELECT 1 FROM notificacoes_usuario WHERE chave_unica=$1 AND auth_user_id=$2",['loja-pago-'+order,martaUser]));
await insert('lancamentos_financeiros',{categoria:'Contribuição',descricao:'x',contribuicao_pix_id:charge});
assert.equal((await call('SELECT categoria FROM lancamentos_financeiros WHERE contribuicao_pix_id=$1',[charge])).categoria,'Loja');
await assert.rejects(()=>call('SELECT loja_cancelar_meu_pedido($1)',[order]),/ainda não foi pago/);
const order2=(await call("SELECT loja_criar_pedido($1,'na_igreja') id",[JSON.stringify([{item_id:bible,quantidade:1}])])).id;
await call('SELECT loja_cancelar_meu_pedido($1)',[order2]);
await db.exec("SET test.denied='loja.gerenciar'");
await assert.rejects(()=>call("SELECT loja_atualizar_pedido($1,'entregue')",[order]),/Sem permissão/);
await db.exec("SET test.denied=''");
await call("SELECT loja_atualizar_pedido($1,'entregue')",[order]);
assert.equal((await call('SELECT status FROM loja_pedidos WHERE id=$1',[order])).status,'entregue');
// Revistas: período definido pelo superintendente, pedido da família e relatório CPAD.
const quarter=await insert('ebd_revista_periodos',{congregacao_id:cid,ano:2027,trimestre:1});
const studentMag=await insert('ebd_revista_tipos',{periodo_id:quarter,nome:'Jovens',preco_centavos:1500});
const teacherMag=await insert('ebd_revista_tipos',{periodo_id:quarter,nome:'Jovens Professor',preco_centavos:2000});
await db.query("INSERT INTO ensino_matriculas(turma_id,pessoa_id) VALUES($1,$2)",[turma,pedro]);
await db.query("SELECT set_config('test.pid',$1,false),set_config('test.uid',$2,false)",[pid,admin]);
await call("SELECT configurar_revistas_ebd('vincular',$1)",[JSON.stringify({periodo_id:quarter,tipo_id:studentMag,turmas:[{turma_id:turma,publico:'aluno'}]})]);
await call("SELECT configurar_revistas_ebd('vincular',$1)",[JSON.stringify({periodo_id:quarter,tipo_id:teacherMag,categoria:'revista',turmas:[{turma_id:turma,publico:'professor'}]})]);
const saveMags=items=>call('SELECT ebd_salvar_pedido_revistas($1,$2) n',[quarter,JSON.stringify(items)]);
await db.query("SELECT set_config('test.pid',$1,false)",[marta]);
await assert.rejects(()=>saveMags([{pessoa_id:pedro,tipo_id:studentMag,quantidade:1}]),/não está aberto/);
await db.query("SELECT set_config('test.pid',$1,false)",[pid]);
const day=n=>{const d=new Date(Date.now()+n*86400000);return d.toISOString().slice(0,10);};
await call("SELECT configurar_revistas_ebd('janela',$1)",[JSON.stringify({periodo_id:quarter,inicio:day(-1),fim:day(5)})]);
assert(await call("SELECT 1 FROM notificacoes_usuario WHERE auth_user_id=$1 AND chave_unica LIKE 'revistas-abertas-%'",[martaUser]));
await db.query("SELECT set_config('test.pid',$1,false)",[marta]);
const portal=(await call('SELECT ebd_revistas_portal() v')).v;
assert.equal(portal.periodo.aberto,true); assert.equal(portal.familia.length,2); assert.equal(portal.tipos.length,2);
assert.equal(portal.familia.find(p=>p.id===pedro).classes[0].turma_id,turma);
assert.equal((await saveMags([{pessoa_id:pedro,tipo_id:studentMag,quantidade:1},{pessoa_id:marta,tipo_id:studentMag,quantidade:2}])).n,2);
await assert.rejects(()=>saveMags([{pessoa_id:rita,tipo_id:studentMag,quantidade:1}]),/sua família/);
assert(await call('SELECT ebd_informar_pagamento_revistas($1) v',[quarter]));
assert(await call("SELECT 1 FROM notificacoes_usuario WHERE auth_user_id=$1 AND chave_unica LIKE 'revistas-pagas-%'",[admin]));
await saveMags([{pessoa_id:pedro,tipo_id:studentMag,quantidade:1}]);
assert.equal((await call('SELECT count(*)::int n FROM ebd_revista_pedidos WHERE periodo_id=$1',[quarter])).n,1);
await insert('ebd_revista_pagamentos',{periodo_id:quarter,grupo_id:fam,valor_centavos:1500});
await assert.rejects(()=>saveMags([]),/pagamento registrado/);
await db.query("SELECT set_config('test.pid',$1,false)",[pid]);
const cpad=(await call('SELECT relatorio_cpad_revistas($1) v',[quarter])).v;
assert.equal(cpad.tipos.find(t=>t.tipo_id===studentMag).quantidade,1);
assert.equal(cpad.fila.length,1); assert.equal(cpad.fila[0].pago_centavos,1500);
assert.equal((await call('SELECT avisar_fim_pedidos_revistas($1::date) n',[day(10)])).n,1);
assert.equal((await call('SELECT avisar_fim_pedidos_revistas($1::date) n',[day(10)])).n,0);
await db.exec("SET test.denied='ensino.visualizar'");
await assert.rejects(()=>call('SELECT relatorio_cpad_revistas($1)',[quarter]),/Sem permissão/);
await db.exec("SET test.denied=''");
await db.query("SELECT set_config('test.pid',$1,false)",[pid]);
// Revistas no catálogo da Loja e indicações pela regra do departamento.
await db.exec("ALTER TABLE ensino_turmas ADD COLUMN IF NOT EXISTS departamento_id uuid; ALTER TABLE ebd_revista_tipos ADD CONSTRAINT ebd_revista_tipos_periodo_id_nome_key UNIQUE(periodo_id,nome);");
await db.exec(readFileSync(new URL('../supabase/migrations/20261208120000_revistas_loja_indicacoes.sql',import.meta.url),'utf8'));
const umadenot=await insert('departamentos',{congregacao_id:cid,nome:'UMADENOT',idade_minima:15});
await db.query("UPDATE departamentos SET criterio_estado_civil='solteiro' WHERE id=$1",[umadenot]);
const lurdes=(await call("SELECT id FROM pessoas WHERE nome_completo='Dona Lurdes'")).id;
await db.query('INSERT INTO pessoa_departamentos(pessoa_id,departamento_id) VALUES($1,$2)',[lurdes,umadenot]);
await db.query('UPDATE ensino_turmas SET departamento_id=$2,idade_minima=null,idade_maxima=null WHERE id=$1',[turma,umadenot]);
const deptRecs=(await db.query('SELECT * FROM recomendacoes_turma($1)',[turma])).rows;
assert(deptRecs.some(r=>r.pessoa_id===rita)); // 20 anos e solteira: cumpre a regra
assert(deptRecs.some(r=>r.pessoa_id===lurdes)); // casada, mas já participa do departamento
assert(deptRecs.every(r=>r.pessoa_id===lurdes||r.idade>=15));
assert.equal(deptRecs.some(r=>r.pessoa_id===pedro),false); // já matriculado na classe
const saveMagazine=(id,data)=>call('SELECT salvar_revista_loja($1,$2) v',[id,JSON.stringify(data)]);
const youth=(await saveMagazine(null,{congregacao_id:cid,nome:'Lições Bíblicas Jovens',faixa_etaria:'jovens',tipo:'Aluno',valor_compra_centavos:1200,valor_venda_centavos:1800,turmas:[turma]})).v;
const youthTeacher=(await saveMagazine(null,{congregacao_id:cid,nome:'Lições Bíblicas Jovens',faixa_etaria:'jovens',tipo:'Professor',valor_compra_centavos:1500,valor_venda_centavos:2200,turmas:[turma]})).v;
await assert.rejects(()=>saveMagazine(null,{congregacao_id:cid,nome:'Lições Bíblicas Jovens',faixa_etaria:'jovens',tipo:'Aluno',valor_venda_centavos:1800}),/Já existe/);
const synced=await call('SELECT id,nome,preco_centavos,valor_compra_centavos FROM ebd_revista_tipos WHERE periodo_id=$1 AND revista_id=$2',[quarter,youth]);
assert.deepEqual([synced.nome,synced.preco_centavos,synced.valor_compra_centavos],['Lições Bíblicas Jovens · Aluno',1800,1200]);
assert.equal((await call('SELECT publico FROM ebd_revista_tipo_turmas WHERE tipo_id=$1 AND turma_id=$2',[synced.id,turma])).publico,'aluno');
assert.equal((await call('SELECT t.publico FROM ebd_revista_tipo_turmas t JOIN ebd_revista_tipos y ON y.id=t.tipo_id WHERE y.revista_id=$1',[youthTeacher])).publico,'professor');
// Preço novo: pedidos confirmados mantêm o valor; os pendentes seguem o catálogo.
const paidOrder=await insert('ebd_revista_pedidos',{periodo_id:quarter,tipo_id:synced.id,pessoa_id:marta,turma_id:turma,quantidade:1,preco_centavos:1800,confirmado:true});
const openOrder=await insert('ebd_revista_pedidos',{periodo_id:quarter,tipo_id:synced.id,pessoa_id:rita,turma_id:turma,quantidade:1,preco_centavos:1800,confirmado:false});
await saveMagazine(youth,{nome:'Lições Bíblicas Jovens',faixa_etaria:'jovens',tipo:'Aluno',valor_compra_centavos:1300,valor_venda_centavos:2000,turmas:[turma]});
assert.equal((await call('SELECT preco_centavos FROM ebd_revista_pedidos WHERE id=$1',[paidOrder])).preco_centavos,1800);
assert.equal((await call('SELECT preco_centavos FROM ebd_revista_pedidos WHERE id=$1',[openOrder])).preco_centavos,2000);
assert.equal((await call('SELECT preco_centavos FROM ebd_revista_tipos WHERE id=$1',[synced.id])).preco_centavos,2000);
assert.equal((await call('SELECT relatorio_cpad_revistas($1) v',[quarter])).v.tipos.find(t=>t.tipo_id===synced.id).valor_compra_centavos,1300);
const catalog=(await call('SELECT listar_revistas_loja($1) v',[cid])).v;
assert.equal(catalog.pode_editar,true); assert.equal(catalog.revistas.length,2); assert.equal(catalog.revistas[0].turmas[0].id,turma);
// Trimestre novo recebe o catálogo sozinho.
const nextQuarter=await insert('ebd_revista_periodos',{congregacao_id:cid,ano:2027,trimestre:2});
assert.equal((await call('SELECT count(*)::int n FROM ebd_revista_tipos WHERE periodo_id=$1 AND revista_id IS NOT NULL',[nextQuarter])).n,2);
// Excluir: com pedido só desativa; sem pedido sai de vez.
assert.equal((await call('SELECT excluir_revista_loja($1) v',[youth])).v,'desativada');
assert.equal((await call('SELECT count(*)::int n FROM ebd_revista_tipos WHERE periodo_id=$1 AND revista_id=$2',[nextQuarter,youth])).n,0);
assert.equal((await call('SELECT count(*)::int n FROM ebd_revista_tipos WHERE id=$1',[synced.id])).n,1);
assert.equal((await call('SELECT excluir_revista_loja($1) v',[youthTeacher])).v,'excluida');
await db.exec("SET test.denied='ensino.gerenciar'");
await assert.rejects(()=>saveMagazine(null,{congregacao_id:cid,nome:'Adultos',faixa_etaria:'adulto',tipo:'Aluno',valor_venda_centavos:1500}),/superintendente/);
await db.exec("SET test.denied=''");
// Catálogo CPAD 2027 e edição pela Secretaria Geral.
await db.exec(`CREATE OR REPLACE FUNCTION public.get_current_user_role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT COALESCE(NULLIF(current_setting('test.role',true),''),'secretaria_geral') $$;`);
const classId={};
for(const name of ['Classe Sara','Classe Abraão','Classe Samuel','Pré-Adolescentes','Primários','Maternal']) classId[name]=await insert('ensino_turmas',{congregacao_id:cid,nome:name});
await db.exec(readFileSync(new URL('../supabase/migrations/20261209120000_revistas_cpad_2027.sql',import.meta.url),'utf8'));
const cpadItem=async(nome,tipo)=>call('SELECT r.id,r.valor_compra_centavos c,r.valor_venda_centavos v,ARRAY(SELECT turma_id FROM loja_revista_turmas WHERE revista_id=r.id ORDER BY turma_id) turmas FROM loja_revistas r WHERE congregacao_id=$1 AND nome=$2 AND tipo=$3',[cid,nome,tipo]);
const adults=await cpadItem('Lições Bíblicas Adultos','Aluno');
assert.deepEqual([adults.c,adults.v],[1199,1200]);
assert.deepEqual(adults.turmas,[classId['Classe Sara'],classId['Classe Abraão']].sort());
assert.deepEqual((await cpadItem('Lições Bíblicas Pré-Adolescentes','Professor')).turmas,[classId['Pré-Adolescentes']]);
assert.deepEqual((await cpadItem('Lições Bíblicas Primários','Aluno')).turmas,[classId['Primários']]);
assert.deepEqual((await cpadItem('Livro de Visuais Maternal','Visuais do Professor')).turmas,[classId['Maternal']]);
assert.deepEqual((await cpadItem('Lições Bíblicas Jovens','Professor')).turmas,[classId['Classe Samuel']]);
const notebook=await cpadItem('Caderneta de Frequência para Escola Dominical','Secretaria');
assert.deepEqual([notebook.c,notebook.v,notebook.turmas.length],[699,700,0]);
assert.equal((await call("SELECT count(*)::int n FROM loja_revistas WHERE congregacao_id=$1 AND tipo IN ('Aluno','Professor','Livro de apoio','Visuais do Professor','Secretaria')",[cid])).n,16);
// O trimestre aberto recebe tudo; o visual vai para quem ensina.
assert.equal((await call('SELECT t.publico FROM ebd_revista_tipo_turmas t JOIN ebd_revista_tipos y ON y.id=t.tipo_id JOIN loja_revistas r ON r.id=y.revista_id WHERE y.periodo_id=$1 AND r.nome=$2',[nextQuarter,'Livro de Visuais Primários'])).publico,'professor');
assert(await call('SELECT 1 FROM ebd_revista_tipos WHERE periodo_id=$1 AND revista_id=$2',[nextQuarter,notebook.id]));
// Secretaria Geral edita mesmo sem ser superintendente; outros perfis não.
await db.exec("SET test.denied='ensino.gerenciar'");
await saveMagazine(adults.id,{nome:'Lições Bíblicas Adultos',faixa_etaria:'adulto',tipo:'Aluno',valor_compra_centavos:1199,valor_venda_centavos:1300,turmas:adults.turmas});
assert.equal((await cpadItem('Lições Bíblicas Adultos','Aluno')).v,1300);
await db.exec("SET test.role='usuario'");
await assert.rejects(()=>saveMagazine(adults.id,{nome:'Lições Bíblicas Adultos',faixa_etaria:'adulto',tipo:'Aluno',valor_venda_centavos:1400}),/Secretaria Geral/);
assert.equal((await call('SELECT listar_revistas_loja($1) v',[cid])).v.pode_editar,false);
await db.exec("SET test.denied=''; SET test.role=''");
// Estoque da Loja e cartão de membro impresso.
await db.exec(`ALTER TABLE pessoas ADD COLUMN IF NOT EXISTS batizado_aguas boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS cartoes_membro(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),numero bigint GENERATED ALWAYS AS IDENTITY UNIQUE,pessoa_id uuid,congregacao_id uuid,emitido_em date DEFAULT current_date,valido_ate date,status text DEFAULT 'emitido',emitido_por uuid,created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now());`);
const cardMigration=readFileSync(new URL('../supabase/migrations/20261220120000_cartao_impresso_estoque.sql',import.meta.url),'utf8');
await db.exec(cardMigration); await db.exec(cardMigration); // pode rodar duas vezes
await db.query("SELECT set_config('test.pid',$1,false),set_config('test.uid',$2,false)",[marta,martaUser]);
const stockOf=async id=>(await call('SELECT estoque FROM loja_itens WHERE id=$1',[id])).estoque;
const buy=async(item,quantidade,forma='na_igreja')=>(await call('SELECT loja_criar_pedido($1,$2) id',[JSON.stringify([{item_id:item,quantidade}]),forma])).id;
assert.equal(await stockOf(bible),null); await buy(bible,5); assert.equal(await stockOf(bible),null); // sem controle: como antes
const hymnal=await insert('loja_itens',{congregacao_id:cid,categoria:'harpa',nome:'Harpa',preco_centavos:3000,estoque:3});
const stockOrder=await buy(hymnal,2); assert.equal(await stockOf(hymnal),1);
await assert.rejects(()=>buy(hymnal,2),/Só há 1 unidade/); assert.equal(await stockOf(hymnal),1);
await call('SELECT loja_cancelar_meu_pedido($1)',[stockOrder]); assert.equal(await stockOf(hymnal),3); // cancelar devolve
await call("SELECT loja_atualizar_pedido($1,'reabrir')",[stockOrder]); assert.equal(await stockOf(hymnal),1); // reabrir reserva de novo
await call("SELECT loja_atualizar_pedido($1,'entregue')",[stockOrder]); assert.equal(await stockOf(hymnal),1);
await buy(hymnal,1); await assert.rejects(()=>buy(hymnal,1),/esgotado/); assert.equal(await stockOf(hymnal),0);
await assert.rejects(()=>db.query('UPDATE loja_itens SET estoque=-1 WHERE id=$1',[hymnal]),/loja_itens_estoque_check/);

const cardPermission=await insert('permissoes',{codigo:'cartoes.gerenciar'});
await db.query('INSERT INTO usuario_permissoes VALUES($1,$2,true)',[admin,cardPermission]);
const cardConfig={aceita_pedidos:true,valor_centavos:1500,pix_chave:'secretaria@adnt.test',pix_tipo:'email',pix_beneficiario:'AD Novo Tempo',pix_banco:'Banco Teste',pix_cidade:'Mococa',instrucoes:'Retire na secretaria.'};
const portalCard=async()=>(await call('SELECT cartao_impresso_portal() v')).v;
assert.equal((await portalCard()).disponivel,false); // sem configuração, o Portal não oferece o pedido
await assert.rejects(()=>call("SELECT pedir_cartao_impresso('pix')"),/ainda não abriu/);
await db.exec("SET test.denied='cartoes.gerenciar'");
await assert.rejects(()=>call('SELECT salvar_config_cartao($1,$2)',[cid,JSON.stringify(cardConfig)]),/Sem permissão/);
await db.exec("SET test.denied=''; SET test.global='false'");
await assert.rejects(()=>call('SELECT salvar_config_cartao($1,$2)',[otherCid,JSON.stringify(cardConfig)]),/Sem permissão/); // outra congregação
await db.exec("SET test.global='true'");
await assert.rejects(()=>call('SELECT salvar_config_cartao($1,$2)',[cid,JSON.stringify({...cardConfig,pix_cidade:''})]),/tipo da chave, o beneficiário e a cidade/);
await assert.rejects(()=>call('SELECT salvar_config_cartao($1,$2)',[cid,JSON.stringify({...cardConfig,valor_centavos:100001})]),/Informe um valor/);
await call('SELECT salvar_config_cartao($1,$2)',[cid,JSON.stringify(cardConfig)]);
let cardView=await portalCard();
assert.deepEqual([cardView.disponivel,cardView.batizado,cardView.pode_pedir],[true,false,false]); assert.match(cardView.motivo,/batizados/);
await assert.rejects(()=>call("SELECT pedir_cartao_impresso('dinheiro')"),/batizados/); // só batizados
await assert.rejects(()=>call('SELECT emitir_cartao_membro($1)',[marta]),/batizados/);
await db.query('UPDATE pessoas SET batizado_aguas=true WHERE id=$1',[marta]);
cardView=await portalCard();
assert.deepEqual([cardView.pode_pedir,cardView.valor_centavos,cardView.pix.chave,cardView.pix.cidade,cardView.pedido],[true,1500,'secretaria@adnt.test','Mococa',null]);
await assert.rejects(()=>call("SELECT pedir_cartao_impresso('cheque')"),/Escolha como vai pagar/);
const cardOrder=(await call("SELECT pedir_cartao_impresso('dinheiro') id")).id;
const cardRow=async id=>({...(await call('SELECT status,forma_pagamento,valor_centavos,informado_em IS NOT NULL informado,pago_em IS NOT NULL pago,cartao_id FROM cartao_pedidos WHERE id=$1',[id]))});
assert.deepEqual(await cardRow(cardOrder),{status:'aguardando_pagamento',forma_pagamento:'dinheiro',valor_centavos:1500,informado:false,pago:false,cartao_id:null});
assert.equal((await call('SELECT link_url FROM notificacoes_usuario WHERE chave_unica=$1',['cartao-pedido-'+cardOrder+'-'+admin])).link_url,'/dashboard/cartoes?aba=pedidos');
await assert.rejects(()=>call("SELECT pedir_cartao_impresso('pix')"),/em andamento/); // um pedido por vez
cardView=await portalCard(); assert.deepEqual([cardView.pode_pedir,cardView.pedido.id,cardView.pedido.status],[false,cardOrder,'aguardando_pagamento']);
await db.query("SELECT set_config('test.pid',$1,false)",[pedro]);
await assert.rejects(()=>call('SELECT informar_pagamento_cartao($1)',[cardOrder]),/não está aguardando/); // pedido de outra pessoa
await assert.rejects(()=>call('SELECT cancelar_meu_pedido_cartao($1)',[cardOrder]),/ainda não foi pago/);
await db.query("SELECT set_config('test.pid',$1,false)",[marta]);
await call('SELECT informar_pagamento_cartao($1)',[cardOrder]);
assert.deepEqual([(await cardRow(cardOrder)).informado,(await cardRow(cardOrder)).forma_pagamento],[true,'pix']);
assert(await call('SELECT 1 FROM notificacoes_usuario WHERE chave_unica=$1',['cartao-informado-'+cardOrder+'-'+admin]));
await db.exec("SET test.denied='cartoes.gerenciar'");
await assert.rejects(()=>call("SELECT atualizar_pedido_cartao($1,'pago')",[cardOrder]),/Sem permissão/);
await db.exec("SET test.denied=''");
await assert.rejects(()=>call("SELECT atualizar_pedido_cartao($1,'impresso')",[cardOrder]),/pagamento confirmado/); // dinheiro/Pix: só depois de confirmado
await call("SELECT atualizar_pedido_cartao($1,'pago')",[cardOrder]);
assert.equal((await cardRow(cardOrder)).status,'pago');
assert.equal((await call('SELECT link_url FROM notificacoes_usuario WHERE chave_unica=$1 AND auth_user_id=$2',['cartao-pedido-'+cardOrder+'-pago',martaUser])).link_url,'/membro?aba=cartao');
await assert.rejects(()=>call('SELECT cancelar_meu_pedido_cartao($1)',[cardOrder]),/ainda não foi pago/);
await assert.rejects(()=>call("SELECT atualizar_pedido_cartao($1,'entregue')",[cardOrder]),/impresso antes/);
const controlOf=async(...args)=>(await call('SELECT controle_cartoes($1,$2,$3,$4,$5) v',[cid,...args])).v;
let control=await controlOf(null,null,20,0);
assert.deepEqual([control.resumo.batizados,control.resumo.sem_cartao,control.resumo.valido,control.total],[1,1,0,1]); // Pedro não é batizado: fica fora
assert.deepEqual([control.itens[0].pessoa_id,control.itens[0].situacao,control.itens[0].pedido_status],[marta,'sem_cartao','pago']);
const issued=(await call('SELECT (emitir_cartao_membro($1)).id',[marta])).id;
await call("SELECT atualizar_pedido_cartao($1,'impresso')",[cardOrder]);
assert.deepEqual([(await cardRow(cardOrder)).status,(await cardRow(cardOrder)).cartao_id],['impresso',issued]);
await call("SELECT atualizar_pedido_cartao($1,'entregue')",[cardOrder]);
await assert.rejects(()=>call("SELECT atualizar_pedido_cartao($1,'cancelar')",[cardOrder]),/já entregue/);
control=await controlOf('marta','valido',20,0); assert.deepEqual([control.resumo.valido,control.total,control.itens[0].cartao_id],[1,1,issued]);
assert.equal((await controlOf(null,'sem_cartao',20,0)).total,0); assert.equal((await controlOf('zzz',null,20,0)).total,0);
await db.query("UPDATE cartoes_membro SET valido_ate=current_date-1 WHERE id=$1",[issued]);
assert.equal((await controlOf(null,'vencido',20,0)).total,1);
const baptized2=await insert('pessoas',{nome_completo:'Abel Souza',congregacao_id:cid,batizado_aguas:true});
await insert('pessoas',{nome_completo:'Outra congregação',congregacao_id:otherCid,batizado_aguas:true});
control=await controlOf(null,null,1,1); assert.deepEqual([control.total,control.itens.length,control.itens[0].pessoa_id,control.resumo.batizados],[2,1,marta,2]); // paginação e isolamento
await db.exec("SET test.global='false'");
await assert.rejects(()=>call('SELECT controle_cartoes($1,null,null,20,0)',[otherCid]),/Sem permissão/);
await db.exec("SET test.global='true'; SET test.denied='cartoes.visualizar'");
await assert.rejects(()=>controlOf(null,null,20,0),/Sem permissão/);
await db.exec("SET test.denied=''");
assert.equal((await portalCard()).pode_pedir,true); // pedido entregue: pode pedir a segunda via
const cardOrder2=(await call("SELECT pedir_cartao_impresso('pix') id")).id;
await call('SELECT cancelar_meu_pedido_cartao($1)',[cardOrder2]); assert.equal((await cardRow(cardOrder2)).status,'cancelado');
const cardOrder3=(await call("SELECT pedir_cartao_impresso('dinheiro') id")).id;
await assert.rejects(()=>call("SELECT atualizar_pedido_cartao($1,'reabrir')",[cardOrder2]),/outro pedido em andamento/);
await call("SELECT atualizar_pedido_cartao($1,'cancelar')",[cardOrder3]);
assert(await call('SELECT 1 FROM notificacoes_usuario WHERE chave_unica=$1',['cartao-pedido-'+cardOrder3+'-cancelar']));
await call("SELECT atualizar_pedido_cartao($1,'reabrir')",[cardOrder3]); assert.equal((await cardRow(cardOrder3)).status,'aguardando_pagamento');
await call("SELECT atualizar_pedido_cartao($1,'cancelar')",[cardOrder3]);
await call('SELECT salvar_config_cartao($1,$2)',[cid,JSON.stringify({aceita_pedidos:true,valor_centavos:1500})]);
await assert.rejects(()=>call("SELECT pedir_cartao_impresso('pix')"),/Pix ainda não foi configurado/);
await call('SELECT salvar_config_cartao($1,$2)',[cid,JSON.stringify({aceita_pedidos:true,valor_centavos:0})]);
const freeOrder=(await call('SELECT pedir_cartao_impresso(null) id')).id;
assert.deepEqual([(await cardRow(freeOrder)).status,(await cardRow(freeOrder)).pago],['pago',true]); // sem taxa: já entra na fila de impressão
await db.query("SELECT set_config('test.pid',$1,false)",[baptized2]);
assert.equal((await db.query('SELECT 1 FROM cartao_pedidos WHERE pessoa_id=$1',[baptized2])).rows.length,0);
await db.close();
console.log('Banco: migrations e fluxos de EBD automática, Loja com estoque, cartão impresso, revistas pelo Portal, diaconato, isolamento, dados próprios, visitantes/12h, deduplicação, chamada e histórico validados.');
