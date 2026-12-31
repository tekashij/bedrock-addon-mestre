import "./chefes.js";
import "./resistencia.js";
// Lendas Unidas: poderes, golpes, passivas e efeitos próprios
import { world, system, EquipmentSlot, GameMode, ItemStack, MolangVariableMap } from "@minecraft/server";
import { ActionFormData, MessageFormData } from "@minecraft/server-ui";
import { ARMAS, CONJUNTOS } from "./dados.js";
import { ARMAS_MOD, VIS, ARREMESSO } from "./dados_mod.js";

// cada arma tem a própria chave visual (cor, forma e som)
Object.assign(ARMAS, ARMAS_MOD);
Object.assign(VIS, {
  garra_rubra: { cor: [0.92, 0.08, 0.16], forma: "slash", tom: 0.82 },
  garra_sombria: { cor: [0.36, 0.08, 0.62], forma: "shard", tom: 0.76 },
});
for (const [id, a] of Object.entries(ARMAS)) a.el = id.slice(3);

const SLOTS = [EquipmentSlot.Head, EquipmentSlot.Chest, EquipmentSlot.Legs, EquipmentSlot.Feet];
const FORA = ["minecraft:item", "minecraft:xp_orb", "minecraft:armor_stand", "minecraft:arrow", "minecraft:boat", "minecraft:minecart", "lu:arremesso"];
const recargas = new Map();

const soma = (a, b, k = 1) => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const alto = (p, h = 1) => soma(p, { x: 0, y: h, z: 0 });

function tentar(rotulo, fn) {
  try { return fn(); } catch (erro) { console.warn(`[Lendas] ${rotulo}: ${erro}`); }
}
// partículas: uma forma nítida por efeito, tingida com a cor da arma
function fx(dim, el, tipo, pos, { r } = {}) {
  const v = VIS[el] ?? VIS.luz;
  const forma = { slash: "slash", ring: "ring", rune: "rune", bolt: "bolt", burst: "spark", trail: "orb" }[tipo] ?? v.forma;
  const tam = r ?? { slash: 1.2, ring: 2, rune: 3, bolt: 2.5, spark: 0.9, orb: 0.35 }[forma] ?? 0.45;
  try {
    const m = new MolangVariableMap();
    m.setColorRGB("variable.cor", { red: v.cor[0], green: v.cor[1], blue: v.cor[2] });
    m.setFloat("variable.r", tam);
    dim.spawnParticle(`lu:v_${forma}`, pos, m);
  } catch { /* bloco não carregado */ }
}
function som(dim, id, pos, volume = 1, pitch = 1) {
  const m = /^lu\.(\w+)\.(cast|hit|equip)$/.exec(id), v = m && VIS[m[1]];
  if (v?.tema) { id = `lu.${v.tema}.${m[2]}`; pitch *= v.tom; }
  try { dim.playSound(id, pos, { volume, pitch }); } catch { /* bloco não carregado */ }
}
// fere monstros, animais e outros jogadores; poupa animais domesticados e quem está em criativo/espectador
function ehAlvo(e, dono) {
  if (!e.isValid || e.id === dono.id || FORA.includes(e.typeId)) return false;
  if (e.typeId === "minecraft:player" && /creative|spectator/i.test(String(e.getGameMode?.() ?? ""))) return false;
  if (e.typeId === "minecraft:villager" || e.typeId === "minecraft:wandering_trader") return false;
  if (e.matches({ families: ["animal"] })) return false;
  if (!e.getComponent("minecraft:health")) return false;
  return !e.getComponent("minecraft:is_tamed");
}
const perto = (p, centro, raio) => p.dimension.getEntities({ location: centro, maxDistance: raio }).filter((e) => ehAlvo(e, p));

