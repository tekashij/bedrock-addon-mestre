#!/usr/bin/env python3
"""Spec JSON -> BP + RP + .bbmodel + prévias + .mcaddon.
Uso: python criar_addon.py spec.json pasta_saida"""
import argparse, json, re, shutil, sys, uuid, zipfile
from pathlib import Path
try:
    from PIL import Image, ImageDraw
except ImportError as exc:
    raise SystemExit("Dependência ausente: Pillow. Instale com 'python -m pip install Pillow'.") from exc
import animar, efeitos, itens3d, modelo, sons
from modelos_base import BASES, escalar

MOTOR = [1, 26, 70]
FV_ENTIDADE = "1.26.70"
ID_OK = re.compile(r"^[a-z][a-z0-9_]*$")
PALETA = {"osso": "#d8cfae", "brilho": "#7dffb0", "principal": "#5b7f4a", "pele": "#8fae72", "detalhe": "#7a5a3a", "escuro": "#3b3128", "olhos": "#ffcc33"}

def grava(caminho, dado):
    caminho.parent.mkdir(parents=True, exist_ok=True)
    if isinstance(dado, Image.Image):
        dado.save(caminho)
    elif isinstance(dado, str):
        caminho.write_text(dado, encoding="utf-8")
    else:
        caminho.write_text(json.dumps(dado, indent=2, ensure_ascii=False), encoding="utf-8")

def checa_id(i):
    if not isinstance(i, str):
        raise SystemExit("identificador inválido: esperado texto")
    if not ID_OK.match(i):
        raise SystemExit(f"id inválido (use snake_case minúsculo): {i!r}")
    return i

def validar_spec(spec):
    if not isinstance(spec, dict):
        raise SystemExit("spec.json precisa conter um objeto JSON")
    faltando = [k for k in ("namespace", "nome_addon") if not isinstance(spec.get(k), str) or not spec[k].strip()]
    if faltando:
        raise SystemExit(f"campos obrigatórios ausentes ou inválidos: {', '.join(faltando)}")
    checa_id(spec["namespace"])
    ver = spec.get("versao", [1, 0, 0])
    if not isinstance(ver, list) or len(ver) != 3 or any(not isinstance(v, int) or v < 0 for v in ver):
        raise SystemExit("versao deve ser uma lista de três inteiros, por exemplo [1, 0, 0]")
    ids_entidades, ids_itens, ids_blocos = set(), set(), set()
    for i, e in enumerate(spec.get("entidades", [])):
        if not isinstance(e, dict):
            raise SystemExit(f"entidades[{i}] precisa ser um objeto")
        eid = checa_id(e.get("id"))
        if eid in ids_entidades:
            raise SystemExit(f"id de entidade duplicado: {eid}")
        ids_entidades.add(eid)
        modelo_id = e.get("modelo")
        if not modelo_id and not e.get("ossos"):
            raise SystemExit(f"entidade '{eid}' precisa informar 'modelo' ou 'ossos'")
        if modelo_id and modelo_id not in BASES:
            raise SystemExit(f"modelo de entidade desconhecido '{modelo_id}'")
        if not isinstance(e.get("nome_pt"), str) and not isinstance(e.get("id"), str):
            raise SystemExit(f"entidade '{eid}' precisa informar um id válido")
        colisao = e.get("colisao")
        if colisao is not None and (not isinstance(colisao, list) or len(colisao) != 2 or
                                    any(not isinstance(v, (int, float)) or v <= 0 for v in colisao)):
            raise SystemExit(f"colisao da entidade '{eid}' deve ser [largura, altura]")
    for i, item in enumerate(spec.get("itens", [])):
        if not isinstance(item, dict):
            raise SystemExit(f"itens[{i}] precisa ser um objeto")
        iid = checa_id(item.get("id"))
        if iid in ids_itens:
            raise SystemExit(f"id de item duplicado: {iid}")
        ids_itens.add(iid)
        if not isinstance(item.get("nome_pt"), str) or not item["nome_pt"].strip():
            raise SystemExit(f"item '{iid}' precisa informar nome_pt")
        if item.get("modelo") and item["modelo"] not in itens3d.TIPOS:
            raise SystemExit(f"modelo de item desconhecido '{item['modelo']}'")
        if item.get("modelo") is None:
            if not isinstance(item.get("nome_pt"), str):
                raise SystemExit(f"item '{iid}' precisa informar nome_pt")
            pixels = item.get("pixels")
            cores = item.get("cores")
            if not isinstance(pixels, list) or len(pixels) != 16 or any(not isinstance(l, str) or len(l) != 16 for l in pixels):
                raise SystemExit(f"item 2D '{iid}' precisa de pixels[16][16]")
            if not isinstance(cores, dict):
                raise SystemExit(f"item 2D '{iid}' precisa informar cores")
    for i, bloco in enumerate(spec.get("blocos", [])):
        if not isinstance(bloco, dict):
            raise SystemExit(f"blocos[{i}] precisa ser um objeto")
        bid = checa_id(bloco.get("id"))
        if bid in ids_blocos:
            raise SystemExit(f"id de bloco duplicado: {bid}")
        ids_blocos.add(bid)
        if not isinstance(bloco.get("nome_pt"), str) or not bloco["nome_pt"].strip():
            raise SystemExit(f"bloco '{bid}' precisa informar nome_pt")
        pixels = bloco.get("pixels")
        cores = bloco.get("cores")
        if not isinstance(pixels, list) or len(pixels) != 16 or any(not isinstance(l, str) or len(l) != 16 for l in pixels):
            raise SystemExit(f"bloco '{bid}' precisa de pixels[16][16]")
        if not isinstance(cores, dict):
            raise SystemExit(f"bloco '{bid}' precisa informar cores")
    return len(ids_entidades), len(ids_itens), len(ids_blocos)

