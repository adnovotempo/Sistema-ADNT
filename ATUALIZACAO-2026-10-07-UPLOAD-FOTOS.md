# Upload de fotos do site — v16

## Atualizar
Na pasta do projeto completo vinculada ao Supabase do site, execute `npx supabase db push`.
A nova migration é `20261007190000_site_publico_upload.sql`. Ela cria/configura o bucket público `site-publico`, com limite de 5 MB por arquivo armazenado e formatos JPG, PNG e WebP, e permite enviar fotos somente a publicadores de Comunicação ou administradores globais de Configurações. Não modifica o bucket privado de fotos dos membros. Se você já criou `site-publico` manualmente, ele será reaproveitado.
Depois publique a pasta extraída do ZIP Netlify v16 (index.html na raiz).

## Usar
Em Comunicação > Publicar no site e em Missões (ou no editor de Configurações):
1. Para a capa, clique em Enviar foto. Para a galeria, primeiro clique em Adicionar foto e preencha seu título/descrição.
2. Escolha JPG, PNG ou WebP do computador/celular, até 20 MB.
3. Aguarde o envio e confira a prévia. As fotos são convertidas para JPEG de até 1920 pixels, sem recortar ou deformar. Transparência ganha fundo branco.
4. Clique em Publicar conteúdo para a nova foto aparecer no site.
O link é preenchido automaticamente. A opção de link externo continua disponível. Vídeos e transmissões continuam pelo YouTube.

Somente envie imagens destinadas à divulgação pública. “Remover foto”/“Remover” desvincula a imagem do conteúdo após publicar; o arquivo continua no Storage, evitando apagar imagens reutilizadas em outras seções. Uploads não publicados também ficam armazenados. Arquivos sem uso podem ser removidos pelo administrador no Storage.

## Verificação
Typecheck, lint e build. Teste de navegador com Storage simulado: upload de capa/Home/Missões, gravação das URLs, erro de formato, erro de permissão sem perda da foto anterior e layout mobile. Uma imagem 3200 × 1600 foi convertida para JPEG de 1920 × 960. A migration não foi executada remotamente por esta entrega.
