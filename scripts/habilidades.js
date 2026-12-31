// Habilidades dos itens: componente personalizado "__NS__:habilidade".
import { system, EntityDamageCause, GameMode } from "@minecraft/server";

const fx = (dim, nome, pos) => { try { dim.spawnParticle(nome, pos); } catch (e) { console.warn(`partícula ${nome}: ${e}`); } };
const acima = (p, dy) => ({ x: p.x, y: p.y + dy, z: p.z });
const tremor = (jogador, forca) => jogador.runCommand(`camerashake add @s ${forca} 0.25 positional`);

function ferir(alvo, dano, autor, empurrao) {
    if (alvo.id === autor.id || !alvo.isValid || !alvo.getComponent("minecraft:health")) return;
    alvo.applyDamage(dano, { cause: EntityDamageCause.entityAttack, damagingEntity: autor });
    if (!alvo.isValid || !empurrao) return;
    const dx = alvo.location.x - autor.location.x, dz = alvo.location.z - autor.location.z;
    const d = Math.hypot(dx, dz) || 1;
    alvo.applyKnockback({ x: (dx / d) * empurrao, z: (dz / d) * empurrao }, 0.45);
}

// Anel que se expande em vários ticks, ferindo cada alvo uma única vez.
function expandir(j, p, raio, empurrao) {
    const centro = { ...j.location }, dim = j.dimension, feridos = new Set();
    fx(dim, `${p.fx}_ring`, acima(centro, 0.15));
    for (let passo = 1; passo <= raio; passo++) {
        system.runTimeout(() => {
            if (!j.isValid) return;
            for (let a = 0; a < 360; a += 30) {
                const r = a * Math.PI / 180;
                fx(dim, `${p.fx}_trail`, { x: centro.x + Math.cos(r) * passo, y: centro.y + 0.4, z: centro.z + Math.sin(r) * passo });
            }
            for (const alvo of dim.getEntities({ location: centro, maxDistance: passo, excludeTypes: ["minecraft:item", "minecraft:player"] })) {
                if (feridos.has(alvo.id)) continue;
                feridos.add(alvo.id);
                ferir(alvo, p.dano, j, empurrao);
            }
        }, passo * 2);
    }
}

const HABILIDADES = {
    onda(j, p) { fx(j.dimension, `${p.fx}_flash`, acima(j.location, 1)); expandir(j, p, 5, 1.0); tremor(j, 0.3); },
    terremoto(j, p) {
        fx(j.dimension, `${p.fx}_smoke`, acima(j.location, 0.3));
        fx(j.dimension, `${p.fx}_beam`, acima(j.location, 2));
        fx(j.dimension, `${p.fx}_streak`, acima(j.location, 0.4));
        expandir(j, p, 7, 1.8);
        tremor(j, 0.9);
    },
    investida(j, p) {
        const v = j.getViewDirection(), d = Math.hypot(v.x, v.z) || 1;
        j.applyKnockback({ x: (v.x / d) * 3.2, z: (v.z / d) * 3.2 }, 0.25);
        const feridos = new Set();
        for (let t = 0; t < 10; t++) {
            system.runTimeout(() => {
                if (!j.isValid) return;
                fx(j.dimension, `${p.fx}_trail`, acima(j.location, 1));
                for (const alvo of j.dimension.getEntities({ location: j.location, maxDistance: 2.5, excludeTypes: ["minecraft:item", "minecraft:player"] })) {
                    if (feridos.has(alvo.id)) continue;
                    feridos.add(alvo.id);
                    ferir(alvo, p.dano, j, 1.2);
                }
            }, t);
        }
    },
    raio(j, p) {
        const o = j.getHeadLocation(), v = j.getViewDirection();
        const acerto = j.getEntitiesFromViewDirection({ maxDistance: 20 }).find((h) => h.entity.id !== j.id);
        const bloco = j.getBlockFromViewDirection({ maxDistance: 20 });
        const alcanceBloco = bloco ? Math.hypot(bloco.block.location.x + 0.5 - o.x, bloco.block.location.y + 0.5 - o.y, bloco.block.location.z + 0.5 - o.z) : 20;
        const fim = acerto ? Math.min(acerto.distance, alcanceBloco) : alcanceBloco;
        for (let d = 1; d <= fim; d += 0.6) {
            system.runTimeout(() => fx(j.dimension, `${p.fx}_trail`, { x: o.x + v.x * d, y: o.y + v.y * d - 0.2, z: o.z + v.z * d }), Math.floor(d / 4));
        }
        if (acerto && acerto.distance <= alcanceBloco) {
            ferir(acerto.entity, p.dano * 2, j, 0.8);
            if (acerto.entity.isValid) {
                fx(j.dimension, `${p.fx}_spark`, acima(acerto.entity.location, 1));
                fx(j.dimension, `${p.fx}_flash`, acima(acerto.entity.location, 1));
                fx(j.dimension, `${p.fx}_beam`, acima(acerto.entity.location, 2));
            }
        }
    },
};

function gastar(jogador, item, pontos) {
    if (jogador.getGameMode() === GameMode.Creative) return;
    const dur = item.getComponent("minecraft:durability");
    const inv = jogador.getComponent("minecraft:inventory")?.container;
    if (!dur || !inv) return;
    if (dur.damage + pontos >= dur.maxDurability) {
        inv.setItem(jogador.selectedSlotIndex, undefined);
        jogador.playSound("random.break");
        return;
    }
    dur.damage += pontos;
    inv.setItem(jogador.selectedSlotIndex, item);
}

system.beforeEvents.startup.subscribe(({ itemComponentRegistry }) => {
    itemComponentRegistry.registerCustomComponent("__NS__:habilidade", {
        onUse({ source, itemStack }, { params }) {
            const p = /** @type {{tipo: string, dano: number, fx: string}} */ (params);
            if (!itemStack) return;
            const recarga = itemStack.getComponent("minecraft:cooldown");
            if (recarga && recarga.getCooldownTicksRemaining(source) > 0) return;
            recarga?.startCooldown(source);
            HABILIDADES[p.tipo]?.(source, p);
            source.playSound(p.tipo === "raio" ? "mob.evocation_illager.cast_spell" : "mob.irongolem.throw", { pitch: 1.2 });
            gastar(source, itemStack, 2);
        },
        onHitEntity({ attackingEntity, hitEntity }, { params }) {
            const p = /** @type {{fx: string}} */ (params);
            if (!hitEntity.isValid) return;
            fx(hitEntity.dimension, `${p.fx}_spark`, acima(hitEntity.location, 1));
            fx(hitEntity.dimension, `${p.fx}_streak`, acima(hitEntity.location, 1));
        },
    });
});
