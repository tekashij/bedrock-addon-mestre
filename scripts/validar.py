#!/usr/bin/env python3
"""Validação estática: mw_check.py (minewright, MIT) + referências de animação, ossos e UV.
Uso: python validar.py pasta_projeto [--mct | --mct-npx]"""
import json, struct, subprocess, sys
from pathlib import Path

def extras(raiz):
    erros, anims, geos = [], set(), {}
    def ler(p):
        try:
            return json.loads(p.read_text(encoding="utf-8-sig"))
        except (ValueError, OSError):
            return {}  # o mw_check já reporta JSON inválido
    arquivos = [p for p in raiz.rglob("*.json") if "node_modules" not in p.parts]
    for p in arquivos:
        j = ler(p)
        if not isinstance(j, dict):
            continue
        anims |= set(j.get("animations", {}) if p.parent.name.startswith("animation") else [])
        anims |= set(j.get("animation_controllers", {}))
        for g in j.get("minecraft:geometry", []):
            d = g["description"]
            geos[d["identifier"]] = g
            nomes = {b["name"] for b in g.get("bones", [])}
            for b in g.get("bones", []):
                if b.get("parent") and b["parent"] not in nomes:
                    erros.append(f"{p.name}: osso {b['name']} tem pai inexistente {b['parent']}")
                for c in b.get("cubes", []):
                    if isinstance(c.get("uv"), list):
                        w, h, dz = (int(n) for n in c["size"])
                        u, v = c["uv"]
                        if u + 2*(w+dz) > d["texture_width"] or v + h + dz > d["texture_height"]:
                            erros.append(f"{p.name}: UV fora da textura no osso {b['name']}")
    for p in arquivos:
        j = ler(p)
        if isinstance(j, dict) and "minecraft:client_entity" in j:
            d = j["minecraft:client_entity"]["description"]
            for ref in d.get("animations", {}).values():
                if ref not in anims and not ref.startswith(("animation.humanoid", "animation.common", "controller.animation.common")):
                    erros.append(f"{p.name}: animação não encontrada {ref}")
            for a in d.get("scripts", {}).get("animate", []):
                chave = a if isinstance(a, str) else next(iter(a))
                if chave not in d.get("animations", {}):
                    erros.append(f"{p.name}: scripts.animate usa '{chave}' sem declarar")
    for p in arquivos:
        for nome, d in ler(p).get("sound_definitions", {}).items() if isinstance(ler(p), dict) else []:
            for som in d["sounds"]:
                alvo = p.parent.parent / (som if isinstance(som, str) else som["name"])
                if not any(Path(f"{alvo}{x}").exists() for x in (".ogg", ".wav", ".fsb")):
                    erros.append(f"som sem arquivo: {nome} -> {som}")
    for p in raiz.rglob("textures/entity/**/*.png"):
        w, h = struct.unpack(">II", p.read_bytes()[16:24])
        if w & (w-1) or h & (h-1):
            erros.append(f"{p.name}: textura {w}x{h} não é potência de 2")
    return erros

if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    raiz = Path(sys.argv[1])
    base = subprocess.run([sys.executable, str(Path(__file__).with_name("mw_check.py")), *sys.argv[1:]])
    erros = extras(raiz)
    print(json.dumps({"extras_ok": not erros, "erros": erros}, indent=2, ensure_ascii=False))
    sys.exit(1 if erros or base.returncode else 0)
