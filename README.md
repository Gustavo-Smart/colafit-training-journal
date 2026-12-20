# ColaFit — Diário de Treino

Aplicativo mobile-first para registrar, planejar e acompanhar treinos de musculação: calendário mensal com marcadores por grupo muscular, sugestão automática de exercícios, estimativa de duração, modelos reutilizáveis e ciclo semanal em lote.

A interface é 100% em pt-BR. O produto nasceu de um rascunho em HTML (`diario-treino.html`) e foi formalizado na spec `colafit-diario-de-treino` (constituição, requisitos, solução técnica e tarefas).

## Rodando

```sh
bun install      # ou npm i
bun run dev      # http://localhost:5173
bun run test     # vitest (domínio, ações e componentes)
bun run build
```

## Arquitetura

| Camada | Onde | Regra |
| --- | --- | --- |
| Domínio | `src/lib/dominio/` | Funções puras e determinísticas. Sem I/O, sem `Date.now()`, sem `crypto`. |
| Persistência / ações | `src/lib/acoes.ts` | Contratos `{ ok, erro }` e `ResultadoCiclo` da spec. Único lugar que lê/grava dados no aparelho. |
| Nuvem | `src/lib/nuvem/` | Fila de pendências, reconciliação e envio ao Supabase. Veja "Nuvem, acesso e registro". |
| Estado do formulário | `src/lib/formulario.ts` | Transições puras (editar, copiar, aplicar modelo). |
| UI | `src/components/` | Componentes de apresentação em pt-BR, testados com Testing Library. |
| Rotas | `src/routes/` | TanStack Start, file-based. `/` Início, `/planejar`, `/historico`. |

Módulos do domínio: `constantes` (9 grupos, 7 focos, cores, pesos), `combinacoes` (13 pares + 3 trios + "sozinho"), `sugestoes` (biblioteca 6×9 e alocação por peso/orçamento), `duracao` (parser de repetições e estimativa), `datas` (strings `YYYY-MM-DD`, sem fuso) e `ciclo` (geração em lote sem sobrescrita).

### Desvio consciente em relação à spec

A spec descreve Next.js 16 + Supabase local + Server Actions. Este repositório é gerado pelo Lovable sobre **TanStack Start**, então:

- as "Server Actions" de `src/app/acoes/` viraram funções assíncronas em `src/lib/acoes.ts`, com os mesmos nomes de contrato e o mesmo retorno;
- o PostgreSQL local foi substituído por `localStorage` (chave `colafit:v1`), com as mesmas três entidades (`registros_treino`, `modelos_treino`, `ciclo_semanal_dias`) e nomes de campo da spec;
- o aparelho continua sendo a fonte de leitura da UI (funciona sem internet); com conta logada, as mesmas três entidades são espelhadas no Supabase por `src/lib/nuvem/` (ver abaixo). O domínio e os componentes não mudaram.

Quando o rascunho HTML e a spec divergem, **a spec vence** (pares de combinação, paleta de cores, descanso de 90 s entre exercícios, defaults `3`/`10` ao salvar).

### O que veio do rascunho HTML

- Catálogo curado de exercícios por foco × grupo (`sugestoes.ts`), com séries e repetições recomendadas.
- Parser de repetições estendido para faixas com unidade (`30-45s`, `15-20min`).
- Apelidos de combinação (Push, Dia de braço, Antagonista, Puxada Completa) nos seletores.
- Faixa lateral na cor do grupo, pílula de foco, botões tracejados e mensagens que somem sozinhas.
- Fluxos: editar com troca de data, copiar para hoje, salvar como modelo, usar modelo no foco "Personalizado", relatório do ciclo.

## Motions 3D dos exercícios

Cada exercício tem um botão (ícone de rotação 3D) que abre um drawer com o **atleta 3D animado** (`public/motions/atleta.glb`), músculos realçados na cor do grupo e dica de execução. O botão aparece em `TabelaResumo` (painel do dia e histórico) e ao lado do nome no editor (`TabelaExercicios`).

