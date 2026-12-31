"""Síntese de sons originais (.ogg mono) para criaturas de pedra ou feras. Requer numpy, scipy e ffmpeg."""
import shutil, subprocess, wave
import numpy as np
from scipy.signal import butter, sosfilt

SR = 44100

def _filtro(x, f, tipo="low"):
    return sosfilt(butter(3, f, tipo, fs=SR, output="sos"), x)

def _env(n, ataque, queda):
    t = np.arange(n)/SR
    return np.minimum(1, t/ataque) * np.exp(-t/queda)

def _voz(rng, dur, f0, f1, aspereza, formantes):
    n = int(SR*dur)
    t = np.arange(n)/SR
    f = np.linspace(f0, f1, n) * (1 + 0.03*np.sin(2*np.pi*5.5*t) + _filtro(rng.standard_normal(n), 25)*aspereza)
    fonte = 2*((np.cumsum(f)/SR) % 1) - 1 + rng.standard_normal(n)*0.25
    som = sum(_filtro(fonte, [c*0.8, c*1.2], "band")*g for c, g in formantes)
    rouco = 1 + 0.45*np.sin(2*np.pi*31*t + _filtro(rng.standard_normal(n), 40)*8)
    return np.tanh(som*rouco*3) * np.sin(np.pi*np.linspace(0, 1, n))**0.6

def _impacto(rng, dur, grave, estalos):
    n = int(SR*dur)
    t = np.arange(n)/SR
    som = np.sin(2*np.pi*grave*t*np.exp(-t*2)) * _env(n, .004, dur/4)
    som += _filtro(rng.standard_normal(n), 900) * _env(n, .002, dur/6) * 1.6
    for _ in range(estalos):
        i = rng.integers(0, max(1, n//2))
        m = min(n-i, int(SR*.03))
        som[i:i+m] += _filtro(rng.standard_normal(m), [600, 4000], "band") * _env(m, .001, .006) * rng.uniform(.4, 1.2)
    return som

def criar(tipo, pasta, semente=1):
    """tipo: 'pedra' ou 'fera'. Devolve {evento: [nomes de arquivo sem extensão]}."""
    pedra = tipo == "pedra"
    form = [(220, 1.6), (560, 1.0), (1100, .4)] if pedra else [(480, 1.3), (1150, 1.0), (2500, .5)]
    base = 55 if pedra else 130
    receitas = {
        "ambient": [lambda r: _voz(r, 1.3, base, base*.8, .5, form)*.7, lambda r: _voz(r, .9, base*1.1, base*.9, .7, form)*.6],
        "hurt": [lambda r: _voz(r, .35, base*2.1, base*1.3, .6, form), lambda r: _voz(r, .3, base*2.4, base*1.5, .8, form)],
        "death": [lambda r: _voz(r, 1.8, base*1.8, base*.45, .9, form)],
        "attack": [lambda r: _voz(r, .5, base*1.4, base*2.2, .8, form)],
        "roar": [lambda r: _voz(r, 1.9, base*2.0, base*1.1, 1.1, form)],
        "step": [lambda r: _impacto(r, .3, 60, 7)*(1 if pedra else .3), lambda r: _impacto(r, .25, 75, 5)*(1 if pedra else .25)],
        "slam": [lambda r: _impacto(r, 1.2, 46, 40)],
    }
    pasta.mkdir(parents=True, exist_ok=True)
    saida = {}
    for k, (evento, vs) in enumerate(receitas.items()):
        for i, f in enumerate(vs):
            rng = np.random.default_rng(semente*100 + k*10 + i)
            x = f(rng)
            if evento in ("roar", "death", "slam"):  # eco curto
                for atraso, g in ((.09, .35), (.17, .2), (.31, .1)):
                    d = int(SR*atraso)
                    x = np.concatenate([x, np.zeros(d)])
                    x[d:] += x[:-d].copy()*g
            x = x / (np.max(np.abs(x)) or 1) * (0.45 if evento in ("step", "ambient") else 0.85)
            nome = f"{evento}{i+1}"
            wav = pasta/f"{nome}.wav"
            with wave.open(str(wav), "wb") as w:
                w.setnchannels(1), w.setsampwidth(2), w.setframerate(SR)
                w.writeframes((x*32767).astype("<i2").tobytes())
            ffmpeg = shutil.which("ffmpeg")
            if ffmpeg:
                subprocess.run([ffmpeg, "-y", "-loglevel", "error", "-i", str(wav), "-c:a", "libvorbis", "-q:a", "4",
                                str(pasta/f"{nome}.ogg")], check=True)
                wav.unlink()
            saida.setdefault(evento, []).append(nome)
    return saida
