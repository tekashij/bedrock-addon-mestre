// Chefes, lâminas de chefe, selos de invocação e drops de materiais
import { world, system, ItemStack, GameMode } from "@minecraft/server";

const CHEFES = {
  "lu:chefe_evocador": { nome: "Arquimago Evocador", set: "evocation_knight", armaVisual: "lu:lamina_evocador", espada: "lu:lamina_evocador", el: "arcano", poderes: ["presas", "runas", "enxame", "prisao", "selo_arcano"], falas: ["abriu o grimório proibido!", ""], anim: "evocador", lamina: "runas" },
  "lu:chefe_heroi": { drop: "lu:excalibur", nome: "Herói Caído", set: "hero", armaVisual: "lu:excalibur", espada: "lu:lamina_heroi", el: "luz", poderes: ["espadas", "investida", "cravar", "escudo", "julgamento"], falas: ["se levanta outra vez!", ""], anim: "heroi", lamina: "espadas" },
  "lu:chefe_valquiria": { drop: "lu:war_flaming_lance", nome: "Malenia", set: "malenia", armaVisual: "lu:lamina_valquiria", espada: "lu:lamina_valquiria", el: "sangue", poderes: ["danca", "corte_rapido", "ecos", "lancas", "mergulho", "julgamento_escarlate", "tempestade", "podridao"], falas: ["A Deusa da Podridão desperta!", "A podridão escarlate consome tudo!"], anim: "valquiria", lamina: "flor", fases: 3, faseLimite: 0.68 },
  "lu:chefe_senhor": { drop: "lu:soul_reaper", nome: "Senhor das Trevas", set: "dark_lord", armaVisual: "lu:soul_reaper", espada: "lu:lamina_senhor", el: "sombra", poderes: ["corte", "meteoro", "buraco", "passo", "maldicao", "legiao"], falas: ["apaga a luz do mundo!", ""], anim: "senhor", lamina: "meteoro" },
  "lu:chefe_sentinela": { drop: "lu:garra_sombria", nome: "Sentinela do Túmulo", set: "grave_sentinel", armaVisual: "lu:garra_sombria", espada: "lu:lamina_sentinela", el: "vazio", poderes: ["agarrar", "cortes", "lapides", "correntes", "mortos", "nevoa"], falas: ["chama o cemitério inteiro!", ""], anim: "sentinela", lamina: "lapides" },
};
for (const chefe of Object.values(CHEFES)) chefe.fases = 3;
const SOM_CHEFE = {
  "lu:chefe_evocador": "evocador",
  "lu:chefe_heroi": "heroi",
  "lu:chefe_valquiria": "malenia",
  "lu:chefe_senhor": "senhor",
  "lu:chefe_sentinela": "sentinela",
};
const SELOS = {
  "lu:selo_evocador": "lu:chefe_evocador",
  "lu:selo_heroi": "lu:chefe_heroi",
  "lu:selo_valquiria": "lu:chefe_valquiria",
  "lu:selo_senhor": "lu:chefe_senhor",
  "lu:selo_sentinela": "lu:chefe_sentinela",
};
const ESPADAS = Object.fromEntries(Object.values(CHEFES).map((c) => [c.espada, c]));
const PECAS = ["helmet", "chestplate", "leggings", "boots"];
const chefesAtivos = new Map();
// conjuntos normais que podem cair de mobs vanilla fortes
export const COMUNS = ["chess_board_knight", "crucible_knight", "dawncrest", "dead_gladiator", "evening_ghost", "flesh_of_the_feaster", "fog_guard", "forgotten_trace", "gilded_hunt", "ornstein", "ronin", "silver_knight", "spark_of_dawn", "thief", "wandering_wizard", "wind_worshipper", "nature_knight"];

const tentar = (r, fn) => { try { return fn(); } catch (e) { console.warn(`[Lendas] ${r}: ${e}`); } };
const fx = (dim, el, tipo, pos) => { try { dim.spawnParticle(`lu:${el}_${tipo}`, pos); } catch { /* bloco não carregado */ } };
const fxChefe = (u, el, tipo, pos) => {
  try { u.dimension.spawnParticle(`lu:boss_${tipo}`, pos); }
  catch { fx(u.dimension, el, "burst", pos); }
};
const avisoChefe = (u, fase) => {
  tentar("aviso chefe", () => {
    somChefe(u, "hit", 0.5);
    for (const p of u.dimension.getPlayers({ location: u.location, maxDistance: 32 })) {
      try {
        p.onScreenDisplay?.setTitle(
          { translate: `entity.${u.typeId}.name` },
          { subtitle: { translate: "lu.message.phase_label", with: [String(fase)] }, fadeInDuration: 0, stayDuration: 24, fadeOutDuration: 6 }
        );
      }
      catch { world.sendMessage({ translate: "lu.message.phase_warning" }); }
    }
  });
};
const som = (dim, id, pos, volume = 1, pitch = 1) => { try { dim.playSound(id, pos, { volume, pitch }); } catch { /* bloco não carregado */ } };
function somChefe(u, tipo, volume = 1) {
  const chefe = SOM_CHEFE[u.typeId];
  if (!chefe) return;
  tentar("som de chefe", () => u.dimension.playSound(`lu.boss.${chefe}.${tipo}`, u.location, { volume }));
}
world.afterEvents.entitySpawn.subscribe(({ entity }) => tentar("aparição de chefe", () => {
  if (!CHEFES[entity.typeId]) return;
  chefesAtivos.set(entity.id, entity);
  somChefe(entity, "appear", 1.2);
  fx(entity.dimension, CHEFES[entity.typeId].el, "ring", entity.location);
  fx(entity.dimension, CHEFES[entity.typeId].el, "burst", alto(entity.location, 1));
}));
if (world.afterEvents.entityLoad?.subscribe) {
  world.afterEvents.entityLoad.subscribe(({ entity }) => {
    if (CHEFES[entity.typeId]) chefesAtivos.set(entity.id, entity);
  });
}
const soma = (a, b, k = 1) => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });
const alto = (p, h = 1) => soma(p, { x: 0, y: h, z: 0 });
const roda = (c, g, r, h = 0) => ({ x: c.x + Math.cos(g) * r, y: c.y + h, z: c.z + Math.sin(g) * r });
const depois = (t, fn) => system.runTimeout(() => tentar("poder", fn), t);
const circulo = (dim, el, c, r, n = 10) => { for (let i = 0; i < n; i++) fx(dim, el, "trail", roda(c, (i * 6.283) / n, r, 0.2)); };

