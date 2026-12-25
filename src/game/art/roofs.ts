// Roof caps (the large flat areas seen from above), street details laid over
// asphalt/pavement, and floor wear. All 64×64, seamless, painted from code.
import { mk, fillNoise, px, pxw, disc, shade, rand, pick, memo, bevel, vnoise } from "./util";

export type RoofStyle = "shingle" | "tile" | "metal" | "flat" | "slate" | "gravel";

/* --------------------------------- ROOFS --------------------------------- */
function shingle(v: number, dark = false) {
  const { c, g } = mk(64);
  const base = dark ? "#3d4046" : "#4c4a47";
  fillNoise(g, 64, 64, base, 12, 6100 + v, [[16, 0.4], [4, 0.3], [1, 0.3]]);
  const r = rand(6000 + v * 7);
  const pal = dark ? ["#3d4046", "#34373d", "#464a51", "#2e3136"] : ["#564e45", "#6a5e4e", "#4e4440", "#6d6456", "#544b42"];
  const rows = 4, rh = 64 / rows;
  for (let row = 0; row < rows; row++) {
    const y = row * rh;
    const off = (row * 11 + v * 5) % 16;
    for (let x = -16; x < 64; x += 16) {
      const sx = x + off;
      const col = pick(r, pal);
      pxw(g, sx, y, 16, rh, col);
      pxw(g, sx, y, 16, 1, shade(col, 0.24));
      pxw(g, sx, y + rh - 1, 16, 2, "rgba(0,0,0,.42)");
      pxw(g, sx + 15, y, 1, rh, "rgba(0,0,0,.3)");
      pxw(g, sx + 1, y + 1, 6, 1, shade(col, 0.14));
      if (r() < 0.2) pxw(g, sx + 2 + r() * 10, y + 2 + r() * 3, 4, 2, shade(col, -0.3));
      if (r() < 0.12) pxw(g, sx + 3, y + rh - 3, 5, 2, "rgba(20,20,18,.5)");
    }
  }
  for (let i = 0; i < 4; i++) pxw(g, r() * 64, r() * 64, 4 + r() * 6, 3 + r() * 4, "rgba(70,90,50,.28)");
  for (let i = 0; i < 30; i++) pxw(g, r() * 64, r() * 64, 1, 1, "rgba(0,0,0,.28)");
  return c;
}

function tileRoof(v: number) {
  const { c, g } = mk(64);
  const pal = ["#b85a30", "#a04c28", "#c8683e", "#924222", "#b06038"];
  fillNoise(g, 64, 64, "#8a4020", 10, 6200 + v, [[8, 0.5], [2, 0.5]]);
  const r = rand(6100 + v * 3);
  const rh = 8;
  for (let row = 0; row < 64 / rh; row++) {
    const y = row * rh;
    const off = (row * 7) % 8;
    for (let x = -8; x < 64; x += 8) {
      const sx = x + off;
      const col = pick(r, pal);
      pxw(g, sx, y, 8, rh, shade(col, -0.22));
      pxw(g, sx + 1, y, 6, rh, col);
      pxw(g, sx + 2, y + 1, 3, rh - 2, shade(col, 0.2));
      pxw(g, sx + 5, y + 1, 2, rh - 2, shade(col, -0.1));
      pxw(g, sx, y + rh - 1, 8, 1, "rgba(40,16,8,.6)");
      pxw(g, sx, y, 8, 1, shade(col, 0.3));
    }
    pxw(g, 0, y, 64, 1, "rgba(40,16,8,.35)");
  }
  for (let i = 0; i < 26; i++) pxw(g, r() * 64, r() * 64, 1, 1, "rgba(255,220,190,.22)");
  for (let i = 0; i < 5; i++) pxw(g, r() * 64, r() * 64, 3, 2, "rgba(60,40,30,.4)");
  return c;
}

