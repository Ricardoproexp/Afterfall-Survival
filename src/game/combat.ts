// Combat: melee arcs, hitscan gunfire, damage, injuries, noise and feedback.
// Everything that hurts someone or makes a sound lives here.

import type { Engine } from "./engine";
import type { Actor, WeaponSpec, Zombie } from "./types";
import { ITEMS, ZMAP, TMAP } from "./data";
import { TILE, MW, blocked, bkey } from "./world";
import { clamp, dist, angDiff } from "./rng";
import { grantSkill, grantXp, pushLog, hasTrait } from "./engine";
import type { SfxKind } from "./audio";

export const ORDER_LABEL: Record<string, string> = {
  follow: "Seguir-me", stay: "Ficar aqui", guard: "Defender posição",
  scavenge: "Procurar recursos", avoid: "Evitar combate", build: "Construir",
  medic: "Ajudar feridos", leave: "Abandonar grupo",
};

export function emitNoise(e: Engine, x: number, y: number, radius: number, strength: number, announce: boolean, sound?: SfxKind | null) {
  const st = e.state;
  if (!st) return;
  st.noises.push({ x, y, r: radius, s: strength, t: 0 });
  if (st.noises.length > 26) st.noises.shift();
  st.noiseLevel = Math.max(st.noiseLevel, strength);
  if (announce && strength > 60) st.noiseLevel = Math.max(st.noiseLevel, strength);
  // audio cue for loud events (distance is ignored: cues are for the player)
  if (sound === null) return; // explicitly silent (footsteps)
  const kind: SfxKind | undefined = sound
    ?? (strength >= 70 ? "shot" : strength >= 40 ? "window" : strength >= 26 ? "build" : strength >= 19 ? "door" : undefined);
  if (kind) e.sfx.play(kind, Math.max(0.4, Math.min(1, strength / 90)));
}

export function part(e: Engine, x: number, y: number, vx: number, vy: number, life: number, c: string, s: number) {
  e.particles.push({ x, y, vx, vy, life, max: life, c, s });
}

export function floater(e: Engine, x: number, y: number, text: string, c: string) {
  e.floaters.push({ x, y, text, t: 0, c });
}

export function bloodBurst(e: Engine, x: number, y: number, n: number, dir: number) {
  if (n >= 5) {
    for (let k = 0; k < (n >= 12 ? 2 : 1); k++) e.decals.push({ x: x + (Math.random() - 0.5) * 14, y: y + (Math.random() - 0.5) * 14, v: (Math.random() * 3) | 0, a: Math.random() * 6.28, s: 0.35 + Math.random() * 0.5 });
    if (e.decals.length > 160) e.decals.splice(0, e.decals.length - 160);
  }
  for (let i = 0; i < n; i++) {
    const a = dir + (Math.random() - 0.5) * 2.4;
    const sp = 30 + Math.random() * 150;
    part(e, x, y, Math.cos(a) * sp, Math.sin(a) * sp, 0.4 + Math.random() * 0.7, Math.random() < 0.3 ? "#7d2a1d" : "#a83b2a", 2 + Math.random() * 3);
  }
}

