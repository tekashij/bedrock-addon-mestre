"""Motor de itens 3D: modelo, textura, brilho, ícone renderizado, attachable, comportamento e efeitos.
Coordenadas finas (2 = 1 unidade): pegada em y=0, lâmina para +Y, fina em X, larga em Z."""
import math
from PIL import Image, ImageFilter
import efeitos, modelo
from modelos_base import B, C

def _cabo(comp=18, y=-8, mat="metal", cor="cabo"):
    cs = [C((-1, y, -1), (2, comp, 2), cor, mat)]
    cs += [C((-1.5, y+i, -1.5), (3, 1, 3), "couro") for i in range(3, 12, 3)]
    cs += [C((-1.5, y+i+1, -1.5), (3, 1, 3), "brilho", "energia") for i in (12, 18) if i < comp]
    cs += [C((-2, y-3, -2), (4, 3, 4), "metal", "metal"), C((-1, y-6, -1), (2, 3, 2), "brilho", "cristal", halo=True)]
    return cs

def _asa(y, lado, cor="metal"):
    """Guarda em asa: três segmentos que sobem curvando para fora."""
    z = lambda a, c: a if lado > 0 else -a-c
    return [C((-2, y, z(2, 6)), (4, 3, 6), cor, "placa", rotacao=[-18*lado, 0, 0], pivo=[0, y, 2*lado]),
            C((-1, y+3, z(7, 4)), (2, 3, 4), "ouro", "metal", rotacao=[-36*lado, 0, 0], pivo=[0, y+3, 7*lado]),
            C((-1, y+6, z(9, 2)), (2, 5, 2), "brilho", "cristal", rotacao=[-20*lado, 0, 0], pivo=[0, y+6, 9*lado], halo=True)]

def espada():
    """Lâmina de energia com espinha metálica, guarda em asas e estilhaços flutuantes."""
    cs = _cabo(15, -7, "liso", "couro")
    cs += _asa(8, 1) + _asa(8, -1)
    cs += [C((-3, 8, -3), (6, 5, 6), "metal", "placa"), C((-4, 9, -1), (8, 3, 2), "brilho", "energia", halo=True),
           C((-1, 13, -3), (2, 30, 6), "lamina", "placa"), C((-1.5, 14, -1), (3, 33, 2), "brilho", "energia", halo=True),
           C((-1, 13, -5), (2, 24, 2), "fio", "metal"), C((-1, 13, 3), (2, 24, 2), "fio", "metal"),
           C((-1, 37, -4), (2, 7, 2), "fio", "metal", rotacao=[14, 0, 0], pivo=[0, 37, -3]),
           C((-1, 37, 2), (2, 7, 2), "fio", "metal", rotacao=[-14, 0, 0], pivo=[0, 37, 3]),
           C((-1, 43, -2), (2, 6, 4), "lamina", "metal"), C((-1, 47, -1), (2, 6, 2), "fio", "metal"),
           C((-1, 53, -1), (2, 4, 2), "brilho", "cristal", halo=True)]
    orbita = B("orbita", "corpo", (0, 22, 0), C((-1, 19, -10), (2, 5, 2), "brilho", "cristal", halo=True),
               C((-1, 25, 8), (2, 4, 2), "brilho", "cristal", halo=True), C((5, 28, -1), (2, 3, 2), "brilho", "cristal"),
               C((-7, 16, -1), (2, 3, 2), "brilho", "cristal"))
    return [B("corpo", None, (0, 0, 0), *cs), orbita]

