// Vehicle sprites (128×64, facing east) and the manila paper texture for the UI.
import { mk, px, bevel, shade, finish, memo, grad, vnoise, rand, disc } from "./util";

type G = CanvasRenderingContext2D;

function rr(g: G, x: number, y: number, w: number, h: number, r: number, col: string) {
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath(); g.fill();
}

function wheel(g: G, x: number, y: number) {
  rr(g, x, y, 17, 9, 3, "#121314"); px(g, x + 2, y + 1, 13, 2, "#34363a"); px(g, x + 6, y + 3, 5, 3, "#8a9096");
}

function bodyShell(g: G, x: number, y: number, w: number, h: number, col: string) {
  rr(g, x - 1, y - 1, w + 2, h + 2, 8, "#15160f");
  rr(g, x, y, w, h, 7, col);
  grad(g, x + 2, y + 2, w - 4, h * 0.45, shade(col, 0.2), shade(col, 0.02));
  grad(g, x + 2, y + h * 0.55, w - 4, h * 0.45 - 2, shade(col, -0.05), shade(col, -0.32));
  px(g, x + 6, y + 1, w - 12, 2, shade(col, 0.4));
  px(g, x + 6, y + h - 3, w - 12, 2, shade(col, -0.45));
}

function glass(g: G, pts: number[][]) {
  g.fillStyle = "#26363f"; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); g.fill();
  const [a, b] = [pts[0], pts[2]];
  g.fillStyle = "rgba(150,200,225,.55)"; g.beginPath(); g.moveTo(a[0] + 1, a[1] + 1); g.lineTo((a[0] + b[0]) / 2, a[1] + 1); g.lineTo(a[0] - 2, b[1] - 1); g.closePath(); g.fill();
}

function lights(g: G, x0: number, x1: number, y0: number, y1: number) {
  px(g, x1 - 4, y0 + 3, 4, 7, "#f6efc0"); px(g, x1 - 4, y1 - 10, 4, 7, "#f6efc0"); px(g, x1 - 2, y0 + 4, 2, 5, "#fff"); px(g, x1 - 2, y1 - 9, 2, 5, "#fff");
  px(g, x0, y0 + 3, 4, 7, "#b82a22"); px(g, x0, y1 - 10, 4, 7, "#b82a22"); px(g, x0, y0 + 4, 2, 2, "#ff7a68"); px(g, x0, y1 - 9, 2, 2, "#ff7a68");
}

function car(g: G, col: string, kind: string) {
  const long = kind === "suv" ? 1 : 0;
  wheel(g, 22, 7); wheel(g, 22, 48); wheel(g, 90, 7); wheel(g, 90, 48);
  bodyShell(g, 8, 11, 112, 42, col);
  px(g, 86, 14, 32, 36, shade(col, 0.07)); px(g, 86, 31, 32, 2, shade(col, -0.2)); // hood crease
  for (let i = 0; i < 5; i++) px(g, 117, 20 + i * 5, 3, 2, "#1a1b1c");
  px(g, 14, 16, 22, 32, shade(col, 0.02)); px(g, 14, 31, 22, 2, shade(col, -0.2)); // trunk
  const rx = long ? 32 : 40;
  g.fillStyle = shade(col, 0.1); g.fillRect(rx + 2, 17, 76 - rx - 2, 30);
  glass(g, [[88, 17], [76, 20], [76, 44], [88, 47]]);
  glass(g, [[rx - 2, 19], [rx + 2, 17], [rx + 2, 47], [rx - 2, 45]]);
  px(g, rx + 4, 19, 72 - rx, 26, shade(col, 0.16)); px(g, rx + 4, 19, 72 - rx, 2, shade(col, 0.4)); px(g, rx + 4, 31, 72 - rx, 1, shade(col, -0.1));
  g.fillStyle = "#1c2a31"; g.fillRect(rx + 2, 14, 74 - rx, 3); g.fillRect(rx + 2, 47, 74 - rx, 3); // side windows
  px(g, rx + 2, 14, 74 - rx, 1, "rgba(150,200,225,.5)"); px(g, rx + 2, 47, 74 - rx, 1, "rgba(150,200,225,.3)");
  for (const x of [52, 64]) { px(g, x, 13, 1, 5, "rgba(0,0,0,.4)"); px(g, x, 46, 1, 5, "rgba(0,0,0,.4)"); }
  if (long) { px(g, rx + 8, 20, 2, 24, "#1a1b1c"); px(g, rx + 30, 20, 2, 24, "#1a1b1c"); px(g, rx + 8, 20, 24, 1, "#2a2c2e"); }
  px(g, 80, 8, 5, 4, shade(col, -0.1)); px(g, 80, 52, 5, 4, shade(col, -0.1)); // mirrors
  lights(g, 8, 120, 11, 53);
}

