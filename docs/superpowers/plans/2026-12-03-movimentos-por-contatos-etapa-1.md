# Movimentos por contatos, etapa 1: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fazer 4 exercícios-piloto (remada curvada, puxada na polia alta, leg press, cadeira extensora) usarem equipamento fixo no mundo e membros resolvidos por IK a partir de pontos de contato, com pegada de mão correta.

**Architecture:** `Motion` ganha o campo opcional `montagem` (peças, trajetória do equipamento, contatos). `carregarAtleta` (em `atleta.ts`) continua sendo o único caminho de animação: quando o exercício tem `montagem`, ele constrói o equipamento procedural, posiciona pelve e tronco pela `Pose` como hoje, e resolve braços e pernas com IK de dois ossos até os contatos; o solver de pegada define o giro do punho e a curvatura dos dedos. Exercícios sem `montagem` não mudam.

**Tech Stack:** TypeScript, Three.js 0.186, vitest 4, bun.

**Spec:** `docs/superpowers/specs/2026-12-03-movimentos-por-contatos-design.md` (etapa 1 e seção "Esclarecimentos do desenho").

## Global Constraints

- Só Three.js; equipamentos procedurais, sem GLB externo.
- Erro de contato de mão, pé e tornozelo ≤ 1 cm; penetração de barra e halteres no corpo < 1,5 cm (teste existente `atleta.test.ts`).
- A `Pose` manda na pelve e no tronco. O solver nunca move a pelve nem estica segmentos; a IK limita o alcance aos comprimentos do `atleta.glb`.
- Costas e quadril (`apoio`) não movem o corpo; só posicionam assento e encosto e são verificados.
- Sem alteração de ids do catálogo, `resolver.ts`, dicas ou telas. O contrato `AtorMotion` e o seletor de `VisualizadorMotion.tsx` ficam como estão.
- Exercícios sem `montagem` continuam idênticos; os 4 clipes autorados (`piloto.ts`) não são tocados.
- `bun run test`, `bunx tsc --noEmit`, eslint nos arquivos tocados e `bun run build` passam ao final.
- `AGENTS.md`: projeto ligado ao Lovable; nunca reescrever histórico publicado; o branch precisa ficar funcional a cada commit.
- O working tree já tem muitos arquivos modificados que não são desta tarefa. Trabalhe num branch novo (`git switch -c feature/movimentos-contatos`) e use sempre `git add` com caminhos explícitos; nunca `git add -A`, `stash` nem `reset`.
- Mensagens de commit em português, terminando com a linha `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Contato fora de alcance** (alvo mais longe que braço ou perna): a IK deve devolver o erro real, sem NaN e sem esticar o segmento. Teste na Task 2.
2. **Giro do punho invertendo** quando o antebraço passa perto da vertical (puxada, braços acima da cabeça): sem saltos de orientação entre quadros. Testes nas Tasks 3 e 6.
3. **Reabrir o exercício** repetidamente: `dispose` libera toda geometria e material do equipamento. Teste na Task 4.
4. **Virada do ciclo** (fase 1 → 0): trajetória e mãos sem salto. Testes nas Tasks 1 e 6.
5. **Montagem com contato para peça ou ponto inexistente**: erro claro ao carregar, não corpo torto em silêncio. Teste na Task 1.

---

### Task 1: Tipos e trajetória da montagem

**Files:**
- Create: `src/lib/motions/montagem.ts`
- Create: `src/lib/motions/montagem.test.ts`
- Modify: `src/lib/motions/tipos.ts` (interface `Motion`, adicionar `montagem?: Montagem`, com `import type { Montagem } from "./montagem"`)

**Interfaces:**
- Produces (em `montagem.ts`, tudo exportado):
  - `type ParteContato = "maoE" | "maoD" | "peE" | "peD" | "tornozeloE" | "tornozeloD" | "costas" | "quadril"` (E = lado +x, D = lado −x, como em `Pose`).
  - `type TipoPegada = "pronada" | "supinada" | "neutra"`.
  - `type Estado = Readonly<Record<string, number>>`; chaves no formato `"<idDaPeça>.<grandeza>"`.
  - `type Peca = { id: string; tipo: "barra"; abertura: number } | { id: string; tipo: "polia"; alta: boolean; abertura: number; assento: boolean } | { id: string; tipo: "leg-press" } | { id: string; tipo: "cadeira-extensora" }`. `abertura` é a distância (m) entre as mãos.
  - `interface Contato { parte: ParteContato; peca: string; ponto: string; tipo: "pegada" | "apoio"; pegada?: TipoPegada; folga?: number }`. `folga` (m) é o afastamento esperado entre o osso da pelve e o ponto do assento, usado só em `quadril` e `costas`.
  - `interface Montagem { pecas: readonly Peca[]; trajetoria(fase: number): Estado; contatos: readonly Contato[] }`.
  - `const PECA_CHAO = "chao"`: id reservado; contato com ele só aceita `ponto: "plano"` e é apenas verificado (pés no piso).
  - `const GRANDEZAS: Record<Peca["tipo"], readonly string[]>`: `barra` → `["y","z"]`; `polia` → `["y","z"]`; `leg-press` → `["avanco"]`; `cadeira-extensora` → `["alavanca"]` (graus).
  - `const PONTOS: Record<Peca["tipo"], readonly string[]>`: `barra` → `["maoE","maoD"]`; `polia` → `["maoE","maoD","quadril"]`; `leg-press` → `["peE","peD","quadril","costas"]`; `cadeira-extensora` → `["tornozeloE","tornozeloD","quadril","costas"]`.
  - `trajetoriaPorQuadros(quadros: readonly { fase: number; estado: Estado }[]): (fase: number) => Estado`.
  - `validarMontagem(m: Montagem): void`.

- [ ] **Step 1: Write the failing tests** em `montagem.test.ts`:
  - `trajetoriaPorQuadros` com quadros `{0, {"b.y": 0}}` e `{0.5, {"b.y": 1}}`: `f(0)["b.y"]` = 0, `f(0.5)["b.y"]` = 1 (±1e-9), `f(1)["b.y"]` = 0 e `f(0.999)["b.y"]` < 0.01 (cíclico, sem salto), `f(0.25)["b.y"]` entre 0 e 1, e crescente de 0 a 0.5 em passos de 0.05; `f(-0.25)` = `f(0.75)`.
  - `trajetoriaPorQuadros` lança se as fases não são estritamente crescentes ou se os quadros têm chaves diferentes.
  - `validarMontagem` aceita uma montagem de barra com contatos `maoE`/`maoD` em `ponto: "maoE"`/`"maoD"`; lança `/peça/i` para `peca` inexistente e `/ponto/i` para ponto fora de `PONTOS[tipo]`; lança se `PECA_CHAO` for usada com ponto diferente de `"plano"`; lança se a trajetória em fase 0 não tiver todas as `GRANDEZAS` de cada peça.

- [ ] **Step 2: Run** `bunx vitest run src/lib/motions/montagem.test.ts` — Expected: FAIL (módulo não existe).

- [ ] **Step 3: Implement** os tipos e as duas funções em `montagem.ts`. `trajetoriaPorQuadros`: fase normalizada para [0,1), interpolação suave entre quadros vizinhos com `x*x*(3-2*x)` (mesmo estilo de `pose.ts`) e o último quadro voltando ao primeiro em fase 1. Adicionar `montagem?: Montagem` em `Motion`.

- [ ] **Step 4: Run** o mesmo comando — Expected: PASS. Rodar também `bunx tsc --noEmit` — Expected: sem erros.

- [ ] **Step 5: Commit**
```bash
git switch -c feature/movimentos-contatos
git add src/lib/motions/montagem.ts src/lib/motions/montagem.test.ts src/lib/motions/tipos.ts
git commit -m "Adiciona tipos de montagem e trajetória por quadros"
```

---

### Task 2: IK de dois ossos

**Files:**
- Create: `src/components/motion/ik.ts`
- Create: `src/components/motion/ik.test.ts`

**Interfaces:**
- Produces: `resolverMembro(e: { raiz: THREE.Bone; meio: THREE.Bone; ponta: THREE.Bone; alvo: THREE.Vector3; polo: THREE.Vector3 }): number`. Gira `raiz` e `meio` (rotações de mundo convertidas para locais) para que a posição de `ponta` chegue a `alvo` (mundo). `polo` é um ponto de mundo que fica do lado de dobra da articulação do meio (cotovelo ou joelho). Não altera a orientação de `ponta`. Devolve a distância residual (m) entre `ponta` e `alvo` depois de resolver (0 quando alcançável). Comprimentos dos segmentos vêm das posições de mundo atuais dos três ossos.

- [ ] **Step 1: Write the failing tests** com uma cadeia sintética de 3 `THREE.Bone` (segmentos 0.25 e 0.24 ao longo de +y, `raiz` filha de um grupo rotacionado 30° em z para provar que usa quaternions de mundo):
  - alvo alcançável (0.3, 0.2, 0.15 a partir da raiz): resíduo < 1e-4 e distância de `ponta` ao alvo < 1e-4;
  - `polo` em +z e depois em −z: a posição do `meio` fica do lado do polo (`dot(meio − raiz, polo − raiz) > 0` nos dois casos);
  - alvo inalcançável (a 1.0 m): resíduo ≈ `1.0 − (0.25 + 0.24)` (±1e-3), cadeia totalmente estendida apontando para o alvo, sem nenhum componente NaN em posição ou quaternion;
  - alvo exatamente na posição da raiz: sem NaN e resíduo ≤ |0.25 − 0.24| + 1e-3.

- [ ] **Step 2: Run** `bunx vitest run src/components/motion/ik.test.ts` — Expected: FAIL.

- [ ] **Step 3: Implement** `resolverMembro` com lei dos cossenos, distância limitada a [|a−b|+ε, a+b−ε], vetor perpendicular ao eixo raiz→alvo na direção do polo (se degenerado, usar eixo de mundo +z), e conversão de rotação de mundo para local pelo quaternion de mundo do pai. A lógica de `alcancar`/`mirar` em `atleta.ts` serve de referência; não refatorar `atleta.ts` aqui.

- [ ] **Step 4: Run** o mesmo comando — Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add src/components/motion/ik.ts src/components/motion/ik.test.ts
git commit -m "Adiciona IK de dois ossos com vetor polo"
```

