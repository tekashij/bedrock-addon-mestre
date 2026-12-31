"""Partículas próprias: textura 64x16 (brilho, faísca, lasca, fumaça) + aura, impacto, explosão e onda de choque."""
from PIL import Image

def textura():
    img = Image.new("RGBA", (128, 32), (0, 0, 0, 0))
    for q in range(8):  # fumaça quadro a quadro
        for y in range(16):
            for x in range(16):
                d = ((x-7.5)**2 + (y-7.5)**2)**.5
                furo = ((x*5 + y*11 + q*3) % 17)/17
                if d < 3.5 + q*.6 and furo > q*.11:
                    v = 255 - int(d*9)
                    img.putpixel((q*16+x, 16+y), (v, v, v, int(230*(1-q/9))))
    for y in range(16):  # anel
        for x in range(16):
            d = ((x-7.5)**2 + (y-7.5)**2)**.5
            if 5.2 < d < 7.8:
                img.putpixel((64+x, y), (255, 255, 255, 230 if d > 6.2 else 120))
    for y in range(16):
        for x in range(16):
            d = ((x-7.5)**2 + (y-7.5)**2)**.5/8
            a = max(0, 1-d)
            img.putpixel((x, y), (255, 255, 255, int(255*min(1, a*1.8))))
            cruz = max(0, 1-abs(x-7.5)/1.5-abs(y-7.5)/8, 1-abs(y-7.5)/1.5-abs(x-7.5)/8)
            img.putpixel((16+x, y), (255, 255, 255, int(255*min(1, cruz*1.6))))
            if abs(x-7.5)+abs(y-7.5)*1.3 < 8:
                v = 255 if y < 7 else 170
                img.putpixel((32+x, y), (v, v, v, 255))
            n = ((x*7 + y*13) % 5)/5
            img.putpixel((48+x, y), (255, 255, 255, int(200*a*(.6+n*.6))))
    return img

def _rgb(h, a=1.0):
    h = h.lstrip("#")
    return [int(h[i:i+2], 16)/255 for i in (0, 2, 4)] + [a]

def particula(ident, ns, *, celula, cor, n, vida, tam, vel, gravidade=0, raio=.3, continuo=False, disco=False, aditivo=False):
    comp = {
        "minecraft:emitter_local_space": {"position": False, "rotation": False},
        "minecraft:particle_initial_speed": vel,
        "minecraft:particle_lifetime_expression": {"max_lifetime": f"Math.random({vida*.6:.2f}, {vida})"},
        "minecraft:particle_motion_dynamic": {"linear_acceleration": [0, -gravidade, 0], "linear_drag_coefficient": 1.2},
        "minecraft:particle_appearance_billboard": {
            "size": [f"{tam}*(1-v.particle_age/v.particle_lifetime*0.7)"]*2, "facing_camera_mode": "lookat_xyz",
            "uv": {"texture_width": 128, "texture_height": 32, "uv": [celula*16, 0], "uv_size": [16, 16]}},
        "minecraft:particle_appearance_tinting": {"color": {"interpolant": "v.particle_age/v.particle_lifetime",
            "gradient": {"0.0": _rgb("#ffffff"), "0.25": _rgb(cor), "1.0": _rgb(cor, 0)}}},
    }
    if continuo:
        comp["minecraft:emitter_rate_steady"] = {"spawn_rate": n, "max_particles": 60}
        comp["minecraft:emitter_lifetime_looping"] = {"active_time": 1}
    else:
        comp["minecraft:emitter_rate_instant"] = {"num_particles": n}
        comp["minecraft:emitter_lifetime_once"] = {"active_time": 0.1}
    if disco:
        comp["minecraft:emitter_shape_disc"] = {"radius": raio, "surface_only": True, "direction": "outwards"}
    else:
        comp["minecraft:emitter_shape_sphere"] = {"radius": raio, "direction": "outwards"}
    return {"format_version": "1.10.0", "particle_effect": {"description": {"identifier": ident, "basic_render_parameters": {
        "material": "particles_add" if aditivo else "particles_alpha", "texture": f"textures/particle/{ns}_fx"}},
        "components": comp}}

