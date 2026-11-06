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

Para revisão visual no app, abrir agachamento, agachamento com barra, supino reto e corrida tanto no drawer quanto no treino ao vivo; conferir as vistas frontal, diagonal e lateral e as velocidades normal e lenta, em celular e desktop. Os demais exercícios usam o mesmo personagem, animado em tempo real por `src/components/motion/atleta.ts` a partir das poses de `src/lib/motions/motions.ts`; o manequim procedural original só aparece enquanto o modelo carrega ou se ele falhar.