---

### Task 3: Solver de pegada

**Files:**
- Create: `src/components/motion/pegada.ts`
- Create: `src/components/motion/pegada.test.ts`

**Interfaces:**
- Consumes: `TipoPegada` (Task 1).
- Produces:
  - `curvaturaDedos(raio: number): number`: graus aplicados a cada falange (01, 02, 03) de cada dedo, para um cabo de raio `raio` (m).
  - `aplicarPegada(e: { personagem: THREE.Object3D; lado: "l" | "r"; eixo: THREE.Vector3; tipo: TipoPegada; raio: number; referencia: THREE.Vector3 }): void`. `eixo` é o eixo do cabo no mundo (unitário); `referencia` é o "para cima" do corpo no mundo. Define a rotação de mundo de `lowerarm_<lado>` e `hand_<lado>` de modo que a linha dos nós dos dedos (`index_01` → `pinky_01`) fique paralela a `eixo`, e a palma fique voltada para baixo em `pronada` (palma · `referencia` < 0), para cima em `supinada` (> 0) e de lado em `neutra` (|palma · `referencia`| < 0.3). A torção se divide meio a meio entre antebraço e mão (como `alinharMao` faz hoje) e é escolhida sem depender do quadro anterior. Depois curva os dedos com `curvaturaDedos(raio)` e posiciona o polegar oposto aos demais.

