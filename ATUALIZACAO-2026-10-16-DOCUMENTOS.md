# Documentos por modelo — v20

## O que foi acrescentado

Acesse Documentos → Gerar documento (ou Escolher modelo).

- Ficha de Membro: uma página A4 em retrato, com nome, foto disponível, identificação, contatos, endereço, família, situação, batismo, cargos eclesiásticos e habilidades. Não inclui cargos administrativos nem observações.
- Certificado de Batismo: A4 em paisagem, estilo clássico branco/dourado. O nome e a data do batismo vêm do cadastro. Se não houver data, informe a data confirmada antes de emitir. O tratamento masculino/feminino é selecionável. RG e CPF só são incluídos se você marcar a opção.
- Apresentação Infantil: A4 em paisagem, versões azul e rosa. Digite o nome da criança e dos pais; não é necessário cadastrar a criança nem os pais. É suficiente informar pelo menos um dos pais. Nascimento é opcional; a data da apresentação é obrigatória.

Os modelos foram criados com base nas referências enviadas, com textos e campos dinâmicos. Os nomes presentes nas imagens de referência não foram incluídos no sistema. Logo e assinaturas são os arquivos institucionais já presentes no projeto. É possível desmarcar a inclusão das assinaturas para assinar à mão.

## Emissão

1. Escolha o modelo e a congregação permitida.
2. Para ficha ou batismo, selecione a pessoa. A pesquisa do select encontra os nomes carregados da congregação, inclusive cadastros inativos.
3. Confira os dados na prévia. Ajustes de nome, tratamento, datas ou local nesta tela afetam somente o documento; não alteram o cadastro.
4. Baixar PDF gera um arquivo A4 de uma página, sem cabeçalhos, endereço da página ou folha extra.
5. Baixar PNG gera a imagem completa do documento em alta resolução.
6. Salvar no arquivo gera um PDF e o guarda no repositório privado de Documentos. A cópia pode ser localizada pelo título e baixada pela lista existente. Um documento salvo é uma cópia das informações daquela emissão; não se altera quando o cadastro é atualizado.

Cidade/UF vêm da congregação e podem ser corrigidos para a emissão. Número/referência e ministrante são opcionais. A data de apresentação não pode ser anterior ao nascimento.

## Acessos e privacidade

A nova rota `/dashboard/documentos/gerar` exige documentos.gerenciar. Para consultar pessoas cadastradas, o usuário também precisa de pessoas.visualizar. Os dados e arquivos usam o RLS atual do Supabase. Usuários locais ficam restritos à congregação vinculada à sua conta.

A foto é carregada com acesso assinado e usada somente na ficha; se não for possível carregá-la, há aviso e o espaço de foto permanece vazio. Não é criada inscrição de bebê nem alterado o cadastro de membros automaticamente.

Os modelos são componentes versionados no projeto, preparados para refinarmos os próximos documentos por aqui. A interface não é um editor livre de artes nem armazena uploads dos modelos de referência.

## Publicação

Publique a pasta extraída de `ADNT-Netlify-Documentos-v20-2026-10-16.zip` no mesmo site Netlify. O index.html deve estar na raiz da pasta enviada.

Não há migration nova nem alteração em Secrets/Edge Functions nesta atualização. As 29 migrations e os ajustes anteriores de Coral e push foram preservados. As fontes são locais, com suas licenças incluídas, sem depender de Google Fonts para emitir documentos.

O projeto completo inclui src, public, supabase e dist atualizado. Não inclui node_modules nem .env. Para uso local, preserve seu .env e execute npm install / npm run dev.

## Validação

TypeScript, ESLint e build de produção executados. Em navegador, com dados e API simulados, foram testados os quatro PDFs, PNG, preenchimento do batismo, versões masculina/feminina, validações de datas, salvamento privado, bloqueio da congregação local e layout nas larguras 320, 390 e 1280 px.

Os quatro PDFs foram reabertos e renderizados para inspeção visual: todos têm exatamente uma página A4 na orientação esperada. Nenhum cadastro ou documento real foi criado no Supabase durante os testes.
