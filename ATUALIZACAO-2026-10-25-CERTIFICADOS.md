# Certificados — v23

- Logo e assinaturas mantêm proporções na prévia, PNG e PDF. O exportador prepara as imagens no tamanho correto antes da captura, corrigindo o suporte incompleto a object-fit do renderizador.
- Assinaturas maiores, sem deformação e sem desperdício do espaço transparente na renderização. Os arquivos originais são preservados.
- Nova assinatura enviada do Secretário-Geral aplicada aos certificados (arquivo public/assinatura-secretario-guilherme-certificados.png, idêntico ao anexo). A imagem anteriormente usada pelos cartões permanece preservada.
- Congregação centralizada na largura da folha.
- Título da apresentação: 64px; nome da criança: até 82px, com ajuste automático para nomes extensos.
- Espaçamento conferido também com data de nascimento e ministrante opcionais.
- PDF do Augusto Lima reemitido com os ajustes.

## Publicar
Extraia o ZIP Netlify v23 e publique a pasta cujo index.html fica na raiz no site já existente. Atualize o navegador e gere novamente os certificados. PDFs baixados anteriormente não são modificados automaticamente.

Não há migrations novas nem alterações no banco, nas permissões ou nas Edge Functions. Nenhuma configuração adicional no Supabase ou Netlify. As 30 migrations da v22 foram preservadas byte por byte, incluindo EBD/revistas e códigos de famílias.

## Ajuste v24
Assinaturas dos certificados reduzidas em 15% em relação à v23 (204 × 71,4 px), preservando proporção, centralização e nova assinatura do Secretário-Geral. Cache atualizado. Sem alterações no banco.
