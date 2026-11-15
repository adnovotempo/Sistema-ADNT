# Atualização de 15/11/2026

## Diaconato
Equipe vinculada ao cadastro de pessoas, catálogo de funções com orientações, seleção de vários obreiros por função e tabela mensal com uma linha por culto/evento. É possível imprimir o mês inteiro ou a semana, incluindo dias de meses vizinhos, e exportar PDF/imagem.

## Cadastro e relatórios de membros
“Pedir informações faltantes” abre o WhatsApp com a lista real de pendências. Sem telefone, permite escolher um contato ou responsável. Campos declarados “Não possui / não se aplica” deixam de contar como pendências. O relatório permite combinar campos faltantes, ordenar por nome ou quantidade de pendências e exportar a lista filtrada.

## Portal do Membro
Cartão em aba própria, com frente e verso do modelo institucional completo. Agenda na Home e formulário para o próprio membro completar contatos, documentos, nascimento e endereço. Nome, congregação, cargos e vínculos familiares continuam administrados pela secretaria.

## Visitantes
Área independente da secretaria com formulário público por congregação: nome, WhatsApp, endereço, data/horário da visita e idade opcional. O lembrete é criado após 12 horas da visita, com verificação a cada minuto. Destinatários: secretaria geral, secretaria da congregação e secretários de departamentos/grupos associados à faixa etária cadastrada. É necessário que os secretários tenham acesso administrativo ativo e as permissões do módulo. Grupos utilizam a faixa etária do departamento ao qual estão vinculados. Sem idade, o encaminhamento fica com as secretarias geral e da congregação.

O botão de WhatsApp apenas prepara a mensagem; o envio é confirmado pelo usuário. “Marcar contato realizado” registra o acompanhamento. O lembrete é uma notificação interna, sem envio automático de WhatsApp.

## Relatório geral da liderança
Períodos mensal, trimestral ou anual, por congregação ou consolidado, com gráficos de linha/pizza, membros, novos cadastros, visitantes e presença na EBD, no Louvor e no Coral. A chamada dos ensaios fica disponível nas áreas de Louvor/Coral após selecionar uma programação e precisa ser preenchida após seu início. Confirmação de escala não é presença.

O histórico de variação de membros começa na instalação desta atualização. Períodos anteriores sem histórico são identificados; não são inventados totais históricos a partir do cadastro atual. A frequência usa somente chamadas registradas e mostra pendências de preenchimento.

## Notificações em celulares
Painel limitado à área visível da tela, centralizado em telas pequenas, com altura ajustável e rolagem interna. O service worker recebeu nova versão para atualização do cache.

## Banco
Aplicadas no projeto AD Novo Tempo, preservando os dados existentes:

- `20261115233105_diaconato.sql`
- `20261115233121_diaconato_funcoes.sql`
- `20261115233126_pessoas_dados_nao_aplicaveis.sql`
- `20261115233131_portal_dados_pessoais.sql`
- `20261115233135_visitantes_acompanhamento.sql`
- `20261115233139_relatorio_geral_assiduidade.sql`
- `20261115233143_historico_contribuicoes_membro.sql`

Os nomes locais acompanham as versões registradas no banco remoto. Outras migrations antigas presentes no projeto podem ter sido aplicadas manualmente sem registro correspondente; confira o estado do banco antes de usar `supabase db push` para todo o histórico.

## Validação
Execute `npm run typecheck`, `npm run lint`, `npm run test:ebd`, `npm run test:diaconato-members` e `npm run build`.

Para os testes isolados de PostgreSQL: `npm install --prefix .validation @electric-sql/pglite@0.3.14 --no-audit --no-fund` e `node scripts/test-system-db.mjs`. Eles exercitam migrations, escopo de congregação, versões concorrentes de escala, funções, dados próprios, lembretes sem duplicação, chamadas e histórico. O agendador real é conferido no Supabase; o teste local substitui apenas o serviço de cron.

O navegador automatizado estava indisponível nesta sessão; a revisão visual interativa não foi concluída.
