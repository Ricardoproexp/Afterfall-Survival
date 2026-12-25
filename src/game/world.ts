// Procedural world: road hierarchy → blocks → district content → buildings with
// BSP interiors, doors, windows, furniture and loot tables. Everything derives
// from one seed so saves only persist the deltas (looted, broken, built).

import { LOOT, LOOT_KEYS } from "./data";
import type { Barrier, Building, FurnitureDef, Vehicle } from "./types";
import { mulberry32, rint } from "./rng";

export const TILE = 32;
export const MW = 240;
export const MH = 240;

export const T = {
  GRASS: 0,
  ROAD: 1,
  SIDE: 2,
  FLOOR: 3,
  WALL: 4,
  DIRT: 5,
  WATER: 6,
  FOREST: 7,
  CROP: 8,
  RUBBLE: 9,
  PLAZA: 10,
  GRAVEL: 11,
  CARPET: 12,
  TARMAC: 13,
} as const;

export const D = {
  GRASS: "relva", ROAD: "estrada", SIDE: "pavimento", FLOOR: "interior", WALL: "parede",
  DIRT: "terra", WATER: "água", FOREST: "floresta", CROP: "campo", RUBBLE: "entulho",
  PLAZA: "praça", GRAVEL: "gralha", CARPET: "soalho", TARMAC: "parque",
};

export const isRoad = (t: number) => t === T.ROAD || t === T.TARMAC;
export const isFloorTile = (t: number) => t === T.FLOOR || t === T.CARPET;

export interface World {
  seed: number;
  tiles: Uint8Array;
  decor: Uint8Array;
  trees: Uint8Array;
  fsolid: Uint8Array;
  bAt: Int32Array;
  barriers: Map<number, Barrier>;
  buildings: Building[];
  vehicles: Vehicle[];
  furniture: Map<string, { b: Building; f: FurnitureDef }>;
  pois: { x: number; y: number; name: string; kind: string; bid: string }[];
  campSpots: { x: number; y: number }[];
}

const key = (x: number, y: number) => y * MW + x;
export const bkey = (x: number, y: number) => y * MW + x; // numeric key: no per-frame string allocs

/* ------------------------------- DISTRICTS ------------------------------- */
export type District = "downtown" | "commercial" | "residential" | "industrial" | "forest" | "field" | "village";

export function districtAt(cx: number, cy: number, seed: number): District {
  const dx = cx - MW / 2,
    dy = cy - MH / 2;
  const r = Math.hypot(dx, dy);
  if (r < 52) return "downtown";
  if (r < 92) return "commercial";
  if (r < 138) return "residential";
  const h = Math.floor(mulberry32(seed ^ (Math.floor(cx / 40) * 928371 + Math.floor(cy / 40) * 36411))() * 100);
  if (h < 26) return "industrial";
  if (h < 52) return "forest";
  if (h < 76) return "field";
  return "village";
}