function ferir(p, e, dano, el) {
  tentar("dano", () => {
    if (!e.isValid) return;
    const arma = ARMAS[mao(p)?.typeId];
    dano = Math.max(1, Math.min((arma?.base ?? 12) + 4, Math.round(dano * 0.6)));
    fx(e.dimension, el, "burst", alto(e.location));
    som(e.dimension, `lu.${el}.hit`, e.location, 0.7);
    e.applyDamage(dano, { cause: "entityAttack", damagingEntity: p });
  });
}
function curar(e, qtd) {
  const vida = e.getComponent("minecraft:health");
  if (vida) vida.setCurrentValue(Math.min(vida.effectiveMax, vida.currentValue + qtd));
}
function efeito(e, id, segundos, nivel = 0) {
  tentar("efeito " + id, () => e.isValid && e.addEffect(id, Math.floor(segundos * 20), { amplifier: nivel, showParticles: false }));
}
function empurrar(e, origem, forca, altura) {
  const dx = e.location.x - origem.x, dz = e.location.z - origem.z, n = Math.hypot(dx, dz) || 1;
  tentar("empurrão", () => e.applyKnockback({ x: (dx / n) * forca, z: (dz / n) * forca }, altura));
}
function mirado(p, alcance) {
  const hit = p.getEntitiesFromViewDirection({ maxDistance: alcance }).find((h) => ehAlvo(h.entity, p));
  if (hit) return { pos: hit.entity.location, entidade: hit.entity };
  const bloco = p.getBlockFromViewDirection({ maxDistance: alcance });
  if (bloco) return { pos: soma(bloco.block.location, { x: 0.5, y: 1, z: 0.5 }) };
  return { pos: soma(p.getHeadLocation(), p.getViewDirection(), alcance) };
}
function linha(dim, el, a, b, tremor = 0) {
  const n = Math.ceil(dist(a, b) * 0.7);
  for (let i = 1; i <= n; i++) {
    const q = soma(a, { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, i / n);
    fx(dim, el, "trail", { x: q.x + (Math.random() - 0.5) * tremor, y: q.y + (Math.random() - 0.5) * tremor, z: q.z + (Math.random() - 0.5) * tremor });
  }
}
// repete uma ação a cada "passo" ticks, parando se o jogador sair
function repetir(p, vezes, passo, fn) {
  let n = 0;
  const arma = mao(p)?.typeId;
  const id = system.runInterval(() => {
    if (!p.isValid || n >= vezes || mao(p)?.typeId !== arma || !(p.getComponent("minecraft:health")?.currentValue > 0)) return system.clearRun(id);
    tentar("sequência", () => fn(n++));
  }, passo);
}
function explosao(p, el, pos, raio, dano, forca = 0.8) {
  const dim = p.dimension;
  fx(dim, el, "ring", alto(pos, 0.15));
  fx(dim, el, "burst", alto(pos, 0.6));
  for (const e of perto(p, pos, raio)) { ferir(p, e, dano, el); empurrar(e, pos, forca, 0.35); }
}

const mao = (p, slot = EquipmentSlot.Mainhand) => p.getComponent("minecraft:equippable")?.getEquipment(slot);
const horizontal = (p) => { const v = p.getViewDirection(), n = Math.hypot(v.x, v.z) || 1; return { x: v.x / n, y: 0, z: v.z / n }; };
const chaveDe = (id) => id.replace(":", "_");
const animar = (p, id, tipo) => tentar("animação", () => p.playAnimation(`animation.lu.player.${chaveDe(id)}_${tipo}`));
const depois = (ticks, fn) => system.runTimeout(() => tentar("efeito atrasado", fn), ticks);
// dano extra só depois que a invulnerabilidade do golpe acaba
const extra = (p, e, dano, el) => depois(10, () => { if (p.isValid && e.isValid) ferir(p, e, dano, el); });
const contadores = new Map();
function contar(p, id, alvo) {
  const k = `${p.id}|${id}`, n = ((contadores.get(k) ?? 0) + 1) % alvo;
  contadores.set(k, n);
  return n === 0 ? alvo : n;
}

// ---- formas feitas de partículas
function circulo(dim, el, tipo, centro, raio, pontos = 12, giro = 0) {
  pontos = Math.max(3, Math.round(pontos * 0.4));
  for (let i = 0; i < pontos; i++) {
    const g = giro + (i / pontos) * Math.PI * 2;
    fx(dim, el, tipo, { x: centro.x + Math.cos(g) * raio, y: centro.y, z: centro.z + Math.sin(g) * raio });
  }
}
function coluna(dim, el, pos, altura = 6) {
  for (let h = 0; h <= altura; h += 1) fx(dim, el, h % 2 ? "burst" : "aura", alto(pos, h));
}
const tremer = (p, forca = 0.6, s = 0.3) => tentar("tremor", () => p.runCommand(`camerashake add @s ${(forca * 0.3).toFixed(2)} ${s} positional`));
// onda que cresce do centro e acerta cada inimigo uma vez
function ondaCircular(p, el, centro, raio, dano, aoAcertar) {
  const feitos = new Set();
  repetir(p, Math.ceil(raio), 2, (n) => {
    const r = n + 1;
    circulo(p.dimension, el, "trail", alto(centro, 0.3), r, Math.min(20, 6 + r * 2));
    circulo(p.dimension, el, "burst", alto(centro, 0.3), r, 3, r);
    for (const e of perto(p, centro, r + 0.5)) {
      if (feitos.has(e.id)) continue;
      feitos.add(e.id);
      ferir(p, e, dano, el);
      aoAcertar?.(e);
    }
  });
}
// raio visual que cai do céu e explode
function relampago(p, el, pos, dano, raio = 3) {
  linha(p.dimension, el, alto(pos, 12), pos, 1.3);
  linha(p.dimension, el, alto(pos, 12), pos, 0.4);
  som(p.dimension, "ambient.weather.lightning.impact", pos, 0.7);
  circulo(p.dimension, el, "trail", alto(pos, 0.2), raio, 14);
  explosao(p, el, pos, raio, dano, 0.5);
}

// ---- efeito do golpe normal: toda arma tem o seu
const GOLPES = {
  "lu:ashbringer_c"(p, e, a) { efeito(e, "wither", 3, 0); fx(p.dimension, a.el, "aura", e.location); },
  "lu:thoridal"(p, e, a) { fx(p.dimension, a.el, "ring", alto(e.location, 0.2)); empurrar(e, p.location, 1.4, 0.3); },
  "lu:bulwark"(p, e, a) {
    empurrar(e, p.location, 2.6, 0.55);
    const centro = { ...e.location };
    circulo(p.dimension, a.el, "trail", alto(centro, 0.2), 2.5, 12);
    for (const x of perto(p, centro, 3)) {
      if (x.id === e.id) continue;
      ferir(p, x, 4, a.el);
      empurrar(x, p.location, 1.8, 0.4);
    }
  },
  "lu:ice_hammer"(p, e, a) {
    if (e.getEffect("slowness")?.amplifier >= 3) {
      e.removeEffect("slowness");
      const pos = { ...e.location };
      som(p.dimension, "random.glass", pos, 1, 0.7);
      tremer(p, 0.9, 0.3);
      extra(p, e, 10, a.el);
      // estilhaços congelam quem está em volta
      circulo(p.dimension, a.el, "burst", alto(pos, 0.5), 3, 14);
      for (const x of perto(p, pos, 4)) {
        if (x.id === e.id) continue;
        linha(p.dimension, a.el, alto(pos), alto(x.location));
        ferir(p, x, 6, a.el);
        efeito(x, "slowness", 3, 3);
      }
    } else {
      efeito(e, "slowness", 4, 3);
      for (let h = 0; h < 3; h++) circulo(p.dimension, a.el, "trail", alto(e.location, h * 0.8), 0.7, 8, h);
    }
  },
  "lu:blood_scythe"(p, e, a) {
    const vida = p.getComponent("minecraft:health");
    const sobra = vida ? vida.currentValue + 4 - vida.effectiveMax : 0;
    curar(p, 4); // 2 corações
    if (sobra > 0) efeito(p, "absorption", 10, 0); // vida cheia vira escudo
    linha(p.dimension, a.el, alto(e.location), alto(p.location));
    circulo(p.dimension, a.el, "trail", alto(p.location, 1), 2.6, 16);
    for (const x of perto(p, p.location, 3.5)) if (x.id !== e.id) ferir(p, x, 4, a.el); // corte em arco
  },
  "lu:nature_spear"(p, e, a) {
    for (const x of perto(p, e.location, 4)) { efeito(x, "fatal_poison", 5, 0); linha(p.dimension, a.el, alto(e.location), alto(x.location)); }
    if (contar(p, "lu:nature_spear", 4) < 4) return;
    som(p.dimension, "dig.grass", e.location, 1, 0.6);
    for (const x of perto(p, e.location, 4)) {
      efeito(x, "slowness", 3, 6); // raízes prendem
      for (let h = 0; h < 3; h++) circulo(p.dimension, a.el, "trail", alto(x.location, h * 0.5), 0.6, 6, h);
    }
  },
  "lu:evocation_twinblade"(p, e, a) {
    const ini = { ...p.location }, alvo = { ...e.location }, dim = p.dimension;
    const circular = contar(p, "lu:evocation_twinblade", 5) >= 5;
    const dx = alvo.x - ini.x, dz = alvo.z - ini.z, n = Math.hypot(dx, dz) || 1;
    som(dim, "mob.evocation_illager.cast_spell", ini, 0.8);
    if (circular) {
      for (let i = 0; i < 10; i++) {
        const g = (i / 10) * Math.PI * 2;
        depois(10, () => dim.spawnEntity("minecraft:evocation_fang", { x: ini.x + Math.cos(g) * 3, y: ini.y, z: ini.z + Math.sin(g) * 3 }));
      }
    }
    for (let i = 0; i < 5; i++) {
      const d = 2 + i * 1.2;
      depois(10 + i * 2, () => dim.spawnEntity("minecraft:evocation_fang", { x: ini.x + (dx / n) * d, y: alvo.y, z: ini.z + (dz / n) * d }));
    }
  },
  // armas com habilidade também fazem algo no golpe normal
  "lu:ashbringer_gsr"(p, e, a) { e.setOnFire(3); curar(p, 1); fx(p.dimension, a.el, "aura", p.location); },
  "lu:warswordsupgrade"(p, e, a) { e.setOnFire(4); for (const x of perto(p, e.location, 2.5)) if (x.id !== e.id) x.setOnFire(3); },
  "lu:cloudsong"(p, e) { depois(2, () => e.isValid && efeito(e, "levitation", 0.6, 3)); efeito(p, "speed", 3, 1); },
  "lu:libram"(p, e) { efeito(e, "weakness", 5, 0); curar(p, 1); },
  "lu:underlightangler"(p, e) { empurrar(e, p.location, -0.9, 0.3); },
  "lu:ender_sickle"(p, e, a) { efeito(e, "darkness", 3, 0); efeito(p, "speed", 3, 1); fx(p.dimension, a.el, "aura", e.location); },
  "lu:fire_chakram"(p, e, a) { e.setOnFire(4); circulo(p.dimension, a.el, "trail", alto(e.location), 1.2, 8); },
  "lu:lightning_bident"(p, e, a) {
    const x = perto(p, e.location, 5).find((o) => o.id !== e.id);
    if (x) { linha(p.dimension, a.el, alto(e.location), alto(x.location), 0.5); ferir(p, x, 5, a.el); }
  },
};

// projétil que percorre um caminho: passo(n) devolve a posição; acerta cada alvo uma vez
function voar(p, el, ticks, passo, dano, aoAcertar) {
  const feitos = new Set();
  repetir(p, ticks, 1, (n) => {
    const pos = passo(n);
    fx(p.dimension, el, "trail", pos);
    fx(p.dimension, el, "slash", pos);
    for (const e of perto(p, alto(pos, -0.8), 1.7)) {
      if (feitos.has(e.id)) continue;
      feitos.add(e.id);
      ferir(p, e, dano, el);
      aoAcertar?.(e);
    }
  });
}
const girar = (v, g) => ({ x: v.x * Math.cos(g) - v.z * Math.sin(g), y: v.y, z: v.x * Math.sin(g) + v.z * Math.cos(g) });

// ---- habilidades (usar o item); devolver false = não gasta a recarga
const HABILIDADES = {
  "lu:ashbringer_gsr"(p, a) {
    const centro = { ...p.location };
    som(p.dimension, "beacon.activate", centro, 1, 0.9);
    tremer(p, 0.8, 0.5);
    for (let i = 0; i < 6; i++) {
      const g = (i / 6) * Math.PI * 2;
      depois(i * 3, () => coluna(p.dimension, a.el, { x: centro.x + Math.cos(g) * 7, y: centro.y, z: centro.z + Math.sin(g) * 7 }, 5));
    }
    repetir(p, 12, 10, (n) => {
      circulo(p.dimension, a.el, "trail", alto(centro, 0.2), 7, 24, n * 0.2);
      fx(p.dimension, a.el, "ring", alto(centro, 0.15));
      for (const e of perto(p, centro, 7)) ferir(p, e, 4, a.el);
      for (const al of p.dimension.getEntities({ location: centro, maxDistance: 7 })) {
        if (al.id === p.id || al.getComponent("minecraft:is_tamed")) curar(al, 1);
      }
      if (n === 11) { coluna(p.dimension, a.el, centro, 10); ondaCircular(p, a.el, centro, 7, 10); tremer(p, 1.2, 0.5); }
    });
  },
  "lu:warswordsupgrade"(p, a) {
    som(p.dimension, "mob.enderdragon.growl", p.location, 0.8, 1.2);
    // o sopro dura 2 s e acompanha para onde você olha
    repetir(p, 10, 4, () => {
      const olho = p.getHeadLocation(), v = p.getViewDirection();
      for (let d = 2; d <= 10; d += 2) {
        fx(p.dimension, a.el, d % 4 ? "trail" : "burst", soma(olho, v, d));
        if (d > 4) for (const g of [-0.2, 0.2]) fx(p.dimension, a.el, "trail", soma(olho, girar(v, g), d));
      }
      for (const e of perto(p, olho, 11)) {
        const r = { x: e.location.x - olho.x, y: e.location.y + 0.8 - olho.y, z: e.location.z - olho.z };
        const n = Math.hypot(r.x, r.y, r.z) || 1;
        if ((r.x * v.x + r.y * v.y + r.z * v.z) / n > 0.85) { ferir(p, e, 4, a.el); e.setOnFire(6); }
      }
    });
  },
  "lu:cloudsong"(p, a) {
    const v = p.getViewDirection(), olho = { ...p.location };
    som(p.dimension, "mob.breeze.shoot", olho, 1);
    p.applyKnockback({ x: v.x * 2, z: v.z * 2 }, 1);
    efeito(p, "slow_falling", 5);
    efeito(p, "speed", 6, 2);
    // o salto deixa um tornado para trás
    repetir(p, 20, 3, (n) => {
      for (let h = 0; h < 5; h++) circulo(p.dimension, a.el, "trail", alto(olho, h), 0.8 + h * 0.5, 6, n * 0.9 + h);
      for (const e of perto(p, olho, 6)) {
        empurrar(e, olho, -0.4, 0.45);
        if (n % 5 === 0) ferir(p, e, 4, a.el);
      }
    });
  },
  "lu:libram"(p, a) {
    const aliados = p.dimension.getEntities({ location: p.location, maxDistance: 12 })
      .filter((e) => e.typeId === "minecraft:player" || e.getComponent("minecraft:is_tamed"));
    som(p.dimension, "beacon.power", p.location, 1, 1.2);
    ondaCircular(p, a.el, { ...p.location }, 7, 6, (e) => empurrar(e, p.location, 2, 0.4));
    for (const e of aliados) {
      for (const ruim of ["poison", "fatal_poison", "wither", "slowness", "weakness", "blindness", "darkness"]) tentar("limpar", () => e.removeEffect(ruim));
      efeito(e, "absorption", 40, 2);
      efeito(e, "resistance", 20, 1);
      efeito(e, "regeneration", 10, 1);
      linha(p.dimension, a.el, alto(p.location), alto(e.location));
      coluna(p.dimension, a.el, e.location, 3);
    }
  },
  "lu:underlightangler"(p, a) {
    const mira = mirado(p, 18);
    const alvos = perto(p, mira.pos, 5).slice(0, 4);
    if (!alvos.length) return false;
    som(p.dimension, "random.bow", p.location, 1, 0.6);
    for (const e of alvos) {
      linha(p.dimension, a.el, p.getHeadLocation(), alto(e.location));
      ferir(p, e, 7, a.el);
      empurrar(e, p.location, -Math.min(2.8, dist(p.location, e.location) * 0.24), 0.55);
    }
    depois(20, () => {
      if (!p.isValid) return;
      som(p.dimension, "random.splash", p.location);
      tremer(p, 0.6, 0.3);
      ondaCircular(p, a.el, { ...p.location }, 5, 8, (e) => empurrar(e, p.location, 1.5, 0.6));
    });
  },
  "lu:ender_sickle"(p, a) {
    const v = p.getViewDirection(), dim = p.dimension, ini = { ...p.location };
    let destino;
    for (let d = 1; d <= 16; d++) {
      const pos = soma(ini, v, d);
      let livre = false;
      try { livre = dim.getBlock(pos)?.isAir && dim.getBlock(alto(pos))?.isAir; } catch { livre = false; }
      if (!livre) break;
      destino = pos;
    }
    if (!destino) return false;
    som(dim, "mob.endermen.portal", ini);
    const total = dist(ini, destino), feitos = new Set();
    for (let d = 0; d <= total; d += 1.5) {
      const ponto = soma(ini, v, d);
      for (const e of perto(p, ponto, 2.2)) {
        if (feitos.has(e.id)) continue;
        feitos.add(e.id);
        ferir(p, e, 10, a.el);
        efeito(e, "darkness", 4, 0);
      }
    }
    linha(dim, a.el, alto(ini), alto(destino), 0.3);
    circulo(dim, a.el, "aura", alto(ini, 0.5), 1.2, 10);
    p.teleport(destino);
    efeito(p, "slow_falling", 2);
    efeito(p, "invisibility", 2);
    tremer(p, 0.7, 0.3);
    explosao(p, a.el, destino, 3.5, 9);
  },
  "lu:lightning_bident"(p, a) {
    const alvo = mirado(p, 24).pos;
    circulo(p.dimension, a.el, "trail", alto(alvo, 0.2), 5, 20);
    // tempestade: um raio central e cinco em volta
    for (let i = 0; i < 6; i++) {
      depois(5 + i * 5, () => {
        if (!p.isValid) return;
        const g = i * 1.26, r = i ? 3.5 : 0;
        relampago(p, a.el, { x: alvo.x + Math.cos(g) * r, y: alvo.y, z: alvo.z + Math.sin(g) * r }, i ? 7 : 12);
        tremer(p, 0.6, 0.2);
      });
    }
  },
};

// ================= 5.8: assinaturas, poderes novos e conjuntos =================
const marca = (dim, k, pos) => fx(dim, k, "aura", pos);

GOLPES["lu:ashbringer"] = (p, e, a) => {
  const pos = { ...e.location };
  if (e.matches({ families: ["undead"] })) { e.setOnFire(5); extra(p, e, 10, a.el); }
  if (contar(p, "lu:ashbringer", 5) < 5) return;
  som(p.dimension, "beacon.activate", pos, 0.8, 1.4);
  tremer(p, 0.7, 0.4);
  repetir(p, 6, 2, (n) => {
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const q = { x: pos.x + dx * (n + 1), y: pos.y, z: pos.z + dz * (n + 1) };
      marca(p.dimension, "ashbringer", alto(q, 0.6));
      fx(p.dimension, a.el, "burst", alto(q, 0.3));
      for (const x of perto(p, q, 1.3)) ferir(p, x, 9, a.el);
    }
  });
};
GOLPES["lu:ashbringer_shat"] = (p, e, a) => {
  if (contar(p, "lu:ashbringer_shat", 3) < 3) return;
  const v = horizontal(p), ini = alto(p.location, 1);
  som(p.dimension, "random.glass", ini, 1, 1.4);
  for (const g of [-0.7, -0.35, 0, 0.35, 0.7]) {
    const d = girar(v, g);
    voar(p, a.el, 8, (n) => { const q = soma(ini, d, 1 + n); marca(p.dimension, "ashbringer_shat", q); return q; }, 8);
  }
};
GOLPES["lu:holy_sword"] = (p, e, a) => {
  if (contar(p, "lu:holy_sword", 3) < 3) return;
  curar(p, 2);
  efeito(e, "weakness", 4, 1);
  marca(p.dimension, "holy_sword", alto(e.location, 2.4));
};
HABILIDADES["lu:holy_sword"] = (p, a) => {
  const alvos = perto(p, p.location, 12).slice(0, 5);
  if (!alvos.length) return false;
  som(p.dimension, "beacon.activate", p.location, 1, 1.5);
  alvos.forEach((e, i) => {
    const pos = { ...e.location };
    efeito(e, "slowness", 2, 6);
    depois(i * 4 + 1, () => repetir(p, 8, 1, (n) => {
      marca(p.dimension, "holy_sword", alto(pos, 8 - n));
      fx(p.dimension, a.el, "trail", alto(pos, 9 - n));
      if (n < 7) return;
      som(p.dimension, "random.anvil_land", pos, 0.5, 1.6);
      tremer(p, 0.7, 0.2);
      circulo(p.dimension, a.el, "trail", alto(pos, 0.2), 1.6, 12);
      explosao(p, a.el, pos, 2, 12, 0.4);
    }));
  });
};

