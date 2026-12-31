"""Modelos detalhados em unidades normais (16 = 1 bloco). O motor multiplica pela densidade."""
import copy

def C(o, t, cor, mat="liso", **kw):
    return {"origem": list(o), "tamanho": list(t), "cor": cor, "material": mat, **kw}

def B(nome, pai, pivo, *cubos, **kw):
    return {"nome": nome, "pai": pai, "pivo": list(pivo), "cubos": list(cubos), **kw}

def cristal(x, y, z, alt, larg=3, cor="brilho", rot=(0, 0, 0), halo=True):
    """Prisma pontiagudo (3 andares que afinam), com base em (x,y,z). Gira em torno da base."""
    a, b = max(1, round(alt*.6)), max(1, round(alt*.28))
    m = max(1, larg-1)
    kw = {"rotacao": list(rot), "pivo": [x, y, z]} if any(rot) else {}
    partes = [C((x-larg/2, y, z-larg/2), (larg, a, larg), cor, "cristal", **copy.deepcopy(kw)),
              C((x-m/2, y+a, z-m/2), (m, b, m), cor, "cristal", **copy.deepcopy(kw)),
              C((x-.5, y+a+b, z-.5), (1, max(1, alt-a-b), 1), cor, "cristal", **copy.deepcopy(kw))]
    if halo:
        partes[0]["halo"] = True
    return partes

def anel_xy(cx, cy, cz, raio, n=8, cor="brilho", mat="energia", comp=None, esp=1, halo=False):
    """Anel vertical de frente para -Z, feito de segmentos girados em torno do centro."""
    comp = comp or max(2, int(raio*.62))
    return [C((cx-comp/2, cy+raio-esp/2, cz-.5), (comp, esp, 1), cor, mat, rotacao=[0, 0, i*360/n],
              pivo=[cx, cy, cz], **({"halo": True} if halo else {})) for i in range(n)]

def espelhar(osso):
    """Cria o par esquerdo (+X) de um osso direito (nome terminado em _r ou br/fr)."""
    n = copy.deepcopy(osso)
    def troca(s):
        if not s:
            return s
        if s.endswith("_r"):
            return s[:-2] + "_l"
        return s[:-1] + "l" if s.endswith(("_fr", "_br")) else s
    n["nome"], n["pai"] = troca(n["nome"]), troca(n["pai"])
    n["pivo"][0] *= -1
    if "localizadores" in n:
        n["localizadores"] = {k.replace("_r", "_l"): [-v[0], v[1], v[2]] for k, v in n["localizadores"].items()}
    for c in n["cubos"]:
        c["origem"][0] = -(c["origem"][0] + c["tamanho"][0])
        if "rotacao" in c:
            c["rotacao"] = [c["rotacao"][0], -c["rotacao"][1], -c["rotacao"][2]]
        if "pivo" in c:
            c["pivo"][0] *= -1
    return n

def pares(*ossos):
    return [o for x in ossos for o in (x, espelhar(x))]

