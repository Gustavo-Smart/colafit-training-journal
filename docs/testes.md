# Testes (critério 7, aula 11)

Regra do PDF: falhar não tira ponto; perde ponto quem não conta o que falhou e o que fez depois.
Esta página só registra o que foi **de fato executado**. O que não foi executado está marcado **[FALTA]**.

## 1. Testes automatizados do código (vitest)

Comando: `bun run test` (ou `npx vitest run`).

| Quando | Resultado | Observação |
| --- | --- | --- |
| 2026-12-20, antes das mudanças do trabalho final | 40 arquivos, 901 testes, **todos passaram** | linha de base |
| 2026-12-20, depois das mudanças | 44 arquivos, 951 testes, **todos passaram**; `tsc --noEmit` e `vite build` sem erro | +50 testes novos |

| Grupo | Arquivo | O que prova |
| --- | --- | --- |
| Acesso no banco | `src/lib/governanca.test.ts` | Toda tabela tem RLS ligado, `anon` sem acesso, toda política compara `user_id` com `auth.uid()`, registro de alterações só tem política de leitura, gatilho nas 3 tabelas |
| Duas contas | `src/lib/nuvem/nuvem.test.ts` | Conta B no mesmo aparelho de A não vê nada de A; banco falso com uma região por usuário |
| Sem internet | `src/lib/nuvem/nuvem.test.ts` | Falha de rede mantém a fila; a próxima tentativa envia; falha ao baixar não apaga nada |
| Alteração durante o envio | `src/lib/nuvem/nuvem.test.ts` | Mexer no treino no meio do envio não se perde |
| Abrir sem login | `src/components/auth/GuardaAutenticacao.test.tsx` | Sem sessão, o conteúdo não aparece e a pessoa vai para `/entrar` |
| Backup | `src/lib/backup.test.ts`, `governanca.test.ts` | Nome com data, importação segura, lembrete de 7 dias |
| Versões | `src/lib/versoes` em `governanca.test.ts` | Atual primeiro, nomes únicos, ponto de retorno commitado |

## 2. Teste no banco real (duas contas)

Arquivo: `supabase/tests/isolamento_duas_contas.sql`. Roda no SQL Editor; termina em `ROLLBACK`.
O mesmo SQL foi rodado duas vezes em 2026-12-20: num Postgres local (PGlite, com o `auth` simulado) e no banco
real (Lovable Cloud). Nos dois, as 10 verificações deram **PASSOU**, sem nenhuma falha.

| # | Teste | Esperado | Postgres local | Banco real |
| --- | --- | --- | --- | --- |
| 1 | A enxerga o próprio treino | PASSOU | PASSOU | PASSOU |
| 2 | B NÃO enxerga o treino da A | PASSOU | PASSOU | PASSOU |
| 3 | B NÃO enxerga o registro de alterações da A | PASSOU | PASSOU | PASSOU |
| 4 | B NÃO apaga o treino da A | PASSOU | PASSOU | PASSOU |
| 5 | B NÃO altera o treino da A | PASSOU | PASSOU | PASSOU |
| 6 | B NÃO grava em nome da A | PASSOU | PASSOU | PASSOU |
| 7 | A vê a própria inclusão no registro | PASSOU | PASSOU | PASSOU |
| 8 | A NÃO apaga o registro de alterações | PASSOU | PASSOU | PASSOU |
| 9 | A exclusão ficou registrada | PASSOU | PASSOU | PASSOU |
| 10 | Visitante NÃO lê treinos | PASSOU | PASSOU | PASSOU |

Total: **10 de 10 PASSOU** nos dois ambientes.

Nenhum teste falhou, então não houve o que mudar no sistema por causa deste SQL.

## 3. Os testes da dupla (fora da aula)

O colega usa o sistema com uma conta de teste e tenta fazer falhar. Nesta seção só entra o que **realmente**
aconteceu, e quem fez cada teste está dito na coluna da esquerda.

### 3.1 O teste do José (dupla)

| Quem testou | O teste | O que aconteceu | O que mudou no sistema |
| --- | --- | --- | --- |
| José Bissiate | **[FALTA: ainda não executado]** | **[FALTA]** | **[FALTA]** |

Se algo falhar no teste do José, conte aqui o que falhou, o que mudou e o resultado do mesmo teste repetido.

### 3.2 O roteiro do José, executado pelo Claude no Chrome (não é teste do José)

