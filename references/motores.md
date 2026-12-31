# Formato do spec.json
Raiz: `namespace`, `nome_addon`, `descricao`, `versao`, `entidades`, `itens`, `blocos`.

Para orientar o desenho e revisar silhuetas, rigs, poses, loops e golpes antes da entrega, siga `modelagem_animacao.md`.

## Entidade
`id`, `nome_pt`, `nome_en`, `vida`, `dano`, `velocidade`, `hostil`, `chefe`, `colisao` [largura, altura] (já no tamanho final),
`modelo` ("titan" | "fera" | "golem" | "lobo") ou `ossos`, `paleta` {principal, detalhe, escuro, olhos, brilho, osso},
`som` ("pedra" | "fera"), `densidade` (padrão 2: constrói com o dobro de unidades e reduz pela metade no jogo,
dobrando a resolução da textura), `escala` (tamanho no jogo).

## Ossos (unidades normais, 16 = 1 bloco, frente = -Z, pés em y=0)
```json
{"nome": "head", "pai": "body", "pivo": [0,28,-3], "localizadores": {"boca": [0,28,-9]}, "cubos": [
  {"origem": [-4,27,-9], "tamanho": [8,7,7], "cor": "principal", "cor2": "detalhe", "material": "pedra",
   "inflate": 0, "rotacao": [0,0,0], "pivo": [0,30,-5],
   "pintura": [{"face": "frente", "x": 3, "y": 6, "w": 3, "h": 2, "cor": "olhos", "brilha": true}]}]}
```
- Pai antes do filho. `tamanho` inteiro. `pintura` usa texels finais (já multiplicados pela densidade), a partir do
  canto superior esquerdo de quem olha a face: frente, costas, direita, esquerda (do mob), topo, base.
- `material`: liso, pedra, musgo, madeira, pelo, metal, osso, cristal (brilha), brasa (rachaduras brilham), brilho, energia (plasma), placa (blindagem), circuito (trilhas em `cor2`).
  `"halo": true` no cubo cria brilho translúcido em volta.
- Nomes animados: root, body, head, jaw, arm_r/l, forearm_r/l, leg_r/l, shin_r/l, leg_fr/fl/br/bl, shin_fr/fl/br/bl,
  tail, tail2, tail3, ear_r/l. Quadrúpede é detectado por `leg_fr`.
- Localizadores usados: `aura` (obrigatório), `peito` e `punho_r` (bípede), `boca` (quadrúpede).

## O que é gerado
Animações idle, walk, attack, attack2, especial, roar, spawn, death, hurt, look; controlador spawn → move → attack → death.
Partículas aura, impact, burst, shockwave, smoke (flipbook), ring, flash, beam, streak, charge. Texturas: brilho em 8 quadros, halo e MERS (`texture_set.json`). Sons ambient, hurt, death, step, attack, roar, slam (sintetizados).
Chefe: `scripts/main.js` com golpe no chão, feixe carregado (mira travada, dá para desviar) e fúria com metade da vida.

## Item 3D (arma ou ferramenta)
`{"id","nome_pt","nome_en","modelo": "espada"|"machado"|"martelo"|"cajado"|"foice", "paleta", "dano", "durabilidade",
"recarga" (s), "habilidade": "onda"|"investida"|"terremoto"|"raio", "ingrediente", "ossos"}`
Gera attachable 3D com brilho e glint, ícone 64x64 renderizado do próprio modelo, receita, habilidade em script,
partículas e prévia. Paleta: lamina, fio, metal, ouro, cabo, couro, brilho.
- `ossos` próprios: coordenadas finas (2 = 1 unidade), pegada em y=0, peça para +Y, fina em X, larga em Z.
  Para arma nova, desenhe outra silhueta; recolorir um modelo base não conta. Os moldes de receita seguem o `modelo`.
- Ossos `nucleo`, `orbita`, `anel` e `flutua_r/l` se movem sozinhos.
- A pose na mão segue o exemplo oficial (pivot [0,19,-6], rotação 125) e precisa ser conferida no jogo em 1ª e 3ª pessoa;
  ajuste `modelo.geo_item` se necessário.
- O `.bbmodel` do item sai nas coordenadas finas (dobro do tamanho): não exporte geometria dele direto para o RP.
- Armaduras ainda não têm motor.

## Fluidez
`animar.assar` passa cada keyframe por uma mola amortecida por osso (MOLAS): inércia, passagem do ponto e acomodação,
amostrado a cada 0,05 s. Para golpe mais seco aumente a frequência; para mais balanço reduza o amortecimento.
Mobs alternam entre `attack` e `attack2`.

## Item 2D e bloco
`id`, `nome_pt`, `nome_en`, `pixels` (16x16 em texto, "." transparente), `cores`. Item: `pilha`. Bloco: `tempo_quebrar`.

## Limites (diga ao usuário)
- Prévia é um render próprio, sem a iluminação do jogo. Brilho usa uma segunda camada com `ignore_lighting`: conferir no jogo.
- Sons são sintetizados e não há como ouvi-los aqui: o usuário aprova ou manda gravações (.ogg mono).
- Script, controlador e partículas passam em checagem estática, mas só o jogo confirma o comportamento.