function metalRoof(v: number) {
  const { c, g } = mk(64);
  fillNoise(g, 64, 64, "#6a7076", 10, 6300 + v, [[16, 0.4], [4, 0.3]]);
  const r = rand(6300 + v);
  for (let x = 0; x < 64; x += 8) {
    px(g, x, 0, 1, 64, "rgba(20,22,24,.5)");
    px(g, x + 1, 0, 2, 64, "rgba(255,255,255,.2)");
    px(g, x + 4, 0, 1, 64, "rgba(20,22,24,.28)");
  }
  for (let y = 4; y < 64; y += 20) for (let x = 2; x < 64; x += 8) px(g, x, y, 2, 2, "#3a3e42");
  for (let i = 0; i < 5; i++) {
    const x = r() * 56, y = r() * 56;
    const gr = g.createRadialGradient(x, y, 1, x, y, 6 + r() * 8);
    gr.addColorStop(0, "rgba(150,80,30,.4)"); gr.addColorStop(1, "rgba(150,80,30,0)");
    g.fillStyle = gr; g.fillRect(x - 16, y - 16, 32, 32);
  }
  for (let i = 0; i < 12; i++) pxw(g, r() * 64, r() * 64, 2 + r() * 4, 1, "rgba(255,255,255,.14)");
  return c;
}

