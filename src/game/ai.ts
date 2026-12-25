// AI: zombie perception/pathing/hordes, survivor orders, spawn director.

import type { Engine } from "./engine";
import type { Actor, Zombie } from "./types";
import { ZMAP, DIFFICULTIES, ITEMS, LOOT } from "./data";
import { TILE, MW, los, findPath, bkey } from "./world";
import { clamp, dist, angDiff, rint, mulberry32 } from "./rng";
import { emitNoise, hurtActor, fireGun, meleeSwing, damageBarrier } from "./combat";
import {
  equippedWeapon, countItem, pushItem, pushLog, conditionMult, makeZombie,
} from "./engine";

const ZPOOL = (day: number): string[] => {
  const p = ["shambler", "shambler", "crawler", "shambler"];
  if (day >= 2) p.push("runner", "runner");
  if (day >= 3) p.push("screamer");
  if (day >= 4) p.push("brute");
  if (day >= 5) p.push("breaker", "runner");
  if (day >= 6) p.push("stalker");
  if (day >= 7) p.push("spitter");
  if (day >= 9) p.push("armored");
  return p;
};

export function updateZombies(e: Engine, dt: number) {
  const st = e.state;
  const p = st.player;
  const night = e.isNight;
  const wtype = st.weather.type;
  const fog = wtype === "fog";
  const rain = wtype === "rain" || wtype === "storm";
  const diff = DIFFICULTIES.find((d) => d.id === e.settings.difficulty) || DIFFICULTIES[1];

  for (let i = st.zombies.length - 1; i >= 0; i--) {
    const z = st.zombies[i];
    if (z.dead) { st.zombies.splice(i, 1); continue; }
    const zt = ZMAP[z.type] || ZMAP.shambler;
    const dp = dist(z.x, z.y, p.x, p.y);
    if (dp > 1500) { st.zombies.splice(i, 1); continue; }

    z.attackCd = Math.max(0, z.attackCd - dt);
    z.hitFlash = Math.max(0, z.hitFlash - dt * 4);
    if (z.stagger && z.stagger > 0) z.stagger -= dt;
    const stag = z.stagger && z.stagger > 0 ? 0.12 : 1; // flinched: barely moves, cannot attack
    z.walk += dt * (z.state === "chase" ? 7 : 4);
    z.vx *= 1 - Math.min(1, dt * 6);
    z.vy *= 1 - Math.min(1, dt * 6);
    z.doorT = Math.max(0, z.doorT - dt);

    // ---- pick a target (nearest living actor)
    let tgt: Actor | null = p.dead ? null : p;
    let best = dp;
    if (tgt) {
      for (const s of st.survivors) {
        if (s.dead || s.order === "leave") continue;
        const d = dist(z.x, z.y, s.x, s.y);
        if (d < best && d < 340) { best = d; tgt = s; }
      }
    }

    // ---- vision
    let seen = false;
    if (tgt) {
      const d = dist(z.x, z.y, tgt.x, tgt.y);
      let vis = zt.vision;
      if (night && z.type !== "stalker") vis *= 0.72;
      if (z.type === "stalker") vis *= night ? 1.2 : 0.75;
      if (fog) vis *= 0.62;
      if (rain) vis *= 0.88;
      if (tgt.needs.hygiene < 30) vis *= 1.1;
      if (d < vis && los(e.world, z.x, z.y, tgt.x, tgt.y)) {
        const ang = Math.atan2(tgt.y - z.y, tgt.x - z.x);
        if (d < 95 || Math.abs(angDiff(z.angle, ang)) < 1.2) seen = true;
      }
    }
    if (seen && tgt) {
      if (z.state !== "chase") { emitNoise(e, z.x, z.y, 60, 4, false, null); if (Math.random() < 0.35) e.sfx.play("groan", 0.45); }
      z.state = "chase";
      z.lastSeen = { x: tgt.x, y: tgt.y, t: 0 };
      z.target = { x: tgt.x, y: tgt.y };
      z.pathT = 0;
    }

    // ---- hearing
    if (z.state !== "chase") {
      for (const n of st.noises) {
        const range = zt.hearing * zt.noise * clamp(n.s / 55, 0.12, 1.8) * (rain ? 0.75 : 1);
        if (dist(z.x, z.y, n.x, n.y) < range) {
          z.state = "investigate";
          z.target = { x: n.x + (Math.random() - 0.5) * 30, y: n.y + (Math.random() - 0.5) * 30 };
          z.pathT = 0;
        }
      }
      // hordes drift toward the player's region
      if (z.horde && Math.random() < dt * 0.25) { z.target = { x: p.x, y: p.y }; z.state = "investigate"; }
    }

    // ---- state timers
    if (z.state === "chase" && z.lastSeen) {
      z.lastSeen.t += dt;
      if (!seen && z.lastSeen.t > 7) { z.state = "investigate"; z.target = { x: z.lastSeen.x, y: z.lastSeen.y }; z.pathT = 0; }
    }
    if (z.state === "investigate" && z.target && dist(z.x, z.y, z.target.x, z.target.y) < 26) {
      z.state = "wander";
      z.target = null;
      z.wanderT = 1.5 + Math.random() * 3;
    }
    if ((z.state === "wander" || z.state === "idle") && (!z.target || z.wanderT <= 0)) {
      z.wanderT = 2.5 + Math.random() * 4;
      z.state = "wander";
      if (Math.random() < 0.75)
        z.target = { x: clamp(z.x + (Math.random() - 0.5) * 220, 64, (MW - 2) * TILE), y: clamp(z.y + (Math.random() - 0.5) * 220, 64, (MW - 2) * TILE) };
      else z.target = null;
    }
    z.wanderT -= dt;

    // ---- attack
    if (tgt) {
      const d = dist(z.x, z.y, tgt.x, tgt.y);
      const reach = 24 + zt.size * 6;
      if (z.type === "spitter" && d > 70 && d < 190 && z.attackCd <= 0 && los(e.world, z.x, z.y, tgt.x, tgt.y)) {
        z.attackCd = 3.2;
        hurtActor(e, tgt, zt.dmg * 0.9 * diff.dmg, "veneno", z.x, z.y);
        for (let k = 0; k < 6; k++) {
          const a = Math.atan2(tgt.y - z.y, tgt.x - z.x);
          e.particles.push({ x: z.x, y: z.y, vx: Math.cos(a) * (120 + Math.random() * 80), vy: Math.sin(a) * (120 + Math.random() * 80), life: 0.6, max: 0.6, c: "#9fe07a", s: 3 });
        }
      } else if (d < reach && z.attackCd <= 0 && stag > 0.5) {
        z.attackCd = 1.1;
        z.state = "chase";
        if (Math.random() < 0.5) e.sfx.play("growl", 0.7);
        hurtActor(e, tgt, zt.dmg * diff.dmg, "mordida zombie", z.x, z.y);
        emitNoise(e, z.x, z.y, 120, 16, false);
      }
    }

    // ---- pathing
    z.pathT -= dt;
    const wantMove = z.target && (z.state === "chase" || z.state === "investigate" || z.state === "wander");
    if (wantMove && (!z.path || z.pathT <= 0)) {
      const sx = Math.floor(z.x / TILE), sy = Math.floor(z.y / TILE);
      const tx = Math.floor(z.target!.x / TILE), ty = Math.floor(z.target!.y / TILE);
      z.path = findPath(e.world, sx, sy, tx, ty, z.state === "chase" ? 600 : 340);
      z.pathT = z.state === "chase" ? 0.45 + Math.random() * 0.4 : 1.1 + Math.random() * 0.8;
      if (z.path && z.path.length === 0) z.path = null;
    }

    let mx = 0, my = 0, moving = false;
    if (wantMove) {
      if (z.path && z.path.length) {
        const wp = z.path[0];
        const wx = (wp % MW) * TILE + 16;
        const wy = Math.floor(wp / MW) * TILE + 16;
        if (dist(z.x, z.y, wx, wy) < 9) z.path.shift();
        const a = Math.atan2(wy - z.y, wx - z.x);
        z.angle = a; mx = Math.cos(a); my = Math.sin(a); moving = true;
      } else if (z.target) {
        const a = Math.atan2(z.target.y - z.y, z.target.x - z.x);
        z.angle = a; mx = Math.cos(a); my = Math.sin(a); moving = true;
      }
    }

    // ---- doors / barriers in the way
    if (moving) {
      const fx = z.x + Math.cos(z.angle) * 18;
      const fy = z.y + Math.sin(z.angle) * 18;
      const bx = Math.floor(fx / TILE), by = Math.floor(fy / TILE);
      const b = e.world.barriers.get(bkey(bx, by));
      if (b && ((b.kind === "door" && !b.open) || b.kind === "barricade" || b.kind === "wall" || b.kind === "window")) {
        const brk = zt.breakDoors;
        if (b.kind === "door" && !b.open && brk <= 0) {
          if (z.doorT <= 0) { b.open = true; emitNoise(e, fx, fy, 140, 11, false); z.doorT = 0; }
          moving = false;
        } else if (brk > 0) {
          z.doorT += dt;
          if (z.doorT > 0.7) { damageBarrier(e, bx, by, 9 * brk); z.doorT = 0; }
          moving = false;
        } else moving = false;
      }
    }

    // ---- movement
    const speed = zt.speed * (z.state === "chase" ? 1 : z.state === "investigate" ? 0.78 : 0.42)
      * (night ? 1.1 : 1) * (rain ? 0.94 : 1) * (tgt && tgt.hp < 45 ? 1.15 : 1) * stag;
    let moved = 0;
    if (moving) moved += e.moveActor(z, mx * speed * dt, my * speed * dt, 10);
    moved += e.moveActor(z, z.vx * dt, z.vy * dt, 10);
    if (moving) {
      if (moved < speed * dt * 0.3) {
        z.stuckT += dt;
        if (z.stuckT > 0.7) {
          z.stuckT = 0;
          z.pathT = 0;
          e.moveActor(z, -my * speed * dt * 2.2, mx * speed * dt * 2.2, 10);
          if (z.state === "chase") z.path = findPath(e.world, Math.floor(z.x / TILE), Math.floor(z.y / TILE), Math.floor((z.target?.x ?? z.x) / TILE), Math.floor((z.target?.y ?? z.y) / TILE), 700);
        }
      } else z.stuckT = 0;
    }
  }
}

