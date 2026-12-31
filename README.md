# Bedrock Addon Mestre

Skill de desenvolvedor sênior de addons para Minecraft Bedrock: mobs, chefes, itens e armas 3D, armaduras, geometrias, animações, texturas, Script API, manifests, correção de erros do Content Log, unificação de packs e conversão de mods Java para Bedrock.

Inclui motores que geram modelo, ícone, efeitos, `.bbmodel` do Blockbench, textura, animações, prévia e `.mcaddon` validado a partir de um `spec.json`.

## Uso

1. Leia `SKILL.md`.
2. Escreva um `spec.json` (exemplo em `exemplos/spec_exemplo.json`).
3. Rode `python scripts/criar_addon.py spec.json saida/`.
4. Valide com `python scripts/validar.py saida/ --mct`.

Use `python scripts/criar_addon.py --help` para ver as opções. A opção
`--sem-mcaddon` gera apenas BP, RP, prévias e arquivos de Blockbench.

Requer Python 3, Pillow e numpy/scipy. `ffmpeg` é opcional: sem ele, os sons gerados são mantidos em `.wav`.
