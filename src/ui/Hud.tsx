// In-game HUD. Desktop: ledger plates + action rail + hotbar. Touch: compact top
// bar, floating twin sticks (move / aim+fire) and contextual action buttons.
import { useEffect, useRef, useState } from "react";
import type { Engine } from "../game/engine";
import { equippedWeapon } from "../game/engine";
import { ITEMS } from "../game/data";
import { MW, bkey } from "../game/world";
import { Icon, Label, Meter, WEATHER_ICON, fmtTime } from "./kit";
import { drawMapArea } from "./mapdraw";
import { FullscreenButton } from "./FullscreenButton";
import { itemIconURL } from "../game/art/items";

const RAIL: { id: string; icon: string; label: string; key: string }[] = [
  { id: "inv", icon: "inv", label: "Inventário", key: "Tab" },
  { id: "map", icon: "map", label: "Mapa", key: "M" },
  { id: "group", icon: "group", label: "Grupo", key: "C" },
  { id: "craft", icon: "craft", label: "Fabricação", key: "" },
  { id: "build", icon: "build", label: "Construção", key: "B" },
  { id: "journal", icon: "journal", label: "Diário", key: "J" },
  { id: "radio", icon: "radio", label: "Rádio", key: "T" },
  { id: "pause", icon: "pause", label: "Pausa", key: "Esc" },
];