/* ------------------------------------------------------- SPAWN DIRECTOR */
function spawnOne(e: Engine, night: boolean, ring = 0): boolean {
  const st = e.state;
  const p = st.player;
  const rng = Math.random;
  const ang = rng() * Math.PI * 2;
  const r = 520 + rng() * 320 + ring;
  const x = p.x + Math.cos(ang) * r;
  const y = p.y + Math.sin(ang) * r;
  const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
  if (tx < 2 || ty < 2 || tx >= MW - 2 || ty >= MW - 2) return false;
  const tile = e.world.tiles[ty * MW + tx];
  if (tile === 4 || tile === 6) return false;
  if (e.world.fsolid[ty * MW + tx]) return false;
  if (e.world.trees[ty * MW + tx] && rng() < 0.6) return false;
  const pool = ZPOOL(st.day);
  const type = pool[Math.floor(rng() * pool.length)];
  const z = makeZombie(e, tx * TILE + 16, ty * TILE + 16, type);
  if (night && rng() < 0.25) z.state = "investigate";
  st.zombies.push(z);
  return true;
}

export function spawnDirector(e: Engine, dt: number) {
  const st = e.state;
  const s = st as typeof st & { hordeT?: number };
  st.spawnT -= dt;
  const diff = DIFFICULTIES.find((d) => d.id === e.settings.difficulty) || DIFFICULTIES[1];
  const night = e.isNight;
  const target = Math.floor((46 + st.day * 4.5) * diff.zombie * e.settings.density * (night ? 1.4 : 1));

  if (st.zombies.length < target && st.spawnT <= 0) {
    st.spawnT = night ? 0.3 : 0.55;
    const n = Math.min(3, target - st.zombies.length);
    for (let i = 0; i < n; i++) spawnOne(e, night);
  }

  s.hordeT = (s.hordeT ?? 200) - dt;
  if (s.hordeT <= 0) {
    s.hordeT = 150 + Math.random() * 220;
    if (st.zombies.length < target * 1.5) {
      const n = rint(Math.random, 7, 16 + Math.floor(st.day / 2));
      const horde = "H" + Math.floor(Math.random() * 1e6);
      const ang = Math.random() * Math.PI * 2;
      const r = 640 + Math.random() * 260;
      const cx = st.player.x + Math.cos(ang) * r;
      const cy = st.player.y + Math.sin(ang) * r;
      const pool = ZPOOL(st.day);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, rr = Math.random() * 150;
        const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
        const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
        if (tx < 2 || ty < 2 || tx >= MW - 2 || ty >= MW - 2) continue;
        if (e.world.tiles[ty * MW + tx] === 4 || e.world.tiles[ty * MW + tx] === 6 || e.world.fsolid[ty * MW + tx]) continue;
        const z = makeZombie(e, tx * TILE + 16, ty * TILE + 16, pool[Math.floor(Math.random() * pool.length)], horde);
        z.state = "investigate";
        z.target = { x: st.player.x, y: st.player.y };
        st.zombies.push(z);
      }
      pushLog(st, `Horda em movimento: ${n} contactos a leste/norte.`, "bad");
      if (Math.random() < 0.6) e.toast("O rádio avisa: horda em movimento.", "radio");
    }
  }
}

