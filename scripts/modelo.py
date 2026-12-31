"""Motor de modelos: UV automático, textura, .geo.json, .bbmodel e prévia em PNG."""
import base64, copy, io, json, math, random, uuid
from PIL import Image, ImageDraw

FACES = ("frente", "costas", "direita", "esquerda", "topo", "base")  # direita/esquerda = do mob

def cubos(ossos):
    for osso in ossos:
        for cubo in osso.get("cubos", []):
            yield osso, cubo

def regioes(u, v, w, h, d):
    """Retângulos do box UV (x, y, largura, altura) de cada face."""
    return {"direita": (u, v+d, d, h), "frente": (u+d, v+d, w, h),
            "esquerda": (u+d+w, v+d, d, h), "costas": (u+2*d+w, v+d, w, h),
            "topo": (u+d, v, w, d), "base": (u+d+w, v, w, d)}

def com_halo(ossos, folga=0.8):
    """Cubos com "halo": True ganham uma casca translúcida (brilho em volta, sem depender de shader)."""
    ossos = copy.deepcopy(ossos)
    for o in ossos:
        o["cubos"] += [{**copy.deepcopy(c), "material": "halo", "inflate": c.get("inflate", 0) + folga, "pintura": []}
                       for c in list(o.get("cubos", [])) if c.pop("halo", False)]
    return ossos

def empacotar(ossos):
    """Distribui os cubos sem sobreposição; devolve o lado da textura."""
    lista = [c for _, c in cubos(ossos)]
    for c in lista:
        if any(int(n) != n or n < 1 for n in c["tamanho"]):
            raise ValueError(f"box UV exige tamanhos inteiros >= 1: {c['tamanho']}")
    for lado in (64, 128, 256, 512, 1024):
        x = y = linha = 0
        ok = True
        for c in sorted(lista, key=lambda c: -(c["tamanho"][1] + c["tamanho"][2])):
            w, h, d = map(int, c["tamanho"])
            lw, lh = 2*(w+d), h+d
            if x + lw > lado:
                x, y, linha = 0, y + linha, 0
            if lw > lado or y + lh > lado:
                ok = False
                break
            c["uv"] = [x, y]
            x, linha = x + lw, max(linha, lh)
        if ok:
            return lado
    raise ValueError("modelo grande demais para textura 1024x1024")

def empacotar_fino(ossos):
    """Como empacotar, mas arredonda para cima os tamanhos fracionários das camadas finas."""
    for _, c in cubos(ossos):
        c["tamanho"] = [math.ceil(v) for v in c["tamanho"]]
    return empacotar(ossos)

def rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))

def cantos_bb(c):
    """Cantos (sup-esq, sup-dir, inf-esq) de cada face, no espaço do Blockbench."""
    de, ate, i = _bb_caixa(c)
    (x0, y0, z0), (x1, y1, z1) = [de[k]-i for k in range(3)], [ate[k]+i for k in range(3)]
    return {"frente": ((x1,y1,z0), (x0,y1,z0), (x1,y0,z0)), "costas": ((x0,y1,z1), (x1,y1,z1), (x0,y0,z1)),
            "direita": ((x1,y1,z1), (x1,y1,z0), (x1,y0,z1)), "esquerda": ((x0,y1,z0), (x0,y1,z1), (x0,y0,z0)),
            "topo": ((x1,y1,z1), (x0,y1,z1), (x1,y1,z0)), "base": ((x1,y0,z0), (x0,y0,z0), (x1,y0,z1))}

# (metal, rugosidade) por material, para o MERS do Vibrant Visuals
PBR = {"metal": (210, 70), "placa": (180, 95), "circuito": (170, 90), "cristal": (60, 25), "energia": (0, 40),
       "brilho": (0, 40), "brasa": (0, 200), "pedra": (0, 225), "musgo": (0, 240), "pelo": (0, 235),
       "madeira": (0, 200), "osso": (0, 160), "liso": (0, 180)}

