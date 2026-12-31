// Comportamento de chefe: rugido na chegada, fase de fúria e golpe no chão com aviso.
import { world, system, EntityDamageCause } from "@minecraft/server";

const CHEFES = __CHEFES__;
const estado = new Map(); // id da entidade -> { proximo, furia }

function fx(dim, nome, pos) {
    try { dim.spawnParticle(nome, pos); } catch (e) { console.warn(`partícula ${nome}: ${e}`); }
}

// Carga (aviso de 1,15 s) e feixe na direção do jogador mais próximo.
function especial(chefe, tipo) {
    const p = `${tipo.ns}:${tipo.mob}_`;
    const alvo = chefe.dimension.getPlayers({ location: chefe.location, maxDistance: 18, closest: 1 })[0];
    if (!alvo) return;
    chefe.playAnimation(`animation.${tipo.ns}.${tipo.mob}.especial`);
    const mira = { ...alvo.location }; // mira travada no início: dá para desviar
    system.runTimeout(() => {
        if (!chefe.isValid) return;
        const dim = chefe.dimension, o = { x: chefe.location.x, y: chefe.location.y + 1.6, z: chefe.location.z };
        const v = { x: mira.x - o.x, y: mira.y + 1 - o.y, z: mira.z - o.z };
        const n = Math.hypot(v.x, v.y, v.z) || 1;
        const feridos = new Set();
        for (let d = 1; d <= 18; d += 0.7) {
            const q = { x: o.x + (v.x / n) * d, y: o.y + (v.y / n) * d, z: o.z + (v.z / n) * d };
            fx(dim, `${p}burst`, q);
            for (const j of dim.getPlayers({ location: q, maxDistance: 1.4 })) {
                if (feridos.has(j.id)) continue;
                feridos.add(j.id);
                j.applyDamage(tipo.dano, { cause: EntityDamageCause.entityAttack, damagingEntity: chefe });
            }
        }
        fx(dim, `${p}flash`, o);
        for (const j of dim.getPlayers({ location: o, maxDistance: 18 })) j.runCommand("camerashake add @s 0.4 0.4 rotational");
    }, 23);
}

function golpe(chefe, tipo) {
    const golpeAnim = Math.random() < 0.5 ? "attack" : "attack2";
    chefe.playAnimation(`animation.${tipo.ns}.${tipo.mob}.${golpeAnim}`);
    system.runTimeout(() => {
        if (!chefe.isValid) return;
        const { location, dimension } = chefe;
        dimension.spawnParticle(`${tipo.ns}:${tipo.mob}_shockwave`, { x: location.x, y: location.y + 0.2, z: location.z });
        dimension.spawnParticle(`${tipo.ns}:${tipo.mob}_ring`, { x: location.x, y: location.y + 0.1, z: location.z });
        dimension.spawnParticle(`${tipo.ns}:${tipo.mob}_smoke`, { x: location.x, y: location.y + 0.3, z: location.z });
        fx(dimension, `${tipo.ns}:${tipo.mob}_beam`, { x: location.x, y: location.y + 2, z: location.z });
        fx(dimension, `${tipo.ns}:${tipo.mob}_streak`, { x: location.x, y: location.y + 0.4, z: location.z });
        for (const p of dimension.getPlayers({ location, maxDistance: 12 })) p.runCommand("camerashake add @s 0.5 0.35 positional");
        dimension.playSound(`${tipo.ns}.${tipo.mob}.slam`, location, { volume: 2 });
        for (const jogador of dimension.getPlayers({ location, maxDistance: 6 })) {
            jogador.applyDamage(tipo.dano, { cause: EntityDamageCause.entityAttack, damagingEntity: chefe });
            const dx = jogador.location.x - location.x, dz = jogador.location.z - location.z;
            const d = Math.hypot(dx, dz) || 1;
            jogador.applyKnockback({ x: (dx / d) * 1.6, z: (dz / d) * 1.6 }, 0.6);
        }
    }, 13); // 0,64 s: momento do impacto na animação
}

system.runInterval(() => {
    const vivos = new Set();
    for (const nomeDimensao of ["overworld", "nether", "the_end"]) {
        for (const tipo of CHEFES) {
            for (const chefe of world.getDimension(nomeDimensao).getEntities({ type: `${tipo.ns}:${tipo.mob}` })) {
                vivos.add(chefe.id);
                const vida = chefe.getComponent("minecraft:health");
                if (!vida || vida.currentValue <= 0) continue;
                const e = estado.get(chefe.id) ?? { proximo: system.currentTick + 100, furia: false, especial: system.currentTick + 200, livre: 0 };
                estado.set(chefe.id, e);
                if (!e.furia && vida.currentValue <= vida.effectiveMax / 2) {
                    e.furia = true;
                    e.proximo = system.currentTick + 60;
                    chefe.playAnimation(`animation.${tipo.ns}.${tipo.mob}.roar`);
                    chefe.addEffect("speed", 20000, { amplifier: 1, showParticles: false });
                }
                if (system.currentTick >= e.especial && system.currentTick >= e.livre) {
                    e.especial = system.currentTick + (e.furia ? 160 : 260);
                    e.livre = system.currentTick + 50;
                    especial(chefe, tipo);
                    continue;
                }
                const perto = chefe.dimension.getPlayers({ location: chefe.location, maxDistance: 5 }).length > 0;
                if (perto && system.currentTick >= e.proximo && system.currentTick >= e.livre) {
                    e.livre = system.currentTick + 30;
                    e.proximo = system.currentTick + (e.furia ? 90 : 160);
                    golpe(chefe, tipo);
                }
            }
        }
    }
    for (const id of estado.keys()) if (!vivos.has(id)) estado.delete(id);
}, 10);