export function Hud({ e, panel, onPanel }: { e: Engine; panel: string | null; onPanel: (p: string) => void }) {
  const st = e.state;
  const p = st.player;
  const w = e.weight();
  const cap = e.capacity();
  const night = e.isNight;
  const weather = st.weather.type;
  const touch = e.isTouch;

  const hotbar = p.inventory.filter((it) => ITEMS[it.id]?.weapon).slice(0, 5);
  const eqItem = equippedWeapon(p);
  const equipped = eqItem?.id;
  const eqDef = equipped ? ITEMS[equipped] : undefined;
  const ammoType = eqDef?.weapon?.ammo;
  const stressTone = p.mind.stress > 70 ? "#A83B2A" : p.mind.stress > 40 ? "#E8A33D" : "#5E6B45";
  const hint = hintFor(e);
  const wantLight = night && !p.gear.includes("light_on") &&
    (p.inventory.some((i) => i.id === "lanterna") || p.inventory.some((i) => i.id === "flashlight"));
  const scale = e.settings.uiScale;

  return (
    <div className="pointer-events-none absolute inset-0 z-30 select-none" style={{ fontSize: `${16 * scale}px` }}>
      {/* ---------------- action rail (desktop) ---------------- */}
      {!touch && (
        <nav className="pointer-events-auto absolute left-0 top-1/2 flex -translate-y-1/2 flex-col border-y-2 border-r-2 border-ink">
          {RAIL.map((r) => (
            <button
              key={r.id}
              onClick={() => onPanel(r.id)}
              title={`${r.label}${r.key ? ` (${r.key})` : ""}`}
              className={`flex w-[58px] flex-col items-center gap-1 border-b border-ink/25 py-2.5 transition last:border-b-0 ${
                panel === r.id ? "bg-ink text-amber" : "paper text-ink hover:bg-ink hover:text-paper"
              }`}
            >
              <Icon name={r.icon} size={19} />
              <span className="label text-[8px] leading-none">{r.label.slice(0, 8)}</span>
            </button>
          ))}
        </nav>
      )}

      {/* ---------------- status plate (desktop) ---------------- */}
      {!touch && (
        <section className="paper grain plate absolute left-[68px] top-2 w-[248px] border-2 border-ink px-3 py-2.5 shadow-[4px_4px_0_rgba(0,0,0,.35)]">
          <div className="flex items-baseline justify-between border-b border-ink/40 pb-1.5">
            <div className="stencil truncate text-[17px] leading-none">{p.name}</div>
            <div className="mono text-[10px] text-ink/60">NV {p.level}</div>
          </div>
          <div className="mt-1.5 flex gap-[2px]">
            {Array.from({ length: 30 }).map((_, i) => (
              <span key={i} className="h-[5px] flex-1 border border-ink/20" style={{ background: i < Math.round((p.xp / (p.level * 120)) * 30) ? "#E8A33D" : "rgba(20,21,15,.07)" }} />
            ))}
          </div>
          <div className="mt-2 space-y-[3px]">
            <Meter label="Vida" value={(p.hp / p.maxHp) * 100} tone="#A83B2A" segs={14} />
            <Meter label="Fome" value={p.needs.food} tone="#14150F" segs={14} />
            <Meter label="Sede" value={p.needs.water} tone="#2b3d47" segs={14} />
            <Meter label="Energia" value={p.needs.energy} tone="#5E6B45" segs={14} />
            <Meter label="Sono" value={100 - p.needs.sleep} tone="#5b4a4c" segs={14} />
            <Meter label="Stress" value={p.mind.stress} tone={stressTone} segs={14} />
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1 border-t border-ink/30 pt-1.5">
            {p.injuries.map((i) => (
              <span key={i} className="mono border border-oxide px-1 text-[9px] uppercase text-oxide">{injLabel(i)}</span>
            ))}
            {p.infection > 0 && <span className="mono border border-oxide bg-oxide/15 px-1 text-[9px] text-oxide">INFEC {Math.round(p.infection)}%</span>}
            {p.bleed > 3 && <span className="mono border border-oxide bg-oxide px-1 text-[9px] text-paper">HEMORRAGIA</span>}
            <span className="mono border border-ink/40 px-1 text-[9px] text-ink/70">{Math.round(w)}/{Math.round(cap)} kg</span>
          </div>
        </section>
      )}

      {/* ---------------- clock / conditions (desktop) ---------------- */}
      {!touch && (
        <>
          <section className="paper grain plate absolute right-2 top-2 w-[196px] border-2 border-ink px-3 py-2 shadow-[-4px_4px_0_rgba(0,0,0,.35)]">
            <div className="flex items-end justify-between">
              <div>
                <Label>Dia</Label>
                <div className="mono text-[26px] leading-none">{String(st.day).padStart(2, "0")}</div>
              </div>
              <div className="text-right">
                <div className="mono text-[30px] leading-none tracking-tight">{fmtTime(st.time)}</div>
                <div className="mono text-[10px] text-ink/60">{night ? "NOITE" : "DIA"}</div>
              </div>
            </div>
            <div className="mt-1.5 flex items-center gap-2 border-t border-ink/40 pt-1.5">
              <span className={night ? "text-ink" : "text-amber2"}><Icon name={WEATHER_ICON[weather] || "sun"} size={20} /></span>
              <span className="label text-ink/70">{weatherLabel(weather)}</span>
              <span className="mono ml-auto text-[12px]">{Math.round(st.weather.temp)}°C</span>
            </div>
            <div className="mt-2 space-y-1.5">
              <Meter label="Ruído" value={st.noiseLevel} tone={st.noiseLevel > 55 ? "#A83B2A" : "#14150F"} segs={12} />
              <Meter label="Ameaça" value={100 - st.threat} tone={st.threat < 35 ? "#A83B2A" : "#5E6B45"} segs={12} />
              <Meter label="Moral" value={p.mind.morale} tone="#5E6B45" segs={12} />
            </div>
          </section>
          <div className="pointer-events-auto absolute right-2 top-[188px]"><FullscreenButton /></div>
        </>
      )}

      {/* ---------------- hotbar (desktop) ---------------- */}
      {!touch && (
        <div className="pointer-events-auto absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1">
          {hotbar.map((it, i) => {
            const def = ITEMS[it.id];
            const on = equipped === it.id;
            return (
              <button
                key={it.uid}
                onClick={() => e.equipSlot(i)}
                className={`paper relative h-[64px] w-[122px] overflow-hidden border-2 px-1.5 pt-1 text-left transition ${
                  on ? "border-amber shadow-[0_0_0_2px_#14150F]" : "border-ink hover:border-ink/60"
                }`}
              >
                <img src={itemIconURL(it.id, def.cat)} alt="" className="absolute -right-1 -top-0.5 h-[44px] w-[44px] opacity-90 [image-rendering:pixelated]" />
                <div className="mono text-[9px] text-ink/50">{i + 1}</div>
                <div className="stencil relative max-w-[78px] text-[11px] leading-[1.05]">{def.name}</div>
                <div className="mono absolute bottom-1 left-1.5 text-[11px]">
                  {def.weapon?.kind === "gun" ? `${it.mag ?? 0}/${countAmmo(p.inventory, def.weapon.ammo || "")}` : `DANO ${def.weapon?.damage}`}
                </div>
                {on && <div className="mono absolute right-1 bottom-1 text-[9px] text-oxide">EM MÃO</div>}
              </button>
            );
          })}
        </div>
      )}
      {!touch && (
        <div className="paper absolute bottom-[76px] left-1/2 hidden -translate-x-1/2 border border-ink px-3 py-1 sm:block">
          <span className="mono text-[11px]">
            {eqDef ? (
              <>
                <strong className="stencil text-[13px]">{eqDef.name}</strong>
                {eqDef.weapon?.kind === "gun" ? (
                  <span className="ml-3">{eqItem?.mag ?? 0} no carregador · {countAmmo(p.inventory, ammoType || "")} reservas · {ammoType ? ITEMS[ammoType]?.name : ""}</span>
                ) : (
                  <span className="ml-3">DANO {eqDef.weapon?.damage} · ALCANCE {eqDef.weapon?.range} · DUR {eqItem?.dur ?? "—"}</span>
                )}
              </>
            ) : (<span className="text-ink/60">MÃOS VAZIAS</span>)}
            {p.reloadT > 0 && <span className="ml-3 text-oxide">RECARREGAR…</span>}
          </span>
        </div>
      )}

      {/* ---------------- minimap (desktop) ---------------- */}
      {!touch && (
        <div className="paper grain plate absolute bottom-2 right-2 hidden border-2 border-ink p-1 sm:block">
          <MiniMap e={e} size={150} />
          <div className="mono mt-1 flex justify-between px-0.5 text-[9px] text-ink/60">
            <span>CARTA 07</span>
            <span>{Math.round(p.x / 32)}E {Math.round(p.y / 32)}N</span>
          </div>
        </div>
      )}

      {/* ---------------- compact top bar (touch) ---------------- */}
      {touch && (
        <section
          className="paper grain pointer-events-auto absolute inset-x-0 top-0 flex items-center gap-2 border-b-2 border-ink px-2 py-1"
          style={{ paddingLeft: "max(8px, env(safe-area-inset-left))", paddingRight: "max(8px, env(safe-area-inset-right))", paddingTop: "max(4px, env(safe-area-inset-top))" }}
        >
          <div className="w-[96px] shrink-0">
            <div className="stencil truncate text-[13px] leading-none">{p.name}</div>
            <div className="mono text-[9px] text-ink/60">D{st.day} · {fmtTime(st.time)} · {Math.round(st.weather.temp)}°</div>
          </div>
          <div className="flex w-[128px] shrink-0 flex-col gap-[3px]">
            <Mini label="VIDA" value={(p.hp / p.maxHp) * 100} tone="#A83B2A" />
            <Mini label="FOME" value={p.needs.food} tone="#14150F" />
            <Mini label="SEDE" value={p.needs.water} tone="#2b3d47" />
          </div>
          <div className="hidden w-[100px] shrink-0 flex-col gap-[3px] min-[700px]:flex">
            <Mini label="RUÍDO" value={st.noiseLevel} tone={st.noiseLevel > 55 ? "#A83B2A" : "#14150F"} />
            <Mini label="AMEAÇA" value={100 - st.threat} tone={st.threat < 35 ? "#A83B2A" : "#5E6B45"} />
            <Mini label="ENERG." value={p.needs.energy} tone="#5E6B45" />
          </div>
          <span className="shrink-0 text-ink"><Icon name={WEATHER_ICON[weather] || "sun"} size={18} /></span>
          <div className="ml-auto flex shrink-0 gap-1">
            {RAIL.filter((r) => r.id !== "pause").map((r) => (
              <TopBtn key={r.id} active={panel === r.id} onClick={() => onPanel(r.id)} icon={r.icon} label={r.label} />
            ))}
            <FullscreenButton className="!h-[34px] !w-[34px] !border" size={16} />
            <TopBtn onClick={() => onPanel("pause")} icon="pause" label="Pausa" />
          </div>
        </section>
      )}
      {touch && p.injuries.length + (p.bleed > 3 ? 1 : 0) + (p.infection > 0 ? 1 : 0) > 0 && (
        <div className="absolute left-2 top-[52px] flex flex-wrap gap-1" style={{ marginLeft: "env(safe-area-inset-left)" }}>
          {p.bleed > 3 && <span className="mono border border-oxide bg-oxide px-1 text-[9px] text-paper">HEMORRAGIA</span>}
          {p.infection > 0 && <span className="mono border border-oxide bg-paper px-1 text-[9px] text-oxide">INFEC {Math.round(p.infection)}%</span>}
          {p.injuries.slice(0, 3).map((i) => <span key={i} className="mono border border-oxide bg-paper px-1 text-[9px] uppercase text-oxide">{injLabel(i)}</span>)}
        </div>
      )}

      {/* ---------------- toasts ---------------- */}
      <div className={`absolute flex w-[270px] flex-col gap-1 ${touch ? "left-1/2 top-[54px] -translate-x-1/2" : "bottom-[86px] left-[68px]"}`}>
        {st.toasts.map((t) => (
          <div
            key={t.id}
            className={`border-l-4 px-3 py-1.5 text-[14px] leading-tight shadow-[3px_3px_0_rgba(0,0,0,.3)] ${
              t.tone === "bad" ? "border-oxide bg-ink text-paper"
                : t.tone === "good" ? "border-moss bg-paper text-ink"
                  : t.tone === "radio" ? "border-amber bg-ink text-amber"
                    : "border-ink bg-paper text-ink"
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>

      {/* ---------------- desktop interaction hints ---------------- */}
      {!touch && (hint || wantLight) && (
        <div className="absolute bottom-[112px] left-1/2 flex -translate-x-1/2 flex-col items-center gap-1">
          {hint && <div className="paper border border-ink px-3 py-1"><span className="mono text-[12px]">{hint}</span></div>}
          {!st.driving && st.vehicles.some((v) => Math.hypot(v.x - p.x, v.y - p.y) < 74) && (
            <div className="paper border border-ink px-3 py-1"><span className="mono text-[12px]">G · PORTA-MALAS DO VEÍCULO</span></div>
          )}
          {wantLight && (
            <div className="border border-amber bg-ink/85 px-3 py-1"><span className="mono text-[12px] text-amber">F · LIGAR A LANTERNA — vai anoitecer</span></div>
          )}
        </div>
      )}

      {/* ---------------- loot progress ---------------- */}
      {st.lootT && (
        <div className="absolute left-1/2 top-[58%] w-[240px] -translate-x-1/2 border-2 border-ink bg-paper px-3 py-2">
          <div className="label mb-1 flex justify-between"><span>Vasculhar {st.lootT.name}</span><span className="mono">{Math.round((st.lootT.t / st.lootT.dur) * 100)}%</span></div>
          <div className="h-2 border border-ink/50"><div className="h-full bg-ink" style={{ width: `${(st.lootT.t / st.lootT.dur) * 100}%` }} /></div>
        </div>
      )}

      {st.buildMode && (
        <div className={`pointer-events-auto absolute left-1/2 -translate-x-1/2 border-2 border-ink bg-amber px-4 py-1.5 ${touch ? "top-[56px]" : "top-3"}`}>
          <span className="label">MODO CONSTRUÇÃO · {touch ? "TOCA NO CHÃO PARA ERGUER" : "CLICA PARA ERGUER"} · </span>
          <button className="label underline" onClick={() => e.handleAction("pause")}>CANCELAR</button>
        </div>
      )}

      {touch && <TouchControls e={e} hint={hint} />}
    </div>
  );
}

function TopBtn({ icon, label, onClick, active }: { icon: string; label: string; onClick: () => void; active?: boolean }) {
  return (
    <button
      aria-label={label}
      onClick={onClick}
      className={`flex h-[34px] w-[34px] items-center justify-center border ${active ? "border-ink bg-ink text-amber" : "border-ink bg-transparent text-ink active:bg-ink active:text-paper"}`}
    >
      <Icon name={icon} size={17} />
    </button>
  );
}

function Mini({ label, value, tone }: { label: string; value: number; tone: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className="flex items-center gap-1">
      <span className="mono w-[38px] shrink-0 text-[8px] tracking-wider text-ink/60">{label}</span>
      <span className="h-[7px] flex-1 border border-ink/40" style={{ background: `linear-gradient(90deg, ${tone} ${v}%, rgba(20,21,15,.1) ${v}%)` }} />
    </div>
  );
}

export function weatherLabel(w: string) {
  return ({ clear: "Limpo", clouds: "Nublado", rain: "Chuva", storm: "Tempestade", fog: "Nevoeiro" } as Record<string, string>)[w] || w;
}

/** Mirrors the engine's interact() priority so the player knows what E does. */
export function hintFor(e: Engine): string | null {
  const st = e.state;
  const p = st.player;
  if (st.driving) return "E · Sair do veículo";
  const near = (x: number, y: number, r: number) => Math.hypot(x - p.x, y - p.y) < r;
  for (const v of st.vehicles) if (near(v.x, v.y, 62)) return `E · Entrar em ${v.name}`;
  for (const s of st.survivors) if (!s.dead && near(s.x, s.y, 60)) return `E · Falar com ${s.name}`;
  for (let a = 0; a < 6; a++) {
    const ang = p.aim + (a % 2 ? 0.45 : -0.45) + (a > 2 ? 0.9 : 0);
    const tx = Math.floor((p.x + Math.cos(ang) * 42) / 32);
    const ty = Math.floor((p.y + Math.sin(ang) * 42) / 32);
    const b = e.world.barriers.get(bkey(tx, ty));
    if (b) {
      if (b.kind === "door") return `E · ${b.open ? "Fechar" : "Abrir"} porta`;
      if (b.kind === "window") return "E · Partir janela";
      return "Barricada no caminho";
    }
  }
  for (const b of st.built) {
    if (!near(b.x * 32 + 16, b.y * 32 + 16, 46)) continue;
    if (b.kind === "box") return "E · Abrir caixa";
    if (b.kind === "campfire") return "E · Cozinhar na fogueira";
    if (b.kind === "bed") return "E · Dormir";
  }
  const bi = e.world.bAt[Math.floor(p.y / 32) * MW + Math.floor(p.x / 32)];
  if (bi >= 0) {
    const b = e.world.buildings[bi];
    for (const f of b.furniture) {
      const cx = (f.x + f.w / 2) * 32, cy = (f.y + f.h / 2) * 32;
      if (!near(cx, cy, 48)) continue;
      if (f.container) return `E · Vasculhar ${f.label}`;
      if (f.kind === "bed") return "E · Dormir";
      if (["workbench", "medstation", "gunbench", "mechanic", "stove"].includes(f.kind)) return "E · Usar bancada";
    }
  }
  if (st.ground.some((g) => near(g.x, g.y, 30))) return "E · Apanhar objeto";
  return null;
}

function injLabel(i: string) {
  return ({ scratch: "Rasgão", cut: "Corte", bleed: "Hemorragia", fracture: "Fratura", infection: "Infecção", fever: "Febre", sprain: "Entorse", pain: "Dor" } as Record<string, string>)[i] || i;
}

function countAmmo(inv: { id: string; qty: number }[], type: string) {
  if (!type) return 0;
  return inv.filter((i) => i.id === type).reduce((s, i) => s + i.qty, 0);
}

export function MiniMap({ e, size, threats = false, span = 44 }: { e: Engine; size: number; threats?: boolean; span?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.floor(size * dpr)) { cv.width = Math.floor(size * dpr); cv.height = Math.floor(size * dpr); }
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawMapArea(ctx, e, size, size, span, { threats });
  });
  return <canvas ref={ref} style={{ width: size, height: size, display: "block" }} />;
}

/* ================================ TOUCH ==================================== */
interface StickEnd { dt: number; moved: number; x: number; y: number }

function Stick({
  e, zone, radius, onVec, onEnd, hint, disabled, kind,
}: {
  e: Engine;
  kind: "move" | "aim";
  zone: React.CSSProperties; radius: number; hint: string; disabled?: boolean;
  onVec: (nx: number, ny: number, mag: number, cx: number, cy: number) => void;
  onEnd: (s: StickEnd) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useRef<number | null>(null);
  const t0 = useRef(0);
  const moved = useRef(0);
  const [s, setS] = useState<{ ox: number; oy: number; dx: number; dy: number } | null>(null);

  const down = (ev: React.PointerEvent) => {
    if (id.current !== null) return;
    ev.preventDefault();
    ref.current?.setPointerCapture(ev.pointerId);
    id.current = ev.pointerId;
    if (kind === "move") e.touch.moveId = ev.pointerId; else e.touch.aimId = ev.pointerId;
    const r = ref.current!.getBoundingClientRect();
    t0.current = performance.now();
    moved.current = 0;
    setS({ ox: ev.clientX - r.left, oy: ev.clientY - r.top, dx: 0, dy: 0 });
    onVec(0, 0, 0, ev.clientX, ev.clientY);
  };
  const move = (ev: React.PointerEvent) => {
    if (ev.pointerId !== id.current || !s) return;
    const r = ref.current!.getBoundingClientRect();
    let dx = ev.clientX - r.left - s.ox, dy = ev.clientY - r.top - s.oy;
    const d = Math.hypot(dx, dy);
    moved.current = Math.max(moved.current, d);
    if (d > radius) { dx = (dx / d) * radius; dy = (dy / d) * radius; }
    setS({ ...s, dx, dy });
    onVec(dx / radius, dy / radius, Math.min(1, d / radius), ev.clientX, ev.clientY);
  };
  const up = (ev: React.PointerEvent) => {
    if (ev.pointerId !== id.current) return;
    id.current = null;
    if (kind === "move" && e.touch.moveId === ev.pointerId) e.touch.moveId = null;
    if (kind === "aim" && e.touch.aimId === ev.pointerId) e.touch.aimId = null;
    setS(null);
    onEnd({ dt: performance.now() - t0.current, moved: moved.current, x: ev.clientX, y: ev.clientY });
  };

  return (
    <div
      ref={ref}
      onPointerDown={disabled ? undefined : down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      className="pointer-events-auto absolute"
      style={{ ...zone, touchAction: "none", pointerEvents: disabled ? "none" : "auto" }}
    >
      {!s && (
        <div className="pointer-events-none absolute bottom-[58px] left-1/2 -translate-x-1/2 text-center opacity-70">
          <div className="mono rounded-sm bg-ink/55 px-2 py-0.5 text-[9px] tracking-widest text-paper">{hint}</div>
        </div>
      )}
      {s && (
        <>
          <div className="pointer-events-none absolute rounded-full border-2 border-paper/70 bg-ink/35" style={{ left: s.ox - radius, top: s.oy - radius, width: radius * 2, height: radius * 2 }} />
          <div className="pointer-events-none absolute rounded-full border-2 border-ink bg-amber/90" style={{ left: s.ox + s.dx - radius * 0.38, top: s.oy + s.dy - radius * 0.38, width: radius * 0.76, height: radius * 0.76 }} />
        </>
      )}
    </div>
  );
}

function TBtn({
  label, onDown, onUp, size, active, tone = "paper", sub, className = "",
}: {
  label: string; onDown: () => void; onUp?: () => void; size: number; active?: boolean; sub?: string;
  tone?: "paper" | "oxide" | "amber"; className?: string;
}) {
  const t = tone === "oxide" ? "bg-oxide text-paper" : tone === "amber" ? "bg-amber text-ink" : active ? "bg-ink text-amber" : "paper text-ink";
  return (
    <button
      onPointerDown={(ev) => { ev.preventDefault(); navigator.vibrate?.(8); onDown(); }}
      onPointerUp={() => onUp?.()}
      onPointerCancel={() => onUp?.()}
      onPointerLeave={() => onUp?.()}
      onContextMenu={(ev) => ev.preventDefault()}
      style={{ width: size, height: size, touchAction: "none" }}
      className={`label pointer-events-auto flex flex-col items-center justify-center rounded-full border-2 border-ink leading-none shadow-[2px_2px_0_rgba(0,0,0,.35)] active:scale-95 ${t} ${className}`}
    >
      <span style={{ fontSize: size > 56 ? 13 : 10 }}>{label}</span>
      {sub && <span className="mono mt-[2px] text-[8px] tracking-normal opacity-70">{sub}</span>}
    </button>
  );
}

function TouchControls({ e, hint }: { e: Engine; hint: string | null }) {
  const st = e.state;
  const p = st.player;
  const S = e.settings;
  const k = S.touchScale || 1;
  const swap = !!S.touchSwap;
  const op = S.touchOpacity ?? 0.85;
  const big = 66 * k, sm = 48 * k;
  const driving = !!st.driving;
  const eq = equippedWeapon(p);
  const spec = eq ? ITEMS[eq.id]?.weapon : undefined;
  const gun = spec?.kind === "gun";
  const weapons = p.inventory.filter((i) => ITEMS[i.id]?.weapon).length;
  const hasLight = p.inventory.some((i) => i.id === "lanterna" || i.id === "flashlight");
  const nearCar = !driving && st.vehicles.some((v) => Math.hypot(v.x - p.x, v.y - p.y) < 74);
  const topInset = 46;
  const side = (right: boolean) => (right !== swap ? { right: 0 } : { left: 0 });
  const edge = (right: boolean) => ((right !== swap) ? { right: "max(14px, env(safe-area-inset-right))" } : { left: "max(14px, env(safe-area-inset-left))" });

  const moveVec = (nx: number, ny: number, mag: number) => {
    const t = e.touch;
    t.active = true;
    t.mx = mag < 0.12 ? 0 : nx;
    t.my = mag < 0.12 ? 0 : ny;
    t.run = t.run && mag > 0.12 ? t.run : t.run;
  };
  const aimVec = (nx: number, ny: number, mag: number, cx: number, cy: number) => {
    const t = e.touch;
    const r = e.canvas.getBoundingClientRect();
    e.mouse.sx = cx - r.left; e.mouse.sy = cy - r.top;
    if (st.buildMode) return;
    t.ax = nx; t.ay = ny;
    t.aiming = mag > 0.28;
    t.attack = mag > 0.4;
  };
  const aimEnd = (s: StickEnd) => {
    const t = e.touch;
    t.aiming = false; t.attack = false;
    if (st.buildMode) {
      if (s.moved < 18) { const r = e.canvas.getBoundingClientRect(); e.placeAtScreen(s.x - r.left, s.y - r.top); }
      return;
    }
    if (s.dt < 300 && s.moved < 16) { t.tapT = 0.7; t.tapAng = NaN; }
  };

  const hintShort = hint ? hint.replace(/^E · /, "") : null;

  return (
    <div className="absolute inset-0" style={{ opacity: op }}>
      <Stick
        e={e}
        kind="move"
        zone={{ ...side(false), top: topInset, bottom: 0, width: "44%" }}
        radius={56 * k} hint="MOVER"
        onVec={moveVec}
        onEnd={() => { e.touch.mx = 0; e.touch.my = 0; }}
      />
      <Stick
        e={e}
        kind="aim"
        zone={{ ...side(true), top: topInset, bottom: 0, width: "56%" }}
        radius={56 * k} hint={st.buildMode ? "TOCA PARA ERGUIR" : "ARRASTA PARA MIRAR E ATACAR · TOCA PARA ATACAR"}
        onVec={aimVec} onEnd={aimEnd}
      />

      {/* weapon chip */}
      <button
        onPointerDown={(ev) => { ev.preventDefault(); e.cycleWeapon(1); }}
        className="paper pointer-events-auto absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-1.5 border-2 border-ink px-2 py-0.5"
        style={{ touchAction: "none" }}
      >
        {eq && <img src={itemIconURL(eq.id, "weapon")} alt="" className="h-[26px] w-[26px] [image-rendering:pixelated]" />}
        <span className="mono text-[10px]">
          {eq ? `${ITEMS[eq.id].name} · ${gun ? `${eq.mag ?? 0}/${countAmmo(p.inventory, spec?.ammo || "")}` : `DANO ${spec?.damage}`}` : "MÃOS VAZIAS"}
        </span>
        {weapons > 1 && <span className="label text-oxide">↻</span>}
      </button>

      {/* action cluster */}
      <div className="pointer-events-none absolute flex items-end gap-2" style={{ bottom: "max(12px, env(safe-area-inset-bottom))", ...edge(true), flexDirection: swap ? "row" : "row-reverse" }}>
        <div className="flex flex-col items-center gap-2">
          {hintShort && (
            <div className="paper max-w-[130px] border border-ink px-2 py-0.5 text-center"><span className="mono text-[10px] leading-tight">{hintShort}</span></div>
          )}
          <TBtn label={driving ? "SAIR" : "E"} sub={hintShort ? "AGIR" : undefined} size={big} tone={hintShort || driving ? "amber" : "paper"} onDown={() => e.handleAction("interact")} />
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {driving && <TBtn label="BUZINA" size={sm} onDown={() => e.handleAction("honk")} />}
          {!driving && <TBtn label="CORRER" size={sm} active={e.touch.run} onDown={() => { e.touch.run = !e.touch.run; e.onUi(); }} />}
          {!driving && gun && (eq?.mag ?? 0) < (spec?.mag ?? 0) && <TBtn label="RECARR." size={sm} tone="oxide" onDown={() => e.handleAction("reload")} />}
          {hasLight && <TBtn label="LUZ" size={sm} active={p.gear.includes("light_on")} onDown={() => { e.handleAction("light"); }} />}
          {weapons > 1 && !driving && <TBtn label="ARMA" size={sm} onDown={() => e.cycleWeapon(1)} />}
          {nearCar && <TBtn label="MALA" size={sm} onDown={() => e.handleAction("use")} />}
          {!driving && !nearCar && <TBtn label="USAR" size={sm} onDown={() => e.handleAction("use")} />}
        </div>
      </div>
    </div>
  );
}