def titan():
    """Colosso futurista: blindagem em camadas, reator no peito, anel flutuante nas costas, lâminas nos braços."""
    A, D, O, L = "principal", "escuro", "detalhe", "brilho"
    base = [B("root", None, (0, 0, 0)),
        B("body", "root", (0, 17, 0),
          C((-4, 15, -3), (8, 3, 6), D, "circuito", cor2=L), C((-3, 18, -3), (6, 4, 6), D, "metal"),
          C((-8, 21, -5), (16, 9, 10), A, "placa"), C((-7, 27, -6), (14, 3, 1), A, "placa", rotacao=[-8, 0, 0]),
          C((-7, 22, -6), (4, 5, 1), D, "circuito", cor2=L), C((3, 22, -6), (4, 5, 1), D, "circuito", cor2=L),
          C((-3, 22, -7), (6, 6, 2), D, "metal"), C((-2, 23, -8), (4, 4, 1), L, "energia", halo=True),
          C((-4, 24, -8), (1, 2, 2), O, "metal"), C((3, 24, -8), (1, 2, 2), O, "metal"),
          C((-9, 29, -4), (18, 2, 8), O, "metal"), C((-6, 30, 2), (3, 4, 4), D, "placa"), C((3, 30, 2), (3, 4, 4), D, "placa"),
          C((-5, 31, 6), (1, 2, 1), L, "energia", halo=True), C((4, 31, 6), (1, 2, 1), L, "energia", halo=True),
          C((-1, 16, 3), (2, 14, 3), D, "circuito", cor2=L),
          localizadores={"peito": [0, 25, -9], "aura": [0, 22, 0]}),
        B("anel", "body", (0, 30, 9), *anel_xy(0, 30, 9, 13, 10, L, "energia", comp=6, halo=True),
          *anel_xy(0, 30, 10, 16, 6, O, "metal", comp=5, esp=2)),
        B("head", "body", (0, 30, -2),
          C((-4, 31, -7), (8, 7, 8), A, "placa"), C((-5, 33, -6), (1, 4, 6), O, "metal"), C((4, 33, -6), (1, 4, 6), O, "metal"),
          C((-4, 37, -8), (8, 2, 6), D, "metal"), C((-3, 33, -8), (6, 2, 1), L, "energia", halo=True),
          C((-1, 38, -6), (2, 3, 9), O, "metal", rotacao=[14, 0, 0]),
          C((-6, 36, -3), (2, 6, 2), D, "placa", rotacao=[-20, 0, -20]), C((4, 36, -3), (2, 6, 2), D, "placa", rotacao=[-20, 0, 20]),
          C((-2, 31, -8), (4, 2, 1), D, "metal"), localizadores={"boca": [0, 33, -9]})]
    ombro = B("arm_r", "body", (-9, 28, 0),
          C((-16, 25, -5), (8, 7, 10), A, "placa"), C((-17, 31, -6), (9, 2, 12), O, "metal", rotacao=[0, 0, 10]),
          C((-16, 24, -4), (7, 1, 8), L, "energia"), C((-15, 17, -3), (6, 8, 6), D, "circuito", cor2=L), C((-16, 16, -4), (8, 4, 8), D, "metal"))
    flut = B("flutua_r", "arm_r", (-18, 37, 0), *cristal(-17, 35, 0, 9, 3, L, (0, 0, 24)),
          *cristal(-21, 33, 2, 6, 2, L, (0, 0, 46)), *cristal(-14, 37, -2, 5, 2, L, (10, 0, 8)))
    ante = B("forearm_r", "arm_r", (-12, 18, 0),
          C((-16, 8, -4), (8, 10, 8), A, "placa"), C((-17, 14, -5), (10, 2, 10), O, "metal"),
          C((-17, 9, -2), (1, 5, 4), L, "energia", halo=True), C((-18, 10, 0), (2, 12, 2), D, "metal", rotacao=[30, 0, 0]),
          C((-15, 3, -4), (6, 5, 8), D, "metal"), C((-15, 0, -5), (1, 4, 3), O, "metal"), C((-12, 0, -5), (1, 4, 3), O, "metal"),
          C((-10, 0, -5), (1, 4, 3), O, "metal"), C((-14, 4, -5), (4, 2, 1), L, "energia", halo=True),
          localizadores={"punho_r": [-12, 1, -3]})
    perna = B("leg_r", "root", (-4, 17, 0), C((-7, 10, -3), (5, 8, 6), D, "circuito", cor2=L),
          C((-8, 13, -4), (6, 4, 2), A, "placa", rotacao=[-6, 0, 0]))
    canela = B("shin_r", "leg_r", (-5, 10, 0), C((-8, 3, -3), (6, 8, 7), A, "placa"),
          C((-7, 9, -5), (4, 3, 2), O, "metal"), C((-6, 5, -4), (2, 4, 1), L, "energia", halo=True),
          C((-9, 0, -6), (8, 3, 11), D, "metal"), C((-8, 3, -5), (6, 1, 2), O, "metal"), C((-6, 4, 4), (2, 5, 3), D, "placa"))
    return base + pares(ombro, flut, ante, perna, canela)