/* --------------------------------------------------------------- BARRIERS */
export function damageBarrier(e: Engine, tx: number, ty: number, dmg: number): boolean {
  const b = e.world.barriers.get(bkey(tx, ty));
  if (!b) return false;
  b.hp -= dmg;
  for (let i = 0; i < 3; i++) part(e, tx * TILE + 16, ty * TILE + 16, (Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60, 0.5, "#a8823f", 2);
  if (b.hp <= 0) {
    e.world.barriers.delete(bkey(tx, ty));
    if (b.kind === "window" || b.kind === "door") e.world.tiles[ty * MW + tx] = 3; // floor
    if (b.kind === "wall") e.world.tiles[ty * MW + tx] = 3;
    emitNoise(e, tx * TILE + 16, ty * TILE + 16, 380, 55, true, b.kind === "window" ? "window" : "break");
    return true;
  }
  emitNoise(e, tx * TILE + 16, ty * TILE + 16, 180, 26, false);
  return false;
}

/* ------------------------------------------------------------------ MELEE */
export function meleeSwing(e: Engine, a: Actor, spec: WeaponSpec, item: { id: string; dur?: number } | null) {
  const st = e.state;
  const cost = Math.max(2, spec.stamina * (1 - a.stats.str * 0.004));
  a.stamina = clamp(a.stamina - cost, 0, 100);
  a.attackCd = spec.cd * (1 - clamp(a.stats.agi, 0, 100) * 0.002);
  a.swing = 0.24;
  emitNoise(e, a.x, a.y, spec.noise * 5 + 30, spec.noise, false, null);
  e.sfx.play("swing", 0.55);

  const traitMelee = a.traits.reduce((s, t) => s + (TMAP[t]?.mods?.melee || 0), 0);
  const mult = (1 + a.stats.str * 0.011) * (1 + (a.skills.melee || 0) * 0.006) * (1 + traitMelee);
  const range = spec.range + 8;
  let hits = 0;
  for (const z of st.zombies) {
    if (z.dead || hits >= 2) continue;
    const d = dist(z.x, z.y, a.x, a.y);
    if (d > range + ZMAP[z.type].size * 6) continue;
    const ang = Math.atan2(z.y - a.y, z.x - a.x);
    if (Math.abs(angDiff(a.aim, ang)) > 0.95) continue;
    const dmg = spec.damage * mult * (0.85 + Math.random() * 0.3);
    damageZombie(e, z, dmg, spec.knock, a.isPlayer ? "player" : "npc", a.x, a.y);
    hits++;
    if (a.isPlayer) {
      grantSkill(a, "melee", 1.4);
      floater(e, z.x, z.y - 14, String(Math.round(dmg)), "#e8a33d");
    }
  }
  // hit structures / windows in front
  if (hits === 0) {
    const tx = Math.floor((a.x + Math.cos(a.aim) * (range - 6)) / TILE);
    const ty = Math.floor((a.y + Math.sin(a.aim) * (range - 6)) / TILE);
    if (e.world.barriers.has(bkey(tx, ty))) damageBarrier(e, tx, ty, spec.damage * mult);
  }
  // durability
  if (item && spec.dur) {
    item.dur = (item.dur ?? spec.dur) - 1;
    if (item.dur <= 0 && a.isPlayer) {
      e.toast(`${ITEMS[item.id]?.name || "Arma"} partiu-se.`, "bad");
      const i = a.inventory.findIndex((x) => x.id === item.id);
      if (i >= 0) a.inventory.splice(i, 1);
      a.gear = a.gear.filter((g) => g !== "eq:" + item.id);
    }
  }
  if (hits > 0) e.sfx.play("hit", Math.min(0.9, 0.5 + spec.damage / 60));
  if (a.isPlayer && hits > 0) e.screenShake = Math.min(7, 3 + spec.damage * 0.08);
}

/* ------------------------------------------------------------------ GUNS */
export function fireGun(e: Engine, a: Actor, item: { id: string; uid: string; mag?: number } | null) {
  if (!item) return;
  const spec = ITEMS[item.id]?.weapon;
  if (!spec || spec.kind !== "gun" || !spec.ammo) return;
  const mag = item.mag ?? 0;
  if (mag <= 0) {
    emitNoise(e, a.x, a.y, 70, 7, false);
    a.attackCd = 0.35;
    if (a.isPlayer) e.reload();
    return;
  }
  item.mag = mag - 1;
  a.attackCd = spec.cd;
  a.swing = 0.1;

  const acc = clamp(a.stats.acc + (a.skills.gun || 0) * 0.35, 0, 100);
  const moving = Math.abs(a.vx) + Math.abs(a.vy) > 6 || a.stamina < 25;
  const spread = spec.spread * (1 - acc * 0.0042) * (moving ? 1.7 : 1) * (a.stats.con < 25 ? 1.2 : 1);
  const pellets = spec.pellets || 1;
  const dir = a.aim;
  for (let i = 0; i < pellets; i++) traceShot(e, a, dir + (Math.random() - 0.5) * spread * 2, spec);

  // feedback
  const mx = a.x + Math.cos(dir) * 16, my = a.y + Math.sin(dir) * 16;
  for (let i = 0; i < 5; i++) part(e, mx, my, Math.cos(dir) * (80 + Math.random() * 220), Math.sin(dir) * (80 + Math.random() * 220), 0.12, "#ffd98a", 2 + Math.random() * 2);
  e.state.flash = Math.max(e.state.flash, clamp(spec.noise / 100, 0.3, 1));
  e.screenShake = Math.min(12, e.screenShake + spec.noise * 0.06);
  const heavy = (spec.pellets || 0) > 1 || spec.damage >= 60;
  emitNoise(e, a.x, a.y, spec.noise * 9 + 120, spec.noise, true, heavy ? "shot_heavy" : "shot");
  if (a.isPlayer) {
    e.state.stats.shots++;
    grantSkill(a, "gun", 1.1);
    a.mind.stress = clamp(a.mind.stress + spec.noise * 0.03, 0, 100);
  }
}

function traceShot(e: Engine, a: Actor, ang: number, spec: WeaponSpec) {
  const st = e.state;
  const sx = a.x + Math.cos(ang) * 14;
  const sy = a.y + Math.sin(ang) * 14;
  const step = 6;
  const maxD = spec.range;
  const falloffStart = maxD * 0.65;
  let x = sx, y = sy;
  for (let d = 0; d < maxD; d += step) {
    x = sx + Math.cos(ang) * d;
    y = sy + Math.sin(ang) * d;
    const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    if (blocked(e.world, tx, ty)) {
      if (e.world.barriers.has(bkey(tx, ty))) damageBarrier(e, tx, ty, spec.damage * 0.8);
      for (let i = 0; i < 4; i++) part(e, x, y, (Math.random() - 0.5) * 120, (Math.random() - 0.5) * 120, 0.3, "#e8d9a0", 2);
      part(e, x, y, 0, 0, 0.35, "#f5e6b8", 3);
      return;
    }
    for (const z of st.zombies) {
      if (z.dead) continue;
      const r = 11 * ZMAP[z.type].size;
      if ((z.x - x) ** 2 + (z.y - y) ** 2 > r * r) continue;
      const falloff = d > falloffStart ? clamp(1 - (d - falloffStart) / (maxD - falloffStart) * 0.6, 0.4, 1) : 1;
      const dmg = spec.damage * falloff * (0.85 + Math.random() * 0.3);
      damageZombie(e, z, dmg, spec.knock * 0.4, a.isPlayer ? "player" : "npc", x - Math.cos(ang) * 20, y - Math.sin(ang) * 20);
      bloodBurst(e, z.x, z.y, 6, ang);
      if (a.isPlayer) floater(e, z.x, z.y - 14, String(Math.round(dmg)), "#e8a33d");
      part(e, x, y, 0, 0, 0.2, "#f5e6b8", 3);
      return;
    }
    if (d > 40 && (d | 0) % 42 < step) part(e, x, y, 0, 0, 0.08, "#ffe9b0", 1.5);
  }
}

/* ------------------------------------------------------- DAMAGE / INJURY */
export function damageZombie(e: Engine, z: Zombie, dmg: number, knock: number, src: string, sx?: number, sy?: number) {
  if (z.dead) return;
  const zt = ZMAP[z.type];
  if (src === "player") e.hitMark = 0.5;
  z.hp -= dmg;
  z.hitFlash = 0.16;
  if (z.hp > 0) z.stagger = Math.max(z.stagger || 0, 0.26); // flinch so hits read clearly
  if (sx !== undefined && sy !== undefined && knock) {
    const a = Math.atan2(z.y - sy, z.x - sx);
    z.vx += Math.cos(a) * knock;
    z.vy += Math.sin(a) * knock;
  }
  if (z.state === "wander" || z.state === "idle") {
    z.state = "chase";
    z.lastSeen = sx !== undefined && sy !== undefined ? { x: sx, y: sy, t: 0 } : null;
  }
  if (z.hp <= 0) {
    z.dead = true;
    e.hitstop = Math.max(e.hitstop, 0.085);
    if (src === "player") { e.killMark = 0.9; e.sfx.play("kill", 0.9); }
    e.corpses.push({ x: z.x, y: z.y, angle: z.angle, kind: "zombie", cloth: zt.cloth, skin: zt.skin });
    if (e.corpses.length > 90) e.corpses.splice(0, e.corpses.length - 90);
    bloodBurst(e, z.x, z.y, 14, Math.random() * 6.28);
    const p = e.state.player;
    if (src === "player") {
      e.state.stats.kills++;
      grantXp(p, zt.xp);
      grantSkill(p, "melee", 0.6);
      p.mind.stress = clamp(p.mind.stress + (hasTrait(p, "agressivo") ? -2 : 1.5), 0, 100);
      if (e.state.stats.kills % 10 === 0) pushLog(e.state, `${e.state.stats.kills} abates registados.`, "info");
      const q = e.state.quests.find((qq) => qq.kind === "clear" && !qq.done);
      if (q) { q.progress++; if (q.progress >= (q.target || 1)) completeQuest(e, q); }
    }
    // nearby zombies notice
    for (const o of e.state.zombies) {
      if (o.dead || o === z) continue;
      if (dist(o.x, o.y, z.x, z.y) < 220) { o.state = "chase"; o.lastSeen = { x: z.x, y: z.y, t: 0 }; }
    }
  }
}

export function hurtActor(e: Engine, a: Actor, dmg: number, src: string, sx?: number, sy?: number) {
  if (a.dead) return;
  let d = dmg;
  const has = (id: string) => a.inventory.some((i) => i.id === id);
  if (has("vest")) d *= 0.68;
  if (has("helmet") && Math.random() < 0.3) d *= 0.8;
  d *= 1 - clamp(a.stats.con, 0, 100) * 0.0015;
  a.hp -= d;
  a.pain = clamp(a.pain + d * 0.7, 0, 100);
  a.hitFlash = 0.2;
  bloodBurst(e, a.x, a.y, Math.min(10, 2 + d * 0.2), sx !== undefined ? Math.atan2(a.y - sy!, a.x - sx!) : Math.random() * 6.28);

  if (a.isPlayer) {
    if ((a.inv || 0) > 0) return; // i-frames: only one hit lands per window
    a.inv = 0.75;
    const st = e.state;
    st.hurtFlash = 1;
    e.hitstop = Math.max(e.hitstop, 0.06);
    e.screenShake = Math.min(14, 5 + d * 0.3);
    a.mind.fear = clamp(a.mind.fear + d * 0.35, 0, 100);
    a.mind.stress = clamp(a.mind.stress + d * 0.25, 0, 100);
  }

  // injuries
  const bite = src.includes("bite") || src.includes("mord");
  if (bite) {
    const resist = 0.35 + a.stats.med * 0.004;
    if (Math.random() < resist) { a.injuries.push("scratch"); a.bleed = clamp(a.bleed + 8, 0, 100); }
    else { a.injuries.push("infection"); a.infection = clamp(a.infection + 35 + Math.random() * 30, 0, 100); a.bleed = clamp(a.bleed + 25, 0, 100); if (a.isPlayer) e.toast("Foste mordido. Infecção a crescer.", "bad"); }
  } else if (d > 26 && Math.random() < 0.22) {
    if (!a.injuries.includes("fracture")) a.injuries.push("fracture");
    if (a.isPlayer) e.toast("Fratura.", "bad");
  } else if (Math.random() < 0.3) {
    a.bleed = clamp(a.bleed + d * 0.5, 0, 100);
    if (!a.injuries.includes("bleed")) a.injuries.push("bleed");
  }
  a.injuries = Array.from(new Set(a.injuries));

  if (a.hp <= 0) {
    a.hp = 0;
    a.dead = true;
    if (!a.isPlayer) {
      e.corpses.push({ x: a.x, y: a.y, angle: a.angle, kind: "human", cloth: a.color, skin: a.skin });
      if (e.corpses.length > 90) e.corpses.splice(0, e.corpses.length - 90);
    }
    if (a.isPlayer) e.killPlayer(src);
    else {
      pushLog(e.state, `${a.name} morreu em combate.`, "bad");
      e.state.player.mind.morale = clamp(e.state.player.mind.morale - 16, 0, 100);
      e.state.player.mind.stress = clamp(e.state.player.mind.stress + 14, 0, 100);
      e.toast(`${a.name} caiu.`, "bad");
      const q = e.state.quests.find((qq) => qq.kind === "rescue" && !qq.done);
      if (q) q.progress = Math.max(0, q.progress - 1);
    }
  }
}

export function completeQuest(e: Engine, q: { done: boolean; reward: { xp: number; items?: [string, number][]; morale?: number } }) {
  q.done = true;
  const p = e.state.player;
  grantXp(p, q.reward.xp);
  if (q.reward.items) for (const [id, n] of q.reward.items) {
    const i = p.inventory.find((x) => x.id === id);
    if (i) i.qty += n;
    else p.inventory.push({ uid: id + "_r" + Math.floor(Math.random() * 1e6), id, qty: n });
  }
  if (q.reward.morale) p.mind.morale = clamp(p.mind.morale + q.reward.morale, 0, 100);
  e.toast("Objetivo concluído.", "good");
  pushLog(e.state, "Objetivo concluído. Recompensa recebida.", "good");
  e.onUi();
}