def pintar(ossos, lado, paleta, semente=7, extra=None):
    """Devolve (textura, camada_de_brilho). Se extra for um dict, preenche "halo", "mers" e "pos"."""
    from materiais import texel
    img = Image.new("RGBA", (lado, lado), (0, 0, 0, 0))
    brilho = img.copy()
    halo, mers, pos = img.copy(), img.copy(), {}
    cor = lambda nome: rgb(paleta.get(nome, nome))
    caixas = []
    for _, c in cubos(ossos):
        if not c.get("rotacao") and c.get("material") != "halo":
            de, ate, i = _bb_caixa(c)
            caixas.append((c, [v-i for v in de], [v+i for v in ate]))
    normais = {"frente": (0,0,-1), "costas": (0,0,1), "direita": (1,0,0), "esquerda": (-1,0,0), "topo": (0,1,0), "base": (0,-1,0)}
    luz = {"topo": 1.14, "frente": 1.0, "direita": 0.9, "esquerda": 0.9, "costas": 0.84, "base": 0.68}
    alto = max(c["origem"][1] + c["tamanho"][1] for _, c in cubos(ossos))
    for _, c in cubos(ossos):
        cantos = cantos_bb(c)
        for face, (x0, y0, fw, fh) in regioes(*c["uv"], *map(int, c["tamanho"])).items():
            tl, tr, bl = cantos[face]
            n = normais[face]
            if c.get("material") == "halo":  # véu suave, mais forte no centro da face
                tom = cor(c.get("cor", "brilho"))
                for y in range(fh):
                    for x in range(fw):
                        t = (1 - abs((x+.5)/fw - .5)*2)*(1 - abs((y+.5)/fh - .5)*2)
                        halo.putpixel((x0+x, y0+y), tom + (int(22 + 50*t**.5),))
                continue
            for y in range(fh):
                for x in range(fw):
                    p = [tl[k] + (tr[k]-tl[k])*(x+.5)/fw + (bl[k]-tl[k])*(y+.5)/fh for k in range(3)]
                    base, emite = texel(c.get("material", "liso"), cor(c.get("cor", "#888888")),
                                        cor(c.get("cor2", c.get("cor", "#888888"))), p, x, y, fw, fh, semente)
                    f = 1.0
                    if not emite:
                        f = luz[face] * (0.86 + 0.2*max(0, min(1, p[1]/alto)))
                        borda = min(x, y, fw-1-x, fh-1-y) if fw > 2 and fh > 2 else 9
                        f *= 0.82 if borda == 0 else 1.0
                        if fh > 3 and fw > 3:  # chanfro: luz em cima/esquerda, sombra embaixo/direita
                            if y == 0 or (x == 0 and face not in ("topo", "base")):
                                f *= 1.42 if y == 0 else 1.2
                            elif y == fh-1 or x == fw-1:
                                f *= 0.85
                        for raio, peso in ((0.6, 0.72), (2.2, 0.88)):  # oclusão de contato
                            q = [p[k] + n[k]*raio for k in range(3)]
                            if any(o is not c and all(a[k] < q[k] < b[k] for k in range(3)) for o, a, b in caixas):
                                f *= peso
                                break
                    cor_f = [v*f for v in base]
                    if not emite:  # sombras frias, luzes quentes (rampa de pixel art)
                        alvo, t = ((36, 28, 72), (1-f)*.42) if f < 1 else ((255, 236, 180), (f-1)*.55)
                        cor_f = [a + (b-a)*max(0, min(1, t)) for a, b in zip(cor_f, alvo)]
                    px = tuple(max(0, min(255, int(v))) for v in cor_f) + (255,)
                    img.putpixel((x0+x, y0+y), px)
                    metal, rug = PBR.get(c.get("material", "liso"), (0, 180))
                    mers.putpixel((x0+x, y0+y), (0, 230, 40, 0) if emite else (metal, 0, rug, 0))
                    if emite:
                        brilho.putpixel((x0+x, y0+y), px)
                        pos[(x0+x, y0+y)] = p
            for pt in c.get("pintura", []):
                if pt["face"] != face:
                    continue
                for y in range(pt["y"], min(fh, pt["y"] + pt.get("h", 1))):
                    for x in range(pt["x"], min(fw, pt["x"] + pt.get("w", 1))):
                        px = cor(pt["cor"]) + (255,)
                        img.putpixel((x0+x, y0+y), px)
                        brilho.putpixel((x0+x, y0+y), px if pt.get("brilha") else (0, 0, 0, 0))
                        if pt.get("brilha"):
                            mers.putpixel((x0+x, y0+y), (0, 255, 40, 0))
                            pos[(x0+x, y0+y)] = [(tl[k]+tr[k]+bl[k])/3 for k in range(3)]
    if extra is not None:
        extra.update(halo=halo, mers=mers, pos=pos)
    return img, brilho