function flatRoof(v: number) {
  const { c, g } = mk(64);
  const pal = ["#3f4244", "#45484a", "#393c3e", "#4a4d4f"];
  fillNoise(g, 64, 64, pick(rand(6400 + v), pal), 14, 6400 + v, [[32, 0.35], [8, 0.3], [2, 0.35]]);
  const r = rand(6400 + v * 11);
  for (let y = 0; y < 64; y += 16) pxw(g, 0, y, 64, 1, "rgba(20,22,24,.55)");
  for (let i = 0; i < 90; i++) pxw(g, r() * 64, r() * 64, 1 + r(), 1 + r(), pick(r, ["#5a5d60", "#2e3134", "#6a6d70", "#54575a"]));
  for (let i = 0; i < 2; i++) {
    const x = r() * 44, y = r() * 44;
    px(g, x, y, 8 + r() * 14, 6 + r() * 12, "rgba(24,26,28,.35)");
  }
  for (let i = 0; i < 3; i++) {
    const x = r() * 50, y = r() * 50, rad = 6 + r() * 10;
    const gr = g.createRadialGradient(x, y, 1, x, y, rad);
    gr.addColorStop(0, "rgba(20,30,38,.5)"); gr.addColorStop(1, "rgba(20,30,38,0)");
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  if (v === 1) { bevel(g, 14, 18, 30, 24, "#7d8286", 0.3, 0.4); px(g, 16, 20, 26, 3, "#9aa0a4"); for (let i = 0; i < 5; i++) px(g, 18 + i * 5, 26, 3, 14, "#3a3e42"); px(g, 12, 42, 34, 4, "#5a5e62"); disc(g, 48, 24, 5, "#5a5e62"); px(g, 47, 14, 3, 12, "#6a6e72"); }
  else if (v === 2) { bevel(g, 20, 20, 22, 20, "#5c6166", 0.3, 0.4); px(g, 22, 22, 18, 3, "#7d8286"); disc(g, 31, 34, 6, "#3a3e42"); px(g, 14, 44, 34, 3, "rgba(20,22,24,.5)"); bevel(g, 40, 38, 16, 14, "#4a4d51", 0.3, 0.4); px(g, 42, 40, 8, 8, "#8fb4c4"); }
  else if (v === 3) { bevel(g, 18, 16, 26, 14, "#6a6f74", 0.3, 0.4); px(g, 20, 18, 22, 3, "#8d9296"); for (let i = 0; i < 4; i++) px(g, 22 + i * 5, 22, 3, 6, "#3a3e42"); bevel(g, 40, 38, 16, 14, "#585d61", 0.3, 0.4); px(g, 42, 40, 12, 3, "#7d8286"); }
  return c;
}

function slate(v: number) {
  const { c, g } = mk(64);
  const pal = ["#4a4f57", "#42474e", "#565b63", "#3b4046"];
  fillNoise(g, 64, 64, "#42474e", 8, 6500 + v, [[8, 0.5], [2, 0.5]]);
  const r = rand(6500 + v * 5);
  for (let row = 0; row < 8; row++) {
    const y = row * 8;
    const off = (row * 8) % 16;
    for (let x = -16; x < 64; x += 16) {
      const sx = x + off;
      const col = pick(r, pal);
      pxw(g, sx, y, 16, 8, col);
      pxw(g, sx, y, 16, 1, shade(col, 0.3));
      pxw(g, sx, y + 7, 16, 1, "rgba(0,0,0,.5)");
      pxw(g, sx + 15, y, 1, 8, "rgba(0,0,0,.4)");
      pxw(g, sx + 1, y + 1, 7, 1, shade(col, 0.16));
      if (r() < 0.15) pxw(g, sx + 4, y + 3, 8, 1, "rgba(0,0,0,.35)");
    }
  }
  for (let i = 0; i < 10; i++) pxw(g, r() * 64, r() * 64, 2 + r() * 5, 2 + r() * 4, "rgba(80,100,60,.25)");
  return c;
}

const rcache: Record<string, (HTMLCanvasElement | undefined)[]> = {};
export function roofTexture(style: RoofStyle, variant: number): HTMLCanvasElement {
  const v = variant & 3;
  if (style === "gravel") style = "flat";
  const row = rcache[style] || (rcache[style] = []);
  return row[v] || (row[v] = (() => {
    switch (style) {
      case "shingle": return shingle(v);
      case "tile": return tileRoof(v);
      case "metal": return metalRoof(v);
      case "flat": return flatRoof(v);
      default: return slate(v);
    }
  })());
}

export const ROOF_STYLE: Record<string, RoofStyle> = {
  house: "shingle", cabin: "shingle", barn: "metal", apartment: "flat", shop: "flat", supermarket: "flat",
  pharmacy: "flat", hospital: "flat", restaurant: "tile", office: "flat", bank: "slate", church: "slate",
  police: "flat", fire: "flat", school: "flat", university: "slate", factory: "metal", warehouse: "metal",
  gas: "flat", garage: "metal", military: "flat", shelter: "flat", camp: "shingle", radio: "flat",
};

/* ----------------------------- STREET DETAILS ----------------------------- */
export type StreetKind = "manhole" | "drain" | "pothole" | "patch" | "oil" | "litter" | "gum" | "crack" | "arrow" | "stopbar" | "weeds" | "puddle" | "grate";

function manhole() {
  const { c, g } = mk(64);
  disc(g, 32, 32, 17, "#2b2d2e");
  disc(g, 32, 32, 15.5, "#43464a");
  disc(g, 32, 32, 13, "#3a3d41");
  g.strokeStyle = "rgba(20,22,24,.7)"; g.lineWidth = 1.4;
  for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(32, 32, 3 + i * 1.9, 0, 6.28); g.stroke(); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28; g.beginPath(); g.moveTo(32 + Math.cos(a) * 4, 32 + Math.sin(a) * 4); g.lineTo(32 + Math.cos(a) * 13, 32 + Math.sin(a) * 13); g.stroke(); }
  disc(g, 32, 32, 3, "#4a4d51"); disc(g, 31, 31, 1.6, "#6a6e72");
  g.strokeStyle = "rgba(255,255,255,.16)"; g.beginPath(); g.arc(32, 32, 14.4, 3.6, 5.2); g.stroke();
  return c;
}

function drain() {
  const { c, g } = mk(64);
  px(g, 8, 16, 48, 32, "#26282a");
  bevel(g, 10, 18, 44, 28, "#4a4d51", 0.3, 0.4);
  for (let i = 0; i < 7; i++) px(g, 14 + i * 5.4, 22, 3, 20, "#15160f");
  px(g, 10, 44, 44, 2, "#2b2d2f");
  for (let i = 0; i < 10; i++) px(g, 12 + i * 4, 46 + (i % 2), 2, 1, "#6a5a4a");
  return c;
}