def fumaca(ident, ns, cor, n=14, raio=.5):
    p = particula(ident, ns, celula=0, cor=cor, n=n, vida=1.1, tam=.35, vel=1.2, gravidade=-1.2, raio=raio)
    p["particle_effect"]["components"]["minecraft:particle_appearance_billboard"]["uv"] = {
        "texture_width": 128, "texture_height": 32,
        "flipbook": {"base_UV": [0, 16], "size_UV": [16, 16], "step_UV": [16, 0], "max_frame": 8, "stretch_to_lifetime": True}}
    return p

def anel(ident, ns, cor, tamanho=4.0):
    p = particula(ident, ns, celula=4, cor=cor, n=1, vida=.5, tam=1, vel=0, raio=.01)
    c = p["particle_effect"]["components"]
    c["minecraft:particle_lifetime_expression"] = {"max_lifetime": .45}
    b = c["minecraft:particle_appearance_billboard"]
    b["size"] = [f"0.3 + {tamanho}*math.sin(v.particle_age/v.particle_lifetime*90)"]*2
    b["facing_camera_mode"] = "emitter_transform_xz"
    return p

def clarao(ident, ns, cor, tam=3.0):
    """Flash único que estoura e some (impacto cinematográfico)."""
    p = particula(ident, ns, celula=0, cor=cor, n=1, vida=.25, tam=tam, vel=0, raio=.01, aditivo=True)
    c = p["particle_effect"]["components"]
    c["minecraft:particle_lifetime_expression"] = {"max_lifetime": .22}
    c["minecraft:particle_appearance_billboard"]["size"] = [f"{tam}*math.sin(v.particle_age/v.particle_lifetime*180)"]*2
    return p

def coluna(ident, ns, cor, altura=4.0, largura=.35):
    """Feixe de luz vertical."""
    p = particula(ident, ns, celula=0, cor=cor, n=5, vida=.8, tam=1, vel=0, raio=.15, aditivo=True)
    c = p["particle_effect"]["components"]
    b = c["minecraft:particle_appearance_billboard"]
    b["size"] = [f"{largura}*(1-v.particle_age/v.particle_lifetime)", f"{altura}*math.min(1, v.particle_age*8)"]
    b["facing_camera_mode"] = "lookat_y"
    return p

def riscos(ident, ns, cor, n=26, vel=9):
    """Faíscas alongadas na direção do movimento."""
    p = particula(ident, ns, celula=0, cor=cor, n=n, vida=.45, tam=1, vel=vel, gravidade=5, raio=.25, aditivo=True)
    b = p["particle_effect"]["components"]["minecraft:particle_appearance_billboard"]
    b["size"] = [".28*(1-v.particle_age/v.particle_lifetime)", ".035"]
    b["facing_camera_mode"] = "lookat_direction"
    return p

def carga(ident, ns, cor, n=40, raio=2.2):
    """Energia sendo sugada para o centro antes do golpe."""
    p = particula(ident, ns, celula=1, cor=cor, n=n, vida=.7, tam=.14, vel=-3.2, raio=raio, continuo=True, aditivo=True)
    c = p["particle_effect"]["components"]
    del c["minecraft:emitter_lifetime_looping"]
    c["minecraft:emitter_lifetime_once"] = {"active_time": .8}
    return p

def criar(ns, mob, cor, lasca):
    p = f"{ns}:{mob}_"
    return {"aura": particula(p+"aura", ns, celula=0, cor=cor, n=6, vida=1.6, tam=.07, vel=.15, gravidade=-.5, raio=.9, continuo=True, aditivo=True),
            "impact": particula(p+"impact", ns, celula=2, cor=lasca, n=28, vida=.8, tam=.11, vel=4, gravidade=14),
            "burst": particula(p+"burst", ns, celula=1, cor=cor, n=45, vida=1.0, tam=.16, vel=5, gravidade=2, raio=.6, aditivo=True),
            "shockwave": particula(p+"shockwave", ns, celula=3, cor=lasca, n=90, vida=.9, tam=.35, vel=9, raio=1.0, disco=True),
            "smoke": fumaca(p+"smoke", ns, lasca), "ring": anel(p+"ring", ns, cor, 5),
            "flash": clarao(p+"flash", ns, cor), "beam": coluna(p+"beam", ns, cor, 5, .5),
            "streak": riscos(p+"streak", ns, cor), "charge": carga(p+"charge", ns, cor)}
