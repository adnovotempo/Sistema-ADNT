# Pessoas e Louvor no celular — v17

## Aplicar
1. Na pasta deste projeto completo, vinculada ao mesmo Supabase do site, execute `npx supabase db push`.
2. Será adicionada a migration `20261008110000_louvor_agendamento_completo.sql`. Nenhuma migration anterior foi alterada. A função mantém as permissões/RLS e grava ensaio, integrantes e músicas em uma única transação; erros desfazem toda a operação.
3. Publique no Netlify a pasta extraída do ZIP v17, com index.html na raiz. O cache foi atualizado para v17.

## Mudanças
- Pessoas: cards limitados à largura disponível, nomes e famílias longos quebram linha e paginação pode ocupar duas linhas no celular.
- Louvor: navegação inferior no celular com Repertório, Ensaios e Equipe. No computador continua em cima. Espaço inferior reservado e compatibilidade com a área segura do telefone.
- Agendamento: título fixo Ensaio do Louvor e local Igreja; sem os dois inputs. Selecione pelo menos um integrante ativo da equipe e uma música do repertório da congregação. A função de cada integrante é aproveitada do cadastro da equipe. Início obrigatório; término, se informado, deve ser posterior ao início. Observações permanecem opcionais. Após agendar, Abrir planejamento permite ajustes como antes.
- Os integrantes selecionados são registrados na escala existente, utilizada pelo Portal do Membro. O acesso administrativo e as regras de visualização existentes foram preservados.

## Validação
Typecheck, ESLint e build executados. Navegador com dados simulados: Pessoas em 320/360/390 pixels sem overflow; navegação fixa mobile e estática desktop; seleção de integrante/música e envio em uma única chamada. Migration revisada, sem execução no banco remoto nesta entrega.