- [ ] **Step 1: Write the failing tests** carregando `public/motions/atleta.glb` como em `atleta.test.ts` (`readFile` + `GLTFLoader.parseAsync`):
  - `curvaturaDedos(0.014)` entre 60 e 80; `curvaturaDedos` estritamente decrescente em `[0.010, 0.014, 0.020, 0.030]`; sempre dentro de [35, 85] (testar 0.001 e 0.2).
  - Para `eixo = (1,0,0)`, `referencia = (0,1,0)` e o antebraço apontando para a frente: após `aplicarPegada`, o ângulo entre (`index_01` → `pinky_01`) e `eixo` < 5° em `pronada`, `supinada` e `neutra` (esta com `eixo` frente-trás), nos dois lados.
  - Sinais da palma em `pronada` e `supinada` conforme acima, e `neutra` com |dot| < 0.3.
  - Continuidade: varrer o antebraço de apontar para baixo até apontar para cima passando por todas as inclinações, em passos de 2°, com `eixo = (1,0,0)`; entre dois passos consecutivos a orientação de mundo de `hand_l` muda menos de 6° (nenhuma inversão perto da vertical).

- [ ] **Step 2: Run** `bunx vitest run src/components/motion/pegada.test.ts` — Expected: FAIL.

- [ ] **Step 3: Implement** em `pegada.ts`. Girar o osso da mão com a rotação mínima que leva o eixo local dos nós ao `eixo` dado e depois a torção em torno do antebraço que satisfaz o sinal da palma, escolhendo sempre a solução mais próxima da pose de repouso do osso (isso mantém a continuidade). Curvatura sugerida: `clamp(70 − (raio − 0.014) * 1500, 35, 85)`; o implementador pode calibrar desde que os testes passem.