def fera():
    """Fera cibernética: placas, viseira, juba de cristais e cauda de energia segmentada."""
    A, D, O, L = "principal", "escuro", "detalhe", "brilho"
    base = [B("root", None, (0, 0, 0)),
        B("body", "root", (0, 13, 0),
          C((-5, 10, -9), (10, 9, 9), A, "placa"), C((-3, 11, 0), (6, 6, 5), D, "circuito", cor2=L),
          C((-4, 10, 5), (8, 8, 7), A, "placa"), C((-6, 16, -8), (12, 4, 6), O, "metal", rotacao=[-6, 0, 0]),
          C((-2, 9, -10), (4, 4, 1), L, "energia", halo=True), C((-6, 12, -6), (1, 3, 5), L, "energia"),
          C((5, 12, -6), (1, 3, 5), L, "energia"),
          *cristal(0, 19, -6, 9, 3, L, (-32, 0, 0)), *cristal(-3, 19, -4, 6, 2, L, (-30, 0, -24)),
          *cristal(3, 19, -4, 6, 2, L, (-30, 0, 24)), *cristal(0, 17, 1, 6, 2, L, (-38, 0, 0)),
          *cristal(0, 17, 7, 5, 2, L, (-42, 0, 0)), localizadores={"aura": [0, 17, 0]}),
        B("head", "body", (0, 17, -9),
          C((-4, 14, -15), (8, 7, 7), A, "placa"), C((-4, 18, -16), (8, 2, 2), D, "metal", rotacao=[12, 0, 0]),
          C((-3, 17, -16), (6, 1, 1), L, "energia", halo=True),
          C((-5, 14, -13), (1, 4, 5), O, "metal"), C((4, 14, -13), (1, 4, 5), O, "metal"),
          C((-2, 15, -20), (4, 3, 5), D, "placa"), C((-1, 18, -19), (2, 1, 3), O, "metal"),
          C((-2, 14, -19), (1, 1, 1), "osso", "metal"), C((1, 14, -19), (1, 1, 1), "osso", "metal")),
        B("jaw", "head", (0, 14, -13), C((-2, 12, -19), (4, 2, 6), D, "metal"), C((-1, 14, -18), (2, 1, 3), L, "energia"),
          localizadores={"boca": [0, 14, -20]})]
    orelha = B("ear_r", "head", (-3, 20, -10), C((-4, 20, -11), (2, 4, 2), D, "placa", rotacao=[-18, 0, -14]),
               *cristal(-4, 23, -10, 4, 1, L, (-28, 0, -18)))
    cauda = [B("tail", "body", (0, 16, 12), C((-2, 14, 13), (4, 4, 4), A, "placa"), C((-1, 15, 12), (2, 2, 1), L, "energia")),
             B("tail2", "tail", (0, 16, 17), C((-2, 15, 18), (3, 3, 4), O, "metal"), C((-1, 16, 17), (1, 1, 1), L, "energia", halo=True)),
             B("tail3", "tail2", (0, 16, 22), *cristal(0, 16, 23, 8, 3, L, (90, 0, 0)))]
    patas = []
    for nome, z, pz in (("fr", -8, -6), ("br", 6, 8)):
        alto = B(f"leg_{nome}", "root", (-4, 12, pz), C((-7, 7, z), (4, 8, 4), A, "placa"),
                 C((-8, 11, z), (1, 3, 3), L, "energia", halo=True))
        baixo = B(f"shin_{nome}", f"leg_{nome}", (-4, 7, pz), C((-6, 2, z), (3, 6, 3), D, "circuito", cor2=L),
                  C((-7, 0, z-2), (4, 2, 5), O, "metal"), C((-7, 0, z-3), (1, 1, 1), "osso", "metal"),
                  C((-5, 0, z-3), (1, 1, 1), "osso", "metal"))
        for o in (alto, baixo):
            e = espelhar(o)
            e["nome"] = e["nome"].replace("_fr", "_fl").replace("_br", "_bl")
            e["pai"] = e["pai"].replace("_fr", "_fl").replace("_br", "_bl")
            patas += [o, e]
    return base + pares(orelha) + cauda + patas