// arma arremessada: vai, volta e marca o caminho
function arremessar(p, k, el, dano, aoAcertar, noFim) {
  const ini = p.getHeadLocation(), v = p.getViewDirection();
  voar(p, el, 12, (n) => { const q = soma(ini, v, 1 + n * 1.3); marca(p.dimension, k, q); return q; }, dano, aoAcertar);
  depois(13, () => {
    if (!p.isValid) return;
    const longe = soma(ini, v, 15.3);
    noFim?.({ ...longe });
    voar(p, el, 12, (n) => {
      const t = (n + 1) / 12, m = p.getHeadLocation();
      const q = { x: longe.x + (m.x - longe.x) * t, y: longe.y + (m.y - longe.y) * t, z: longe.z + (m.z - longe.z) * t };
      marca(p.dimension, k, q);
      return q;
    }, dano, aoAcertar);
  });
}
GOLPES["lu:machado_runico"] = (p, e, a) => {
  const n = contar(p, "lu:machado_runico", 3);
  p.onScreenDisplay.setActionBar({
    rawtext: [{ translate: "lu.hud.runes", with: [String(n)] }, { text: ` §e${"◆".repeat(n)}§8${"◇".repeat(3 - n)}` }]
  });
  for (let i = 0; i < n; i++) marca(p.dimension, "machado_runico", alto(e.location, 2 + i * 0.4));
  if (n < 3) return;
  const pos = { ...e.location };
  depois(10, () => { if (p.isValid) explosao(p, a.el, pos, 3.5, 10, 1); });
};
HABILIDADES["lu:machado_runico"] = (p, a) => {
  const c = { ...p.location };
  som(p.dimension, "beacon.power", c, 1, 0.7);
  for (let i = 0; i < 8; i++) {
    const g = (i / 8) * Math.PI * 2, q = { x: c.x + Math.cos(g) * 4, y: c.y, z: c.z + Math.sin(g) * 4 };
    repetir(p, 4 + i, 3, (n) => {
      marca(p.dimension, "machado_runico", alto(q, 0.4 + n * 0.12));
      if (n !== 3 + i) return;
      som(p.dimension, "random.explode", q, 0.35, 1.6);
      explosao(p, a.el, q, 2.6, 10, 0.6);
    });
  }
  efeito(p, "strength", 8, 0);
};

const escolhas = new Map();
const escolha = (p, id) => escolhas.get(`${p.id}|${id}`) ?? 0;
function alvoUnico(p, alcance) { return mirado(p, alcance).entidade; }
// ---- garras: rasgo no golpe e um ataque ao usar (duas mãos: uma em cada mão)
const rasgo = (p, nome, pos) => tentar("rasgo", () => p.dimension.spawnParticle(`lu:${nome}_rasgo`, pos));
GOLPES["lu:garra_rubra"] = (p, e, a) => {
  rasgo(p, "garra_rubra", alto(e.location));
  efeito(e, "wither", 2, 0); // sangramento
  if (contar(p, "lu:garra_rubra", 3) < 3) return;
  extra(p, e, 14, a.el);
  fx(p.dimension, a.el, "slash", alto(e.location), { r: 2.2 });
};
GOLPES["lu:garra_sombria"] = (p, e, a) => {
  rasgo(p, "garra_sombria", alto(e.location));
  const olhar = e.getViewDirection(), dx = e.location.x - p.location.x, dz = e.location.z - p.location.z;
  if (olhar.x * dx + olhar.z * dz <= 0) return; // o alvo está olhando para o outro lado: golpe pelas costas
  som(p.dimension, "random.orb", p.location, 0.6, 0.6);
  extra(p, e, 10, a.el);
};
HABILIDADES["lu:garra_rubra"] = (p, a) => {
  const v = horizontal(p);
  som(p.dimension, "mob.ravager.roar", p.location, 0.6, 1.4);
  tentar("bote", () => p.applyKnockback({ x: v.x * 2.4, z: v.z * 2.4 }, 0.55));
  const feitos = new Set();
  repetir(p, 10, 1, (n) => {
    for (const e of perto(p, p.location, 3)) {
      if (feitos.has(e.id)) continue;
      feitos.add(e.id);
      ferir(p, e, 16, a.el);
      efeito(e, "wither", 4, 1);
      rasgo(p, "garra_rubra", alto(e.location));
      fx(p.dimension, a.el, "slash", alto(e.location), { r: 2 });
    }
  });
};
HABILIDADES["lu:garra_sombria"] = (p, a) => {
  const e = mirado(p, 16).entidade;
  if (!e) return false;
  const olhar = e.getViewDirection(), n = Math.hypot(olhar.x, olhar.z) || 1;
  const atras = { x: e.location.x - (olhar.x / n) * 1.6, y: e.location.y, z: e.location.z - (olhar.z / n) * 1.6 };
  fx(p.dimension, a.el, "burst", alto(p.location), { r: 1.2 });
  som(p.dimension, "mob.endermen.portal", p.location);
  tentar("passo", () => p.teleport(atras, { facingLocation: alto(e.location), checkForBlocks: true }));
  depois(5, () => {
    if (!p.isValid || !e.isValid) return;
    ferir(p, e, 24, a.el);
    efeito(e, "weakness", 4, 1);
    rasgo(p, "garra_sombria", alto(e.location));
    fx(p.dimension, a.el, "slash", alto(e.location), { r: 2.5 });
  });
};

