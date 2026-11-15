# Aniversários manuais e localização — versão 14

Em Configurações, escolha a congregação no cabeçalho e vá a Parabéns para os aniversariantes.
Use Hoje ou Este mês, clique na pessoa, ajuste a prévia e clique em Copiar mensagem.
Abra o grupo no WhatsApp, cole e envie. Nenhuma mensagem é enviada pelo site.
O modelo usa {nome}, substituído pelo apelido cadastrado ou nome completo.
Salvar modelo exige a permissão administrativa existente. Copiar a prévia não exige edição das configurações.
Se houver configuração automática antiga ativa, Salvar modelo e usar envio manual desativa essa configuração na congregação selecionada. Repita nas demais congregações, se necessário. Nenhuma configuração remota foi alterada na entrega.

Os cartões públicos em Congregações abrem o Google Maps em nova aba.
Se houver endereço cadastrado, ele é usado junto da cidade/estado. Sem endereço, a busca usa nome da igreja/cidade e o botão informa Buscar no Maps. Não foram inventados endereços nem marcadores exatos.

Publicação: extraia ADNT-Netlify-Aniversarios-Mapas-v14-2026-10-06.zip e publique a pasta que contém index.html e assets no projeto sistemanovotempo do Netlify.
Não precisa executar migrations para estas alterações. As 25 migrations existentes foram preservadas.
O projeto completo não contém .env nem node_modules. Para desenvolvimento use seu .env e npm ci.
O build pronto preserva a configuração pública Supabase do pacote anterior.
A barra do portal com Home, Canal, Contribua e Agenda permanece nesta versão.

Validação: TypeScript, ESLint e build aprovados. Navegador com respostas simuladas: prévia, edição, cópia, salvamento desativando automático, links de localização e largura mobile. Não houve envio de mensagens nem acesso aos cadastros reais. Avisos preexistentes de caniuse-lite e tamanho de bundle permanecem.
