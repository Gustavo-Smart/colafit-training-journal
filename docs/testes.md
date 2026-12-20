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

| Teste | Esperado | Resultado |
| --- | --- | --- |
| A enxerga o próprio treino | PASSOU | **[FALTA rodar]** |
| B NÃO enxerga o treino da A | PASSOU | **[FALTA rodar]** |
| B NÃO enxerga o registro de alterações da A | PASSOU | **[FALTA rodar]** |
| B NÃO apaga / NÃO altera o treino da A | PASSOU | **[FALTA rodar]** |
| B NÃO grava em nome da A | PASSOU | **[FALTA rodar]** |
| A vê a própria inclusão no registro | PASSOU | **[FALTA rodar]** |
| A NÃO apaga o registro de alterações | PASSOU | **[FALTA rodar]** |
| A exclusão ficou registrada | PASSOU | **[FALTA rodar]** |
| Visitante NÃO lê treinos | PASSOU | **[FALTA rodar]** |

> Não consegui rodar este SQL daqui (não há acesso ao banco). Se algum teste disser `FALHOU`, conte aqui o
> que falhou e o que você mudou, e rode de novo.

## 3. Os testes da dupla (fora da aula)

O colega usa o sistema com uma conta de teste e tenta fazer falhar. Sugestões de tentativa abaixo; preencha
com o que **realmente** aconteceu.

| Quem testou | O teste | O que aconteceu | O que mudou no sistema |
| --- | --- | --- | --- |
| **[FALTA: nome]** | Entrar com a conta B e abrir o link de um treino da conta A | **[FALTA]** | **[FALTA]** |
| **[FALTA]** | Salvar treino com data inválida, sem exercício, sem grupo | **[FALTA]** | **[FALTA]** |
| **[FALTA]** | Apagar um treino e conferir se aparece no Registro de alterações | **[FALTA]** | **[FALTA]** |
| **[FALTA]** | Colocar o celular em modo avião, registrar treino, voltar a rede | **[FALTA]** | **[FALTA]** |
| **[FALTA]** | Importar um backup com defeito (JSON quebrado, de outro sistema, enorme) | **[FALTA]** | **[FALTA]** |

## 4. Testes automatizados da aula 11 (Claude no Chrome + bateria)

| Quem testou | O teste | O que aconteceu | O que mudou no sistema |
| --- | --- | --- | --- |
| Claude no Chrome | Abrir `/historico` e `/registro` sem login | **[FALTA rodar no link publicado]** | — |
| Claude no Chrome | Cadastrar duas contas e conferir que uma não vê o dado da outra | **[FALTA]** | — |
| Bateria da aula 11 | **[FALTA: cole o placar]** | **[FALTA]** | — |

## 5. Achados de revisão durante o desenvolvimento

São **falhas de desenho achadas ao revisar o código antes de entrar no sistema**, não resultado dos
testes da dupla nem da bateria. Não os conte como "falhou no teste" no relatório sem dizer isso.

| Quem achou | O que seria o defeito | O que mudou |
| --- | --- | --- |
| Claude, revisando o próprio código | Se a pessoa mexesse num treino no meio de um envio, a fila guardada apagaria essa alteração | A fila captura mudanças durante o envio e as reinsere. Teste `uma alteração feita durante o envio não se perde` |
| Claude, revisando a migração | Um envio repetido com os mesmos valores geraria um "Alterou" falso no registro | O gatilho ignora `UPDATE` sem mudança (`antes = depois`) |
| Claude, revisando a migração | Ao excluir a conta, os gatilhos tentariam anotar mudanças de um usuário que está sendo removido | `excluir_minha_conta` liga `colafit.excluindo_conta`, o gatilho se cala; a tabela de registro não tem chave estrangeira |