function gastar(p, custo) {
  if (p.getGameMode() === GameMode.Creative) return;
  const eq = p.getComponent("minecraft:equippable");
  const item = eq?.getEquipment(EquipmentSlot.Mainhand);
  const dur = item?.getComponent("minecraft:durability");
  if (!dur) return;
  if (dur.damage + custo >= dur.maxDurability) {
    eq.setEquipment(EquipmentSlot.Mainhand, undefined);
    som(p.dimension, "lu.swing", p.location, 1, 0.5);
  } else {
    dur.damage += custo;
    eq.setEquipment(EquipmentSlot.Mainhand, item);
  }
}

async function abrirGuia(p) {
  const capitulos = [
    ["Armaduras", "Comuns: 9 golpes de dano 20. Fortes: 15; Chifres Dourados: 17. Armaduras de chefe: 25. Apocalipse: 27. ADM e Prismáticas só no criativo; Prismáticas exigem o conjunto completo."],
    ["Armas", "Equipe uma arma para ver dano e habilidade na barra. Agache para alternar habilidades quando houver mais de uma; respeite o tempo de recarga."],
    ["Chefes", "Os cinco chefes têm três fases. Malenia é a luta mais difícil. Chefes próximos batalham entre si; jogadores atraem a atenção ao causar dano."],
    ["Selos", "Cada selo invoca seu chefe e é consumido no modo sobrevivência. Prepare arena, armadura, comida e aliados antes de usar."],
    ["Receitas", "Consulte receitas na mesa de trabalho. Fragmentos elementais, essência sombria e núcleo lendário são usados em forjas; materiais perigosos vêm de criaturas e chefes."]
  ];
  try {
    const menu = new ActionFormData()
      .title("Guia de Lendas Unidas")
      .body("Escolha um capítulo para consultar.")
      .button(capitulos[0][0])
      .button(capitulos[1][0])
      .button(capitulos[2][0])
      .button(capitulos[3][0])
      .button(capitulos[4][0]);
    const resposta = await menu.show(p);
    if (resposta.canceled || resposta.selection === undefined) return;
    const [titulo, texto] = capitulos[resposta.selection];
    const pagina = new MessageFormData()
      .title(titulo)
      .body(texto)
      .button1("Voltar aos capítulos")
      .button2("Fechar");
    const acao = await pagina.show(p);
    if (!acao.canceled && acao.selection === 0) await abrirGuia(p);
  } catch (erro) {
    console.warn(`[Lendas] guia interativo: ${erro}`);
  }
}

world.afterEvents.itemUse.subscribe(({ source: p, itemStack }) => {
  const id = itemStack.typeId, a = ARMAS[id], fazer = HABILIDADES[id];
  if (id === "lu:guia_lendas") {
    void abrirGuia(p);
    return;
  }
  if (!a || !fazer) return;
  const chave = `${p.id}|${id}`;
  if ((recargas.get(chave) ?? 0) > system.currentTick) return;
  tentar(a.nome, () => {
    if (fazer(p, a) === false) return;
    const par = (id === "lu:ender_sickle" || id === "lu:fire_chakram" || id.startsWith("lu:garra_")) && mao(p, EquipmentSlot.Offhand)?.typeId === id;
    recargas.set(chave, system.currentTick + Math.floor(a.recarga * (par ? 12 : 20)));
    itemStack.getComponent("minecraft:cooldown")?.startCooldown(p);
    animar(p, id, "hab");
    som(p.dimension, `lu.${a.el}.cast`, p.location);
    gastar(p, 2);
  });
});
world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
  if (!initialSpawn || player.getDynamicProperty("lu:guia_entregue")) return;
  system.run(() => tentar("entrega do guia", () => {
    if (!player.isValid) return;
    const inventario = player.getComponent("minecraft:inventory")?.container;
    if (!inventario) throw new Error("inventário do jogador indisponível");
    const restante = inventario.addItem(new ItemStack("lu:guia_lendas", 1));
    if (restante) player.dimension.spawnItem(restante, player.location);
    player.setDynamicProperty("lu:guia_entregue", true);
    player.sendMessage("Você recebeu o Guia de Lendas Unidas.");
  }));
});

// golpe corpo a corpo: movimento e efeito próprios de cada arma
const ultimoGolpe = new Map();
const combo = new Map();
world.afterEvents.entityHitEntity.subscribe(({ damagingEntity: p, hitEntity: e }) => {
  if (p.typeId !== "minecraft:player" || !e.isValid) return;
  const id = mao(p)?.typeId, a = ARMAS[id];
  if (!a) return;
  tentar("golpe", () => {
    // combo de 3: dois golpes leves e um pesado; zera depois de 1,5 s parado
    const ant = combo.get(p.id);
    const passo = ant && ant.id === id && system.currentTick - ant.t < 30 ? (ant.n + 1) % 3 : 0;
    combo.set(p.id, { n: passo, t: system.currentTick, id });
    const dupla = (id === "lu:ender_sickle" || id === "lu:fire_chakram" || id.startsWith("lu:garra_")) && mao(p, EquipmentSlot.Offhand)?.typeId === id;
    if (dupla && passo === 1) tentar("mão esquerda", () => p.playAnimation("animation.lu.player.duplo_esq"));
    else animar(p, id, ["golpe", "golpe2", "golpe3"][passo]);
    if (passo === 2 && ehAlvo(e, p)) {
      empurrar(e, p.location, 0.9, 0.25); tremer(p, 0.6, 0.15);
      // golpe final: onda de impacto que fere quem está ao lado do alvo
      const pos = { ...e.location }, alvo = e.id, dim = p.dimension;
      for (let k = 0; k < 8; k++) fx(dim, a.el, "slash", alto({ x: pos.x + Math.cos(k * 0.785) * 2, y: pos.y, z: pos.z + Math.sin(k * 0.785) * 2 }, 0.4));
      som(dim, "random.anvil_land", pos, 0.35, 1.4);
      som(dim, "item.trident.hit_ground", pos, 0.8, 0.7);
      system.runTimeout(() => tentar("golpe final", () => {
        if (!p.isValid || p.dimension.id !== dim.id) return;
        for (const o of perto(p, pos, 2.5)) if (o.id !== alvo) { ferir(p, o, Math.ceil(a.base * 0.4), a.el); empurrar(o, pos, 0.7, 0.3); }
      }), 2);
    }
    fx(p.dimension, a.el, "slash", alto(e.location, 0.8));
    som(p.dimension, "lu.swing", p.location, 0.8);
    som(p.dimension, `lu.${a.el}.hit`, e.location);
    // clique rápido não repete o efeito: no máximo um a cada meio segundo
    if (system.currentTick - (ultimoGolpe.get(p.id) ?? -20) < 10 || !ehAlvo(e, p)) return;
    ultimoGolpe.set(p.id, system.currentTick);
    GOLPES[id]?.(p, e, a);
    if (dupla) extra(p, e, 4, a.el);
  });
});

world.afterEvents.entityDie.subscribe(({ damageSource }) => {
  const p = damageSource.damagingEntity;
  if (p?.typeId !== "minecraft:player" || !p.isValid) return;
  tentar("abate", () => {
    if (mao(p)?.typeId !== "lu:ashbringer_c") return;
    const atual = p.getEffect("strength");
    efeito(p, "strength", 10, atual ? 1 : 0);
    curar(p, 6);
    const el = ARMAS["lu:ashbringer_c"].el, pos = { ...p.location };
    som(p.dimension, "mob.wither.shoot", pos, 0.6, 0.8);
    depois(4, () => { if (p.isValid) ondaCircular(p, el, pos, 5, 6, (x) => efeito(x, "wither", 3, 1)); });
  });
});

// Baluarte: agachado, devolve metade do dano recebido
world.afterEvents.entityHurt.subscribe(({ hurtEntity: p, damage, damageSource }) => {
  const e = damageSource.damagingEntity;
  if (p.typeId !== "minecraft:player" || !p.isValid || !e?.isValid || !p.isSneaking) return;
  tentar("baluarte", () => {
    if (mao(p)?.typeId !== "lu:bulwark" && mao(p, EquipmentSlot.Offhand)?.typeId !== "lu:bulwark") return;
    if (!ehAlvo(e, p)) return;
    ferir(p, e, Math.max(1, Math.round(damage)), "luz");
    empurrar(e, p.location, 1.6, 0.35);
    efeito(e, "slowness", 2, 4);
  });
});