def machado():
    """Machado de duas luas com fio de plasma e reator central."""
    cs = _cabo(36, -8)
    cs += [C((-2.5, 19, -3), (5, 12, 6), "metal", "placa"), C((-3, 22, -2), (6, 6, 4), "brilho", "energia", halo=True),
           C((-1, 31, -1), (2, 4, 2), "metal", "metal"), C((-1, 35, -1), (2, 6, 2), "brilho", "cristal", halo=True)]
    for s, alt in ((-1, 1), (1, 0)):
        z = lambda a, c: a if s > 0 else -a-c
        g = 2 if alt else 0
        cs += [C((-1, 21-g//2, z(3, 4)), (2, 8+g, 4), "lamina", "placa"),
               C((-1, 18-g, z(7, 3)), (2, 14+g*2, 3), "lamina", "placa"),
               C((-1, 16-g, z(10, 2)), (2, 18+g*2, 2), "fio", "metal"),
               C((-.5, 17-g, z(12, 1)), (1, 16+g*2, 1), "brilho", "energia", halo=True),
               C((-1, 33+g, z(6, 5)), (2, 2, 5), "fio", "metal", rotacao=[-20*s, 0, 0], pivo=[0, 34+g, 6*s]),
               C((-1, 15-g, z(6, 5)), (2, 2, 5), "fio", "metal", rotacao=[20*s, 0, 0], pivo=[0, 16-g, 6*s])]
    return [B("corpo", None, (0, 0, 0), *cs)]

def martelo():
    """Martelo-reator: cabeça blindada, faces de energia e anel giratório."""
    cs = _cabo(34, -8)
    cs += [C((-5, 24, -8), (10, 11, 16), "metal", "circuito", cor2="brilho"),
           C((-6, 23, -12), (12, 13, 4), "lamina", "placa"), C((-6, 23, 8), (12, 13, 4), "lamina", "placa"),
           C((-4, 25, -13), (8, 9, 1), "brilho", "energia", halo=True), C((-4, 25, 12), (8, 9, 1), "brilho", "energia", halo=True),
           C((-7, 34, -12), (14, 3, 4), "ouro", "metal"), C((-7, 34, 8), (14, 3, 4), "ouro", "metal"),
           C((-7, 22, -12), (14, 2, 4), "ouro", "metal"), C((-7, 22, 8), (14, 2, 4), "ouro", "metal"),
           C((-2, 20, -2), (4, 4, 4), "ouro", "metal"), C((-1, 35, -1), (2, 5, 2), "brilho", "cristal", halo=True)]
    nucleo = B("nucleo", "corpo", (0, 30, 0), C((-6, 27, -3), (12, 6, 6), "brilho", "cristal", halo=True))
    anel = B("anel", "corpo", (0, 30, 0), *[C((-1, 40, -3), (2, 1, 6), "brilho", "energia", rotacao=[i*45, 0, 0],
                                             pivo=[0, 30, 0]) for i in range(8)])
    return [B("corpo", None, (0, 0, 0), *cs), nucleo, anel]

def cajado():
    """Cajado astral: garras, cristal grande e dois anéis que giram em eixos diferentes."""
    cs = _cabo(34, -8)
    cs += [C((-2, 25, -2), (4, 4, 4), "ouro", "metal")]
    for s in (-1, 1):
        z = lambda a, c: a if s > 0 else -a-c
        cs += [C((-1, 28, z(1, 5)), (2, 2, 5), "ouro", "metal", rotacao=[-28*s, 0, 0], pivo=[0, 29, 1*s]),
               C((-1, 30, z(5, 2)), (2, 9, 2), "ouro", "metal"),
               C((-1, 38, z(3, 2)), (2, 5, 2), "lamina", "metal", rotacao=[24*s, 0, 0], pivo=[0, 38, 4*s])]
    nucleo = B("nucleo", "corpo", (0, 36, 0), C((-3, 33, -3), (6, 6, 6), "brilho", "cristal", rotacao=[0, 45, 0], halo=True),
               C((-2, 39, -2), (4, 3, 4), "brilho", "cristal", rotacao=[0, 45, 0]),
               C((-2, 30, -2), (4, 3, 4), "brilho", "cristal", rotacao=[0, 45, 0]))
    anel = B("anel", "corpo", (0, 36, 0), *[C((-.5, 47, -3), (1, 1, 6), "brilho", "energia", rotacao=[i*45, 0, 0],
                                             pivo=[0, 36, 0]) for i in range(8)])
    orbita = B("orbita", "corpo", (0, 36, 0), C((-1, 35, -14), (2, 4, 2), "brilho", "cristal", halo=True),
               C((-1, 31, 12), (2, 4, 2), "brilho", "cristal", halo=True), C((11, 37, -1), (2, 3, 2), "brilho", "cristal"),
               C((-13, 33, -1), (2, 3, 2), "brilho", "cristal"))
    return [B("corpo", None, (0, 0, 0), *cs), nucleo, anel, orbita]

def foice():
    """Foice do vazio: lâmina larga em arco, contrapeso em garra e fio de energia."""
    cs = _cabo(48, -8)
    cs += [C((-2, 35, -3), (4, 8, 7), "metal", "placa"), C((-2.5, 37, -1.5), (5, 4, 4), "brilho", "energia", halo=True),
           C((-1, 43, -1), (2, 7, 2), "brilho", "cristal", halo=True), C((-1, 37, 4), (2, 4, 7), "lamina", "metal"),
           C((-1, 35, 10), (2, 3, 5), "fio", "metal", rotacao=[35, 0, 0], pivo=[0, 37, 11])]
    y, z = 40.0, -3.0
    n = 12
    for i in range(n):
        ang, comp, alt = -10 + i*9.5, 4, round(10 - i*0.72)
        rot = {"rotacao": [-ang, 0, 0], "pivo": [0, y, z]}
        cs += [C((-1, y-alt/2, z-comp-.5), (2, alt, comp+1), "lamina", "metal", **rot),
               C((-.5, y-alt/2-1, z-comp-.5), (1, 2, comp+1), "brilho", "energia", halo=i % 2 == 0, **rot),
               C((-1, y+alt/2-.6, z-comp-.5), (2, 1, comp+1), "fio", "liso", inflate=0.08, **rot)]
        r = math.radians(ang)
        y, z = round(y - comp*math.sin(r), 2), round(z - comp*math.cos(r), 2)
    return [B("corpo", None, (0, 0, 0), *cs)]

TIPOS = {  # modelo, dano, durabilidade, encantamento, habilidade, recarga em segundos
    "espada": (espada, 9, 1800, "sword", "onda", 5), "machado": (machado, 10, 1700, "axe", "investida", 6),
    "martelo": (martelo, 12, 2000, "sword", "terremoto", 8), "cajado": (cajado, 4, 900, "sword", "raio", 3),
    "foice": (foice, 11, 1600, "sword", "onda", 6)}
PALETA = {"lamina": "#3d4663", "fio": "#cfe6ff", "metal": "#2b3045", "ouro": "#e0a93c", "cabo": "#272b3d",
          "couro": "#1b1a26", "brilho": "#2ee8ff"}

def animacao_partes(nomes, k=1):
    """Movimento contínuo das peças mágicas (itens e mobs)."""
    a = {}
    for n in nomes:
        if n.startswith("orbita"):
            a[n] = {"rotation": [0, "q.life_time*110", 0], "position": [0, f"math.sin(q.life_time*140)*{0.5*k}", 0]}
        elif n.startswith("nucleo"):
            a[n] = {"rotation": [0, "q.life_time*-90", 0], "scale": "1.0 + math.sin(q.life_time*240)*0.1"}
        elif n.startswith("anel"):
            a[n] = {"rotation": ["q.life_time*75", 0, 0]}
        elif n.startswith("flutua"):
            fase = 0 if n.endswith("_r") else 180
            a[n] = {"position": [0, f"math.sin(q.life_time*120+{fase})*{1.1*k}", 0],
                    "rotation": [0, f"math.sin(q.life_time*60+{fase})*14", 0]}
    return a

def icone(ossos, tex, luz, lado=64, aura=(46, 232, 255)):
    grande = modelo.renderizar(ossos, tex, giro=90, inclinacao=0, tam=(640, 640), escala=60, brilho=luz, fundo=(0, 0, 0, 0))
    grande = grande.rotate(-45, resample=Image.NEAREST, expand=True)
    grande = grande.crop(grande.getbbox())
    m = max(grande.size)
    quadro = Image.new("RGBA", (m, m), (0, 0, 0, 0))
    quadro.paste(grande, ((m-grande.width)//2, (m-grande.height)//2))
    p = quadro.resize((lado-10, lado-10), Image.BOX)
    p.putalpha(p.getchannel("A").point(lambda a: 255 if a > 70 else 0))
    saida = Image.new("RGBA", (lado, lado), (0, 0, 0, 0))
    saida.paste(p, (5, 5), p)
    base = saida.copy()
    for y in range(lado):  # contorno escuro
        for x in range(lado):
            if not base.getpixel((x, y))[3] and any(0 <= x+a < lado and 0 <= y+b < lado and base.getpixel((x+a, y+b))[3]
                                                    for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                saida.putpixel((x, y), (14, 10, 26, 255))
    luzes = Image.new("L", (lado, lado), 0)  # aura em volta das partes luminosas
    for y in range(1, lado-1):
        for x in range(1, lado-1):
            r, g, b, a = base.getpixel((x, y))
            if a and sum((u-v)**2 for u, v in zip((r, g, b), aura)) < 130**2:
                luzes.putpixel((x, y), 255)
    halo = luzes.filter(ImageFilter.GaussianBlur(lado/28))
    for y in range(lado):
        for x in range(lado):
            if saida.getpixel((x, y))[3] in (0,) and halo.getpixel((x, y)) > 8:
                saida.putpixel((x, y), tuple(aura) + (min(150, halo.getpixel((x, y))*2),))
    return saida

N_QUADROS = 8

def camadas(rp, ns, nome, tex, luz, extra, grava):
    """Grava textura, halo, flipbook de brilho e os texture_set/MERS do Vibrant Visuals."""
    pasta = rp/f"textures/entity/{ns}"
    quadros = modelo.quadros_brilho(luz, extra["pos"], N_QUADROS, periodo=32.0)
    def com_pbr(n, img, mers):
        grava(pasta/f"{n}.png", img)
        grava(pasta/f"{n}_mers.png", mers)
        grava(pasta/f"{n}.texture_set.json", {"format_version": "1.21.30", "minecraft:texture_set": {
            "color": n, "metalness_emissive_roughness_subsurface": f"{n}_mers"}})
    com_pbr(nome, tex, extra["mers"])
    for i, q in enumerate(quadros):
        com_pbr(f"{nome}_brilho{i}", q, extra["mers"])
    grava(pasta/f"{nome}_halo.png", extra["halo"])
    return len(quadros)

def texturas_de(ns, nome, quadros):
    base = f"textures/entity/{ns}/{nome}"
    return {"default": base, "halo": base + "_halo", **{f"glow{i}": f"{base}_brilho{i}" for i in range(quadros)}}

def controladores_luz(pref, quadros):
    """Camada de energia animada (flipbook) e camada de halo translúcido."""
    return {f"{pref}_brilho": {"arrays": {"textures": {"Array.brilho": [f"Texture.glow{i}" for i in range(quadros)]}},
                               "geometry": "Geometry.default", "materials": [{"*": "Material.default"}],
                               "textures": [f"Array.brilho[math.mod(math.floor(q.life_time*10), {quadros})]"],
                               "ignore_lighting": True},
            f"{pref}_halo": {"geometry": "Geometry.default", "materials": [{"*": "Material.halo"}],
                             "textures": ["Texture.halo"], "ignore_lighting": True}}

def construir(ns, it, bp, rp, previas, fontes, grava):
    nome, tipo = it["id"], it["modelo"]
    fab, dano, dur, enc, hab, cd = TIPOS[tipo]
    ident = f"{ns}:{nome}"
    ossos = modelo.com_halo(it.get("ossos") or fab(), 0.6)
    cores = {**PALETA, "osso": "#d8cfae", "olhos": "#ffffff", **it.get("paleta", {})}
    lado = modelo.empacotar_fino(ossos)
    extra = {}
    tex, luz = modelo.pintar(ossos, lado, cores, extra=extra)
    quadros = camadas(rp, ns, nome, tex, luz, extra, grava)
    grava(rp/f"textures/items/{nome}.png", icone(ossos, tex, luz, aura=modelo.rgb(cores["brilho"])))
    grava(rp/f"models/entity/{nome}.geo.json", modelo.geo_item(f"geometry.{ns}.{nome}", ossos, lado))
    anim = animacao_partes([o["nome"] for o in ossos]) or {"item": {"scale": "1.0"}}
    grava(rp/f"animations/{nome}.animation.json", {"format_version": "1.8.0", "animations": {
        f"animation.{ns}.{nome}.idle": {"loop": True, "bones": anim}}})
    pref = f"controller.render.{ns}.{nome}"
    rcs = {pref: {"geometry": "Geometry.default",
                  "materials": [{"*": "v.is_enchanted ? Material.enchanted : Material.default"}],
                  "textures": ["Texture.default", "Texture.enchanted"]}, **controladores_luz(pref, quadros)}
    grava(rp/f"render_controllers/{nome}.render_controllers.json", {"format_version": "1.8.0", "render_controllers": rcs})
    grava(rp/f"attachables/{nome}.json", {"format_version": "1.20.30", "minecraft:attachable": {"description": {
        "identifier": ident, "materials": {"default": "entity_alphatest", "enchanted": "entity_alphatest_glint",
                                           "halo": "entity_alphablend"},
        "textures": {**texturas_de(ns, nome, quadros), "enchanted": "textures/misc/enchanted_item_glint"},
        "geometry": {"default": f"geometry.{ns}.{nome}"}, "animations": {"idle": f"animation.{ns}.{nome}.idle"},
        "scripts": {"animate": ["idle"]}, "render_controllers": list(rcs)}}})
    dano = it.get("dano", dano)
    grava(bp/f"items/{nome}.json", {"format_version": "1.26.70", "minecraft:item": {
        "description": {"identifier": ident, "menu_category": {"category": "equipment"}},
        "components": {"minecraft:icon": f"{ns}_{nome}", "minecraft:display_name": {"value": f"item.{ident}.name"},
                       "minecraft:max_stack_size": 1, "minecraft:hand_equipped": True, "minecraft:damage": dano,
                       "minecraft:durability": {"max_durability": it.get("durabilidade", dur)},
                       "minecraft:enchantable": {"slot": enc, "value": 18},
                       "minecraft:cooldown": {"category": f"{ns}_{nome}", "duration": it.get("recarga", cd)},
                       f"{ns}:habilidade": {"tipo": it.get("habilidade", hab), "dano": dano, "fx": ident}}}})
    lingote = it.get("ingrediente", "minecraft:netherite_ingot" if tipo == "martelo" else "minecraft:diamond")
    formas = {"foice": ["XXX", "  S", " S "], "espada": [" X ", " X ", " S "], "machado": ["XX ", "XS ", " S "], "martelo": ["XXX", "XSX", " S "], "cajado": [" X ", " S ", " S "]}
    grava(bp/f"recipes/{nome}.json", {"format_version": "1.26.70", "minecraft:recipe_shaped": {
        "description": {"identifier": ident}, "tags": ["crafting_table"], "pattern": formas[tipo],
        "key": {"X": {"item": lingote}, "S": {"item": "minecraft:stick"}},
        "unlock": [{"item": lingote}], "result": {"item": ident}}})
    cor, lasca = cores["brilho"], cores["lamina"]
    p = f"{ident}_"
    fx = {"spark": efeitos.particula(p+"spark", ns, celula=1, cor=cor, n=16, vida=.5, tam=.12, vel=4, gravidade=6, raio=.2, aditivo=True),
          "trail": efeitos.particula(p+"trail", ns, celula=0, cor=cor, n=10, vida=.6, tam=.2, vel=.5, raio=.25, aditivo=True),
          "ring": efeitos.anel(p+"ring", ns, cor, 4), "smoke": efeitos.fumaca(p+"smoke", ns, lasca),
          "flash": efeitos.clarao(p+"flash", ns, cor, 2.2), "beam": efeitos.coluna(p+"beam", ns, cor),
          "streak": efeitos.riscos(p+"streak", ns, cor, 20)}
    for k, v in fx.items():
        grava(rp/f"particles/{nome}_{k}.json", v)
    previas.mkdir(parents=True, exist_ok=True)
    folha = Image.new("RGBA", (1200, 600), (44, 48, 58, 255))
    for i, giro in enumerate((90, 50)):
        folha.paste(modelo.renderizar(ossos, tex, giro=giro, inclinacao=6, tam=(400, 600), escala=14, brilho=luz, halo=extra["halo"]), (i*400, 0))
    ic = Image.open(rp/f"textures/items/{nome}.png").convert("RGBA").resize((320, 320), Image.NEAREST)
    folha.paste(ic, (840, 140), ic)
    grava(previas/f"{nome}.png", folha)
    grava(fontes/f"{nome}.bbmodel", modelo.bbmodel(nome, ossos, tex, lado))
    return f"{ns}_{nome}", {"textures": [f"textures/items/{nome}"]}