function pickup(g: G, col: string) {
  wheel(g, 20, 7); wheel(g, 20, 48); wheel(g, 94, 7); wheel(g, 94, 48);
  bodyShell(g, 8, 11, 112, 42, col);
  px(g, 92, 14, 26, 36, shade(col, 0.07)); px(g, 92, 31, 26, 2, shade(col, -0.2));
  rr(g, 12, 15, 52, 34, 2, "#141516"); px(g, 14, 17, 48, 30, "#2a2b2d");
  for (let i = 0; i < 7; i++) px(g, 16 + i * 7, 17, 2, 30, "#3a3c3f");
  px(g, 14, 17, 48, 2, "#4a4d51"); px(g, 14, 45, 48, 2, "#17181a");
  px(g, 28, 24, 20, 14, "#8a5a2a"); px(g, 28, 24, 20, 2, "#b0803f"); px(g, 36, 24, 4, 14, "#6a4220");
  bevel(g, 62, 15, 32, 34, shade(col, 0.1), 0.25, 0.25);
  glass(g, [[94, 18], [86, 20], [86, 44], [94, 46]]); glass(g, [[64, 20], [67, 18], [67, 46], [64, 44]]);
  px(g, 68, 19, 16, 26, shade(col, 0.18)); px(g, 68, 19, 16, 2, shade(col, 0.4));
  px(g, 68, 14, 18, 3, "#1c2a31"); px(g, 68, 47, 18, 3, "#1c2a31");
  lights(g, 8, 120, 11, 53); px(g, 118, 22, 2, 20, "#1a1b1c");
}

function van(g: G, col: string, kind: string) {
  wheel(g, 20, 7); wheel(g, 20, 48); wheel(g, 94, 7); wheel(g, 94, 48);
  bodyShell(g, 6, 9, 116, 46, col);
  px(g, 104, 13, 16, 38, shade(col, 0.06)); px(g, 104, 31, 16, 2, shade(col, -0.2));
  grad(g, 10, 12, 92, 40, shade(col, 0.14), shade(col, 0.0));
  px(g, 10, 12, 92, 2, shade(col, 0.4));
  for (let i = 0; i < 4; i++) px(g, 16 + i * 22, 12, 1, 40, "rgba(0,0,0,.14)");
  for (const [x, y] of [[26, 22], [58, 34], [80, 20]]) bevel(g, x, y, 14, 8, shade(col, -0.08), 0.3, 0.3);
  glass(g, [[110, 15], [102, 18], [102, 46], [110, 49]]);
  px(g, 14, 31, 80, 1, "rgba(0,0,0,.18)");
  px(g, 98, 8, 5, 4, shade(col, -0.1)); px(g, 98, 52, 5, 4, shade(col, -0.1));
  lights(g, 6, 122, 9, 55);
  if (kind === "ambulance") {
    px(g, 10, 12, 92, 3, "#c0392b"); px(g, 10, 49, 92, 3, "#c0392b");
    px(g, 48, 22, 8, 20, "#c0392b"); px(g, 42, 28, 20, 8, "#c0392b");
    bevel(g, 84, 18, 8, 28, "#2e2e30", 0.3, 0.3); px(g, 85, 19, 6, 12, "#e04a3a"); px(g, 85, 33, 6, 12, "#4a7ad8");
  }
}

function camper(g: G, col: string) {
  wheel(g, 22, 7); wheel(g, 22, 48); wheel(g, 112, 7); wheel(g, 112, 48);
  bodyShell(g, 6, 9, 148, 46, col);
  px(g, 128, 13, 24, 38, shade(col, 0.06)); px(g, 128, 31, 24, 2, shade(col, -0.2));
  grad(g, 10, 12, 114, 40, shade(col, 0.16), shade(col, 0.02)); px(g, 10, 12, 114, 2, "#fff");
  px(g, 10, 28, 114, 3, "#a8402e"); px(g, 10, 33, 114, 2, "#d8a030"); // stripes
  bevel(g, 24, 16, 22, 10, "#c8ccd0", 0.3, 0.3); bevel(g, 70, 18, 14, 14, "#d8dcdf", 0.3, 0.3); px(g, 74, 22, 6, 6, "#5a6a74");
  bevel(g, 96, 36, 18, 12, "#bfc3c6", 0.3, 0.3); for (let i = 0; i < 4; i++) px(g, 98 + i * 4, 38, 2, 8, "#8a9094");
  for (let i = 0; i < 3; i++) px(g, 54 + i * 3, 40, 1, 6, "rgba(0,0,0,.2)");
  glass(g, [[142, 15], [132, 18], [132, 46], [142, 49]]);
  px(g, 124, 14, 2, 36, "rgba(0,0,0,.3)");
  lights(g, 6, 154, 9, 55);
}

