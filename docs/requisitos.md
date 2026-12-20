# ColaFit — Requisitos (critério 1, aula 06)

> Reconstituído a partir do código e do README. A spec original (`colafit-diario-de-treino`: constituição,
> requisitos, solução técnica, tarefas) não está neste repositório. **[FALTA: link da spec]**.
> O que marquei com _(deduzi)_ é o que concluí lendo o código; confirme ou corrija.

## O que o sistema faz

Diário de treino de musculação, mobile-first, em pt-BR: registrar, planejar e acompanhar treinos.
Funciona sem internet; com conta, os dados vão para a nuvem e ficam só do dono.

## Telas

| Tela | Rota | Para quê |
| --- | --- | --- |
| Início | `/` | Calendário mensal com marcadores por grupo muscular e o painel do dia |
| Planejar | `/planejar` | Registrar/editar treino, modelos, treinos prontos e ciclo semanal |
| Treino ao vivo | `/treino` | Cronômetro, exercício atual, movimento 3D e carga por série |
| Histórico | `/historico` | Treinos em ordem cronológica, backup e atalho para o registro |
| Registro de alterações | `/registro` | Quem mudou o quê e quando (criações, mudanças, exclusões) |
| Versões | `/versoes` | Lista de versões do sistema, com nome e ponto de retorno |
| Minha conta | `/conta` | E-mail, estado da nuvem, dados pessoais, sair, excluir conta |
| Entrar / Recuperar / Redefinir | `/entrar` `/recuperar` `/redefinir` | Login por e-mail e senha |

## Requisitos e critérios de aceite

| # | Requisito | Critério de aceite | Teste |
| --- | --- | --- | --- |
| R1 | Um treino por data | Salvar numa data já ocupada substitui; trocar a data remove a anterior na mesma gravação | `src/lib/acoes.test.ts` (RN-07/RN-08) |
| R2 | Treino precisa de ao menos 1 exercício com nome e 1 grupo muscular | Salvar sem isso devolve erro e não grava | `src/lib/acoes.test.ts` |
| R3 | Séries e repetições em branco assumem `3` e `10` ao salvar | Registro gravado traz os padrões | `src/lib/acoes.test.ts` |
| R4 | Carga e repetições por série, com limites | Carga 0–1000 kg, repetições inteiras 0–999, até 30 séries; valor inválido vira "não informado" | `src/lib/dominio/cargas.test.ts` |
| R5 | Combinações de grupos e sugestão de exercícios | 13 pares + 3 trios + "sozinho"; sugestão por foco e grupo | `combinacoes.test.ts`, `sugestoes.test.ts` |
| R6 | Ciclo semanal em lote sem sobrescrever | Datas já ocupadas são preservadas e contadas | `src/lib/dominio/ciclo.test.ts` |
| R7 | Funciona sem internet | Gravar, editar e apagar não dependem de rede; o que não subiu fica numa fila e sobe depois | `src/lib/nuvem/nuvem.test.ts` |
| R8 | Cada pessoa só vê os próprios dados | Duas contas no mesmo aparelho ou no banco não enxergam os dados uma da outra | `nuvem.test.ts` (aparelho), `supabase/tests/isolamento_duas_contas.sql` (banco) |
| R9 | Toda criação, mudança e exclusão é registrada | Tela Registro mostra o que mudou, quando e por quem; o usuário não consegue apagar o registro | migração SQL + `governanca.test.ts` + SQL de isolamento |
| R10 | Backup em arquivo, datado, com lembrete semanal | Arquivo `colafit-backup-AAAA-MM-DD.json`; aviso a partir de 7 dias sem backup | `backup.test.ts`, `governanca.test.ts` |
| R11 | Importar backup sem perder dados | Mescla: na mesma data vence o mais recente; nada é apagado | `src/lib/backup.test.ts` |
| R12 | Excluir a própria conta e os dados | Função `excluir_minha_conta` apaga conta, dados e registro; o aparelho é limpo | **[FALTA: testar na nuvem real]** |
| R13 | Exercícios do catálogo wger (opcional) | Busca em português; se a API falhar, usa o cache e o resto do app segue | `src/lib/wger/*.test.ts` |

## O que ficou fora desta versão

| Fora | Motivo | Quando |
| --- | --- | --- |
| IA (sugerir treino, ler observações) | Ver critério 4 no relatório | **[FALTA]** |
| Compartilhar treino com outra pessoa / papel de treinador | Exigiria um segundo papel e mais regras de acesso _(deduzi)_ | **[FALTA]** |
| RPE e 1RM | Carga e repetições por série já cobrem o registro _(README, backlog)_ | **[FALTA]** |
| Login social (Google/Apple) | `docs/auth-supabase.md` | **[FALTA]** |
| Resolução fina de conflito entre aparelhos | Hoje vale a última alteração enviada | **[FALTA]** |
| Exportação CSV/PDF | Só JSON | **[FALTA]** |

> **[FALTA]** Explicação sua: por que estas telas, e nesta ordem? De onde saiu cada regra com número
> (os 7 dias do ciclo, o descanso de 90 s, os limites de carga)? O que você cortou, e por quê?
