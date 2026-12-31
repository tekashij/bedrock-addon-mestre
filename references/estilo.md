# Estilo cinematográfico / futurista (receita visual)

Para não trocar qualidade por excesso de detalhes, siga os gates de modelagem e animação em `modelagem_animacao.md`. Para traduzir referências de personagens voxel, armas e UI pixel-art em direção original, siga `referencias_visuais.md`.

## Forma
- Silhueta primeiro, com 1 gesto grande: anel nas costas, juba de cristais, lâmina em arco, chifres curvos.
- Três escalas: massa principal, placas sobrepostas (rotacionadas 6-20°) e detalhes de 1-2 unidades.
- Peças soltas que flutuam (ossos `flutua_r/l`, `orbita`, `nucleo`, `anel`) animam sozinhas.
- Ajudantes em `modelos_base.py`: `cristal()` (prisma em 3 andares), `anel_xy()`, `pares()`.
- Braço e perna precisam de ligação visível em todas as poses: confira os quadros dos GIFs.

## Cor e material
- Base escura OU clara + 1 metal de acento + 1 única cor de energia.
- `placa` (blindagem com frestas), `circuito` (trilhas em `cor2`), `energia` (plasma), `cristal` (facetas).

## Brilho (4 camadas)
1. Flipbook de 8 quadros em camada `ignore_lighting`: pulso de energia subindo pelo modelo.
2. Halo: `"halo": true` no cubo cria casca translúcida (`entity_alphablend`). Funciona sem Vibrant Visuals.
   Use só nos pontos focais; halo em tudo vira névoa.
3. `texture_set.json` + MERS (R metal, G emissivo, B rugosidade) e `"capabilities": ["pbr"]` no RP: só tem
   efeito no Vibrant Visuals. O suporte em attachables e entidades próprias é **a confirmar no jogo**.
4. Partículas: flash, beam, streak, charge, ring, shockwave.

## Tempo de câmera
Antecipação (carga sugando partículas) → pausa curta tremendo → disparo em 1-3 quadros com flash, faíscas e
camerashake → recuperação lenta. A mira do feixe trava no início, para o jogador poder desviar.

## Conferir no jogo (a prévia não mostra)
Ordem de transparência do halo, z-fighting entre base e brilho, troca de quadros no item em mãos,
brilho no Vibrant Visuals e no modo Simples, desempenho no celular com vários mobs.

## Fontes consultadas (29/12/2026)
- https://learn.microsoft.com/en-us/minecraft/creator/documents/vibrantvisuals/pbroverview
- https://learn.microsoft.com/en-us/minecraft/creator/reference/content/texturesetsreference/texturesetsconcepts/texturesetsintroduction
- https://github.com/Mojang/bedrock-samples (texture_set de entidades e partículas)
- https://github.com/Bedrock-OSS/bedrock-wiki (materiais e texturas que brilham)
Não copie modelos ou texturas de mods de terceiros: use como referência de estilo e desenhe os seus.
