"""Animações com keyframes, controlador de estados, eventos de som/partícula e prévia em GIF."""
import math, re
from PIL import Image
from modelo import renderizar
from itens3d import animacao_partes

def K(*pares):
    return {str(float(t)): {"post": v, "lerp_mode": "catmullrom"} for t, v in pares}

def R(*pares):
    return {"rotation": K(*pares)}

def gerar(ns, mob, ossos, k):
    """k = densidade (multiplica deslocamentos)."""
    nomes = {o["nome"] for o in ossos}
    pre = f"animation.{ns}.{mob}."
    quad = "leg_fr" in nomes
    s = lambda f: f"math.sin(q.life_time*{f})"
    A = {}
    idle = {"body": {"rotation": [f"{s(80)}*1.5", 0, 0], "position": [0, f"{s(80)}*{0.35*k}", 0]},
            "head": {"rotation": [f"math.sin(q.life_time*80-40)*3", f"{s(33)}*7", 0]},
            "jaw": {"rotation": [f"4+{s(80)}*4", 0, 0]},
            "arm_r": {"rotation": [f"{s(80)}*3", 0, f"3+{s(80)}*2"]}, "arm_l": {"rotation": [f"{s(80)}*3", 0, f"-3-{s(80)}*2"]},
            "forearm_r": {"rotation": [f"-8+{s(80)}*3", 0, 0]}, "forearm_l": {"rotation": [f"-8+{s(80)}*3", 0, 0]},
            "tail": {"rotation": [-8, f"{s(130)}*14", 0]}, "tail2": {"rotation": [-6, f"math.sin(q.life_time*130-60)*18", 0]},
            "tail3": {"rotation": [-4, f"math.sin(q.life_time*130-120)*24", 0]},
            "ear_r": {"rotation": [0, 0, f"math.max({s(210)}-0.85,0)*-90"]}, "ear_l": {"rotation": [0, 0, f"math.max({s(170)}-0.85,0)*90"]}}
    idle.update(animacao_partes(nomes, k))
    if "anel" in nomes:  # anel das costas gira de frente
        idle["anel"] = {"rotation": [0, 0, "q.life_time*40"], "scale": "1.0 + math.sin(q.life_time*90)*0.04"}
    A["idle"] = {"loop": True, "bones": idle}
    c = lambda fase, amp: f"math.cos(q.anim_time*38.17+{fase})*{amp}"
    dobra = lambda fase, amp: f"math.max(math.sin(q.anim_time*38.17+{fase}),0)*{amp}"
    w = {"body": {"position": [0, f"math.abs(math.sin(q.anim_time*38.17))*{1.2*k}", 0], "rotation": [3, c(0, 4), c(90, 2)]}}
    pernas = (("fr", 0), ("bl", 0), ("fl", 180), ("br", 180)) if quad else (("r", 0), ("l", 180))
    for n, fase in pernas:
        w[f"leg_{n}"] = {"rotation": [c(fase, 38), 0, 0]}
        w[f"shin_{n}"] = {"rotation": [dobra(fase, 40), 0, 0]}
    if not quad:
        for n, fase in (("r", 180), ("l", 0)):
            w[f"arm_{n}"] = {"rotation": [c(fase, 28), 0, 0]}
            w[f"forearm_{n}"] = {"rotation": [f"-18+{c(fase, 14)}", 0, 0]}
    A["walk"] = {"loop": True, "anim_time_update": "q.modified_distance_moved", "bones": w}
    if quad:
        atk = {"body": {**R((0, [0,0,0]), (.2, [-14,0,0]), (.38, [10,0,0]), (.7, [0,0,0])),
                        "position": K((0, [0,0,0]), (.2, [0,0,3*k]), (.38, [0,1*k,-7*k]), (.7, [0,0,0]))},
               "head": R((0, [0,0,0]), (.2, [-25,0,0]), (.38, [20,0,0]), (.7, [0,0,0])),
               "jaw": R((0, [0,0,0]), (.2, [42,0,0]), (.38, [-2,0,0]), (.7, [0,0,0]))}
        dur, impacto, loc = .7, "0.38", "boca"
        rugido = {"body": R((0, [0,0,0]), (.4, [-12,0,0]), (1.4, [-12,0,0]), (1.8, [0,0,0])),
                  "head": R((0, [0,0,0]), (.4, [-45,0,0]), (1.4, [-42,0,0]), (1.8, [0,0,0])),
                  "jaw": R((0, [0,0,0]), (.4, [38,0,0]), (.9, [30,0,0]), (1.4, [40,0,0]), (1.8, [0,0,0]))}
    else:
        braco = R((0, [0,0,0]), (.35, [-165,0,0]), (.5, [-172,0,0]), (.64, [-42,0,0]), (.9, [-45,0,0]), (1.2, [0,0,0]))
        ante = R((0, [0,0,0]), (.35, [-45,0,0]), (.64, [-8,0,0]), (1.2, [0,0,0]))
        atk = {"arm_r": braco, "arm_l": braco, "forearm_r": ante, "forearm_l": ante,
               "body": R((0, [0,0,0]), (.45, [-16,0,0]), (.64, [28,0,0]), (.9, [26,0,0]), (1.2, [0,0,0])),
               "head": R((0, [0,0,0]), (.45, [-14,0,0]), (.64, [14,0,0]), (1.2, [0,0,0])),
               "jaw": R((0, [0,0,0]), (.45, [30,0,0]), (.9, [6,0,0]), (1.2, [0,0,0]))}
        dur, impacto, loc = 1.2, "0.64", "punho_r"
        abre = lambda z: R((0, [0,0,0]), (.45, [-20,0,z]), (1.5, [-28,0,z*1.15]), (2, [0,0,0]))
        rugido = {"arm_r": abre(55), "arm_l": abre(-55),
                  "body": R((0, [0,0,0]), (.45, [-20,0,0]), (1.5, [-18,0,0]), (2, [0,0,0])),
                  "head": R((0, [0,0,0]), (.45, [-30,0,0]), (.8, [-26,9,0]), (1.1, [-30,-9,0]), (1.5, [-28,0,0]), (2, [0,0,0])),
                  "jaw": R((0, [0,0,0]), (.45, [48,0,0]), (1.5, [44,0,0]), (2, [0,0,0]))}
    A["attack"] = {"loop": False, "animation_length": dur, "bones": atk,
                   "sound_effects": {"0.05": {"effect": "attack"}},
                   "particle_effects": {impacto: {"effect": "impact", "locator": loc}}}
    A["roar"] = {"loop": False, "animation_length": 1.8 if quad else 2.0, "bones": rugido,
                 "sound_effects": {"0.3": {"effect": "roar"}},
                 "particle_effects": {"0.45": {"effect": "burst", "locator": "boca" if quad else "peito"}}}
    A["spawn"] = {"loop": False, "animation_length": 1.6, "bones": {
        "root": {"position": K((0, [0,-28*k,0]), (.5, [0,-18*k,0]), (1.1, [0,2*k,0]), (1.6, [0,0,0])),
                 "rotation": K((0, [0,0,0]), (.6, [0,8,4]), (.9, [0,-8,-4]), (1.3, [0,3,0]), (1.6, [0,0,0]))}},
        "particle_effects": {"0.0": {"effect": "burst", "locator": "aura"}}}
    # o jogo já tomba o mob morto; a fera só amolece
    queda = {"head": R((0, [0,0,0]), (.9, [35,0,12])), "jaw": R((0, [0,0,0]), (.9, [30,0,0])),
             **{f"leg_{n}": R((0, [0,0,0]), (.9, [-35 if n[0] == "f" else 35,0,0])) for n in ("fr","fl","br","bl")}}
    if not quad:
        queda = {"root": {"position": K((0, [0,0,0]), (.9, [0,-7*k,0]))},
                 "body": R((0, [0,0,0]), (.35, [-15,0,0]), (.9, [65,0,8])), "head": R((0, [0,0,0]), (.9, [30,0,15])),
                 "arm_r": R((0, [0,0,0]), (.9, [-55,0,20])), "arm_l": R((0, [0,0,0]), (.9, [-55,0,-20])),
                 "shin_r": R((0, [0,0,0]), (.9, [70,0,0])), "shin_l": R((0, [0,0,0]), (.9, [70,0,0]))}
    A["death"] = {"loop": "hold_on_last_frame", "animation_length": 1.2, "bones": queda,
                  "particle_effects": {"0.2": {"effect": "burst", "locator": "aura"}}}
    A["look"] = {"loop": True, "bones": {"head": {"rotation": ["q.target_x_rotation", "q.target_y_rotation", 0]}}}
    A["hurt"] = {"loop": True, "bones": {"body": {"rotation": ["-9*math.sin(q.hurt_time*18)", 0, 0]},
                                         "head": {"rotation": ["-14*math.sin(q.hurt_time*18)", 0, 0]}}}
    for a in A.values():
        a["bones"] = {n: v for n, v in a["bones"].items() if n in nomes}
    golpe2(A, quad, k, nomes)
    especial(A, quad, k, nomes)
    boca = "boca" if quad else "peito"
    A["spawn"]["particle_effects"] = {"0.0": {"effect": "beam", "locator": "aura"}, "0.5": {"effect": "burst", "locator": "aura"},
                                      "1.1": {"effect": "flash", "locator": "aura"}}
    A["death"]["particle_effects"] = {"0.1": {"effect": "charge", "locator": "aura"}, "0.9": {"effect": "flash", "locator": "aura"},
                                      "1.0": {"effect": "streak", "locator": "aura"}}
    for nome in ("attack", "attack2"):
        t = next(iter(A[nome]["particle_effects"]))
        loc = A[nome]["particle_effects"][t]["locator"]
        A[nome]["particle_effects"][f"{float(t)+.01:.2f}"] = {"effect": "flash", "locator": loc}
        A[nome]["particle_effects"][f"{float(t)+.02:.2f}"] = {"effect": "streak", "locator": loc}
    for nome in ("attack", "attack2", "roar", "especial", "spawn", "death"):
        assar(A[nome])
    anims = {"format_version": "1.8.0", "animations": {pre+n: a for n, a in A.items()}}
    morto = {"death": "!q.is_alive"}
    ctrl = f"controller.animation.{ns}.{mob}"
    estados = {
        "spawn": {"animations": ["spawn"], "transitions": [{"move": "q.all_animations_finished || q.life_time > 2.0"}]},
        "move": {"animations": ["idle", {"walk": "q.modified_move_speed"}, "look"], "particle_effects": [{"effect": "aura", "locator": "aura"}],
                 "on_entry": ["v.golpe = math.die_roll_integer(1, 0, 1);"],
                 "transitions": [morto, {"attack": "v.attack_time > 0.0 && v.golpe == 0"},
                                 {"attack2": "v.attack_time > 0.0 && v.golpe == 1"}], "blend_transition": 0.2},
        "attack2": {"animations": ["attack2"], "transitions": [morto, {"move": "q.all_animations_finished"}], "blend_transition": 0.15},
        "attack": {"animations": ["attack"], "transitions": [morto, {"move": "q.all_animations_finished"}], "blend_transition": 0.15},
        "death": {"animations": ["death"], "blend_transition": 0.2}}
    controlador = {"format_version": "1.10.0", "animation_controllers": {ctrl: {"initial_state": "spawn", "states": estados}}}
    mapa = {n: pre+n for n in A}
    mapa["main"] = ctrl
    return anims, controlador, mapa, ["main", {"hurt": "q.hurt_time > 0"}]

