// Renderer. All art is 64 px/tile (drawn at TILE=32 world units × zoom, so the
// default zoom lands 1:1 on texels). Terrain → barriers → props → actors (y-sorted)
// → particles → lighting → weather → screen FX.
import type { Engine } from "./engine";
import { equippedWeapon } from "./engine";
import { TILE, MW, bkey, T } from "./world";
import type { Building, Actor } from "./types";
import { ITEMS, ZMAP } from "./data";
import { clamp, hash2 } from "./rng";
import {
  terrainTex, floorTexture, wallCapTex, wallFaceTex, wallShadowTex, bloodTex, doorTex, windowTex, barricadeTex,
  type FloorStyle, type WallStyle,
} from "./art/tiles";
import { roofTexture, ROOF_STYLE, streetTexture, streetKindFor, floorWear } from "./art/roofs";
import { getHouseSprite, preloadHouses } from "./art/houses";
import { treeTex, furnitureTex, shadowTex } from "./art/props";
import { humanTex, zombieTex, zombieSprite, type Dir, type PersonOpts } from "./art/people";
import { itemIcon, heldTex } from "./art/items";
import { vehicleTex } from "./art/vehicles";

const WALL_STYLE: Record<string, WallStyle> = {
  house: "brick", apartment: "brick", cabin: "wood", barn: "wood", shop: "plaster", supermarket: "plaster",
  pharmacy: "plaster", hospital: "plaster", restaurant: "plaster", office: "concrete", bank: "stone", church: "stone",
  police: "concrete", fire: "brick", school: "brick", university: "brick", factory: "concrete", warehouse: "concrete",
  gas: "plaster", garage: "concrete", military: "concrete", shelter: "concrete", camp: "wood", radio: "concrete",
};

const ROLE_FLOOR: Record<string, FloorStyle> = {
  kitchen: "lino", bath: "lino", freezer: "clinic", ward: "clinic", theatre: "clinic", pharmacy: "clinic", clinic: "clinic", lab: "clinic",
  shopfloor: "tile", hall: "tile", reception: "tile", class: "tile", lecture: "tile", library: "wood", dining: "tile", cells: "concrete", locker: "tile",
  floor: "concrete", bay: "concrete", store: "concrete", backroom: "concrete", loft: "wood", garage: "concrete", armory: "concrete", barracks: "concrete",
  dorm: "tile", vault: "concrete", open: "carpet", office: "carpet", meeting: "carpet", command: "carpet", control: "concrete", nave: "carpet", sacristy: "wood",
};

function floorStyle(b: Building, tx: number, ty: number, carpetTile: boolean): FloorStyle {
  const room = b.rooms.find((r) => tx >= r.x && tx < r.x + r.w && ty >= r.y && ty < r.y + r.h);
  const role = room?.role || "living";
  if (carpetTile && b.type !== "hospital") return "carpet";
  return ROLE_FLOOR[role] || "wood";
}

const dirOf = (a: number): Dir => {
  const c = Math.cos(a), s = Math.sin(a);
  if (Math.abs(c) > Math.abs(s)) return c < 0 ? 2 : 3;
  return s < 0 ? 1 : 0;
};

function heldId(a: Actor): string | null {
  const w = equippedWeapon(a);
  return w ? w.id : null;
}

function optsOf(a: Actor, armed: boolean): PersonOpts {
  const has = (id: string) => a.inventory.some((i) => i.id === id);
  const l = a.look;
  return {
    skin: a.skin, hair: a.hair, shirt: a.color, style: l?.style, beard: l?.beard, female: l?.female,
    hat: has("cap") ? "Boné" : l?.hat, glasses: !!l?.glasses || has("goggles"),
    backpack: has("backpack") || has("packbig"), vest: has("vest"), helmet: has("helmet"), coat: has("coat"), armed,
  };
}

let Q = 0.5; // sub-pixel snap in world units
const snap = (v: number) => Math.round(v / Q) * Q;

/** Per-actor sprite table: dir×frame canvases, invalidated by a look signature. */
const spriteCache = new WeakMap<Actor, { sig: number; m: Map<number, HTMLCanvasElement> }>();
function hashLook(o: PersonOpts): number {
  let h = 2166136261;
  const add = (s: string | undefined | boolean) => {
    const str = String(s);
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    h = Math.imul(h, 31);
  };
  add(o.skin); add(o.hair); add(o.shirt); add(o.pants); add(o.style); add(o.beard);
  add(o.female); add(o.hat); add(o.glasses); add(o.backpack); add(o.vest);
  add(o.helmet); add(o.coat); add(o.armed);
  return h >>> 0;
}
function spriteFor(a: Actor, armed: boolean, dir: Dir, frame: number): HTMLCanvasElement {
  const o = optsOf(a, armed);
  const sig = hashLook(o);
  let entry = spriteCache.get(a);
  if (!entry || entry.sig !== sig) { entry = { sig, m: new Map() }; spriteCache.set(a, entry); }
  const k = (dir & 3) * 4 + (frame & 3);
  let cv = entry.m.get(k);
  if (!cv) { cv = humanTex(o, dir, frame); entry.m.set(k, cv); }
  return cv;
}

const drawList: { y: number; f: () => void }[] = [];
const rainPts = new Float32Array(640 * 4);
for (let i = 0; i < 640; i++) {
  rainPts[i * 4] = Math.random();
  rainPts[i * 4 + 1] = Math.random();
  rainPts[i * 4 + 2] = 0.6 + Math.random() * 0.8;
  rainPts[i * 4 + 3] = Math.random();
}

