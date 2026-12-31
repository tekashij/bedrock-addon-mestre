# Relatório — Lendas Unidas 7.11.5

## Bugs corrigidos

- Os cinco selos invocam o chefe correspondente, com som/efeito e recarga; cada um tem receita temática difícil.
- Corrigidas as telas mostradas nas capturas: traduções usadas por scripts foram adicionadas ao pack de recursos.
- Ícones de itens usam `minecraft:icon.textures.default`; fases/ataques não chamam títulos nem mensagens na tela.
- O arquivo 7.11.4 enviado ainda incluía o guia e repetia a versão instalada; a build 7.11.5 remove o guia e incrementa a versão para invalidar o cache do Bedrock.
- Corrigida a IA: os alvos de perseguição só incluem outros chefes e jogadores marcados após atacar um chefe. Os comportamentos de ataque/movimento agora têm um alvo válido, sem selecionar mobs comuns.
- As 63 armas têm `minecraft:max_stack_size: 1`; pilhas de 64 indicam que o Behavior Pack não foi carregado.
- Corrigidos os IDs Bedrock `minecraft:magma` e `minecraft:slime`; a receita da Provocation mantém `minecraft:chain`.
- Mjölnir, Leviatã e chakrams ignoram água/grama no retorno do arremesso. Chefes escolhem alvo próximo ou o jogador que mais contribuiu com dano.
- Garras Rubra e Sombria têm efeitos próprios; adicionados seus sons de cast/hit. Animações mantêm as pontas para baixo e abaixam o encaixe nas duas perspectivas.
- Minions invocados são removidos quando o chefe morre. A barra duplicada do componente vanilla foi retirada dos cinco chefes.

## Chefes

Todos têm três fases e seleção de ataque por distância, fase e recarga, com aviso antes de ataques fortes. Chefes rastreados lutam contra outros chefes próximos mesmo sem jogador por perto; mobs comuns não são alvos da IA dos chefes. Um jogador só passa a ser alvo após ferir aquele chefe; a contribuição de dano ajuda a escolher entre jogadores provocadores.

| Chefe | Vida antes → atual | Ataque atual | Armadura e arma visual | Ataques/fases | Drop |
|---|---:|---:|---|---|---|
| Arquimago Evocador | 700 → 1200 | 24 | Evocador de Batalha + Lâmina Evocadora | Presas, runas, enxame, prisão e selo arcano; pressão aumenta nas fases seguintes | Conjunto Evocador; lâmina conforme tabela de drops |
| Sentinela do Túmulo | 850 → 1600 | 34 | Sentinela do Túmulo + Garra Sombria/lâmina | Agarrão, cortes, lápides, correntes, mortos e névoa | Conjunto Sentinela + Garra Sombria |
| Herói Caído | 1000 → 1800 | 46 | Herói + Excalibur/lâmina do Herói | Espadas, investida, cravar, escudo e julgamento | Conjunto Herói + Excalibur |
| Senhor das Trevas | 500 → 1200 | 62 | Senhor das Trevas + Soul Reaper/lâmina sombria | Corte, meteoro, buraco gravitacional, passo, maldição e legião; recargas menores nas fases avançadas | Conjunto Senhor das Trevas + Soul Reaper |
| Malenia | 1500 → 2800 | 82 | Malenia + lâmina Valquíria | Combos, dash, Ecos, lanças, mergulho, julgamento escarlate, tempestade e podridão; fase 2 em 68% | Conjunto Malenia + lança flamejante |

- Malenia empurra de leve ao acertar Podridão, Ecos, Lanças e Julgamento Escarlate. A Dança cura no máximo 75 pontos por uso (2,7% de 2800; abaixo do limite de 5%); a passiva cura `min(15, dano × 0,5)`.
- Cada chefe tem sons de aparição, dano, morte e música próprios. A morte usa efeito e destaca o drop.
- Dados históricos e habilidades detalhadas: [`ETAPAS/ETAPA2_CHEFES.md`](ETAPAS/ETAPA2_CHEFES.md).

## Armaduras