// Thori'dal: rastro de luz e explosão onde a flecha acerta
const flechas = new Set();
world.afterEvents.entitySpawn.subscribe(({ entity }) => {
  if (!entity.isValid || entity.typeId !== "minecraft:arrow") return;
  system.run(() => tentar("arco", () => {
    if (!entity.isValid) return;
    const dono = entity.getComponent("minecraft:projectile")?.owner;
    if (!dono || dono.typeId !== "minecraft:player" || mao(dono)?.typeId !== "lu:thoridal") return;
    flechas.add(entity.id);
    animar(dono, "lu:thoridal", "golpe");
    som(dono.dimension, "lu.luz.cast", dono.location, 0.6, 1.4);
    let n = 0;
    const id = system.runInterval(() => {
      if (!entity.isValid || n++ > 40) return system.clearRun(id);
      if (n % 2 === 0) fx(entity.dimension, "luz", "trail", entity.location);
    }, 1);
  }));
});
function estrelas(projetil, p, pos) {
  if (!projetil) return;
  if (!flechas.delete(projetil.id) || !p?.isValid) return;
  for (let i = 0; i < 6; i++) {
    depois(8 + i * 4, () => {
      if (!p.isValid) return;
      const g = i * 2.4, r = i ? 1 + i * 0.6 : 0, chao = { x: pos.x + Math.cos(g) * r, y: pos.y, z: pos.z + Math.sin(g) * r };
      linha(p.dimension, "luz", alto(chao, 9), chao);
      som(p.dimension, "random.explode", chao, 0.3, 1.8);
      explosao(p, "luz", chao, 2.5, 6, 0.3);
    });
  }
}
world.afterEvents.projectileHitEntity.subscribe((ev) => tentar("flecha", () => estrelas(ev.projectile, ev.source, ev.location)));
world.afterEvents.projectileHitBlock.subscribe((ev) => tentar("flecha", () => estrelas(ev.projectile, ev.source, ev.location)));

// nome e efeito da arma ao pegá-la; depois a recarga de quem tem habilidade
const naMao = new Map();
function atualizaBarra() {
  for (const p of world.getAllPlayers()) {
    tentar("barra", () => {
      const id = mao(p)?.typeId, a = ARMAS[id];
      const ant = naMao.get(p.id);
      if (!ant || ant.id !== id) naMao.set(p.id, { id, t: system.currentTick });
      if (!a) return;
      const novo = system.currentTick - naMao.get(p.id).t < 60;
      const armaKey = `item.${id}`;
      const descricaoKey = `lu.weapon.${id.slice(3)}.desc`;
      if (novo) return p.onScreenDisplay.setActionBar({
        rawtext: [{ text: "§6⚔ §l" }, { translate: armaKey }, { text: "§r §6⚔\n§7" }, { translate: descricaoKey }]
      });
      const lista = a.habs, n = lista ? escolha(p, id) : 0;
      const passo = combo.get(p.id), vivo = passo && passo.id === id && system.currentTick - passo.t < 30;
      const golpes = vivo ? passo.n + 1 : 0;
      const linhas = [
        { text: "§6⚔ " },
        { translate: armaKey },
        { text: ` §8| §eCombo ${"§6◆".repeat(golpes)}${"§8◇".repeat(3 - golpes)}` }
      ];
      if (a.tipo !== "golpe") {
        const falta = (recargas.get(`${p.id}|${id}`) ?? 0) - system.currentTick;
        linhas.push({ text: "\n§e" });
        if (lista) {
          linhas.push({ translate: `lu.weapon.${id.slice(3)}.ability.${n}` }, { text: ` §7[${n + 1}/${lista.length}]` });
        } else {
          linhas.push({ translate: "lu.hud.power" });
        }
        if (falta > 0) {
          const cheias = Math.max(0, Math.min(12, Math.round(12 * (1 - falta / (a.recarga * 20)))));
          linhas.push({ text: ` §6${"▮".repeat(cheias)}§8${"▮".repeat(12 - cheias)} §f${Math.ceil(falta / 20)}s` });
        } else {
          linhas.push({ text: " §a✔ " }, { translate: "lu.hud.ready" });
        }
      }
      p.onScreenDisplay.setActionBar({ rawtext: linhas });
    });
  }
}

// bônus de conjunto e passivas
function atualizaPassivas() {
  for (const p of world.getAllPlayers()) {
    tentar("passivas", () => {
      const eq = p.getComponent("minecraft:equippable");
      if (!eq) return;
      const vestindo = SLOTS.map((s) => eq.getEquipment(s)?.typeId);
      const conj = CONJUNTOS.find((c) => c.pecas.every((id, i) => vestindo[i] === id));
      if (conj) {
        for (const [id, nivel] of conj.efeitos) {
          if (id === "resistance" || id === "health_boost") continue;
          efeito(p, id, id === "night_vision" ? 15 : 4, nivel);
        }
      }
      const principal = mao(p)?.typeId;
      if (p.isSneaking && (principal === "lu:bulwark" || mao(p, EquipmentSlot.Offhand)?.typeId === "lu:bulwark")) efeito(p, "resistance", 2, 2);
      if (principal === "lu:underlightangler") efeito(p, "water_breathing", 4);
      if (mao(p, EquipmentSlot.Offhand)?.typeId === "lu:libram") {
        const vida = p.getComponent("minecraft:health");
        const chave = `${p.id}|tomo`;
        if (vida && vida.currentValue <= 6 && (recargas.get(chave) ?? 0) <= system.currentTick) {
          recargas.set(chave, system.currentTick + 2400);
          efeito(p, "absorption", 20, 1);
          efeito(p, "regeneration", 8, 2);
          fx(p.dimension, "luz", "burst", alto(p.location));
          som(p.dimension, "lu.luz.cast", p.location);
        }
      }
    });
  }
}


// ================= 6.1: efeitos limpos, arremesso que volta e armas supremas =================
const emVoo = new Set();
function raioFx(p, el, pos, raio = 3) {
  fx(p.dimension, el, "bolt", alto(pos, 4), { r: 5 });
  fx(p.dimension, el, "bolt", alto(pos, 1.2), { r: 2.5 });
  fx(p.dimension, el, "ring", alto(pos, 0.15), { r: raio });
  som(p.dimension, "ambient.weather.lightning.impact", pos, 0.6, 1.1);
}
function raio(p, el, pos, dano, r = 3, saltos = 0) {
  raioFx(p, el, pos, r);
  for (const e of perto(p, pos, r)) ferir(p, e, dano, el);
  const feitos = new Set(perto(p, pos, r).map((e) => e.id));
  let de = pos;
  for (let i = 0; i < saltos; i++) {
    const e = perto(p, de, 8).find((x) => !feitos.has(x.id));
    if (!e) break;
    feitos.add(e.id);
    linha(p.dimension, el, alto(de), alto(e.location), 0.4);
    ferir(p, e, dano * 0.7, el);
    de = { ...e.location };
  }
}
function congelar(p, e, el, segundos) {
  efeito(e, "slowness", segundos, 9);
  efeito(e, "weakness", segundos, 4);
  for (let h = 0; h < 3; h++) fx(e.dimension, el, "aura", alto(e.location, 0.3 + h * 0.6), { r: 0.6 });
}
// esconde a arma da mão enquanto ela voa (variável lida pelo attachable)
function mostrarMao(p, fora) {
  tentar("mão", () => p.playAnimation("animation.lu.player.nada", { stopExpression: `v.lu_fora=${fora ? 1 : 0}.0; return 1.0;` }));
}
// a própria arma sai da mão, gira, acerta na ida e na volta e retorna
function lancar(p, el, dano, aoAcertar, noImpacto) {
  if (emVoo.has(p.id)) return false;
  const dim = p.dimension, ini = p.getHeadLocation(), v = p.getViewDirection();
  let arma;
  try {
    arma = dim.spawnEntity("lu:arremesso", soma(ini, v, 1));
    arma.setProperty("lu:arma", Math.max(0, ARREMESSO.indexOf(el)));
  } catch (erro) { console.warn(`[Lendas] arremesso: ${erro}`); return false; }
  emVoo.add(p.id);
  mostrarMao(p, true);
  som(dim, "item.trident.throw", ini, 1, VIS[el]?.tom ?? 1);
  let pos = soma(ini, v, 1), voltando = false, t = 0;
  const feitos = new Set();
  const fim = (id) => {
    system.clearRun(id);
    emVoo.delete(p.id);
    if (arma.isValid) arma.remove();
    if (p.isValid) { mostrarMao(p, false); som(p.dimension, "armor.equip_iron", p.location, 0.8, 1.3); }
  };
  const id = system.runInterval(() => {
    try {
      if (!p.isValid || !arma.isValid || p.dimension.id !== dim.id || t++ > 80) return fim(id);
      if (!voltando) {
        const q = soma(pos, v, 1.5);
        let livre = true;
        try {
          const bloco = dim.getBlock(q);
          livre = !bloco || bloco.isAir || bloco.isLiquid || !bloco.isSolid;
        } catch { livre = false; }
        if (livre && t < 14) pos = q;
        else { voltando = true; noImpacto?.({ ...pos }); feitos.clear(); }
      } else {
        const m = p.getHeadLocation(), d = dist(pos, m);
        if (d < 2) return fim(id);
        pos = soma(pos, { x: (m.x - pos.x) / d, y: (m.y - pos.y) / d, z: (m.z - pos.z) / d }, 2);
      }
      arma.teleport(pos);
      if (t % 2 === 0) fx(dim, el, "trail", pos);
      for (const e of perto(p, alto(pos, -0.8), 2)) {
        if (feitos.has(e.id)) continue;
        feitos.add(e.id);
        ferir(p, e, dano, el);
        aoAcertar?.(e);
      }
    } catch { fim(id); }
  }, 1);
  return true;
}