export function render(e: Engine) {
  const cv = e.canvas;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cw = cv.clientWidth || window.innerWidth;
  const ch = cv.clientHeight || window.innerHeight;
  if (cv.width !== Math.floor(cw * dpr) || cv.height !== Math.floor(ch * dpr)) e.resize();
  const ctx = e.ctx;
  const W = cw, H = ch;
  const z = e.zoom || 2;
  const st = e.state;
  const world = e.world;
  const time = performance.now() / 1000;
  const texel = (z * dpr) / 2;
  const smooth = Math.abs(texel - Math.round(texel)) > 0.05;
  Q = 1 / (z * dpr);
  const over = smooth ? 0.3 : 0;

  ctx.save();
  ctx.imageSmoothingEnabled = smooth;
  if (smooth) ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#0b0e14";
  ctx.fillRect(0, 0, W, H);

  const sh = e.screenShake;
  const ox = sh > 0.2 ? (Math.random() - 0.5) * sh : 0;
  const oy = sh > 0.2 ? (Math.random() - 0.5) * sh : 0;
  const camX = Math.round(e.cam.x * z * dpr) / (z * dpr);
  const camY = Math.round(e.cam.y * z * dpr) / (z * dpr);
  ctx.translate(Math.round(W / 2 + ox - camX * z), Math.round(H / 2 + oy - camY * z));
  ctx.scale(z, z);

  const halfW = W / 2 / z + 40, halfH = H / 2 / z + 56;
  const x0 = Math.max(0, Math.floor((camX - halfW) / TILE)), x1 = Math.min(MW - 1, Math.ceil((camX + halfW) / TILE));
  const y0 = Math.max(0, Math.floor((camY - halfH) / TILE)), y1 = Math.min(MW - 1, Math.ceil((camY + halfH) / TILE));
  const inView = (x: number, y: number, m = 40) => x > camX - halfW - m && x < camX + halfW + m && y > camY - halfH - m && y < camY + halfH + m;

  drawList.length = 0;
  const p = st.player;

  /* ------------------------------ terrain ------------------------------ */
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = y * MW + x;
      const t = world.tiles[i];
      const px = x * TILE, py = y * TILE;
      const v = (hash2(x, y, 5) * 4) | 0;
      if (t === T.WALL) {
        const wallBi = world.bAt[i];
        if (wallBi >= 0 && wallBi !== st.playerBuilding) continue; // exterior building: drawn as a block later
        drawWall(ctx, e, x, y, i, px, py); continue;
      }
      // Skip floor/carpet of buildings the player is NOT inside
      if ((t === T.FLOOR || t === T.CARPET) && world.bAt[i] >= 0 && world.bAt[i] !== st.playerBuilding) continue;
      let tex: HTMLCanvasElement;
      if (t === T.FLOOR || t === T.CARPET) {
        const bi = world.bAt[i];
        tex = bi >= 0 ? floorTexture(floorStyle(world.buildings[bi], x, y, t === T.CARPET), v) : floorTexture("concrete", v);
      } else tex = terrainTex(t, v, time);
      ctx.drawImage(tex, px - over, py - over, TILE + over * 2, TILE + over * 2);

      const d = world.decor[i];
      if (d & 64) { ctx.fillStyle = "rgba(214,184,74,.82)"; ctx.fillRect(px + 30.2, py, 1.8, TILE); }
      if (d & 128) { ctx.fillStyle = "rgba(214,184,74,.82)"; ctx.fillRect(px, py, 1.8, TILE); }
      if (d & 1) { ctx.fillStyle = "rgba(214,184,74,.82)"; ctx.fillRect(px, py + 30.2, TILE, 1.8); }
      if (d & 2) { ctx.fillStyle = "rgba(214,184,74,.82)"; ctx.fillRect(px, py, TILE, 1.8); }
      if (t === T.TARMAC && (d & 32)) { ctx.fillStyle = "rgba(226,224,210,.62)"; ctx.fillRect(px + 1, py + 3, 2, 26); }

      // street furniture & wear: manholes, drains, potholes, patches, litter, weeds
      if ((t === T.ROAD || t === T.TARMAC || t === T.SIDE || t === T.GRAVEL || t === T.RUBBLE || t === T.GRASS) && world.bAt[i] < 0) {
        const wet = (st.weather.type === "rain" || st.weather.type === "storm") && (t === T.ROAD || t === T.TARMAC);
        const kind = streetKindFor(t, x, y, world.seed, wet);
        if (kind) ctx.drawImage(streetTexture(kind, (Math.floor(time * 2.5) + x + y) % 3), px, py, TILE, TILE);
      }
      // interior wear: dust, spills, debris
      if (t === T.FLOOR || t === T.CARPET) {
        const fw = floorWear(v);
        if (fw) ctx.drawImage(fw, px, py, TILE, TILE);
      }
      if (t === T.SIDE) { // curb toward the road
        const R = (nx: number, ny: number) => world.tiles[ny * MW + nx] === T.ROAD;
        ctx.fillStyle = "rgba(0,0,0,.28)";
        if (x > 0 && R(x - 1, y)) { ctx.fillRect(px, py, 2.5, TILE); ctx.fillStyle = "rgba(255,255,255,.18)"; ctx.fillRect(px + 2.5, py, 1, TILE); ctx.fillStyle = "rgba(0,0,0,.28)"; }
        if (x < MW - 1 && R(x + 1, y)) { ctx.fillRect(px + TILE - 2.5, py, 2.5, TILE); ctx.fillStyle = "rgba(255,255,255,.18)"; ctx.fillRect(px + TILE - 3.5, py, 1, TILE); ctx.fillStyle = "rgba(0,0,0,.28)"; }
        if (y > 0 && R(x, y - 1)) { ctx.fillRect(px, py, TILE, 2.5); ctx.fillStyle = "rgba(255,255,255,.18)"; ctx.fillRect(px, py + 2.5, TILE, 1); ctx.fillStyle = "rgba(0,0,0,.28)"; }
        if (y < MW - 1 && R(x, y + 1)) { ctx.fillRect(px, py + TILE - 2.5, TILE, 2.5); ctx.fillStyle = "rgba(255,255,255,.18)"; ctx.fillRect(px, py + TILE - 3.5, TILE, 1); }
      }
      if (t === T.WATER) { // shore foam
        const nW = (nx: number, ny: number) => world.tiles[ny * MW + nx] !== T.WATER;
        ctx.fillStyle = "rgba(220,240,245,.22)";
        if (x > 0 && nW(x - 1, y)) ctx.fillRect(px, py, 2, TILE);
        if (x < MW - 1 && nW(x + 1, y)) ctx.fillRect(px + TILE - 2, py, 2, TILE);
        if (y > 0 && nW(x, y - 1)) ctx.fillRect(px, py, TILE, 2);
        if (y < MW - 1 && nW(x, y + 1)) ctx.fillRect(px, py + TILE - 2, TILE, 2);
      }
      // contact shadow cast by a wall face on the floor beneath it
      if (y > 0 && world.tiles[i - MW] === T.WALL) ctx.drawImage(wallShadowTex(), 0, 0, 64, 20, px, py, TILE, 10);
      if (x > 0 && world.tiles[i - 1] === T.WALL && (t === T.FLOOR || t === T.CARPET)) { ctx.fillStyle = "rgba(0,0,0,.16)"; ctx.fillRect(px, py, 4, TILE); }

      if (world.trees[i]) {
        const hv = hash2(x, y, 9);
        const forest = t === T.FOREST;
        const kind = forest ? (hv < 0.4 ? 0 : hv < 0.75 ? 1 : hv < 0.9 ? 2 : 3) : (hv < 0.6 ? 0 : hv < 0.9 ? 2 : hv < 0.95 ? 1 : 3);
        const cvar = (hash2(x, y, 13) * 4) | 0;
        const baseX = px + 16, baseY = py + 24;
        drawList.push({
          y: baseY,
          f: () => {
            ctx.globalAlpha = 0.34;
            ctx.drawImage(shadowTex(), baseX - 17, baseY - 7, 34, 15);
            ctx.globalAlpha = 1;
            const behind = baseY > p.y && Math.abs(baseX - p.x) < 24 && baseY - p.y < 44;
            if (behind) ctx.globalAlpha = 0.5;
            ctx.drawImage(treeTex(kind, cvar), baseX - 16, baseY - 34, 32, 40);
            ctx.globalAlpha = 1;
          },
        });
      }
    }
  }

  /* ------------------------------ barriers ------------------------------ */
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const b = world.barriers.get(bkey(x, y));
      if (!b) continue;
      // Skip barriers inside buildings the player is NOT in
      const barBi = world.bAt[y * MW + x];
      if (barBi >= 0 && barBi !== st.playerBuilding) continue;
      const px = x * TILE, py = y * TILE;
      if (b.kind === "door") ctx.drawImage(doorTex(b.horiz, b.open, b.hp < b.maxHp * 0.55), px, py, TILE, TILE);
      else if (b.kind === "window") {
        const onFace = y + 1 < MW && world.tiles[(y + 1) * MW + x] !== T.WALL;
        ctx.drawImage(windowTex(b.hp < b.maxHp, onFace), px, py, TILE, TILE);
      } else ctx.drawImage(barricadeTex(b.kind === "wall" ? "wall" : "barricade", b.hp < b.maxHp * 0.5), px, py, TILE, TILE);
    }
  }

  /* ------------------------------ furniture ------------------------------ */
  for (let bIdx = 0; bIdx < world.buildings.length; bIdx++) {
    const b = world.buildings[bIdx];
    if ((b.x + b.w) * TILE < camX - halfW || b.x * TILE > camX + halfW || (b.y + b.h) * TILE < camY - halfH || b.y * TILE > camY + halfH) continue;
    if (bIdx !== st.playerBuilding) continue; // only draw furniture for the building the player is inside
    for (const f of b.furniture) {
      const px = f.x * TILE, py = f.y * TILE;
      ctx.globalAlpha = 0.32;
      ctx.drawImage(shadowTex(), px + (f.w * TILE) / 2 - 17, py + f.h * TILE - 13, 34, 14);
      ctx.globalAlpha = 1;
      ctx.drawImage(furnitureTex(f.kind, f.w, f.h, (f.x * 3 + f.y * 5) & 3), px, py, f.w * TILE, f.h * TILE);
      if (f.container && !st.looted[f.id]) {
        const a = 0.55 + 0.45 * Math.sin(time * 4 + f.x * 1.7 + f.y);
        const gx = px + f.w * TILE - 7, gy = py + 5;
        ctx.fillStyle = `rgba(255,214,110,${a})`;
        ctx.fillRect(gx, gy - 2, 1.4, 6); ctx.fillRect(gx - 2, gy, 5.4, 1.4); ctx.fillRect(gx - 0.6, gy - 0.6, 2.6, 2.6);
      }
    }
  }

  /* ------------------------------ player-built structures ------------------------------ */
  for (const bt of st.built) {
    const px = bt.x * TILE, py = bt.y * TILE;
    if (!inView(px, py)) continue;
    if (bt.kind === "campfire") drawCampfire(ctx, px + 16, py + 20, time);
    else if (bt.kind === "box") ctx.drawImage(furnitureTex("crate", 1, 1, 1), px, py, TILE, TILE);
    else if (bt.kind === "bed") ctx.drawImage(furnitureTex("bed", 2, 1, 2), px, py, TILE * 2, TILE);
    else if (bt.kind === "generator") ctx.drawImage(furnitureTex("machine", 1, 1, 0), px, py, TILE, TILE);
    else if (bt.kind === "garden") ctx.drawImage(terrainTex(8, bt.x + bt.y), px, py, TILE, TILE);
    else if (bt.kind === "collector") { ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.fillRect(px + 6, py + 24, 22, 4); ctx.fillStyle = "#2e6a8a"; ctx.fillRect(px + 8, py + 8, 16, 18); ctx.fillStyle = "#4a9ac8"; ctx.fillRect(px + 8, py + 8, 16, 3); ctx.fillStyle = "#1a3f56"; ctx.fillRect(px + 8, py + 24, 16, 2); ctx.fillStyle = "#b8c4cc"; ctx.fillRect(px + 6, py + 5, 20, 4); }
    else if (bt.kind === "light") { ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.fillRect(px + 12, py + 26, 10, 3); ctx.fillStyle = "#4a4d51"; ctx.fillRect(px + 15, py + 8, 3, 20); ctx.fillStyle = "#f6e890"; ctx.fillRect(px + 11, py + 4, 11, 5); ctx.fillStyle = "#fff8d0"; ctx.fillRect(px + 13, py + 5, 7, 2); }
    else if (bt.kind === "trap") { ctx.drawImage(itemIcon("spike_trap"), px + 2, py + 2, 28, 28); }
  }

  /* ------------------------------ exterior buildings (player is outside) ---- */
  // Draw in y-order so nearer buildings overlap farther ones
  const extBuildings: { y: number; idx: number }[] = [];
  for (let bIdx = 0; bIdx < world.buildings.length; bIdx++) {
    if (bIdx === st.playerBuilding) continue;
    const b = world.buildings[bIdx];
    const bx = b.x * TILE, by = b.y * TILE, bw = b.w * TILE, bh = b.h * TILE;
    if (bx + bw < camX - halfW - 20 || bx > camX + halfW + 20 || by + bh < camY - halfH - 60 || by > camY + halfH + 60) continue;
    extBuildings.push({ y: by + bh, idx: bIdx });
  }
  extBuildings.sort((a, b) => a.y - b.y);
  for (const eb of extBuildings) {
    drawBuildingExterior(ctx, e, world.buildings[eb.idx], eb.idx, camX, camY, halfW, halfH, time);
  }

  /* ----- interior darkness: only when player is on a floor tile inside a building ---- */
  const pTile = world.tiles[Math.floor(st.player.y / TILE) * MW + Math.floor(st.player.x / TILE)];
  if (st.playerBuilding >= 0 && (pTile === T.FLOOR || pTile === T.CARPET)) {
    const ib = world.buildings[st.playerBuilding];
    const ibx = ib.x * TILE, iby = ib.y * TILE, ibw = ib.w * TILE, ibh = ib.h * TILE;
    // 1-tile inset so the wall tiles themselves stay visible
    const inset = TILE;
    ctx.save();
    ctx.beginPath();
    ctx.rect(camX - halfW - 150, camY - halfH - 150, (halfW + 150) * 2, (halfH + 150) * 2);
    ctx.rect(ibx + inset, iby + inset, ibw - inset * 2, ibh - inset * 2);
    ctx.clip("evenodd");
    ctx.fillStyle = "rgba(6,8,12,.72)";
    ctx.fillRect(camX - halfW - 150, camY - halfH - 150, (halfW + 150) * 2, (halfH + 150) * 2);
    ctx.restore();
  }

  /* ------------------------------ decals + corpses ------------------------------ */
  for (const d of e.decals) {
    if (!inView(d.x, d.y)) continue;
    ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.a); ctx.globalAlpha = 0.85;
    const s = 32 * d.s; ctx.drawImage(bloodTex(d.v), -s / 2, -s / 2, s, s); ctx.restore();
  }
  for (const c of e.corpses) {
    if (!inView(c.x, c.y)) continue;
    ctx.save(); ctx.translate(snap(c.x), snap(c.y));
    ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(0, 3, 13, 5, 0, 0, 6.28); ctx.fill();
    const d: Dir = Math.cos(c.angle) < 0 ? 2 : 3;
    const spec = c.kind === "zombie" ? { id: "shambler", skin: c.skin, cloth: c.cloth, eye: "#8a8a70" } : null;
    ctx.rotate(Math.PI / 2 * (Math.cos(c.angle) < 0 ? 1 : -1));
    ctx.globalAlpha = 0.9;
    ctx.drawImage(spec ? zombieTex(spec, d, 0) : humanTex({ skin: c.skin, hair: "#2c2620", shirt: c.cloth }, d, 0), -16, -22, 32, 32);
    ctx.restore();
  }

  /* ------------------------------ ground items ------------------------------ */
  for (const g of st.ground) {
    if (!inView(g.x, g.y)) continue;
    const def = ITEMS[g.id];
    const bob = Math.sin(time * 3 + g.x) * 1.2;
    ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(g.x, g.y + 5, 7, 2.6, 0, 0, 6.28); ctx.fill();
    ctx.fillStyle = `rgba(255,214,110,${0.14 + 0.08 * Math.sin(time * 4)})`; ctx.beginPath(); ctx.arc(g.x, g.y, 11, 0, 6.28); ctx.fill();
    ctx.drawImage(itemIcon(g.id, def?.cat), snap(g.x - 9), snap(g.y - 14 + bob), 18, 18);
  }

  /* ------------------------------ vehicles ------------------------------ */
  for (const v of st.vehicles) {
    if (!inView(v.x, v.y, 80)) continue;
    drawList.push({
      y: v.y - 2,
      f: () => {
        const tex = vehicleTex(v.kind, v.body);
        const w = tex.width / 2, h = tex.height / 2;
        ctx.save(); ctx.translate(snap(v.x), snap(v.y)); ctx.rotate(v.angle);
        ctx.fillStyle = "rgba(0,0,0,.32)"; ctx.beginPath(); ctx.ellipse(1.5, 3, w * 0.46, h * 0.38, 0, 0, 6.28); ctx.fill();
        ctx.drawImage(tex, -w / 2, -h / 2, w, h);
        if (v.honk > 0) { ctx.strokeStyle = `rgba(255,230,150,${v.honk})`; ctx.lineWidth = 1.2; for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.arc(w * 0.3, 0, 10 + k * 8 + (0.6 - v.honk) * 30, -0.7, 0.7); ctx.stroke(); } }
        ctx.restore();
      },
    });
  }

  /* ------------------------------ actors ------------------------------ */
  for (const z2 of st.zombies) {
    if (z2.dead || !inView(z2.x, z2.y)) continue;
    // Hide zombies that are inside a building the player is NOT in
    const zbi = world.bAt[Math.floor(z2.y / TILE) * MW + Math.floor(z2.x / TILE)];
    if (zbi >= 0 && zbi !== st.playerBuilding) continue;
    drawList.push({ y: z2.y, f: () => drawZombie(ctx, z2) });
  }
  for (const s of st.survivors) {
    if (s.dead || !inView(s.x, s.y)) continue;
    const sbi = world.bAt[Math.floor(s.y / TILE) * MW + Math.floor(s.x / TILE)];
    if (sbi >= 0 && sbi !== st.playerBuilding) continue;
    drawList.push({ y: s.y, f: () => drawPerson(ctx, s, false, time) });
  }
  if (!p.dead && !st.driving) drawList.push({ y: p.y, f: () => drawPerson(ctx, p, true, time) });

  drawList.sort((a, b) => a.y - b.y);
  for (const d of drawList) d.f();

  /* ------------------------------ noise rings (what the dead hear) ------------------------------ */
  for (const n of st.noises) {
    if (n.s < 35 || n.t > 1.3) continue;
    const a = (1 - n.t / 1.3) * 0.28;
    ctx.strokeStyle = `rgba(232,163,61,${a})`; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(n.x, n.y, Math.min(n.r, 20 + n.t * 190), 0, 6.28); ctx.stroke();
  }

  /* ------------------------------ particles ------------------------------ */
  for (const pt of e.particles) {
    ctx.globalAlpha = clamp(pt.life / pt.max, 0, 1);
    ctx.fillStyle = pt.c;
    ctx.fillRect(Math.round(pt.x * 2) / 2 - pt.s / 2, Math.round(pt.y * 2) / 2 - pt.s / 2, pt.s, pt.s);
  }
  ctx.globalAlpha = 1;

  // build ghost
  if (st.buildMode) {
    const m = e.isTouch ? { x: e.mouse.sx, y: e.mouse.sy } : { x: e.mouse.sx, y: e.mouse.sy };
    const wp = e.screenToWorld(m.x, m.y);
    const tx = Math.floor(wp.x / TILE), ty = Math.floor(wp.y / TILE);
    const near = Math.hypot(tx * TILE + 16 - p.x, ty * TILE + 16 - p.y) <= 5 * TILE;
    const ok = near && !e.circleSolid(tx * TILE + 16, ty * TILE + 16, 8) && !world.barriers.has(bkey(tx, ty));
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = ok ? "rgba(232,163,61,.35)" : "rgba(168,59,42,.45)";
    ctx.fillRect(tx * TILE, ty * TILE, TILE, TILE);
    ctx.strokeStyle = ok ? "#e8a33d" : "#a83b2a"; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]);
    ctx.strokeRect(tx * TILE + 1, ty * TILE + 1, TILE - 2, TILE - 2);
    ctx.setLineDash([]);
    ctx.strokeStyle = "rgba(232,163,61,.25)"; ctx.beginPath(); ctx.arc(p.x, p.y, 5 * TILE, 0, 6.28); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  if (e.isTouch && (e.hitMark > 0 || e.killMark > 0)) {
    const cx = W / 2 + (p.x - camX) * z, cy = H / 2 + (p.y - camY) * z + Math.sin(p.aim) * 90 * z;
    const s = 7 + (1 - Math.min(1, Math.max(e.hitMark, e.killMark))) * 7;
    ctx.strokeStyle = e.killMark > 0 ? "#a83b2a" : "#f4f0e4";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.moveTo(cx + dx * s, cy + dy * s); ctx.lineTo(cx + dx * (s + 6), cy + dy * (s + 6)); }
    ctx.stroke();
  }

  // touch aim line
  if (e.isTouch && e.touch.aiming) {
    ctx.strokeStyle = "rgba(255,236,170,.55)"; ctx.lineWidth = 1.2; ctx.setLineDash([3, 4]);
    ctx.beginPath(); ctx.moveTo(p.x, p.y - 6); ctx.lineTo(p.x + Math.cos(p.aim) * 150, p.y - 6 + Math.sin(p.aim) * 150); ctx.stroke(); ctx.setLineDash([]);
  }

  ctx.restore();

  /* ------------------------------ lighting & weather ------------------------------ */
  ctx.imageSmoothingEnabled = true;
  drawLighting(e, ctx, W, H, z, camX, camY);
  drawWeather(e, ctx, W, H, time);

  // floaters
  ctx.font = '600 14px "IBM Plex Mono", monospace';
  ctx.textAlign = "center";
  for (const f of e.floaters) {
    const sx = W / 2 + (f.x - camX) * z, sy = H / 2 + (f.y - camY) * z;
    ctx.globalAlpha = clamp(1 - f.t / 1.15, 0, 1);
    ctx.fillStyle = "rgba(0,0,0,.75)"; ctx.fillText(f.text, sx + 1, sy + 1);
    ctx.fillStyle = f.c; ctx.fillText(f.text, sx, sy);
  }
  ctx.globalAlpha = 1; ctx.textAlign = "left";

  // vignette
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.38, W / 2, H / 2, Math.max(W, H) * 0.78);
  vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(6,8,12,.5)");
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);

  // active objective: on-screen diamond, or an edge chevron with distance
  const obj = st.quests.find((q) => !q.done && q.x !== undefined);
  if (obj && obj.x !== undefined) {
    const qx = obj.x ?? p.x, qy = obj.y ?? p.y;
    const ox = W / 2 + (qx - camX) * z, oy = H / 2 + (qy - camY) * z;
    const inside = ox > 46 && ox < W - 46 && oy > 60 && oy < H - 46;
    const ang = Math.atan2(oy - H / 2, ox - W / 2);
    const rr = Math.min(W, H) * 0.4;
    const ax = inside ? ox : W / 2 + Math.cos(ang) * rr;
    const ay = inside ? oy : H / 2 + Math.sin(ang) * rr;
    ctx.save();
    ctx.translate(ax, ay);
    if (!inside) ctx.rotate(ang);
    ctx.strokeStyle = inside ? "rgba(232,163,61,.95)" : "rgba(232,163,61,.85)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (inside) { ctx.moveTo(0, -9); ctx.lineTo(9, 0); ctx.lineTo(0, 9); ctx.lineTo(-9, 0); ctx.closePath(); }
    else { ctx.moveTo(-9, -7); ctx.lineTo(1, 0); ctx.lineTo(-9, 7); ctx.moveTo(3, -7); ctx.lineTo(12, 0); ctx.lineTo(3, 7); }
    ctx.stroke();
    ctx.restore();
    const d = Math.round(Math.hypot(qx - p.x, qy - p.y) / 32);
    ctx.font = '600 11px "IBM Plex Mono", monospace';
    ctx.textAlign = "center";
    const label = `${d} m`;
    const ly = ay + (inside ? -17 : 23);
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = "rgba(11,14,20,.85)";
    ctx.fillRect(ax - tw / 2 - 5, ly - 9, tw + 10, 13);
    ctx.fillStyle = "#e8a33d";
    ctx.fillText(label, ax, ly);
    ctx.textAlign = "left";
  }

  // desktop crosshair
  if (!e.isTouch && !st.buildMode) {
    const mx = e.mouse.sx, my = e.mouse.sy;
    ctx.strokeStyle = "rgba(0,0,0,.55)"; ctx.lineWidth = 3;
    const cross = () => { ctx.beginPath(); ctx.moveTo(mx - 10, my); ctx.lineTo(mx - 4, my); ctx.moveTo(mx + 4, my); ctx.lineTo(mx + 10, my); ctx.moveTo(mx, my - 10); ctx.lineTo(mx, my - 4); ctx.moveTo(mx, my + 4); ctx.lineTo(mx, my + 10); ctx.stroke(); };
    cross(); ctx.strokeStyle = "rgba(240,232,214,.95)"; ctx.lineWidth = 1.5; cross();
    ctx.fillStyle = "#e8a33d"; ctx.fillRect(mx - 1, my - 1, 2, 2);
    const hm = e.hitMark, km = e.killMark;
    if (hm > 0 || km > 0) {
      const s = 5 + (1 - Math.min(1, Math.max(hm, km))) * 7;
      ctx.strokeStyle = km > 0 ? "#a83b2a" : "#f4f0e4";
      ctx.lineWidth = km > 0 ? 2.6 : 2;
      ctx.beginPath();
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        ctx.moveTo(mx + dx * s, my + dy * s);
        ctx.lineTo(mx + dx * (s + 6), my + dy * (s + 6));
      }
      ctx.stroke();
    }
    if (p.reloadT > 0) { ctx.strokeStyle = "#e8a33d"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(mx, my, 15, -1.57, -1.57 + 6.28 * (1 - p.reloadT / Math.max(0.1, reloadTime(p)))); ctx.stroke(); }
  }

  if (st.hurtFlash > 0) { ctx.fillStyle = `rgba(168,59,42,${st.hurtFlash * 0.34})`; ctx.fillRect(0, 0, W, H); }
  if (p.hp < p.maxHp * 0.3) { const a = 0.25 + Math.sin(time * 3.4) * 0.08; ctx.strokeStyle = `rgba(168,59,42,${a})`; ctx.lineWidth = 8; ctx.strokeRect(4, 4, W - 8, H - 8); }
  if (st.sleepT > 0) {
    ctx.fillStyle = "rgba(11,14,20,.78)"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#e7e0d1"; ctx.font = '400 14px "IBM Plex Mono", monospace'; ctx.textAlign = "center"; ctx.fillText("a dormir…", W / 2, H / 2); ctx.textAlign = "left";
  }
  if (st.ended) { ctx.fillStyle = "rgba(11,14,20,.82)"; ctx.fillRect(0, 0, W, H); }
}