function pothole() {
  const { c, g } = mk(64);
  const r = rand(771);
  for (let i = 0; i < 3; i++) {
    const rad = 16 - i * 4;
    g.fillStyle = i === 0 ? "#3d3f39" : i === 1 ? "#34362f" : "#2b2c25";
    g.beginPath(); g.ellipse(32 + (r() - 0.5) * 4, 32 + (r() - 0.5) * 4, rad, rad * 0.8, r() * 3, 0, 6.28); g.fill();
  }
  g.strokeStyle = "rgba(140,140,140,.5)"; g.lineWidth = 1;
  for (let i = 0; i < 7; i++) {
    const a = r() * 6.28;
    g.beginPath(); g.moveTo(32 + Math.cos(a) * 15, 32 + Math.sin(a) * 12);
    g.lineTo(32 + Math.cos(a) * (20 + r() * 6), 32 + Math.sin(a) * (16 + r() * 5)); g.stroke();
  }
  px(g, 20, 40, 26, 3, "rgba(60,55,45,.4)");
  return c;
}

function patch() {
  const { c, g } = mk(64);
  fillNoise(g, 64, 64, "#3a3c3e", 8, 7805, [[16, 0.4], [4, 0.3]]);
  bevel(g, 6, 10, 52, 44, "#3a3c3e", 0.16, 0.22);
  g.strokeStyle = "rgba(24,26,28,.55)"; g.lineWidth = 1.2;
  g.strokeRect(7.5, 11.5, 49, 41);
  g.strokeStyle = "rgba(150,150,150,.18)";
  g.beginPath(); g.moveTo(8, 12); g.lineTo(56, 12); g.moveTo(8, 52); g.lineTo(56, 52); g.stroke();
  const r = rand(7800);
  for (let i = 0; i < 30; i++) px(g, 8 + r() * 48, 12 + r() * 40, 1, 1, r() < 0.5 ? "#4a4d50" : "#303235");
  return c;
}

function oilStain() {
  const { c, g } = mk(64);
  const r = rand(790);
  for (let i = 0; i < 3; i++) {
    const x = 26 + r() * 12, y = 26 + r() * 12, rad = 8 + r() * 12;
    const gr = g.createRadialGradient(x, y, 1, x, y, rad);
    gr.addColorStop(0, "rgba(10,10,12,.42)"); gr.addColorStop(0.7, "rgba(10,10,12,.2)"); gr.addColorStop(1, "rgba(10,10,12,0)");
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < 10; i++) disc(g, 20 + r() * 26, 20 + r() * 26, 1 + r() * 2, "rgba(10,10,12,.5)");
  return c;
}

function litter(v: number) {
  const { c, g } = mk(64);
  const r = rand(7900 + v);
  g.save(); g.translate(32, 32); g.rotate(r() * 3);
  px(g, -14, -9, 20, 14, "#ded9cb"); px(g, -14, -9, 20, 2, "#c4bfb0");
  px(g, -12, -5, 16, 1, "#7a7a72"); px(g, -12, -2, 12, 1, "#7a7a72"); px(g, -12, 1, 14, 1, "#7a7a72");
  g.restore();
  g.save(); g.translate(44, 40); g.rotate(0.6);
  px(g, -6, -8, 11, 17, "#c84a3a"); px(g, -6, -8, 11, 3, "#e8e2d4"); px(g, -5, 2, 9, 5, "#efe9dc");
  g.restore();
  for (let i = 0; i < 6; i++) { const a = r() * 6.28, d = r() * 22; disc(g, 32 + Math.cos(a) * d, 32 + Math.sin(a) * d, 1 + r() * 1.6, r() < 0.5 ? "#3a3a38" : "#6a5a4a"); }
  return c;
}

function gum() {
  const { c, g } = mk(64);
  const r = rand(7911);
  for (let i = 0; i < 14; i++) disc(g, 4 + r() * 56, 4 + r() * 56, 1.4 + r() * 1.4, r() < 0.6 ? "rgba(210,205,190,.55)" : "rgba(120,115,100,.45)");
  return c;
}