// ---- Thor: raio e arremesso
GOLPES["lu:mjolnir"] = (p, e, a) => {
  fx(p.dimension, a.el, "bolt", alto(e.location, 1.2), { r: 2 });
  empurrar(e, p.location, 1.4, 0.4);
  if (contar(p, "lu:mjolnir", 3) < 3) return;
  const pos = { ...e.location };
  depois(10, () => { if (p.isValid) raio(p, a.el, pos, 14, 3, 3); });
};
HABILIDADES["lu:mjolnir"] = (p, a) => {
  if (!p.isSneaking) return lancar(p, a.el, 14, (e) => raioFx(p, a.el, e.location, 1.5), (fim) => raio(p, a.el, fim, 18, 4, 2));
  // Chamado do Trovão: três raios no ponto mirado, com corrente
  const alvo = mirado(p, 28).pos;
  fx(p.dimension, a.el, "rune", alto(alvo, 0.1), { r: 4 });
  for (let i = 0; i < 3; i++) depois(8 + i * 7, () => { if (p.isValid) { raio(p, a.el, alvo, 16, 4, 4); tremer(p, 1, 0.3); } });
};
// ---- Leviatã: gelo e arremesso
GOLPES["lu:leviata"] = (p, e, a) => {
  if (contar(p, "lu:leviata", 3) < 3) { efeito(e, "slowness", 4, 2); return fx(p.dimension, a.el, "aura", alto(e.location), { r: 0.7 }); }
  congelar(p, e, a.el, 3);
  extra(p, e, 12, a.el);
  som(p.dimension, "random.glass", e.location, 1, 0.7);
};
HABILIDADES["lu:leviata"] = (p, a) => {
  if (!p.isSneaking) return lancar(p, a.el, 14, (e) => congelar(p, e, a.el, 4), (fim) => {
    fx(p.dimension, a.el, "ring", alto(fim, 0.15), { r: 3 });
    for (const e of perto(p, fim, 3)) congelar(p, e, a.el, 3);
  });
  // Sopro de Fimbul: cone de gelo à frente
  const o = { ...p.location }, v = horizontal(p);
  som(p.dimension, "random.glass", o, 1, 0.5);
  const feitos = new Set();
  repetir(p, 5, 2, (n) => {
    const d = 2 + n * 2;
    for (let k = -1; k <= 1; k++) {
      const q = soma(o, girar(v, k * 0.35), d);
      fx(p.dimension, a.el, "aura", alto(q, 0.6), { r: 1.1 });
      for (const e of perto(p, q, 1.8)) if (!feitos.has(e.id)) { feitos.add(e.id); ferir(p, e, 12, a.el); congelar(p, e, a.el, 4); }
    }
  });
};
HABILIDADES["lu:fire_chakram"] = (p, a) => lancar(p, a.el, 14, (e) => e.setOnFire(5));

