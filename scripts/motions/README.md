# Preparação dos movimentos

O app usa apenas Three.js. Node prepara os recursos; não é necessário Blender, nem serviço externo durante a reprodução.

```powershell
node scripts/motions/download.mjs
node scripts/motions/prepare.mjs
node scripts/motions/render.mjs
```

`download.mjs` obtém somente os dois pacotes oficiais gratuitos Standard, extrai os arquivos necessários e registra os hashes e os termos disponíveis. Os downloads e arquivos de trabalho ficam em `.motion-work.local/`, ignorado pelo Git e preservado pelo build. Não executa conteúdo dos pacotes.

Para usar exports já obtidos, colocar `Superhero_Male_FullBody.gltf`, `Superhero_Male_FullBody.bin`, `UAL1_Standard.glb`, `License_Standard.txt`, `License.txt`, `LICENSE-current.txt` e `provenance.json` na pasta de origem e executar `node scripts/motions/prepare.mjs CAMINHO`.

`prepare.mjs` compacta o personagem, resolve apoios por IK analítica, define fases por exercício e faz retarget da corrida oficial. Gera `public/motions/atleta.glb`, `clips.json`, as licenças e a procedência. A geometria está em metros, voltada para +Z. Os clipes incluem o próprio tempo de repetição; o catálogo e seu resolver continuam compatíveis com o visualizador original.

`render.mjs [PASTA_DE_SAIDA]` usa as mesmas geometrias, clipes e máscaras do app e gera quatro pranchas SVG de comparação de poses, com projeção e iluminação simplificadas. O padrão é `.motion-work.local/review/`. São renders offline; não substituem capturas do navegador nem validam materiais WebGL, sombras, toque ou desempenho de GPU.

## Verificação

```powershell
bun run test
bunx tsc --noEmit
bunx eslint src/components/motion/VisualizadorMotion.tsx src/components/motion/VisualizadorMotion.test.tsx src/components/motion/piloto.ts src/components/motion/piloto.test.ts scripts/motions/*.mjs
bun run build
```

Os testes usam os arquivos reais para conferir trilhas, ciclo, deformação da malha e contatos com erro máximo de 1 cm. Cobrem também a troca assíncrona de renderizador, alternativa original após falha, pausa, velocidade, movimento reduzido, segundo plano, fechamento durante download e reabertura sem acumular canvases.

Para revisão visual no app, abrir agachamento, agachamento com barra, supino reto e corrida tanto no drawer quanto no treino ao vivo; conferir as vistas frontal, diagonal e lateral e as velocidades normal e lenta, em celular e desktop. Os exercícios sem `montagem` usam o mesmo personagem, animado em tempo real por `src/components/motion/atleta.ts` a partir das poses de `src/lib/motions/motions.ts` (caminho legado, inalterado); os que têm `montagem` seguem a seção abaixo. O manequim procedural original só aparece enquanto o modelo carrega ou se ele falhar.

## Montagens e contatos

Uma `montagem` (tipo `Montagem` em `src/lib/motions/montagem.ts`) descreve o equipamento de um exercício em vez de deixar mãos e pés soltos no ar. Tem três partes:

- `pecas`: equipamento fixo no mundo (`barra`, `polia`, `leg-press`, `cadeira-extensora`);
- `trajetoria(fase)`: valor das grandezas móveis das peças ao longo de uma repetição (`barra.y`, `lp.avanco` em metros, `ext.alavanca` em graus);
- `contatos`: o que cada parte do corpo toca (peça, ponto, tipo `pegada` ou `apoio` e, nas mãos, `pronada`, `supinada` ou `neutra`). `pegada` é o tipo das mãos; `apoio` é o dos pés, tornozelos, quadril e costas.

A `Pose` continua mandando em pelve e tronco. Os contatos resolvem braços e pernas por IK em tempo real (`src/components/motion/ik.ts`, `pegada.ts`, `contatos.ts`) e `equipamento.ts` desenha as peças.

### Como declarar

Adicionar uma entrada em `MONTAGENS` (`src/lib/motions/montagens.ts`) com o id do exercício; `motions.ts` a anexa ao catálogo. Use `trajetoriaPorQuadros` para trajetórias cíclicas (fases estritamente crescentes e as mesmas chaves em todos os quadros). `validarMontagem` recusa peças duplicadas, pontos que a peça não oferece e grandezas ausentes em fase 0. Pontos por peça: `barra` (`maoE`, `maoD`), `polia` (`maoE`, `maoD` e, só com `assento: true`, `quadril`), `leg-press` (`peE`, `peD`, `quadril`, `costas`) e `cadeira-extensora` (`tornozeloE`, `tornozeloD`, `quadril`, `costas`).

### O que cada `ParteContato` mede

Lado E = osso `_l` (+x do corpo); lado D = osso `_r`.

- `maoE`/`maoD`: distância da palma ao ponto da peça, com a pegada aplicada (IK e pegada se alternam até a mão envolver a barra);
- `peE`/`peD`: distância da sola ao ponto da plataforma, com a sola alinhada à normal do ponto;
- `tornozeloE`/`tornozeloD`: distância do osso do pé a `ponto + normal · folga`. O ponto é o centro do rolo; na extensora a folga é 0,09 m (raio do rolo mais meia espessura do tornozelo);
- `quadril`/`costas`: só verificação. Mede |afastamento da pelve ao ponto, ao longo da normal, menos a folga|; sem `folga` no contato valem `FOLGA_ASSENTO` e `FOLGA_ENCOSTO` (0,10 m, em `equipamento.ts`);
- `PECA_CHAO` (`"chao"`, ponto `"plano"`): altura em relação ao piso do ponto do corpo que a parte indica: palma (`maoE`/`maoD`), sola (`peE`/`peD`), osso do pé (`tornozeloE`/`tornozeloD`) ou pelve (`quadril`/`costas`).

### Tolerâncias e calibração

Os testes aceitam 1 cm de erro em mãos, solas e tornozelos, 3 cm em quadril, costas e chão, e 1,5 cm de penetração máxima (`ator.penetracao()`). O limite de penetração só é verificado para barra, halteres e polias (pontos de pegada dos adereços contra o contorno do corpo); máquinas (leg press, extensora) não têm verificação automática de penetração, pendência da etapa 2. As tolerâncias nunca se afrouxam: se um teste falha, ajuste a geometria ou a trajetória.

Para calibrar um exercício, capture as posições de mundo de palmas, solas e tornozelos do caminho legado (atleta real, uma amostra por fase), regularize-as em primitivas simples (barra em linha reta, plataforma em trilho, alavanca girando em torno do joelho) e escreva os quadros da trajetória a partir delas. A primeira versão deve reproduzir o movimento antigo; os refinamentos vêm depois, com os testes verdes.

Exercícios sem `montagem` seguem o caminho legado, sem equipamento fixo e sem IK de contatos. Os pilotos (remada curvada, puxada na frente, leg press e cadeira extensora) são conferidos em várias fases (erro de cada contato, continuidade e penetração) com:

```powershell
bunx vitest run src/components/motion/pilotos-contatos.test.ts
```
