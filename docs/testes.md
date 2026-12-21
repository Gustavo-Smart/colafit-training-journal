# Testes (critério 7, aula 11)

Regra do PDF: falhar não tira ponto; perde ponto quem não conta o que falhou e o que fez depois.
Esta página só registra o que foi **de fato executado**. O que não foi executado está dito como não executado.

## 1. Testes automatizados do código (vitest)

Comando: `bun run test` (ou `npx vitest run`).

| Quando | Resultado | Observação |
| --- | --- | --- |
| 2026-12-20, antes das mudanças do trabalho final | 40 arquivos, 901 testes, **todos passaram** | linha de base |
| 2026-12-20, depois das mudanças | 44 arquivos, 951 testes, **todos passaram**; `tsc --noEmit` e `vite build` sem erro | +50 testes novos |
| 2026-12-21, depois das correções dos itens 1–3 da seção 3.1 | 46 arquivos, 956 testes, **todos passaram**; verificação automática do projeto com `build OK` | +5 testes novos |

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

José Bissiate testou o link publicado em 2026-12-21 e mandou o relatório `Relatorio de teste ColaFit.docx`.
Ele usou as telas Início, Planejar (Treino, Modelos e Ciclo), Histórico e Conta, o catálogo de exercícios e o
painel de movimento 3D. Não viu erro do app no console. Não gravou nada na conta, porque o usuário estava
logado e o app sincroniza com a nuvem.

**Não testou:** salvar, editar e excluir um treino; exportar e importar backup, sincronizar e gerar o ciclo;
login, cadastro e excluir conta; o layout em 375 px de verdade.

**Problemas encontrados.** Os itens 1, 2 e 3 foram corrigidos em 2026-12-21; os demais ficaram como melhoria futura:

| # | O que o José viu | Situação |
| --- | --- | --- |
| 1 | O campo Séries aceita qualquer texto: `-5abc999` aparece no cabeçalho como "-5abc999 × 10-12" | Corrigido em 2026-12-21: o campo remove tudo que não for dígito, usa no máximo dois dígitos e limita o valor a 30 séries |
| 2 | Séries com dois valores: o campo vazio sugere "4" e o cabeçalho mostra "3 ×" | Corrigido em 2026-12-21: o placeholder e o cabeçalho usam o padrão 3; zero também vale como não informado |
| 3 | Os avisos de backup se contradizem: o Histórico diz "treinos salvos só neste aparelho" e "você ainda não fez backup", e a tela Conta diz "Tudo na nuvem" | Corrigido em 2026-12-21: com a conta sincronizada, o Histórico fala da nuvem e apresenta o backup em arquivo como cópia extra; sem login ou com sincronização pendente, mantém o aviso de armazenamento local |
| 4 | Trocar o Grupo principal para Cardio não atualiza os exercícios (continuam Supino reto, Crucifixo) | Deixei como melhoria futura |
| 5 | O "0" parece "O" na fonte ("O treinos registrados") | Deixei como melhoria futura |
| 6 | O erro de salvar vazio aparece só na barra de baixo, sem destacar o campo | Deixei como melhoria futura |
| 7 | O campo "Semanas (1–26)" aceitou 999 sem aviso (ele não gerou o ciclo, então não sabe se há limite na hora) | Deixei como melhoria futura |
| 8 | Texto estranho na tela Conta: "Entrar na conta e receber o link de recuperar a senha." | Deixei como melhoria futura |

**Melhorias que ele sugeriu:** catálogo wger lento (cerca de 5 s só com "Carregando catálogo…"); nomes variados
no catálogo, sem filtro de qualidade nem prioridade para o português; barra "Salvar registro" muito alta;
ciclo semanal já vem preenchido sem prévia; painéis de movimento e de catálogo uns 7 px deslocados.

**Facilidades que ele sugeriu:** atalho "Amanhã" em Planejar; estado vazio mais guiado; aviso antes de
substituir exercícios (não testou se "Gerar treino sugerido" apaga o que foi editado); rascunho do treino
(não conseguiu testar).

**O que ele achou bom:** sem rolagem horizontal, botões com rótulos de acessibilidade e tamanho de toque
adequado, Escape fecha os painéis, a busca mostra "Nenhum exercício encontrado", o visualizador 3D funciona.

### 3.2 O roteiro do José, executado pelo Claude no Chrome (não é teste do José)

O Claude no Chrome percorreu, no link publicado, os 8 cenários do roteiro pensado para o José.

| Quem testou | Resultado | Observação |
| --- | --- | --- |
| Claude no Chrome | 7 passaram ou passaram em parte | O achado está na seção 6 (cronômetro ao sair da conta) |
| Claude no Chrome | 1 não pôde ser executado | Exigia um celular, que não havia |

### 3.3 Tentativas de fazer falhar, feitas por Gustavo no app local (não é teste do José)

| Quem testou | O teste | O que aconteceu | O que mudou no sistema |
| --- | --- | --- | --- |
| Gustavo | 9 tentativas: data, importação de arquivos ruins, HTML no texto e uso offline | 8 passaram. 1 revelou uma melhoria: com a data vazia o formulário não grava, mas a mensagem é fraca | Nada nesta versão. Fica como melhoria futura (seção 6) |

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