/* ------------------------------ BUILDING KITS ---------------------------- */
interface TypeDef {
  name: string;
  roles: string[];
  containers: string[];
  bench?: string;
  poi?: boolean;
  minW: number;
  furniture: string[];
}
export const BTYPES: Record<string, TypeDef> = {
  house: { name: "Habitação", roles: ["living", "kitchen", "bedroom", "bath", "bedroom"], containers: ["fridge", "cupboard", "drawer", "wardrobe", "nightstand", "bookshelf"], minW: 12, furniture: ["sofa", "table", "tv", "bed", "wardrobe", "nightstand", "dresser"] },
  apartment: { name: "Apartamento", roles: ["living", "kitchen", "bedroom", "bath", "bedroom"], containers: ["fridge", "drawer", "wardrobe", "nightstand", "bookshelf"], minW: 11, furniture: ["sofa", "table", "bed", "wardrobe", "dresser", "tv"] },
  shop: { name: "Loja", roles: ["shopfloor", "backroom", "office"], containers: ["shelf", "register", "crate", "drawer"], minW: 10, furniture: ["counter", "shelf", "register", "crate", "desk"] },
  supermarket: { name: "Supermercado", roles: ["shopfloor", "shopfloor", "backroom", "freezer", "office"], containers: ["shelf", "fridge", "register", "crate", "vending"], minW: 20, poi: true, furniture: ["shelf", "counter", "register", "fridge", "crate"] },
  pharmacy: { name: "Farmácia", roles: ["shopfloor", "backroom", "office"], containers: ["medical", "shelf", "drawer", "register"], minW: 9, poi: true, furniture: ["shelf", "counter", "cabinet", "desk"] },
  hospital: { name: "Hospital", roles: ["ward", "ward", "pharmacy", "reception", "office", "theatre"], containers: ["medical", "cabinet", "drawer", "locker"], minW: 20, poi: true, bench: "medical", furniture: ["medbed", "cabinet", "counter", "desk", "locker"] },
  police: { name: "Esquadra de Polícia", roles: ["office", "armory", "locker", "cells", "office"], containers: ["weapon_rack", "locker", "drawer", "cabinet"], minW: 14, poi: true, bench: "gunbench", furniture: ["desk", "locker", "rack", "counter"] },
  fire: { name: "Quartel de Bombeiros", roles: ["bay", "locker", "office", "dorm"], containers: ["gear", "locker", "toolbox", "crate"], minW: 16, poi: true, furniture: ["locker", "rack", "desk", "bed"] },
  school: { name: "Escola", roles: ["class", "class", "class", "hall", "office"], containers: ["locker", "drawer", "bookshelf", "cabinet"], minW: 16, poi: true, furniture: ["desk", "locker", "shelf", "table"] },
  university: { name: "Universidade", roles: ["lecture", "library", "lab", "office", "hall"], containers: ["bookshelf", "drawer", "cabinet", "locker"], minW: 20, poi: true, furniture: ["desk", "shelf", "table", "locker"] },
  factory: { name: "Fábrica", roles: ["floor", "floor", "office", "store"], containers: ["crate", "toolbox", "drawer", "shelf"], minW: 20, poi: true, bench: "mechanic", furniture: ["machine", "crate", "bench", "desk"] },
  warehouse: { name: "Armazém", roles: ["floor", "floor", "office"], containers: ["crate", "shelf", "toolbox"], minW: 20, poi: true, bench: "workbench", furniture: ["crate", "shelf", "pallet"] },
  gas: { name: "Estação de Combustível", roles: ["shopfloor", "office", "garage"], containers: ["shelf", "register", "toolbox", "crate"], minW: 12, poi: true, bench: "mechanic", furniture: ["counter", "shelf", "bench", "crate"] },
  garage: { name: "Oficina", roles: ["bay", "bay", "office"], containers: ["toolbox", "crate", "drawer"], minW: 13, poi: true, bench: "mechanic", furniture: ["bench", "crate", "shelf", "desk"] },
  church: { name: "Igreja", roles: ["nave", "nave", "sacristy"], containers: ["cabinet", "drawer", "bookshelf"], minW: 14, poi: true, furniture: ["pew", "altar", "table"] },
  bank: { name: "Banco", roles: ["hall", "vault", "office"], containers: ["register", "cabinet", "drawer"], minW: 12, poi: true, furniture: ["counter", "desk", "cabinet"] },
  restaurant: { name: "Restaurante", roles: ["dining", "dining", "kitchen", "store"], containers: ["fridge", "cupboard", "shelf", "register"], minW: 13, furniture: ["table", "counter", "shelf", "fridge"] },
  office: { name: "Escritório", roles: ["open", "open", "meeting", "office"], containers: ["drawer", "cabinet", "bookshelf"], minW: 14, furniture: ["desk", "cabinet", "table", "shelf"] },
  military: { name: "Posto Militar", roles: ["barracks", "armory", "command", "store"], containers: ["military", "weapon_rack", "locker", "crate"], minW: 16, poi: true, bench: "gunbench", furniture: ["bed", "rack", "desk", "crate"] },
  cabin: { name: "Cabana", roles: ["living", "bedroom"], containers: ["cupboard", "drawer", "crate"], minW: 11, furniture: ["bed", "table", "crate"] },
  barn: { name: "Celeiro", roles: ["floor", "loft"], containers: ["crate", "shelf", "toolbox"], minW: 14, furniture: ["crate", "pallet", "shelf"] },
  shelter: { name: "Abrigo Subterrâneo", roles: ["hall", "store", "dorm", "clinic"], containers: ["military", "crate", "medical", "locker"], minW: 14, poi: true, bench: "medical", furniture: ["crate", "bed", "shelf", "desk"] },
  camp: { name: "Acampamento", roles: ["open"], containers: ["crate", "shelf"], minW: 8, poi: true, furniture: ["crate", "pallet"] },
  radio: { name: "Torre de Rádio", roles: ["control", "store"], containers: ["cabinet", "crate", "drawer"], minW: 9, poi: true, bench: "workbench", furniture: ["desk", "cabinet", "crate"] },
};