def manifestos(spec, bp, rp):
    antigos = {}
    for chave, pasta in (("bp", bp), ("rp", rp)):  # preserva UUIDs em atualizações
        if (pasta/"manifest.json").exists():
            antigos[chave] = json.loads((pasta/"manifest.json").read_text(encoding="utf-8"))
    uid = lambda ch, i=None: (antigos[ch]["header"]["uuid"] if i is None else antigos[ch]["modules"][i]["uuid"]) if ch in antigos else str(uuid.uuid4())
    ver = spec.get("versao", [1, 0, 0])
    nome = spec["nome_addon"]
    cab = lambda ch, suf: {"name": f"{nome} {suf}", "description": spec.get("descricao", nome), "uuid": uid(ch),
                           "version": ver, "min_engine_version": MOTOR}
    hr = cab("rp", "RP")
    grava(rp/"manifest.json", {"format_version": 2, "header": hr,
          "modules": [{"type": "resources", "uuid": uid("rp", 0), "version": ver}],
          "capabilities": ["pbr"]})
    grava(bp/"manifest.json", {"format_version": 2, "header": cab("bp", "BP"),
          "modules": [{"type": "data", "uuid": uid("bp", 0), "version": ver}],
          "dependencies": [{"uuid": hr["uuid"], "version": ver}]})
    scripts = [m for m in antigos.get("bp", {}).get("modules", []) if m["type"] == "script"]
    if scripts:  # mantém o módulo de script anterior
        m = json.loads((bp/"manifest.json").read_text(encoding="utf-8"))
        m["modules"].append({**scripts[0], "version": ver})
        grava(bp/"manifest.json", m)

def entidade_bp(ns, e):
    hostil = e.get("hostil", True)
    largura, altura = e.get("colisao", [0.8, 1.9])
    comp = {
        "minecraft:type_family": {"family": [e["id"], "mob"] + (["monster"] if hostil else [])},
        "minecraft:collision_box": {"width": largura, "height": altura},
        "minecraft:health": {"value": e.get("vida", 20), "max": e.get("vida", 20)},
        "minecraft:movement": {"value": e.get("velocidade", 0.25)},
        "minecraft:movement.basic": {}, "minecraft:jump.static": {}, "minecraft:physics": {},
        "minecraft:navigation.walk": {"can_path_over_water": True, "avoid_damage_blocks": True},
        "minecraft:pushable_by_entity": {}, "minecraft:pushable_by_block": {},
        "minecraft:behavior.float": {"priority": 0},
        "minecraft:behavior.random_stroll": {"priority": 6, "speed_multiplier": 1.0},
        "minecraft:behavior.look_at_player": {"priority": 7, "look_distance": 8},
        "minecraft:behavior.random_look_around": {"priority": 8},
        "minecraft:despawn": {"despawn_from_distance": {}},
    }
    if hostil:
        comp.update({
            "minecraft:attack": {"damage": e.get("dano", 3)},
            "minecraft:behavior.hurt_by_target": {"priority": 1},
            "minecraft:behavior.nearest_attackable_target": {"priority": 2, "must_see": True, "entity_types": [
                {"filters": {"test": "is_family", "subject": "other", "value": "player"}, "max_dist": 24}]},
            "minecraft:behavior.melee_box_attack": {"priority": 3, "speed_multiplier": 1.2, "track_target": True}})
    if e.get("chefe"):
        comp["minecraft:boss"] = {"name": f"entity.{ns}:{e['id']}.name", "hud_range": 48, "should_darken_sky": False}
        comp["minecraft:persistent"] = {}
        comp.pop("minecraft:despawn")
    return {"format_version": FV_ENTIDADE, "minecraft:entity": {
        "description": {"identifier": f"{ns}:{e['id']}", "is_spawnable": True, "is_summonable": True},
        "components": comp}}