def quadros_brilho(brilho, pos, n=8, periodo=16.0):
    """Flipbook da camada de brilho: um pulso de energia sobe pelo modelo."""
    quadros = []
    for f in range(n):
        q = brilho.copy()
        for xy, p in pos.items():
            r, g, b, a = brilho.getpixel(xy)
            if not a:
                continue
            onda = max(0, math.cos(2*math.pi*((p[1] + p[2]*.35)/periodo - f/n)))**6
            base = [v*(0.82 + 0.18*onda) for v in (r, g, b)]
            q.putpixel(xy, tuple(int(v + (255-v)*onda*0.7) for v in base) + (a,))
        quadros.append(q)
    return quadros

def geo_item(ident, ossos, lado):
    """Geometria de attachable: coordenadas finas (2 por unidade), UV por face, presa à mão.
    Referencial do exemplo oficial da Microsoft (Using Attachables): pivot [0,19,-6], rotação 125."""
    conv = lambda p: [p[0]/2, 12 + p[1]/2, -6.5 + p[2]/2]
    nomes = {"frente": "north", "costas": "south", "direita": "west", "esquerda": "east", "topo": "up", "base": "down"}
    bones = [{"name": "item", "pivot": [0, 19, -6], "rotation": [125, 0, 0],
              "binding": "q.item_slot_to_bone_name(context.item_slot)"}]
    for o in ossos:
        cs = []
        for c in o.get("cubos", []):
            uv = {}
            for face, (x, y, w, h) in regioes(*c["uv"], *map(int, c["tamanho"])).items():
                uv[nomes[face]] = ({"uv": [x+w, y+h], "uv_size": [-w, -h]} if face in ("topo", "base")
                                   else {"uv": [x, y], "uv_size": [w, h]})
            j = {"origin": conv(c["origem"]), "size": [v/2 for v in c["tamanho"]], "uv": uv}
            if c.get("rotacao"):
                j["rotation"] = c["rotacao"]
                j["pivot"] = conv(c.get("pivo", [c["origem"][i] + c["tamanho"][i]/2 for i in range(3)]))
            cs.append(j)
        bones.append({"name": o["nome"], "parent": o.get("pai") or "item", "pivot": conv(o.get("pivo", [0, 0, 0])), "cubes": cs})
    return {"format_version": "1.16.0", "minecraft:geometry": [{"description": {
        "identifier": ident, "texture_width": lado, "texture_height": lado, "visible_bounds_width": 4,
        "visible_bounds_height": 4, "visible_bounds_offset": [0, 1, 0]}, "bones": bones}]}