O cálculo considera conjunto completo. A soma de pontos vanilla é: Comuns 12; Fortes 16; Chifres Dourados 17; OP de chefe 20; Apocalipse 18; ADM 20; Prismáticas 20. A resistência por script completa os limites indicados; contra conjuntos OP/Apocalipse/ADM, chefes ainda causam pelo menos 25% do dano do golpe. A tabela com os 47 nomes, categorias e golpes está em [`ETAPAS/ETAPA1_RESISTENCIA.md`](ETAPAS/ETAPA1_RESISTENCIA.md).

| Categoria | Quantidade | Limite efetivo | Obtenção |
|---|---:|---:|---|
| Comum | 17 conjuntos | 12 golpes de 20 | Receitas e drops comuns configurados |
| Forte | 5 conjuntos | 18 golpes de 20 | Receitas configuradas |
| Chifres Dourados | 1 conjunto | 20 golpes de 20 | Receita configurada |
| OP de chefe | 5 conjuntos | 30 golpes de 20 | Drop do chefe; removidas as receitas do Evocador |
| Cavaleiros do Apocalipse | 4 conjuntos | 32 golpes de 20 | Receitas exigem armas/drops de chefe e netherite |
| ADM | 6 conjuntos | 35 golpes de 25 | Apenas criativo; sem receita nem drop |
| Prismáticas | 9 conjuntos | Imortais enquanto completo | Apenas criativo; sem receita nem drop |

O sistema de conjunto usa `afterEvents.entityHurt` e cura somente o excesso acima do teto; golpes de chefe agora preservam pelo menos 25% do dano recebido contra conjuntos OP/Apocalipse/ADM. As Prismáticas continuam imortais. O resultado de dano letal/void precisa de confirmação em jogo.

## Armas

- As 63 linhas de dano antigo → atual estão em [`ETAPAS/ETAPA3_DANO_ESPADAS.md`](ETAPAS/ETAPA3_DANO_ESPADAS.md). Mjölnir: 13 → 30; Leviatã: 12 → 29. Habilidades agora aplicam 80% do dano definido, com limite ligado ao dano-base de cada arma (incluindo armas modificadas).
- As duas armas divinas não têm receita e ficam no criativo. As quatro receitas do Evocador foram removidas; conjuntos OP são obtidos dos chefes.
- Receitas de 28 armas foram ajustadas/removidas: Nether Star caiu de 46 para 21 receitas e netherite de 43 para 20. Os itens abaixo são os ingredientes (sem contar a própria arma).

| Arma | Receita antiga | Receita atual |
|---|---|---|
| `fireblossom_rapier` | nether_star, netherite_ingot, torchflower | blaze_rod, volcanite_shard, torchflower |
| `insania_aeternus` | nether_star, netherite_ingot, sculk_shrieker | voidstone_shard, obsidian, sculk_shrieker |
| `soulcalling_scepter` | ancient_debris, nether_star, netherite_ingot | ancient_debris, voidstone_shard, obsidian |
| `spectrum` | nether_star, netherite_ingot, prismarine_crystals | amethyst_shard, avaricite_shard, prismarine_crystals |
| `frostburn_dagger` | blue_ice, nether_star, netherite_ingot | blue_ice, ice_shard, packed_ice |
| `ice_pike` | nether_star, netherite_ingot, packed_ice | ice_shard, packed_ice |
| `leviata` | blaze_rod, ice_shard | sem receita |
| `hammush` | nether_star, netherite_ingot, red_mushroom_block | floralite_shard, moss_block, red_mushroom_block |
| `warswordsupgrade` | blaze_rod, dragon_breath, netherite_ingot | blaze_rod, dragon_breath |
| `provocation` | chain, nether_star, netherite_ingot | chain, voidstone_shard, obsidian |
| `meowmere` | cake, nether_star, netherite_ingot | amethyst_shard, cake, avaricite_shard |
| `garra_sombria` | blaze_rod, voidstone_shard, nether_star | blaze_rod, voidstone_shard |
| `ashbringer_c` | bone, netherite_ingot, wither_skeleton_skull | bone, obsidian, wither_skeleton_skull |
| `garra_rubra` | blaze_rod, divinite_shard, nether_star | blaze_rod, divinite_shard, hemalite_shard |
| `frieren_staff` | enchanting_table, nether_star, netherite_ingot | amethyst_shard, enchanting_table, avaricite_shard |
| `libram` | book, gold_ingot, divinite_shard, nucleo_lendario, nether_star | book, gold_ingot, divinite_shard, nucleo_lendario |
| `wisewood_cane` | mangrove_roots, nether_star, netherite_ingot | floralite_shard, mangrove_roots, moss_block |
| `ravens_bane` | nether_star, netherite_ingot, wither_rose | voidstone_shard, obsidian, wither_rose |
| `blossom_of_the_enchantress` | nether_star, netherite_ingot, spore_blossom | floralite_shard, moss_block, spore_blossom |
| `nights_edge` | nether_star, netherite_ingot, obsidian | voidstone_shard, obsidian |
| `muramasa` | heart_of_the_sea, nether_star, netherite_ingot | heart_of_the_sea, voidstone_shard, obsidian |
| `malice` | nether_star, netherite_ingot, phantom_membrane | voidstone_shard, obsidian, phantom_membrane |
| `beongae` | lightning_rod, nether_star, netherite_ingot | copper_ingot, lightning_rod, voltite_shard |
| `white_lily_staff` | lily_of_the_valley, nether_star, netherite_ingot | lily_of_the_valley, floralite_shard, moss_block |
| `o_fortuna` | nether_star, netherite_ingot, slime_block | floralite_shard, moss_block, slime |
| `mjolnir` | blaze_rod, voltite_shard, nether_star | sem receita |
| `firebrand` | magma_block, nether_star, netherite_ingot | blaze_rod, volcanite_shard, magma |
| `vampire_knives` | fermented_spider_eye, nether_star, netherite_ingot | fermented_spider_eye, hemalite_shard, redstone |