- [ ] **Step 4: Run** o mesmo comando — Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add src/components/motion/pegada.ts src/components/motion/pegada.test.ts
git commit -m "Adiciona solver de pegada: giro do punho e curvatura dos dedos"
```

---

### Task 4: Equipamento procedural fixo no mundo

**Files:**
- Create: `src/components/motion/equipamento.ts`
- Create: `src/components/motion/equipamento.test.ts`

**Interfaces:**
- Consumes: `Montagem`, `Peca`, `Estado`, `GRANDEZAS`, `PONTOS` (Task 1).
- Produces:
  - `interface PontoEquipamento { posicao: THREE.Vector3; eixo: THREE.Vector3; normal: THREE.Vector3; raio: number }` (mundo; `eixo` é o eixo do cabo para pegadas e a direção de deslizamento para plataformas; `normal` é a normal da superfície de apoio; `raio` em m, 0 quando não for pegada).
  - `interface EquipamentoCena { grupo: THREE.Group; aplicar(estado: Estado, ref: { pelve: THREE.Vector3; raizQ: THREE.Quaternion }): void; ponto(peca: string, nome: string): PontoEquipamento; dispose(): void }`.
  - `criarEquipamento(montagem: Montagem): EquipamentoCena`.
- Peças e pontos (medidas em m; o implementador pode ajustar a geometria desde que os contatos fechem):
  - `barra`: haste de 1.25 de comprimento e raio 0.014, discos de raio 0.17 em ±0.525; pontos `maoE`/`maoD` em x = ±`abertura`/2 sobre a haste, `eixo` = (1,0,0), `raio` 0.014. Estado: `<id>.y`, `<id>.z` = posição do centro da barra.
  - `polia`: coluna e roldana como em `manequim.ts` (`polia-alta`: roldana em (0, 2.15, 0.15)), barra de puxada de 1.0 de largura com raio 0.014, cabo ligando roldana ao centro da barra, assento se `assento`; pontos `maoE`/`maoD` na barra e `quadril` na superfície do assento. Estado: `<id>.y`, `<id>.z` = posição do centro da barra de puxada.
  - `leg-press`: assento e encosto inclinados 55° (como `raizPitch: −55` do exercício), trilhos, carro com plataforma de 0.55 × 0.40 perpendicular à direção de deslizamento e carga; pontos `peE`/`peD` na plataforma (x = ±0.11), `quadril`, `costas`. Estado: `<id>.avanco` = deslocamento da plataforma ao longo do trilho.
  - `cadeira-extensora`: assento 0.40 × 0.40, encosto, alavanca com rolo de raio 0.04 e comprimento 0.45 articulada na frente do assento, coluna de pesos; pontos `tornozeloE`/`tornozeloD` no rolo (x = ±0.11), `quadril`, `costas`. Estado: `<id>.alavanca` em graus.
  - Assentos e encostos são posicionados a partir de `ref.pelve` e `ref.raizQ` mais deslocamentos fixos; trajetórias movem só o que se move na máquina real.

- [ ] **Step 1: Write the failing tests** (montagens de teste definidas no próprio arquivo):
  - barra: com `{"barra.y": 1.0, "barra.z": 0.2}` e `abertura: 0.8`, `ponto("barra","maoE").posicao` ≈ (0.4, 1.0, 0.2) e `maoD` ≈ (−0.4, 1.0, 0.2) (±1e-6), `raio` = 0.014, `eixo` ≈ (1,0,0); mudar o estado move os pontos sem depender de nenhum corpo.
  - leg-press: `peE`/`peD` simétricos em x, e `ponto(..., "peE").posicao` muda ao longo de `eixo` ao variar `avanco` (distância percorrida = variação de `avanco`, ±1e-6); `normal` unitária.
  - cadeira-extensora: variar `alavanca` de 0 a 90 move `tornozeloE` ao longo de um arco centrado no pivô (distância ao pivô constante ±1e-6).
  - `ponto` lança `/ponto/i` para nome fora de `PONTOS[tipo]`.
  - `dispose`: espionar `THREE.BufferGeometry.prototype.dispose` e `THREE.Material.prototype.dispose`; após `dispose()`, as contagens ≥ número de malhas e materiais distintos de `grupo`; chamar `dispose()` duas vezes não lança.

- [ ] **Step 2: Run** `bunx vitest run src/components/motion/equipamento.test.ts` — Expected: FAIL.

- [ ] **Step 3: Implement** `criarEquipamento` reaproveitando materiais e proporções de `manequim.ts` (`matPlaca`, `matProp`) e de `criarEquipamento` em `piloto.ts`, com `castShadow = true` nas malhas. Os pontos devem ser calculados a cada `aplicar` em coordenadas de mundo (o grupo fica na origem).

- [ ] **Step 4: Run** o mesmo comando — Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add src/components/motion/equipamento.ts src/components/motion/equipamento.test.ts
git commit -m "Adiciona equipamento procedural fixo: barra, polia, leg press e extensora"
```

