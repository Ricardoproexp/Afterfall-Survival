// 64×64 terrain, floor and wall textures painted from code (seamless).
import { mk, fillNoise, pxw, px, rand, shade, mix, pick, memo, bevel, grad } from "./util";

const G = "#4a6230";

/* ------------------------------ TERRAIN ------------------------------ */
function grass(v: number) {
  const { c, g } = mk(64);
  fillNoise(g, 64, 64, G, 30, 101 + v * 13, [[32, 0.3], [16, 0.35], [8, 0.3], [2, 0.15]]);
  const r = rand(1000 + v);
  // broad tonal patches: damp hollows, sun-dried patches, bare earth showing through
  for (let i = 0; i < 4; i++) {
    const x = r() * 64, y = r() * 64, w = 10 + r() * 26, h = 8 + r() * 22;
    const kind = r();
    const col = kind < 0.4 ? "rgba(28,44,18,.30)" : kind < 0.75 ? "rgba(150,150,70,.16)" : "rgba(96,74,44,.26)";
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(x, y, w / 2, h / 2, r() * 3, 0, 6.28);
    g.fill();
  }
  for (let i = 0; i < 14; i++) {
    const x = r() * 64, y = r() * 64, s = 3 + r() * 7;
    pxw(g, x, y, s, s * 0.7, "rgba(24,38,14,.16)");
  }
  const greens = ["#6e8c3e", "#5d7a34", "#7fa046", "#3d5026", "#34461f", "#8aab4e", "#4f6b2a"];
  for (let i = 0; i < 130; i++) {
    const x = (r() * 64) | 0, y = (r() * 64) | 0, h = 2 + ((r() * 3) | 0);
    const col = pick(r, greens);
    pxw(g, x, y, 1, h, col);
    if (r() < 0.45) pxw(g, x + 1, y + 1, 1, h - 1, shade(col, -0.18));
    if (r() < 0.3) pxw(g, x - 1, y + 2, 1, h - 2, shade(col, 0.14));
  }
  // broad-leaf weeds and clover clusters
  for (let i = 0; i < 6; i++) {
    const x = r() * 64, y = r() * 64;
    const col = pick(r, ["#3f5c26", "#4f7030", "#2f4a1e"]);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * 6.28 + r();
      pxw(g, x + Math.cos(a) * 3, y + Math.sin(a) * 2, 4, 2, shade(col, k % 2 ? 0.12 : -0.1));
    }
    pxw(g, x, y, 2, 2, shade(col, 0.2));
  }
  for (let i = 0; i < 6; i++) pxw(g, r() * 64, r() * 64, 2, 1, "#a09a58"); // dry straw
  if (v % 2 === 0)
    for (let k = 0; k < 2; k++) {
      const x = (r() * 64) | 0, y = (r() * 64) | 0;
      const col = pick(r, ["#e8c84a", "#e9e6da", "#d9d9f0", "#e59a4a", "#e8e2d0"]);
      pxw(g, x, y, 2, 2, col);
      pxw(g, x, y - 1, 1, 1, "#3d5026");
      pxw(g, x + 1, y + 2, 1, 2, shade(col, -0.25));
    }
  for (let i = 0; i < 7; i++) {
    const x = r() * 64, y = r() * 64;
    pxw(g, x, y, 3, 2, pick(r, ["#6a5a44", "#7d6a4e", "#54452f"]));
    pxw(g, x, y, 3, 1, "rgba(255,255,255,.14)");
  }
  return c;
}

function dirt(v: number) {
  const { c, g } = mk(64);
  fillNoise(g, 64, 64, "#5d4832", 34, 201 + v * 7, [[32, 0.3], [16, 0.3], [4, 0.25], [2, 0.2]]);
  const r = rand(2000 + v);
  for (let i = 0; i < 26; i++) {
    const x = r() * 64, y = r() * 64, s = 1 + ((r() * 3) | 0);
    pxw(g, x, y, s + 1, s, pick(r, ["#7d6446", "#3e2e1e", "#8a7050", "#4b3925"]));
    pxw(g, x, y + s, s + 1, 1, "rgba(0,0,0,.35)");
  }
  for (let i = 0; i < 3; i++) { // cracks
    let x = r() * 64, y = r() * 64;
    for (let k = 0; k < 10; k++) { pxw(g, x, y, 1, 1, "rgba(30,20,10,.55)"); x += r() * 3 - 1; y += r() * 2; }
  }
  for (let i = 0; i < 6; i++) pxw(g, r() * 64, r() * 64, 1, 3, "#53703a"); // weeds
  return c;
}