## Efeitos visuais e sons

- Seis partículas exclusivas distinguem runas arcanas, julgamento dourado, corte sombrio, correntes do vazio, dança escarlate e podridão.
- Cortes e habilidades conservam as paletas próprias de luz, fogo, sangue, gelo, natureza, vazio e sombra; emissão e tempo de vida foram limitados para reduzir poluição visual.
- Incluídos sons próprios dos cinco chefes e das duas garras; removidas 28 definições/clipes de áudio de 14 armas sem item no pacote.

## Desempenho

- Partículas de marcação, tempestade da Malenia e julgamento escarlate foram reduzidas.
- A IA consulta chefes perto de jogadores somente nas dimensões ocupadas, e mantém referência aos chefes já carregados para que lutem entre si sem jogador presente.
- Maps de combate são limpos em saída/remoção/morte; cooldowns e habilidade escolhida são persistidos em dynamic properties.
- Habilidades excluem animais, aldeões e pets. Avisos de chefe têm prioridade sobre a action bar.

## Acabamento

- Lore revisada em 63 armas e 188 peças de armadura; 15 materiais/selos receberam descrições. Nomes seguem a cor de raridade, e `pt_BR.lang`/`en_US.lang` têm chaves para os itens e mensagens.
- Grupos criativos: armas, armas divinas, comuns, fortes, Apocalipse, chefe, ADM, prismáticas e materiais/selos.
- Guia removido a pedido: item, receita, entrega, telas, ícone e traduções.
- Dano de habilidade das armas aumentado e progressão de vida dos chefes reforçada; mensagens grandes de troca de poder removidas da tela central.
- Versão 7.11.5 nos dois manifests para forçar atualização do cache do Bedrock. O `.mcaddon` contém os dois `.mcpack` com `manifest.json` na raiz.

## Arquivos alterados e validação pendente

Mudanças distribuídas por `Lendas_Unidas_BP` (scripts, entidades, itens, receitas, idiomas e manifest), `Lendas_Unidas_RP` (texturas, sons e manifest), `ETAPAS/` e este relatório. Nenhum nome/ID de arma ou armadura foi renomeado ou removido. `CREDITOS.md` registra as fontes e licenças consultadas.

Validar no Bedrock 1.21.90+: combate chefe-chefe sem jogador, provocação e troca de alvo, barra personalizada, sons/partículas em celular, dano letal/void das Prismáticas e desempenho em combate prolongado. Testes automatizados do jogo não estão disponíveis neste ambiente.
