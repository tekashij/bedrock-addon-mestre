# Etapa 2 — Chefes

## Equipamentos visuais e armas

| Chefe | Armadura OP visualizada no model | Arma/implemento visual | Tema |
|---|---|---|---|
| Arquimago Evocador | `evocation_knight` | `lu:lamina_evocador` | Presas, runas e encantamentos arcanos |
| Sentinela do Túmulo | `grave_sentinel` | Garra sombria + lâmina da Sentinela | Cemitério, correntes e mortos |
| Herói Caído | `hero` | `lu:lamina_heroi` / Excalibur | Espadas, investida, escudo e julgamento |
| Senhor das Trevas | `dark_lord` | Soul Reaper / lâmina sombria | Corte sombrio, meteoro, gravidade e legião |
| Malenia | `malenia` | `lu:lamina_valquiria` | Dança de lâmina, água, cortes em sequência e podridão |

Todos já carregam os ossos `armorHead`, `armorBody`, `armorRightArm`, `armorLeftArm`, pernas/botas e os ossos de arma dentro do mesmo modelo de chefe. Os modelos continuam compartilhando o pivô de cintura corrigido.

## Vida e progressão

| Chefe | Vida anterior | Vida atual | Ataque atual | Conjunto dropado |
|---|---:|---:|---:|---|
| Arquimago Evocador | 1450 | 1200 | 24 | Evocador de Batalha |
| Sentinela do Túmulo | 2400 | 1600 | 34 | Sentinela do Túmulo |
| Herói Caído | 3800 | 1800 | 46 | Herói |
| Senhor das Trevas | 5800 | 1200 | 62 | Senhor das Trevas |
| Malenia | 9000 | 2800 | 82 | Malenia |

As vidas foram reforçadas em 7.11.5 para que o aumento de dano das armas não encurte demais as lutas; as curas percentuais das fases permanecem proporcionais.

## IA e fases

- Os cinco chefes têm três fases; a IA escolhe ataques conforme distância, fase e recarga. Chefes próximos lutam entre si mesmo sem jogadores por perto. Eles não escolhem mobs comuns como alvos; um jogador só vira alvo depois de ferir aquele chefe.
- **Arquimago Evocador:** presas, runas, enxame, prisão e selo arcano; fase 2 aumenta presas e pressão.
- **Sentinela do Túmulo:** agarrar/arremessar, cortes, lápides, correntes, mortos e névoa.
- **Herói Caído:** combos corpo a corpo, investidas, cravar/prender, escudo e julgamento.
- **Senhor das Trevas:** corte à distância, meteoro, buraco gravitacional, passo entre o alvo, maldição persistente e legião de esqueletos wither.
- **Malenia:** seleção por distância, combos rápidos perto do jogador, investida à distância, recuperação ao acertar, recuo curto, Ecos, Dança das Aves Aquáticas em seis investidas na fase 2, Tempestade em repetição rápida e área de Podridão. A fase 2 começa em 68% de vida.