---

### Task 5: Resolver contatos e integrar ao atleta

**Files:**
- Create: `src/components/motion/contatos.ts`
- Modify: `src/components/motion/atleta.ts` (função `carregarAtleta`, bloco de `amostrar`, interface `AtorAtleta`)
- Test: `src/components/motion/contatos.test.ts`

**Interfaces:**
- Consumes: `resolverMembro` (Task 2), `aplicarPegada` e `curvaturaDedos` (Task 3), `criarEquipamento` e `PontoEquipamento` (Task 4), `Montagem`, `Contato` (Task 1).
- Produces:
  - em `contatos.ts`: `interface ContextoContatos { osso(nome: string): THREE.Bone; personagem: THREE.Object3D; palma(lado: "e" | "d"): THREE.Object3D; sola(lado: "e" | "d"): THREE.Object3D; referencia(): { frente: THREE.Vector3; cima: THREE.Vector3; lateral: THREE.Vector3 } }`, `interface ErroContato { contato: Contato; erro: number }` e `resolverContatos(ctx: ContextoContatos, montagem: Montagem, equipamento: EquipamentoCena): ErroContato[]`.
  - em `atleta.ts`: `AtorAtleta` ganha `erroContatos(): readonly ErroContato[]` (lista vazia sem `montagem`).
