# AD Novo Tempo — atualização de 01/10/2026

Base: arquivo completo `Sistema ADNT(3).rar`. O projeto foi atualizado sem trocar a stack. As 19 migrations recebidas foram preservadas byte por byte. Foram acrescentadas quatro migrations, sem executar nada no banco remoto.

## Instalação — faça nesta ordem

1. Guarde uma cópia da pasta atual e do seu `.env`. Extraia o pacote **Projeto Completo** em uma nova pasta.
2. Copie seu `.env` para essa nova pasta. O pacote não inclui credenciais, `node_modules` nem o vínculo temporário do Supabase.
3. Abra o terminal nessa pasta (a que contém `package.json` e `supabase`) e execute:

```bash
npm install
npx supabase login
npx supabase link --project-ref SEU_PROJECT_REF
npx supabase migration list
npx supabase db push
```

Use o mesmo projeto Supabase configurado em `VITE_SUPABASE_URL`. Confira antes de confirmar o push. Além das migrations antigas já aplicadas, devem aparecer somente estas quatro novas versões:

- `20261001090000_ebd_relatorios.sql`
- `20261001100000_filiacao_familias.sql`
- `20261001110000_aniversarios.sql`
- `20261001120000_site_publico_midia.sql`

Não use `db reset`, não apague histórico e não reaplique manualmente migrations antigas. Se o histórico local/remoto divergir, investigue a divergência antes de prosseguir.

4. Execute `npm run dev` para conferir localmente. Depois publique a versão compilada:

```bash
npm run build
```

No deploy manual do Netlify, arraste a pasta `dist` OU extraia o pacote **Netlify** e arraste a pasta que contém diretamente `index.html` e `assets`. Não envie a pasta de código-fonte como deploy manual. O pacote pronto usa a configuração pública Supabase recebida no RAR; se mudar de projeto, recompile com seu `.env`.

**A publicação no Netlify não aplica as migrations. Atualize o banco primeiro**, pois as novas telas consultam colunas que só passam a existir após o push.

## Pessoas e Famílias

- Corrigida a seleção do cônjuge na consulta de Pessoas e no relatório de membros, identificando a chave estrangeira explicitamente.
- Pai e mãe são selecionados entre pessoas cadastradas no formulário. A filiação também aparece nos detalhes da pessoa.
- Ao salvar os vínculos, cônjuges passam a compartilhar uma família. Masculino recebe o papel pai, feminino recebe mãe; sexo não informado não recebe papel presumido.
- No cadastro do filho, selecionar pai/mãe completa a família existente ou cria uma. Pessoas casadas conservam seu próprio núcleo e mantêm a filiação registrada.
- Vínculos circulares e autofiliação são bloqueados. Famílias já distintas exigem revisão manual; não há fusão silenciosa de famílias ou transferência de outros integrantes.
- Alterações de cônjuge e filiação são processadas juntas. Se houver conflito, o cadastro pessoal pode já ter sido salvo, mas os vínculos permanecem anteriores e a tela informa que devem ser revisados.
- Remover a filiação não remove automaticamente uma pessoa da família; use Famílias para revisar a composição.
- Para organizar casais antigos, abra o cadastro e salve os vínculos. Não foi feita uma migração automática de todas as famílias existentes.
- O usuário administrativo precisa das permissões de edição de Pessoas para gravar vínculos que alteram outros cadastros.

## EBD

A aba Ensino passou a se chamar EBD. Rotas `/dashboard/ensino` e permissões `ensino.*` foram mantidas para preservar acessos e links existentes. Novas classes usam a modalidade EBD; registros antigos não foram apagados.

1. Cadastre a classe e seu professor.
2. Matricule membros, informando a data de matrícula (útil para aulas anteriores).
3. Crie uma aula na classe e abra **Chamada**.
4. Marque todos os alunos e informe visitantes, Bíblias, revistas e ofertas.
5. Clique em **Concluir e salvar aula**.
6. Em EBD, abra **Relatórios de aulas e trimestres**.

A gravação da chamada e dos totais ocorre em uma transação. A lista da aula concluída fica preservada mesmo após cancelamento ou inclusão de outras matrículas. Aulas antigas anteriores a esta versão usam as presenças existentes e ainda não possuem os novos totais: revise-as se desejar completar o histórico.

O relatório por data consolida as aulas realizadas da congregação selecionada. Aulas planejadas aparecem como pendentes e não entram nos totais. Ausentes incluem faltas justificadas; assistência = presentes + visitantes. As vencedoras usam os maiores totais absolutos de presença, Bíblias, revistas e ofertas. Empates exibem todas as classes; sem pontuação não há vencedora.

No trimestre, gráficos exibem percentual de presença sobre as chamadas registradas. Alunos são classificados dentro de cada classe pelo percentual, depois pelo número de presenças. Empates recebem a mesma posição. Não são computadas faltas antes da matrícula nem aulas sem registro individual. O registro mostra presença por aula e total por mês e trimestre, inspirado na folha enviada.

