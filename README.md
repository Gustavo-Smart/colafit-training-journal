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
| Persistência / ações | `src/lib/acoes.ts` | Contratos `{ ok, erro }` e `ResultadoCiclo` da spec. Único lugar que lê/grava dados. |
| Estado do formulário | `src/lib/formulario.ts` | Transições puras (editar, copiar, aplicar modelo). |
| UI | `src/components/` | Componentes de apresentação em pt-BR, testados com Testing Library. |
| Rotas | `src/routes/` | TanStack Start, file-based. `/` Início, `/planejar`, `/historico`. |

Módulos do domínio: `constantes` (9 grupos, 7 focos, cores, pesos), `combinacoes` (13 pares + 3 trios + "sozinho"), `sugestoes` (biblioteca 6×9 e alocação por peso/orçamento), `duracao` (parser de repetições e estimativa), `datas` (strings `YYYY-MM-DD`, sem fuso) e `ciclo` (geração em lote sem sobrescrita).

### Desvio consciente em relação à spec

A spec descreve Next.js 16 + Supabase local + Server Actions. Este repositório é gerado pelo Lovable sobre **TanStack Start**, então:

- as "Server Actions" de `src/app/acoes/` viraram funções assíncronas em `src/lib/acoes.ts`, com os mesmos nomes de contrato e o mesmo retorno;
- o PostgreSQL local foi substituído por `localStorage` (chave `colafit:v1`), com as mesmas três entidades (`registros_treino`, `modelos_treino`, `ciclo_semanal_dias`) e nomes de campo da spec;
- a pureza do domínio mantém a troca de armazenamento localizada em `acoes.ts`: migrar para Supabase significa reimplementar essa camada, sem tocar domínio nem componentes.

Quando o rascunho HTML e a spec divergem, **a spec vence** (pares de combinação, paleta de cores, descanso de 90 s entre exercícios, defaults `3`/`10` ao salvar).

### O que veio do rascunho HTML

- Catálogo curado de exercícios por foco × grupo (`sugestoes.ts`), com séries e repetições recomendadas.
- Parser de repetições estendido para faixas com unidade (`30-45s`, `15-20min`).
- Apelidos de combinação (Push, Dia de braço, Antagonista, Puxada Completa) nos seletores.
- Faixa lateral na cor do grupo, pílula de foco, botões tracejados e mensagens que somem sozinhas.
- Fluxos: editar com troca de data, copiar para hoje, salvar como modelo, usar modelo no foco "Personalizado", relatório do ciclo.

## Backlog — "A definir"

Itens fora do escopo atual, sem regras inventadas: autenticação multiusuário (`user_id` + RLS), deploy em nuvem, carga/peso por série (kg, RPE, 1RM), catálogo relacional de exercícios, treino planejado vs. realizado, cronômetro de descanso, exportação (CSV/JSON/PDF) e PWA offline.

---

Projeto criado com [Lovable](https://lovable.dev). Edite no [Lovable](https://lovable.dev/projects/db4900ca-ec3e-41b0-9bfb-211efac89394) ou localmente: alterações enviadas para `main` sincronizam de volta.
