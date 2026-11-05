# Recursos do piloto de movimentos Colafit

Obtidos em 5 de novembro de 2026, diretamente dos downloads oficiais gratuitos Standard.
Os arquivos são incorporados ao aplicativo Colafit; não são um pacote de recursos para redistribuição independente.

## Personagem

- Autor: Quaternius.
- Pacote: [Universal Base Characters](https://quaternius.itch.io/universal-base-characters), Standard, upload 15861669.
- Arquivo original: `Base Characters/Godot - UE/Superhero_Male_FullBody.gltf`, acompanhado do `.bin`.
- SHA-256 do ZIP: `fdbf1804c90dfc1ea03e992bff7da2dfd1a79318e13270a660180f9308455f40`.
- Modificações: somente a malha corporal e o esqueleto; remoção de olhos/sobrancelhas, texturas e atributos UV/cor não utilizados; buffers compactados em `atleta.glb`. Proporções, pesos de pele e pose de referência preservados.
- Acabamento e máscaras musculares aplicados pelo app em cores de vértices, na superfície deformável.

## Animações

- Autor da corrida original: Quaternius.
- Pacote: [Universal Animation Library](https://quaternius.itch.io/universal-animation-library), Standard, upload 17958403.
- Arquivo original: `Unreal-Godot/UAL1_Standard.glb`, clipe `Jog_Fwd_Loop`.
- SHA-256 do ZIP: `cc73fc4e495b82958207316596317a3f40b9fa38065bde1027937452da537724`.
- Modificações: retarget em espaço global para a pose de referência do atleta; deslocamento longitudinal removido; oscilação vertical preservada; somente o clipe utilizado é incorporado.
- Agachamento, agachamento com barra e supino: clipes autorados para Colafit, com fases assimétricas e IK analítica de dois segmentos, calculada durante a preparação. Não são captura de movimento.
- `clips.json`: trilhas de posição da pelve e quaternions dos ossos, amostradas a 60 Hz e otimizadas; reprodução por `AnimationMixer`.

## Licenças

Os ZIPs distribuídos pelo autor incluem declarações CC0, preservadas integralmente em `LICENSE-character.txt` e `LICENSE-animation.txt`. A [página atual de licença do autor](https://quaternius.com/license.html) apresenta **Quaternius Asset License v1.0**, de 28/08/2026; seu texto obtido na mesma data está em `LICENSE-current.txt`.

Não se presume que o anúncio antigo CC0 determine sozinho os termos atuais. A integração usa os recursos dentro do aplicativo, conforme a permissão de incorporação em produtos da QAL, preservando autoria e avisos. Não distribuir estes arquivos como biblioteca, template ou pacote de assets independente.

`provenance.json` registra downloads, identificadores e hashes. Preparação reproduzível: ver `scripts/motions/README.md`.
