# Coral — partituras, áudios por naipe e cultos (v18)

## Instalação

1. Extraia o projeto completo atualizado. Preserve seu `.env` e o vínculo com o projeto Supabase correto.
2. Na pasta que contém `package.json` e `supabase`, execute `npx supabase db push`.
3. Confirme com `npx supabase migration list` que `20261011230000` aparece em Local e Remote.
4. Publique o conteúdo do novo pacote Netlify v18 no mesmo site. Seu `index.html` deve estar na raiz da pasta enviada.
5. Atualize a página. Se necessário, feche e reabra o aplicativo instalado.

A atualização adiciona UMA migration. As 28 anteriores foram preservadas. Não basta publicar somente o site: a nova migration cria o bucket privado, campos, tabela de áudios, permissões e funções usadas pelo Coral.

## Como usar

- Coral → Hinos → Novo hino. Preencha o título, anexe a partitura PDF e os áudios dos naipes disponíveis. Salve.
- Para um hino já cadastrado, clique no lápis para acrescentar ou substituir materiais.
- PDF e áudios: até 30 MB por arquivo. Áudio: MP3, M4A, AAC, OGG/OPUS (inclusive WhatsApp), WAV ou WebM. Primeiro salve o arquivo do WhatsApp no aparelho e depois selecione-o no formulário.
- Coral → Ensaios e cultos → Agendar ensaio ou culto. Escolha Ensaio ou Hino no culto, data/hora, o recado e um ou mais hinos. Salve a programação.
- No planejamento, confira os hinos e use Enviar comunicado. A mesma tela permite acrescentar hinos e definir quem vai cantar ou tocar.
- Os integrantes com Portal do Membro ativo recebem a notificação com data, hinos, recado e acesso direto a Canal → Coral.
- A partitura fica disponível aos integrantes do Coral. Cada membro vê e ouve apenas os áudios do seu naipe cadastrado no Coral. Maestro e administradores com permissão podem acessar todos os naipes de sua congregação.
- Se o naipe não estiver definido ou não houver áudio anexado, o portal informa o que falta.
- Os avisos são internos do sistema, com o push já existente quando habilitado. Não foi adicionada integração automática com WhatsApp.

## Preservação e arquivos

Os antigos campos de links permanecem no banco para preservar dados. A interface não pede vídeo nem links novos. Partituras antigas continuam acessíveis; anexe os áudios de cada naipe nos hinos existentes.

Arquivos ficam privados no Supabase Storage, bucket `coral-materiais`, com URLs temporárias de uma hora. O botão Renovar acesso atualiza o link. Áudios que o navegador não reproduzir podem ser abertos/baixados no aparelho.

Substituir um anexo altera a referência salva, sem apagar fisicamente o arquivo antigo. Uploads interrompidos também podem deixar arquivos sem vínculo; a remoção destes arquivos deve ser feita apenas após conferir que não estão em uso.

## Validação

TypeScript, lint e build executados. Fluxos de upload, agendamento, comunicado e visualização por naipe verificados em navegador com API simulada. Migration e RLS executadas em banco PostgreSQL local via PGlite, com testes de isolamento de congregação, acesso por naipe, bloqueio de visitantes, transações e reenvio sem duplicação.

A migration não foi aplicada ao Supabase de produção e nenhum comunicado real foi enviado nos testes.