function asphalt(v: number, base = "#3a3c3e", seed = 301) {
  const { c, g } = mk(64);
  fillNoise(g, 64, 64, base, 26, seed + v * 11, [[32, 0.3], [8, 0.3], [4, 0.2], [1, 0.4]]);
  // large tonal patches: worn wheel paths, sun-bleached areas, damp spots
  const rp = rand(seed + 55 + v);
  for (let i = 0; i < 3; i++) {
    const x = rp() * 64, y = rp() * 64, w = 16 + rp() * 34, h = 12 + rp() * 30;
    const light = rp() < 0.5;
    const gr = g.createLinearGradient(x, y, x + w, y + h);
    gr.addColorStop(0, light ? "rgba(190,190,185,.09)" : "rgba(8,8,10,.14)");
    gr.addColorStop(1, light ? "rgba(190,190,185,0)" : "rgba(8,8,10,0)");
    g.fillStyle = gr;
    g.fillRect(x - 8, y - 8, w + 16, h + 16);
  }
  const r = rand(3000 + v + seed);
  for (let i = 0; i < 70; i++) pxw(g, r() * 64, r() * 64, 1, 1, pick(r, ["#5d6063", "#4a4d50", "#232425", "#6d7073"]));
  for (let k = 0; k < 2; k++) { // cracks
    if (r() < 0.55) continue;
    let x = r() * 64, y = r() * 64;
    const dx = r() < 0.5 ? 1 : 0.4, dy = dx === 1 ? 0.5 : 1;
    for (let i = 0; i < 28; i++) {
      pxw(g, x, y, 1, 1, "#18191a");
      if (r() < 0.2) pxw(g, x + 1, y + 1, 1, 1, "rgba(0,0,0,.4)");
      x += dx * (r() * 2 - 0.4); y += dy * (r() * 2 - 0.5);
    }
  }
  if (v % 2 === 1) { // oil stain
    const x = 14 + r() * 36, y = 14 + r() * 36;
    const gr = g.createRadialGradient(x, y, 1, x, y, 10 + r() * 6);
    gr.addColorStop(0, "rgba(10,10,12,.42)"); gr.addColorStop(1, "rgba(10,10,12,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  }
  if (v === 2) pxw(g, r() * 40, r() * 40, 20 + r() * 14, 12, "rgba(255,255,255,.035)"); // patch
  return c;
}

function sidewalk(v: number) {
  const { c, g } = mk(64);
  fillNoise(g, 64, 64, "#8a8474", 20, 401 + v * 5, [[32, 0.3], [8, 0.3], [2, 0.4]]);
  const r = rand(4000 + v);
  for (let sy = 0; sy < 2; sy++)
    for (let sx = 0; sx < 2; sx++) {
      const t = (r() - 0.5) * 0.12;
      pxw(g, sx * 32, sy * 32, 32, 32, t > 0 ? `rgba(255,255,255,${t})` : `rgba(0,0,0,${-t})`);
    }
  // seams
  for (const o of [0, 32]) {
    pxw(g, o, 0, 1, 64, "rgba(20,20,18,.55)");
    pxw(g, o + 1, 0, 1, 64, "rgba(255,255,255,.10)");
    pxw(g, 0, o, 64, 1, "rgba(20,20,18,.55)");
    pxw(g, 0, o + 1, 64, 1, "rgba(255,255,255,.10)");
  }
  for (let i = 0; i < 40; i++) pxw(g, r() * 64, r() * 64, 1, 1, pick(r, ["#9a968a", "#5f5c52"]));
  for (let i = 0; i < 6; i++) pxw(g, (r() < 0.5 ? 0 : 32) + (r() * 2 | 0), r() * 64, 1, 2, "#4f6b34"); // weeds in joints
  if (r() < 0.5) { let x = r() * 64, y = r() * 64; for (let i = 0; i < 14; i++) { pxw(g, x, y, 1, 1, "rgba(15,15,12,.6)"); x += r() * 2 - 0.5; y += r() * 2 - 0.4; } }
  return c;
}

function water(f: number) {
  const { c, g } = mk(64);
  fillNoise(g, 64, 64, "#2a4655", 16, 501, [[32, 0.5], [16, 0.5]]);
  const r = rand(5000);
  for (let i = 0; i < 18; i++) {
    const x = r() * 64, y = r() * 64, l = 6 + r() * 10;
    const ph = (f * 16 + i * 5) % 64;
    pxw(g, x + ph * 0.25, y, l, 1, "rgba(150,195,210,.30)");
    pxw(g, x + ph * 0.25 + 2, y + 1, l - 4, 1, "rgba(20,40,52,.35)");
  }
  for (let i = 0; i < 8; i++) pxw(g, (r() * 64 + f * 4) % 64, r() * 64, 2, 1, "rgba(235,248,255,.35)");
  return c;
}

function forest(v: number) {
  const { c, g } = mk(64);
  fillNoise(g, 64, 64, "#2d3b1e", 26, 601 + v * 9, [[32, 0.3], [16, 0.3], [4, 0.25], [2, 0.15]]);
  const r = rand(6000 + v);
  for (let i = 0; i < 9; i++) pxw(g, r() * 64, r() * 64, 4 + r() * 8, 3 + r() * 5, "rgba(70,100,40,.22)"); // moss
  for (let i = 0; i < 60; i++) pxw(g, r() * 64, r() * 64, 2, 1, pick(r, ["#6b4a26", "#8a5a2a", "#5a3d1e", "#a0702e", "#3b2a14", "#7d6a2c"])); // leaf litter
  for (let i = 0; i < 20; i++) pxw(g, r() * 64, r() * 64, 1, 2, "#27340f");
  for (let i = 0; i < 3; i++) { const x = r() * 56, y = r() * 60; pxw(g, x, y, 6 + r() * 4, 1, "#4a3622"); pxw(g, x + 2, y + 1, 4, 1, "#33241a"); } // twigs
  return c;
}

function crop(v: number) {
  const { c, g } = mk(64);
  const gold = v % 2 === 1;
  fillNoise(g, 64, 64, "#5b4529", 20, 701 + v, [[16, 0.4], [4, 0.3], [2, 0.3]]);
  for (let row = 0; row < 4; row++) {
    const y = row * 16;
    grad(g, 0, y + 2, 64, 5, "#3e2e1b", "#6a4f2e");
    px(g, 0, y + 9, 64, 5, "#775a34");
    px(g, 0, y + 9, 64, 1, "#8b6c40");
    const r = rand(7000 + v * 31 + row);
    for (let x = 2; x < 64; x += 5 + ((r() * 3) | 0)) {
      const h = 5 + ((r() * 4) | 0);
      const main = gold ? pick(r, ["#c9a63c", "#d8b94a", "#b88e2c"]) : pick(r, ["#5f8f33", "#6fa13c", "#4f7a2a"]);
      pxw(g, x, y + 9 - h, 2, h, main);
      pxw(g, x - 1, y + 9 - h + 2, 1, 3, shade(main, -0.2));
      pxw(g, x + 2, y + 9 - h + 1, 1, 3, shade(main, 0.15));
      if (gold) pxw(g, x, y + 9 - h - 1, 2, 2, "#e6cf6a");
    }
  }
  return c;
}

function rubble(v: number) {
  const { c, g } = mk(64);
  fillNoise(g, 64, 64, "#59574f", 24, 801 + v * 3, [[16, 0.35], [8, 0.3], [2, 0.35]]);
  const r = rand(8000 + v);
  for (let i = 0; i < 12; i++) {
    const x = r() * 56, y = r() * 56, w = 4 + r() * 10, h = 3 + r() * 7;
    const col = pick(r, ["#7a776c", "#6a675d", "#8d8a7d", "#4d4b44"]);
    g.fillStyle = col;
    g.beginPath(); g.moveTo(x, y + h); g.lineTo(x + w * 0.2, y); g.lineTo(x + w, y + h * 0.3); g.lineTo(x + w * 0.9, y + h); g.closePath(); g.fill();
    px(g, x + w * 0.2, y, w * 0.6, 1, shade(col, 0.25));
    px(g, x, y + h, w * 0.9, 2, "rgba(0,0,0,.3)");
  }
  for (let i = 0; i < 2; i++) { const x = r() * 50, y = r() * 60; px(g, x, y, 10 + r() * 10, 1, "#8a4a2a"); px(g, x, y + 1, 10, 1, "#4a2616"); } // rebar
  for (let i = 0; i < 30; i++) pxw(g, r() * 64, r() * 64, 1, 1, "rgba(200,195,180,.35)");
  for (let i = 0; i < 4; i++) pxw(g, r() * 64, r() * 64, 1, 3, "#4f6b34");
  return c;
}

function plaza(v: number) {
  const { c, g } = mk(64);
  px(g, 0, 0, 64, 64, "#4a473f");
  const r = rand(9000 + v);
  for (let row = 0; row < 8; row++)
    for (let col = 0; col < 8; col++) {
      const x = col * 8 + (row % 2 ? 4 : 0), y = row * 8;
      const base = pick(r, ["#8a8578", "#7d786b", "#948f82", "#767166", "#9a9588"]);
      pxw(g, x + 1, y + 1, 7, 6, shade(base, -0.1));
      pxw(g, x + 1, y + 1, 6, 5, base);
      pxw(g, x + 1, y + 1, 6, 1, shade(base, 0.2));
      pxw(g, x + 2, y + 2, 2, 1, shade(base, 0.3));
      pxw(g, x + 1, y + 6, 7, 1, "rgba(0,0,0,.3)");
    }
  for (let i = 0; i < 20; i++) pxw(g, r() * 64, r() * 64, 1, 1, "#53703a");
  return c;
}

function gravel(v: number) {
  const { c, g } = mk(64);
  fillNoise(g, 64, 64, "#5f5c54", 22, 1001 + v, [[16, 0.3], [4, 0.3], [1, 0.4]]);
  const r = rand(10000 + v);
  for (let i = 0; i < 150; i++) {
    const s = 1 + ((r() * 2.5) | 0);
    const col = pick(r, ["#8a867b", "#6f6b61", "#a29e92", "#4a4740", "#7d786d"]);
    pxw(g, r() * 64, r() * 64, s, s, col);
    if (s > 1) pxw(g, r() * 64, r() * 64, 1, 1, shade(col, 0.3));
  }
  return c;
}

/* -------------------------------- FLOORS ------------------------------ */
export type FloorStyle = "wood" | "tile" | "concrete" | "carpet" | "lino" | "clinic";

function floorTex(style: FloorStyle, v: number) {
  const { c, g } = mk(64);
  const r = rand(12000 + v * 17 + style.length * 131);
  if (style === "wood") {
    fillNoise(g, 64, 64, "#7a5a3a", 14, 1101 + v, [[16, 0.4], [2, 0.6]]);
    const pal = ["#7a5a3a", "#85643f", "#6f5234", "#8d6c44", "#76573a"];
    for (let row = 0; row < 4; row++) {
      const y = row * 16, joint = (row * 23 + v * 19) % 64;
      for (const [x0, x1] of [[joint, 64 + joint]]) {
        void x0; void x1;
      }
      const cols = [pick(r, pal), pick(r, pal)];
      for (let seg = 0; seg < 2; seg++) {
        const sx = seg === 0 ? joint : joint - 64;
        const sw = 64;
        const col = cols[seg];
        pxw(g, sx, y + 1, sw, 14, col);
        // grain
        for (let k = 0; k < 7; k++) pxw(g, sx + r() * 40, y + 2 + r() * 12, 10 + r() * 24, 1, "rgba(40,25,12,.28)");
        for (let k = 0; k < 4; k++) pxw(g, sx + r() * 50, y + 2 + r() * 12, 6 + r() * 14, 1, "rgba(255,230,190,.10)");
        pxw(g, sx, y + 1, sw, 1, "rgba(255,235,200,.16)");
        pxw(g, sx, y + 14, sw, 1, "rgba(0,0,0,.18)");
        // nails
        pxw(g, sx + 3, y + 5, 1, 1, "#2a1d12"); pxw(g, sx + 3, y + 10, 1, 1, "#2a1d12");
        // knot
        if (r() < 0.22) { const kx = sx + 12 + r() * 30; pxw(g, kx, y + 6, 3, 3, "#4a3220"); pxw(g, kx + 1, y + 7, 1, 1, "#2a1a10"); }
      }
      pxw(g, 0, y, 64, 1, "#2e2015"); // plank seam
      pxw(g, joint, y, 1, 16, "#2e2015");
    }
  } else if (style === "tile" || style === "clinic") {
    const a = style === "tile" ? "#d9d5c6" : "#d3dddb";
    const b = style === "tile" ? "#a8a699" : "#b4c4c3";
    fillNoise(g, 64, 64, a, 10, 1201 + v, [[8, 0.5], [2, 0.5]]);
    for (let ty = 0; ty < 2; ty++)
      for (let tx = 0; tx < 2; tx++) {
        const dark = (tx + ty) % 2 === 1;
        pxw(g, tx * 32, ty * 32, 32, 32, dark ? b : a);
        const col = dark ? b : a;
        pxw(g, tx * 32 + 1, ty * 32 + 1, 30, 1, shade(col, 0.22));
        pxw(g, tx * 32 + 1, ty * 32 + 1, 1, 30, shade(col, 0.12));
        pxw(g, tx * 32 + 1, ty * 32 + 30, 30, 1, shade(col, -0.18));
        for (let k = 0; k < 22; k++) pxw(g, tx * 32 + 2 + r() * 28, ty * 32 + 2 + r() * 28, 1, 1, dark ? "rgba(0,0,0,.14)" : "rgba(0,0,0,.08)");
        if (r() < 0.35) pxw(g, tx * 32 + 4 + r() * 18, ty * 32 + 6 + r() * 20, 6 + r() * 8, 1, "rgba(60,50,40,.18)"); // scuff
      }
    for (const o of [0, 32]) { pxw(g, o, 0, 1, 64, "#6f6d62"); pxw(g, 0, o, 64, 1, "#6f6d62"); }
    if (style === "clinic") for (let k = 0; k < 2; k++) pxw(g, 4 + r() * 50, 4 + r() * 50, 5, 5, "rgba(160,190,200,.10)");
  } else if (style === "concrete") {
    fillNoise(g, 64, 64, "#6b6c68", 20, 1301 + v, [[32, 0.3], [8, 0.3], [2, 0.4]]);
    for (const o of [0, 32]) { pxw(g, o, 0, 1, 64, "rgba(20,20,18,.5)"); pxw(g, 0, o, 64, 1, "rgba(20,20,18,.5)"); pxw(g, o + 1, 0, 1, 64, "rgba(255,255,255,.07)"); }
    for (let i = 0; i < 70; i++) pxw(g, r() * 64, r() * 64, 1, 1, pick(r, ["#8a8b86", "#4d4e4a", "#7a7b76"]));
    if (v % 2 === 1) { const x = 10 + r() * 40, y = 10 + r() * 40; const gr = g.createRadialGradient(x, y, 1, x, y, 11); gr.addColorStop(0, "rgba(15,12,8,.45)"); gr.addColorStop(1, "rgba(15,12,8,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
    if (r() < 0.5) { let x = r() * 64, y = r() * 64; for (let i = 0; i < 20; i++) { pxw(g, x, y, 1, 1, "rgba(12,12,10,.7)"); x += r() * 2 - 0.3; y += r() * 2 - 0.6; } }
  } else if (style === "carpet") {
    fillNoise(g, 64, 64, "#6a3a40", 12, 1401 + v, [[8, 0.3], [1, 0.7]]);
    for (let y = 0; y < 64; y += 2)
      for (let x = (y / 2) % 2 === 0 ? 0 : 2; x < 64; x += 4) pxw(g, x, y, 2, 1, "rgba(0,0,0,.14)");
    // diamond motif
    for (let k = 0; k < 2; k++)
      for (let m = 0; m < 2; m++) {
        const cx = 16 + k * 32, cy = 16 + m * 32;
        g.fillStyle = "rgba(214,176,92,.34)";
        g.beginPath(); g.moveTo(cx, cy - 10); g.lineTo(cx + 10, cy); g.lineTo(cx, cy + 10); g.lineTo(cx - 10, cy); g.closePath(); g.fill();
        g.fillStyle = "rgba(60,20,26,.5)";
        g.beginPath(); g.moveTo(cx, cy - 5); g.lineTo(cx + 5, cy); g.lineTo(cx, cy + 5); g.lineTo(cx - 5, cy); g.closePath(); g.fill();
      }
    for (let i = 0; i < 18; i++) pxw(g, r() * 64, r() * 64, 2, 1, "rgba(255,255,255,.07)");
    if (r() < 0.4) pxw(g, 10 + r() * 30, 8 + r() * 40, 8, 6, "rgba(30,15,10,.25)"); // stain
  } else {
    // lino: small checkered cream tiles
    fillNoise(g, 64, 64, "#bdb59c", 10, 1501 + v, [[8, 0.4], [2, 0.6]]);
    for (let ty = 0; ty < 4; ty++)
      for (let tx = 0; tx < 4; tx++) {
        const dark = (tx + ty) % 2 === 1;
        pxw(g, tx * 16 + 1, ty * 16 + 1, 15, 15, dark ? "#8f9a8a" : "#cfc8b0");
        pxw(g, tx * 16 + 1, ty * 16 + 1, 15, 1, "rgba(255,255,255,.2)");
      }
    for (let o = 0; o < 64; o += 16) { pxw(g, o, 0, 1, 64, "#5d5a4c"); pxw(g, 0, o, 64, 1, "#5d5a4c"); }
  }
  return c;
}

/* --------------------------------- WALLS -------------------------------- */
export type WallStyle = "brick" | "plaster" | "concrete" | "wood" | "stone";

const CAP: Record<WallStyle, string> = { brick: "#6d5249", plaster: "#948f80", concrete: "#6e706b", wood: "#68503a", stone: "#7b7569" };

function wallCap(style: WallStyle) {
  const { c, g } = mk(64);
  fillNoise(g, 64, 64, CAP[style], 16, 1601 + style.length, [[16, 0.4], [4, 0.3], [1, 0.3]]);
  const r = rand(16000 + style.length);
  pxw(g, 0, 31, 64, 1, "rgba(0,0,0,.18)");
  pxw(g, 0, 32, 64, 1, "rgba(255,255,255,.07)");
  for (let i = 0; i < 40; i++) pxw(g, r() * 64, r() * 64, 1, 1, "rgba(255,255,255,.10)");
  return c;
}

function wallFace(style: WallStyle) {
  const { c, g } = mk(64, 24);
  const r = rand(17000 + style.length * 7);
  if (style === "brick") {
    px(g, 0, 0, 64, 24, "#a89a86");
    for (let row = 0; row < 3; row++)
      for (let col = -1; col < 4; col++) {
        const x = col * 16 + (row % 2 ? 8 : 0), y = row * 8;
        const b = pick(r, ["#9a4f3c", "#8c4533", "#a65a44", "#7f3e2e", "#93503b"]);
        px(g, x + 1, y + 1, 15, 7, b);
        px(g, x + 1, y + 1, 15, 1, shade(b, 0.2));
        px(g, x + 1, y + 7, 15, 1, shade(b, -0.22));
        for (let k = 0; k < 4; k++) px(g, x + 2 + r() * 12, y + 2 + r() * 4, 1, 1, shade(b, r() < 0.5 ? 0.12 : -0.12));
      }
  } else if (style === "plaster") {
    fillNoise(g, 64, 24, "#bcb298", 14, 1701, [[16, 0.4], [4, 0.3], [1, 0.3]]);
    px(g, 0, 15, 64, 1, "rgba(0,0,0,.14)");
    px(g, 0, 16, 64, 8, "rgba(110,96,70,.2)");
    for (let i = 0; i < 5; i++) px(g, r() * 60, 2 + r() * 18, 1, 4 + r() * 8, "rgba(80,70,50,.16)");
    for (let i = 0; i < 20; i++) px(g, r() * 64, r() * 24, 1, 1, "rgba(255,255,255,.2)");
  } else if (style === "concrete") {
    fillNoise(g, 64, 24, "#85867f", 16, 1801, [[16, 0.4], [4, 0.3], [1, 0.3]]);
    for (let row = 0; row < 2; row++) for (let col = 0; col < 2; col++) { px(g, col * 32, row * 12 + 11, 32, 1, "rgba(0,0,0,.4)"); px(g, col * 32 + 31, row * 12, 1, 12, "rgba(0,0,0,.35)"); }
    for (let i = 0; i < 4; i++) px(g, r() * 60, 3 + r() * 16, 1, 4 + r() * 8, "rgba(20,25,20,.28)"); // rain streaks
  } else if (style === "wood") {
    for (let col = 0; col < 8; col++) {
      const b = pick(r, ["#7a5e3f", "#6e5337", "#85683f", "#745a3a"]);
      px(g, col * 8, 0, 8, 24, b);
      px(g, col * 8, 0, 1, 24, "rgba(0,0,0,.35)");
      px(g, col * 8 + 1, 0, 1, 24, "rgba(255,255,255,.08)");
      for (let k = 0; k < 3; k++) px(g, col * 8 + 2 + r() * 4, r() * 20, 1, 4 + r() * 8, "rgba(40,25,12,.3)");
    }
  } else {
    fillNoise(g, 64, 24, "#8d877a", 16, 1901, [[8, 0.5], [2, 0.5]]);
    for (let row = 0; row < 3; row++) {
      px(g, 0, row * 8 + 7, 64, 1, "rgba(0,0,0,.35)");
      for (let col = 0; col < 4; col++) px(g, col * 16 + (row % 2 ? 8 : 0), row * 8, 1, 8, "rgba(0,0,0,.3)");
    }
  }
  // top edge shadow (cap overhang) and ground contact darkness
  grad(g, 0, 0, 64, 5, "rgba(0,0,0,.45)", "rgba(0,0,0,0)");
  grad(g, 0, 18, 64, 6, "rgba(0,0,0,0)", "rgba(0,0,0,.4)");
  return c;
}

/* ----------------------------- decals / edges --------------------------- */
function wallShadow() {
  const { c, g } = mk(64, 20);
  grad(g, 0, 0, 64, 20, "rgba(0,0,0,.42)", "rgba(0,0,0,0)");
  return c;
}

function bloodDecal(v: number) {
  const { c, g } = mk(64);
  const r = rand(21000 + v);
  const cx = 32, cy = 32;
  for (let i = 0; i < 14; i++) {
    const a = r() * 6.28, d = r() * 16, s = 2 + r() * 7;
    g.fillStyle = r() < 0.5 ? "rgba(110,22,16,.8)" : "rgba(80,14,12,.85)";
    g.beginPath(); g.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, s, s * (0.6 + r() * 0.4), r() * 3, 0, 6.28); g.fill();
  }
  for (let i = 0; i < 18; i++) { const a = r() * 6.28, d = 12 + r() * 18; px(g, cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1 + r() * 2, 1 + r() * 2, "rgba(120,24,18,.75)"); }
  return c;
}

/* ------------------------------- public API ---------------------------- */
export const T_ = { GRASS: 0, ROAD: 1, SIDE: 2, FLOOR: 3, WALL: 4, DIRT: 5, WATER: 6, FOREST: 7, CROP: 8, RUBBLE: 9, PLAZA: 10, GRAVEL: 11, CARPET: 12, TARMAC: 13 };

const tcache: (HTMLCanvasElement | undefined)[][] = [];
function buildTerrain(t: number, v: number): HTMLCanvasElement {
  switch (t) {
    case 1: return asphalt(v);
    case 2: return sidewalk(v);
    case 5: return dirt(v);
    case 6: return water(v);
    case 7: return forest(v);
    case 8: return crop(v);
    case 9: return rubble(v);
    case 10: return plaza(v);
    case 11: return gravel(v);
    case 13: return asphalt(v, "#414345", 351);
    default: return grass(v);
  }
}

export function terrainTex(t: number, variant: number, time = 0): HTMLCanvasElement {
  const idx = t === 6 ? Math.floor(time * 2.2) % 8 : variant & 3;
  const row = tcache[t] || (tcache[t] = []);
  return row[idx] || (row[idx] = buildTerrain(t, idx));
}

const fcache: Record<string, (HTMLCanvasElement | undefined)[]> = {};
export function floorTexture(style: FloorStyle, variant: number) {
  const v = variant & 3;
  const row = fcache[style] || (fcache[style] = []);
  return row[v] || (row[v] = floorTex(style, v));
}
export function wallCapTex(style: WallStyle) { return memo(`wc:${style}`, () => wallCap(style)); }
export function wallFaceTex(style: WallStyle) { return memo(`wf:${style}`, () => wallFace(style)); }
export function wallShadowTex() { return memo("wsh", wallShadow); }
export function bloodTex(v: number) { return memo(`bl${v % 3}`, () => bloodDecal(v % 3)); }

export function doorTex(horiz: boolean, open: boolean, broken: boolean) {
  return memo(`door:${horiz}:${open}:${broken}`, () => {
    const { c, g } = mk(64);
    const wood = "#6a4a2a";
    if (!open) {
      if (horiz) { bevel(g, 3, 6, 58, 52, wood, 0.18, 0.3); } else { bevel(g, 6, 3, 52, 58, wood, 0.18, 0.3); }
      // panels
      g.fillStyle = "rgba(0,0,0,.22)";
      if (horiz) { g.fillRect(9, 12, 20, 40); g.fillRect(35, 12, 20, 40); g.fillStyle = "rgba(255,255,255,.08)"; g.fillRect(9, 12, 20, 1); g.fillRect(35, 12, 20, 1); }
      else { g.fillRect(12, 9, 40, 20); g.fillRect(12, 35, 40, 20); }
      px(g, horiz ? 50 : 40, horiz ? 30 : 46, 5, 5, "#d6b95a"); // handle
      px(g, horiz ? 51 : 41, horiz ? 31 : 47, 2, 2, "#fff0b0");
    } else {
      if (horiz) { bevel(g, 3, 6, 8, 52, wood, 0.2, 0.3); px(g, 11, 6, 3, 52, "rgba(0,0,0,.25)"); }
      else { bevel(g, 6, 3, 52, 8, wood, 0.2, 0.3); px(g, 6, 11, 52, 3, "rgba(0,0,0,.25)"); }
    }
    if (broken) { g.strokeStyle = "rgba(15,10,6,.8)"; g.lineWidth = 2; g.beginPath(); g.moveTo(14, 12); g.lineTo(30, 30); g.lineTo(22, 50); g.moveTo(30, 30); g.lineTo(46, 24); g.stroke(); }
    return c;
  });
}

export function windowTex(broken: boolean, onFace: boolean) {
  return memo(`win:${broken}:${onFace}`, () => {
    const { c, g } = mk(64);
    // frame + glass, drawn in the lower (face) band when on a south-facing wall
    const x = 8, w = 48, y = onFace ? 42 : 18, h = onFace ? 18 : 28;
    px(g, x - 2, y - 2, w + 4, h + 4, "#2a2a24");
    grad(g, x, y, w, h, broken ? "#36464c" : "#9ec3d2", broken ? "#1f2c31" : "#4f7080");
    if (!broken) {
      g.fillStyle = "rgba(255,255,255,.35)";
      g.beginPath(); g.moveTo(x + 4, y + h - 2); g.lineTo(x + 16, y + 2); g.lineTo(x + 22, y + 2); g.lineTo(x + 10, y + h - 2); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(x + 26, y + h - 2); g.lineTo(x + 34, y + 2); g.lineTo(x + 37, y + 2); g.lineTo(x + 29, y + h - 2); g.closePath(); g.fill();
      px(g, x + w / 2 - 1, y, 2, h, "#2a2a24");
    } else {
      g.strokeStyle = "rgba(220,235,240,.8)"; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(x + 6, y + 2); g.lineTo(x + 20, y + h - 3); g.moveTo(x + 30, y + 1); g.lineTo(x + 22, y + h / 2); g.lineTo(x + 40, y + h - 2); g.moveTo(x + 40, y + 3); g.lineTo(x + 46, y + h / 2); g.stroke();
      for (let i = 0; i < 5; i++) px(g, x + 3 + i * 9, y + h - 3, 4, 3, "rgba(210,230,235,.7)");
    }
    px(g, x - 3, y + h + 1, w + 6, 2, "#8c8576"); // sill
    return c;
  });
}

export function barricadeTex(kind: "barricade" | "wall", damaged: boolean) {
  return memo(`bar:${kind}:${damaged}`, () => {
    const { c, g } = mk(64);
    const woods = ["#7a5a36", "#6a4c2c", "#86663c", "#5f4426"];
    const r = rand(kind === "wall" ? 31 : 37);
    if (kind === "wall") {
      fillNoise(g, 64, 64, "#5a4428", 12, 33, [[8, 0.5], [2, 0.5]]);
      for (let k = 0; k < 4; k++) { const b = pick(r, woods); bevel(g, 2, 2 + k * 15, 60, 14, b, 0.15, 0.3); for (let i = 0; i < 3; i++) px(g, 6 + r() * 50, 4 + k * 15 + r() * 9, 8 + r() * 14, 1, "rgba(30,18,8,.3)"); px(g, 5, 7 + k * 15, 2, 2, "#2a1c10"); px(g, 57, 7 + k * 15, 2, 2, "#2a1c10"); }
    } else {
      // criss-cross planks over a doorway
      g.save(); g.translate(32, 32);
      for (const a of [-0.45, 0.4, 0]) { g.save(); g.rotate(a); bevel(g, -34, -6 + (a === 0 ? 14 : a < 0 ? -10 : 8), 68, 12, pick(r, woods), 0.2, 0.35); px(g, -26, -2 + (a === 0 ? 14 : a < 0 ? -10 : 8), 2, 2, "#2a1c10"); px(g, 24, -2 + (a === 0 ? 14 : a < 0 ? -10 : 8), 2, 2, "#2a1c10"); g.restore(); }
      g.restore();
    }
    if (damaged) { px(g, 24, 6, 5, 52, "rgba(10,8,4,.75)"); px(g, 36, 14, 8, 40, "rgba(10,8,4,.5)"); }
    return c;
  });
}
void mix;