def icone(pixels, cores):
    """pixels = 16 textos de 16 caracteres; '.' é transparente."""
    if len(pixels) != 16 or any(len(l) != 16 for l in pixels):
        raise SystemExit("ícone precisa ter 16 linhas de 16 caracteres")
    img = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    for y, linha in enumerate(pixels):
        for x, ch in enumerate(linha):
            if ch != ".":
                img.putpixel((x, y), modelo.rgb(cores[ch]) + (255,))
    return img

def ligar_script(bp):
    m = json.loads((bp/"manifest.json").read_text(encoding="utf-8"))
    if not any(x["type"] == "script" for x in m["modules"]):
        m["modules"].append({"type": "script", "language": "javascript", "entry": "scripts/main.js",
                             "uuid": str(uuid.uuid4()), "version": m["header"]["version"]})
    if not any(d.get("module_name") for d in m["dependencies"]):
        m["dependencies"].append({"module_name": "@minecraft/server", "version": "2.12.0"})
    grava(bp/"manifest.json", m)

def construir(spec, saida, gerar_mcaddon=True):
    validar_spec(spec)
    ns = checa_id(spec["namespace"])
    bp, rp, fontes, previas = saida/"BP", saida/"RP", saida/"blockbench", saida/"previas"
    for pasta in (bp, rp):  # limpa arquivos gerados antes, mantendo os manifests (UUIDs)
        if pasta.exists():
            for item in pasta.iterdir():
                if item.name != "manifest.json":
                    shutil.rmtree(item) if item.is_dir() else item.unlink()
    for pasta in (fontes, previas):
        if pasta.exists():
            shutil.rmtree(pasta)
        pasta.mkdir(parents=True, exist_ok=True)
    manifestos(spec, bp, rp)
    pt, en, itens_tex, terreno = [], [], {}, {}
    defs, sons_ent, chefes = {}, {}, []
    capa = None
    for e in spec.get("entidades", []):
        mob = checa_id(e["id"])
        ident = f"{ns}:{mob}"
        k = e.get("densidade", 2)
        ossos = modelo.com_halo(escalar(e.get("ossos") or BASES[e.get("modelo", "golem")](), k), 0.4*k)
        cores = {**PALETA, **e.get("paleta", {})}
        lado = modelo.empacotar(ossos)
        extra = {}
        tex, luz = modelo.pintar(ossos, lado, cores, extra=extra)
        gid = f"geometry.{ns}.{mob}"
        anims, ctrl, mapa, animate = animar.gerar(ns, mob, ossos, k)
        fx = efeitos.criar(ns, mob, cores["brilho"], cores["principal"])
        for nome, p in fx.items():
            grava(rp/f"particles/{mob}_{nome}.json", p)
        arquivos = sons.criar(e.get("som", "pedra"), rp/f"sounds/{ns}/{mob}", semente=len(mob))
        for evento, lista in arquivos.items():
            defs[f"{ns}.{mob}.{evento}"] = {"category": "hostile" if e.get("hostil", True) else "neutral",
                                            "sounds": [f"sounds/{ns}/{mob}/{n}" for n in lista]}
        sons_ent[ident] = {"volume": 1.0, "pitch": [0.9, 1.1],
                           "events": {ev: f"{ns}.{mob}.{ev}" for ev in ("ambient", "hurt", "death", "step")}}
        grava(rp/f"models/entity/{mob}.geo.json", modelo.geo_json(gid, ossos, lado))
        quadros = itens3d.camadas(rp, ns, mob, tex, luz, extra, grava)
        grava(rp/f"animations/{mob}.animation.json", anims)
        grava(rp/f"animation_controllers/{mob}.animation_controllers.json", ctrl)
        pref = f"controller.render.{ns}.{mob}"
        rcs = {f"{pref}_base": {"geometry": "Geometry.default", "materials": [{"*": "Material.default"}],
                                "textures": ["Texture.default"]}, **itens3d.controladores_luz(pref, quadros)}
        grava(rp/f"render_controllers/{mob}.render_controllers.json", {"format_version": "1.8.0", "render_controllers": rcs})
        grava(rp/f"entity/{mob}.entity.json", {"format_version": "1.10.0", "minecraft:client_entity": {"description": {
            "identifier": ident, "materials": {"default": "entity_alphatest", "halo": "entity_alphablend"},
            "textures": itens3d.texturas_de(ns, mob, quadros),
            "geometry": {"default": gid}, "animations": mapa,
            "scripts": {"scale": f"{e.get('escala', 1)/k:g}", "animate": animate},
            "particle_effects": {n: f"{ident}_{n}" for n in fx},
            "sound_effects": {n: f"{ns}.{mob}.{n}" for n in ("attack", "roar")},
            "render_controllers": list(rcs),
            "spawn_egg": {"base_color": cores["principal"], "overlay_color": cores["detalhe"]}}}})
        grava(bp/f"entities/{mob}.json", entidade_bp(ns, e))
        grava(fontes/f"{mob}.bbmodel", modelo.bbmodel(mob, ossos, tex, lado))
        if e.get("chefe"):
            chefes.append({"ns": ns, "mob": mob, "dano": e.get("dano", 6)})
        previas.mkdir(parents=True, exist_ok=True)
        folha = Image.new("RGBA", (1800, 600))
        for i, giro in enumerate((0, 35, 145)):
            folha.paste(modelo.renderizar(ossos, tex, giro=giro, tam=(600, 600), escala=12, brilho=luz, halo=extra["halo"]), (i*600, 0))
        grava(previas/f"{mob}.png", folha)
        pulso = modelo.quadros_brilho(luz, extra["pos"], periodo=32.0)
        for nome in ("idle", "walk", "attack", "attack2", "roar", "especial"):
            animar.gif(ossos, tex, luz, anims["animations"][f"animation.{ns}.{mob}.{nome}"], previas/f"{mob}_{nome}.gif",
                       halo=extra["halo"], pulso=pulso)
        capa = capa or modelo.renderizar(ossos, tex, giro=30, tam=(256, 256), brilho=luz, halo=extra["halo"])
        nome_pt = e.get("nome_pt") or mob.replace("_", " ").title()
        nome_en = e.get("nome_en") or nome_pt
        pt += [f"entity.{ident}.name={nome_pt}", f"item.spawn_egg.entity.{ident}.name=Ovo de {nome_pt}"]
        en += [f"entity.{ident}.name={nome_en}", f"item.spawn_egg.entity.{ident}.name={nome_en} Spawn Egg"]
    if defs:
        grava(rp/"sounds/sound_definitions.json", {"format_version": "1.20.20", "sound_definitions": defs})
        grava(rp/"sounds.json", {"entity_sounds": {"entities": sons_ent}})
        grava(rp/f"textures/particle/{ns}_fx.png", efeitos.textura())
    for it in spec.get("itens", []):
        i = checa_id(it["id"])
        if it.get("modelo"):
            chave, tex = itens3d.construir(ns, it, bp, rp, previas, fontes, grava)
            itens_tex[chave] = tex
            pt.append(f"item.{ns}:{i}.name={it['nome_pt']}")
            en.append(f"item.{ns}:{i}.name={it.get('nome_en', it['nome_pt'])}")
            continue
        grava(rp/f"textures/items/{i}.png", icone(it["pixels"], it["cores"]))
        itens_tex[f"{ns}_{i}"] = {"textures": [f"textures/items/{i}"]}
        grava(bp/f"items/{i}.json", {"format_version": "1.26.70", "minecraft:item": {
            "description": {"identifier": f"{ns}:{i}", "menu_category": {"category": "items"}},
            "components": {"minecraft:icon": f"{ns}_{i}", "minecraft:max_stack_size": it.get("pilha", 64),
                           "minecraft:display_name": {"value": f"item.{ns}:{i}.name"}}}})
        pt.append(f"item.{ns}:{i}.name={it['nome_pt']}")
        en.append(f"item.{ns}:{i}.name={it.get('nome_en', it['nome_pt'])}")
    for bl in spec.get("blocos", []):
        b = checa_id(bl["id"])
        grava(rp/f"textures/blocks/{b}.png", icone(bl["pixels"], bl["cores"]))
        terreno[f"{ns}_{b}"] = {"textures": [f"textures/blocks/{b}"]}
        grava(bp/f"blocks/{b}.json", {"format_version": "1.26.70", "minecraft:block": {
            "description": {"identifier": f"{ns}:{b}", "menu_category": {"category": "construction"}},
            "components": {"minecraft:geometry": "minecraft:geometry.full_block",
                           "minecraft:material_instances": {"*": {"texture": f"{ns}_{b}", "render_method": "opaque"}},
                           "minecraft:destructible_by_mining": {"seconds_to_destroy": bl.get("tempo_quebrar", 1.5)}}}})
        pt.append(f"tile.{ns}:{b}.name={bl['nome_pt']}")
        en.append(f"tile.{ns}:{b}.name={bl.get('nome_en', bl['nome_pt'])}")
    scripts = []
    if chefes:
        js = Path(__file__).with_name("chefe.js").read_text(encoding="utf-8")
        grava(bp/"scripts/chefe.js", js.replace("__CHEFES__", json.dumps(chefes)))
        scripts.append("chefe")
    if any(i.get("modelo") for i in spec.get("itens", [])):
        js = Path(__file__).with_name("habilidades.js").read_text(encoding="utf-8")
        grava(bp/"scripts/habilidades.js", js.replace("__NS__", ns))
        scripts.append("habilidades")
        grava(rp/f"textures/particle/{ns}_fx.png", efeitos.textura())
    if scripts:
        grava(bp/"scripts/main.js", "".join(f'import "./{x}.js";\n' for x in scripts))
        ligar_script(bp)
    else:
        m = json.loads((bp/"manifest.json").read_text(encoding="utf-8"))
        m["modules"] = [x for x in m["modules"] if x["type"] != "script"]
        m["dependencies"] = [d for d in m.get("dependencies", []) if d.get("module_name") != "@minecraft/server"]
        grava(bp/"manifest.json", m)
    if itens_tex:
        grava(rp/"textures/item_texture.json", {"resource_pack_name": ns, "texture_name": "atlas.items", "texture_data": itens_tex})
    if terreno:
        grava(rp/"textures/terrain_texture.json", {"resource_pack_name": ns, "texture_name": "atlas.terrain",
                                                  "padding": 8, "num_mip_levels": 4, "texture_data": terreno})
    for pasta in (bp, rp):
        grava(pasta/"texts/pt_BR.lang", "\n".join(pt) + "\n")
        grava(pasta/"texts/en_US.lang", "\n".join(en) + "\n")
        grava(pasta/"texts/languages.json", ["en_US", "pt_BR"])
        if capa is None:
            capa = Image.new("RGBA", (256, 256), (60, 90, 60, 255))
        grava(pasta/"pack_icon.png", capa)
    if gerar_mcaddon:
        empacotar(ns, saida)

