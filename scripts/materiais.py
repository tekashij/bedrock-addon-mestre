"""Materiais procedurais. O ruído usa a posição 3D, então não há emenda visível entre faces."""
import math

def _h(x, y, z, s):
    n = (x*374761393 + y*668265263 + z*2147483647 + s*1274126177) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1103515245) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffff) / 65535

def ruido(p, escala, s=0):
    q = [v/escala for v in p]
    i = [math.floor(v) for v in q]
    f = [(v-a)**2*(3-2*(v-a)) for v, a in zip(q, i)]
    total = 0
    for k in range(8):
        d = (k & 1, k >> 1 & 1, k >> 2 & 1)
        peso = 1
        for e in range(3):
            peso *= f[e] if d[e] else 1-f[e]
        total += peso*_h(i[0]+d[0], i[1]+d[1], i[2]+d[2], s)
    return total

def _m(c, f):
    return [v*f for v in c]

def _mix(a, b, t):
    return [x+(y-x)*max(0, min(1, t)) for x, y in zip(a, b)]

def texel(material, c1, c2, p, x, y, w, h, s):
    """Devolve (cor, emite_luz)."""
    grao = _h(x, y, int(p[0]*7+p[2]*13), s) - .5
    n = ruido(p, 5, s)*.65 + ruido(p, 2, s+1)*.35
    if material == "pedra":
        cor = _m(c1, .72 + n*.6 + grao*.12)
        if abs(ruido(p, 6, s+2) - .5) < .028:
            cor = _m(c1, .48)  # rachadura
        return cor, False
    if material == "musgo":
        return _mix(_m(c1, .7 + grao*.3), c2, (n-.42)*5), False
    if material == "madeira":
        veio = math.sin((p[0]+p[2])*2.3 + ruido([p[0], p[1]*.2, p[2]], 3, s)*7)
        return _m(c1, .9 + veio*.16 + grao*.1), False
    if material == "pelo":
        fio = ruido([p[0]*2.2, p[1]*.55, p[2]*2.2], 1.6, s)
        return _m(_mix(c1, c2, (n-.55)*3), .74 + fio*.55 + grao*.1), False
    if material == "metal":
        faixa = math.sin((x+y)*.7)*.12
        rebite = w > 5 and h > 5 and x in (1, w-2) and y in (1, h-2)
        return _m(c1, 1.45 if rebite else .92 + faixa + n*.18), False
    if material == "osso":
        return _m(c1, .86 + (y/max(1, h))*-.12 + n*.3 + grao*.06), False
    if material == "cristal":  # facetas diagonais, base funda, ponta clara e faíscas
        faceta = ((x*2 + y) // 3 + (x - y*2)//5) % 3
        alto = 1 - (y + .5)/max(1, h)
        cor = _mix(_m(c1, .62), c1, alto*1.6)
        cor = _mix(cor, (255, 255, 255), (0, .18, .42)[faceta]*(.4 + alto) + (.4 if x == 0 or y == 0 else 0))
        if _h(x, y, int(p[1]*3), s+9) > .94:
            cor = [255, 255, 255]
        return cor, True
    if material == "energia":  # plasma: núcleo quase branco, borda saturada
        cx = 1 - abs((x + .5)/w - .5)*2
        cy = 1 - abs((y + .5)/h - .5)*2
        t = min(cx, cy)*.7 + (ruido(p, 2.5, s+4) - .5)*.9
        return _mix(_m(c1, .85), (255, 255, 255), t), True
    if material == "placa":  # blindagem: painéis com fresta, chanfro e arranhões
        passo = 7
        a, b = (p[1] + .5) % passo, (p[0]*.6 + p[2]*.6 + p[1]*.25) % (passo + 3)
        if a < 1 or b < 1:
            return _m(c1, .45), False
        f = 1.38 if a >= passo-1 else 1.18 if b < 2 else .86 + n*.28 + grao*.07
        if ruido([p[0]*4, p[1]*.7, p[2]*4], 2, s+5) > .74:
            f *= 1.25
        return _m(c1, f), False
    if material == "circuito":  # metal escuro com trilhas de energia (cor2)
        u, v, t = (int(math.floor(q/2)) for q in (p[0], p[1], p[2]))
        linha_h = v % 4 == 0 and _h((u+t)//3, v, 0, s+6) > .45
        linha_v = (u+t) % 5 == 0 and _h(u+t, v//3, 1, s+6) > .5
        if (linha_h or linha_v) and w > 2 and h > 2:
            return _mix(c2, (255, 255, 255), max(0, grao)*.7), True
        return _m(c1, .8 + n*.35 + grao*.1 + (.3 if y == 0 else 0)), False
    if material == "brasa":
        if abs(ruido(p, 4, s+3) - .5) < .05:
            return _mix(c2, (255, 240, 180), grao+.3), True
        return _m(c1, .65 + n*.6 + grao*.15), False
    if material == "brilho":
        return _mix(c1, (255, 255, 255), max(0, grao)*.8), True
    return _m(c1, .9 + n*.2 + grao*.08), False
