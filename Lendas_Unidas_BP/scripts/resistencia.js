import { world, system, EquipmentSlot } from "@minecraft/server";
import { ARMAS } from "./dados.js";
import { ARMAS_MOD } from "./dados_mod.js";

const PECAS = [
  EquipmentSlot.Head,
  EquipmentSlot.Chest,
  EquipmentSlot.Legs,
  EquipmentSlot.Feet,
];

const COMUNS = new Set([
  "chess_board_knight", "crucible_knight", "dawncrest",
  "dead_gladiator", "evening_ghost", "flesh_of_the_feaster", "fog_guard",
  "forgotten_trace", "gilded_hunt", "nature_knight",
  "ornstein", "ronin", "silver_knight", "spark_of_dawn", "thief",
  "wandering_wizard", "wind_worshipper",
]);

const FORTES = new Set([
  "lady_maria", "twinned", "golden_execution", "redeemer", "sunset_wings",
]);

const CHIFRES_DOURADOS = new Set(["golden_horns"]);
const OP_CHEFE = new Set([
  "evocation_knight", "hero", "malenia", "dark_lord", "grave_sentinel",
]);
const APOCALIPSE = new Set([
  "dark_cover", "dragonslayer", "eclipse_soldier", "old_knight",
]);
const ADM = new Set([
  "ender_mage", "ice_knight", "lightning_knight", "blood_knight",
  "holy_knight", "fire_knight",
]);
const PRISMATICOS = new Set([
  "prismatic_knight", "prismatic_knight_blood", "prismatic_knight_ender",
  "prismatic_knight_evocation", "prismatic_knight_fire", "prismatic_knight_holy",
  "prismatic_knight_ice", "prismatic_knight_lightning", "prismatic_knight_nature",
]);

const TETO = {
  comum: 20 / 12,
  forte: 20 / 18,
  chifres: 20 / 20,
  op: 20 / 30,
  apocalipse: 20 / 32,
  adm: 25 / 35,
  prismatico: 0,
};

function tentar(rotulo, fn) {
  try { return fn(); } catch (erro) { console.warn(`[Lendas] ${rotulo}: ${erro}`); }
}

function prefixoConjunto(player) {
  if (!player?.isValid) return null;
  let prefixos = [];
  for (const slot of PECAS) {
    const item = player.getComponent("minecraft:equippable")?.getEquipment(slot);
    if (!item?.typeId?.startsWith("lu:")) return null;
    const id = item.typeId.slice(3);
    const peca = ["_helmet", "_chestplate", "_leggings", "_boots"].find((s) => id.endsWith(s));
    if (!peca) return null;
    prefixos.push(id.slice(0, -peca.length));
  }
  return new Set(prefixos).size === 1 ? prefixos[0] : null;
}

function categoria(prefixo) {
  if (PRISMATICOS.has(prefixo)) return "prismatico";
  if (ADM.has(prefixo)) return "adm";
  if (APOCALIPSE.has(prefixo)) return "apocalipse";
  if (OP_CHEFE.has(prefixo)) return "op";
  if (CHIFRES_DOURADOS.has(prefixo)) return "chifres";
  if (FORTES.has(prefixo)) return "forte";
  if (COMUNS.has(prefixo)) return "comum";
  return null;
}

function curarPara(player, dano, categoriaPlayer, tetoOverride) {
  if (!player?.isValid) return;
  const vida = player.getComponent("minecraft:health");
  if (!vida) return;
  if (categoriaPlayer === "prismatico") {
    vida.setCurrentValue(vida.effectiveMax);
    return;
  }
  const teto = tetoOverride ?? TETO[categoriaPlayer];
  if (teto === undefined) return;
  const excesso = Math.max(0, dano - teto);
  if (excesso > 0) {
    vida.setCurrentValue(Math.min(vida.effectiveMax, vida.currentValue + excesso));
  }
}

function limitePvp(atacante, categoriaPlayer) {
  const arma = atacante?.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Mainhand);
  const dados = ARMAS[arma?.typeId] ?? ARMAS_MOD[arma?.typeId];
  return TETO[categoriaPlayer] * Math.max(0.5, (dados?.base ?? 12) / 12);
}

world.afterEvents.entityHurt.subscribe(({ hurtEntity: player, damage, damageSource }) => {
  tentar("resistência após dano", () => {
    if (player?.typeId !== "minecraft:player" || !player.isValid) return;
    const prefixo = prefixoConjunto(player);
    if (!prefixo) return;
    const classe = categoria(prefixo);
    const atacante = damageSource.damagingEntity;
    const teto = atacante?.typeId === "minecraft:player"
      ? limitePvp(atacante, classe)
      : atacante?.typeId?.startsWith("lu:chefe_") &&
        ["op", "apocalipse", "adm"].includes(classe)
        ? Math.max(TETO[classe], Number(damage) * 0.25)
        : TETO[classe];
    curarPara(player, Number(damage) || 0, classe, teto);
  });
});

system.runInterval(() => {
  for (const player of world.getAllPlayers()) {
    tentar("resistência prismática", () => {
      if (!player.isValid) return;
      const prefixo = prefixoConjunto(player);
      if (!prefixo || categoria(prefixo) !== "prismatico") return;
      player.addEffect("resistance", 10, { amplifier: 4, showParticles: false });
      const vida = player.getComponent("minecraft:health");
      if (vida) vida.setCurrentValue(vida.effectiveMax);
      const efeitos = [
        "poison", "wither", "hunger", "slowness", "weakness", "levitation",
        "fatal_poison", "nausea", "blindness", "darkness", "mining_fatigue",
      ];
      for (const efeito of efeitos) {
        try { player.removeEffect(efeito); } catch {}
      }
      if (player.location.y < -64) {
        tentar("resgate prismático", () => player.teleport({ x: player.location.x, y: 320, z: player.location.z }));
      }
    });
  }
}, 5);