// ---- armas supremas: cada poder é uma destas formas, com a cor e o som da arma
const STATUS = {
  fogo: (p, e) => e.setOnFire(8),
  gelo: (p, e) => efeito(e, "slowness", 4, 5),
  veneno: (p, e) => { efeito(e, "fatal_poison", 6, 2); efeito(e, "wither", 3, 1); },
  wither: (p, e) => efeito(e, "wither", 6, 2),
  levitar: (p, e) => efeito(e, "levitation", 1.2, 4),
  trevas: (p, e) => { efeito(e, "darkness", 5); efeito(e, "weakness", 5, 2); },
  sangue: (p) => curar(p, 3),
  choque: (p, e) => efeito(e, "slowness", 2, 3),
  empurra: (p, e) => empurrar(e, p.location, 1.8, 0.45),
  espectro: (p, e) => efeito(e, "weakness", 5, 3),
};
function atingir(p, a, e, dano) { ferir(p, e, dano, a.el); if (e.isValid) tentar("status", () => STATUS[a.status]?.(p, e)); }
function area(p, a, pos, r, dano) { for (const e of perto(p, pos, r)) atingir(p, a, e, dano); }
function estouro(p, a, pos, r, dano) {
  fx(p.dimension, a.el, "ring", alto(pos, 0.15), { r });
  fx(p.dimension, a.el, "burst", alto(pos), { r: Math.min(2.5, r * 0.6) });
  area(p, a, pos, r, dano);
}
const PODERES = {
  onda(p, a) {
    const o = p.getHeadLocation(), v = p.getViewDirection(), feitos = new Set();
    repetir(p, 14, 1, (n) => {
      const q = soma(o, v, 2 + n * 1.3);
      if (n % 2 === 0) fx(p.dimension, a.el, "slash", q, { r: 1.6 + n * 0.08 });
      for (const e of perto(p, alto(q, -0.8), 2.4)) if (!feitos.has(e.id)) { feitos.add(e.id); atingir(p, a, e, 34); }
    });
  },
  feixe(p, a) {
    const o = alto(p.location, 1.3), v = p.getViewDirection();
    fx(p.dimension, a.el, "rune", alto(p.location, 0.1), { r: 1.6 });
    depois(8, () => {
      if (!p.isValid) return;
      const feitos = new Set();
      tremer(p, 0.8, 0.3);
      for (let d = 1.5; d <= 28; d += 1.1) {
        const q = soma(o, v, d);
        fx(p.dimension, a.el, "trail", q);
        if (Math.round(d) % 7 === 0) fx(p.dimension, a.el, "burst", q, { r: 0.8 });
        for (const e of perto(p, alto(q, -0.8), 1.6)) if (!feitos.has(e.id)) { feitos.add(e.id); atingir(p, a, e, 45); }
      }
    });
  },
  nova(p, a) {
    const c = { ...p.location }, feitos = new Set();
    fx(p.dimension, a.el, "ring", alto(c, 0.15), { r: 9 });
    repetir(p, 4, 2, (n) => {
      for (const e of perto(p, c, 2.5 + n * 2.2)) if (!feitos.has(e.id)) { feitos.add(e.id); atingir(p, a, e, 32); empurrar(e, c, 1.5, 0.5); }
    });
    for (let i = 0; i < 8; i++) fx(p.dimension, a.el, "aura", { x: c.x + Math.cos(i * 0.785) * 4, y: c.y + 0.8, z: c.z + Math.sin(i * 0.785) * 4 }, { r: 0.8 });
  },
  chuva(p, a) {
    const c = mirado(p, 28).pos;
    fx(p.dimension, a.el, "rune", alto(c, 0.1), { r: 6 });
    for (let i = 0; i < 9; i++) {
      const g = i * 2.4, r = i ? 1 + (i % 5) : 0, q = { x: c.x + Math.cos(g) * r, y: c.y, z: c.z + Math.sin(g) * r };
      depois(6 + i * 3, () => repetir(p, 5, 1, (n) => {
        fx(p.dimension, a.el, "aura", alto(q, 8 - n * 2), { r: 0.9 });
        if (n === 4) estouro(p, a, q, 3, 26);
      }));
    }
  },
  raio(p, a) {
    const c = mirado(p, 30).pos;
    for (let i = 0; i < 4; i++) depois(4 + i * 6, () => { if (p.isValid) { raio(p, a.el, c, 24, 3.5, 4); area(p, a, c, 3.5, 4); } });
  },
  dash(p, a) {
    const v = horizontal(p), feitos = new Set();
    efeito(p, "resistance", 2, 4);
    tentar("avanço", () => p.applyKnockback({ x: v.x * 4, z: v.z * 4 }, 0.25));
    repetir(p, 10, 1, (n) => {
      if (n % 3 === 0) fx(p.dimension, a.el, "slash", alto(p.location), { r: 2 });
      for (const e of perto(p, p.location, 3)) if (!feitos.has(e.id)) { feitos.add(e.id); atingir(p, a, e, 40); }
    });
  },
  arremesso(p, a) {
    return lancar(p, a.el, 36, (e) => STATUS[a.status]?.(p, e), (fim) => estouro(p, a, fim, 4, 24));
  },
  orbita(p, a) {
    repetir(p, 30, 4, (n) => {
      const c = p.location;
      for (let k = 0; k < 3; k++) {
        const g = n * 0.7 + k * 2.094;
        fx(p.dimension, a.el, "aura", { x: c.x + Math.cos(g) * 3, y: c.y + 1, z: c.z + Math.sin(g) * 3 }, { r: 0.7 });
      }
      if (n % 3 === 0) for (const e of perto(p, c, 4)) { fx(p.dimension, a.el, "slash", alto(e.location), { r: 1 }); atingir(p, a, e, 9); }
    });
  },
  erupcao(p, a) {
    const o = { ...p.location }, v = horizontal(p);
    for (let i = 0; i < 7; i++) depois(i * 2 + 2, () => {
      if (!p.isValid) return;
      const q = soma(o, v, 3 + i * 2);
      for (let h = 0; h < 3; h++) fx(p.dimension, a.el, "aura", alto(q, 0.3 + h * 0.9), { r: 1.2 - h * 0.25 });
      fx(p.dimension, a.el, "ring", alto(q, 0.1), { r: 2 });
      for (const e of perto(p, q, 2.2)) { atingir(p, a, e, 28); tentar("erguer", () => e.applyKnockback({ x: 0, z: 0 }, 0.8)); }
    });
  },
  vortice(p, a) {
    const c = mirado(p, 22).pos;
    repetir(p, 16, 3, (n) => {
      if (n % 4 === 0) fx(p.dimension, a.el, "rune", alto(c, 0.1), { r: 6 - n * 0.25 });
      fx(p.dimension, a.el, "aura", { x: c.x + Math.cos(n * 1.2) * (4 - n * 0.2), y: c.y + 1, z: c.z + Math.sin(n * 1.2) * (4 - n * 0.2) }, { r: 0.8 });
      for (const e of perto(p, c, 8)) empurrar(e, c, -0.55, 0.12);
      if (n % 5 === 4) area(p, a, c, 4, 10);
      if (n === 15) estouro(p, a, c, 5, 30);
    });
  },
  cone(p, a) {
    const feitos = new Map();
    repetir(p, 14, 3, (n) => {
      const o = p.getHeadLocation(), v = p.getViewDirection();
      for (const d of [3, 6, 9]) fx(p.dimension, a.el, "aura", soma(o, girar(v, (Math.random() - 0.5) * 0.5), d), { r: 0.4 + d * 0.13 });
      for (const e of perto(p, o, 11)) {
        const x = e.location.x - o.x, y = e.location.y + 0.8 - o.y, z = e.location.z - o.z, m = Math.hypot(x, y, z) || 1;
        if ((x * v.x + y * v.y + z * v.z) / m > 0.82 && (feitos.get(e.id) ?? -9) < n - 3) { feitos.set(e.id, n); atingir(p, a, e, 12); }
      }
    });
  },
  salto(p, a) {
    const v = horizontal(p);
    efeito(p, "slow_falling", 2);
    efeito(p, "resistance", 4, 4);
    tentar("salto", () => p.applyKnockback({ x: v.x * 2.2, z: v.z * 2.2 }, 1.3));
    depois(12, () => p.isValid && p.removeEffect("slow_falling"));
    let caiu = false;
    repetir(p, 30, 2, (n) => {
      if (caiu || n < 8 || !p.isOnGround) return;
      caiu = true;
      tremer(p, 1.8, 0.5);
      som(p.dimension, "random.explode", p.location, 0.9, 0.7);
      estouro(p, a, { ...p.location }, 7, 46);
    });
  },
  cura(p, a) {
    const c = { ...p.location };
    fx(p.dimension, a.el, "rune", alto(c, 0.1), { r: 5 });
    for (const e of p.dimension.getEntities({ location: c, maxDistance: 10 })) {
      if (e.typeId !== "minecraft:player" && !e.getComponent("minecraft:is_tamed")) continue;
      curar(e, 12);
      efeito(e, "regeneration", 8, 2);
      efeito(e, "absorption", 30, 3);
      efeito(e, "resistance", 10, 2);
      for (const ruim of ["poison", "fatal_poison", "wither", "slowness", "weakness", "darkness"]) tentar("limpar", () => e.removeEffect(ruim));
      for (let h = 0; h < 3; h++) fx(p.dimension, a.el, "aura", alto(e.location, 0.4 + h * 0.7), { r: 0.5 });
    }
    area(p, a, c, 5, 14);
  },
  prisao(p, a) {
    const c = mirado(p, 22).pos;
    fx(p.dimension, a.el, "rune", alto(c, 0.1), { r: 6 });
    for (const e of perto(p, c, 6)) {
      efeito(e, "slowness", 6, 9);
      efeito(e, "weakness", 6, 4);
      for (let k = 0; k < 4; k++) fx(p.dimension, a.el, "aura", { x: e.location.x + Math.cos(k * 1.57) * 0.9, y: e.location.y + 0.8, z: e.location.z + Math.sin(k * 1.57) * 0.9 }, { r: 0.8 });
    }
    repetir(p, 6, 20, () => area(p, a, c, 6, 7));
  },
  passo(p, a) {
    const alvos = perto(p, p.location, 18).slice(0, 4);
    if (!alvos.length) return false;
    efeito(p, "resistance", 3, 4);
    alvos.forEach((e, i) => depois(i * 4 + 1, () => {
      if (!p.isValid || !e.isValid) return;
      const v = horizontal(p);
      fx(p.dimension, a.el, "burst", alto(p.location), { r: 1.2 });
      tentar("passo", () => p.teleport(soma(e.location, v, -1.4), { facingLocation: e.location, checkForBlocks: true }));
      fx(p.dimension, a.el, "slash", alto(e.location), { r: 2.2 });
      atingir(p, a, e, 38);
    }));
  },
  invocar(p, a) {
    const alvos = perto(p, p.location, 16).slice(0, 6);
    if (!alvos.length) return false;
    alvos.forEach((e, i) => {
      const ini = alto(p.location, 2.4);
      depois(i * 3 + 1, () => repetir(p, 10, 1, (n) => {
        if (!e.isValid) return;
        const t = (n + 1) / 10, f = alto(e.location);
        fx(p.dimension, a.el, "aura", { x: ini.x + (f.x - ini.x) * t, y: ini.y + (f.y - ini.y) * t + Math.sin(t * Math.PI) * 2, z: ini.z + (f.z - ini.z) * t }, { r: 0.7 });
        if (n === 9) { atingir(p, a, e, 30); curar(p, 2); }
      }));
    });
  },
};
// armas mod corpo a corpo: uma passiva simples cada, sem poder para usar
const sequencia = new Map();
const cadaN = (p, id, n) => contar(p, id, n) === n;
const PASSIVAS = {
  ancient_warriors_axe: (p) => efeito(p, "resistance", 4, 0),
  astralite_cleaver: (p, e) => depois(2, () => e.isValid && efeito(e, "levitation", 1, 2)),
  beongae: (p, e, a) => { if (cadaN(p, "beongae", 4)) { const q = { ...e.location }; depois(10, () => { if (p.isValid) raio(p, a.el, q, 14, 2.5); }); } },
  devastator: (p, e, a) => { const v = e.getComponent("minecraft:health"); if (v && v.currentValue < v.effectiveMax * 0.4) extra(p, e, 10, a.el); },
  draconic_splitter: (p, e, a) => { if (e.getComponent("minecraft:onfire")) extra(p, e, 10, a.el); },
  excalibur: (p) => efeito(p, "absorption", 8, 0),
  excalibur_hazen_style: (p) => efeito(p, "speed", 4, 1),
  fireblossom_rapier: (p, e, a) => {
    const s = sequencia.get(p.id);
    const n = s && s.alvo === e.id && system.currentTick - s.t < 60 ? Math.min(5, s.n + 1) : 0;
    sequencia.set(p.id, { alvo: e.id, n, t: system.currentTick });
    if (n) extra(p, e, n * 3, a.el);
  },
  firebrand: (p, e) => e.setOnFire(6),
  flame_reaver: (p, e) => { e.setOnFire(5); for (const x of perto(p, e.location, 3)) x.setOnFire(4); },
  frostburn_dagger: (p, e) => { if (cadaN(p, "frostburn", 2)) efeito(e, "slowness", 3, 3); else e.setOnFire(4); },
  hammush: (p, e) => efeito(e, "fatal_poison", 4, 1),
  ice_pike: (p, e) => efeito(e, "slowness", 4, 2),
  legionnaire_warlock_axe: (p, e) => efeito(e, "wither", 4, 1),
  malice: (p, e) => efeito(e, "weakness", 6, 1),
  meowmere: (p, e) => tentar("erguer", () => e.applyKnockback({ x: 0, z: 0 }, 0.9)),
  muramasa: (p) => { if (cadaN(p, "muramasa", 3)) curar(p, 2); },
  nights_edge: (p, e, a) => { if (world.getTimeOfDay() >= 13000) extra(p, e, 8, a.el); },
  o_fortuna: (p, e, a) => { if (Math.random() < 0.2) { som(p.dimension, "random.orb", p.location); extra(p, e, 25, a.el); } },
  obsidian_claymore: (p, e, a) => { for (const x of perto(p, e.location, 3)) if (x.id !== e.id) ferir(p, x, 14, a.el); },
  provocation: (p, e) => empurrar(e, p.location, -1.2, 0.3),
  ravens_bane: (p) => efeito(p, "jump_boost", 4, 2),
  soul_reaper: () => { /* age no abate */ },
  spectrum: (p, e) => {
    const sorte = [() => e.setOnFire(5), () => efeito(e, "slowness", 3, 3), () => efeito(e, "fatal_poison", 4, 1), () => efeito(e, "wither", 4, 1), () => efeito(e, "weakness", 4, 2)];
    sorte[Math.floor(Math.random() * sorte.length)]();
  },
  true_nights_edge: (p) => efeito(p, "strength", 4, 0),
  vampire_knives: (p) => curar(p, 1),
  volcano: (p, e, a) => { if (cadaN(p, "volcano", 5)) { const q = { ...e.location }; depois(10, () => { if (p.isValid) explosao(p, a.el, q, 4, 18, 0.8); }); } },
  war_flaming_lance: (p, e, a) => { if (p.isSprinting) extra(p, e, 12, a.el); },
};
world.afterEvents.entityDie.subscribe(({ damageSource, deadEntity }) => {
  const p = damageSource.damagingEntity;
  if (p?.typeId !== "minecraft:player" || !p.isValid) return;
  tentar("abate", () => {
    const id = mao(p)?.typeId;
    if (id === "lu:soul_reaper") curar(p, 6);
  });
});
// ================= 6.4: cada cajado com mecânica própria =================
const roda = (c, g, r, h = 0) => ({ x: c.x + Math.cos(g) * r, y: c.y + h, z: c.z + Math.sin(g) * r });
const perseguir = (p, el, ini, alvo, dano, aoAcertar) => {
  let pos = ini;
  let fim = false;
  repetir(p, 20, 1, () => {
    if (fim || !alvo.isValid) return;
    const m = alto(alvo.location), d = dist(pos, m);
    if (d < 1.2) { fim = true; ferir(p, alvo, dano, el); aoAcertar?.(alvo); return; }
    pos = soma(pos, { x: (m.x - pos.x) / d, y: (m.y - pos.y) / d, z: (m.z - pos.z) / d }, Math.min(1.3, d));
    fx(p.dimension, el, "trail", pos);
  });
};
const CAJADOS = {
  blossom_of_the_enchantress(p, a) { // 6 pétalas giram e depois perseguem
    const alvos = perto(p, p.location, 14);
    if (!alvos.length) return false;
    repetir(p, 8, 2, (n) => { for (let i = 0; i < 6; i++) fx(p.dimension, a.el, "trail", roda(p.location, i * 1.047 + n * 0.5, 1.4, 1.2)); });
    for (let i = 0; i < 6; i++) depois(18 + i * 3, () => { const e = alvos[i % alvos.length]; if (p.isValid && e.isValid) perseguir(p, a.el, roda(p.location, i * 1.047, 1.4, 1.2), e, 7); });
  },
  enderconic_scepter(p, a) { // um único meteoro pesado
    const c = mirado(p, 32).pos, topo = { x: c.x - 7, y: c.y + 16, z: c.z - 7 };
    fx(p.dimension, a.el, "rune", alto(c, 0.1), { r: 5 });
    repetir(p, 18, 1, (n) => {
      const t = (n + 1) / 18, q = { x: topo.x + 7 * t, y: topo.y - 16 * t, z: topo.z + 7 * t };
      fx(p.dimension, a.el, "burst", q, { r: 1.2 }); fx(p.dimension, a.el, "trail", alto(q, 0.6));
      if (n === 17) { tremer(p, 1.4, 0.5); estouro(p, a, c, 5, 40); }
    });
  },
  frieren_staff(p, a) { // Zoltraak: carrega e dispara um feixe que atravessa
    repetir(p, 5, 2, (n) => fx(p.dimension, a.el, "aura", soma(p.getHeadLocation(), p.getViewDirection(), 1.5), { r: 0.2 + n * 0.15 }));
    depois(12, () => {
      if (!p.isValid) return;
      const o = p.getHeadLocation(), v = p.getViewDirection(), feitos = new Set();
      tremer(p, 0.9, 0.3);
      for (let d = 1.5; d <= 30; d += 0.9) {
        const q = soma(o, v, d);
        fx(p.dimension, a.el, "trail", q);
        if (Math.round(d) % 6 === 0) fx(p.dimension, a.el, "burst", q, { r: 0.7 });
        for (const e of perto(p, alto(q, -0.8), 1.4)) if (!feitos.has(e.id)) { feitos.add(e.id); ferir(p, e, 30, a.el); }
      }
    });
  },
  insania_aeternus(p, a) { // loucura: os inimigos se atacam
    const alvos = perto(p, p.location, 10).slice(0, 8);
    if (alvos.length < 1) return false;
    for (const e of alvos) { efeito(e, "darkness", 6); efeito(e, "weakness", 6, 1); }
    repetir(p, 5, 15, () => alvos.forEach((e, i) => {
      if (!e.isValid) return;
      fx(p.dimension, a.el, "aura", alto(e.location, 2));
      const o = alvos[(i + 1) % alvos.length];
      if (o !== e && o.isValid) { linha(p.dimension, a.el, alto(e.location), alto(o.location), 0.6); ferir(p, o, 5, a.el); }
      else ferir(p, e, 4, a.el);
    }));
  },
  soulcalling_scepter(p, a) { // três chamas da alma que perseguem e queimam
    const alvos = perto(p, mirado(p, 20).pos, 10);
    if (!alvos.length) return false;
    for (let i = 0; i < 3; i++) depois(3 + i * 6, () => { const e = alvos[i % alvos.length]; if (p.isValid && e.isValid) perseguir(p, a.el, roda(p.location, i * 2.1, 1.6, 2), e, 14, (x) => x.setOnFire(8)); });
  },
  white_lily_staff(p, a) { // campo de lírios que cura quem fica nele
    const c = { ...p.location };
    repetir(p, 8, 15, (n) => {
      for (let i = 0; i < 6; i++) fx(p.dimension, a.el, "aura", roda(c, i * 1.047 + n * 0.3, 1 + (i % 3) * 1.4, 0.2));
      for (const x of p.dimension.getEntities({ location: c, maxDistance: 5 })) if (x.id === p.id || x.getComponent("minecraft:is_tamed")) curar(x, 1);
      for (const x of perto(p, c, 5)) efeito(x, "weakness", 2, 1);
    });
  },
  wisewood_cane(p, a) { // fileira de raízes que prende
    const o = { ...p.location }, v = horizontal(p), feitos = new Set();
    repetir(p, 9, 2, (n) => {
      const q = soma(o, v, 2 + n * 1.3);
      for (let h = 0; h < 3; h++) fx(p.dimension, a.el, "trail", alto(q, h * 0.4));
      for (const e of perto(p, q, 1.6)) if (!feitos.has(e.id)) { feitos.add(e.id); ferir(p, e, 10, a.el); efeito(e, "slowness", 4, 9); }
    });
  },
};
for (const [id, arma] of Object.entries(ARMAS_MOD)) {
  if (arma.tipo === "golpe") { GOLPES[id] = PASSIVAS[id.slice(3)]; continue; }
  // cajados: um poder só; o golpe aplica o efeito da arma
  HABILIDADES[id] = CAJADOS[id.slice(3)];
  GOLPES[id] = (p, e, a) => { fx(p.dimension, a.el, "aura", alto(e.location), { r: 0.6 }); STATUS[a.status]?.(p, e); };
}
// agachar com uma arma suprema troca o poder e mostra o nome
const agachado = new Set();
function atualizaAgachado() {
  for (const p of world.getAllPlayers()) tentar("troca de poder", () => {
    if (!p.isSneaking) return agachado.delete(p.id);
    if (agachado.has(p.id)) return;
    agachado.add(p.id);
    const id = mao(p)?.typeId, a = ARMAS_MOD[id];
    if (!a?.habs || a.habs.length < 2) return;
    const n = (escolha(p, id) + 1) % a.habs.length;
    escolhas.set(`${p.id}|${id}`, n);
    p.onScreenDisplay.setTitle(" ", { subtitle: { translate: `lu.weapon.${id.slice(3)}.ability.${n}` }, fadeInDuration: 0, stayDuration: 25, fadeOutDuration: 8 });
    som(p.dimension, `lu.${a.el}.hit`, p.location, 0.5, 1.4 + n * 0.2);
  });
}
// se o jogador saiu com a arma no ar, a mão volta a aparecer
world.afterEvents.playerSpawn.subscribe(({ player }) => { emVoo.delete(player.id); system.runTimeout(() => player.isValid && mostrarMao(player, false), 20); });