def _trocar(ossos, nome, *extras):
    next(o for o in ossos if o["nome"] == nome)["cubos"] += [c for e in extras for c in e]
    return ossos

def golem():
    """Golem antigo: pedra, musgo, madeira e aglomerados de cristal."""
    P, M, D, L = "principal", "detalhe", "escuro", "brilho"
    base = [B("root", None, (0, 0, 0)),
        B("body", "root", (0, 14, 0),
          C((-5, 13, -3), (10, 5, 6), D, "pedra"), C((-8, 18, -5), (16, 10, 10), P, "pedra"),
          C((-6, 20, -6), (12, 6, 1), P, "pedra"), C((-2, 21, -7), (4, 4, 1), L, "energia", halo=True),
          C((-4, 25, -7), (8, 1, 1), D, "madeira"), C((-4, 20, -7), (8, 1, 1), D, "madeira"),
          C((-9, 26, -5), (18, 3, 11), M, "musgo", cor2=P), C((-6, 29, -2), (12, 2, 7), M, "musgo", cor2=P),
          C((-7, 15, -4), (3, 3, 8), D, "madeira"), C((4, 15, -4), (3, 3, 8), D, "madeira"),
          C((-7, 19, -6), (1, 6, 1), M, "musgo", cor2=P), C((5, 22, -6), (1, 4, 1), M, "musgo", cor2=P),
          *cristal(-4, 28, 4, 10, 3, L, (-22, 0, -22)), *cristal(1, 29, 4, 14, 4, L, (-28, 0, 4)),
          *cristal(5, 27, 4, 9, 3, L, (-18, 0, 30)), *cristal(-1, 28, 1, 6, 2, L, (-8, 0, -36)),
          localizadores={"peito": [0, 23, -8], "aura": [0, 20, 0]}),
        B("head", "body", (0, 28, -3),
          C((-4, 27, -9), (8, 7, 7), P, "pedra", pintura=[
              {"face": "frente", "x": 2, "y": 5, "w": 4, "h": 3, "cor": "#10140e"},
              {"face": "frente", "x": 10, "y": 5, "w": 4, "h": 3, "cor": "#10140e"},
              {"face": "frente", "x": 3, "y": 6, "w": 3, "h": 2, "cor": "olhos", "brilha": True},
              {"face": "frente", "x": 10, "y": 6, "w": 3, "h": 2, "cor": "olhos", "brilha": True}]),
          C((-5, 32, -10), (10, 2, 3), D, "pedra"), C((-5, 33, -7), (10, 2, 6), M, "musgo", cor2=P),
          C((-1, 29, -10), (2, 3, 1), D, "pedra"),
          C((-7, 31, -6), (3, 2, 2), "osso", "osso"), C((-8, 32, -6), (2, 5, 2), "osso", "osso", rotacao=[0, 0, -12]),
          C((-9, 36, -6), (1, 3, 1), "osso", "osso", rotacao=[0, 0, -30]),
          C((4, 31, -6), (3, 2, 2), "osso", "osso"), C((6, 32, -6), (2, 5, 2), "osso", "osso", rotacao=[0, 0, 12]),
          C((8, 36, -6), (1, 3, 1), "osso", "osso", rotacao=[0, 0, 30]), localizadores={"boca": [0, 29, -11]}),
        B("jaw", "head", (0, 28, -4), C((-4, 25, -10), (8, 2, 7), D, "pedra"),
          C((-3, 27, -10), (1, 2, 1), "osso", "osso"), C((2, 27, -10), (1, 2, 1), "osso", "osso"))]
    braco = B("arm_r", "body", (-9, 26, 0),
          C((-15, 23, -4), (7, 7, 8), P, "pedra"), C((-16, 29, -5), (8, 2, 10), M, "musgo", cor2=P),
          *cristal(-12, 30, 0, 8, 3, L, (0, 0, 22)), *cristal(-14, 30, 2, 5, 2, L, (-10, 0, 44)),
          C((-13, 16, -2), (4, 8, 4), D, "madeira"))
    ante = B("forearm_r", "arm_r", (-11, 17, 0),
          C((-15, 7, -4), (7, 10, 8), P, "pedra"), C((-16, 13, -5), (9, 2, 10), M, "musgo", cor2=P),
          C((-16, 9, -1), (1, 3, 2), L, "energia", halo=True),
          C((-16, 2, -5), (9, 6, 9), D, "pedra"), C((-16, 1, -5), (2, 2, 3), "osso", "osso"),
          C((-13, 1, -5), (2, 2, 3), "osso", "osso"), C((-10, 1, -5), (2, 2, 3), "osso", "osso"),
          localizadores={"punho_r": [-12, 1, -2]})
    perna = B("leg_r", "root", (-4, 14, 0), C((-7, 7, -3), (5, 8, 6), D, "pedra"))
    canela = B("shin_r", "leg_r", (-4, 8, 0), C((-8, 2, -4), (6, 6, 7), P, "pedra"),
          C((-9, 0, -6), (8, 3, 10), D, "pedra"), C((-7, 6, -5), (4, 3, 1), M, "musgo", cor2=P))
    return base + pares(braco, ante, perna, canela)

