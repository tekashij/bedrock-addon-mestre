# Bedrock Addon Mestre

Skill de desenvolvedor sênior de addons para Minecraft Bedrock: mobs, chefes, itens e armas 3D, armaduras, geometrias, animações, texturas, Script API, manifests, correção de erros do Content Log, unificação de packs e conversão de mods Java para Bedrock.

Inclui motores que geram modelo, ícone, efeitos, `.bbmodel` do Blockbench, textura, animações, prévia e `.mcaddon` validado a partir de um `spec.json`.

## Uso

1. Leia `SKILL.md`.
2. Escreva um `spec.json` (exemplo em `exemplos/spec_exemplo.json`).
3. Rode `python scripts/criar_addon.py spec.json saida/`.
4. Valide com `python scripts/validar.py saida/ --mct`.

Requer Python 3, Pillow, numpy, scipy e ffmpeg.