def especial(A, quad, k, nomes):
    """Ataque de carga: recolhe, acumula energia tremendo e dispara com recuo."""
    z = (0, [0,0,0])
    b = {"body": {**R(z, (.5, [14,0,0]), (.7, [16,0,3]), (.8, [16,0,-3]), (.9, [16,0,3]), (1.0, [18,0,0]),
                       (1.15, [-18,0,0]), (1.5, [-12,0,0]), (2.0, [0,0,0])),
                  "position": K(z, (.9, [0,-2*k,1*k]), (1.15, [0,1*k,3*k]), (2.0, [0,0,0]))},
         "head": R(z, (.5, [22,0,0]), (1.0, [26,0,0]), (1.15, [-20,0,0]), (1.6, [-14,0,0]), (2.0, [0,0,0])),
         "jaw": R(z, (.9, [6,0,0]), (1.15, [50,0,0]), (1.6, [40,0,0]), (2.0, [0,0,0])),
         "anel": {"rotation": K(z, (.9, [0,0,200]), (1.15, [0,0,520]), (2.0, [0,0,720])),
                  "scale": K((0, [1,1,1]), (.9, [.75,.75,.75]), (1.15, [1.45,1.45,1.45]), (2.0, [1,1,1]))}}
    if not quad:
        for lado, s in (("r", 1), ("l", -1)):
            b[f"arm_{lado}"] = R(z, (.5, [-30,0,35*s]), (1.0, [-38,0,45*s]), (1.15, [-95,0,12*s]), (1.5, [-90,0,12*s]), (2.0, [0,0,0]))
            b[f"forearm_{lado}"] = R(z, (.5, [-60,0,0]), (1.0, [-70,0,0]), (1.15, [-5,0,0]), (2.0, [0,0,0]))
    loc = "boca" if quad else "peito"
    A["especial"] = {"loop": False, "animation_length": 2.0, "bones": {n: v for n, v in b.items() if n in nomes},
                     "sound_effects": {"0.05": {"effect": "roar"}},
                     "particle_effects": {"0.1": {"effect": "charge", "locator": loc}, "1.12": {"effect": "flash", "locator": loc},
                                          "1.14": {"effect": "streak", "locator": loc}, "1.16": {"effect": "burst", "locator": loc}}}