// quem o poder acerta: chefe acerta jogadores; jogador (com a lâmina) acerta criaturas
function alvosDe(u, centro, raio) {
  const dim = u.dimension;
  if (u.typeId === "minecraft:player")
    return dim.getEntities({ location: centro, maxDistance: raio }).filter((e) => {
      if (e.id === u.id || e.typeId === "minecraft:player" || e.typeId === "minecraft:villager" || e.typeId === "minecraft:wandering_trader") return false;
      if (e.matches({ families: ["animal"] })) return false;
      return e.getComponent("minecraft:health") && !e.getComponent("minecraft:is_tamed");
    });
  if (!CHEFES[u.typeId]) return [];
  const contribuicoes = danoPorJogador.get(u.id);
  const jogadoresAtivos = contribuicoes
    ? dim.getPlayers({ location: centro, maxDistance: raio }).filter((p) =>
        contribuicoes.has(p.id) && p.getGameMode() !== GameMode.Creative && p.getGameMode() !== "Spectator")
    : [];
  const outrosChefes = dim.getEntities({ families: ["lu_chefe"], location: centro, maxDistance: raio })
    .filter((e) => e.id !== u.id && CHEFES[e.typeId] && vivo(e));
  return [...outrosChefes, ...jogadoresAtivos];
}
function ferir(u, e, dano) {
  if (!u.isValid || !e.isValid) return;
  const danoAplicado = e.typeId === "minecraft:player" && u.typeId.startsWith("lu:chefe_") ? dano * 1.25 : dano;
  tentar("dano", () => e.applyDamage(danoAplicado, { cause: "entityAttack", damagingEntity: u }));
}
// ---------- apoio ----------
const vivo = (e) => e && e.isValid;
const jogador = (e) => e.typeId === "minecraft:player";
const plano = (de, para) => { const x = para.x - de.x, z = para.z - de.z, n = Math.hypot(x, z) || 1; return { x: x / n, z: z / n, d: n }; };
function curar(u, q) {
  if (!vivo(u) || jogador(u)) return;
  const v = u.getComponent("minecraft:health");
  if (v) v.setCurrentValue(Math.min(v.effectiveMax, v.currentValue + q));
}
const efeito = (e, nome, ticks, amp = 0) => tentar("efeito", () => e.addEffect(nome, ticks, { amplifier: amp }));
const empurra = (e, x, z, v) => tentar("empurrão", () => e.applyKnockback({ x, z }, v));
function golpe(u, el, pos, raio, dano, depoisDe) {
  fx(u.dimension, el, "ring", alto(pos, 0.2)); fx(u.dimension, el, "burst", alto(pos, 0.8));
  som(u.dimension, `lu.${el}.hit`, pos);
  const acertados = alvosDe(u, pos, raio);
  for (const e of acertados) { ferir(u, e, dano); if (depoisDe) depoisDe(e); }
  return acertados.length;
}
// aviso no chão por "ticks" antes do impacto, para dar chance de desviar
function marca(u, el, pos, raio, ticks, fim) {
  for (let t = 0; t < ticks; t += 6) depois(t, () => vivo(u) && circulo(u.dimension, el, pos, raio * (0.4 + 0.6 * (t / ticks)), 8));
  depois(ticks, () => vivo(u) && fim());
}
// desloca o chefe em arco, um passo por tick
function voo(u, fim, ticks, altura, chegou) {
  const ini = { ...u.location };
  for (let t = 1; t <= ticks; t++) depois(t, () => {
    if (!vivo(u)) return;
    const k = t / ticks;
    tentar("voo", () => u.teleport({ x: ini.x + (fim.x - ini.x) * k, y: ini.y + (fim.y - ini.y) * k + Math.sin(k * Math.PI) * altura, z: ini.z + (fim.z - ini.z) * k }, { facingLocation: { x: fim.x, y: fim.y + 1, z: fim.z } }));
    if (t === ticks && chegou) chegou();
  });
}
const rastro = (dim, el, a, b, n = 12) => { for (let i = 0; i <= n; i++) fx(dim, el, "trail", soma(a, { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, i / n)); };
function invoca(u, tipo, max, raio, el) {
  const ja = u.dimension.getEntities({ type: tipo, location: u.location, maxDistance: 24 }).length;
  for (let i = ja; i < max; i++) {
    const p = roda(u.location, (i * 6.283) / max, raio, 0.5);
    fx(u.dimension, el, "burst", p);
    const entidade = tentar("invocação", () => u.dimension.spawnEntity(tipo, p));
    if (entidade) {
      if (!convocados.has(u.id)) convocados.set(u.id, new Set());
      convocados.get(u.id).add(entidade);
    }
  }
}

// Cada chefe tem poderes só dele. "f" é a fase (1, 2 ou 3).
const PODERES = {
  // ---- Arquimago Evocador: controle do campo ----
  presas: { dur: 32, usar(u, el, a, f) {
    const o = { ...u.location }, base = plano(o, a.location), bracos = f > 1 ? 5 : 3;
    for (let b = 0; b < bracos; b++) for (let i = 2; i < 14; i++) depois(14 + i * 2, () => {
      if (!vivo(u)) return;
      const g = Math.atan2(base.z, base.x) + ((b - (bracos - 1) / 2) * 0.45) + i * 0.04;
      u.dimension.spawnEntity("minecraft:evocation_fang", { x: o.x + Math.cos(g) * i, y: o.y, z: o.z + Math.sin(g) * i });
    });
  } },
  enxame: { dur: 40, usar(u, el, a, f) { depois(16, () => vivo(u) && invoca(u, "minecraft:vex", f > 1 ? 5 : 3, 2.5, el)); } },
  runas: { dur: 44, usar(u, el, a, f) {
    for (let onda = 0; onda < (f > 1 ? 3 : 2); onda++) depois(8 + onda * 14, () => {
      for (const x of alvosDe(u, u.location, 28)) { const c = { ...x.location }; marca(u, el, c, 3, 20, () => golpe(u, el, c, 3, 13)); }
    });
  } },
  prisao: { dur: 46, usar(u, el, a, f) {
    depois(10, () => { for (const x of alvosDe(u, u.location, 20)) { efeito(x, "levitation", 22, 2); fx(u.dimension, el, "ring", x.location); } });
    depois(33, () => { for (const x of alvosDe(u, u.location, 24)) { tentar("solta", () => x.removeEffect("levitation")); ferir(u, x, 8 + f * 3); empurra(x, 0, 0, -1.2); } });
  } },
  selo_arcano: { anim: "runas", dur: 54, usar(u, el, a, f) {
    const alvos = alvosDe(u, u.location, 26).slice(0, f > 1 ? 3 : 2);
    for (let i = 0; i < alvos.length; i++) {
      const alvo = alvos[i], centro = { ...alvo.location };
      fxChefe(u, el, "arcano_runas", alto(centro, 0.15));
      marca(u, el, centro, 3.5, 24, () => {
        const n = golpe(u, el, centro, 3.5, 18 + f * 7, (x) => {
          efeito(x, "slowness", 35, 2);
          empurra(x, 0, 0, 0.45);
        });
        if (n) curar(u, 25 * n);
      });
    }
  } },
  // ---- Herói Caído: duelo ----
  espadas: { dur: 38, usar(u, el, a, f) {
    for (let n = 0; n < (f > 1 ? 5 : 3); n++) depois(6 + n * 7, () => {
      const x = alvosDe(u, u.location, 7)[0]; if (!x) return;
      const c = { ...x.location };
      marca(u, el, c, 2.5, 8, () => {
        const d = plano(u.location, x.location);
        golpe(u, el, c, 2.5, 15 + f * 3, (v) => empurra(v, d.x, d.z, 0.35));
      });
    });
  } },
  investida: { dur: 44, usar(u, el, a, f) {
    for (let n = 0; n < 3; n++) depois(8 + n * 12, () => {
      if (!vivo(u) || !vivo(a)) return;
      const d = plano(u.location, a.location), fim = { x: a.location.x + d.x * 2.5, y: a.location.y, z: a.location.z + d.z * 2.5 };
      rastro(u.dimension, el, alto(u.location), alto(fim));
      voo(u, fim, 4, 0, () => golpe(u, el, { ...a.location }, 3.5, 11, (x) => empurra(x, d.x, d.z, 0.3)));
    });
  } },
  escudo: { dur: 42, usar(u, el, a, f) {
    efeito(u, "resistance", 60, 3); depois(4, () => vivo(u) && curar(u, 25 * f));
    for (let t = 8; t < 36; t += 7) depois(t, () => vivo(u) && golpe(u, el, { ...u.location }, 4, 5, (x) => { const d = plano(u.location, x.location); empurra(x, d.x * 2, d.z * 2, 0.45); }));
  } },
  julgamento: { dur: 40, usar(u, el, a, f) {
    const c = { ...a.location };
    fxChefe(u, el, "luz_julgamento", alto(c, 0.15));
    marca(u, el, c, 5, 22, () => {
      golpe(u, el, c, 5, 20);
      for (let r = 7; r <= 13; r += 3) depois((r - 5) * 2, () => { circulo(u.dimension, el, c, r, 20); for (const x of alvosDe(u, c, r + 0.8)) if (plano(c, x.location).d > r - 1.5 && x.location.y - c.y < 1) ferir(u, x, 10); });
    });
    depois(10, () => vivo(u) && voo(u, c, 12, 6));
  } },
  cravar: { anim: "julgamento", dur: 40, usar(u, el, a, f) {
    const c = { ...a.location };
    marca(u, el, c, 2.4, 14, () => {
      for (const x of alvosDe(u, c, 2.6)) {
        efeito(x, "slowness", 36, 6);
        efeito(x, "weakness", 36, 1);
        ferir(u, x, 20 + f * 4);
        fx(u.dimension, el, "burst", alto(x.location, 0.2));
      }
    });
  } },
  // ---- Senhor das Trevas: escuridão e gravidade ----
  corte: { anim: "atacar2", dur: 44, usar(u, el, a, f) {
    const ondas = f > 1 ? 2 : 1;
    for (let onda = 0; onda < ondas; onda++) {
      fxChefe(u, el, "sombra_corte", alto(u.location, 1.2));
      for (let t = 0; t < 10; t += 3) depois(t + onda * 15, () => {
        if (!vivo(u) || !vivo(a)) return;
        const d = plano(u.location, a.location), fim = { x: u.location.x + d.x * 17, y: u.location.y, z: u.location.z + d.z * 17 };
        rastro(u.dimension, el, alto(u.location, 1.3), alto(fim, 1.3), 24);
      });
      depois(12 + onda * 15, () => {
        if (!vivo(u) || !vivo(a)) return;
        const d = plano(u.location, a.location), feitos = new Set();
        for (let i = 2; i <= 16; i += 2) {
          const c = { x: u.location.x + d.x * i, y: a.location.y, z: u.location.z + d.z * i };
          for (const x of alvosDe(u, c, 1.5)) if (!feitos.has(x.id)) {
            feitos.add(x.id);
            ferir(u, x, 18 + f * 7);
            efeito(x, "darkness", 240, 0);
            efeito(x, "wither", 200, f - 1);
          }
        }
      });
    }
  } },
  buraco: { dur: 62, usar(u, el, a, f) {
    const c = { ...a.location };
    for (let t = 12; t < 52; t += 4) depois(t, () => {
      if (!vivo(u)) return;
      circulo(u.dimension, el, c, 1 + ((52 - t) % 16) / 3, 14); fx(u.dimension, el, "burst", alto(c, 1));
      for (const x of alvosDe(u, c, 12)) { const d = plano(x.location, c); empurra(x, d.x * 0.45, d.z * 0.45, 0.05); if (d.d < 3) ferir(u, x, 7 + f * 3); }
    });
    depois(54, () => vivo(u) && golpe(u, el, c, 4.5, 22 + f * 8, (x) => efeito(x, "darkness", 120)));
  } },
  meteoro: { dur: 50, usar(u, el, a, f) {
    for (let n = 0; n < 4 + f * 2; n++) depois(10 + n * 3, () => {
      const l = alvosDe(u, u.location, 30); if (!l.length) return;
      const x = l[n % l.length];
      const c = { x: x.location.x + Math.random() * 8 - 4, y: x.location.y, z: x.location.z + Math.random() * 8 - 4 };
      marca(u, el, c, 3, 24, () => golpe(u, el, c, 3, 15 + f * 6));
      for (let t = 0; t < 12; t++) depois(12 + t, () => fx(u.dimension, el, "burst", alto(c, 14 - t * 1.2)));
    });
  } },
  passo: { dur: 38, usar(u, el, a, f) {
    for (let n = 0; n < f; n++) depois(7 + n * 9, () => {
      if (!vivo(u) || !vivo(a)) return;
      const v = a.getViewDirection(), atras = soma(a.location, { x: v.x, y: 0, z: v.z }, n % 2 ? 2 : -2);
      fx(u.dimension, el, "burst", alto(u.location));
      tentar("passo", () => u.teleport(atras, { facingLocation: a.location }));
      marca(u, el, atras, 3.2, 8, () => golpe(u, el, atras, 3.2, 13 + f * 5));
    });
  } },
  maldicao: { dur: 46, usar(u, el, a, f) {
    depois(14, () => { for (const x of alvosDe(u, u.location, 22)) { rastro(u.dimension, el, alto(u.location, 2), alto(x.location)); efeito(x, "wither", 220, f - 1); efeito(x, "darkness", 240); efeito(x, "weakness", 100); } });
    for (let t = 24; t <= 44; t += 10) depois(t, () => { for (const x of alvosDe(u, u.location, 22)) { rastro(u.dimension, el, alto(x.location), alto(u.location, 2), 8); efeito(x, "wither", 120, f - 1); ferir(u, x, 4 + f * 2); curar(u, (u.getComponent("minecraft:health")?.effectiveMax ?? 500) * 0.024 * f); } });
  } },
  legiao: { anim: "maldicao", dur: 52, usar(u, el, a, f) {
    const quantidade = f > 1 ? 4 : 2;
    depois(14, () => {
      if (!vivo(u)) return;
      circulo(u.dimension, el, u.location, 3.5, 16);
      invoca(u, "minecraft:wither_skeleton", quantidade, 3.5, el);
    });
  } },
  // ---- Sentinela do Túmulo: cemitério ----
  mortos: { dur: 50, usar(u, el, a, f) {
    depois(18, () => vivo(u) && invoca(u, "minecraft:skeleton", 2 + f, 4, el));
    if (f > 1) depois(30, () => vivo(u) && invoca(u, "minecraft:wither_skeleton", 2, 3, el));
  } },
  lapides: { dur: 38, usar(u, el, a, f) {
    const o = { ...u.location }, d = plano(o, a.location), linhas = f > 1 ? [-0.55, 0, 0.55] : [0];
    for (const l of linhas) for (let i = 2; i < 15; i += 2) depois(14 + i, () => {
      if (!vivo(u)) return;
      const g = Math.atan2(d.z, d.x) + l, p = { x: o.x + Math.cos(g) * i, y: o.y, z: o.z + Math.sin(g) * i };
      for (let h = 0; h < 4; h++) fx(u.dimension, el, "trail", alto(p, h * 0.5));
      golpe(u, el, p, 1.8, 12, (x) => empurra(x, 0, 0, 0.8));
    });
  } },
  nevoa: { dur: 50, usar(u, el, a, f) {
    for (let t = 8; t < 110; t += 8) depois(t, () => {
      if (!vivo(u)) return;
      circulo(u.dimension, el, u.location, 6, 16); fx(u.dimension, el, "aura", u.location);
      for (const x of alvosDe(u, u.location, 6)) { efeito(x, "poison", 60, f - 1); efeito(x, "nausea", 100); ferir(u, x, 3); }
    });
  } },
  correntes: { dur: 46, usar(u, el, a, f) {
    depois(14, () => { for (const x of alvosDe(u, u.location, 22)) { rastro(u.dimension, el, alto(u.location, 1.5), alto(x.location), 16); efeito(x, "slowness", 60, 3); } });
    depois(29, () => { for (const x of alvosDe(u, u.location, 22)) { const d = plano(x.location, u.location); empurra(x, d.x * Math.min(3, d.d * 0.3), d.z * Math.min(3, d.d * 0.3), 0.4); ferir(u, x, 9 + f * 2); } });
  } },
  agarrar: { anim: "atacar2", dur: 58, usar(u, el, a, f) {
    const c = { ...a.location };
    fxChefe(u, el, "vazio_cadeia", alto(u.location, 1.2));
    marca(u, el, c, 2.6, 14, () => {
      if (!vivo(u) || !vivo(a) || plano(u.location, a.location).d > 6) return;
      const d = plano(u.location, a.location);
      efeito(a, "slowness", 24, 7);
      efeito(a, "weakness", 24, 2);
      tentar("agarrão", () => a.teleport({ x: u.location.x + d.x * 1.25, y: u.location.y + 0.8, z: u.location.z + d.z * 1.25 }, { facingLocation: u.location }));
      fx(u.dimension, el, "burst", alto(u.location, 1.5));
      depois(10, () => {
        if (!vivo(u) || !vivo(a)) return;
        const away = plano(u.location, a.location);
        ferir(u, a, 16 + f * 5);
        efeito(a, "levitation", 8, 1);
        tentar("arremesso", () => a.applyImpulse({ x: away.x * 2.5, y: 1.1, z: away.z * 2.5 }));
      });
    });
  } },
  cortes: { anim: "atacar", dur: 40, usar(u, el, a, f) {
    for (let onda = 0; onda < (f > 1 ? 3 : 2); onda++) {
      depois(8 + onda * 10, () => {
        if (!vivo(u) || !vivo(a)) return;
        const d = plano(u.location, a.location), fim = { x: u.location.x + d.x * 9, y: u.location.y, z: u.location.z + d.z * 9 };
        rastro(u.dimension, el, alto(u.location, 1.2), alto(fim, 1.2), 16);
        const c = { ...a.location };
        marca(u, el, c, 2.8, 8, () => golpe(u, el, c, 2.8, 15 + f * 3, (x) => empurra(x, d.x, d.z, 0.5)));
      });
    }
  } },
  // ---- Malenia: a mais forte ----
  corte_rapido: { anim: "atacar", dur: 20, usar(u, el, a, f) {
    const c = { ...a.location }, d = plano(u.location, a.location);
    marca(u, el, c, 2.6, 6, () => golpe(u, el, { ...a.location }, 2.7, 13 + f * 6, (x) => {
      empurra(x, d.x, d.z, 0.28);
      curar(u, 8 + f * 8);
    }));
  } },
  ecos: { anim: "atacar2", dur: 54, usar(u, el, a, f) {
    const golpes = f > 1 ? 5 : 3;
    for (let n = 0; n < golpes; n++) depois(8 + n * 8, () => {
      if (!vivo(u) || !vivo(a)) return;
      const vel = a.getVelocity();
      const alvo = {
        x: a.location.x + vel.x * 5 + (n % 2 ? 1.5 : -1.5),
        y: a.location.y,
        z: a.location.z + vel.z * 5 + (n % 2 ? -1.5 : 1.5),
      };
      rastro(u.dimension, el, alto(u.location, 1.2), alto(alvo, 1.2), 10);
      marca(u, el, alvo, 2.4, 6, () => {
        if (!vivo(u)) return;
        const acertados = golpe(u, el, alvo, 2.4, 12 + f * 7, (x) => {
          efeito(x, "wither", 80, f - 1);
          const d = plano(u.location, x.location);
          empurra(x, d.x * 0.3, d.z * 0.3, 0.12);
        });
        if (acertados) curar(u, 12 * f);
      });
    });
  } },
  podridao: { anim: "flor", dur: 56, usar(u, el, a, f) {
    const c = { ...u.location }, raio = f > 1 ? 11 : 8;
    fxChefe(u, el, "sangue_podridao", alto(c, 0.15));
    marca(u, el, c, raio, 24, () => {
      for (let onda = 0; onda < (f > 1 ? 3 : 2); onda++) depois(onda * 8, () => {
        circulo(u.dimension, el, c, raio - onda * 1.5, 20);
        const n = golpe(u, el, c, raio - onda * 1.5, 9 + f * 3, (x) => {
          efeito(x, "wither", 100, f - 1);
          efeito(x, "poison", 100, f - 1);
          const d = plano(u.location, x.location);
          empurra(x, d.x * 0.32, d.z * 0.32, 0.14);
        });
        curar(u, n * (8 + f * 4));
      });
    });
  } },
  danca: { dur: 52, usar(u, el, a, f) {
    const sequencia = f > 1
      ? [[7, 12], [15, 12], [23, 15], [31, 17], [39, 19], [47, 24]]
      : [[8, 11], [18, 11], [28, 14], [38, 18]];
    let curaTotal = 0;
    for (const [t, dano] of sequencia) depois(t, () => {
      if (!vivo(u) || !vivo(a)) return;
      const d = plano(u.location, a.location), fim = { x: a.location.x - d.x * 1.8, y: a.location.y, z: a.location.z - d.z * 1.8 };
      fxChefe(u, el, "sangue_danca", alto(fim, 0.15));
      rastro(u.dimension, el, alto(u.location), alto(fim));
      voo(u, fim, f > 1 ? 2 : 3, f > 1 ? 0.5 : 0.3, () => golpe(u, el, { ...a.location }, 3.8, dano + f * 3, (x) => {
        const cura = Math.min(75 / sequencia.length, 6 + f * 4, 75 - curaTotal);
        curaTotal += cura;
        curar(u, cura);
        empurra(x, d.x, d.z, f > 1 ? 0.68 : 0.42);
        efeito(x, "slowness", 18, f);
      }));
    });
  } },
  flor: { dur: 54, usar(u, el, a, f) {
    const c = { ...u.location };
    marca(u, el, c, 9, 30, () => {
      const n = golpe(u, el, c, 9, 22 + f * 4, (x) => { efeito(x, "wither", 100, 1); const d = plano(c, x.location); empurra(x, d.x * 2, d.z * 2, 0.7); });
      for (let r = 2; r <= 9; r += 1.5) circulo(u.dimension, el, c, r, 18);
      curar(u, 60 * n);
    });
    for (let t = 30; t < 46; t += 3) depois(t, () => { for (let i = 0; i < 6; i++) fx(u.dimension, el, "burst", roda(c, i * 1.05 + t * 0.2, (t - 28) * 0.45, 1.5)); });
  } },
  mergulho: { dur: 48, usar(u, el, a, f) {
    for (let n = 0; n < (f > 2 ? 2 : 1); n++) depois(n * 34, () => {
      if (!vivo(u) || !vivo(a)) return;
      const c = { ...a.location };
      marca(u, el, c, 5.5, 26, () => golpe(u, el, c, 5.5, 26 + f * 3, (x) => empurra(x, 0, 0, 1.1)));
      depois(12, () => vivo(u) && voo(u, c, 14, 10));
    });
  } },
  lancas: { dur: 48, usar(u, el, a, f) {
    for (let n = 0; n < 4 + f * 3; n++) depois(10 + n * 3, () => {
      const l = alvosDe(u, u.location, 30); if (!l.length) return;
      const x = l[n % l.length], v = x.getVelocity();
      const c = { x: x.location.x + v.x * 8 + (n % 3 ? Math.random() * 5 - 2.5 : 0), y: x.location.y, z: x.location.z + v.z * 8 + (n % 3 ? Math.random() * 5 - 2.5 : 0) };
      marca(u, el, c, 2, 16, () => golpe(u, el, c, 2, 14 + f * 2, (e) => {
        const d = plano(u.location, e.location);
        empurra(e, d.x * 0.28, d.z * 0.28, 0.12);
      }));
      for (let t = 0; t < 8; t++) depois(8 + t, () => { for (let h = 0; h < 4; h++) fx(u.dimension, el, "trail", alto(c, 10 - t * 1.3 + h * 0.5)); });
    });
  } },
  tempestade: { dur: 70, usar(u, el, a, f) {
    for (let t = 10; t <= (f > 1 ? 62 : 60); t += 6) depois(t, () => {
      if (!vivo(u) || !vivo(a)) return;
      const d = plano(u.location, a.location);
      if (d.d > 1.5) tentar("tempestade", () => u.tryTeleport({ x: u.location.x + d.x * 0.9, y: u.location.y, z: u.location.z + d.z * 0.9 }));
      for (let i = 0; i < 3; i++) fx(u.dimension, el, "trail", roda(u.location, t * 0.5 + i * 2.094, 4.5, 0.5 + (i % 3) * 0.7));
      circulo(u.dimension, el, u.location, 4.5, 10);
      golpe(u, el, { ...u.location }, 4.7, 7 + f * 3, (x) => {
        const afastar = plano(u.location, x.location);
        empurra(x, afastar.x, afastar.z, f > 1 ? 0.62 : 0.38);
        curar(u, 10 * f);
      });
    });
  } },
  julgamento_escarlate: { anim: "julgamento", dur: 40, usar(u, el, a, f) {
    const o = { ...u.location }, d = plano(o, a.location);
    for (let t = 0; t < 20; t += 5) depois(t, () => vivo(u) && rastro(u.dimension, el, alto(o, 1), alto({ x: o.x + d.x * 18, y: o.y, z: o.z + d.z * 18 }, 1), 12));
    depois(22, () => {
      if (!vivo(u)) return;
      const feitos = new Set();
      for (let i = 1; i <= 18; i++) for (const x of alvosDe(u, { x: o.x + d.x * i, y: o.y, z: o.z + d.z * i }, 2)) if (!feitos.has(x.id)) { feitos.add(x.id); ferir(u, x, 28 + f * 4); efeito(x, "slowness", 60, 2); empurra(x, d.x * 0.35, d.z * 0.35, 0.14); }
      voo(u, { x: o.x + d.x * 14, y: o.y, z: o.z + d.z * 14 }, 4, 0);
    });
  } },
};

// ---------- inteligência ----------
const PODERES_PROXIMOS = new Set(["agarrar", "cortes", "espadas", "cravar", "investida", "escudo", "passo", "corte_rapido", "danca", "tempestade", "mergulho"]);
const PODERES_DISTANTES = new Set(["presas", "meteoro", "julgamento_escarlate", "lancas", "correntes", "selo_arcano"]);
function sortearPoder(c, u, alvo, fase, estado) {
  const distancia = plano(u.location, alvo.location).d;
  let opcoes = c.poderes.filter((nome) => {
    if (distancia > 12 && PODERES_PROXIMOS.has(nome)) return false;
    if (distancia < 3.2 && PODERES_DISTANTES.has(nome)) return false;
    return true;
  });
  if (!opcoes.length) opcoes = c.poderes;
  const semRepetir = opcoes.filter((nome) => nome !== estado.ultimoPoder);
  if (semRepetir.length) opcoes = semRepetir;
  if (fase === 3 && Math.random() < 0.65) {
    const fortes = opcoes.filter((nome) => PODERES[nome].dur >= 40);
    if (fortes.length) opcoes = fortes;
  }
  const poder = opcoes[Math.floor(Math.random() * opcoes.length)];
  estado.ultimoPoder = poder;
  return poder;
}
const relogio = new Map();
// Chefes enfrentam outros chefes próximos; jogador só entra no alvo após causar dano.
const provocado = new Map();
const maleniaAtingida = new Map();
const danoPorJogador = new Map();
const convocados = new Map();
const musicaEm = new Map();
const ultimoSomDano = new Map();
const jogadoresProvocados = new Map();
const CALMA = 20 * 45; // 45 s sem apanhar nem acertar ninguém e ele se acalma
function escolherAlvo(u) {
  const candidatos = alvosDe(u, u.location, 32);
  if (!candidatos.length) return undefined;
  const contribuicoes = danoPorJogador.get(u.id);
  return candidatos.reduce((melhor, atual) => {
    if (!melhor) return atual;
    const danoAtual = contribuicoes?.get(atual.id) ?? 0;
    const danoMelhor = contribuicoes?.get(melhor.id) ?? 0;
    if (danoAtual !== danoMelhor) return danoAtual > danoMelhor ? atual : melhor;
    return plano(u.location, atual.location).d < plano(u.location, melhor.location).d ? atual : melhor;
  }, undefined);
}
world.afterEvents.entityHurt.subscribe(({ hurtEntity: e, damageSource, damage }) => tentar("provocação", () => {
  const u = damageSource.damagingEntity;
  if (!vivo(u) || !vivo(e)) return;
  if (CHEFES[e.typeId] && jogador(u)) {
    u.addTag("lu_boss_provoked");
    jogadoresProvocados.set(u.id, { jogador: u, tick: system.currentTick });
    provocado.set(e.id, system.currentTick);
    if (!danoPorJogador.has(e.id)) danoPorJogador.set(e.id, new Map());
    const contribuicao = danoPorJogador.get(e.id);
    contribuicao.set(u.id, (contribuicao.get(u.id) ?? 0) + (Number(damage) || 0));
    if (system.currentTick - (ultimoSomDano.get(e.id) ?? -100) >= 8) {
      somChefe(e, "hit", 0.8);
      ultimoSomDano.set(e.id, system.currentTick);
    }
    if (e.typeId === "lu:chefe_valquiria") maleniaAtingida.set(e.id, system.currentTick);
  }
  else if (CHEFES[u.typeId] && jogador(e) && provocado.has(u.id)) provocado.set(u.id, system.currentTick);
}));
system.runInterval(() => {
  for (const p of world.getAllPlayers()) tentar("localizar chefes próximos", () => {
    for (const u of p.dimension.getEntities({ families: ["lu_chefe"], location: p.location, maxDistance: 64 })) {
      chefesAtivos.set(u.id, u);
    }
  });
  for (const [id, u] of chefesAtivos) tentar("chefes", () => {
      if (!u.isValid) {
        chefesAtivos.delete(id);
        return;
      }
      const c = CHEFES[u.typeId];
      if (!c || !vivo(u)) {
        chefesAtivos.delete(id);
        return;
      }
      if (system.currentTick - (provocado.get(u.id) ?? -CALMA) >= CALMA) {
        provocado.delete(u.id);
        danoPorJogador.delete(u.id);
        musicaEm.delete(u.id);
      }
      const alvo = escolherAlvo(u);
      if (!alvo) return;
      if (system.currentTick - (musicaEm.get(u.id) ?? -1000) >= 200) {
        somChefe(u, "music", 0.28);
        musicaEm.set(u.id, system.currentTick);
      }
      const v = u.getComponent("minecraft:health");
      const parte = v ? v.currentValue / v.effectiveMax : 1;
      const est = relogio.get(u.id) ?? { t: system.currentTick + 60, n: 0, fase: 1 };
      relogio.set(u.id, est);
      const fase = parte < 0.3 && c.fases === 3 ? 3 : parte < (c.faseLimite ?? 0.55) ? 2 : 1;
      const anima = (n) => tentar("animação", () => u.playAnimation(`animation.lu.boss.${c.anim}.${n}`, { blendOutTime: 0.25 }));
      if (fase > est.fase) {
        est.fase = fase; est.t = system.currentTick + 50; est.n = 0;
        anima("rugido"); efeito(u, "resistance", 40, 3); efeito(u, "slowness", 40, 6);
        avisoChefe(u, fase);
        if (u.typeId === "lu:chefe_valquiria") {
          efeito(u, "strength", 200, 2);
          efeito(u, "speed", 200, 1);
          efeito(u, "resistance", 100, 1);
          curar(u, (v?.effectiveMax ?? 0) * 0.18);
        }
        som(u.dimension, `lu.${c.el}.cast`, u.location, 2, 0.6);
        depois(14, () => vivo(u) && golpe(u, c.el, { ...u.location }, 7, 6, (x) => { const d = plano(u.location, x.location); empurra(x, d.x * 2.5, d.z * 2.5, 0.6); }));
        const fala = c.falas[fase - 2];
        if (fala) world.sendMessage({ translate: `lu.boss.phase.${SOM_CHEFE[u.typeId]}.${fase}` });
        if (fase === 3) depois(30, () => { if (vivo(u)) curar(u, (v?.effectiveMax ?? 0) * 0.2); });
        return;
      }
      if (est.fase > 1) { efeito(u, "speed", 15, est.fase - 2); fx(u.dimension, c.el, "aura", u.location); }
      if (u.typeId === "lu:chefe_valquiria") {
        const agora = system.currentTick, distancia = plano(u.location, alvo.location).d;
        const ocupada = agora < (est.ocupadaAte ?? 0);
        if (!ocupada && agora < est.t && distancia < 3.4 && agora >= (est.recuoAte ?? 0)) {
          const recuo = plano(alvo.location, u.location);
          tentar("distância Malenia", () => u.tryTeleport({ x: u.location.x + recuo.x * 0.65, y: u.location.y, z: u.location.z + recuo.z * 0.65 }, { facingLocation: alvo.location }));
          est.recuoAte = agora + 10;
        }
        if (distancia > 8 && agora % 10 === 0) efeito(u, "slowness", 12, 0);
        if (ocupada || agora < est.t) return;
        if (distancia > 11) { est.t = agora + 10; return; }

        const revidou = agora - (maleniaAtingida.get(u.id) ?? -1000) <= 16 && distancia < 7;
        const saudeAlvo = alvo.getComponent("minecraft:health");
        const vulneravel = saudeAlvo && saudeAlvo.currentValue / saudeAlvo.effectiveMax < 0.35;
        const desdeAtaque = agora - (est.ultimaAtaque ?? -1000);
        const combo = (est.combo ?? 0) > 0 && desdeAtaque <= 110 && Math.random() < (fase > 1 ? 0.68 : 0.48);
        let poder;
        if (combo && distancia <= 8) {
          est.combo--;
          poder = distancia < 4.2 ? "corte_rapido" : "julgamento_escarlate";
        } else if (revidou || distancia < 3.6) {
          poder = "corte_rapido";
          est.combo = fase > 1 ? 2 : 1;
        } else if (vulneravel) {
          poder = fase > 1 ? "podridao" : "julgamento_escarlate";
          est.combo = 0;
        } else if (distancia >= 3.8 && distancia <= 9 && agora - (est.ultimaDanca ?? -300) >= 260 && Math.random() < (fase > 1 ? 0.32 : 0.2)) {
          poder = "danca";
          est.ultimaDanca = agora;
          est.combo = 0;
        } else if (distancia > 7.5) {
          poder = fase > 1 && Math.random() < 0.35 ? "mergulho" : "julgamento_escarlate";
          est.combo = 0;
        } else {
          const opcoes = fase > 1 ? ["podridao", "tempestade", "mergulho", "lancas", "ecos"] : ["lancas", "mergulho", "corte_rapido"];
          poder = opcoes[Math.floor(Math.random() * opcoes.length)];
          est.combo = poder === "corte_rapido" ? 1 : 0;
        }
        const P = PODERES[poder];
        est.n++;
        est.ultimaAtaque = agora;
        est.ocupadaAte = agora + P.dur;
        est.t = agora + P.dur + (fase > 1 ? 18 : 28);
        anima(P.anim ?? poder);
        som(u.dimension, `lu.${c.el}.cast`, u.location, 1.5, 0.8);
        fx(u.dimension, c.el, "ring", alto(u.location, 0.2));
        tentar(poder, () => P.usar(u, c.el, alvo, fase));
        return;
      }
      if (system.currentTick < est.t) return;
      const poder = sortearPoder(c, u, alvo, est.fase, est), P = PODERES[poder];
      est.n++;
      const recarga = u.typeId === "lu:chefe_senhor" ? [55, 24, 18][est.fase - 1] : [70, 45, 22][est.fase - 1];
      const distancia = plano(u.location, alvo.location).d;
      const fatorDistancia = distancia < 5 ? 0.82 : distancia > 16 ? 1.12 : 1;
      est.t = system.currentTick + P.dur + Math.max(8, recarga * fatorDistancia);
      anima(P.anim ?? poder);
      efeito(u, "slowness", P.dur, 6);
      som(u.dimension, `lu.${c.el}.cast`, u.location, 1.5, 0.8);
      fx(u.dimension, c.el, "ring", alto(u.location, 0.2));
      tentar(poder, () => P.usar(u, c.el, alvo, est.fase));
  });
}, 5);
system.runInterval(() => {
  for (const [id, registro] of jogadoresProvocados) {
    if (system.currentTick - registro.tick < CALMA) continue;
    tentar("remover provocação", () => registro.jogador.isValid && registro.jogador.removeTag("lu_boss_provoked"));
    jogadoresProvocados.delete(id);
  }
}, 20);

// cada chefe também tem uma característica nos golpes comuns
world.afterEvents.entityHurt.subscribe(({ hurtEntity: e, damageSource, damage }) => tentar("passiva", () => {
  const u = damageSource.damagingEntity;
  if (!vivo(u) || !vivo(e) || damageSource.cause !== "entityAttack") return;
  if (u.typeId === "lu:chefe_valquiria" && jogador(e)) curar(u, Math.min(15, damage * 0.5));
  else if (u.typeId === "lu:chefe_senhor" && jogador(e)) { efeito(e, "wither", 100); efeito(e, "darkness", 100); }
  else if (u.typeId === "lu:chefe_sentinela" && jogador(e)) efeito(e, "slowness", 40, 1);
  else if (e.typeId === "lu:chefe_evocador" && jogador(u) && Math.random() < 0.3) {
    fx(e.dimension, "arcano", "burst", alto(e.location));
    tentar("fuga", () => e.tryTeleport(roda(u.location, Math.random() * 6.283, 7)));
  } else if (e.typeId === "lu:chefe_heroi" && jogador(u) && Math.random() < 0.2) { const d = plano(e.location, u.location); empurra(u, d.x * 1.5, d.z * 1.5, 0.35); }
}));

// selos invocam o chefe; lâminas de chefe dão o primeiro poder dele ao jogador
const espera = new Map();
world.afterEvents.itemUse.subscribe(({ source: p, itemStack }) => tentar("item de chefe", () => {
  const id = itemStack.typeId, chave = `${p.id}|${id}`;
  if ((espera.get(chave) ?? 0) > system.currentTick) return;
  if (SELOS[id]) {
    const v = p.getViewDirection(), n = Math.hypot(v.x, v.z) || 1;
    const pos = { x: p.location.x + (v.x / n) * 5, y: p.location.y + 0.5, z: p.location.z + (v.z / n) * 5 };
    const chefe = p.dimension.spawnEntity(SELOS[id], pos);
    espera.set(chave, system.currentTick + 100);
    p.sendMessage({ translate: "lu.message.boss_summoned" });
    if (p.getGameMode() !== GameMode.Creative) {
      const inv = p.getComponent("minecraft:inventory").container, i = p.selectedSlotIndex, item = inv.getItem(i);
      if (item?.typeId === id) { if (item.amount > 1) { item.amount--; inv.setItem(i, item); } else inv.setItem(i, undefined); }
    }
  } else if (ESPADAS[id]) {
    const c = ESPADAS[id];
    espera.set(chave, system.currentTick + 160);
    const alvo = alvosDe(p, p.location, 20)[0];
    som(p.dimension, `lu.${c.el}.cast`, p.location);
    tentar("animação", () => p.playAnimation("animation.lu.player.lu_excalibur_hab"));
    PODERES[c.lamina].usar(p, c.el, alvo ?? p, 1);
  }
}));

// chefes soltam o conjunto e a recompensa; mobs vanilla fornecem materiais
const DROPS = {
  "minecraft:enderman": [["lu:essencia_sombria", 1, 1, 0.3]],
  "minecraft:blaze": [["lu:essencia_sombria", 1, 1, 0.3]],
  "minecraft:wither_skeleton": [["lu:essencia_sombria", 1, 2, 0.5]],
  "minecraft:vindicator": [["lu:essencia_sombria", 1, 2, 0.5]],
  "minecraft:evocation_illager": [["lu:essencia_sombria", 2, 3, 1], ["lu:nucleo_lendario", 1, 1, 0.3]],
  "minecraft:ravager": [["lu:nucleo_lendario", 1, 1, 0.3]],
  "minecraft:elder_guardian": [["lu:nucleo_lendario", 1, 1, 1]],
  "minecraft:wither": [["lu:nucleo_lendario", 2, 3, 1]],
  "minecraft:warden": [["lu:nucleo_lendario", 3, 4, 1]],
};
// chance de cair uma peça de armadura comum
const PECA = { "minecraft:wither_skeleton": 0.04, "minecraft:vindicator": 0.05, "minecraft:ravager": 0.25, "minecraft:piglin_brute": 0.15 };
const sorteia = (a) => a[Math.floor(Math.random() * a.length)];
world.afterEvents.entityDie.subscribe(({ deadEntity: e, damageSource }) => tentar("drop", () => {
  if (!e) return;
  chefesAtivos.delete(e.id);
  for (const invocado of convocados.get(e.id) ?? []) if (invocado.isValid) tentar("limpeza de invocação", () => invocado.remove());
  convocados.delete(e.id);
  relogio.delete(e.id);
  provocado.delete(e.id);
  danoPorJogador.delete(e.id);
  maleniaAtingida.delete(e.id);
  musicaEm.delete(e.id);
  ultimoSomDano.delete(e.id);
  if (!e.isValid) return;
  const c = CHEFES[e.typeId], dim = e.dimension, pos = { ...e.location };
  const solta = (id, n = 1) => tentar("solta " + id, () => dim.spawnItem(new ItemStack(id, n), alto(pos, 0.5)));
  if (c) {
    somChefe(e, "death", 1.3);
    for (const p of dim.getPlayers({ location: pos, maxDistance: 32 })) {
      tentar("título de vitória", () => p.onScreenDisplay.setTitle({ translate: "lu.message.boss_defeated" }, { subtitle: { translate: "lu.message.reward_received" }, fadeInDuration: 0, stayDuration: 60, fadeOutDuration: 15 }));
    }
    for (let i = 0; i < 10; i++) fx(dim, c.el, "burst", roda(pos, i * 0.628, 2.5, 0.5 + (i % 3) * 0.4));
    for (const p of PECAS) solta(`lu:${c.set}_${p}`);
    solta(c.drop ?? c.espada);
    solta("lu:nucleo_lendario", 2);
    world.sendMessage({ translate: "lu.message.boss_defeated" });
    return;
  }
  // materiais vanilla só caem quando um jogador mata (evita fazenda automática)
  if (e.typeId.startsWith("minecraft:") && damageSource.damagingEntity?.typeId !== "minecraft:player") return;
  for (const [id, min, max, chance] of DROPS[e.typeId] ?? []) if (Math.random() < chance) solta(id, min + Math.floor(Math.random() * (max - min + 1)));
  if (Math.random() < (PECA[e.typeId] ?? 0)) solta(`lu:${sorteia(COMUNS)}_${sorteia(PECAS)}`);
}));
world.afterEvents.playerLeave.subscribe(({ playerId }) => {
  const registro = jogadoresProvocados.get(playerId);
  if (registro) tentar("limpar provocação ao sair", () => registro.jogador.isValid && registro.jogador.removeTag("lu_boss_provoked"));
  jogadoresProvocados.delete(playerId);
  for (const [bossId, contribuicoes] of danoPorJogador) {
    contribuicoes.delete(playerId);
    if (!contribuicoes.size) danoPorJogador.delete(bossId);
  }
  for (const key of espera.keys()) if (key.startsWith(`${playerId}|`)) espera.delete(key);
});
world.afterEvents.entityRemove.subscribe(({ removedEntityId }) => {
  chefesAtivos.delete(removedEntityId);
  const invocados = convocados.get(removedEntityId);
  if (invocados) for (const invocado of invocados) if (invocado.isValid) tentar("limpeza após remoção", () => invocado.remove());
  convocados.delete(removedEntityId);
  relogio.delete(removedEntityId);
  provocado.delete(removedEntityId);
  danoPorJogador.delete(removedEntityId);
  maleniaAtingida.delete(removedEntityId);
  musicaEm.delete(removedEntityId);
  ultimoSomDano.delete(removedEntityId);
});