/* ------------------------------ TILE HELPERS ----------------------------- */
export function makeWorld(seed: number): World {
  const rng = mulberry32(seed);
  const tiles = new Uint8Array(MW * MH).fill(T.GRASS);
  const decor = new Uint8Array(MW * MH);
  const trees = new Uint8Array(MW * MH);
  const fsolid = new Uint8Array(MW * MH);
  const bAt = new Int32Array(MW * MH).fill(-1);
  const w: World = {
    seed, tiles, decor, trees, fsolid, bAt,
    barriers: new Map(), buildings: [], vehicles: [], furniture: new Map(), pois: [], campSpots: [],
  };

  const set = (x: number, y: number, t: number) => {
    if (x >= 0 && y >= 0 && x < MW && y < MH) tiles[key(x, y)] = t;
  };

  /* ---- road network: main every 40 tiles (width 4), secondary every 20 (width 2) ---- */
  const mains: number[] = [];
  for (let x = 8; x < MW - 6; x += 40) mains.push(x);
  const drawV = (x: number, wd: number) => {
    for (let y = 0; y < MH; y++) for (let i = 0; i < wd; i++) set(x + i, y, T.ROAD);
  };
  const drawH = (y: number, wd: number) => {
    for (let x = 0; x < MW; x++) for (let i = 0; i < wd; i++) set(x, y + i, T.ROAD);
  };
  const horizMains: number[] = [];
  for (let y = 8; y < MH - 6; y += 40) horizMains.push(y);

  const urban = (cx: number, cy: number) => {
    const d = districtAt(cx, cy, seed);
    return d === "downtown" || d === "commercial" || d === "residential";
  };

  // secondary roads (only in urban cells)
  const secsV: number[] = [], secsH: number[] = [];
  for (const mx of mains) {
    const sx = mx + 20;
    for (let y = 0; y < MH; y += 8) if (urban(sx, y)) { secsV.push(sx); break; }
  }
  for (const my of horizMains) {
    const sy = my + 20;
    for (let x = 0; x < MW; x += 8) if (urban(x, sy)) { secsH.push(sy); break; }
  }

  mains.forEach((x) => drawV(x, 4));
  horizMains.forEach((y) => drawH(y, 4));
  secsV.forEach((x) => drawV(x, 2));
  secsH.forEach((y) => drawH(y, 2));

  // centre-line dashes (decor: 64/128 = vertical dash right/left edge, 1/2 = horizontal dash bottom/top edge)
  const inH = (y: number) => horizMains.some((h) => y >= h && y < h + 4) || secsH.some((h) => y >= h && y < h + 2);
  const inV = (x: number) => mains.some((m) => x >= m && x < m + 4) || secsV.some((m) => x >= m && x < m + 2);
  for (const x0 of [...mains, ...secsV]) {
    const wd = mains.includes(x0) ? 4 : 2;
    const a = x0 + wd / 2 - 1, b = x0 + wd / 2;
    for (let y = 0; y < MH; y++) if (!inH(y) && y % 4 < 2) { decor[key(a, y)] = 64; decor[key(b, y)] = 128; }
  }
  for (const y0 of [...horizMains, ...secsH]) {
    const wd = horizMains.includes(y0) ? 4 : 2;
    const a = y0 + wd / 2 - 1, b = y0 + wd / 2;
    for (let x = 0; x < MW; x++) if (!inV(x) && x % 4 < 2) { decor[key(x, a)] = 1; decor[key(x, b)] = 2; }
  }

  /* ---- sidewalks ---- */
  for (let y = 0; y < MH; y++)
    for (let x = 0; x < MW; x++) {
      const i = key(x, y);
      if (tiles[i] !== T.GRASS && tiles[i] !== T.FOREST && tiles[i] !== T.DIRT) continue;
      const near =
        isRoad(tiles[key(x - 1, y)]) || isRoad(tiles[key(x + 1, y)]) ||
        isRoad(tiles[key(x, y - 1)]) || isRoad(tiles[key(x, y + 1)]);
      if (near) tiles[i] = T.SIDE;
    }

  /* ---- block spans between roads ---- */
  const allV = [...mains, ...secsV].sort((a, b) => a - b);
  const allH = [...horizMains, ...secsH].sort((a, b) => a - b);
  const vSpans: [number, number][] = [];
  let prev = 0;
  for (const x of allV) {
    const wd = mains.includes(x) ? 4 : 2;
    if (x > prev) vSpans.push([prev, x]);
    prev = x + wd;
  }
  if (prev < MW) vSpans.push([prev, MW]);
  const hSpans: [number, number][] = [];
  prev = 0;
  for (const y of allH) {
    const wd = horizMains.includes(y) ? 4 : 2;
    if (y > prev) hSpans.push([prev, y]);
    prev = y + wd;
  }
  if (prev < MH) hSpans.push([prev, MH]);

  /* ---- terrain base per district (before buildings) ---- */
  for (const [bx0, bx1] of vSpans)
    for (const [by0, by1] of hSpans) {
      const cx = Math.floor((bx0 + bx1) / 2), cy = Math.floor((by0 + by1) / 2);
      const d = districtAt(cx, cy, seed);
      for (let y = by0; y < by1; y++)
        for (let x = bx0; x < bx1; x++) {
          const i = key(x, y);
          if (tiles[i] !== T.GRASS) continue;
          if (d === "forest") { tiles[i] = T.FOREST; if (rng() < 0.34) trees[i] = 1; decor[i] = 8; }
          else if (d === "field") { tiles[i] = rng() < 0.75 ? T.CROP : T.DIRT; decor[i] = 16; }
          else if (d === "industrial") tiles[i] = rng() < 0.5 ? T.GRAVEL : T.DIRT;
          else if (d === "downtown") tiles[i] = rng() < 0.25 ? T.RUBBLE : T.GRASS;
          else if (rng() < 0.2) tiles[i] = T.DIRT;
        }
    }

  /* ---- blocks → content ---- */
  let bi = 0;
  for (const [bx0, bx1] of vSpans)
    for (const [by0, by1] of hSpans) {
      const cx = Math.floor((bx0 + bx1) / 2), cy = Math.floor((by0 + by1) / 2);
      const d = districtAt(cx, cy, seed);
      const r = rng();
      // reserve sidewalk ring
      const ix0 = bx0 + 1, iy0 = by0 + 1, ix1 = bx1 - 1, iy1 = by1 - 1;
      if (ix1 - ix0 < 6 || iy1 - iy0 < 6) continue;

      if (d === "forest" && r < 0.72) { scatterTrees(w, rng, ix0, iy0, ix1, iy1, 0.4); bi++; continue; }
      if (d === "field" && r < 0.5) { scatterTrees(w, rng, ix0, iy0, ix1, iy1, 0.06); if (r < 0.22) tryBuilding(w, rng, ix0, iy0, ix1, iy1, "barn", d); bi++; continue; }
      if (r < 0.1 && ix1 - ix0 > 10) { makePond(w, rng, ix0, iy0, ix1, iy1); bi++; continue; }
      if (r < 0.18) { makeParking(w, rng, ix0, iy0, ix1, iy1); bi++; continue; }
      if (r < 0.26 && d !== "downtown") { makePark(w, rng, ix0, iy0, ix1, iy1); bi++; continue; }

      const type = pickType(d, rng);
      tryBuilding(w, rng, ix0, iy0, ix1, iy1, type, d);
      bi++;
    }

  placeRoadVehicles(w, rng);
  placeSpawns(w, rng);
  guaranteePOIs(w, rng);

  // one guaranteed camp + shelter near start
  return w;
}

function scatterTrees(w: World, rng: () => number, x0: number, y0: number, x1: number, y1: number, p: number) {
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const i = key(x, y);
      if ((w.tiles[i] === T.GRASS || w.tiles[i] === T.FOREST || w.tiles[i] === T.DIRT) && rng() < p) {
        if (w.tiles[i] !== T.FOREST) w.tiles[i] = T.FOREST;
        w.trees[i] = 1;
      }
    }
}

function makePond(w: World, rng: () => number, x0: number, y0: number, x1: number, y1: number) {
  const cx = rint(rng, x0 + 3, x1 - 4), cy = rint(rng, y0 + 3, y1 - 4);
  const rx = rint(rng, 3, Math.max(3, Math.floor((x1 - x0) / 3)));
  const ry = rint(rng, 3, Math.max(3, Math.floor((y1 - y0) / 3)));
  for (let y = cy - ry; y <= cy + ry; y++)
    for (let x = cx - rx; x <= cx + rx; x++) {
      if (x < x0 || y < y0 || x >= x1 || y >= y1) continue;
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      if (d <= 1) { const i = key(x, y); if (!isRoad(w.tiles[i])) { w.tiles[i] = T.WATER; w.trees[i] = 0; w.fsolid[i] = 0; } }
      else if (d <= 1.4 && w.tiles[key(x, y)] === T.GRASS) w.tiles[key(x, y)] = T.DIRT;
    }
}