def golpe2(A, quad, k, nomes):
    """Segundo golpe: varrida lateral (bípede) ou bote (quadrúpede)."""
    z = (0, [0,0,0])
    if quad:
        b = {"body": {**R(z, (.25, [12,0,0]), (.45, [-22,0,0]), (.65, [8,0,0]), (.9, [0,0,0])),
                      "position": K(z, (.25, [0,-2*k,3*k]), (.45, [0,5*k,-8*k]), (.65, [0,-1*k,-9*k]), (.9, [0,0,0]))},
             "head": R(z, (.25, [15,0,0]), (.45, [-20,0,0]), (.65, [18,0,0]), (.9, [0,0,0])),
             "jaw": R(z, (.45, [45,0,0]), (.65, [0,0,0]), (.9, [0,0,0])),
             "leg_fr": R(z, (.45, [-65,0,0]), (.9, [0,0,0])), "leg_fl": R(z, (.45, [-65,0,0]), (.9, [0,0,0])),
             "leg_br": R(z, (.45, [35,0,0]), (.9, [0,0,0])), "leg_bl": R(z, (.45, [35,0,0]), (.9, [0,0,0]))}
        dur, impacto, loc = .9, "0.65", "boca"
    else:
        b = {"body": R(z, (.4, [-5,45,0]), (.62, [14,-40,0]), (.85, [10,-38,0]), (1.2, [0,0,0])),
             "arm_r": R(z, (.4, [-70,35,55]), (.62, [-85,-55,10]), (.85, [-70,-60,5]), (1.2, [0,0,0])),
             "forearm_r": R(z, (.4, [-55,0,0]), (.62, [-5,0,0]), (1.2, [0,0,0])),
             "arm_l": R(z, (.4, [20,0,-25]), (.62, [35,0,-15]), (1.2, [0,0,0])),
             "head": R(z, (.4, [0,-30,0]), (.62, [6,28,0]), (1.2, [0,0,0]))}
        dur, impacto, loc = 1.2, "0.62", "punho_r"
    A["attack2"] = {"loop": False, "animation_length": dur, "bones": {n: v for n, v in b.items() if n in nomes},
                    "sound_effects": {"0.05": {"effect": "attack"}},
                    "particle_effects": {impacto: {"effect": "impact", "locator": loc}}}