| Peça                                                             | Onde                                           |
| ---------------------------------------------------------------- | ---------------------------------------------- |
| Padrões de movimento (≈ 80) e poses-chave                        | `src/lib/motions/motions.ts`                   |
| Nome do exercício → motion (acentos, "leve/pesado", texto livre) | `src/lib/motions/resolver.ts`                  |
| Interpolação de poses (puro, testável)                           | `src/lib/motions/pose.ts`                      |
| Manequim oculto (esqueleto de referência) e adereços (three.js)  | `src/components/motion/manequim.ts`            |
| Atleta animado pela pose de qualquer motion (retarget em tempo real) | `src/components/motion/atleta.ts`          |
| Pilotos com clipes prontos (agachamento, supino, corrida)        | `src/components/motion/piloto.ts`              |
| Cena, controles e ciclo de vida do WebGL                         | `src/components/motion/VisualizadorMotion.tsx` |
| Botão + drawer (carrega o three.js só ao abrir)                  | `src/components/motion/BotaoMotion.tsx`        |

- **Um personagem, todos os exercícios**: os pilotos usam clipes prontos (`clips.json`); os demais ≈ 76 padrões são gerados em tempo real: o manequim calcula a pose por ângulos de juntas (convenções em `tipos.ts`) e o atleta copia a rotação de cada osso, sem baixar um clipe por exercício. Se o GLB falhar, o manequim procedural continua como alternativa.
- **Novo exercício no catálogo**: adicione uma regra em `resolver.ts` apontando para um motion existente (ou crie um motion novo). O teste de cobertura falha se algum nome de `BIBLIOTECA` ficar sem animação.
- **Acessibilidade e mobile**: `prefers-reduced-motion` inicia pausado; qualquer arrasto sobre a cena gira a vista (a página rola pelas áreas fora dela); o canvas só roda enquanto o drawer está aberto.

## Catálogo de exercícios (API wger)