- Regras de `resolverContatos`: contatos `maoE`/`maoD` com peça de equipamento: IK de braço (polo: cotovelo para baixo e para fora, no referencial do tronco) até o ponto, depois `aplicarPegada` com `eixo` do ponto, `tipo` do contato (`pegada`, padrão `"pronada"`) e `raio` do ponto; `peE`/`peD`: IK de perna até `ponto.posicao` usando a sola, polo do joelho para a frente do corpo, e a sola alinhada à `normal` do ponto; `tornozeloE`/`tornozeloD`: IK de perna até o ponto usando o osso `foot_<lado>`; `costas`/`quadril`/`PECA_CHAO`: só medem o erro (`quadril` e `costas`: |distância do osso `pelvis` ao ponto − `folga`|; `PECA_CHAO`: |altura da sola − 0|). O erro dos demais é a distância entre o ponto do corpo (palma, sola ou osso do tornozelo) e o ponto do equipamento depois de resolver.

- [ ] **Step 1: Write the failing tests** em `contatos.test.ts`, carregando `atleta.glb` como em `atleta.test.ts` (mesmo `simularFetch`) e usando uma `Motion` de teste montada a partir de `MOTIONS.find(id === "remada-curvada")` com `montagem` definida no teste (barra de `abertura` 0.55; trajetória constante `{"barra.y": 0.62, "barra.z": 0.30}`; contatos `maoE`/`maoD` pronados e `peE`/`peD` contra `PECA_CHAO`):
  - `carregarAtleta(motion, "#f59e0b")` expõe `erroContatos()`; após `amostrar(0)`, o erro das duas mãos é < 0.01;
  - a barra do equipamento não se mexe quando a `Pose` muda de fase (mesma posição em `amostrar(0)` e `amostrar(0.5 * duracao)`): a posição vem da trajetória, não das mãos;
  - com a trajetória levada para um alvo inalcançável (`"barra.y": 3`), `erroContatos()` reporta erro > 0.5 nas mãos, nenhum osso fica com posição ou quaternion NaN, e as mãos não saem do alcance do braço (distância ombro-punho ≤ comprimento do braço + antebraço + 1e-3);
  - um exercício sem `montagem` (`elevacao-lateral`): `erroContatos()` é `[]` e nenhum filho extra de equipamento é criado em `ator.grupo` além de manequim e personagem;
  - montagem com contato para peça inexistente: `carregarAtleta` rejeita com `/peça/i`.
  - Rodar `bunx vitest run src/components/motion/atleta.test.ts` — Expected: continua passando inalterado (regressão dos 72 exercícios).

- [ ] **Step 2: Run** `bunx vitest run src/components/motion/contatos.test.ts` — Expected: FAIL.

- [ ] **Step 3: Implement** `contatos.ts` e a integração em `atleta.ts`:
  - ao carregar, se `motion.montagem`: `validarMontagem`, `criarEquipamento`, adicionar `equipamento.grupo` ao `grupo`, chamar `manequim.preparar` com `{ ...motion, aderecos: [] }` (o manequim não desenha adereços nesses exercícios), criar um `Object3D` `sola_<lado>` filho de `foot_<lado>` na posição de repouso do pé + (0, −0.06, −0.01), e ignorar `comPegada`/`comBarra`/`comHalteres` e as chamadas a `evitarCorpo` e `alinharMao`;
  - em `amostrar`, com `montagem`: manter pelve, coluna, cabeça e a FK atual das pernas e braços como ponto de partida; chamar `equipamento.aplicar(trajetoria(fase), { pelve, raizQ })`; fazer o assentamento no chão (`ancora: "chao"`) **antes** de resolver contatos; depois `resolverContatos`, curvar os dedos dos lados sem contato com 15°, e guardar o resultado para `erroContatos()`;
  - `dispose` também chama `equipamento.dispose()`; `penetracao()` continua medindo como hoje, com base em `motion.aderecos`.

- [ ] **Step 4: Run** `bunx vitest run src/components/motion` — Expected: PASS em `contatos.test.ts`, `atleta.test.ts`, `ik.test.ts`, `pegada.test.ts`, `equipamento.test.ts` e demais.

