# V27 — Vínculos e convites do Portal do Membro

## Alterações
- Listas de parentes e famílias carregam independentemente. Uma falha não elimina os resultados da outra lista.
- A seleção de família consulta apenas id e nome, sem depender de codigo, contagem, observações ou metadados. Paginação de 200 até carregar todas as famílias autorizadas pelas policies existentes.
- Uma falha não altera os vínculos que já estão no formulário. O console informa qual consulta falhou para diagnóstico. Não foi possível reproduzir a resposta do banco remoto a partir da imagem; se persistir, enviar o código e mensagem da requisição que falhar em DevTools > Network (sem tokens ou cabeçalhos).
- Convite usa o endereço padrão https://sistemanovotempo.netlify.app/membro/ativar quando PUBLIC_SITE_URL não estiver definido. Se esse Secret já existir com endereço antigo, deve ser atualizado como abaixo.
- Modelo HTML em supabase/templates/invite.html, com logo oficial, proporção preservada e link de confirmação do Supabase.
- Nenhuma migration nova, nenhuma policy alterada.

## 1. Publicar
Netlify: extrair o ZIP Netlify e publicar a pasta contendo index.html.
Na pasta do projeto completo:

```bash
npx supabase login
npx supabase link --project-ref uuzpejbbiunbiticrdox
npx supabase secrets set PUBLIC_SITE_URL=https://sistemanovotempo.netlify.app
npx supabase functions deploy provision-member-access --project-ref uuzpejbbiunbiticrdox
```

Não é necessário db push para esta atualização. As migrations de funcionalidades anteriores permanecem no projeto.

## 2. Configurar o endereço no Supabase
No projeto uuzpejbbiunbiticrdox: Authentication > URL Configuration.
Site URL: https://sistemanovotempo.netlify.app
Redirect URLs: adicionar exatamente https://sistemanovotempo.netlify.app/membro/ativar
Manter outras URLs ainda usadas por recuperação de senha/login. Salvar.

## 3. Remetente da igreja
Authentication > Email > SMTP Settings (ou seção Custom SMTP) > Enable custom SMTP.
Preencher com os dados do provedor da caixa de e-mail da igreja:
- Sender email: endereço real e autorizado da igreja;
- Sender name: AD Novo Tempo;
- Host, Port, Username e Password: dados SMTP fornecidos pelo provedor;
- Se o provedor exigir senha de aplicativo, usar essa senha, não a senha comum.

Não há um host/porta universal. O endereço e provedor do e-mail da igreja ainda precisam ser informados para orientar os valores exatos. Provedor que exija domínio verificado: configurar SPF/DKIM conforme ele orientar. Desativar rastreamento de links do provedor para não interferir nos links de autenticação. As credenciais SMTP ficam no Supabase, nunca no Netlify nem no código ou chat.
Sem SMTP próprio, o serviço padrão do Supabase restringe os destinatários e não fornece o remetente personalizado da igreja.

## 4. Aplicar o modelo
Authentication > Email Templates > Invite user (ou Authentication > Email > Templates > Invite user).
Subject: Seu convite para o Portal do Membro | AD Novo Tempo
Copiar todo o conteúdo de supabase/templates/invite.html para o editor e salvar.
O arquivo no ZIP não aplica essa configuração automaticamente no painel remoto.
Manter o botão com {{ .ConfirmationURL }}: ele valida o convite no Supabase antes de redirecionar à ativação. Não substituir pelo endereço simples do site. O link institucional no rodapé aponta para a página inicial.
A imagem depende do Netlify publicado e acessível publicamente; alguns leitores de e-mail podem bloquear imagens até o destinatário permitir.

## 5. Testar
1. Publicar o Netlify e a função, aplicar URLs, SMTP e template.
2. Abrir Editar pessoa: conferir famílias e parentes, inclusive os vínculos já selecionados.
3. Convidar pelo sistema uma pessoa ativa com e-mail correto que ainda não tenha usuário no Auth.
4. Abrir o e-mail (inclusive spam), verificar logo/remetente e clicar Ativar meu acesso. Deve abrir /membro/ativar no domínio correto; definir senha e acessar o portal.
5. Conferir Authentication > Users, Logs de Auth/função e vínculo em portal_membros caso haja falha.
Contas já existentes são vinculadas pelo fluxo atual, sem disparar novo convite. Para uma conta existente sem acesso à senha, usar a recuperação de senha. Não excluir usuários para testar. Convites antigos não são reescritos retroativamente.

## Referências
https://supabase.com/docs/guides/auth/auth-smtp
https://supabase.com/docs/guides/auth/auth-email-templates
https://supabase.com/docs/guides/auth/redirect-urls