O Claude no Chrome percorreu, no link publicado, os 8 cenários do roteiro pensado para o José.

| Quem testou | Resultado | Observação |
| --- | --- | --- |
| Claude no Chrome | 7 passaram ou passaram em parte | O achado está na seção 6 (cronômetro ao sair da conta) |
| Claude no Chrome | 1 não pôde ser executado | Exigia um celular, que não havia |

> **[FALTA registrar aqui]** o nome e o resultado de cada um dos 8 cenários.

### 3.3 Tentativas de fazer falhar, feitas por Gustavo no app local (não é teste do José)

| Quem testou | O teste | O que aconteceu | O que mudou no sistema |
| --- | --- | --- | --- |
| Gustavo | 9 tentativas: data, importação de arquivos ruins, HTML no texto e uso offline | 8 passaram. 1 revelou uma melhoria: com a data vazia o formulário não grava, mas a mensagem é fraca | Nada nesta versão. Fica como melhoria futura (seção 6) |

> **[FALTA registrar aqui]** a lista das 9 tentativas, uma por linha.

## 4. Testes automatizados da aula 11 (Claude no Chrome + bateria)

Rodados pelo Claude no Chrome, no link publicado, em 2026-12-20.

| Quem testou | O teste | O que aconteceu | O que mudou no sistema |
| --- | --- | --- | --- |
| Claude no Chrome | 9 testes no link publicado | 9 PASSOU, um deles com ressalva de gravidade baixa: data vazia sem mensagem clara | Nada nesta versão. Melhoria futura (seção 6) |
| Claude no Chrome | Bateria da aula 11: 21 testes planejados | Placar abaixo | Ver abaixo |

Placar da bateria da aula 11 (21 testes):

| Situação | Quantos | Observação |
| --- | --- | --- |
| Feitos em parte, todos passaram | 6 | Telas sem login, isolamento entre contas, sair e trocar de conta, importação de arquivos ruins, busca de chaves, leitura anônima |
| Provados no banco real por SQL, não pela API | 3 | Isolamento entre contas. Não repetidos pela API; a prova é o SQL da seção 2 no banco real |
| Cobertos de outra forma | 2 | |
| Bloqueado | 1 | Falta de uma conta C descartável |
| Ainda não executados | 9 | |

Nada mudou no sistema por causa da bateria: os 6 testes feitos passaram. Os 9 ainda não executados não têm
resultado, e o teste 18 (marcar de volta a v0.4.0 numa cópia) está entre eles.

## 5. Achados de revisão durante o desenvolvimento

São **falhas de desenho achadas ao revisar o código antes de entrar no sistema**, não resultado dos
testes da dupla nem da bateria. Não os conte como "falhou no teste" no relatório sem dizer isso.

| Quem achou | O que seria o defeito | O que mudou |
| --- | --- | --- |
| Claude, revisando o próprio código | Se a pessoa mexesse num treino no meio de um envio, a fila guardada apagaria essa alteração | A fila captura mudanças durante o envio e as reinsere. Teste `uma alteração feita durante o envio não se perde` |
| Claude, revisando a migração | Um envio repetido com os mesmos valores geraria um "Alterou" falso no registro | O gatilho ignora `UPDATE` sem mudança (`antes = depois`) |
| Claude, revisando a migração | Ao excluir a conta, os gatilhos tentariam anotar mudanças de um usuário que está sendo removido | `excluir_minha_conta` liga `colafit.excluindo_conta`, o gatilho se cala; a tabela de registro não tem chave estrangeira |

## 6. Melhorias deixadas para depois

Achados de gravidade baixa que **não** foram corrigidos nesta versão, por decisão minha. Não são falhas dos
testes da dupla.

| Achado | Quem achou | Situação |
| --- | --- | --- |
| Data vazia: o formulário não grava, mas só mostra o balão nativo do navegador, em inglês e sem citar a data, e o aviso antigo de exercício continua na tela | Gustavo (app local) e Claude no Chrome | A proteção funciona (nada é gravado) e só a mensagem é fraca. Melhoria futura |
| Cronômetro ao sair da conta: depois de sair, o cronômetro do treino ao vivo continua guardado no aparelho (sem exercícios, só início e pausas) | Claude no Chrome, no roteiro do José | Deixado como melhoria futura, sem corrigir nesta versão |