def geo_json(ident, ossos, lado):
    bones = []
    topo = max(c["origem"][1] + c["tamanho"][1] for _, c in cubos(ossos))
    meia = max(max(abs(c["origem"][i]), abs(c["origem"][i] + c["tamanho"][i]))
               for _, c in cubos(ossos) for i in (0, 2))
    for o in ossos:
        b = {"name": o["nome"], "pivot": o.get("pivo", [0, 0, 0])}
        if o.get("pai"):
            b["parent"] = o["pai"]
        if o.get("rotacao"):
            b["rotation"] = o["rotacao"]
        cs = []
        for c in o.get("cubos", []):
            j = {"origin": c["origem"], "size": c["tamanho"], "uv": c["uv"]}
            if c.get("inflate"):
                j["inflate"] = c["inflate"]
            if c.get("rotacao"):
                j["rotation"] = c["rotacao"]
                j["pivot"] = c.get("pivo", [c["origem"][i] + c["tamanho"][i]/2 for i in range(3)])
            cs.append(j)
        if cs:
            b["cubes"] = cs
        if o.get("localizadores"):
            b["locators"] = o["localizadores"]
        bones.append(b)
    return {"format_version": "1.12.0", "minecraft:geometry": [{
        "description": {"identifier": ident, "texture_width": lado, "texture_height": lado,
                        "visible_bounds_width": math.ceil(meia/8) + 1,
                        "visible_bounds_height": math.ceil(topo/16) + 1,
                        "visible_bounds_offset": [0, round(topo/32, 2), 0]},
        "bones": bones}]}

# ---- Blockbench usa o eixo X espelhado em relação ao .geo.json ----
def _bb_caixa(c):
    (x, y, z), (w, h, d), i = c["origem"], c["tamanho"], c.get("inflate", 0)
    return [-(x+w), y, z], [-x, y+h, z+d], i

def _bb_rot(r):
    return [-r[0], -r[1], r[2]]

def _bb_piv(p):
    return [-p[0], p[1], p[2]]