function makePark(w: World, rng: () => number, x0: number, y0: number, x1: number, y1: number) {
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const i = key(x, y);
      if (isRoad(w.tiles[i])) continue;
      w.tiles[i] = rng() < 0.18 ? T.DIRT : T.GRASS;
      w.decor[i] = 4;
      if (rng() < 0.16) w.trees[i] = 1;
    }
  // path cross
  const mx = Math.floor((x0 + x1) / 2), my = Math.floor((y0 + y1) / 2);
  for (let x = x0; x < x1; x++) w.tiles[key(x, my)] = T.SIDE;
  for (let y = y0; y < y1; y++) w.tiles[key(mx, y)] = T.SIDE;
}

function makeParking(w: World, rng: () => number, x0: number, y0: number, x1: number, y1: number) {
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) { w.tiles[key(x, y)] = T.TARMAC; w.decor[key(x, y)] = 32; }
  for (let y = y0 + 2; y < y1 - 2; y += 4)
    for (let x = x0 + 2; x < x1 - 2; x += 4)
      if (rng() < 0.55) spawnVehicle(w, rng, x + 1, y + 1, 0);
}

function pickType(d: District, rng: () => number): string {
  const R = rng();
  if (d === "downtown") return R < 0.2 ? "hospital" : R < 0.36 ? "office" : R < 0.5 ? "apartment" : R < 0.62 ? "bank" : R < 0.76 ? "shop" : R < 0.88 ? "restaurant" : "police";
  if (d === "commercial") return R < 0.16 ? "supermarket" : R < 0.28 ? "pharmacy" : R < 0.4 ? "gas" : R < 0.52 ? "garage" : R < 0.66 ? "shop" : R < 0.78 ? "restaurant" : R < 0.9 ? "office" : "church";
  if (d === "residential") return R < 0.62 ? "house" : R < 0.72 ? "school" : R < 0.8 ? "shop" : R < 0.88 ? "restaurant" : "apartment";
  if (d === "industrial") return R < 0.42 ? "warehouse" : R < 0.72 ? "factory" : R < 0.86 ? "garage" : "shelter";
  if (d === "village") return R < 0.55 ? "house" : R < 0.72 ? "barn" : R < 0.86 ? "shop" : "church";
  return R < 0.5 ? "cabin" : "barn";
}

function tryBuilding(w: World, rng: () => number, x0: number, y0: number, x1: number, y1: number, type: string, d: District) {
  const td = BTYPES[type] || BTYPES.house;
  const bw = x1 - x0, bh = y1 - y0;
  if (bw < td.minW + 2 || bh < 6) {
    if (bw >= 8 && bh >= 7) return makeBuilding(w, rng, x0, y0, x1, y1, type, d);
    return null;
  }
  const mx = rint(rng, 0, Math.max(0, Math.min(3, bw - td.minW)));
  const my = rint(rng, 0, Math.max(0, Math.min(3, bh - 7)));
  const fw = Math.max(td.minW, bw - mx - rint(rng, 0, 2));
  const fh = Math.max(6, bh - my - rint(rng, 0, 2));
  return makeBuilding(w, rng, x0 + mx, y0 + my, Math.min(x1, x0 + mx + fw), Math.min(y1, y0 + my + fh), type, d);
}

/* ----------------------------- BUILDING CORE ----------------------------- */
function makeBuilding(w: World, rng: () => number, x0: number, y0: number, x1: number, y1: number, type: string, d: District): Building | null {
  const wd = x1 - x0, hg = y1 - y0;
  if (wd < 7 || hg < 6) return null;
  const id = "B" + w.buildings.length;
  const idx = w.buildings.length;
  const td = BTYPES[type] || BTYPES.house;

  const setT = (x: number, y: number, t: number) => { if (x >= 0 && y >= 0 && x < MW && y < MH) w.tiles[key(x, y)] = t; };

  // shell
  for (let x = x0; x < x1; x++) { setT(x, y0, T.WALL); setT(x, y1 - 1, T.WALL); }
  for (let y = y0; y < y1; y++) { setT(x0, y, T.WALL); setT(x1 - 1, y, T.WALL); }
  const carpet = type === "church" || type === "bank" || type === "hospital";
  for (let y = y0 + 1; y < y1 - 1; y++)
    for (let x = x0 + 1; x < x1 - 1; x++) setT(x, y, carpet ? T.CARPET : T.FLOOR);

  const rooms: Building["rooms"] = [];
  const doors: { x: number; y: number; horiz: boolean }[] = [];
  const ix = x0 + 1, iy = y0 + 1, iw = wd - 2, ih = hg - 2;
  if (iw >= 7 && ih >= 6) bsp(ix, iy, iw, ih, 3, rng, rooms, doors);
  else rooms.push({ x: ix, y: iy, w: iw, h: ih, role: "living" });

  // roles
  const roles = td.roles;
  rooms.sort((a, b) => b.w * b.h - a.w * a.h);
  rooms.forEach((r, i) => (r.role = roles[i % roles.length]));

  // interior doors
  for (const dr of doors) {
    if (dr.x <= x0 || dr.y <= y0 || dr.x >= x1 - 1 || dr.y >= y1 - 1) continue;
    setT(dr.x, dr.y, T.FLOOR);
    w.barriers.set(bkey(dr.x, dr.y), { x: dr.x, y: dr.y, kind: "door", open: false, hp: 55, maxHp: 55, horiz: dr.horiz });
  }

  // exterior doors + windows
  const sides = ["S", "N", "W", "E"];
  const doorCount = wd * hg > 300 ? 2 : 1;
  const used: string[] = [];
  for (let k = 0; k < doorCount; k++) {
    const side = sides[(k + rint(rng, 0, 3)) % 4];
    if (used.includes(side)) continue;
    used.push(side);
    carveDoor(w, rng, x0, y0, x1, y1, side);
  }
  // windows along the street-facing walls
  for (let x = x0 + 2; x < x1 - 2; x++)
    for (const y of [y0, y1 - 1]) if (rng() < 0.42) addWindow(w, x, y);
  for (let y = y0 + 2; y < y1 - 2; y++)
    for (const x of [x0, x1 - 1]) if (rng() < 0.34) addWindow(w, x, y);

  const b: Building = { id, x: x0, y: y0, w: wd, h: hg, type, name: td.name, poi: !!td.poi, district: d, rooms, furniture: [], floor: carpet ? T.CARPET : T.FLOOR };
  w.buildings.push(b);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) w.bAt[key(x, y)] = idx;

  furnish(w, rng, b, td);
  if (td.poi) w.pois.push({ x: Math.floor((x0 + x1) / 2) * TILE, y: Math.floor((y0 + y1) / 2) * TILE, name: td.name, kind: type, bid: id });
  return b;
}