function crackNet() {
  const { c, g } = mk(64);
  const r = rand(7922);
  g.strokeStyle = "rgba(16,16,18,.7)"; g.lineWidth = 1.2; g.lineCap = "round";
  const branch = (x: number, y: number, a: number, len: number, depth: number) => {
    g.beginPath(); g.moveTo(x, y);
    let cx = x, cy = y;
    for (let i = 0; i < len; i++) { cx += Math.cos(a + (r() - 0.5) * 0.7) * 3; cy += Math.sin(a + (r() - 0.5) * 0.7) * 3; g.lineTo(cx, cy); }
    g.stroke();
    if (depth > 0) { branch(cx, cy, a + 0.7, len * 0.6, depth - 1); branch(cx, cy, a - 0.7, len * 0.5, depth - 1); }
  };
  for (let i = 0; i < 2; i++) branch(r() * 64, r() * 64, r() * 6.28, 7 + r() * 6, 2);
  return c;
}

function arrow() {
  const { c, g } = mk(64);
  px(g, 26, 12, 12, 30, "rgba(232,226,205,.8)");
  g.fillStyle = "rgba(232,226,205,.8)";
  g.beginPath(); g.moveTo(32, 56); g.lineTo(18, 36); g.lineTo(46, 36); g.closePath(); g.fill();
  px(g, 27, 12, 10, 3, "rgba(255,255,255,.5)");
  const r = rand(7933);
  for (let i = 0; i < 16; i++) px(g, 20 + r() * 24, 14 + r() * 40, 2, 2, "rgba(60,60,58,.5)");
  return c;
}

function stopBar() {
  const { c, g } = mk(64);
  px(g, 0, 14, 64, 34, "rgba(232,226,205,.82)");
  px(g, 0, 14, 64, 3, "rgba(255,255,255,.5)");
  const r = rand(7944);
  for (let i = 0; i < 30; i++) px(g, r() * 64, 16 + r() * 30, 3, 2, "rgba(60,60,58,.45)");
  return c;
}

function weeds() {
  const { c, g } = mk(64);
  const r = rand(7955);
  for (let i = 0; i < 24; i++) {
    const x = r() * 64, y = r() * 64, h = 4 + r() * 9;
    const col = pick(r, ["#3f5c26", "#4f7030", "#2f4a1e", "#6a8a3c"]);
    px(g, x, y - h, 1.6, h, col);
    px(g, x - 2, y - h * 0.6, 2, 1.6, shade(col, 0.15));
    px(g, x + 1.6, y - h * 0.75, 2.4, 1.6, shade(col, -0.2));
  }
  for (let i = 0; i < 5; i++) disc(g, r() * 64, r() * 64, 1.4, pick(r, ["#e8d060", "#e8e6da", "#d88a4a"]));
  return c;
}

function puddle(f: number) {
  const { c, g } = mk(64);
  const r = rand(7966 + f);
  g.fillStyle = "rgba(24,34,42,.72)";
  g.beginPath(); g.ellipse(32, 34, 22 + r() * 4, 13 + r() * 3, 0.2, 0, 6.28); g.fill();
  g.fillStyle = "rgba(120,160,185,.35)";
  g.beginPath(); g.ellipse(30, 31, 14, 7, 0.2, 0, 6.28); g.fill();
  px(g, 22, 28, 14, 1.6, "rgba(220,240,250,.55)");
  const shift = (f * 7) % 20;
  px(g, 16 + shift, 36, 8, 1, "rgba(200,230,245,.3)");
  g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = 1;
  g.beginPath(); g.ellipse(32, 34, 22 + r() * 4, 13 + r() * 3, 0.2, 0, 6.28); g.stroke();
  return c;
}

function grate() {
  const { c, g } = mk(64);
  bevel(g, 12, 18, 40, 28, "#54585c", 0.3, 0.4);
  for (let i = 0; i < 6; i++) px(g, 15 + i * 6, 21, 3.4, 22, "#16171a");
  px(g, 12, 44, 40, 2, "#33363a");
  return c;
}