function reloadTime(p: Actor): number {
  const w = equippedWeapon(p);
  return w ? ITEMS[w.id]?.weapon?.reload || 2 : 2;
}

/* -------------------------------------------------------- building exterior */
/** Draw an entire building as a solid block when the player is NOT inside it.
 *  Inspired by classic top-down survival pixel art: tall pitched roof in 3/4
 *  perspective, colored facade with windows/door/porch, chimney, bushes. */

interface HousePal { roof: string; roofD: string; wall: string; wallD: string; trim: string; door: string; accent: string }

const HOUSE_PALS: HousePal[] = [
  { roof: "#3a3e48", roofD: "#2a2e36", wall: "#6888c0", wallD: "#4a6a9a", trim: "#d8dce4", door: "#4a3220", accent: "#4870a0" },
  { roof: "#b86030", roofD: "#8a4420", wall: "#d8d0be", wallD: "#b8b09a", trim: "#9a9488", door: "#5a3a22", accent: "#c8a07a" },
  { roof: "#2a5a4a", roofD: "#1a3a32", wall: "#5a9a7a", wallD: "#3a7a5a", trim: "#d8e0d8", door: "#3a2a1a", accent: "#4a8a6a" },
  { roof: "#5a3a3a", roofD: "#3a2222", wall: "#c85a4a", wallD: "#a84438", trim: "#e8e0d8", door: "#3a2218", accent: "#b84a3a" },
  { roof: "#3a3844", roofD: "#282630", wall: "#a8a098", wallD: "#8a8278", trim: "#d8d4cc", door: "#4a3826", accent: "#908880" },
  { roof: "#5a4a6a", roofD: "#3a2a4a", wall: "#9a80b0", wallD: "#7a60a0", trim: "#d0cce0", door: "#3a2a40", accent: "#8868a0" },
  { roof: "#8a5030", roofD: "#6a3820", wall: "#d8c8a0", wallD: "#c0b088", trim: "#a89880", door: "#5a4028", accent: "#c8a868" },
  { roof: "#3a4450", roofD: "#2a3240", wall: "#80b8c8", wallD: "#60a0b0", trim: "#d8e0e8", door: "#3a3028", accent: "#68a0b8" },
  { roof: "#2a5a4a", roofD: "#1a3a32", wall: "#70a888", wallD: "#508868", trim: "#d8e0d8", door: "#3a2a1a", accent: "#5a9878" },
  { roof: "#3a3844", roofD: "#282630", wall: "#c0a87a", wallD: "#a89060", trim: "#e8e0d0", door: "#5a4028", accent: "#b89860" },
  { roof: "#3a4450", roofD: "#282e38", wall: "#d0ccc0", wallD: "#b0a898", trim: "#8a8478", door: "#4a3826", accent: "#c0b8a8" },
  { roof: "#3a4048", roofD: "#282c34", wall: "#d8d0be", wallD: "#c0b8a0", trim: "#8a8678", door: "#5a4028", accent: "#c8c0a8" },
];