def bbmodel(nome, ossos, textura, lado):
    elementos, grupos = [], {}
    for o in ossos:
        g = {"name": o["nome"], "origin": _bb_piv(o.get("pivo", [0, 0, 0])), "uuid": str(uuid.uuid4()),
             "rotation": _bb_rot(o.get("rotacao", [0, 0, 0])), "export": True, "isOpen": True, "children": []}
        grupos[o["nome"]] = g
        for n, c in enumerate(o.get("cubos", [])):
            de, ate, inf = _bb_caixa(c)
            w, h, d = map(int, c["tamanho"])
            u, v = c["uv"]
            uvs = {"north": [d, d, d+w, d+h], "east": [0, d, d, d+h], "south": [2*d+w, d, 2*d+2*w, d+h],
                   "west": [d+w, d, 2*d+w, d+h], "up": [d+w, d, d, 0], "down": [d+2*w, 0, d+w, d]}
            e = {"name": f"{o['nome']}_{n}", "type": "cube", "uuid": str(uuid.uuid4()), "box_uv": True,
                 "from": de, "to": ate, "uv_offset": [u, v], "inflate": inf, "autouv": 0,
                 "origin": _bb_piv(c.get("pivo", [c["origem"][i] + c["tamanho"][i]/2 for i in range(3)])),
                 "rotation": _bb_rot(c.get("rotacao", [0, 0, 0])),
                 "faces": {f: {"uv": [a+u, b+v, x+u, y+v], "texture": 0} for f, (a, b, x, y) in uvs.items()}}
            elementos.append(e)
            g["children"].append(e["uuid"])
    raiz = []
    for o in ossos:
        (grupos[o["pai"]]["children"] if o.get("pai") else raiz).append(grupos[o["nome"]])
    buf = io.BytesIO()
    textura.save(buf, "PNG")
    return {"meta": {"format_version": "4.10", "model_format": "bedrock", "box_uv": True},
            "name": nome, "model_identifier": nome, "resolution": {"width": lado, "height": lado},
            "elements": elementos, "outliner": raiz,
            "textures": [{"name": nome + ".png", "id": "0", "uuid": str(uuid.uuid4()),
                          "width": lado, "height": lado, "uv_width": lado, "uv_height": lado,
                          "source": "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()}]}

# ---- Renderizador de prévia (ortográfico, ordenado por profundidade) ----
def _girar(p, rot, piv):
    x, y, z = (p[i] - piv[i] for i in range(3))
    rx, ry, rz = map(math.radians, rot)
    y, z = y*math.cos(rx) - z*math.sin(rx), y*math.sin(rx) + z*math.cos(rx)
    x, z = x*math.cos(ry) + z*math.sin(ry), -x*math.sin(ry) + z*math.cos(ry)
    x, y = x*math.cos(rz) - y*math.sin(rz), x*math.sin(rz) + y*math.cos(rz)
    return (x + piv[0], y + piv[1], z + piv[2])

def renderizar(ossos, textura, giro=30, inclinacao=18, pose=None, escala=8, tam=(420, 420), brilho=None, fixo=None, fundo=(44, 48, 58, 255), halo=None):
    """giro=0 é a frente. pose = {osso: {"rotation"|"position"|"scale": [x,y,z]}} (convenção Bedrock).
    fixo = dict vazio reutilizado entre quadros para a câmera não pular."""
    pose = pose or {}
    por_nome = {o["nome"]: o for o in ossos}
    quads = []
    for osso, c in cubos(ossos):
        cantos = cantos_bb(c)

        def mundo(p):
            if c.get("rotacao"):
                p = _girar(p, _bb_rot(c["rotacao"]), _bb_piv(c.get("pivo", [c["origem"][k] + c["tamanho"][k]/2 for k in range(3)])))
            o = osso
            while o:
                an = pose.get(o["nome"], {})
                piv = _bb_piv(o.get("pivo", [0, 0, 0]))
                if "scale" in an:
                    p = tuple(piv[k] + (p[k]-piv[k])*an["scale"][k] for k in range(3))
                rot = [a + b for a, b in zip(o.get("rotacao", [0, 0, 0]), an.get("rotation", [0, 0, 0]))]
                p = _girar(p, _bb_rot(rot), piv)
                if "position" in an:
                    p = tuple(a + b for a, b in zip(p, _bb_piv(an["position"])))
                o = por_nome.get(o.get("pai"))
            p = _girar(p, (0, 180 + giro, 0), (0, 0, 0))
            return _girar(p, (inclinacao, 0, 0), (0, 0, 0))

        for face, (fx, fy, fw, fh) in regioes(*c["uv"], *map(int, c["tamanho"])).items():
            tl, tr, bl = (mundo(p) for p in cantos[face])
            du = [tr[k] - tl[k] for k in range(3)]
            dv = [bl[k] - tl[k] for k in range(3)]
            if dv[0]*du[1] - dv[1]*du[0] <= 1e-6:  # face virada para trás
                continue
            for ty in range(fh):
                for tx in range(fw):
                    cor = textura.getpixel((fx+tx, fy+ty))
                    if cor[3] == 0 and halo is not None:
                        cor = halo.getpixel((fx+tx, fy+ty))
                    if cor[3] == 0:
                        continue
                    if brilho is not None and brilho.getpixel((fx+tx, fy+ty))[3]:
                        cor = brilho.getpixel((fx+tx, fy+ty))
                    q = [[tl[k] + du[k]*s/fw + dv[k]*t/fh for k in range(3)]
                         for s, t in ((tx, ty), (tx+1, ty), (tx+1, ty+1), (tx, ty+1))]
                    quads.append((sum(p[2] for p in q)/4, [(p[0], p[1]) for p in q], cor))
    xs = [p[0] for _, q, _ in quads for p in q]
    ys = [p[1] for _, q, _ in quads for p in q]
    cx, cy = (min(xs) + max(xs))/2, (min(ys) + max(ys))/2
    escala = min(escala, (tam[0]-40)/max(1, max(xs)-min(xs)), (tam[1]-40)/max(1, max(ys)-min(ys)))
    if fixo is not None:
        cx, cy, escala = fixo.setdefault("cam", (cx, cy, escala*0.74))
    img = Image.new("RGBA", tam, fundo)
    if halo is not None:
        img = img.convert("RGB")
    dr = ImageDraw.Draw(img, "RGBA" if halo is not None else None)
    for _, q, cor in sorted(quads, key=lambda t: t[0]):
        dr.polygon([(tam[0]/2 + (x-cx)*escala, tam[1]/2 - (y-cy)*escala) for x, y in q], fill=cor,
                   outline=cor if cor[3] == 255 else None)
    img = img.convert("RGBA")
    return img
