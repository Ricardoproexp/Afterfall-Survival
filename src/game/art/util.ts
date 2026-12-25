// Pixel-art toolkit: every texture/sprite in AFTERFALL is painted from code on
// 64×64 canvases (1 tile = 64 px). Periodic noise keeps terrain tiles seamless.
import { hash2, mulberry32 } from "../rng";

export interface Cv {
  c: HTMLCanvasElement;
  g: CanvasRenderingContext2D;
}

export function mk(w: number, h = w): Cv {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.imageSmoothingEnabled = false;
  return { c, g };
}

export const rand = (seed: number) => mulberry32(seed >>> 0);

export function rgbOf(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((x) => x + x).join("") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const toHex = (r: number, g: number, b: number) =>
  "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");

/** amt < 0 darkens, amt > 0 lightens (−1..1). */
export function shade(hex: string, amt: number): string {
  const [r, g, b] = rgbOf(hex);
  if (amt < 0) {
    const k = 1 + amt;
    return toHex(r * k, g * k, b * k);
  }
  return toHex(r + (255 - r) * amt, g + (255 - g) * amt, b + (255 - b) * amt);
}

export function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = rgbOf(a);
  const [r2, g2, b2] = rgbOf(b);
  return toHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

/** Smooth value noise, periodic with period `p` cells on x (and y). */
export function vnoise(x: number, y: number, p: number, seed: number): number {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const L = (a: number, b: number) => hash2(((a % p) + p) % p, ((b % p) + p) % p, seed);
  const a = L(ix, iy), b = L(ix + 1, iy), c = L(ix, iy + 1), d = L(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/** Fills the whole canvas with layered, seamless noise around `base`. */
export function fillNoise(
  g: CanvasRenderingContext2D, w: number, h: number, base: string, amp: number, seed: number,
  scales: [number, number][] = [[16, 0.45], [8, 0.35], [2, 0.2]],
) {
  const img = g.createImageData(w, h);
  const d = img.data;
  const [br, bg, bb] = rgbOf(base);
  let tw = 0;
  for (const [, wt] of scales) tw += wt;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let n = 0;
      for (const [s, wt] of scales) n += (vnoise(x / s, y / s, Math.max(1, Math.floor(64 / s)), seed + s) - 0.5) * wt;
      n = (n / tw) * 2;
      const i = (y * w + x) * 4;
      d[i] = br + n * amp;
      d[i + 1] = bg + n * amp * 0.96;
      d[i + 2] = bb + n * amp * 0.9;
      d[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
}

/** Pixel rect that also wraps around the 64px edges so tiles stay seamless. */
export function pxw(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string) {
  g.fillStyle = col;
  x = Math.round(x); y = Math.round(y);
  g.fillRect(x, y, w, h);
  if (x + w > 64) g.fillRect(x - 64, y, w, h);
  if (y + h > 64) g.fillRect(x, y - 64, w, h);
  if (x + w > 64 && y + h > 64) g.fillRect(x - 64, y - 64, w, h);
}

export function px(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string) {
  g.fillStyle = col;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** Filled rect with 1px light edge top/left and dark edge bottom/right. */
export function bevel(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string, hi = 0.2, lo = 0.3) {
  px(g, x, y, w, h, col);
  px(g, x, y, w, 1, shade(col, hi));
  px(g, x, y, 1, h, shade(col, hi * 0.6));
  px(g, x, y + h - 1, w, 1, shade(col, -lo));
  px(g, x + w - 1, y, 1, h, shade(col, -lo * 0.7));
}

export function grad(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c1: string, c2: string, vertical = true) {
  const gr = vertical ? g.createLinearGradient(0, y, 0, y + h) : g.createLinearGradient(x, 0, x + w, 0);
  gr.addColorStop(0, c1);
  gr.addColorStop(1, c2);
  g.fillStyle = gr;
  g.fillRect(x, y, w, h);
}

export function disc(g: CanvasRenderingContext2D, x: number, y: number, r: number, col: string) {
  g.fillStyle = col;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

/** Hard-edge the antialiased vector edges so everything reads as pixel art. */
export function crisp(cv: Cv, thr = 120) {
  const { c, g } = cv;
  const img = g.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  for (let i = 3; i < d.length; i += 4) d[i] = d[i] < thr ? 0 : 255;
  g.putImageData(img, 0, 0);
}

/** 1px dark outline around opaque pixels. */
export function outline(cv: Cv, col = "#15160f", alpha = 0.92) {
  const { c, g } = cv;
  const w = c.width, h = c.height;
  const img = g.getImageData(0, 0, w, h);
  const src = new Uint8ClampedArray(img.data);
  const d = img.data;
  const [r, gg, b] = rgbOf(col);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (src[i + 3] > 20) continue;
      const n =
        (x > 0 && src[i - 4 + 3] > 200) || (x < w - 1 && src[i + 4 + 3] > 200) ||
        (y > 0 && src[i - w * 4 + 3] > 200) || (y < h - 1 && src[i + w * 4 + 3] > 200);
      if (n) { d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255 * alpha; }
    }
  g.putImageData(img, 0, 0);
}

export function finish(cv: Cv, out = true) {
  crisp(cv);
  if (out) outline(cv);
  return cv.c;
}

export function softShadow(g: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, a = 0.35) {
  g.save();
  g.translate(cx, cy);
  g.scale(1, ry / rx);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  gr.addColorStop(0, `rgba(0,0,0,${a})`);
  gr.addColorStop(0.7, `rgba(0,0,0,${a * 0.55})`);
  gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr;
  g.beginPath();
  g.arc(0, 0, rx, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

export function pick<T>(r: () => number, arr: readonly T[]): T {
  return arr[Math.floor(r() * arr.length) % arr.length];
}

export const memoMap = new Map<string, HTMLCanvasElement>();
export function memo(key: string, fn: () => HTMLCanvasElement): HTMLCanvasElement {
  let c = memoMap.get(key);
  if (!c) {
    c = fn();
    memoMap.set(key, c);
  }
  return c;
}