function palFor(b: Building): HousePal {
  const h = ((b.x * 73856093) ^ (b.y * 19349663)) >>> 0;
  return HOUSE_PALS[h % HOUSE_PALS.length];
}

function drawBuildingExterior(
  ctx: CanvasRenderingContext2D, _e: Engine, b: Building, _bi: number,
  camX: number, _camY: number, halfW: number, _halfH: number, _time: number,
) {
  const T2 = TILE;
  const bx = b.x * T2, by = b.y * T2, bw = b.w * T2, bh = b.h * T2;
  void 0; // pal removed

  // ── Use the pre-rendered house sprite ──
  const bHash = ((b.x * 73856093) ^ (b.y * 19349663)) >>> 0;
  const isHouse = b.type === "house" || b.type === "apartment" || b.type === "cabin";

  if (isHouse) {
    const sprite = getHouseSprite(bHash);
    if (!sprite) return; // not loaded yet — will appear next frame
    // Scale sprite to fill the building width, maintaining aspect ratio.
    // Bottom of sprite = south wall of building footprint.
    const drawW = bw;
    const drawH = Math.round(sprite.naturalHeight * (bw / sprite.naturalWidth));
    const drawX = bx;
    const drawY = by + bh - drawH; // extends upward above footprint (roof)
    // Ground shadow
    const shg = ctx.createLinearGradient(0, by + bh, 0, by + bh + 18);
    shg.addColorStop(0, "rgba(0,0,0,.48)"); shg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = shg;
    ctx.fillRect(drawX - 10, by + bh, drawW + 20, 18);
    // Draw the actual house image asset
    ctx.drawImage(sprite, drawX, drawY, drawW, drawH);
    return;
  }

  // ── Non-house buildings: use the procedural facade ──
  const faceH = Math.round(Math.max(28, Math.min(52, b.h * 4.5)));
  const roofH = Math.round(Math.max(20, Math.min(42, b.h * 3.5)));
  const fy = by + bh;
  const roofTop = by - roofH;
  const wallStyle: WallStyle = WALL_STYLE[b.type] || "concrete";
  const roofStyle = ROOF_STYLE[b.type] || "flat";
  const rv = ((b.x * 7 + b.y * 13) & 3);
  const cap = roofTexture(roofStyle, rv);
  const faceTex = wallFaceTex(wallStyle);

  // Roof
  for (let tx = b.x; tx < b.x + b.w; tx++) {
    const px = tx * T2, py = by;
    if (px + T2 < camX - halfW || px > camX + halfW) continue;
    ctx.drawImage(cap, 0, 0, 64, 64, px, py, T2, T2);
  }
  ctx.fillStyle = "rgba(0,0,0,.55)"; ctx.fillRect(bx, by + bh - 2.5, bw, 2.5);
  ctx.fillStyle = "rgba(255,255,255,.28)"; ctx.fillRect(bx, by, bw, 1.8);

  // Facade
  const pal2: Record<string, string> = {
    shop:"#c8402e", supermarket:"#2e6a8a", pharmacy:"#2ea86a", hospital:"#c8c8c0",
    restaurant:"#c87a2e", office:"#5a6a7a", bank:"#6a5a4a", church:"#9a8a6a",
    police:"#2a4a6a", fire:"#c8402e", school:"#d8a030", factory:"#6a7078",
    warehouse:"#7a6a4a", gas:"#c84a3a", military:"#4a5a3a",
  };
  const trimColor = pal2[b.type] || "#6a5a4a";

  for (let tx = b.x; tx < b.x + b.w; tx++) {
    const px = tx * T2;
    if (px + T2 < camX - halfW || px > camX + halfW) continue;
    ctx.drawImage(faceTex, 0, 0, 64, 24, px, fy, T2, faceH);
  }
  ctx.fillStyle = trimColor; ctx.fillRect(bx, fy - 1, bw, 3);
  ctx.fillStyle = "rgba(255,255,255,.25)"; ctx.fillRect(bx, fy - 1, bw, 1);
  ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fillRect(bx, fy + 2, bw, 1);

  // Windows
  const winCount = Math.max(2, Math.floor(bw / 38));
  const winW = Math.min(14, Math.round((bw - 20) / (winCount * 1.5)));
  const winH = Math.min(14, Math.round(faceH * 0.4));
  const winY = fy + 8 + Math.round(faceH * 0.15);
  const winSpacing = (bw - winCount * winW) / (winCount + 1);
  for (let i = 0; i < winCount; i++) {
    const wx = bx + winSpacing + i * (winW + winSpacing);
    ctx.fillStyle = "#d8dce0"; ctx.fillRect(wx - 1.5, winY - 1.5, winW + 3, winH + 3);
    const gg = ctx.createLinearGradient(wx, winY, wx, winY + winH);
    gg.addColorStop(0, "rgba(50,80,100,.85)"); gg.addColorStop(1, "rgba(18,35,50,.95)");
    ctx.fillStyle = gg; ctx.fillRect(wx, winY, winW, winH);
    ctx.fillStyle = "rgba(160,200,220,.35)"; ctx.fillRect(wx + 1, winY + 1, winW * 0.35, winH * 0.6);
  }

  // Door
  const doorW = Math.min(14, Math.round(bw * 0.07) + 6);
  const doorH = Math.min(20, faceH - 10);
  const doorX = bx + Math.floor(bw / 2) - doorW / 2;
  const doorY = fy + faceH - doorH - 2;
  ctx.fillStyle = "#4a3620"; ctx.fillRect(doorX, doorY, doorW, doorH);
  ctx.fillStyle = "rgba(255,255,255,.12)"; ctx.fillRect(doorX, doorY, doorW, 1.5);

  // Ground shadow
  const shH = Math.min(12, faceH * 0.4);
  const sh = ctx.createLinearGradient(0, fy + faceH, 0, fy + faceH + shH);
  sh.addColorStop(0, "rgba(0,0,0,.35)"); sh.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = sh; ctx.fillRect(bx - 4, fy + faceH, bw + 8, shH);

  if (b.poi) {
    ctx.font = '600 7.5px "Barlow Condensed", sans-serif';
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(0,0,0,.75)";
    ctx.fillText(b.name.toUpperCase(), bx + bw / 2 + 0.5, roofTop + roofH * 0.5 + 1);
    ctx.fillStyle = "#f0ece0";
    ctx.fillText(b.name.toUpperCase(), bx + bw / 2, roofTop + roofH * 0.5);
    ctx.textAlign = "left";
  }
}