- [ ] **Step 5: Commit**
```bash
git add src/components/motion/contatos.ts src/components/motion/contatos.test.ts src/components/motion/atleta.ts
git commit -m "Resolve contatos por IK e integra equipamento fixo ao atleta"
```

---

### Task 6: Montagens dos 4 pilotos no catálogo

**Files:**
- Create: `src/lib/motions/montagens.ts`
- Modify: `src/lib/motions/motions.ts` (onde `MOTIONS` é montado, por volta da linha 1463: anexar `montagem` aos ids `remada-curvada`, `puxada-frente`, `leg-press`, `cadeira-extensora`)
- Test: `src/components/motion/pilotos-contatos.test.ts`

**Interfaces:**
- Consumes: tipos e `trajetoriaPorQuadros` (Task 1), `carregarAtleta` e `erroContatos` (Task 5).
- Produces: `MONTAGENS: Readonly<Record<string, Montagem>>` em `montagens.ts`, com as chaves `"remada-curvada"`, `"puxada-frente"`, `"leg-press"` e `"cadeira-extensora"`. Cada exercício mantém sua `Pose` atual (`amostrar`) para o tronco e para o manequim de fallback.
- Geometria dos pilotos:
  - `remada-curvada`: peça `barra` (`abertura` ≈ 0.55), contatos `maoE`/`maoD` pronados, `peE`/`peD` contra `PECA_CHAO`. Barra sobe em linha reta (z e y quase lineares com a fase) do pendurado à altura do umbigo.
  - `puxada-frente`: peça `polia` (`alta: true`, `assento: true`), contatos `maoE`/`maoD` pronados e `quadril`. A barra desce em linha vertical (z constante), da altura acima da cabeça até a clavícula.
  - `leg-press`: peça `leg-press`; contatos `peE`/`peD`, `quadril` e `costas`. A plataforma avança linearmente com a fase (de ~0.30 m a ~0.62 m do pé ao quadril, conforme o `joelho` 120° → 8° da `Pose` atual).
  - `cadeira-extensora`: peça `cadeira-extensora`; contatos `tornozeloE`/`tornozeloD`, `quadril` e `costas`. A alavanca vai de ~85° a ~5° (joelho de 90° → 4°).

- [ ] **Step 1: Write the failing test** `pilotos-contatos.test.ts`, com `it.each` sobre os 4 ids, `FASES = 12` amostras uniformes e `carregarAtleta` sobre o `atleta.glb` real:
  - erro de todo contato de mão, pé e tornozelo < 0.01 em todas as fases; contatos `costas`, `quadril` e `PECA_CHAO` com erro < 0.03;
  - `penetracao()` < 0.015 em todas as fases (barra de remada e puxada);
  - todas as posições e quaternions de osso finitos, `|quat| − 1| < 1e-3`;
  - continuidade das mãos: amostrando em 48 fases uniformes, a orientação de mundo de `hand_l` e `hand_r` muda menos de 15° entre amostras consecutivas, inclusive entre a última e a primeira (virada do ciclo);
  - virada do ciclo: distância entre a posição da mão em `amostrar(duracao − ε)` e `amostrar(0)` < 0.02 (ε = duracao/480);
  - limites de articulação: o ângulo interno de cotovelo e joelho (entre os dois segmentos) fica ≤ 178° e o joelho nunca fica atrás da linha quadril-tornozelo no referencial do corpo (dot com a frente ≥ 0);
  - nas pernas e braços de contato, as fases extremas do exercício batem com o movimento descrito: `leg-press` com o joelho dobrado em fase 0 (ângulo interno < 70°) e quase estendido na fase de pico (> 150°); `cadeira-extensora` análogo; `remada-curvada` com a mão mais alta (y) na fase de pico do que em fase 0; `puxada-frente` com a mão mais baixa na fase de pico.

- [ ] **Step 2: Run** `bunx vitest run src/components/motion/pilotos-contatos.test.ts` — Expected: FAIL (sem `montagem` nos pilotos, `erroContatos()` vazio).