function carveDoor(w: World, rng: () => number, x0: number, y0: number, x1: number, y1: number, side: string) {
  let x = 0, y = 0, horiz = false;
  if (side === "S") { x = rint(rng, x0 + 2, x1 - 3); y = y1 - 1; horiz = true; }
  else if (side === "N") { x = rint(rng, x0 + 2, x1 - 3); y = y0; horiz = true; }
  else if (side === "W") { x = x0; y = rint(rng, y0 + 2, y1 - 3); horiz = false; }
  else { x = x1 - 1; y = rint(rng, y0 + 2, y1 - 3); horiz = false; }
  const i = key(x, y);
  if (w.tiles[i] !== T.WALL) return;
  w.tiles[i] = T.FLOOR;
  w.barriers.set(bkey(x, y), { x, y, kind: "door", open: false, hp: 65, maxHp: 65, horiz });
}

function addWindow(w: World, x: number, y: number) {
  const i = key(x, y);
  if (w.tiles[i] !== T.WALL) return;
  const k = bkey(x, y);
  if (w.barriers.has(k)) return;
  w.barriers.set(k, { x, y, kind: "window", open: false, hp: 28, maxHp: 28, horiz: true });
}

function bsp(x: number, y: number, w: number, h: number, depth: number, rng: () => number, rooms: Building["rooms"], doors: { x: number; y: number; horiz: boolean }[]) {
  const minRoom = 6;
  if (depth <= 0 || (w < minRoom * 2 && h < minRoom * 2)) { rooms.push({ x, y, w, h, role: "living" }); return; }
  const canV = w >= minRoom * 2, canH = h >= minRoom * 2;
  if (!canV && !canH) { rooms.push({ x, y, w, h, role: "living" }); return; }
  const vert = canV && (!canH || w >= h ? rng() < 0.8 : rng() < 0.2);
  if (vert) {
    const cx = x + minRoom + Math.floor(rng() * (w - minRoom * 2 + 1));
    bsp(x, y, cx - x + 1, h, depth - 1, rng, rooms, doors);
    bsp(cx, y, x + w - cx, h, depth - 1, rng, rooms, doors);
    doors.push({ x: cx, y: y + 1 + Math.floor(rng() * Math.max(1, h - 2)), horiz: false });
  } else {
    const cy = y + minRoom + Math.floor(rng() * (h - minRoom * 2 + 1));
    bsp(x, y, w, cy - y + 1, depth - 1, rng, rooms, doors);
    bsp(x, cy, w, y + h - cy, depth - 1, rng, rooms, doors);
    doors.push({ x: x + 1 + Math.floor(rng() * Math.max(1, w - 2)), y: cy, horiz: true });
  }
}

/* -------------------------------- FURNISH -------------------------------- */
function addFurn(w: World, b: Building, x: number, y: number, fw: number, fh: number, kind: string, label: string, container?: string, solid = true) {
  if (x < b.x + 1 || y < b.y + 1 || x + fw > b.x + b.w - 1 || y + fh > b.y + b.h - 1) return false;
  for (let j = 0; j < fh; j++)
    for (let i = 0; i < fw; i++) {
      const tx = x + i, ty = y + j;
      const ti = key(tx, ty);
      if (w.tiles[ti] !== T.FLOOR && w.tiles[ti] !== T.CARPET) return false;
      if (w.fsolid[ti]) return false;
      if (w.barriers.has(bkey(tx, ty))) return false;
      // keep clear of door swings
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0, 0]])
        if (w.barriers.has(bkey(tx + ox, ty + oy)) && w.barriers.get(bkey(tx + ox, ty + oy))!.kind === "door") return false;
    }
  const fid = `${b.id}:${b.furniture.length}`;
  const f: FurnitureDef = { id: fid, x, y, w: fw, h: fh, kind, container, solid, label };
  b.furniture.push(f);
  w.furniture.set(fid, { b, f });
  if (solid) for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) w.fsolid[key(x + i, y + j)] = 1;
  return true;
}

function edgeSpot(rng: () => number, r: Building["rooms"][0]) {
  const side = Math.floor(rng() * 4);
  const inset = 1;
  if (side === 0) return { x: r.x + 1 + Math.floor(rng() * Math.max(1, r.w - 2)), y: r.y + inset };
  if (side === 1) return { x: r.x + 1 + Math.floor(rng() * Math.max(1, r.w - 2)), y: r.y + r.h - 1 - inset };
  if (side === 2) return { x: r.x + inset, y: r.y + 1 + Math.floor(rng() * Math.max(1, r.h - 2)) };
  return { x: r.x + r.w - 1 - inset, y: r.y + 1 + Math.floor(rng() * Math.max(1, r.h - 2)) };
}