# ---- motor de fluidez: mola amortecida por osso (inércia, passagem do ponto e acomodação) ----
MOLAS = {"head": (5.0, .55), "jaw": (5.0, .45), "forearm": (5.5, .55), "shin": (6.0, .65),
         "tail": (3.2, .35), "ear": (4.0, .3), "arm": (7.0, .65), "body": (6.0, .7), "root": (7.0, .8), "leg": (7.0, .75)}

def assar(anim, passo=0.05):
    loop = anim.get("loop")
    fim = anim["animation_length"] + (0.25 if loop is False else 0)
    n = int(round(fim/passo))
    for osso, canais in anim["bones"].items():
        freq, amort = next((v for p, v in MOLAS.items() if osso.startswith(p)), (6.0, .7))
        w = 2*math.pi*freq
        for canal, chaves in list(canais.items()):
            pos, vel, saida = list(_amostra(chaves, 0, None)), [0, 0, 0], {}
            for i in range(n+1):
                t = i*passo
                saida[f"{t:.2f}"] = [round(v, 2) for v in pos]
                for sub in range(8):
                    alvo = _amostra(chaves, t + passo*sub/8, None)
                    for j in range(3):
                        vel[j] += (w*w*(alvo[j]-pos[j]) - 2*amort*w*vel[j])*passo/8
                        pos[j] += vel[j]*passo/8
            if loop is False:  # termina exatamente na pose final
                saida[f"{n*passo:.2f}"] = _amostra(chaves, fim, None)
            canais[canal] = saida
    anim["animation_length"] = round(n*passo, 2)