function police(g: G, col: string) {
  car(g, "#23282d", "car");
  px(g, 44, 15, 36, 3, "#e8e8e4"); px(g, 44, 46, 36, 3, "#e8e8e4"); px(g, 50, 13, 24, 1, "#fff"); px(g, 90, 18, 18, 26, "#2a3036"); px(g, 90, 29, 18, 3, "#e8e8e4");
  bevel(g, 54, 20, 12, 24, "#202226", 0.3, 0.3); px(g, 55, 21, 10, 11, "#e03a2e"); px(g, 55, 33, 10, 10, "#3a6ad8"); px(g, 56, 22, 4, 3, "#ffb0a8"); px(g, 56, 34, 4, 3, "#a8c4ff");
  void col;
}

function moto(g: G, col: string) {
  rr(g, 4, 25, 20, 14, 5, "#121314"); px(g, 8, 29, 12, 6, "#34363a"); px(g, 12, 31, 4, 2, "#8a9096");
  rr(g, 42, 25, 20, 14, 5, "#121314"); px(g, 46, 29, 12, 6, "#34363a"); px(g, 50, 31, 4, 2, "#8a9096");
  bevel(g, 22, 27, 18, 10, "#4a4d51", 0.3, 0.3);
  bevel(g, 20, 24, 22, 16, col, 0.3, 0.3); px(g, 22, 26, 18, 2, shade(col, 0.4));
  bevel(g, 6, 27, 16, 10, "#1c1d1f", 0.25, 0.3);
  px(g, 38, 31, 12, 2, "#8a9096"); px(g, 46, 20, 3, 24, "#2a2c2e"); px(g, 44, 20, 7, 3, "#8a9096"); px(g, 44, 41, 7, 3, "#8a9096");
  px(g, 56, 29, 4, 6, "#f6efc0"); px(g, 4, 28, 2, 8, "#b82a22");
}

export function vehicleTex(kind: string, color: string): HTMLCanvasElement {
  return memo(`veh:${kind}:${color}`, () => {
    const wide = kind === "camper";
    const cv = mk(wide ? 160 : kind === "moto" ? 64 : 128, 64);
    const g = cv.g;
    if (kind === "pickup") pickup(g, color);
    else if (kind === "van") van(g, color, "van");
    else if (kind === "ambulance") van(g, "#e4e2da", "ambulance");
    else if (kind === "camper") camper(g, "#d8d4c4");
    else if (kind === "police") police(g, color);
    else if (kind === "moto") moto(g, color);
    else car(g, color, kind);
    return finish(cv);
  });
}

/* ---------------------------------- UI paper ----------------------------------- */
export function makePaperURL(size = 256): string {
  const cv = mk(size);
  const { g } = cv;
  const img = g.createImageData(size, size);
  const d = img.data;
  const base = [228, 221, 203];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const p = (s: number, seed: number) => vnoise(x / s, y / s, size / s, seed) - 0.5;
      const n = p(64, 3) * 0.35 + p(16, 5) * 0.3 + p(4, 7) * 0.2 + p(1, 11) * 0.28;
      const i = (y * size + x) * 4;
      d[i] = base[0] + n * 34; d[i + 1] = base[1] + n * 34; d[i + 2] = base[2] + n * 38; d[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  const r = rand(77);
  g.lineWidth = 1;
  for (let i = 0; i < 380; i++) { // paper fibres, wrapped for seamlessness
    const x = r() * size, y = r() * size, l = 3 + r() * 9, a = r() * 6.28;
    g.strokeStyle = r() < 0.5 ? "rgba(120,100,70,.16)" : "rgba(255,252,240,.30)";
    for (const dx of [0, -size, size]) for (const dy of [0, -size, size]) { g.beginPath(); g.moveTo(x + dx, y + dy); g.quadraticCurveTo(x + dx + Math.cos(a) * l * 0.5, y + dy + Math.sin(a + 0.6) * l * 0.5, x + dx + Math.cos(a) * l, y + dy + Math.sin(a) * l); g.stroke(); }
  }
  for (let i = 0; i < 90; i++) { disc(g, r() * size, r() * size, 0.6 + r() * 0.8, "rgba(80,60,40,.28)"); }
  for (let i = 0; i < 5; i++) { const x = r() * size, y = r() * size, rad = 14 + r() * 26; const gr = g.createRadialGradient(x, y, 1, x, y, rad); gr.addColorStop(0, "rgba(150,120,70,.10)"); gr.addColorStop(1, "rgba(150,120,70,0)"); g.fillStyle = gr; for (const dx of [0, -size, size]) for (const dy of [0, -size, size]) { g.save(); g.translate(dx, dy); g.fillRect(x - rad, y - rad, rad * 2, rad * 2); g.restore(); } }
  return cv.c.toDataURL("image/png");
}