def lobo():
    """Lobo de brasa: pelo, juba volumosa, chifres curvos, costas em chamas."""
    P, M, D, L = "principal", "detalhe", "escuro", "brilho"
    ossos = fera()
    por = {o["nome"]: o for o in ossos}
    for o in ossos:
        for c in o["cubos"]:
            if c["material"] == "placa":
                c.update(material="pelo", cor2=M)
            elif c["material"] == "circuito":
                c.update(material="brasa", cor2="olhos")
        o["cubos"] = [c for c in o["cubos"] if c["material"] != "cristal"]
    chama = lambda x, y, z, alt, inc: [
        C((x-1, y, z), (2, alt, 3), L, "energia", rotacao=[-inc, 0, 0], pivo=[x, y, z], halo=True),
        C((x-.5, y+alt, z+1), (1, max(2, alt//2), 1), "olhos", "energia", rotacao=[-inc-14, 0, 0], pivo=[x, y, z])]
    for z, alt, y in ((-6, 6, 19), (-2, 5, 19), (2, 4, 18), (6, 3, 18)):
        por["body"]["cubos"] += chama(0, y, z, alt, 32)
    por["body"]["cubos"] += [C((-7, 11, -10), (14, 8, 4), M, "pelo", cor2=P), C((-6, 9, -9), (12, 3, 3), M, "pelo", cor2=P),
                             C((-8, 14, -9), (2, 6, 5), P, "pelo", cor2=D, rotacao=[0, 0, -16]),
                             C((6, 14, -9), (2, 6, 5), P, "pelo", cor2=D, rotacao=[0, 0, 16])]
    for x, s in ((-4, -1), (4, 1)):
        por["head"]["cubos"] += [
            C((x-1, 20, -12), (2, 5, 2), D, "osso", rotacao=[-35, 0, 20*s], pivo=[x, 20, -11]),
            C((x-1+2*s, 24, -9), (2, 2, 6), D, "osso", rotacao=[18, 12*s, 0]),
            C((x-.5+3*s, 25, -4), (1, 1, 4), "olhos", "energia", rotacao=[30, 12*s, 0])]
    por["tail3"]["cubos"] += [C((-2, 14, 22), (4, 4, 4), M, "pelo", cor2=P), *chama(0, 17, 23, 5, 55)]
    return ossos

BASES = {"golem": golem, "lobo": lobo, "titan": titan, "fera": fera}

def escalar(ossos, k):
    ossos = copy.deepcopy(ossos)
    v = lambda l: [a*k for a in l]
    for o in ossos:
        o["pivo"] = v(o["pivo"])
        if "localizadores" in o:
            o["localizadores"] = {n: v(p) for n, p in o["localizadores"].items()}
        for c in o["cubos"]:
            c["origem"], c["tamanho"] = v(c["origem"]), v(c["tamanho"])
            if "pivo" in c:
                c["pivo"] = v(c["pivo"])
            if "inflate" in c:
                c["inflate"] *= k
    return ossos
