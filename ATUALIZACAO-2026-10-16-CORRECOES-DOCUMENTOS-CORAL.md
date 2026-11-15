# Correções de Documentos e Coral — v21

## Documentos

- O campo de batismo usava a regra padrão de nascimento. Agora a data de emissão/evento aceita datas futuras, tanto ao digitar quanto pelo calendário.
- Continua impedindo datas inválidas. O nascimento da criança mantém a restrição de datas futuras, e a apresentação não pode ser anterior ao nascimento.
- Retirada a linha horizontal que atravessava o nome nos certificados.
- Os nomes dos pais agora usam a mesma fonte e linha de base, com o “e” no mesmo tamanho do texto, sem efeito elevado.
- Ajustados o posicionamento do nome e a uniformidade dos nomes/cargos das assinaturas. PDF e PNG usam o mesmo modelo.

## Coral

- Substituídos os inputs nativos visíveis por campos estilizados para partitura e áudios por naipe.
- Cada campo exibe ícone, formatos, limite de tamanho, nome do arquivo, tamanho do novo arquivo e indicação de anexo.
- Botões Selecionar arquivo, Substituir arquivo e Remover.
- Preservadas a validação de PDF/áudio, a aceitação de áudio do WhatsApp, os materiais por naipe e as permissões atuais.

## Publicação

Extraia `ADNT-Netlify-Correcoes-v21-2026-10-16.zip` e publique a pasta no mesmo site Netlify, com index.html na raiz. Não é necessário executar SQL, migrations ou atualizar Edge Functions para estas correções.

O projeto completo inclui código-fonte e dist. As 29 migrations, chaves e funcionalidades anteriores foram preservadas.

## Verificação

TypeScript, lint e build executados. Testes em navegador com API simulada: batismo em 12/11/2026 sem erro de nascimento, calendário sem limite de data futura para eventos, datas inválidas e cronologia infantil, PDF/PNG, campos de anexo com seleção/remoção de PDF e OPUS e telas de 320, 390 e 1280 px.

Os PDFs foram reabertos e conferidos visualmente. Nenhum dado real foi alterado no Supabase.
