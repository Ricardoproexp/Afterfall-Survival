// Trees and furniture sprites (64 px per tile, multi-tile pieces are 64×n).
import { mk, px, bevel, grad, disc, shade, rand, pick, memo, finish, outline, crisp, softShadow, fillNoise } from "./util";

/* ----------------------------------- TREES ---------------------------------- */
const CANOPY = ["#3f6628", "#4d7430", "#5a7836", "#6a8a3e"];

export function treeTex(kind: number, v: number): HTMLCanvasElement {
  return memo(`tree${kind}:${v & 3}`, () => {
    const cv = mk(64, 80);
    const { g, c } = cv;
    const r = rand(40000 + kind * 100 + v);
    const base = CANOPY[v & 3];
    if (kind === 0) { // broadleaf
      bevel(g, 28, 50, 9, 22, "#5a4128", 0.18, 0.35);
      for (let i = 0; i < 5; i++) px(g, 29 + r() * 6, 52 + r() * 16, 1, 4 + r() * 6, "rgba(20,12,6,.5)");
      px(g, 24, 70, 18, 3, "#4a3820"); // root flare
      const blobs: [number, number, number][] = [[32, 36, 22], [19, 42, 15], [45, 42, 15], [32, 22, 17], [21, 29, 12], [43, 27, 12]];
      for (const [x, y, rr] of blobs) disc(g, x + 2, y + 3, rr, shade(base, -0.42));
      for (const [x, y, rr] of blobs) disc(g, x, y, rr, shade(base, -0.12));
      for (const [x, y, rr] of blobs) disc(g, x - 2, y - 3, rr * 0.78, base);
      for (const [x, y, rr] of blobs) disc(g, x - 4, y - 6, rr * 0.45, shade(base, 0.22));
      for (let i = 0; i < 150; i++) {
        const [bx, by, br] = pick(r, blobs);
        const a = r() * 6.28, d = Math.sqrt(r()) * br * 0.9;
        const x = bx + Math.cos(a) * d, y = by + Math.sin(a) * d;
        const light = y < by + 2 && x < bx + 6;
        px(g, x, y, 2, 2, shade(base, light ? 0.3 + r() * 0.15 : -0.3 - r() * 0.15));
      }
      if (v === 3) for (let i = 0; i < 16; i++) px(g, 16 + r() * 32, 16 + r() * 32, 2, 2, pick(r, ["#c98f2e", "#b8642a"]));
    } else if (kind === 1) { // pine
      bevel(g, 29, 58, 7, 14, "#4d3722", 0.15, 0.35);
      const tiers: [number, number, number][] = [[63, 44, 22], [48, 36, 20], [33, 28, 17], [20, 20, 13]];
      for (const [by, w, h] of tiers) {
        g.fillStyle = "#1f3a24"; g.beginPath(); g.moveTo(32, by - h); g.lineTo(32 + w / 2, by); g.lineTo(32 - w / 2, by); g.closePath(); g.fill();
        g.fillStyle = "#2d5232"; g.beginPath(); g.moveTo(32, by - h); g.lineTo(32 - w / 2, by); g.lineTo(32, by); g.closePath(); g.fill();
        for (let i = 0; i < 22; i++) { const y = by - r() * h, half = (w / 2) * ((y - (by - h)) / h); px(g, 32 + (r() * 2 - 1) * half * 0.9, y, 2, 1, pick(r, ["#4a7a45", "#1a2e1c", "#3a6a3a"])); }
        px(g, 32 - w / 2 + 2, by - 1, w - 4, 2, "rgba(0,0,0,.35)");
      }
    } else if (kind === 2) { // bush
      const blobs: [number, number, number][] = [[32, 58, 14], [20, 62, 10], [44, 62, 10], [30, 50, 10]];
      for (const [x, y, rr] of blobs) disc(g, x + 1, y + 2, rr, shade(base, -0.45));
      for (const [x, y, rr] of blobs) disc(g, x, y, rr, shade(base, -0.1));
      for (const [x, y, rr] of blobs) disc(g, x - 2, y - 2, rr * 0.7, shade(base, 0.08));
      for (let i = 0; i < 50; i++) { const [bx, by, br] = pick(r, blobs); const a = r() * 6.28, d = Math.sqrt(r()) * br * 0.9; px(g, bx + Math.cos(a) * d, by + Math.sin(a) * d, 2, 2, shade(base, r() < 0.5 ? 0.3 : -0.3)); }
      if (v % 2 === 0) for (let i = 0; i < 6; i++) px(g, 16 + r() * 32, 48 + r() * 18, 2, 2, pick(r, ["#b8344a", "#d8c84a", "#e8e0e0"]));
    } else { // dead tree
      g.strokeStyle = "#3d3228"; g.lineCap = "round";
      const limb = (x0: number, y0: number, x1: number, y1: number, w: number) => { g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
      limb(32, 72, 32, 40, 6); limb(32, 52, 18, 30, 4); limb(32, 46, 48, 26, 4); limb(32, 40, 30, 14, 3.5);
      limb(18, 30, 10, 22, 2.5); limb(18, 30, 22, 14, 2.5); limb(48, 26, 56, 20, 2.5); limb(48, 26, 50, 12, 2); limb(30, 14, 22, 6, 2); limb(30, 14, 36, 4, 2);
      g.strokeStyle = "#6a5a48"; g.lineWidth = 1.5; limb(30, 70, 30, 44, 1.5); limb(17, 31, 11, 24, 1);
    }
    return finish(cv);
  });
}

/* --------------------------------- FURNITURE -------------------------------- */
const WOODS = ["#8a6a42", "#7a5a3a", "#9a7a50", "#6f5436"];
const FABRIC = ["#5b6b5e", "#6a4a48", "#4d5b70", "#7a6a4a"];

interface Body { x: number; y: number; w: number; h: number; topH: number; fy: number }

function body(g: CanvasRenderingContext2D, W: number, H: number, top: string, face: string, fh = 16): Body {
  const x = 3, y = 4, w = W - 6, h = H - 11;
  px(g, x + 2, y + h, w - 1, 5, "rgba(0,0,0,.30)");
  px(g, x + 5, y + h + 4, w - 7, 2, "rgba(0,0,0,.12)");
  const topH = Math.max(6, h - fh);
  grad(g, x, y, w, topH, shade(top, 0.1), shade(top, -0.08));
  px(g, x, y, w, 1, shade(top, 0.3));
  px(g, x, y, 1, topH, shade(top, 0.15));
  grad(g, x, y + topH, w, h - topH, shade(face, 0.06), shade(face, -0.24));
  px(g, x, y + topH, w, 1, "rgba(0,0,0,.4)");
  px(g, x, y + topH + 1, w, 1, "rgba(255,255,255,.14)");
  g.strokeStyle = "rgba(14,15,11,.9)"; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  return { x, y, w, h, topH, fy: y + topH };
}

function grain(g: CanvasRenderingContext2D, b: Body, seed: number) {
  const r = rand(seed);
  for (let i = 0; i < Math.max(4, b.w / 6); i++) px(g, b.x + 3 + r() * (b.w - 8), b.y + 2 + r() * Math.max(2, b.topH - 4), 6 + r() * 14, 1, "rgba(30,18,8,.22)");
}

function knob(g: CanvasRenderingContext2D, x: number, y: number) { px(g, x, y, 3, 3, "#d8bd62"); px(g, x, y, 1, 1, "#fff2b8"); }

function panels(g: CanvasRenderingContext2D, b: Body, n: number, col: string) {
  const pw = (b.w - 6) / n;
  for (let i = 0; i < n; i++) {
    const x = b.x + 3 + i * pw;
    px(g, x, b.fy + 3, pw - 3, b.h - b.topH - 6, "rgba(0,0,0,.24)");
    px(g, x + 1, b.fy + 4, pw - 5, 1, "rgba(255,255,255,.12)");
    px(g, x + 1, b.fy + 4, 1, b.h - b.topH - 8, "rgba(255,255,255,.08)");
    knob(g, x + (i % 2 === 0 ? pw - 8 : 3), b.fy + (b.h - b.topH) / 2 - 1);
  }
  void col;
}

type Painter = (g: CanvasRenderingContext2D, W: number, H: number, v: number) => void;

const P: Record<string, Painter> = {
  fridge(g, W, H) {
    const b = body(g, W, H, "#cfd4d2", "#b9bfbd", 36);
    for (let i = 0; i < 5; i++) px(g, b.x + 6 + i * 7, b.y + 4, 4, 1, "rgba(0,0,0,.25)");
    px(g, b.x + 2, b.fy + 12, b.w - 4, 2, "rgba(40,44,44,.6)");
    px(g, b.x + b.w - 11, b.fy + 3, 3, 8, "#5f6668"); px(g, b.x + b.w - 11, b.fy + 17, 3, 14, "#5f6668");
    px(g, b.x + 7, b.fy + 20, 5, 6, "#c0504a"); px(g, b.x + 14, b.fy + 22, 4, 4, "#e8c84a");
  },
  cupboard(g, W, H, v) { const b = body(g, W, H, WOODS[v & 3], shade(WOODS[v & 3], -0.2), 28); grain(g, b, 11 + v); panels(g, b, Math.max(1, Math.round(W / 40)), ""); px(g, b.x + 8, b.y + 5, 9, 6, "#d9d2c0"); },
  cabinet(g, W, H) { const b = body(g, W, H, "#9aa2a4", "#6d7679", 30); panels(g, b, Math.max(1, Math.round(W / 40)), ""); px(g, b.x + 3, b.fy + 2, b.w - 6, 1, "rgba(255,255,255,.2)"); },
  counter(g, W, H) { const b = body(g, W, H, "#b8b2a2", "#6b6254", 20); for (let i = 0; i < b.w; i += 4) px(g, b.x + 1 + i, b.y + 1 + ((i * 7) % 5), 2, 1, "rgba(255,255,255,.25)"); px(g, b.x, b.fy - 1, b.w, 2, "#8d8777"); panels(g, b, Math.max(1, Math.round(W / 40)), ""); disc(g, b.x + 14, b.y + 9, 5, "#d9d9d2"); disc(g, b.x + 14, b.y + 9, 3, "#a9a99f"); },
  stove(g, W, H) { const b = body(g, W, H, "#2c2e30", "#c9cdcc", 22); for (const [cx, cy] of [[17, 11], [41, 11], [17, 25], [41, 25]]) { disc(g, b.x + cx - 3, b.y + cy - 4, 6, "#161718"); disc(g, b.x + cx - 3, b.y + cy - 4, 3.5, "#3a3c3e"); disc(g, b.x + cx - 3, b.y + cy - 4, 1.5, "#161718"); } px(g, b.x + 6, b.fy + 4, b.w - 12, 13, "#17181a"); px(g, b.x + 7, b.fy + 5, b.w - 14, 3, "rgba(255,255,255,.12)"); for (let i = 0; i < 4; i++) disc(g, b.x + 10 + i * 12, b.fy + 2, 1.5, "#3a3c3e"); },
  bed(g, W, H, v) {
    const x = 3, y = 5, w = W - 6, h = H - 12;
    px(g, x + 2, y + h, w - 1, 5, "rgba(0,0,0,.3)");
    bevel(g, x, y, w, h, "#4a3622", 0.18, 0.35);
    bevel(g, x + 5, y + 4, w - 9, h - 8, "#e0d9c6", 0.15, 0.2);
    const bl = FABRIC[(v + 2) & 3];
    px(g, x + w * 0.38, y + 4, w * 0.62 - 4, h - 8, bl); px(g, x + w * 0.38, y + 4, 2, h - 8, shade(bl, 0.25)); px(g, x + w * 0.38, y + h * 0.5, w * 0.62 - 4, 1, shade(bl, -0.25));
    for (let i = 0; i < 6; i++) px(g, x + w * 0.42 + i * 11, y + 6, 1, h - 12, "rgba(0,0,0,.1)");
    bevel(g, x + 9, y + 8, 22, h - 18, "#f1ede2", 0.2, 0.16); px(g, x + 12, y + 12, 14, 1, "rgba(0,0,0,.08)");
  },
  wardrobe(g, W, H, v) { const b = body(g, W, H, shade(WOODS[v & 3], -0.1), shade(WOODS[v & 3], -0.28), 38); px(g, b.x, b.fy + 2, b.w, 2, "rgba(255,255,255,.15)"); panels(g, b, 2, ""); px(g, b.x + b.w / 2 - 1, b.fy + 4, 2, b.h - b.topH - 6, "rgba(0,0,0,.5)"); },
  nightstand(g, W, H, v) { const b = body(g, W, H, WOODS[v & 3], shade(WOODS[v & 3], -0.2), 20); px(g, b.x + 6, b.fy + 4, b.w - 12, 8, "rgba(0,0,0,.22)"); knob(g, b.x + b.w / 2 - 1, b.fy + 6); disc(g, b.x + 14, b.y + 8, 6, "#f0d890"); disc(g, b.x + 14, b.y + 8, 3, "#fff7d0"); px(g, b.x + 28, b.y + 6, 8, 6, "#2a2c2e"); px(g, b.x + 29, b.y + 7, 6, 3, "#9fe0a0"); },
  dresser(g, W, H, v) { const b = body(g, W, H, WOODS[v & 3], shade(WOODS[v & 3], -0.18), 30); grain(g, b, 21); for (let i = 0; i < 3; i++) { px(g, b.x + 4, b.fy + 3 + i * 9, b.w - 8, 7, "rgba(0,0,0,.24)"); px(g, b.x + 4, b.fy + 3 + i * 9, b.w - 8, 1, "rgba(255,255,255,.14)"); knob(g, b.x + b.w / 2 - 1, b.fy + 5 + i * 9); } px(g, b.x + 8, b.y + 6, 10, 7, "#b8d4e0"); },
  sofa(g, W, H, v) {
    const f = FABRIC[v & 3];
    const x = 3, y = 4, w = W - 6, h = H - 10;
    px(g, x + 2, y + h, w - 1, 5, "rgba(0,0,0,.3)");
    bevel(g, x, y, w, 15, shade(f, -0.25), 0.15, 0.3); // backrest
    for (let i = 0; i < 6; i++) px(g, x + 4 + i * 20, y + 3, 1, 9, "rgba(0,0,0,.25)");
    bevel(g, x, y + 12, 9, h - 12, shade(f, -0.1), 0.2, 0.3); bevel(g, x + w - 9, y + 12, 9, h - 12, shade(f, -0.1), 0.2, 0.3); // arms
    const cw = (w - 18) / 2;
    for (let i = 0; i < 2; i++) { bevel(g, x + 9 + i * cw, y + 15, cw, h - 17, f, 0.22, 0.28); for (let k = 0; k < 8; k++) px(g, x + 13 + i * cw + k * 6, y + 20 + (k % 3) * 6, 1, 2, "rgba(0,0,0,.12)"); }
    bevel(g, x + 13, y + 17, 14, 12, shade(f, 0.18), 0.2, 0.25);
  },
  table(g, W, H, v) { const b = body(g, W, H, WOODS[v & 3], shade(WOODS[v & 3], -0.3), 12); grain(g, b, 31 + v); for (const [cx, cy] of [[22, 16], [W - 28, 16]]) { disc(g, cx, cy, 8, "#e8e6de"); disc(g, cx, cy, 5, "#c9c7bd"); } px(g, W / 2 - 3, 12, 6, 8, "#a8412e"); px(g, W / 2 - 2, 10, 4, 2, "#e8c84a"); },
  tv(g, W, H) { const b = body(g, W, H, "#4a4a4c", "#1c1d1f", 34); px(g, b.x + 4, b.fy + 3, b.w - 8, 26, "#08090c"); grad(g, b.x + 5, b.fy + 4, b.w - 10, 24, "#16222c", "#0a1016"); g.fillStyle = "rgba(255,255,255,.14)"; g.beginPath(); g.moveTo(b.x + 8, b.fy + 27); g.lineTo(b.x + 22, b.fy + 5); g.lineTo(b.x + 30, b.fy + 5); g.lineTo(b.x + 16, b.fy + 27); g.closePath(); g.fill(); px(g, b.x + b.w - 8, b.fy + 30, 2, 2, "#e04a3a"); px(g, b.x + 10, b.y + 4, 12, 2, "#55575a"); },
  bookshelf(g, W, H, v) { const b = body(g, W, H, WOODS[v & 3], shade(WOODS[v & 3], -0.3), 38); const r = rand(51 + v); for (let row = 0; row < 3; row++) { const y = b.fy + 3 + row * 12; px(g, b.x + 2, y, b.w - 4, 11, "rgba(0,0,0,.45)"); let x = b.x + 3; while (x < b.x + b.w - 6) { const bw = 2 + ((r() * 3) | 0), bh = 7 + ((r() * 4) | 0); px(g, x, y + 11 - bh, bw, bh, pick(r, ["#7a2e2a", "#2e4a6a", "#d8c890", "#3e5a3a", "#8a6a2e", "#5a3a5a", "#c8c0b0"])); px(g, x, y + 11 - bh, 1, bh, "rgba(255,255,255,.2)"); x += bw; } px(g, b.x + 2, y + 11, b.w - 4, 1, "#2a1d10"); } },
  shelf(g, W, H, v) { const b = body(g, W, H, "#8a9094", "#5c6468", 38); const r = rand(61 + v); for (let row = 0; row < 3; row++) { const y = b.fy + 3 + row * 12; px(g, b.x + 2, y, b.w - 4, 11, "rgba(0,0,0,.4)"); let x = b.x + 3; while (x < b.x + b.w - 8) { const bw = 4 + ((r() * 5) | 0), bh = 5 + ((r() * 5) | 0); const col = pick(r, ["#b8402e", "#d8b030", "#2e6a9a", "#4a8a3e", "#e8e0c8", "#9a5a8a", "#e07a2a"]); bevel(g, x, y + 11 - bh, bw, bh, col, 0.25, 0.3); if (bw > 5) px(g, x + 1, y + 11 - bh + 2, bw - 2, 2, "rgba(255,255,255,.35)"); x += bw + 1; } px(g, b.x + 2, y + 11, b.w - 4, 2, "#a8aeb2"); } for (let i = 0; i < 6; i++) px(g, b.x + 6 + i * 8, b.y + 3, 3, 3, "rgba(255,255,255,.2)"); },
  register(g, W, H) { const b = body(g, W, H, "#7d8084", "#4d5156", 18); bevel(g, b.x + 8, b.y + 5, 26, 14, "#2b2d30", 0.25, 0.3); px(g, b.x + 12, b.y + 7, 14, 6, "#7fe0a8"); px(g, b.x + 12, b.y + 7, 14, 1, "#c9ffe0"); for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) px(g, b.x + 30 + i * 4, b.y + 6 + k * 5, 3, 3, "#c0c4c8"); px(g, b.x + 6, b.fy + 3, b.w - 12, 8, "rgba(0,0,0,.3)"); knob(g, b.x + b.w / 2 - 1, b.fy + 5); },
  crate(g, W, H, v) { const b = body(g, W, H, "#a8854c", "#7d5f32", 14); for (let i = 0; i < 4; i++) { px(g, b.x + 2, b.y + 4 + i * 8, b.w - 4, 1, "rgba(30,18,8,.4)"); } g.strokeStyle = "rgba(60,40,18,.7)"; g.lineWidth = 2; g.beginPath(); g.moveTo(b.x + 4, b.y + 3); g.lineTo(b.x + b.w - 4, b.y + b.topH - 3); g.moveTo(b.x + b.w - 4, b.y + 3); g.lineTo(b.x + 4, b.y + b.topH - 3); g.stroke(); for (const [cx, cy] of [[6, 6], [b.w - 8, 6], [6, b.topH - 6], [b.w - 8, b.topH - 6]]) px(g, b.x + cx, b.y + cy, 2, 2, "#2a1d10"); px(g, b.x + 8, b.fy + 4, 10, 6, "#e8e0c8"); void v; },
  pallet(g, W, H) { px(g, 4, H - 10, W - 8, 4, "rgba(0,0,0,.3)"); for (let i = 0; i < 6; i++) { bevel(g, 4, 7 + i * 8, W - 8, 6, i % 2 ? "#9a7a48" : "#8a6c3e", 0.2, 0.35); px(g, 8 + (i * 13) % 30, 9 + i * 8, 12, 1, "rgba(30,18,8,.3)"); } for (const x of [8, W / 2 - 3, W - 14]) px(g, x, 6, 6, H - 18, "rgba(0,0,0,.28)"); bevel(g, 12, 14, W - 24, 28, "#b08a58", 0.2, 0.3); px(g, 12, 26, W - 24, 3, "#d8c8a0"); px(g, 20, 18, 10, 4, "#2a2c2e"); },
  bench(g, W, H, v) { const b = body(g, W, H, WOODS[(v + 1) & 3], shade(WOODS[(v + 1) & 3], -0.3), 16); grain(g, b, 71); bevel(g, b.x + 5, b.y + 5, 9, 11, "#6b7378", 0.3, 0.3); px(g, b.x + 8, b.y + 3, 3, 4, "#9aa2a6"); px(g, b.x + 22, b.y + 9, 14, 3, "#8a9094"); px(g, b.x + 22, b.y + 12, 4, 7, "#8a5a2a"); px(g, b.x + 44, b.y + 6, 12, 2, "#b0b4b6"); px(g, b.x + 44, b.y + 8, 3, 10, "#6a4a22"); disc(g, b.x + 74, b.y + 12, 5, "#c8a040"); px(g, b.x + 6, b.fy + 3, b.w - 12, 8, "rgba(0,0,0,.24)"); knob(g, b.x + b.w / 2, b.fy + 5); },
  sink(g, W, H) { const b = body(g, W, H, "#cfd3d0", "#8d9396", 22); bevel(g, b.x + 8, b.y + 5, b.w - 16, 15, "#eef1ef", 0.1, 0.25); px(g, b.x + 12, b.y + 8, b.w - 24, 9, "#9fb0b6"); px(g, b.x + b.w / 2 - 1, b.y + 3, 3, 4, "#b8bec2"); px(g, b.x + b.w / 2 - 3, b.y + 2, 7, 2, "#d6dadc"); panels(g, b, 2, ""); },
  toilet(g, W, H) { const b = body(g, W, H, "#e4e6e2", "#aeb4b2", 14); px(g, b.x + 5, b.y + 3, b.w - 10, 8, "#d1d5d2"); px(g, b.x + b.w - 9, b.y + 5, 3, 3, "#aeb4b2"); g.fillStyle = "#f4f5f1"; g.beginPath(); g.ellipse(b.x + b.w / 2, b.y + 22, 14, 12, 0, 0, 6.28); g.fill(); g.fillStyle = "#8aa2aa"; g.beginPath(); g.ellipse(b.x + b.w / 2, b.y + 22, 9, 7, 0, 0, 6.28); g.fill(); },
  locker(g, W, H, v) { const col = ["#59707a", "#5a6b58", "#6a5a50", "#5a5f70"][v & 3]; const b = body(g, W, H, shade(col, 0.1), col, 38); for (let i = 0; i < 4; i++) px(g, b.x + 8, b.fy + 4 + i * 3, b.w - 16, 1, "rgba(0,0,0,.55)"); px(g, b.x + b.w / 2 - 1, b.fy + 2, 2, b.h - b.topH - 4, "rgba(0,0,0,.4)"); px(g, b.x + b.w - 11, b.fy + 20, 3, 8, "#c0c4c8"); px(g, b.x + 7, b.fy + 18, 8, 5, "#e8e0c8"); },
  rack(g, W, H) { const b = body(g, W, H, "#6b5030", "#4a3620", 34); px(g, b.x + 3, b.fy + 2, b.w - 6, b.h - b.topH - 5, "#3a2c1a"); for (let i = 0; i < 3; i++) { const y = b.fy + 5 + i * 9; px(g, b.x + 8, y + 2, b.w - 16, 3, "#25272a"); px(g, b.x + 8, y + 1, 22, 5, "#7a5230"); px(g, b.x + b.w - 20, y + 1, 12, 2, "#3a3d40"); px(g, b.x + 6, y - 1, 2, 7, "#9aa2a6"); px(g, b.x + b.w - 8, y - 1, 2, 7, "#9aa2a6"); } px(g, b.x + 6, b.y + 4, 14, 8, "#a8412e"); },
  medbed(g, W, H) { const x = 3, y = 5, w = W - 6, h = H - 12; px(g, x + 2, y + h, w - 1, 5, "rgba(0,0,0,.3)"); bevel(g, x, y, w, h, "#aab2b6", 0.25, 0.3); bevel(g, x + 4, y + 4, w - 8, h - 8, "#eef0ec", 0.15, 0.2); px(g, x + w * 0.4, y + 4, w * 0.6 - 4, h - 8, "#7fa8c4"); px(g, x + w * 0.4, y + 4, 2, h - 8, "#a8cce0"); bevel(g, x + 8, y + 9, 22, h - 18, "#fbfbf6", 0.15, 0.15); px(g, x, y + 3, 3, h - 6, "#6d757a"); px(g, x + w - 3, y + 3, 3, h - 6, "#6d757a"); disc(g, x + w - 8, y + 10, 3, "#d94a4a"); },
  desk(g, W, H, v) { const b = body(g, W, H, shade(WOODS[v & 3], -0.08), shade(WOODS[v & 3], -0.34), 14); grain(g, b, 81 + v); bevel(g, b.x + b.w - 34, b.y + 4, 22, 5, "#25272a", 0.2, 0.3); bevel(g, b.x + b.w - 32, b.y + 6, 18, 10, "#101216", 0.1, 0.3); px(g, b.x + b.w - 30, b.y + 8, 14, 6, "#6aa8d8"); px(g, b.x + b.w - 30, b.y + 8, 14, 1, "#bfe2ff"); bevel(g, b.x + b.w - 34, b.y + 19, 20, 5, "#3a3d40", 0.25, 0.3); px(g, b.x + 8, b.y + 6, 14, 10, "#ece8d8"); px(g, b.x + 10, b.y + 8, 10, 1, "#8a8a80"); px(g, b.x + 10, b.y + 11, 8, 1, "#8a8a80"); disc(g, b.x + 36, b.y + 12, 4, "#e8e6de"); px(g, b.x + 6, b.fy + 3, 16, 7, "rgba(0,0,0,.25)"); knob(g, b.x + 13, b.fy + 5); },
  machine(g, W, H) { const b = body(g, W, H, "#b0983c", "#7a6a2a", 28); for (let i = 0; i < 7; i++) px(g, b.x + 3 + i * 7, b.fy + b.h - b.topH - 7, 5, 4, i % 2 ? "#1c1d19" : "#d8b030"); disc(g, b.x + b.w / 2, b.y + 14, 9, "#2a2c2e"); disc(g, b.x + b.w / 2, b.y + 14, 7, "#dcdcd2"); px(g, b.x + b.w / 2, b.y + 8, 1, 6, "#c0392b"); px(g, b.x + 6, b.fy + 4, 8, 8, "#c0392b"); for (let i = 0; i < 4; i++) px(g, b.x + b.w - 20, b.fy + 4 + i * 4, 14, 2, "rgba(0,0,0,.5)"); px(g, b.x + 3, b.y + 3, 3, 10, "#6a6e72"); },
  pew(g, W, H, v) { const x = 3, y = 5, w = W - 6, h = H - 12; px(g, x + 2, y + h, w - 1, 5, "rgba(0,0,0,.3)"); bevel(g, x, y, w, 12, shade(WOODS[v & 3], -0.25), 0.2, 0.3); bevel(g, x + 1, y + 11, w - 2, h - 11, WOODS[v & 3], 0.2, 0.3); for (let i = 0; i < 5; i++) px(g, x + 6, y + 18 + i * 5, w - 12, 1, "rgba(30,18,8,.25)"); bevel(g, x, y, 4, h, shade(WOODS[v & 3], -0.35), 0.2, 0.3); bevel(g, x + w - 4, y, 4, h, shade(WOODS[v & 3], -0.35), 0.2, 0.3); },
  altar(g, W, H) { const b = body(g, W, H, "#a8a294", "#7a7568", 18); px(g, b.x + 6, b.y + 10, b.w - 12, 12, "#ece8da"); px(g, b.x + 6, b.y + 20, b.w - 12, 2, "#b84a3a"); px(g, b.x + b.w / 2 - 2, b.y + 4, 4, 14, "#d8b640"); px(g, b.x + b.w / 2 - 6, b.y + 8, 12, 4, "#d8b640"); for (const cx of [14, b.w - 18]) { px(g, b.x + cx, b.y + 8, 4, 10, "#efe6c8"); px(g, b.x + cx + 1, b.y + 4, 2, 4, "#ffb23a"); } },
  workbench(g, W, H, v) { P.bench(g, W, H, v); },
  medstation(g, W, H) { const b = body(g, W, H, "#e0e4e2", "#b8c0c0", 18); px(g, b.x + 6, b.y + 4, 14, 14, "#f6f7f4"); px(g, b.x + 12, b.y + 6, 2, 10, "#c0392b"); px(g, b.x + 8, b.y + 10, 10, 2, "#c0392b"); px(g, b.x + 28, b.y + 6, 24, 10, "#cdd5d6"); for (let i = 0; i < 4; i++) px(g, b.x + 30 + i * 6, b.y + 8, 2, 6, "#8aa0a8"); disc(g, b.x + 66, b.y + 11, 5, "#2e3236"); px(g, b.x + 64, b.y + 5, 3, 6, "#8a9094"); panels(g, b, 3, ""); },
  gunbench(g, W, H) { const b = body(g, W, H, "#4a4f52", "#2d3134", 16); bevel(g, b.x + 5, b.y + 5, 9, 11, "#8a9094", 0.3, 0.3); px(g, b.x + 22, b.y + 9, 26, 4, "#1c1d1f"); px(g, b.x + 22, b.y + 9, 12, 7, "#1c1d1f"); px(g, b.x + 24, b.y + 7, 6, 2, "#6a6e72"); for (let i = 0; i < 4; i++) { px(g, b.x + 58 + i * 5, b.y + 6, 3, 8, "#c8a040"); px(g, b.x + 58 + i * 5, b.y + 5, 3, 2, "#e8c870"); } px(g, b.x + 6, b.fy + 3, b.w - 12, 8, "rgba(0,0,0,.35)"); knob(g, b.x + b.w / 2, b.fy + 5); },
  mechanic(g, W, H) { const b = body(g, W, H, "#b8402e", "#8a2e20", 26); for (let i = 0; i < 3; i++) { px(g, b.x + 4, b.fy + 3 + i * 8, b.w - 8, 6, "rgba(0,0,0,.28)"); px(g, b.x + 4, b.fy + 3 + i * 8, b.w - 8, 1, "rgba(255,255,255,.16)"); px(g, b.x + b.w / 2 - 6, b.fy + 5 + i * 8, 12, 2, "#c8ccd0"); } for (let i = 0; i < 5; i++) px(g, b.x + 6 + i * 6, b.y + 5, 3, 12 - i, "#9aa2a6"); disc(g, b.x + b.w - 16, b.y + 12, 7, "#222426"); disc(g, b.x + b.w - 16, b.y + 12, 3, "#6a6e72"); },
  generic(g, W, H) { const b = body(g, W, H, "#8a7a62", "#5e5240", 16); grain(g, b, 91); },
};

const fcache: Record<string, (HTMLCanvasElement | undefined)[]> = {};
export function furnitureTex(kind: string, tw: number, th: number, v: number): HTMLCanvasElement {
  const key = `${kind}:${tw}x${th}`;
  const row = fcache[key] || (fcache[key] = []);
  return row[v & 3] || (row[v & 3] = (() => {
    const cv = mk(64 * tw, 64 * th);
    (P[kind] || P.generic)(cv.g, cv.c.width, cv.c.height, v & 3);
    crisp(cv, 100);
    outline(cv, "#15160f", 0.35);
    return cv.c;
  })());
}

/** Soft contact shadow for props that need one outside their own sprite. */
export function shadowTex() {
  return memo("shadow", () => { const cv = mk(64, 32); softShadow(cv.g, 32, 16, 28, 11, 0.5); return cv.c; });
}

void fillNoise;