const KIND_LABEL: Record<string, string> = {
  fridge: "Frigorífico", cupboard: "Armário", drawer: "Gaveta", wardrobe: "Guarda-Roupa",
  nightstand: "Mesa de cabeceira", bookshelf: "Estante", shelf: "Prateleira", register: "Caixa",
  crate: "Caixote", toolbox: "Caixa de Ferramentas", medical: "Farmácia", cabinet: "Armário de Parede",
  locker: "Armário", weapon_rack: "Arsenal", military: "Encomenda Militar", vending: "Máquina",
  trash: "Lixo", desk: "Secretária", gear: "Equipamento", drawer_desk: "Gaveta",
};

function furnish(w: World, rng: () => number, b: Building, td: TypeDef) {
  for (const r of b.rooms) {
    const interior = { x: r.x + 1, y: r.y + 1, w: Math.max(1, r.w - 2), h: Math.max(1, r.h - 2) };
    if (interior.w < 2 || interior.h < 2) continue;
    const tries = Math.max(3, Math.floor((interior.w * interior.h) / 7));
    for (let t = 0; t < tries; t++) {
      const role = r.role;
      let kind = "", container: string | undefined, fw = 1, fh = 1, solid = true;
      const roll = rng();
      if (role === "kitchen") {
        kind = roll < 0.3 ? "fridge" : roll < 0.6 ? "counter" : roll < 0.8 ? "cupboard" : "stove";
        container = kind === "fridge" ? "fridge" : kind === "cupboard" ? "cupboard" : undefined;
        fw = kind === "counter" ? 2 : 1;
      } else if (role === "bedroom") {
        kind = roll < 0.34 ? "bed" : roll < 0.56 ? "wardrobe" : roll < 0.78 ? "nightstand" : "dresser";
        container = kind === "wardrobe" ? "wardrobe" : kind === "nightstand" ? "nightstand" : kind === "dresser" ? "drawer" : undefined;
        fw = kind === "bed" ? 2 : 1;
      } else if (role === "living") {
        kind = roll < 0.3 ? "sofa" : roll < 0.5 ? "table" : roll < 0.68 ? "tv" : roll < 0.86 ? "bookshelf" : "shelf";
        container = kind === "bookshelf" ? "bookshelf" : kind === "shelf" ? "shelf" : undefined;
        fw = kind === "sofa" || kind === "table" ? 2 : 1;
      } else if (role === "bath") {
        kind = roll < 0.5 ? "cabinet" : roll < 0.8 ? "sink" : "toilet";
        container = kind === "cabinet" ? "medical" : undefined;
      } else if (role === "shopfloor") {
        kind = roll < 0.4 ? "shelf" : roll < 0.66 ? "counter" : roll < 0.84 ? "register" : "fridge";
        container = kind === "shelf" ? "shelf" : kind === "register" ? "register" : kind === "fridge" ? "fridge" : undefined;
        fw = kind === "counter" || kind === "shelf" ? 2 : 1;
      } else if (role === "backroom" || role === "store" || role === "floor" || role === "loft") {
        kind = roll < 0.44 ? "crate" : roll < 0.72 ? "shelf" : roll < 0.88 ? "pallet" : "bench";
        container = kind === "crate" ? "crate" : kind === "shelf" ? "shelf" : undefined;
        fw = kind === "bench" ? 2 : 1;
      } else if (role === "office" || role === "meeting" || role === "command" || role === "control" || role === "open") {
        kind = roll < 0.4 ? "desk" : roll < 0.68 ? "cabinet" : roll < 0.86 ? "shelf" : "locker";
        container = kind === "desk" ? "drawer" : kind === "cabinet" ? "cabinet" : kind === "locker" ? "locker" : "bookshelf";
        fw = kind === "desk" ? 2 : 1;
      } else if (role === "armory") {
        kind = roll < 0.5 ? "rack" : "locker";
        container = kind === "rack" ? "weapon_rack" : "locker";
        fw = kind === "rack" ? 2 : 1;
      } else if (role === "locker" || role === "cells") {
        kind = roll < 0.6 ? "locker" : "crate"; container = kind === "locker" ? "locker" : "crate";
      } else if (role === "pharmacy" || role === "clinic" || role === "theatre") {
        kind = roll < 0.5 ? "cabinet" : roll < 0.8 ? "medbed" : "counter";
        container = kind === "cabinet" ? "medical" : undefined; fw = kind === "medbed" ? 2 : 1;
      } else if (role === "ward" || role === "dorm") {
        kind = roll < 0.55 ? "medbed" : roll < 0.8 ? "cabinet" : "locker";
        container = kind === "cabinet" ? "medical" : kind === "locker" ? "locker" : undefined; fw = kind === "medbed" ? 2 : 1;
      } else if (role === "class" || role === "lecture" || role === "library" || role === "lab") {
        kind = roll < 0.42 ? "desk" : roll < 0.7 ? "shelf" : "locker";
        container = kind === "desk" ? "drawer" : kind === "shelf" ? "bookshelf" : "locker"; fw = kind === "desk" ? 2 : 1;
      } else if (role === "nave") {
        kind = roll < 0.6 ? "pew" : "altar"; fw = kind === "pew" ? 2 : 2; solid = true;
      } else if (role === "hall" || role === "reception") {
        kind = roll < 0.5 ? "counter" : roll < 0.8 ? "cabinet" : "shelf";
        container = kind === "cabinet" ? "cabinet" : kind === "shelf" ? "bookshelf" : undefined; fw = kind === "counter" ? 2 : 1;
      } else if (role === "bay") {
        kind = roll < 0.5 ? "bench" : roll < 0.8 ? "crate" : "shelf";
        container = kind === "crate" ? "crate" : kind === "shelf" ? "toolbox" : undefined; fw = kind === "bench" ? 2 : 1;
      } else if (role === "vault") {
        kind = roll < 0.6 ? "cabinet" : "crate"; container = "register";
      } else if (role === "dining" || role === "kitchen_unit") {
        kind = roll < 0.5 ? "table" : roll < 0.8 ? "counter" : "fridge";
        container = kind === "fridge" ? "fridge" : undefined; fw = kind === "table" || kind === "counter" ? 2 : 1;
      } else {
        kind = roll < 0.5 ? "crate" : "shelf"; container = "crate";
      }
      const s = edgeSpot(rng, interior as Building["rooms"][0]);
      addFurn(w, b, s.x, s.y, fw, fh, kind, KIND_LABEL[kind] || kind, container, solid);
    }
    // crafting station per type
    if (td.bench && rng() < 0.7) {
      const s = edgeSpot(rng, interior as Building["rooms"][0]);
      const benchKind = td.bench === "medical" ? "medstation" : td.bench === "kitchen" ? "stove" : td.bench === "gunbench" ? "gunbench" : td.bench === "mechanic" ? "mechanic" : "workbench";
      addFurn(w, b, s.x, s.y, 2, 1, benchKind, "Bancada", undefined, true);
    }
  }
}

