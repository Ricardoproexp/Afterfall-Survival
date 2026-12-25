// Humans and zombies: 64×64 sprites, 4 facings × 4 walk frames, composited from
// the survivor's real look + gear so clothes/hair/backpack show up in the world.
import { mk, px, bevel, disc, shade, finish, memo, rand, pick, mix } from "./util";

export type Dir = 0 | 1 | 2 | 3; // down, up, left, right

export interface PersonOpts {
  skin: string; hair: string; shirt: string; pants?: string;
  style?: string; beard?: string; female?: boolean; hat?: string; glasses?: boolean;
  backpack?: boolean; vest?: boolean; helmet?: boolean; coat?: boolean; armed?: boolean;
}

const key = (o: PersonOpts) =>
  [o.skin, o.hair, o.shirt, o.pants, o.style, o.beard, o.female ? 1 : 0, o.hat, o.glasses ? 1 : 0, o.backpack ? 1 : 0, o.vest ? 1 : 0, o.helmet ? 1 : 0, o.coat ? 1 : 0, o.armed ? 1 : 0].join("|");

function limb(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string) {
  px(g, x, y, w, h, col);
  px(g, x, y, w, 1, shade(col, 0.2));
  px(g, x, y, 1, h, shade(col, 0.1));
  px(g, x + w - 1, y + 1, 1, h - 1, shade(col, -0.25));
  px(g, x, y + h - 1, w, 1, shade(col, -0.25));
}

function hairFront(g: CanvasRenderingContext2D, o: PersonOpts, hair: string) {
  const style = o.style || "Curto";
  const hl = shade(hair, 0.22);
  if (style === "Rapado") { px(g, 24, 6, 16, 3, mix(o.skin, hair, 0.6)); px(g, 24, 6, 16, 1, hl); return; }
  px(g, 23, 5, 18, 6, hair); px(g, 24, 5, 16, 1, hl); px(g, 25, 6, 5, 1, hl);
  px(g, 23, 10, 3, 6, hair); px(g, 38, 10, 3, 6, hair);
  if (style === "Médio") { px(g, 23, 9, 18, 4, hair); px(g, 22, 10, 3, 13, hair); px(g, 39, 10, 3, 13, hair); px(g, 26, 12, 4, 2, hair); }
  else if (style === "Coque") { disc(g, 32, 4, 4.5, hair); px(g, 29, 2, 6, 1, hl); }
  else if (style === "Desgrenhado") { px(g, 22, 4, 20, 7, hair); px(g, 24, 2, 3, 3, hair); px(g, 30, 1, 3, 4, hair); px(g, 36, 2, 3, 3, hair); px(g, 22, 10, 4, 5, hair); px(g, 38, 10, 4, 5, hair); }
  else px(g, 25, 10, 14, 1, hair);
  if (o.female) { px(g, 21, 8, 4, 24, hair); px(g, 39, 8, 4, 24, hair); px(g, 21, 8, 1, 24, hl); }
}

function hatFront(g: CanvasRenderingContext2D, o: PersonOpts, dir: Dir) {
  const col = "#a8402e";
  if (o.helmet) {
    px(g, 22, 3, 20, 9, "#6b705e"); px(g, 23, 3, 18, 1, "#9aa086"); px(g, 21, 11, 22, 2, "#4d5144"); px(g, 26, 5, 6, 2, "rgba(255,255,255,.3)");
    return;
  }
  if (o.hat === "Boné") {
    px(g, 23, 4, 18, 7, col); px(g, 24, 4, 16, 1, shade(col, 0.3)); px(g, 31, 3, 2, 2, shade(col, -0.3));
    if (dir === 0) px(g, 22, 10, 20, 3, shade(col, -0.25));
  } else if (o.hat === "Gorro") {
    px(g, 23, 3, 18, 9, "#3a5a7a"); px(g, 23, 10, 18, 3, "#2a4260"); px(g, 24, 3, 16, 1, "#6a8aaa"); for (let i = 0; i < 6; i++) px(g, 24 + i * 3, 5, 1, 4, "rgba(0,0,0,.2)"); disc(g, 32, 3, 2.5, "#d8d8d0");
  }
}