const scache: Record<string, (HTMLCanvasElement | undefined)[]> = {};
export function streetTexture(kind: StreetKind, frame = 0): HTMLCanvasElement {
  const f = frame % 3;
  const row = scache[kind] || (scache[kind] = []);
  return row[f] || (row[f] = (() => {
    switch (kind) {
      case "manhole": return manhole();
      case "drain": return drain();
      case "pothole": return pothole();
      case "patch": return patch();
      case "oil": return oilStain();
      case "litter": return litter(frame);
      case "gum": return gum();
      case "crack": return crackNet();
      case "arrow": return arrow();
      case "stopbar": return stopBar();
      case "weeds": return weeds();
      case "puddle": return puddle(f);
      case "grate": return grate();
      default: return gum();
    }
  })());
}

/** Which (if any) street detail belongs on a road/pavement tile. */
export function streetKindFor(t: number, hx: number, hy: number, seed: number, wet: boolean): StreetKind | null {
  const r = ((hx * 73856093) ^ (hy * 19349663) ^ seed) >>> 0;
  const roll = (r % 1000) / 1000;
  if (wet && roll < 0.06) return "puddle";
  if (t === 1 || t === 13) {
    if (roll < 0.004) return "manhole";
    if (roll < 0.011) return "drain";
    if (roll < 0.007) return "pothole";
    if (roll < 0.016) return "patch";
    if (roll < 0.026) return "oil";
    if (roll < 0.078) return "crack";
    if (roll < 0.088) return "litter";
    if (roll < 0.092) return "arrow";
    if (roll < 0.096) return "stopbar";
    if (roll < 0.103) return "grate";
    return null;
  }
  if (t === 2) {
    if (roll < 0.02) return "weeds";
    if (roll < 0.045) return "crack";
    if (roll < 0.075) return "gum";
    if (roll < 0.085) return "litter";
    if (roll < 0.09) return "grate";
    return null;
  }
  if (t === 11 || t === 9) {
    if (roll < 0.03) return "litter";
    if (roll < 0.055) return "crack";
    return null;
  }
  if (t === 0 && roll < 0.012) return "weeds";
  return null;
}

/* ------------------------------ FLOOR WEAR -------------------------------- */
export function floorWear(variant: number): HTMLCanvasElement | null {
  const v0 = variant & 3;
  if (v0 === 3) return null;
  return memo(`fw:${v0}`, () => {
    const { c, g } = mk(64);
    const r = rand(9100 + variant);
    const v = variant & 3;
    if (v === 0) {
      for (let i = 0; i < 5; i++) {
        const x = r() * 54, y = r() * 54, rad = 5 + r() * 11;
        const gr = g.createRadialGradient(x, y, 1, x, y, rad);
        gr.addColorStop(0, "rgba(60,50,38,.16)"); gr.addColorStop(1, "rgba(60,50,38,0)");
        g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      for (let i = 0; i < 6; i++) {
        const x = r() * 50, y = r() * 50;
        g.strokeStyle = "rgba(30,24,16,.2)"; g.lineWidth = 1;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3 + r() * 8, y + (r() - 0.5) * 6); g.stroke();
      }
    } else if (v === 1) {
      const x = 16 + r() * 30, y = 16 + r() * 30, rad = 7 + r() * 9;
      const gr = g.createRadialGradient(x, y, 1, x, y, rad);
      gr.addColorStop(0, "rgba(70,40,20,.4)"); gr.addColorStop(0.7, "rgba(70,40,20,.2)"); gr.addColorStop(1, "rgba(70,40,20,0)");
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      for (let i = 0; i < 6; i++) disc(g, x + (r() - 0.5) * rad * 2.6, y + (r() - 0.5) * rad * 2.6, 1 + r() * 2, "rgba(70,40,20,.3)");
    } else {
      for (let i = 0; i < 14; i++) {
        const x = r() * 60, y = r() * 60;
        const col = pick(r, ["rgba(190,215,225,.6)", "rgba(90,80,64,.55)", "rgba(230,226,214,.5)", "rgba(40,36,30,.5)"]);
        px(g, x, y, 1 + r() * 3, 1 + r() * 2, col);
      }
      for (let i = 0; i < 3; i++) {
        const x = r() * 56, y = r() * 56;
        g.strokeStyle = "rgba(220,235,240,.5)"; g.lineWidth = 1;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + 4 + r() * 6, y + 3 + r() * 4); g.stroke();
      }
    }
    return c;
  });
}
void vnoise;