/* ---------------------------------------------------------- SURVIVORS */
export function updateSurvivors(e: Engine, dt: number) {
  const st = e.state;
  const p = st.player;
  const diff = DIFFICULTIES.find((d) => d.id === e.settings.difficulty) || DIFFICULTIES[1];

  for (let i = st.survivors.length - 1; i >= 0; i--) {
    const s = st.survivors[i];
    if (s.dead) {
      s.walk += dt;
      if (dist(s.x, s.y, p.x, p.y) > 1400) st.survivors.splice(i, 1);
      continue;
    }
    s.attackCd = Math.max(0, s.attackCd - dt);
    s.swing = Math.max(0, s.swing - dt);
    s.hitFlash = Math.max(0, s.hitFlash - dt * 4);
    s.stamina = clamp(s.stamina + dt * 6, 0, 100);
    s.vx = 0;

    // needs
    s.needs.food = clamp(s.needs.food - 0.03 * dt * 0.6 * e.settings.timeSpeed, 0, 100);
    s.needs.water = clamp(s.needs.water - 0.04 * dt * 0.6 * e.settings.timeSpeed, 0, 100);
    s.needs.sleep = clamp(s.needs.sleep + 0.03 * dt * 0.6 * e.settings.timeSpeed, 0, 100);
    if (s.needs.food <= 0) s.hp -= 0.4 * dt * diff.needs;
    if (s.bleed > 0) { s.hp -= s.bleed * 0.3 * dt; s.bleed = clamp(s.bleed - 0.3 * dt, 0, 100); }
    if (s.hp < s.maxHp && s.needs.food > 40) s.hp = clamp(s.hp + 0.25 * dt, 0, s.maxHp);
    if (s.hp <= 0) { s.dead = true; pushLog(st, `${s.name} não resistiu.`, "bad"); continue; }

    // fear / morale influence
    const fearT = dist(s.x, s.y, p.x, p.y) < 400 ? 60 : 20;
    s.mind.fear += clamp(fearT - s.mind.fear, -3 * dt, 3 * dt);
    if (s.hp < 40) s.mind.fear = clamp(s.mind.fear + 4 * dt, 0, 100);

    // ---- combat
    const danger = nearestZombieDist(e, s.x, s.y, 320);
    const avoid = s.order === "avoid" || (s.mind.fear > 85 && s.hp < 55);
    if (danger && !avoid && s.order !== "leave") {
      const z = danger;
      const d = dist(z.x, z.y, s.x, s.y);
      s.aim = Math.atan2(z.y - s.y, z.x - s.x);
      const w = equippedWeapon(s);
      const wspec = w ? ITEMS[w.id]?.weapon : undefined;
      if (w && wspec?.kind === "gun" && d < 360 && s.attackCd <= 0) {
        if ((w.mag || 0) > 0) fireGun(e, s, w);
        else {
          const ammoId = wspec.ammo || "";
          const have = countItem(s, ammoId);
          if (have > 0 && (wspec.mag || 0) > 0) {
            const take = Math.min(have, wspec.mag || 0);
            removeAmmo(s, ammoId, take);
            w.mag = take;
          } else s.attackCd = 0.6;
        }
      } else if (w && wspec?.kind === "melee" && d < wspec.range + 14 && s.attackCd <= 0) {
        meleeSwing(e, s, wspec, w);
      } else if (!w && d < 32 && s.attackCd <= 0) {
        meleeSwing(e, s, FIST, null);
      }
    }

    // ---- orders / movement
    let tx: number | null = null, ty: number | null = null;
    const pd = dist(s.x, s.y, p.x, p.y);
    if (s.order === "follow" || s.order === "medic") {
      if (pd > 74) { tx = p.x - Math.cos(p.angle) * 40; ty = p.y - Math.sin(p.angle) * 40; }
      if (s.order === "medic" && p.hp < p.maxHp * 0.7 && (countItem(s, "bandage") > 0 || countItem(s, "gauze") > 0)) {
        const med = s.inventory.find((it) => it.id === "bandage" || it.id === "gauze");
        if (med && pd < 60 && s.attackCd <= 0) {
          p.hp = clamp(p.hp + 18, 0, p.maxHp);
          p.bleed = clamp(p.bleed - 60, 0, 100);
          med.qty--;
          if (med.qty <= 0) s.inventory.splice(s.inventory.indexOf(med), 1);
          s.attackCd = 6;
          e.toast(`${s.name} tratou-te.`, "good");
        }
      }
    } else if (s.order === "scavenge") {
      const spot = findLootSpot(e, s);
      if (spot) { tx = spot.x; ty = spot.y; if (dist(s.x, s.y, spot.x, spot.y) < 46) lootHere(e, s, spot); }
      else if (pd > 140) { tx = p.x; ty = p.y; }
    } else if (s.order === "guard" || s.order === "stay") {
      if (pd > 520 && s.order === "stay") { tx = s.x; ty = s.y; }
    } else if (s.order === "avoid") {
      const z = nearestZombieDist(e, s.x, s.y, 260);
      if (z) { tx = s.x + (s.x - z.x); ty = s.y + (s.y - z.y); }
    } else if (s.order === "leave") {
      tx = s.x + (s.x - p.x); ty = s.y + (s.y - p.y);
      if (pd > 760) { st.survivors.splice(i, 1); pushLog(st, `${s.name} desapareceu na estrada.`, "info"); continue; }
    }

    // flee if very scared
    if (avoid && danger) { tx = s.x + (s.x - danger.x) * 1.5; ty = s.y + (s.y - danger.y) * 1.5; }

    if (tx !== null && ty !== null) {
      const d = dist(s.x, s.y, tx, ty);
      if (d > 26) {
        s.pathT -= dt;
        if (!s.path || s.pathT <= 0) {
          s.path = findPath(e.world, Math.floor(s.x / TILE), Math.floor(s.y / TILE), Math.floor(tx / TILE), Math.floor(ty / TILE), 420);
          s.pathT = 0.7 + Math.random() * 0.5;
          if (s.path && s.path.length === 0) s.path = null;
        }
        let mx = 0, my = 0;
        if (s.path && s.path.length) {
          const wp = s.path[0];
          const wx = (wp % MW) * TILE + 16, wy = Math.floor(wp / MW) * TILE + 16;
          if (dist(s.x, s.y, wx, wy) < 9) s.path.shift();
          const a = Math.atan2(wy - s.y, wx - s.x);
          mx = Math.cos(a); my = Math.sin(a);
          s.angle = a;
        } else {
          const a = Math.atan2(ty - s.y, tx - s.x);
          mx = Math.cos(a); my = Math.sin(a);
          s.angle = a;
        }
        const spd = 92 * (1 + s.stats.spd * 0.01) * conditionMult(s) * (avoid ? 1.35 : 1);
        const moved = e.moveActor(s, mx * spd * dt, my * spd * dt, 11);
        s.vx = moved / Math.max(dt, 0.001);
        s.walk += moved * 0.05;
        if (moved < spd * dt * 0.3) { s.stuckT += dt; if (s.stuckT > 0.8) { s.stuckT = 0; s.pathT = 0; } }
        else s.stuckT = 0;
      } else s.path = null;
    }
  }
}