export function humanTex(o: PersonOpts, dir: Dir, frame: number): HTMLCanvasElement {
  return memo(`h:${key(o)}:${dir}:${frame}`, () => {
    const cv = mk(64);
    const g = cv.g;
    const f = frame & 3;
    const sw = [0, 1, 0, -1][f];
    const bob = f & 1 ? 1 : 0;
    const skin = o.skin, skinD = shade(skin, -0.2), skinL = shade(skin, 0.12);
    const coatCol = o.coat ? mix(o.shirt, "#6a5238", 0.55) : o.shirt;
    const shirt = coatCol, pants = o.pants || "#3d4450", shoe = "#1d1e1b";
    const hair = o.hair;
    const legLen = 13;
    const pack = "#475036";

    const legsFront = () => {
      limb(g, 23, 41, 8, legLen + sw * 3, pants); limb(g, 33, 41, 8, legLen - sw * 3, pants);
      limb(g, 22, 41 + legLen + sw * 3 - 3, 10, 5, shoe); limb(g, 32, 41 + legLen - sw * 3 - 3, 10, 5, shoe);
      px(g, 23, 41 + legLen + sw * 3 - 3, 8, 1, "rgba(255,255,255,.18)"); px(g, 33, 41 + legLen - sw * 3 - 3, 8, 1, "rgba(255,255,255,.18)");
    };
    const upper = (fn: () => void) => { g.save(); g.translate(0, -bob); fn(); g.restore(); };

    if (dir === 0 || dir === 1) {
      const back = dir === 1;
      legsFront();
      upper(() => {
        // far arms (behind torso when armed they are drawn by renderer)
        const armCol = shade(shirt, -0.08);
        if (!o.armed) {
          limb(g, 14, 24 + sw * 2, 7, 13, armCol); px(g, 14, 37 + sw * 2, 7, 4, skin);
          limb(g, 43, 24 - sw * 2, 7, 13, armCol); px(g, 43, 37 - sw * 2, 7, 4, skin);
        } else { limb(g, 16, 24, 6, 8, armCol); limb(g, 42, 24, 6, 8, armCol); }
        // torso
        limb(g, 21, 23, 22, 19, shirt);
        px(g, 21, 24, 22, 1, shade(shirt, 0.25));
        px(g, 30, 25, 4, 15, shade(shirt, back ? -0.2 : -0.06));
        px(g, 21, 40, 22, 2, "#2a2420"); px(g, 30, 40, 4, 2, "#c8aa5a");
        if (o.coat) { px(g, 20, 41, 24, 7, shade(shirt, -0.12)); px(g, 20, 47, 24, 1, "rgba(0,0,0,.3)"); px(g, 31, 41, 2, 7, "rgba(0,0,0,.3)"); }
        if (o.vest) { limb(g, 23, 25, 18, 15, "#3a403d"); px(g, 31, 25, 2, 15, "#262a28"); limb(g, 24, 33, 6, 5, "#4a514d"); limb(g, 34, 33, 6, 5, "#4a514d"); px(g, 23, 25, 18, 1, "#666e69"); }
        if (back) {
          if (o.backpack) { limb(g, 22, 23, 20, 20, pack); px(g, 22, 23, 20, 7, shade(pack, -0.2)); limb(g, 26, 33, 12, 7, shade(pack, 0.08)); px(g, 30, 29, 4, 3, "#c8aa5a"); px(g, 22, 43, 20, 1, "rgba(0,0,0,.4)"); px(g, 20, 26, 2, 12, "#2a3420"); px(g, 42, 26, 2, 12, "#2a3420"); }
          else px(g, 31, 24, 2, 16, "rgba(0,0,0,.18)");
        } else {
          px(g, 28, 23, 8, 4, skinD); px(g, 29, 23, 6, 3, skin);
          if (o.backpack) { px(g, 24, 24, 3, 17, "#2a3420"); px(g, 37, 24, 3, 17, "#2a3420"); px(g, 27, 31, 10, 1, "#2a3420"); px(g, 31, 30, 2, 3, "#c8aa5a"); }
        }
        // head
        px(g, 28, 20, 8, 4, skinD);
        px(g, 24, 7, 16, 15, skin); px(g, 23, 9, 1, 11, skin); px(g, 40, 9, 1, 11, skin);
        g.clearRect(24, 7, 1, 1); g.clearRect(39, 7, 1, 1); g.clearRect(24, 21, 1, 1); g.clearRect(39, 21, 1, 1);
        px(g, 24, 7, 16, 1, skinL); px(g, 24, 19, 16, 3, "rgba(0,0,0,.10)");
        if (!back) {
          px(g, 22, 13, 2, 5, skinD); px(g, 40, 13, 2, 5, skinD);
          px(g, 26, 13, 5, 4, "#efece3"); px(g, 34, 13, 5, 4, "#efece3");
          px(g, 28, 14, 3, 3, "#2b2118"); px(g, 35, 14, 3, 3, "#2b2118"); px(g, 28, 14, 1, 1, "#fff"); px(g, 35, 14, 1, 1, "#fff");
          px(g, 26, 11, 5, 1, shade(hair, -0.2)); px(g, 34, 11, 5, 1, shade(hair, -0.2));
          px(g, 31, 15, 3, 4, skinD); px(g, 32, 18, 2, 1, skinL);
          px(g, 29, 20, 6, 1, "#7a4038"); px(g, 30, 21, 4, 1, shade("#7a4038", 0.2));
          if (o.beard === "Barba cheia") { px(g, 24, 16, 16, 7, hair); px(g, 24, 16, 3, 3, hair); px(g, 37, 16, 3, 3, hair); px(g, 29, 20, 6, 1, "#4a2a24"); px(g, 28, 18, 8, 1, shade(hair, 0.15)); }
          else if (o.beard === "Barba por fazer") px(g, 24, 17, 16, 5, "rgba(30,22,16,.62)");
          else if (o.beard === "Bigode") px(g, 27, 18, 10, 2, hair);
          if (o.glasses) { px(g, 24, 12, 16, 1, "#15160f"); for (const x of [25, 33]) { px(g, x, 12, 7, 6, "#15160f"); px(g, x + 1, 13, 5, 4, "rgba(150,205,230,.85)"); px(g, x + 1, 13, 2, 1, "#fff"); } px(g, 32, 13, 1, 2, "#15160f"); }
          hairFront(g, o, hair);
          // fringe: hair stays above the eyes
          if (o.style !== "Rapado") px(g, 24, 10, 16, 1, hair);
        } else {
          // back of head
          px(g, 23, 6, 18, 14, hair); px(g, 24, 6, 16, 1, shade(hair, 0.25)); px(g, 31, 9, 2, 9, shade(hair, -0.2));
          if (o.style === "Rapado") px(g, 24, 8, 16, 11, mix(skin, hair, 0.5));
          if (o.style === "Coque") disc(g, 32, 4, 4.5, hair);
          if (o.style === "Desgrenhado") { px(g, 24, 2, 3, 4, hair); px(g, 30, 1, 3, 5, hair); px(g, 36, 2, 3, 4, hair); }
          if (o.female) px(g, 22, 8, 20, 26, hair);
          if (o.female) px(g, 31, 12, 2, 20, shade(hair, -0.2));
        }
        hatFront(g, o, dir);
      });
    } else {
      // side view (drawn facing left, mirrored for right)
      const left = dir === 2;
      g.save();
      if (!left) { g.translate(64, 0); g.scale(-1, 1); }
      // legs: back leg darker
      limb(g, 31 + sw * 4, 41, 8, legLen, shade(pants, -0.18)); limb(g, 30 + sw * 4, 41 + legLen - 3, 11, 5, shade(shoe, 0.0));
      limb(g, 25 - sw * 4, 41, 8, legLen, pants); limb(g, 22 - sw * 4, 41 + legLen - 3, 12, 5, shoe); px(g, 23 - sw * 4, 41 + legLen - 3, 10, 1, "rgba(255,255,255,.2)");
      upper(() => {
        if (!o.armed) limb(g, 31 + sw * 3, 24, 6, 13, shade(shirt, -0.3));
        if (o.backpack) { limb(g, 36, 24, 10, 17, pack); px(g, 36, 24, 10, 5, shade(pack, -0.2)); limb(g, 40, 32, 6, 6, shade(pack, 0.08)); px(g, 38, 28, 2, 3, "#c8aa5a"); }
        limb(g, 25, 23, 15, 19, shirt); px(g, 25, 24, 15, 1, shade(shirt, 0.25)); px(g, 25, 40, 15, 2, "#2a2420");
        if (o.coat) { px(g, 24, 41, 17, 7, shade(shirt, -0.12)); px(g, 24, 47, 17, 1, "rgba(0,0,0,.3)"); }
        if (o.vest) { limb(g, 26, 25, 12, 15, "#3a403d"); limb(g, 27, 33, 8, 5, "#4a514d"); }
        if (!o.armed) { limb(g, 28 - sw * 3, 24, 7, 13, shade(shirt, -0.06)); px(g, 28 - sw * 3, 37, 7, 4, skin); }
        else limb(g, 27, 24, 7, 8, shade(shirt, -0.06));
        // head profile
        px(g, 27, 20, 7, 4, skinD);
        px(g, 24, 7, 15, 15, skin); px(g, 21, 14, 4, 4, skin); px(g, 21, 15, 1, 3, skinD); px(g, 24, 7, 15, 1, skinL);
        g.clearRect(24, 7, 1, 1); g.clearRect(38, 7, 1, 1);
        px(g, 25, 19, 14, 3, "rgba(0,0,0,.10)");
        px(g, 26, 13, 5, 4, "#efece3"); px(g, 26, 14, 3, 3, "#2b2118"); px(g, 26, 14, 1, 1, "#fff");
        px(g, 26, 11, 5, 1, shade(hair, -0.2));
        px(g, 24, 20, 4, 1, "#7a4038");
        px(g, 33, 14, 3, 5, skinD);
        if (o.beard === "Barba cheia") { px(g, 24, 17, 12, 6, hair); px(g, 21, 18, 3, 3, hair); }
        else if (o.beard === "Barba por fazer") px(g, 24, 17, 12, 5, "rgba(30,22,16,.62)");
        else if (o.beard === "Bigode") px(g, 22, 18, 5, 2, hair);
        if (o.glasses) { px(g, 24, 12, 13, 1, "#15160f"); px(g, 24, 12, 7, 6, "#15160f"); px(g, 25, 13, 5, 4, "rgba(150,205,230,.85)"); }
        // hair (back + top)
        const st = o.style || "Curto";
        if (st === "Rapado") { px(g, 24, 6, 15, 3, mix(skin, hair, 0.6)); }
        else {
          px(g, 24, 5, 16, 6, hair); px(g, 25, 5, 14, 1, shade(hair, 0.25)); px(g, 33, 8, 7, 12, hair); px(g, 24, 9, 4, 3, hair);
          if (st === "Médio") { px(g, 33, 8, 7, 17, hair); }
          if (st === "Coque") disc(g, 36, 4, 4.5, hair);
          if (st === "Desgrenhado") { px(g, 26, 2, 3, 4, hair); px(g, 32, 1, 3, 5, hair); px(g, 37, 3, 3, 4, hair); }
          if (o.female) px(g, 33, 8, 7, 26, hair);
        }
        // hat
        if (o.helmet) { px(g, 22, 3, 19, 9, "#6b705e"); px(g, 23, 3, 17, 1, "#9aa086"); px(g, 21, 11, 21, 2, "#4d5144"); }
        else if (o.hat === "Boné") { px(g, 23, 4, 17, 7, "#a8402e"); px(g, 24, 4, 15, 1, "#d8644a"); px(g, 16, 10, 11, 3, "#7a2a20"); }
        else if (o.hat === "Gorro") { px(g, 23, 3, 17, 9, "#3a5a7a"); px(g, 23, 10, 17, 3, "#2a4260"); disc(g, 31, 3, 2.5, "#d8d8d0"); }
      });
      g.restore();
    }
    return finish(cv);
  });
}