- [ ] **Step 3: Implement** `montagens.ts` e a ligação em `motions.ts`. Calibração: escrever um teste temporário local (não commitado, por exemplo `calibrar.local.test.ts`) que carrega cada piloto **sem** `montagem` e imprime, em 12 fases, a posição de mundo do ponto médio das palmas, das solas e do tornozelo; usar esses números como primeiros quadros de `trajetoriaPorQuadros` e depois regularizar para a trajetória simples descrita acima (linha reta, arco, avanço linear). Iterar até o Step 4 passar; ajustar a trajetória, nunca afrouxar a tolerância. Apagar o teste temporário.

- [ ] **Step 4: Run** `bunx vitest run src/components/motion src/lib/motions` — Expected: PASS em todos (inclusive `atleta.test.ts` e `motions.test.ts`).

- [ ] **Step 5: Commit**
```bash
git add src/lib/motions/montagens.ts src/lib/motions/motions.ts src/components/motion/pilotos-contatos.test.ts
git commit -m "Define montagens dos 4 exercícios-piloto: remada, puxada, leg press e extensora"
```

---

### Task 7: Verificação final e revisão visual

**Files:**
- Modify: `scripts/motions/README.md` (nova seção sobre montagens e contatos)
- Test: sem arquivo novo; roda toda a suíte.

**Interfaces:**
- Consumes: tudo das tasks anteriores.

- [ ] **Step 1: Run** `bun run test` — Expected: todos passam.
- [ ] **Step 2: Run** `bunx tsc --noEmit` — Expected: sem erros.
- [ ] **Step 3: Run** `bunx eslint src/components/motion src/lib/motions` — Expected: sem erros nem avisos novos.
- [ ] **Step 4: Run** `bun run build` — Expected: build conclui; comparar o tamanho gzip do bundle com o de `main` (rodar o build de `main` num worktree separado, `git worktree add`) e, se o aumento passar de 20 kB, relatar ao usuário antes de seguir.
- [ ] **Step 5: Revisão visual no navegador.** Iniciar o servidor de desenvolvimento (`bun run dev`) e abrir, no drawer e no treino ao vivo, os 4 pilotos nas vistas frontal, diagonal e lateral, em velocidade normal e lenta, em largura de celular e de desktop. Conferir: mão envolvendo a barra sem torção estranha, equipamento fixo enquanto o corpo se move, pés apoiados na plataforma e no chão, sem peças atravessando o corpo, e o manequim de fallback aparecendo e trocando sem piscar. Anotar o resultado e pedir ao usuário a aprovação visual antes da etapa 2.
- [ ] **Step 6: Atualizar** `scripts/motions/README.md` com: o que é `montagem`, como declarar peças, trajetória e contatos, o que cada `ParteContato` mede e as tolerâncias (1 cm de contato, 1,5 cm de penetração).
- [ ] **Step 7: Commit**
```bash
git add scripts/motions/README.md
git commit -m "Documenta montagens e contatos dos movimentos 3D"
```

---

## Self-review (feito)

- **Cobertura do design, etapa 1:** modelo de dados (Task 1), IK em tempo real (Task 2), solver de pegada (Task 3), equipamento fixo e máquinas (Task 4), contatos + `Pose` mandando em pelve e tronco + verificação de costas, quadril e chão (Task 5), 4 pilotos (Task 6), critérios de pronto e aprovação visual (Task 7). Etapas 2 a 4 ficam fora, como no design. O fallback do manequim com descompasso aceito está coberto na Task 5 (`aderecos: []`) e na revisão visual.
- **Consistência de tipos:** `Estado`, `Peca`, `Contato`, `PONTOS`/`GRANDEZAS` (Task 1) são usados com os mesmos nomes nas Tasks 4 a 6; `ErroContato` e `erroContatos` (Task 5) são os usados na Task 6; `ContextoContatos` só existe na Task 5.
- **Pontos de atenção para o executor:** o working tree está sujo (64 arquivos de outro trabalho): use caminhos explícitos no `git add`. A geometria dos equipamentos e as trajetórias são calibráveis; as tolerâncias dos testes não são.