const FIST = { kind: "melee" as const, damage: 7, range: 30, cd: 0.5, stamina: 4, noise: 6, knock: 60, reload: 0, spread: 0 };

function removeAmmo(s: Actor, id: string, n: number) {
  if (!id) return;
  for (let i = s.inventory.length - 1; i >= 0 && n > 0; i--) {
    if (s.inventory[i].id !== id) continue;
    const take = Math.min(n, s.inventory[i].qty);
    s.inventory[i].qty -= take;
    n -= take;
    if (s.inventory[i].qty <= 0) s.inventory.splice(i, 1);
  }
}

function nearestZombieDist(e: Engine, x: number, y: number, max: number) {
  let best: Zombie | null = null, bd = max;
  for (const z of e.state.zombies) {
    if (z.dead) continue;
    const d = dist(z.x, z.y, x, y);
    if (d < bd) { bd = d; best = z; }
  }
  return best;
}

const lootCache = new Map<string, { x: number; y: number; key: string }>();

function findLootSpot(e: Engine, s: Actor) {
  const st = e.state;
  const p = st.player;
  const key = Math.floor(s.x / 400) + ":" + Math.floor(s.y / 400);
  let spot = lootCache.get(key);
  if (spot && st.looted[spot.key]) spot = undefined;
  if (!spot) {
    let found: { x: number; y: number; key: string } | null = null;
    for (const b of e.world.buildings) {
      if (Math.abs((b.x + b.w / 2) * TILE - p.x) > 1400) continue;
      for (const f of b.furniture) {
        if (!f.container) continue;
        if (st.looted[f.id]) continue;
        found = { x: (f.x + f.w / 2) * TILE, y: (f.y + f.h / 2) * TILE, key: f.id };
        break;
      }
      if (found) break;
    }
    if (found) { lootCache.set(key, found); spot = found; }
  }
  return spot;
}

function lootHere(e: Engine, s: Actor, spot: { x: number; y: number; key: string }) {
  const st = e.state;
  if (st.looted[spot.key]) return;
  const rng = mulberry32(hashStrLocal(spot.key) ^ st.seed);
  const table = LOOT[spot.key.split(":")[0].length % 2 === 0 ? "shelf" : "crate"];
  const n = 1 + Math.floor(rng() * 2);
  for (let i = 0; i < n; i++) {
    const ent = table[Math.floor(rng() * table.length)];
    if (ent && rng() < ent.p * 1.4) pushItem(s, ent.id, rint(rng, ent.qty[0], ent.qty[1]));
  }
  st.looted[spot.key] = true;
  lootCache.delete(Math.floor(s.x / 400) + ":" + Math.floor(s.y / 400));
}

function hashStrLocal(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