/* ------------------------------------ ZOMBIES ------------------------------------ */
export interface ZSpec { id: string; skin: string; cloth: string; eye: string }

export function zombieTex(z: ZSpec, dir: Dir, frame: number): HTMLCanvasElement {
  return memo(`z:${z.id}:${dir}:${frame & 3}`, () => {
    const cv = mk(64);
    const g = cv.g;
    const f = frame & 3;
    const sw = [0, 1, 0, -1][f];
    const lurch = f & 1 ? 1 : 0;
    const r = rand(z.id.length * 977 + dir * 13);
    const skin = z.skin, skinD = shade(skin, -0.28), skinL = shade(skin, 0.1);
    const lean = z.id === "runner" || z.id === "stalker";
    const bulk = z.id === "brute" || z.id === "armored" || z.id === "breaker";
    const hunch = z.id === "crawler" ? 4 : 0;
    const cloth = z.cloth;
    const hood = z.id === "stalker";
    const tw = bulk ? 28 : lean ? 18 : 22; // torso width
    const tx = 32 - tw / 2;
    const lw = bulk ? 10 : lean ? 6 : 8;
    const blood = "#7a1812", bloodD = "#4a0e0a";
    const pants = shade(cloth, -0.35);

    const torn = () => {
      for (let i = 0; i < 4; i++) { const x = tx + 1 + r() * (tw - 5), y = 25 + hunch + r() * 14; px(g, x, y, 2 + r() * 3, 2 + r() * 3, r() < 0.5 ? skinD : bloodD); }
      for (let i = 0; i < 3; i++) px(g, tx + r() * (tw - 3), 24 + hunch + r() * 15, 3, 2, blood);
      px(g, tx, 38 + hunch, 3, 4, "rgba(0,0,0,0)");
    };

    const legs = () => {
      limb(g, 32 - lw - 1, 42 + hunch, lw, 12 + sw * 3 - hunch, pants); limb(g, 33, 42 + hunch, lw, 12 - sw * 3 - hunch, pants);
      limb(g, 32 - lw - 2, 50 + sw * 3, lw + 2, 4, "#2a2723"); limb(g, 32, 50 - sw * 3, lw + 2, 4, "#2a2723");
      px(g, 32 - lw - 1, 44 + hunch, 2, 3, skinD); px(g, 34, 45 + hunch, 3, 3, skinD); // torn trousers showing skin
    };

    const face = (hy: number, hx = 0) => {
      px(g, 24 + hx, hy, 16, 15, skin); px(g, 24 + hx, hy, 16, 1, skinL); px(g, 24 + hx, hy + 11, 16, 4, "rgba(0,0,0,.14)");
      g.clearRect(24 + hx, hy, 1, 1); g.clearRect(39 + hx, hy, 1, 1);
      px(g, 25 + hx, hy + 5, 6, 4, "#1a1410"); px(g, 33 + hx, hy + 5, 6, 4, "#1a1410");
      px(g, 27 + hx, hy + 6, 3, 3, z.eye); px(g, 35 + hx, hy + 6, 3, 3, z.eye); px(g, 28 + hx, hy + 7, 1, 1, "#fff"); px(g, 36 + hx, hy + 7, 1, 1, "#fff");
      px(g, 31 + hx, hy + 8, 3, 3, skinD);
      if (z.id === "screamer") { px(g, 27 + hx, hy + 11, 10, 4, "#1a0808"); px(g, 28 + hx, hy + 11, 8, 1, "#e8e4d0"); px(g, 29 + hx, hy + 14, 6, 1, "#7a1812"); }
      else { px(g, 27 + hx, hy + 12, 10, 3, "#2a0c0a"); px(g, 28 + hx, hy + 12, 2, 1, "#e0dcc8"); px(g, 33 + hx, hy + 12, 3, 1, "#e0dcc8"); }
      px(g, 27 + hx, hy + 14, 10, 2, blood); px(g, 29 + hx, hy + 16, 2, 3, blood); px(g, 34 + hx, hy + 16, 2, 2, bloodD);
      if (z.id === "spitter") { px(g, 28 + hx, hy + 15, 8, 4, "#9fe07a"); px(g, 30 + hx, hy + 19, 2, 3, "#b8f090"); }
      px(g, 26 + hx, hy + 2, 3, 3, skinD); // sores
      px(g, 36 + hx, hy + 9, 2, 2, bloodD);
    };

    const hairPatch = (hy: number) => {
      if (hood) return;
      px(g, 24, hy, 6, 3, "#2a2018"); px(g, 33, hy - 1, 6, 3, "#2a2018"); px(g, 24, hy + 3, 2, 5, "#2a2018");
    };

    const gear = (hy: number) => {
      if (hood) { px(g, 22, hy - 3, 20, 14, "#23262b"); px(g, 24, hy + 2, 16, 9, "#0f1013"); px(g, 22, hy - 3, 20, 1, "#3a3f47"); px(g, 26, hy + 5, 4, 3, z.eye); px(g, 34, hy + 5, 4, 3, z.eye); px(g, 27, hy + 6, 2, 1, "#fff"); px(g, 35, hy + 6, 2, 1, "#fff"); }
      if (z.id === "breaker") { px(g, 22, hy - 4, 20, 8, "#d8b020"); px(g, 21, hy + 3, 22, 2, "#b89014"); px(g, 24, hy - 4, 16, 1, "#f4d860"); px(g, 30, hy - 4, 4, 8, "#e8c030"); }
      if (z.id === "armored") { px(g, 22, hy - 4, 20, 10, "#6a7078"); px(g, 21, hy + 5, 22, 2, "#4a5057"); px(g, 24, hy - 4, 16, 1, "#aeb4ba"); px(g, 26, hy + 2, 12, 2, "#1a1c1e"); }
    };

    const upper = (fn: () => void) => { g.save(); g.translate(0, -lurch); fn(); g.restore(); };
    const torso = (y0: number) => {
      limb(g, tx, y0, tw, 19 - hunch, cloth); px(g, tx, y0 + 1, tw, 1, shade(cloth, 0.2)); px(g, tx, y0 + 17 - hunch, tw, 2, "rgba(0,0,0,.25)");
      torn();
      if (z.id === "armored") { limb(g, tx + 2, y0 + 1, tw - 4, 14 - hunch, "#5a6168"); px(g, 31, y0 + 1, 2, 14, "#3a4046"); limb(g, tx, y0, 6, 6, "#6a7078"); limb(g, tx + tw - 6, y0, 6, 6, "#6a7078"); }
      if (z.id === "breaker") { limb(g, tx + 2, y0 + 1, tw - 4, 15, "#d8782a"); px(g, tx + 4, y0 + 7, tw - 8, 2, "#e8e4d0"); px(g, tx + 4, y0 + 11, tw - 8, 2, "#e8e4d0"); }
      if (z.id === "spitter") { px(g, 28, y0 + 4, 8, 8, "rgba(120,220,90,.55)"); px(g, 30, y0 + 6, 4, 4, "rgba(190,255,150,.8)"); }
    };

    if (dir === 0 || dir === 1) {
      const back = dir === 1;
      legs();
      if (back) {
        // arms reach upward/away (drawn behind head)
        upper(() => {
          limb(g, tx - 5, 2, lw - 1, 26, cloth); px(g, tx - 5, 0, lw - 1, 5, skin); px(g, tx - 4, 0, 1, 2, skinD);
          limb(g, tx + tw - 2, 2, lw - 1, 26, cloth); px(g, tx + tw - 2, 0, lw - 1, 5, skin); px(g, tx + tw, 0, 1, 2, skinD);
        });
      }
      upper(() => {
        torso(24 + hunch);
        if (back) {
          px(g, 31, 25 + hunch, 2, 14, "rgba(0,0,0,.22)");
          px(g, 23, 9 + hunch, 18, 12, "#2a2018"); px(g, 24, 8 + hunch, 16, 3, "#34281e"); px(g, 24, 10 + hunch, 16, 11, mix(skin, "#2a2018", 0.35)); px(g, 28, 20 + hunch, 8, 3, skinD);
          if (hood) px(g, 22, 6 + hunch, 20, 16, "#23262b");
          if (z.id === "armored" || z.id === "breaker") gear(9 + hunch);
        } else {
          px(g, 28, 21 + hunch, 8, 4, skinD);
          face(8 + hunch, lurch ? 1 : -1);
          hairPatch(7 + hunch);
          gear(8 + hunch);
          // arms stretched toward the viewer
          limb(g, tx - 2, 28 + hunch, lw - 1, 17, cloth); px(g, tx - 2, 41 + hunch, lw - 1, 6, skin); px(g, tx - 1, 46 + hunch, 2, 2, skinD); px(g, tx + 1, 46 + hunch, 2, 2, bloodD);
          limb(g, tx + tw - lw + 3, 28 + hunch, lw - 1, 17, cloth); px(g, tx + tw - lw + 3, 41 + hunch, lw - 1, 6, skin); px(g, tx + tw - lw + 4, 46 + hunch, 2, 2, skinD);
        }
      });
    } else {
      const left = dir === 2;
      g.save();
      if (!left) { g.translate(64, 0); g.scale(-1, 1); }
      limb(g, 31 + sw * 4, 42 + hunch, lw, 12 - hunch, shade(pants, -0.2)); limb(g, 30 + sw * 4, 50, lw + 3, 4, "#2a2723");
      limb(g, 25 - sw * 4, 42 + hunch, lw, 12 - hunch, pants); limb(g, 22 - sw * 4, 50, lw + 4, 4, "#2a2723");
      upper(() => {
        // far arm (stretched forward)
        limb(g, 6, 28 + hunch, 22, 6, shade(cloth, -0.25)); px(g, 2, 27 + hunch, 6, 6, skinD);
        limb(g, 25, 23 + hunch, 15, 19 - hunch, cloth); px(g, 25, 24 + hunch, 15, 1, shade(cloth, 0.2));
        for (let i = 0; i < 3; i++) px(g, 26 + r() * 10, 26 + hunch + r() * 12, 3, 3, i % 2 ? bloodD : skinD);
        px(g, 27, 33 + hunch, 6, 2, blood);
        if (z.id === "armored") limb(g, 26, 24 + hunch, 13, 12, "#5a6168");
        if (z.id === "breaker") limb(g, 26, 24 + hunch, 13, 15, "#d8782a");
        px(g, 28, 20 + hunch, 7, 4, skinD);
        px(g, 23, 8 + hunch, 15, 15, skin); px(g, 19, 15 + hunch, 4, 4, skin); px(g, 23, 8 + hunch, 15, 1, skinL); px(g, 24, 20 + hunch, 14, 3, "rgba(0,0,0,.12)");
        px(g, 24, 13 + hunch, 6, 5, "#1a1410"); px(g, 25, 14 + hunch, 3, 3, z.eye); px(g, 26, 15 + hunch, 1, 1, "#fff");
        px(g, 21, 21 + hunch, 9, 3, "#2a0c0a"); px(g, 21, 24 + hunch, 9, 2, blood); px(g, 22, 21 + hunch, 2, 1, "#e0dcc8");
        px(g, 34, 14 + hunch, 3, 5, skinD);
        if (!hood) { px(g, 24, 6 + hunch, 14, 4, "#2a2018"); px(g, 33, 9 + hunch, 6, 8, "#2a2018"); }
        else { px(g, 22, 4 + hunch, 19, 18, "#23262b"); px(g, 23, 11 + hunch, 8, 8, "#0f1013"); px(g, 24, 14 + hunch, 4, 3, z.eye); }
        if (z.id === "breaker") { px(g, 22, 3 + hunch, 19, 8, "#d8b020"); px(g, 15, 9 + hunch, 9, 2, "#b89014"); }
        if (z.id === "armored") { px(g, 22, 3 + hunch, 19, 9, "#6a7078"); px(g, 21, 11 + hunch, 20, 2, "#4a5057"); }
        // near arm stretched forward
        limb(g, 4, 31 + hunch, 24, 6, cloth); px(g, 0, 30 + hunch, 7, 7, skin); px(g, 1, 36 + hunch, 2, 2, skinD); px(g, 4, 36 + hunch, 2, 2, bloodD);
      });
      g.restore();
    }
    return finish(cv);
  });
}

const zcache: Record<string, (HTMLCanvasElement | undefined)[]> = {};
/** Pre-indexed zombie sprite: no string keys are built per frame. */
export function zombieSprite(z: ZSpec, dir: Dir, frame: number): HTMLCanvasElement {
  const row = zcache[z.id] || (zcache[z.id] = []);
  const k = (dir & 3) * 4 + (frame & 3);
  return row[k] || (row[k] = zombieTex(z, dir, frame));
}

export function pickLook(seed: () => number) {
  return {
    style: pick(seed, ["Curto", "Médio", "Rapado", "Coque", "Desgrenhado"]),
    beard: pick(seed, ["Nenhuma", "Nenhuma", "Barba cheia", "Barba por fazer", "Bigode"]),
    hat: pick(seed, ["Nenhum", "Nenhum", "Nenhum", "Boné", "Gorro"]),
    glasses: seed() < 0.2,
  };
}
