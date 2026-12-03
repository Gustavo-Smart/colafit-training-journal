# Movimentos 3D por contatos: equipamento fixo, corpo preso a ele

Data: 2026-12-03. Estado: aguardando aprovação.

## Intenção e porquê

Os modelos 3D do app (personagem `atleta.glb` animado com Three.js) têm três defeitos que o usuário percebe:

1. **Movimentos pouco coesos.** Em 68 dos 72 exercícios, `atleta.ts` copia para o esqueleto as rotações de um manequim oculto que calcula a pose por ângulos (`Pose`: ombroFlex, joelho, quadrilFlex...). Mãos e pés não estão presos a nenhum ponto: o corpo "flutua" em relação ao que deveria apoiá-lo.
2. **Mão errada com barra, halter e polia.** O punho é orientado só por "mirar o osso na direção certa", sem controle do giro; `alinharMao` corrige depois, dividindo a torção entre antebraço e mão. Os dedos curvam sempre 70°, sem relação com a espessura da barra ou do cabo. A barra segue o ponto médio das palmas, então `evitarCorpo` empurra a mão e a barra vai junto.
3. **Equipamentos invisíveis ou genéricos.** O catálogo só desenha 14 formas genéricas (barra, banco, poste, step...). Leg press usa só um `banco`; cadeira extensora, flexora e bicicleta usam só bancos; não existe nenhuma máquina. Os pés dessas máquinas ficam em `pes: "livre"`, sem apoio.

Causa comum: **o equipamento segue o corpo**. A mudança é inverter: o equipamento fica no mundo, com trajetória própria, e o corpo é resolvido por IK a partir de pontos de contato (mãos nas pegadas, pés na plataforma ou no chão, costas e quadril no assento). O projeto já usa IK analítica de dois ossos em `scripts/motions/prepare.mjs` para os 4 clipes autorados; aqui ela passa a rodar em tempo real e para todos os exercícios com equipamento.

## Objetivos

- Pegada correta: a mão envolve o eixo da barra, do cabo ou do haltere, com giro do punho determinado pelo tipo de pegada (pronada, supinada, neutra) e dedos curvados conforme a espessura. Sem torções bruscas entre quadros.
- Equipamento fixo no mundo (barra com carga, banco, plataforma do leg press, alavanca da extensora, roldana e cabo da polia, barra fixa, paralelas), movido por uma trajetória definida por exercício, nunca pela mão.
- Pés, mãos, costas e quadril encostam onde o equipamento diz, com erro de contato de no máximo 1 cm (mesmo critério dos clipes autorados).
- Máquinas que hoje não existem passam a existir: leg press, cadeira extensora, cadeira flexora, bicicleta, polias com cabo e manopla.
- Entrega em etapas, cada uma funcionando sozinha, com o app sempre utilizável.

## Não objetivos

- Captura de movimento, Blender, serviço externo ou novo personagem.
- Física ou simulação de peso.
- Mudar ids do catálogo, o `resolver.ts`, textos de dica ou qualquer tela do app.
- Migrar exercícios de peso corporal sem equipamento (flexão, prancha, alongamentos, yoga, mobilidade) nesta fase. Ficam como estão.
- Assets externos de equipamento (GLB baixados): os equipamentos continuam procedurais em Three.js.

## Antiobjetivos (seria falha mesmo que "funcione")

- Mais de um caminho de animação por exercício disputando o mesmo osso.
- Piorar o desempenho em celular ou aumentar de forma notável o bundle.
- Quebrar os 4 clipes autorados (agachamento, agachamento com barra, supino reto, corrida) antes de eles serem migrados.
- Exercício migrado que fique visualmente pior que o atual.

## Restrições

- Só Three.js; testes com vitest; `bun run test`, `bunx tsc --noEmit`, eslint e `bun run build` continuam passando.
- `AGENTS.md`: projeto conectado ao Lovable. Não reescrever histórico publicado; commits no branch conectado precisam deixá-lo funcional.
- O catálogo tem `MOTIONS` com `amostrar(fase) → Pose` e `aderecos`. O contrato de `AtorMotion` (`grupo`, `duracao`, `amostrar(tempo)`, `dispose()`) e o seletor em `VisualizadorMotion.tsx` devem continuar valendo.
- O manequim procedural continua sendo o fallback enquanto o modelo carrega ou falha.