A impressão utiliza o relatório aberto. Para registros trimestrais largos, escolha paisagem e ajustar à página no navegador. As ofertas da EBD **não são lançadas novamente no Financeiro**; isso evita duplicidade com lançamentos manuais já existentes.

## Coral

Mantido o módulo separado do Louvor. Espaçamento lateral e superior explícito no contêiner. Corrigida a seleção do Dashboard no menu para que não apareça ativo junto com Coral ou outras páginas.

## Site público, imagens e YouTube

Página inicial reorganizada, preservando a logo recebida, identidade laranja, fundos neutros e navegação simples. A página `/videos` reúne transmissão e vídeos.

Em **Configurações → Site público · fotos e vídeos**, o administrador global pode editar:

- título e apresentação;
- URL HTTPS da foto principal;
- URL do vídeo/transmissão atual do YouTube;
- até 12 vídeos com título;
- até 12 fotos da galeria com descrição.

As fotos devem estar em um endereço público HTTPS, com permissão de visualização. Este editor recebe links, não faz upload para um novo bucket. Não exponha fotos privadas de cadastros no site público. Sem fotos cadastradas, aparece a identidade institucional; não foram inseridas fotos fictícias da igreja.

A transmissão usa a URL de um vídeo específico (watch, youtu.be ou live). **Atualize o link a cada culto**. Não há descoberta automática de transmissão nem uso de chave da API YouTube. A incorporação deve estar permitida pelo canal. O player informa se o vídeo está ao vivo, agendado ou encerrado, e oferece link para assistir diretamente no YouTube.

## Aniversários no WhatsApp — integração preparada, não ativada

A lista de aniversariantes, preferências por congregação, fila com prevenção de duplicidade e função de envio estão incluídas. **Nenhum WhatsApp foi conectado e nenhuma mensagem foi enviada.** É necessário um gateway capaz de enviar ao grupo real da igreja; o projeto não inclui esse serviço externo. A elegibilidade e o suporte a grupos dependem da API/provedor escolhido. Não considere apenas o botão “Ativado” como uma conexão válida.

A configuração usa horário de Brasília. São considerados cadastros ativos, no dia do aniversário. Nascidos em 29/02 recebem em 28/02 em anos não bissextos. Mensagens de dias anteriores não são recuperadas automaticamente. Uma execução processa até 30 mensagens; o agendamento pode chamar a função a cada dez minutos.

### Contrato do gateway

O gateway deve aceitar `POST` HTTPS com:

```json
{ "id": "UUID-UNICO-DA-TENTATIVA", "groupId": "ID-DO-GRUPO", "text": "Mensagem" }
```

Headers: `Authorization: Bearer TOKEN` e `Idempotency-Key: UUID`. O gateway deve respeitar a chave de idempotência e responder somente após aceitação real do provedor:

```json
{ "accepted": true, "messageId": "ID-DA-MENSAGEM-NO-PROVEDOR" }
```

A aceitação não comprova leitura pelos membros. Em timeout ou confirmação desconhecida, o registro fica **verificar**, sem repetir silenciosamente. Confira o provedor antes de qualquer reenvio. Não há botão de reenvio automático no painel.

### Ativação técnica após contratar/configurar o gateway

No Supabase, cadastre os Secrets (nunca no `.env` do Vite):

- `BIRTHDAY_CRON_SECRET`: segredo forte gerado para o agendamento;
- `WHATSAPP_GROUP_WEBHOOK_URL`: endpoint HTTPS do gateway;
- `WHATSAPP_GROUP_WEBHOOK_TOKEN`: credencial do gateway.

Publique a função:

```bash
npx supabase functions deploy send-birthday-greetings
```

Configure um job no Supabase Cron para chamar a função a cada dez minutos com método POST, corpo `{}` e header `x-cron-secret` contendo o mesmo segredo. O arquivo `scripts/agendar-aniversarios.sql` oferece o modelo usando Vault. Só execute o agendamento depois de configurar o gateway e validar com um grupo de teste autorizado.

Depois, no painel, selecione a congregação, informe o ID do grupo fornecido pelo gateway, horário e mensagem (marcador `{nome}`), e ative o envio. As últimas 30 tentativas aparecem em Configurações. A função verifica configuração ativa e status do membro antes de enviar. Desativar o recurso interrompe novos envios.

## Validação e limites

- TypeScript, ESLint, build de produção e testes de cálculo da EBD executados.
- Migrations executadas em PostgreSQL local via PGlite, com estruturas de Auth/Storage simuladas; testados vínculos, ciclos, idempotência, chamada transacional e escopo de congregação.
- Navegação e layout verificados no navegador com respostas de API simuladas, sem acessar os cadastros reais.
- As novas policies e integrações não foram validadas no seu Supabase remoto. Nenhum deploy foi feito por esta entrega.
- Build mantém avisos não impeditivos sobre `caniuse-lite` antigo e tamanho de um bundle. Não foi reintroduzida a divisão manual de vendor que causava tela branca.