/* ------------------------------------------------------------------ walls */
function drawWall(ctx: CanvasRenderingContext2D, e: Engine, x: number, y: number, i: number, px: number, py: number) {
  const world = e.world;
  const bi = world.bAt[i];
  const style: WallStyle = bi >= 0 ? WALL_STYLE[world.buildings[bi].type] || "concrete" : "concrete";
  const roofStyle = bi >= 0 ? ROOF_STYLE[world.buildings[bi].type] || "flat" : "flat";
  const rv = ((x * 7 + y * 13) & 3);
  const southWall = y + 1 < MW && world.tiles[i + MW] === T.WALL;
  const cap = roofTexture(roofStyle, rv);
  const isWall = (nx: number, ny: number) => nx >= 0 && ny >= 0 && nx < MW && ny < MW && world.tiles[ny * MW + nx] === T.WALL;
  if (southWall) {
    ctx.drawImage(cap, 0, 0, 64, 64, px, py, TILE, TILE);
    // parapet / gutter on the exposed edges of a roof block
    if (!isWall(x, y - 1)) { ctx.fillStyle = "rgba(255,255,255,.3)"; ctx.fillRect(px, py, TILE, 1.6); ctx.fillStyle = "rgba(0,0,0,.4)"; ctx.fillRect(px, py + 1.6, TILE, 1.6); }
    if (!isWall(x - 1, y)) { ctx.fillStyle = "rgba(255,255,255,.18)"; ctx.fillRect(px, py, 1.6, TILE); }
    if (!isWall(x + 1, y)) { ctx.fillStyle = "rgba(0,0,0,.4)"; ctx.fillRect(px + TILE - 1.6, py, 1.6, TILE); }
    ctx.fillStyle = "rgba(0,0,0,.5)"; ctx.fillRect(px, py + TILE - 2, TILE, 2);
  } else {
    ctx.drawImage(cap, 0, 0, 64, 40, px, py, TILE, 20);
    ctx.drawImage(wallFaceTex(style), 0, 0, 64, 24, px, py + 20, TILE, 12);
    if (!isWall(x, y - 1)) { ctx.fillStyle = "rgba(255,255,255,.34)"; ctx.fillRect(px, py, TILE, 1.6); }
    if (!isWall(x - 1, y)) { ctx.fillStyle = "rgba(255,255,255,.16)"; ctx.fillRect(px, py, 1.4, 20); }
    if (!isWall(x + 1, y)) { ctx.fillStyle = "rgba(0,0,0,.42)"; ctx.fillRect(px + TILE - 1.6, py, 1.6, 20); }
  }
  const isW = (nx: number, ny: number) => nx >= 0 && ny >= 0 && nx < MW && ny < MW && world.tiles[ny * MW + nx] === T.WALL;
  if (!isW(x, y - 1)) { ctx.fillStyle = "rgba(255,255,255,.26)"; ctx.fillRect(px, py, TILE, 1.2); }
  if (!isW(x - 1, y)) { ctx.fillStyle = "rgba(255,255,255,.14)"; ctx.fillRect(px, py, 1.2, southWall ? TILE : 20); ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.fillRect(px + 1.2, py, 1, southWall ? TILE : 20); }
  if (!isW(x + 1, y)) { ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fillRect(px + TILE - 1.6, py, 1.6, southWall ? TILE : 20); }
}