/* -------------------------------- VEHICLES ------------------------------- */
const VKINDS = [
  { kind: "car", name: "Berline", body: "#8a4a3a", fuel: [20, 70], hp: 260 },
  { kind: "car", name: "Carrinha", body: "#4a5b6b", fuel: [10, 60], hp: 300 },
  { kind: "pickup", name: "Pickup", body: "#5e6b45", fuel: [15, 65], hp: 340 },
  { kind: "suv", name: "SUV", body: "#7d6a4a", fuel: [20, 80], hp: 320 },
  { kind: "van", name: "Furgão", body: "#b8a88a", fuel: [15, 70], hp: 360 },
  { kind: "camper", name: "Autocaravana", body: "#c9c0ab", fuel: [25, 90], hp: 400 },
  { kind: "police", name: "Viatura Policia", body: "#2f3a44", fuel: [20, 75], hp: 340 },
  { kind: "ambulance", name: "Ambulância", body: "#d8d2c0", fuel: [20, 70], hp: 360 },
  { kind: "moto", name: "Motociclo", body: "#a83b2a", fuel: [8, 30], hp: 140 },
];

export function spawnVehicle(w: World, rng: () => number, tx: number, ty: number, angle: number) {
  const k = VKINDS[Math.floor(rng() * VKINDS.length)];
  const fuel = Math.round(k.fuel[0] + rng() * (k.fuel[1] - k.fuel[0]));
  const v: Vehicle = {
    id: "V" + w.vehicles.length + "_" + tx + "_" + ty,
    kind: k.kind, name: k.name, x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2,
    angle, speed: 0, fuel, maxFuel: 100, hp: Math.round(k.hp * (0.45 + rng() * 0.55)), maxHp: k.hp,
    body: k.body, storage: [], driver: null, honk: 0, alarmT: 0,
  };
  if (rng() < 0.35) {
    const loot = LOOT.car_trunk;
    const n = 1 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) {
      const e = loot[Math.floor(rng() * loot.length)];
      if (e && rng() < 0.7) v.storage.push({ uid: v.id + "s" + i, id: e.id, qty: rint(rng, e.qty[0], e.qty[1]) });
    }
  }
  w.vehicles.push(v);
  return v;
}

function placeRoadVehicles(w: World, rng: () => number) {
  for (let y = 10; y < MH - 10; y += 40)
    for (let x = 8; x < MW - 8; x += 40) {
      if (rng() < 0.5) spawnVehicle(w, rng, x + rint(rng, 0, 2), y + rint(rng, 6, 30), Math.PI / 2);
      if (rng() < 0.5) spawnVehicle(w, rng, x + rint(rng, 6, 30), y + rint(rng, 0, 2), 0);
    }
}

function placeSpawns(w: World, rng: () => number) {
  // survivor/camp hotspots + scattered zombies are handled by the engine
  for (let i = 0; i < 14; i++) {
    const x = rint(rng, 12, MW - 12), y = rint(rng, 12, MH - 12);
    w.campSpots.push({ x: x * TILE, y: y * TILE });
  }
}

function guaranteePOIs(w: World, rng: () => number) {
  const wanted = ["supermarket", "hospital", "police", "pharmacy", "gas", "warehouse", "school", "fire"];
  for (const t of wanted) {
    if (w.buildings.some((b) => b.type === t)) continue;
    const cand = w.buildings.filter((b) => !b.poi && b.w >= (BTYPES[t]?.minW || 9));
    if (!cand.length) continue;
    const b = cand[Math.floor(rng() * cand.length)];
    b.type = t; b.name = BTYPES[t].name; b.poi = true;
    w.pois.push({ x: (b.x + b.w / 2) * TILE, y: (b.y + b.h / 2) * TILE, name: b.name, kind: t, bid: b.id });
  }
}

/* --------------------------------- QUERIES ------------------------------- */
export function tileAt(w: World, x: number, y: number): number {
  if (x < 0 || y < 0 || x >= MW || y >= MH) return T.WALL;
  return w.tiles[key(x, y)];
}

export function barrierAt(w: World, x: number, y: number): Barrier | undefined {
  return w.barriers.get(bkey(x, y));
}

export function solidAt(w: World, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= MW || y >= MH) return true;
  const i = key(x, y);
  const t = w.tiles[i];
  if (t === T.WALL || t === T.WATER) return true;
  if (w.trees[i]) return true;
  if (w.fsolid[i]) return true;
  const b = w.barriers.get(bkey(x, y));
  if (b) {
    if (b.kind === "window" || b.kind === "barricade" || b.kind === "wall") return true;
    if (b.kind === "door") return !b.open;
  }
  return false;
}