def empacotar(ns, saida):
    with zipfile.ZipFile(saida/f"{ns}.mcaddon", "w", zipfile.ZIP_DEFLATED) as z:
        for p in ("BP", "RP"):
            for f in sorted((saida/p).rglob("*")):
                if f.is_file():
                    z.write(f, f.relative_to(saida).as_posix())

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Gera um addon Bedrock a partir de um spec.json.")
    parser.add_argument("spec", type=Path, help="arquivo spec.json")
    parser.add_argument("saida", type=Path, help="diretório de saída")
    parser.add_argument("--sem-mcaddon", action="store_true", help="não criar o arquivo .mcaddon")
    args = parser.parse_args()
    try:
        spec = json.loads(args.spec.read_text(encoding="utf-8-sig"))
    except (OSError, json.JSONDecodeError) as exc:
        raise SystemExit(f"não foi possível ler o spec: {exc}") from exc
    contar_entidades, contar_itens, contar_blocos = validar_spec(spec)
    args.saida.mkdir(parents=True, exist_ok=True)
    construir(spec, args.saida, gerar_mcaddon=not args.sem_mcaddon)
    if args.sem_mcaddon:
        print(f"OK: {args.saida} ({contar_entidades} entidades, {contar_itens} itens, {contar_blocos} blocos)")
    else:
        print(f"OK: {args.saida}/{spec['namespace']}.mcaddon "
              f"({contar_entidades} entidades, {contar_itens} itens, {contar_blocos} blocos)")