## Abordagens consideradas

1. **Corrigir na arquitetura atual**: solver de pegada e modelos de máquina, poses ajustadas uma a uma. Rápida, mas os 68 exercícios seguem sem apoio real; a coesão melhora só em parte.
2. **Equipamento fixo e corpo por contatos (escolhida pelo usuário)**: cada exercício define trajetória do equipamento e pontos de contato; IK de dois ossos resolve braços e pernas. Resolve pegada, pés e máquinas pela mesma estrutura.
3. **Um clipe autorado por exercício** no pipeline offline: melhor acabamento possível, mas 72 clipes à mão e regeneração a cada ajuste.

Escolha: **2, em etapas**, e a etapa 1 absorve o conteúdo do caminho 1.

## Desenho

### Modelo de dados (novo, opcional por exercício)

`Motion` ganha um campo opcional `montagem`. Exercícios sem ele continuam no caminho atual (`atleta.ts` ou piloto), sem mudança.

- **Equipamento**: lista de peças com tipo, dimensões e posição no mundo (barra com carga, banco com inclinação, plataforma deslizante do leg press, alavanca com rolo da extensora, roldana e cabo da polia, etc.).
- **Trajetória**: função `fase (0..1) → estado do equipamento` (altura da barra, avanço da plataforma, ângulo da alavanca, comprimento do cabo). Esta é a fonte do movimento nos exercícios migrados.
- **Contatos**: lista de `{ parte, ponto no equipamento, tipo }`. Partes: mão esquerda/direita, pé esquerdo/direito, costas, quadril. Tipos: `pegada` (com eixo e tipo de pegada), `apoio` (pé na plataforma ou chão, costas no encosto, quadril no assento).
- **Tronco e quadril** continuam vindo de `Pose` (`raizY`, `raizZ`, `raizPitch`, `tronco`...), porque definem a postura. Os ângulos de braços e pernas da `Pose` deixam de mandar nos membros que têm contato; seguem valendo para o manequim de fallback.

### Solver (novo, em tempo real)

Por quadro: posicionar pelve e coluna como hoje; atualizar o equipamento pela trajetória; para cada contato, IK de dois ossos do ombro (ou quadril) até o ponto de contato, com vetor polo para cotovelo e joelho (cotovelo para fora e para baixo, joelho na direção dos pés); em seguida o solver de pegada define o giro do punho pelo eixo do cabo e do tipo de pegada, distribuindo a torção entre antebraço e mão de forma determinística, e curva os dedos conforme o raio da peça. A rotina `alcancar` e `mirar` de `atleta.ts` já é uma IK de dois ossos e serve de ponto de partida.

### Onde fica o código (sugestão, o construtor decide)

Tipos de montagem em `src/lib/motions/`; modelos de equipamento, solver de contatos e solver de pegada em `src/components/motion/`. `VisualizadorMotion.tsx` escolhe o novo ator quando o exercício tem `montagem`, com a cadeia atual como fallback.

### Verificação

- Testes automáticos sobre os arquivos reais, no estilo de `atleta.test.ts`: erro de contato ≤ 1 cm em várias fases, ossos finitos e normalizados, sem penetração do equipamento no corpo (< 1,5 cm), articulações dentro de limites (sem cotovelo ou joelho hiperestendido), continuidade do giro do punho entre quadros (sem inversões), trajetória fechando o ciclo.
- Revisão visual: `render.mjs` para pranchas offline e capturas no navegador (drawer e treino ao vivo, vistas frontal, diagonal e lateral, celular e desktop). Os renders offline não validam materiais, sombras nem desempenho.

## Etapas