function drawCampfire(ctx: CanvasRenderingContext2D, x: number, y: number, t: number) {
  ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.beginPath(); ctx.ellipse(x, y + 4, 12, 5, 0, 0, 6.28); ctx.fill();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28; ctx.fillStyle = i % 2 ? "#6a6760" : "#8a867c"; ctx.beginPath(); ctx.arc(x + Math.cos(a) * 11, y + 1 + Math.sin(a) * 5, 2.6, 0, 6.28); ctx.fill(); }
  ctx.fillStyle = "#4a3220"; ctx.save(); ctx.translate(x, y); ctx.rotate(0.5); ctx.fillRect(-9, -1.5, 18, 3.5); ctx.rotate(-1.0); ctx.fillRect(-9, -1.5, 18, 3.5); ctx.restore();
  const f = Math.sin(t * 13) * 1.5, f2 = Math.sin(t * 9 + 1) * 1.2;
  ctx.fillStyle = "#d8531f"; ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.quadraticCurveTo(x - 4 + f2, y - 12, x + f, y - 17 + f2); ctx.quadraticCurveTo(x + 5, y - 9, x + 6, y); ctx.fill();
  ctx.fillStyle = "#f6a024"; ctx.beginPath(); ctx.moveTo(x - 3.5, y); ctx.quadraticCurveTo(x - 2 + f, y - 8, x + f2, y - 12); ctx.quadraticCurveTo(x + 3, y - 6, x + 3.5, y); ctx.fill();
  ctx.fillStyle = "#ffe27a"; ctx.beginPath(); ctx.moveTo(x - 1.8, y); ctx.quadraticCurveTo(x + f * 0.4, y - 5, x, y - 7); ctx.quadraticCurveTo(x + 2, y - 3, x + 1.8, y); ctx.fill();
}