# ---- prévia: avalia o Molang simples usado acima ----
class _N:
    def __init__(self, **kw):
        self.__dict__.update(kw)

def _valor(e, q):
    if not isinstance(e, str):
        return e
    m = _N(sin=lambda a: math.sin(math.radians(a)), cos=lambda a: math.cos(math.radians(a)), max=max, abs=abs)
    return eval(re.sub(r"\bq\.", "q_.", e), {"__builtins__": {}}, {"math": m, "q_": q})

def _amostra(canal, t, q):
    if isinstance(canal, (str, int, float)):
        return [_valor(canal, q)]*3
    if isinstance(canal, list):
        return [_valor(e, q) for e in canal]
    linear = isinstance(next(iter(canal.values())), list)
    ks = sorted((float(a), b if linear else b["post"]) for a, b in canal.items())
    if t <= ks[0][0]:
        return ks[0][1]
    for i in range(len(ks)-1):
        (ta, a), (tb, b) = ks[i], ks[i+1]
        if ta <= t <= tb:
            u = (t-ta)/(tb-ta)
            if linear:
                return [x + (y-x)*u for x, y in zip(a, b)]
            p0, p3 = ks[max(0, i-1)][1], ks[min(len(ks)-1, i+2)][1]
            return [0.5*(2*a[j] + (b[j]-p0[j])*u + (2*p0[j]-5*a[j]+4*b[j]-p3[j])*u*u + (3*a[j]-p0[j]-3*b[j]+p3[j])*u**3) for j in range(3)]
    return ks[-1][1]

def gif(ossos, textura, brilho, anim, destino, quadros=24, giro=40, halo=None, pulso=None):
    dur = anim.get("animation_length", 360/80 if not anim.get("anim_time_update") else 360/38.17)
    seq, cam = [], {}
    for i in range(quadros):
        t = dur*i/quadros
        q = _N(life_time=t, anim_time=t)
        pose = {n: {c: _amostra(v, t, q) for c, v in canais.items()} for n, canais in anim["bones"].items()}
        seq.append(renderizar(ossos, textura, giro=giro, pose=pose, escala=8, tam=(420, 420),
                              brilho=pulso[int(t*10) % len(pulso)] if pulso else brilho, fixo=cam, halo=halo)
                   .convert("P", palette=Image.ADAPTIVE))
    seq[0].save(destino, save_all=True, append_images=seq[1:], duration=int(1000*dur/quadros), loop=0)
