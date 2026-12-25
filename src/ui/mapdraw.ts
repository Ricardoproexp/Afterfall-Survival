// Shared map drawing used by the HUD minimap and the full cartography panel.
import type { Engine } from "../game/engine";
import { MW, TILE } from "../game/world";

const C: Record<number, string> = {
  0: "#46512f", 1: "#34362f", 2: "#6f6a5d", 3: "#6b5c44", 4: "#2a2c23",
  5: "#4c4231", 6: "#2b3d47", 7: "#35411f", 8: "#6d6335", 9: "#4a4941",
  10: "#7c7669", 11: "#57544c", 12: "#5b4a4c", 13: "#3b3c37",
};

export function drawMapArea(
  ctx: CanvasRenderingContext2D,
  e: Engine,
  w: number,
  h: number,
  span: number,
  opts: { threats?: boolean; grid?: boolean } = {},
) {
  const st = e.state;
  const p = st.player;
  const tx0 = p.x / TILE - span / 2;
  const ty0 = p.y / TILE - span / 2;
  const s = w / span;
  const step = span > 90 ? 2 : 1;

  ctx.fillStyle = "#d6cdb9";
  ctx.fillRect(0, 0, w, h);

  for (let j = 0; j < span; j += step) {
    for (let i = 0; i < span; i += step) {
      const tx = Math.floor(tx0 + i);
      const ty = Math.floor(ty0 + j);
      if (tx < 0 || ty < 0 || tx >= MW || ty >= MW) continue;
      const cx = Math.floor(tx / 8), cy = Math.floor(ty / 8);
      if (!st.discovered[cy * 30 + cx]) continue;
      ctx.fillStyle = C[e.world.tiles[ty * MW + tx]] || "#46512f";
      ctx.fillRect(i * s, j * s, s * step + 0.5, s * step + 0.5);
    }
  }

  if (opts.grid !== false) {
    ctx.strokeStyle = "rgba(20,21,15,0.14)";
    ctx.lineWidth = 1;
    const g = 8 * s;
    ctx.beginPath();
    for (let x = (-(tx0 % 8) * s) % g; x < w; x += g) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (let y = (-(ty0 % 8) * s) % g; y < h; y += g) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
  }

  const toMap = (wx: number | undefined, wy: number | undefined) => ({
    x: ((wx ?? 0) / TILE - tx0) * s,
    y: ((wy ?? 0) / TILE - ty0) * s,
  });

  // discovered points of interest
  ctx.font = '600 9px "IBM Plex Mono", monospace';
  for (const poi of e.world.pois) {
    const cx = Math.floor(poi.x / TILE / 8), cy = Math.floor(poi.y / TILE / 8);
    if (!st.discovered[cy * 30 + cx]) continue;
    const m = toMap(poi.x, poi.y);
    if (m.x < 0 || m.y < 0 || m.x > w || m.y > h) continue;
    ctx.fillStyle = "#a83b2a";
    ctx.fillRect(m.x - 3, m.y - 3, 6, 6);
    if (s > 1.4) {
      ctx.fillStyle = "rgba(20,21,15,0.85)";
      ctx.fillText(poi.name.slice(0, 16).toUpperCase(), m.x + 5, m.y + 3);
    }
  }

  // quest markers
  for (const q of st.quests) {
    if (q.done || !q.x) continue;
    const m = toMap(q.x, q.y);
    if (m.x < 0 || m.y < 0 || m.x > w || m.y > h) continue;
    ctx.strokeStyle = "#e8a33d";
    ctx.lineWidth = 2;
    ctx.strokeRect(m.x - 5, m.y - 5, 10, 10);
  }

  // player markers
  for (const mk of st.markers) {
    const m = toMap(mk.x, mk.y);
    if (m.x < 0 || m.y < 0 || m.x > w || m.y > h) continue;
    ctx.strokeStyle = "#14150F";
    ctx.beginPath();
    ctx.arc(m.x, m.y, 4, 0, 6.28);
    ctx.stroke();
  }

  for (const s2 of st.survivors) {
    if (s2.dead) continue;
    const m = toMap(s2.x, s2.y);
    if (m.x < -6 || m.y < -6 || m.x > w + 6 || m.y > h + 6) continue;
    ctx.fillStyle = "#5E6B45";
    ctx.beginPath();
    ctx.arc(m.x, m.y, 3, 0, 6.28);
    ctx.fill();
    ctx.strokeStyle = "#14150F";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  if (opts.threats) {
    ctx.fillStyle = "#a83b2a";
    for (const z of st.zombies) {
      if (z.dead || Math.hypot(z.x - p.x, z.y - p.y) > 640) continue;
      const m = toMap(z.x, z.y);
      if (m.x < 0 || m.y < 0 || m.x > w || m.y > h) continue;
      ctx.fillRect(m.x - 1, m.y - 1, 2.5, 2.5);
    }
  }

  // vehicles
  ctx.fillStyle = "rgba(20,21,15,0.6)";
  for (const v of st.vehicles) {
    const cx = Math.floor(v.x / TILE / 8), cy = Math.floor(v.y / TILE / 8);
    if (!st.discovered[cy * 30 + cx]) continue;
    const m = toMap(v.x, v.y);
    if (m.x < 0 || m.y < 0 || m.x > w || m.y > h) continue;
    ctx.fillRect(m.x - 1.5, m.y - 1.5, 3, 3);
  }

  // player arrow
  const pm = toMap(p.x, p.y);
  ctx.save();
  ctx.translate(pm.x, pm.y);
  ctx.rotate(p.aim);
  ctx.fillStyle = "#E8A33D";
  ctx.strokeStyle = "#14150F";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(7, 0);
  ctx.lineTo(-4, 4.5);
  ctx.lineTo(-4, -4.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