/** Blocks line of sight / bullets (doors closed, windows intact, walls, trees). */
export function blocked(w: World, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= MW || y >= MH) return true;
  const i = key(x, y);
  const t = w.tiles[i];
  if (t === T.WALL || t === T.WATER) return true;
  if (w.trees[i]) return true;
  if (w.fsolid[i]) return true;
  const b = w.barriers.get(bkey(x, y));
  if (b && (b.kind === "window" || (b.kind === "door" && !b.open) || b.kind === "barricade" || b.kind === "wall")) return true;
  return false;
}

export function los(w: World, x0: number, y0: number, x1: number, y1: number): boolean {
  let x = Math.floor(x0 / TILE), y = Math.floor(y0 / TILE);
  const ex = Math.floor(x1 / TILE), ey = Math.floor(y1 / TILE);
  const dx = Math.abs(ex - x), dy = Math.abs(ey - y);
  const sx = x < ex ? 1 : -1, sy = y < ey ? 1 : -1;
  let err = dx - dy;
  let guard = 0;
  while (guard++ < 400) {
    if (x === ex && y === ey) return true;
    if (blocked(w, x, y)) return false;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
  }
  return false;
}

/* ------------------------------ PATHFINDING ------------------------------ */
class Heap {
  a: number[] = []; f: number[] = [];
  push(n: number, f: number) {
    this.a.push(n); this.f.push(f);
    let i = this.a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.f[p] <= this.f[i]) break;
      this.swap(p, i); i = p;
    }
  }
  pop(): number {
    const top = this.a[0], lastA = this.a.pop()!, lastF = this.f.pop()!;
    if (this.a.length) {
      this.a[0] = lastA; this.f[0] = lastF;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1;
        let s = i;
        if (l < this.a.length && this.f[l] < this.f[s]) s = l;
        if (r < this.a.length && this.f[r] < this.f[s]) s = r;
        if (s === i) break;
        this.swap(s, i); i = s;
      }
    }
    return top;
  }
  swap(i: number, j: number) {
    [this.a[i], this.a[j]] = [this.a[j], this.a[i]];
    [this.f[i], this.f[j]] = [this.f[j], this.f[i]];
  }
  get size() { return this.a.length; }
}

const gScore = new Float32Array(MW * MH);
const fScore = new Float32Array(MW * MH);
const cameFrom = new Int32Array(MW * MH);
const stampArr = new Int32Array(MW * MH);
let stamp = 0;

/** A* on the tile grid. Returns a list of tile indices (excluding start). */
export function findPath(w: World, sx: number, sy: number, tx: number, ty: number, maxNodes = 700): number[] | null {
  if (sx < 0 || sy < 0 || tx < 0 || ty < 0 || sx >= MW || sy >= MH || tx >= MW || ty >= MH) return null;
  if (sx === tx && sy === ty) return [];
  stamp++;
  const start = key(sx, sy), goal = key(tx, ty);
  const heap = new Heap();
  gScore[start] = 0; fScore[start] = 0; cameFrom[start] = -1; stampArr[start] = stamp;
  heap.push(start, 0);
  let nodes = 0;
  while (heap.size && nodes < maxNodes) {
    const cur = heap.pop();
    if (cur === goal) {
      const path: number[] = [];
      let c = cur;
      while (c !== start && c >= 0) { path.push(c); c = cameFrom[c]; }
      path.reverse();
      return path;
    }
    nodes++;
    const cx = cur % MW, cy = (cur / MW) | 0;
    for (let d = 0; d < 4; d++) {
      const nx = cx + (d === 0 ? 1 : d === 1 ? -1 : 0);
      const ny = cy + (d === 2 ? 1 : d === 3 ? -1 : 0);
      if (nx < 0 || ny < 0 || nx >= MW || ny >= MH) continue;
      const ni = key(nx, ny);
      if (ni === goal) { /* allow stepping onto goal even if occupied */ }
      else if (blockedForPath(w, nx, ny)) continue;
      const bar = w.barriers.get(bkey(nx, ny));
      const step = bar && bar.kind === "door" && !bar.open ? 3 : 1;
      const ng = gScore[cur] + step;
      if (stampArr[ni] !== stamp || ng < gScore[ni]) {
        stampArr[ni] = stamp; gScore[ni] = ng; cameFrom[ni] = cur;
        const h = Math.abs(nx - tx) + Math.abs(ny - ty);
        fScore[ni] = ng + h;
        heap.push(ni, fScore[ni]);
      }
    }
  }
  return null;
}

function blockedForPath(w: World, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= MW || y >= MH) return true;
  const i = key(x, y);
  const t = w.tiles[i];
  if (t === T.WALL || t === T.WATER) return true;
  if (w.trees[i]) return true;
  if (w.fsolid[i]) return true;
  const b = w.barriers.get(bkey(x, y));
  if (b && b.kind !== "door") return true;
  return false;
}

/* ---------------------------------- LOOT --------------------------------- */
export function rollLoot(kind: string, rng: () => number, luck = 1): { id: string; qty: number }[] {
  const table = LOOT[kind] || LOOT.shelf;
  const out: { id: string; qty: number }[] = [];
  const rolls = 1 + Math.floor(rng() * 2.4);
  for (let i = 0; i < rolls; i++) {
    for (const e of table) {
      if (e.p <= 0) continue;
      const p = e.p * luck * (e.rare ? 1 : 1);
      if (rng() < p) {
        out.push({ id: e.id, qty: rint(rng, e.qty[0], e.qty[1]) });
        break;
      }
    }
  }
  return out;
}

export function randomLootKind(rng: () => number): string {
  return LOOT_KEYS[Math.floor(rng() * LOOT_KEYS.length)];
}

export function buildingAt(w: World, px: number, py: number): Building | null {
  const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE);
  const i = key(tx, ty);
  const bi = w.bAt[i];
  return bi >= 0 ? w.buildings[bi] : null;
}

export function furnitureAt(w: World, px: number, py: number): FurnitureDef | null {
  const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE);
  const b = buildingAt(w, px, py);
  if (!b) return null;
  for (const f of b.furniture) if (f.x === tx && f.y === ty) return f;
  return null;
}