/* ------------------------------------------------------------------ people */
function drawPerson(ctx: CanvasRenderingContext2D, a: Actor, isPlayer: boolean, time: number) {
  const x = snap(a.x), y = snap(a.y);
  const wid = heldId(a);
  const armed = !!wid && wid !== "fist";
  const moving = Math.hypot(a.vx, a.vy) > 10;
  const dir = dirOf(armed ? a.aim : a.angle);
  const frame = moving ? Math.floor(a.walk * 1.25) & 3 : 0;
  const tex = spriteFor(a, armed, dir, frame);
  const idle = moving ? 0 : Math.sin(time * 2 + a.x) * 0.25;

  ctx.fillStyle = "rgba(0,0,0,.34)"; ctx.beginPath(); ctx.ellipse(x, y + 9, 9, 3.6, 0, 0, 6.28); ctx.fill();
  if (isPlayer) { ctx.strokeStyle = "rgba(232,163,61,.85)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y + 9, 11.5, 4.8, 0, 0, 6.28); ctx.stroke(); }

  const behind = armed && Math.sin(a.aim) < -0.55;
  const weapon = () => { if (armed) drawHeld(ctx, a, wid!, x, y + idle); };
  if (behind) weapon();
  ctx.drawImage(tex, x - 16, y - 20 + idle, 32, 32);
  if (a.hitFlash > 0) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = clamp(a.hitFlash * 3, 0, 0.9); ctx.drawImage(tex, x - 16, y - 20 + idle, 32, 32); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
  if (!behind) weapon();
  if (!isPlayer) {
    const w = 18;
    if (a.hp < a.maxHp) { ctx.fillStyle = "rgba(20,21,15,.8)"; ctx.fillRect(x - w / 2, y - 27, w, 2.5); ctx.fillStyle = "#5E6B45"; ctx.fillRect(x - w / 2, y - 27, w * clamp(a.hp / a.maxHp, 0, 1), 2.5); }
    ctx.font = '600 6.5px "Barlow Condensed", sans-serif'; ctx.textAlign = "center";
    ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.fillText(a.name.split(" ")[0].toUpperCase(), x + 0.5, y - 29.5);
    ctx.fillStyle = "#e7e0d1"; ctx.fillText(a.name.split(" ")[0].toUpperCase(), x, y - 30); ctx.textAlign = "left";
  }
}

function drawHeld(ctx: CanvasRenderingContext2D, a: Actor, id: string, x: number, y: number) {
  const spec = ITEMS[id]?.weapon;
  if (!spec) return;
  const tex = heldTex(id);
  if (!tex) return;
  const gun = spec.kind === "gun";
  const twoHand = gun && ["shotgun", "hunting", "smg", "auto", "rifle"].includes(id);
  const swingMax = gun ? 0.1 : 0.24;
  const prog = a.swing > 0 ? 1 - a.swing / swingMax : 1;
  let ang = a.aim;
  let reach = 8.5;
  if (!gun && a.swing > 0) {
    const e2 = 1 - Math.pow(1 - prog, 2);
    ang = a.aim + (-1.15 + 2.3 * e2);
    reach = 9 + Math.sin(prog * Math.PI) * 4;
    // slash trail
    ctx.save(); ctx.translate(x, y - 6);
    const R = spec.range * 0.78;
    const g2 = ctx.createRadialGradient(0, 0, R * 0.4, 0, 0, R);
    g2.addColorStop(0, "rgba(255,255,255,0)"); g2.addColorStop(1, `rgba(255,248,225,${0.55 * (1 - prog * 0.6)})`);
    ctx.fillStyle = g2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, a.aim - 1.15, ang, false); ctx.closePath(); ctx.fill();
    ctx.restore();
  } else if (gun && a.swing > 0) reach -= 2.2 * (a.swing / 0.1);
  const c = Math.cos(ang), s = Math.sin(ang);
  const sx = x, sy = y - 6;
  const hx = sx + c * reach, hy = sy + s * reach * 0.92;
  const arm = shadeCol(a.color, -0.1);
  const limbTo = (fx: number, fy: number, tx: number, ty: number) => {
    ctx.strokeStyle = "#15160f"; ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.strokeStyle = arm; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.fillStyle = a.skin; ctx.fillRect(tx - 1.4, ty - 1.4, 3, 3);
  };
  const px2 = -s, py2 = c; // perpendicular
  limbTo(sx + px2 * 4.5, sy + py2 * 1.5, hx + px2 * 0.4, hy + py2 * 0.4);
  if (twoHand) limbTo(sx - px2 * 4.5, sy - py2 * 1.5, hx + c * 9 - px2 * 0.6, hy + s * 9 - py2 * 0.6);
  else limbTo(sx - px2 * 4.5, sy - py2 * 1.5, sx - px2 * 6 + c * 1, sy + 7);
  const sc = id === "knife" ? 0.58 : id === "bottle" || id === "wrench" || id === "hammer" ? 0.68 : gun ? 0.78 : 0.7;
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(ang);
  if (Math.cos(ang) < 0) ctx.scale(1, -1);
  ctx.drawImage(tex, -8 * sc, -16 * sc, 32 * sc, 32 * sc);
  ctx.restore();
  if (gun && a.swing > 0.05) { // muzzle flash
    const tipX = hx + c * 21.5 * sc, tipY = hy + s * 21.5 * sc;
    ctx.save(); ctx.translate(tipX, tipY); ctx.rotate(ang);
    ctx.fillStyle = "#fff6c8"; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(4, -4); ctx.lineTo(9, 0); ctx.lineTo(4, 4); ctx.fill();
    ctx.fillStyle = "#ffb23a"; ctx.beginPath(); ctx.moveTo(-1, 0); ctx.lineTo(3, -7); ctx.lineTo(14, 0); ctx.lineTo(3, 7); ctx.closePath(); ctx.globalAlpha = 0.7; ctx.fill(); ctx.globalAlpha = 1;
    ctx.restore();
  }
}

