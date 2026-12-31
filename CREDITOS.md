# Créditos e pesquisa — Etapa 0

Pesquisa concluída para bosses, animações, partículas e HUD. Nenhum código ou asset externo foi copiado nesta etapa. A lista abaixo registra referências e possíveis padrões a adaptar após aprovação; qualquer reutilização de código/assets ficará limitada a arquivos cobertos por licenças permissivas e será creditada aqui.

| Repositório | Autor | Licença | Referência prevista |
|---|---|---|---|
| [MarkusAureliusMaximus/tikimod](https://github.com/MarkusAureliusMaximus/tikimod) | Markus Peterson | MIT | Padrões de eventos/cooldown e partículas de combate em `behavior_packs/tikimod_bp/scripts/main.js`; organização de idle, caminhada e ataques em `resource_packs/tikimod_rp/animations/tiki_boss.animation.json`. Não aproveitar os modelos/texturas tiki. |
| [CrzxaExe/UnRealm-Bedrock](https://github.com/CrzxaExe/UnRealm-Bedrock) | CrzxaExe | MIT (inclusive `behavior_packs/BZB/LICENSE` e `resource_packs/BZB/LICENSE`) | Referência para separar animações/controladores e organizar partículas temáticas (`resource_packs/BZB/particles/`, por exemplo `dash_circle_particle.particle.json`, `blue_light_slash.particle.json` e `impact_down.particle.json`). Recriar as partículas com paleta e formas próprias e limitar quantidade para celular. |
| [SocketByte/EldenCraft](https://github.com/SocketByte/EldenCraft) | Adam Grzegorzewski | MIT | Somente referência visual Java para barra de boss: título/números, preenchimento de vida, trilha atrasada de dano e espaçamento (`CampaignBossHud.java`). Não portar código Java para Bedrock. |
| [LumaBerry13/behemoth](https://github.com/LumaBerry13/behemoth) | LumaBerry13 | Sem licença declarada | Apenas referência conceitual à organização de fases/ataques de boss. Não copiar nem adaptar código, modelos, texturas, partículas ou outros assets. |

Não foi localizado nesta busca um repositório de Malenia com licença permissiva verificável. Para a personagem, pesquisar e implementar mecânicas próprias inspiradas em conceitos públicos do combate (investidas encadeadas, recuperação ao acertar e área de podridão), sem copiar assets, animações, falas ou código de terceiros.