// aura mágica das espadas na mão
const AURA_ESPADAS = new Set(["lu:ashbringer", "lu:ashbringer_c", "lu:ashbringer_gsr", "lu:ashbringer_shat", "lu:warswordsupgrade", "lu:holy_sword", "lu:evocation_twinblade", "lu:draconic_splitter", "lu:excalibur", "lu:excalibur_hazen_style", "lu:flame_reaver", "lu:malice", "lu:meowmere", "lu:muramasa", "lu:nights_edge", "lu:o_fortuna", "lu:obsidian_claymore", "lu:provocation", "lu:spectrum", "lu:true_nights_edge", "lu:volcano"]);
function atualizaAuras() {
  for (const p of world.getAllPlayers()) tentar("aura", () => {
    const id = mao(p)?.typeId, a = ARMAS[id];
    if (!a || !AURA_ESPADAS.has(id)) return;
    const v = p.getViewDirection(), t = system.currentTick / 8;
    fx(p.dimension, a.el, "trail", { x: p.location.x + v.x * 0.6 + Math.cos(t) * 0.5, y: p.location.y + 1 + Math.sin(t * 0.7) * 0.4, z: p.location.z + v.z * 0.6 + Math.sin(t) * 0.5 });
  });
}

function salvarEstadoJogador(player) {
  tentar("salvar estado do jogador", () => {
    const prefixo = `${player.id}|`, agora = Date.now(), cooldowns = {}, habilidades = {};
    for (const [key, fim] of recargas) if (key.startsWith(prefixo)) cooldowns[key.slice(prefixo.length)] = agora + Math.max(0, fim - system.currentTick) * 50;
    for (const [key, valor] of escolhas) if (key.startsWith(prefixo)) habilidades[key.slice(prefixo.length)] = valor;
    player.setDynamicProperty("lu:cooldowns", JSON.stringify(cooldowns));
    player.setDynamicProperty("lu:abilities", JSON.stringify(habilidades));
  });
}
function restaurarEstadoJogador(player) {
  tentar("restaurar estado do jogador", () => {
    const prefixo = `${player.id}|`, agora = Date.now();
    const cooldowns = JSON.parse(player.getDynamicProperty("lu:cooldowns") ?? "{}");
    const habilidades = JSON.parse(player.getDynamicProperty("lu:abilities") ?? "{}");
    for (const [key, fim] of Object.entries(cooldowns)) {
      const faltam = Math.ceil((Number(fim) - agora) / 50);
      if (faltam > 0) recargas.set(prefixo + key, system.currentTick + faltam);
    }
    for (const [key, valor] of Object.entries(habilidades)) if (Number.isInteger(valor)) escolhas.set(prefixo + key, valor);
  });
}
world.afterEvents.playerLeave.subscribe(({ playerId }) => {
  for (const mapa of [recargas, contadores, escolhas, ultimoGolpe, combo, naMao, sequencia]) {
    for (const key of mapa.keys()) if (key === playerId || key.startsWith(`${playerId}|`)) mapa.delete(key);
  }
  agachado.delete(playerId);
  emVoo.delete(playerId);
});
world.afterEvents.entityRemove.subscribe(({ removedEntityId }) => flechas.delete(removedEntityId));
world.afterEvents.playerSpawn.subscribe(({ player }) => restaurarEstadoJogador(player));
system.runInterval(() => {
  if (system.currentTick % 5 === 0) atualizaBarra();
  if (system.currentTick % 20 === 0) {
    atualizaPassivas();
    for (const player of world.getAllPlayers()) salvarEstadoJogador(player);
  }
  if (system.currentTick % 2 === 0) atualizaAgachado();
  if (system.currentTick % 6 === 0) atualizaAuras();
}, 1);