function shadeCol(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const k = amt < 0 ? 1 + amt : 1;
  const r = ((n >> 16) & 255), g = (n >> 8) & 255, b = n & 255;
  const f = (v: number) => Math.round(amt < 0 ? v * k : v + (255 - v) * amt);
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

function drawZombie(ctx: CanvasRenderingContext2D, z: { x: number; y: number; angle: number; walk: number; type: string; hp: number; maxHp: number; hitFlash: number; state: string; target: unknown }) {
  const t = ZMAP[z.type] || ZMAP.shambler;
  const s = t.size;
  const x = snap(z.x), y = snap(z.y);
  const moving = z.state !== "idle" && (z.target !== null || z.state === "chase");
  const dir = dirOf(z.angle);
  const frame = moving ? Math.floor(z.walk * 0.9) & 3 : 0;
  const tex = zombieSprite({ id: t.id, skin: t.skin, cloth: t.cloth, eye: t.eye }, dir, frame);
  ctx.fillStyle = "rgba(0,0,0,.36)"; ctx.beginPath(); ctx.ellipse(x, y + 9 * s, 9 * s, 3.8 * s, 0, 0, 6.28); ctx.fill();
  const w = 32 * s;
  const bx = x - w / 2, by = y - 20 * s;
  ctx.drawImage(tex, bx, by, w, w);
  if (z.hitFlash > 0) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = clamp(z.hitFlash * 3, 0, 0.9); ctx.drawImage(tex, bx, by, w, w); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
  if (z.state === "chase") { ctx.fillStyle = "rgba(255,60,40,.9)"; ctx.fillRect(x - 0.8, by - 6, 1.6, 4); ctx.fillRect(x - 0.8, by - 1, 1.6, 1.6); }
  if (z.hp < z.maxHp) {
    const bw = 20 * s;
    ctx.fillStyle = "rgba(20,21,15,.85)"; ctx.fillRect(x - bw / 2, by - 3, bw, 2.6);
    ctx.fillStyle = "#a83b2a"; ctx.fillRect(x - bw / 2, by - 3, bw * clamp(z.hp / z.maxHp, 0, 1), 2.6);
  }
}

/* -------------------------------------------------------------- lighting */
let lightCv: HTMLCanvasElement | null = null;
let lightCtx: CanvasRenderingContext2D | null = null;

function drawLighting(e: Engine, ctx: CanvasRenderingContext2D, W: number, H: number, z: number, camX: number, camY: number) {
  const st = e.state;
  const hour = st.time / 60;
  let dark = 0;
  if (hour < 5.4) dark = 0.84;
  else if (hour < 7.6) dark = 0.84 * (1 - (hour - 5.4) / 2.2);
  else if (hour < 17.4) dark = 0;
  else if (hour < 20.2) dark = 0.84 * ((hour - 17.4) / 2.8);
  else dark = 0.84;
  const wt = st.weather.type;
  if (wt === "fog") dark = Math.max(dark, 0.4);
  if (wt === "storm") dark = Math.max(dark, 0.36);
  if (wt === "rain") dark = Math.max(dark, 0.2);
  if (wt === "clouds") dark = Math.max(dark, 0.09);
  if (st.flash > 0) dark = Math.max(0, dark - st.flash * 0.25);

  // golden hour / dusk grade
  if (hour > 16.2 && hour < 20.4) { ctx.fillStyle = `rgba(240,140,50,${0.10 * Math.sin(((hour - 16.2) / 4.2) * Math.PI)})`; ctx.fillRect(0, 0, W, H); }
  if (hour > 5 && hour < 8) { ctx.fillStyle = `rgba(230,150,90,${0.08 * Math.sin(((hour - 5) / 3) * Math.PI)})`; ctx.fillRect(0, 0, W, H); }
  if (dark <= 0.02) return;

  if (!lightCv) { lightCv = document.createElement("canvas"); lightCtx = lightCv.getContext("2d"); }
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (lightCv.width !== Math.floor(W * dpr)) { lightCv.width = Math.floor(W * dpr); lightCv.height = Math.floor(H * dpr); }
  const l = lightCtx!;
  l.setTransform(dpr, 0, 0, dpr, 0, 0);
  l.globalCompositeOperation = "source-over";
  l.clearRect(0, 0, W, H);
  l.fillStyle = `rgba(8,12,22,${dark})`;
  l.fillRect(0, 0, W, H);
  l.globalCompositeOperation = "destination-out";

  const toScreen = (wx: number, wy: number) => ({ x: W / 2 + (wx - camX) * z, y: H / 2 + (wy - camY) * z });
  const lights: { x: number; y: number; r: number; a: number }[] = [];
  const p = st.player;
  const ps = toScreen(p.x, p.y);
  lights.push({ x: ps.x, y: ps.y, r: 52 * z, a: 0.88 });

  const cone = (sx: number, sy: number, ang: number, len: number, half: number) => {
    l.save(); l.beginPath(); l.moveTo(sx, sy); l.arc(sx, sy, len, ang - half, ang + half); l.closePath(); l.clip();
    const g = l.createRadialGradient(sx, sy, 16, sx, sy, len);
    g.addColorStop(0, "rgba(0,0,0,.98)"); g.addColorStop(0.55, "rgba(0,0,0,.6)"); g.addColorStop(1, "rgba(0,0,0,0)");
    l.fillStyle = g; l.fillRect(sx - len, sy - len, len * 2, len * 2); l.restore();
  };
  if (p.gear.includes("light_on") && !st.driving) cone(ps.x, ps.y - 6 * z, p.aim, 150 * z, 0.5);
  const dv = e.vehicle();
  if (dv) { const vs = toScreen(dv.x, dv.y); cone(vs.x, vs.y, dv.angle, 200 * z, 0.42); lights.push({ x: vs.x, y: vs.y, r: 40 * z, a: 0.6 }); }
  for (const b of st.built) {
    if (b.kind !== "campfire" && b.kind !== "light") continue;
    const s = toScreen(b.x * TILE + 16, b.y * TILE + 16);
    if (s.x < -300 || s.y < -300 || s.x > W + 300 || s.y > H + 300) continue;
    lights.push({ x: s.x, y: s.y, r: (b.kind === "campfire" ? 88 : 104) * z, a: 0.95 });
  }
  if (st.flash > 0.05) lights.push({ x: ps.x, y: ps.y, r: 180 * z, a: st.flash });
  for (const s2 of st.survivors) { // survivors carry a little light
    if (s2.dead) continue;
    const s = toScreen(s2.x, s2.y);
    if (s.x < -100 || s.y < -100 || s.x > W + 100 || s.y > H + 100) continue;
    lights.push({ x: s.x, y: s.y, r: 26 * z, a: 0.4 });
  }

  for (const li of lights) {
    const g = l.createRadialGradient(li.x, li.y, 4, li.x, li.y, li.r);
    g.addColorStop(0, `rgba(0,0,0,${li.a})`); g.addColorStop(0.6, `rgba(0,0,0,${li.a * 0.5})`); g.addColorStop(1, "rgba(0,0,0,0)");
    l.fillStyle = g; l.fillRect(li.x - li.r, li.y - li.r, li.r * 2, li.r * 2);
  }
  ctx.drawImage(lightCv, 0, 0, W, H);

  ctx.save(); ctx.globalCompositeOperation = "lighter";
  for (const li of lights) {
    if (li.a < 0.5) continue;
    const g = ctx.createRadialGradient(li.x, li.y, 4, li.x, li.y, li.r * 0.85);
    g.addColorStop(0, `rgba(232,163,61,${0.16 * li.a})`); g.addColorStop(1, "rgba(232,163,61,0)");
    ctx.fillStyle = g; ctx.fillRect(li.x - li.r, li.y - li.r, li.r * 2, li.r * 2);
  }
  ctx.restore();
}

/* --------------------------------------------------------------- weather */
function drawWeather(e: Engine, ctx: CanvasRenderingContext2D, W: number, H: number, t: number) {
  const wt = e.state.weather.type;
  if (wt === "rain" || wt === "storm") {
    const n = Math.min(260, Math.floor((W * H) / 5200)) * (wt === "storm" ? 1.7 : 1);
    ctx.strokeStyle = wt === "storm" ? "rgba(200,214,228,.42)" : "rgba(200,214,228,.3)";
    ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const j = (i & 63) * 4;
      const sx = (rainPts[j] * W + t * 220 * rainPts[j + 2]) % W;
      const sy = (rainPts[j + 1] * H + t * 820 * rainPts[j + 2]) % H;
      ctx.moveTo(sx, sy); ctx.lineTo(sx - 4, sy + 14);
    }
    ctx.stroke();
    if (wt === "storm" && (Math.sin(t * 0.7) > 0.997 || Math.sin(t * 1.9 + 2) > 0.999)) { ctx.fillStyle = "rgba(220,230,245,.35)"; ctx.fillRect(0, 0, W, H); }
  }
  if (wt === "fog") {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "rgba(150,156,152,.34)"); g.addColorStop(1, "rgba(120,127,124,.5)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 4; i++) {
      const cx = ((t * (6 + i * 3) + i * 300) % (W + 600)) - 300, cy = H * (0.2 + i * 0.22);
      const gr = ctx.createRadialGradient(cx, cy, 10, cx, cy, 260);
      gr.addColorStop(0, "rgba(190,196,192,.16)"); gr.addColorStop(1, "rgba(190,196,192,0)");
      ctx.fillStyle = gr; ctx.fillRect(cx - 260, cy - 260, 520, 520);
    }
  }
}