No editor de treino e de modelos, o botão **Buscar no catálogo wger** abre uma folha em tela cheia que pesquisa ≈ 430 exercícios em português da API pública do [wger](https://wger.de) (somente leitura, sem chave, CORS liberado). Cada resultado mostra foto (quando existe), grupo, músculos, equipamento e autor; o botão de detalhes abre "Como fazer" e os músculos secundários. Dá para filtrar por grupo e por equipamento, e a folha continua aberta para adicionar vários exercícios em sequência (o que já está no treino aparece marcado). Escolher um resultado preenche o nome do exercício; séries e repetições seguem como antes.

| Peça | Onde |
| --- | --- |
| Mapeamento categoria/músculo do wger → 9 grupos do ColaFit, nomes de músculos e equipamentos em português, "como fazer" em texto puro, busca sem acentos (puro) | `src/lib/wger/catalogo.ts` |
| Configuração (`VITE_WGER_*`, validada, com padrões e avisos no console) | `src/lib/wger/config.ts` |
| Cliente: 3 requisições (traduções, exercícios-base, imagens), paginação, cache em `localStorage` (`colafit:wger:v1`, formato v2), cache vencido como reserva offline | `src/lib/wger/cliente.ts` |
| Folha de busca, filtros, erro/offline e atribuição | `src/components/BuscaExercicioWger.tsx` |
| Cartão de resultado (foto, músculos, equipamento, detalhe) | `src/components/CartaoExercicioWger.tsx` |

- **Secrets: nenhum.** A leitura do wger não usa chave. As variáveis abaixo são opcionais e **públicas** (`VITE_*` vai para o código do navegador): não coloque tokens nelas. Sem nenhuma, valem os padrões.

  | Variável | Padrão | Efeito |
  | --- | --- | --- |
  | `VITE_WGER_ATIVO` | `true` | `false`/`0`/`off`/`nao` esconde a busca |
  | `VITE_WGER_URL` | `https://wger.de/api/v2` | API de um wger próprio; só `https` (ou `http://localhost`), sem usuário/senha |
  | `VITE_WGER_IDIOMA` | `7` (português) | id do idioma no wger (`/language/`), 1–999 |
  | `VITE_WGER_CACHE_DIAS` | `7` | validade do cache local, 1–90 |

  Valor inválido é ignorado (usa o padrão) e um aviso aparece no console. Mudar URL ou idioma invalida o cache sozinho. O cliente só segue a paginação dentro da mesma origem da API.
- **Licença**: os exercícios do wger são CC-BY-SA (3.0 e 4.0). Cada resultado mostra o autor e o rodapé liga ao wger e à licença. Só o nome do exercício é copiado para o treino.
- **Qualidade dos dados**: o grupo vem da categoria do wger e pode divergir da intuição (ex.: alguns exercícios de prancha constam como Peito). O catálogo curado de `sugestoes.ts` continua sendo a fonte das sugestões automáticas.
- **Fotos**: só são aceitas miniaturas da mesma origem da API configurada (https, ou http em localhost); de outro host, a imagem é descartada. Se a requisição de imagens falhar, o catálogo vem sem fotos (o resto funciona). As fotos usam a mesma licença CC-BY-SA, coberta pelo crédito do rodapé da folha.
- **"Como fazer"**: o HTML do wger é convertido em texto puro (até 6 passos / 600 caracteres) e nunca é renderizado como HTML.
- Primeira carga ≈ 1 MB; depois é instantânea e funciona offline (várias centenas de KB em cache por causa das descrições; a versão anterior do cache, sem músculos nem fotos, é descartada sozinha).

## Cargas por série

No **treino ao vivo** (`/treino`), o exercício atual traz um bloco **Cargas** com uma linha por série planejada: carga em kg e repetições feitas. Grava ao sair do campo (sem botão de salvar) e aceita vírgula decimal (`12,5`). Mostra a **última vez** que o exercício foi registrado, com **Repetir** para preencher só os campos vazios com aquele valor, e o volume do exercício (carga × repetições). Dá para adicionar ou remover séries. Para registrar depois do treino, use **Cargas** no cartão do histórico (abre `/treino?data=...`). O histórico e a lista do treino ao vivo mostram o que foi feito em cada exercício.

| Peça | Onde |
| --- | --- |
| Regras puras: leitura de números, normalização, resumo, volume, "última vez" | `src/lib/dominio/cargas.ts` |
| Gravação (`registrarSeries`), cargas fora dos modelos | `src/lib/acoes.ts` |
| Bloco de entrada | `src/components/RegistroCargas.tsx` |

- **Dados:** `ItemExercicio.series_feitas?: { carga: number | null; repeticoes: number | null }[]`, opcional (registros e backups antigos continuam válidos). Carga entre 0 e 1000 kg, repetições inteiras de 0 a 999, até 30 séries; valor inválido vira "não informado" em vez de ser gravado.
- **Quem guarda cargas:** só treinos registrados. Modelos, treinos prontos e o ciclo guardam apenas o plano, e **Copiar** um treino leva o plano sem as cargas do dia antigo. Editar um treino preserva as cargas.
- **Backup:** exportar e importar incluem as cargas (validadas no schema; limites acima).
- **A "última vez"** compara o nome do exercício sem acentos nem maiúsculas e ignora o próprio dia. Se você renomear um exercício, o histórico dele recomeça.

## Treinos prontos

Na aba **Modelos** de Planejar, a seção **Treinos prontos** traz divisões clássicas (corpo inteiro para começar, Push, Pull, Pernas completo, Peito e costas, Dia de braço). Cada cartão mostra nível, grupos, quantidade de exercícios e duração estimada, e tem dois atalhos: **Usar no treino** (preenche o editor, com grupos e foco "Personalizado", para ajustar e registrar) e **Guardar nos modelos** (grava uma cópia em "Seus modelos" para personalizar). A partir daí o caminho é o de sempre: trocar exercícios, buscar no catálogo wger e salvar.

| Peça | Onde |
| --- | --- |
| Dados e tipos dos treinos prontos (puro) | `src/lib/dominio/populares.ts` |
| Cartões e atalhos | `src/components/TreinosProntos.tsx` |

- Só usam exercícios do catálogo curado (`BIBLIOTECA`), então todos têm o movimento 3D; `populares.test.ts` verifica isso, além de grupos que formam uma combinação válida e séries/repetições estimáveis.
- Para adicionar um treino pronto: inclua um item em `TREINOS_POPULARES` com exercícios que existam em `sugestoes.ts`; os testes apontam o que estiver fora do catálogo.

## Nuvem, acesso e registro (Faixa Marrom)

Com o login configurado, os dados do aparelho são espelhados no Supabase, **por usuário**, e o app ganha registro de alterações, lista de versões, privacidade e exclusão de conta. Sem login configurado, tudo segue como antes (só no aparelho).

| Peça | Onde |
| --- | --- |
| Tabelas, RLS (só o dono), gatilho de registro, `excluir_minha_conta` | `supabase/migrations/20261220120000_colafit_nuvem.sql` |
| Teste das duas contas no banco (termina em `ROLLBACK`) | `supabase/tests/isolamento_duas_contas.sql` |
| Fila de pendências, reconciliação, mapeamento, repositório e motor de sincronização | `src/lib/nuvem/` |
| Tela do registro de alterações (`/registro`) e das versões (`/versoes`) | `src/routes/registro.tsx`, `src/routes/versoes.tsx`, `src/lib/versoes.ts` |
| Minha conta: nuvem, dados pessoais, excluir conta | `src/routes/conta.tsx`, `src/lib/governanca.ts` |
| Backup datado e lembrete a cada 7 dias | `src/lib/backup.ts`, `src/components/SecaoBackup.tsx` |

- **Local primeiro:** toda gravação vai ao aparelho na hora; a diferença para o estado anterior vira pendências (`salvar`/`apagar`) numa fila guardada no aparelho, que sobe ~1,5 s depois ou quando a internet volta. Sem internet nada se perde.
- **Descer:** ao entrar, ao voltar a internet, ao reabrir a aba (no máximo 1 vez por minuto) e em "Sincronizar agora". Sem pendência, a nuvem é a verdade; com pendência, o aparelho vence aquela linha. Na mesma data de treino, na primeira sincronização, vence o mais recente.
- **Troca de conta no aparelho:** a cópia local da conta anterior é apagada. Ao sair, o app sobe o que falta e limpa o aparelho (se algo não subiu, fica até a pessoa entrar de novo).
- **Quem decide o acesso é o banco** (RLS): mesmo com a tela errada, uma conta não lê nem grava linhas de outra. O registro de alterações é só leitura para o usuário.
- **Aplicar a migração:** o arquivo SQL precisa ser aplicado ao banco (Lovable Cloud ou SQL Editor). Depois, `src/integrations/supabase/types.ts` é regenerado pelo Lovable.
- **Documentação do trabalho final:** `docs/relatorio-final.md` (rascunho dos 8 critérios), `docs/requisitos.md`, `docs/acesso-e-dados.md`, `docs/regras-da-casa.md`, `docs/testes.md`.

## Backlog — "A definir"

Itens fora do escopo atual, sem regras inventadas: resolução fina de conflito entre aparelhos, login social, RPE e 1RM (a carga e as repetições por série já são registradas, ver "Cargas por série"), catálogo relacional de exercícios, treino planejado vs. realizado, cronômetro de descanso e exportação CSV/PDF.

---

Projeto criado com [Lovable](https://lovable.dev). Edite no [Lovable](https://lovable.dev/projects/db4900ca-ec3e-41b0-9bfb-211efac89394) ou localmente: alterações enviadas para `main` sincronizam de volta.