| # | Entrega | Critério de pronto |
|---|---------|--------------------|
| 1 | Solver de pegada (giro do punho, dedos pelo raio) e estrutura de montagem, contatos e trajetória, com 4 exercícios-piloto: **remada curvada** (barra), **puxada na polia alta** (polia), **leg press**, **cadeira extensora** | Pilotos sem mão torta, pés apoiados, equipamento visível e fixo; testes verdes; usuário aprova visualmente |
| 2 | Migrar o restante dos exercícios com equipamento, por família: barra, halteres, polias, máquinas e bancos (flexora, bicicleta), barra fixa, paralelas, step | Todos os exercícios com `aderecos` usando montagem; testes de contato e penetração cobrindo todos |
| 3 | Migrar o equipamento dos 4 clipes autorados (`piloto.ts`: barra e banco de supino seguem a palma hoje) | Barra fixa no mundo também nos clipes; sem regressão visual |
| 4 (opcional) | Apoio no chão por contatos (flexão, prancha, mountain climber) | Decisão do usuário depois da etapa 2 |

## Decisões que são minhas (marcadas para você conferir)

- Exercícios-piloto da etapa 1: remada curvada, puxada na polia alta, leg press e cadeira extensora.
- Equipamentos continuam procedurais em Three.js, sem GLB externo (licença, tamanho, manutenção).
- Pelve e tronco continuam vindo de `Pose`; só braços e pernas passam a ser resolvidos por contato.
- Tolerância de contato de 1 cm, igual à dos clipes autorados.

## Esclarecimentos do desenho (decisões minhas, da checagem do documento)

- **Quem manda quando pelve e contatos não fecham.** A `Pose` manda na pelve e no tronco; a trajetória do equipamento é autorada pelo catálogo e o autor garante o alcance. O solver nunca move a pelve para compensar e nunca estica ou encolhe segmentos: a IK limita o alcance aos comprimentos reais do `atleta.glb`. Se um contato não fecha, o erro aparece no teste de contato (≤ 1 cm) e a montagem do exercício é ajustada. Em exercícios com `ancora: "livre"` (leg press, extensora, puxada) a altura da pelve vem só da `Pose`; com `ancora: "chao"` ela continua sendo assentada pelo ponto mais baixo do corpo, como hoje, e os pés com contato de chão passam a ser verificados contra o piso.
- **Contatos de costas e quadril** (`apoio` no encosto e no assento) não movem o corpo. Posicionam a peça desenhada (assento, encosto) a partir da pelve e das costas e são verificados pelos testes (distância corpo-peça dentro da tolerância).
- **Peças por mão.** O modelo de montagem aceita peças independentes por mão desde a etapa 1, mesmo que os pilotos não usem. Halteres têm trajetória autorada por mão, com a IK só fechando o braço. `bastao` e `elastico` entram na etapa 2 pelo mesmo mecanismo (peça presa às duas mãos, com caminho autorado); só saem dessa etapa se algum se mostrar inviável, e isso será dito.
- **Contato de pé e de perna.** O contato guarda ponto e orientação opcional. Plataforma, pedal e chão usam ponto mais orientação da sola (sola plana). Rolos (extensora, flexora) são contato de ponto no tornozelo ou na canela, na posição da almofada, sem orientação. Pedais da bicicleta giram por trajetória autorada, com a sola acompanhando o pedal.
- **Fallback.** Os ângulos de braços e pernas da `Pose` continuam no catálogo só para o manequim procedural. Enquanto o modelo carrega, o manequim pode mostrar o equipamento antigo e trocar para a cena nova quando ela chega; esse descompasso temporário é aceito. Quando todos os exercícios migrarem, a `Pose` dos membros com contato pode ser simplificada.
- **Etapa 3 (clipes autorados).** A forma de fixar a barra no mundo, extraindo a trajetória do clipe ou refazendo o clipe por IK, será decidida no começo da etapa 3 e não bloqueia as etapas 1 e 2.

## Fica para o construtor

Detalhes da IK (vetores polo, limites de articulação), tabela de curvatura dos dedos por tipo de pegada, sintaxe para declarar montagens no catálogo, divisão dos arquivos e ordem interna das famílias na etapa 2.
