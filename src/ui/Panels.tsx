// All in-game dossier panels: inventory, cartography, group, crafting,
// building, journal, radio, storage, pause/settings, dispatch cards and death.
import { useEffect, useRef, useState } from "react";
import type { Engine } from "../game/engine";
import { resolveDispatch, pushRadio, pushLog, countItem, pushItem, removeItem } from "../game/engine";
import {
  ITEMS, CAT_LABEL, RECIPES, BENCH_LABEL, BUILDABLES, STAT_LABEL, SKILL_LABEL,
  TMAP, DIFFICULTIES, FACTIONS,
} from "../game/data";
import type { Actor, Item, Order } from "../game/types";
import { Btn, FORMS, Label, Meter, Row, Sheet, Stamp, Tabs, fmtTime } from "./kit";
import { itemIconURL } from "../game/art/items";
import { FullscreenButton } from "./FullscreenButton";
import hordeImg from "../assets/horde.jpg";
import { drawMapArea } from "./mapdraw";

const rerender = (e: Engine) => e.onUi();

export function Panels({
  e, panel, setPanel, talkId, onQuit, onLoad,
}: {
  e: Engine;
  panel: string | null;
  setPanel: (p: string | null) => void;
  talkId: string | null;
  onQuit: () => void;
  onLoad: (slot: string) => void;
}) {
  if (!panel) return null;
  const close = () => setPanel(null);
  switch (panel) {
    case "inv": return <Inventory e={e} close={close} />;
    case "loot": return <LootPanel e={e} close={close} />;
    case "box": return <BoxPanel e={e} close={close} />;
    case "map": return <MapPanel e={e} close={close} />;
    case "group": return <GroupPanel e={e} close={close} />;
    case "craft": return <CraftPanel e={e} close={close} />;
    case "build": return <BuildPanel e={e} close={close} />;
    case "journal": return <JournalPanel e={e} close={close} />;
    case "radio": return <RadioPanel e={e} close={close} />;
    case "pause": return <PausePanel e={e} close={close} onQuit={onQuit} onLoad={onLoad} setPanel={setPanel} />;
    case "settings": return <SettingsPanel e={e} close={close} setPanel={setPanel} />;
    case "controls": return <ControlsPanel e={e} close={close} setPanel={setPanel} />;
    case "dead": return <DeathPanel e={e} onQuit={onQuit} onLoad={onLoad} />;
    case "dispatch": return <DispatchCard e={e} close={close} />;
    case "talk": return <TalkCard e={e} id={talkId} close={close} />;
    default: return null;
  }
}

/* ---------------------------------------------------------- INVENTORY */
function Inventory({ e, close }: { e: Engine; close: () => void }) {
  const [cat, setCat] = useState("all");
  const [sel, setSel] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const p = e.state.player;
  const w = e.weight(), cap = e.capacity();
  const list = p.inventory.filter(
    (i) => (cat === "all" || ITEMS[i.id]?.cat === cat) && (!q || (ITEMS[i.id]?.name || "").toLowerCase().includes(q.toLowerCase())),
  );
  const item = p.inventory.find((i) => i.uid === sel) || null;
  const def = item ? ITEMS[item.id] : null;
  const equipped = p.gear.find((g) => g.startsWith("eq:"))?.slice(3);
  const eqDef = equipped ? ITEMS[equipped] : null;

  const cats = ["all", "weapon", "ammo", "food", "drink", "med", "material", "tool", "gear", "misc"];

  return (
    <Sheet form={FORMS.inv} title="Inventário" onClose={close} width={640}
      footer={
        <div>
          <div className="label mb-1 flex justify-between">
            <span>Carga</span>
            <span className="mono">{w.toFixed(1)} / {cap.toFixed(1)} kg</span>
          </div>
          <div className="h-3 border border-ink/60">
            <div className="h-full" style={{ width: `${Math.min(100, (w / cap) * 100)}%`, background: w / cap > 0.9 ? "#A83B2A" : "#14150F" }} />
          </div>
        </div>
      }>
      <Tabs items={cats.map((c) => ({ id: c, label: c === "all" ? "Tudo" : CAT_LABEL[c] }))} value={cat} onChange={setCat} />
      <input
        value={q}
        onChange={(ev) => setQ(ev.target.value)}
        placeholder="Procurar…"
        className="mono mb-3 w-full border border-ink/50 bg-paper2 px-2 py-1.5 text-[13px] outline-none focus:border-ink"
      />

      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
        {list.map((it) => {
          const d = ITEMS[it.id];
          const on = sel === it.uid;
          const eq = equipped === it.id;
          return (
            <button
              key={it.uid}
              onClick={() => setSel(it.uid)}
              className={`relative h-[88px] border p-1 text-left transition ${on ? "border-ink bg-amber/30" : "border-ink/40 hover:border-ink"}`}
            >
              <span className="absolute inset-x-0 top-0 h-[3px]" style={{ background: catColor(d?.cat) }} />
              <img src={itemIconURL(it.id, d?.cat)} alt="" className="pointer-events-none absolute left-1/2 top-[8px] h-[46px] w-[46px] -translate-x-1/2 [image-rendering:pixelated]" />
              <span className="mono absolute right-1 top-1 text-[10px] text-ink/60">{it.qty > 1 ? `×${it.qty}` : ""}</span>
              {eq && <span className="mono absolute left-1 top-1 text-[9px] text-oxide">EM MÃO</span>}
              <span className="absolute inset-x-1 bottom-1 block truncate text-[11px] leading-tight">{d?.name || it.id}</span>
              {it.mag !== undefined && <span className="mono absolute bottom-[18px] left-1 text-[9px] text-ink/60">{it.mag} tiros</span>}
            </button>
          );
        })}
        {list.length === 0 && <div className="col-span-full border border-dashed border-ink/40 p-6 text-center mono text-[12px] text-ink/60">Nada nesta categoria.</div>}
      </div>

      {item && def && (
        <div className="relative mt-4 border-2 border-ink bg-paper2/60 p-3">
          <img src={itemIconURL(item.id, def.cat)} alt="" className="pointer-events-none absolute right-3 top-14 h-[64px] w-[64px] [image-rendering:pixelated]" />
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="stencil text-[22px] leading-none">{def.name}</div>
              <div className="mono text-[10px] uppercase tracking-widest text-ink/60">{CAT_LABEL[def.cat]} · {def.weight.toFixed(2)} kg un.</div>
            </div>
            <Stamp>{def.cat === "weapon" ? "ARMA" : def.cat === "med" ? "MÉDICO" : "ITEM"}</Stamp>
          </div>
          <p className="mt-2 pr-[72px] text-[14px] leading-snug text-ink/80">{def.desc}</p>

          {def.weapon && (
            <div className="mt-2 grid grid-cols-2 gap-x-4">
              <Row k="Dano" v={def.weapon.damage} />
              <Row k="Alcance" v={`${def.weapon.range} px`} />
              <Row k="Cadência" v={`${(1 / def.weapon.cd).toFixed(1)}/s`} />
              <Row k="Ruído" v={def.weapon.noise} />
              <Row k="Estamina" v={def.weapon.stamina} />
              {def.weapon.ammo && <Row k="Munição" v={ITEMS[def.weapon.ammo]?.name || def.weapon.ammo} />}
              {def.weapon.mag !== undefined && <Row k="Carregador" v={`${item.mag ?? 0}/${def.weapon.mag}`} />}
              {def.weapon.dur && <Row k="Durabilidade" v={`${item.dur ?? def.weapon.dur}/${def.weapon.dur}`} />}
            </div>
          )}
          {def.use && (
            <div className="mt-1 grid grid-cols-2 gap-x-4">
              {Object.entries(def.use).map(([k, v]) => (
                <Row key={k} k={useLabel(k)} v={`${(v as number) > 0 ? "+" : ""}${v}`} tone={(v as number) > 0 ? "#5E6B45" : "#A83B2A"} />
              ))}
            </div>
          )}
          {def.capacity ? <Row k="Capacidade" v={`+${def.capacity} kg`} /> : null}

          <div className="mt-3 flex flex-wrap gap-2">
            {!def.weapon && def.use && <Btn tone="ink" onClick={() => { e.useItem(item.uid); rerender(e); }}>Usar</Btn>}
            {def.weapon && <Btn tone="amber" onClick={() => { e.equipByUid(item); rerender(e); }}>Equipar</Btn>}
            {eqDef && def.weapon && <span className="mono self-center text-[11px] text-ink/60">em uso: {eqDef.name}</span>}
            <Btn onClick={() => { e.dropItem(item.uid); setSel(null); }}>Largar</Btn>
            <Btn onClick={() => { e.transfer(item.uid, "vehicle"); rerender(e); }}>Guardar no veículo</Btn>
            {e.state.box && <Btn onClick={() => { e.transfer(item.uid, "box"); rerender(e); }}>Guardar</Btn>}
            <Btn onClick={() => { e.transfer(item.uid, "survivor", e.state.survivors.find((s) => !s.dead)?.id); rerender(e); }}>Dar ao grupo</Btn>
            {item.qty > 1 && (
              <Btn onClick={() => {
                const half = Math.floor(item.qty / 2);
                removeItem(p, item.uid, half);
                pushItem(p, item.id, half);
                rerender(e);
              }}>Dividir</Btn>
            )}
          </div>
        </div>
      )}
    </Sheet>
  );
}

function catColor(c?: string) {
  return ({ weapon: "#14150F", ammo: "#3b3c37", food: "#E8A33D", drink: "#2b3d47", med: "#A83B2A", material: "#8a823f", tool: "#5E6B45", gear: "#5b4a4c", misc: "#6f6a5d" } as Record<string, string>)[c || "misc"] || "#6f6a5d";
}
function useLabel(k: string) {
  return ({ hp: "Vida", food: "Fome", water: "Sede", energy: "Energia", sleep: "Sono", hygiene: "Higiene", stress: "Stress", morale: "Moral", temp: "Temperatura", bleed: "Hemorragia", infection: "Infecção", cure: "Cura", pain: "Dor", intox: "Intoxicação" } as Record<string, string>)[k] || k;
}

/* ------------------------------------------------------------- LOOT */
function LootPanel({ e, close }: { e: Engine; close: () => void }) {
  const loot = e.state.loot;
  if (!loot) return null;
  const take = (it: Item) => {
    if (!e.canCarry(it.id, it.qty)) { e.toast("Mochila cheia.", "bad"); return; }
    pushItem(e.state.player, it.id, it.qty);
    const at = loot.items.findIndex((x) => x.uid === it.uid);
    if (at >= 0) loot.items.splice(at, 1); // in place: the container keeps the same array
    rerender(e);
  };
  const takeAll = () => {
    for (const it of [...loot.items]) take(it);
    if (loot.items.length === 0) { e.state.loot = null; close(); }
  };
  return (
    <Sheet form={FORMS.loot} title={loot.name || "Vasculhar"} onClose={() => { e.state.loot = null; close(); }} width={480}
      footer={<div className="flex gap-2"><Btn tone="amber" onClick={takeAll}>Pegar tudo</Btn><Btn onClick={() => { e.state.loot = null; close(); }}>Fechar</Btn></div>}>
      <p className="mono mb-3 text-[12px] text-ink/60">{loot.items.length} objeto(s) · o ruído do vasculhar atrai atenção.</p>
      <div className="space-y-1">
        {loot.items.map((it) => (
          <div key={it.uid} className="flex items-center gap-3 border-b border-dotted border-ink/30 py-1.5">
            <img src={itemIconURL(it.id, ITEMS[it.id]?.cat)} alt="" className="h-9 w-9 shrink-0 [image-rendering:pixelated]" />
            <span className="flex-1 text-[14px]">{ITEMS[it.id]?.name || it.id}</span>
            <span className="mono text-[12px] text-ink/60">×{it.qty}</span>
            <Btn onClick={() => take(it)}>Pegar</Btn>
          </div>
        ))}
        {loot.items.length === 0 && <div className="p-6 text-center mono text-[12px] text-ink/60">Esvaziado.</div>}
      </div>
    </Sheet>
  );
}

/* -------------------------------------------------------------- BOX */
function BoxPanel({ e, close }: { e: Engine; close: () => void }) {
  const box = e.state.box;
  const p = e.state.player;
  if (!box) return null;
  const dep = (it: Item) => { pushItemInto(box.items, it.id, it.qty); removeItem(p, it.uid, it.qty); rerender(e); };
  const take = (it: Item) => { if (!e.canCarry(it.id, it.qty)) { e.toast("Mochila cheia.", "bad"); return; } pushItem(p, it.id, it.qty); const at = box.items.findIndex((x) => x.uid === it.uid); if (at >= 0) box.items.splice(at, 1); rerender(e); };
  const total = box.items.reduce((s, i) => s + (ITEMS[i.id]?.weight || 0) * i.qty, 0);
  return (
    <Sheet form={FORMS.box} title={box.name} onClose={() => { e.state.box = null; close(); }} width={560}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label className="mb-1">No contentor · {total.toFixed(1)} kg</Label>
          <div className="space-y-1">
            {box.items.map((it) => (
              <div key={it.uid} className="flex items-center gap-2 border-b border-dotted border-ink/30 py-1">
                <img src={itemIconURL(it.id, ITEMS[it.id]?.cat)} alt="" className="h-7 w-7 shrink-0 [image-rendering:pixelated]" /><span className="flex-1 truncate text-[13px]">{ITEMS[it.id]?.name || it.id}</span>
                <span className="mono text-[11px]">×{it.qty}</span>
                <Btn onClick={() => take(it)}>←</Btn>
              </div>
            ))}
            {box.items.length === 0 && <div className="mono text-[12px] text-ink/50">vazio</div>}
          </div>
        </div>
        <div>
          <Label className="mb-1">Na mochila</Label>
          <div className="space-y-1">
            {p.inventory.slice(0, 40).map((it) => (
              <div key={it.uid} className="flex items-center gap-2 border-b border-dotted border-ink/30 py-1">
                <img src={itemIconURL(it.id, ITEMS[it.id]?.cat)} alt="" className="h-7 w-7 shrink-0 [image-rendering:pixelated]" /><span className="flex-1 truncate text-[13px]">{ITEMS[it.id]?.name || it.id}</span>
                <span className="mono text-[11px]">×{it.qty}</span>
                <Btn onClick={() => dep(it)}>→</Btn>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Sheet>
  );
}

function pushItemInto(list: Item[], id: string, qty: number) {
  const def = ITEMS[id];
  if (def?.stack) {
    const ex = list.find((i) => i.id === id);
    if (ex) { ex.qty += qty; return; }
  }
  list.push({ uid: id + "_" + Math.random().toString(36).slice(2, 8), id, qty });
}

/* --------------------------------------------------------------- MAP */
function MapPanel({ e, close }: { e: Engine; close: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const st = e.state;
  const draw = () => {
    const cv = ref.current;
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.floor(w * dpr)) { cv.width = Math.floor(w * dpr); cv.height = Math.floor(h * dpr); }
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawMapArea(ctx, e, w, h, 240, { threats: false });
  };
  useEffect(draw);
  const click = (ev: React.MouseEvent<HTMLCanvasElement>) => {
    const r = ev.currentTarget.getBoundingClientRect();
    const span = 240;
    const tx = st.player.x / 32 - span / 2 + ((ev.clientX - r.left) / r.width) * span;
    const ty = st.player.y / 32 - span / 2 + ((ev.clientY - r.top) / r.height) * span;
    st.markers.push({ x: tx * 32, y: ty * 32, label: `Marca ${st.markers.length + 1}` });
    pushLog(st, "Marcador colocado no mapa.", "info");
    rerender(e);
  };
  const pois = e.world.pois.filter((p) => st.discovered[Math.floor(p.y / 32 / 8) * 30 + Math.floor(p.x / 32 / 8)]);
  return (
    <Sheet form={FORMS.map} title="Carta Regional" onClose={close} width={860}>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <span className="mono text-[11px] text-ink/60">{pois.length}/{e.world.pois.length} pontos descobertos · {st.markers.length} marcações</span>
        <span className="mono text-[11px] text-ink/60">clique na carta para marcar</span>
        {st.markers.length > 0 && <Btn onClick={() => { st.markers.pop(); rerender(e); }}>Desfazer marca</Btn>}
      </div>
      <div className="relative border-2 border-ink" style={{ aspectRatio: "16/9" }}>
        <canvas ref={ref} onClick={click} className="h-full w-full cursor-crosshair" />
        <div className="mono pointer-events-none absolute left-2 top-2 bg-paper/85 px-2 py-1 text-[10px]">N ↑</div>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <Label className="mb-1">Pontos de interesse</Label>
          <div className="scroll-thin max-h-[180px] space-y-1 overflow-y-auto pr-1">
            {pois.map((p) => (
              <div key={p.bid} className="flex items-center gap-2 border-b border-dotted border-ink/30 py-1">
                <span className="h-2.5 w-2.5 bg-oxide" />
                <span className="flex-1 text-[13px]">{p.name}</span>
                <span className="mono text-[11px] text-ink/60">{Math.round(Math.hypot(p.x - st.player.x, p.y - st.player.y) / 32)} m</span>
                <Btn onClick={() => { st.markers.push({ x: p.x, y: p.y, label: p.name }); rerender(e); }}>Marcar</Btn>
              </div>
            ))}
            {pois.length === 0 && <div className="mono text-[12px] text-ink/50">Ainda não descobriste nada. Explora.</div>}
          </div>
        </div>
        <div>
          <Label className="mb-1">Objetivos ativos</Label>
          {st.quests.filter((q) => !q.done).map((q) => (
            <div key={q.id} className="border-b border-dotted border-ink/30 py-1">
              <div className="text-[13px]">{q.title}</div>
              <div className="mono text-[11px] text-ink/60">{q.progress}/{q.target} {q.tag ? `· ${q.tag}` : ""}</div>
            </div>
          ))}
        </div>
      </div>
    </Sheet>
  );
}

/* -------------------------------------------------------------- GROUP */
function GroupPanel({ e, close }: { e: Engine; close: () => void }) {
  const [tab, setTab] = useState("char");
  const st = e.state;
  const p = st.player;
  const orders: Order[] = ["follow", "stay", "guard", "scavenge", "avoid", "medic", "build", "leave"];
  const orderLabel: Record<string, string> = {
    follow: "Seguir-me", stay: "Ficar aqui", guard: "Defender posição", scavenge: "Procurar recursos",
    avoid: "Evitar combate", medic: "Ajudar feridos", build: "Construir", leave: "Mandar embora",
  };
  return (
    <Sheet form={FORMS.group} title="Pessoal & Grupo" onClose={close} width={680}>
      <Tabs items={[{ id: "char", label: "Atributos" }, { id: "grp", label: `Grupo (${st.survivors.filter((s) => !s.dead).length})` }, { id: "state", label: "Estado" }, { id: "base", label: "Base" }]} value={tab} onChange={setTab} />

      {tab === "char" && (
        <div>
          <div className="mb-2 flex items-end justify-between border-b border-ink pb-1">
            <div className="stencil text-[24px]">{p.name}</div>
            <div className="mono text-[12px]">Nível {p.level} · XP {p.xp}/{p.level * 120} · {st.stats.kills} abates</div>
          </div>
          <div className="grid gap-x-6 sm:grid-cols-2">
            <div>
              <Label className="mt-2 mb-1">Atributos</Label>
              {(Object.keys(STAT_LABEL) as (keyof typeof p.stats)[]).map((k) => (
                <div key={k} className="flex items-center gap-2 py-[3px]">
                  <span className="label w-[130px] text-ink/65">{STAT_LABEL[k]}</span>
                  <div className="flex flex-1 gap-[2px]">
                    {Array.from({ length: 20 }).map((_, i) => (
                      <span key={i} className="h-[8px] flex-1 border border-ink/20" style={{ background: i < Math.round(p.stats[k] / 5) ? "#14150F" : "rgba(20,21,15,.06)" }} />
                    ))}
                  </div>
                  <span className="mono w-[26px] text-right text-[12px]">{p.stats[k]}</span>
                </div>
              ))}
            </div>
            <div>
              <Label className="mt-2 mb-1">Competências (uso dá experiência)</Label>
              {(Object.keys(SKILL_LABEL) as (keyof typeof p.skills)[]).map((k) => (
                <div key={k} className="flex items-center gap-2 py-[3px]">
                  <span className="label w-[130px] text-ink/65">{SKILL_LABEL[k]}</span>
                  <div className="flex flex-1 gap-[2px]">
                    {Array.from({ length: 20 }).map((_, i) => (
                      <span key={i} className="h-[8px] flex-1 border border-ink/20" style={{ background: i < Math.round((p.skills[k] || 0) / 5) ? "#5E6B45" : "rgba(20,21,15,.06)" }} />
                    ))}
                  </div>
                  <span className="mono w-[26px] text-right text-[12px]">{Math.round(p.skills[k] || 0)}</span>
                </div>
              ))}
              <Label className="mt-3 mb-1">Traços</Label>
              <div className="flex flex-wrap gap-1.5">
                {p.traits.map((t) => (
                  <span key={t} className={`mono border px-2 py-1 text-[11px] ${TMAP[t]?.pos ? "border-moss text-moss" : "border-oxide text-oxide"}`}>
                    {TMAP[t]?.name} {TMAP[t]?.pts > 0 ? `+${TMAP[t].pts}` : TMAP[t]?.pts}
                  </span>
                ))}
                {p.traits.length === 0 && <span className="mono text-[12px] text-ink/50">nenhum traço</span>}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === "grp" && (
        <div className="space-y-2">
          <MemberRow e={e} a={p} self />
          {st.survivors.filter((s) => !s.dead).map((s) => <MemberRow key={s.id} e={e} a={s} orders={orders} orderLabel={orderLabel} />)}
          {st.survivors.filter((s) => !s.dead).length === 0 && (
            <div className="border border-dashed border-ink/40 p-6 text-center">
              <div className="stencil text-[20px]">Sozinho</div>
              <p className="mono mt-1 text-[12px] text-ink/60">Encontra sobreviventes no mundo e fala com eles (E).</p>
            </div>
          )}
          <p className="mono mt-2 text-[11px] text-ink/60">
            Facções: {FACTIONS.map((f) => `${f.name} ${st.rep[f.id] ?? 0}`).join(" · ")}
          </p>
        </div>
      )}

      {tab === "state" && (
        <div className="grid gap-x-6 sm:grid-cols-2">
          <div>
            <Label className="mb-1">Corpo</Label>
            <Row k="Vida" v={`${Math.round(p.hp)} / ${p.maxHp}`} />
            <Row k="Fome" v={Math.round(p.needs.food)} />
            <Row k="Sede" v={Math.round(p.needs.water)} />
            <Row k="Energia" v={Math.round(p.needs.energy)} />
            <Row k="Sono" v={Math.round(100 - p.needs.sleep)} />
            <Row k="Higiene" v={Math.round(p.needs.hygiene)} />
            <Row k="Temperatura" v={`${Math.round(p.needs.temp)}°C`} />
            <Row k="Estamina" v={Math.round(p.stamina)} />
          </div>
          <div>
            <Label className="mb-1">Mente</Label>
            <Row k="Stress" v={Math.round(p.mind.stress)} tone={p.mind.stress > 60 ? "#A83B2A" : undefined} />
            <Row k="Medo" v={Math.round(p.mind.fear)} tone={p.mind.fear > 60 ? "#A83B2A" : undefined} />
            <Row k="Moral" v={Math.round(p.mind.morale)} tone={p.mind.morale < 35 ? "#A83B2A" : "#5E6B45"} />
            <Row k="Solidão" v={Math.round(p.mind.lonely)} />
            <Row k="Confiança" v={Math.round(p.mind.trust)} />
            <Label className="mt-3 mb-1">Lesões</Label>
            <div className="flex flex-wrap gap-1">
              {p.injuries.length === 0 && <span className="mono text-[12px] text-moss">Sem lesões.</span>}
              {p.injuries.map((i) => <span key={i} className="mono border border-oxide px-2 py-0.5 text-[11px] text-oxide">{i}</span>)}
            </div>
            <div className="mt-2 space-y-1">
              <Meter label="Infecção" value={p.infection} tone="#A83B2A" />
              <Meter label="Hemorragia" value={p.bleed} tone="#7d2a1d" />
              <Meter label="Dor" value={p.pain} tone="#5b4a4c" />
            </div>
          </div>
        </div>
      )}

      {tab === "base" && (
        <div>
          <div className="mb-2 flex items-end justify-between border-b border-ink pb-1">
            <div className="stencil text-[24px]">{st.base.name || "Sem abrigo"}</div>
            <Btn tone="amber" onClick={() => { e.designateBase(); rerender(e); }}>Designar base aqui</Btn>
          </div>
          <div className="grid gap-x-6 sm:grid-cols-2">
            <div>
              <Row k="Estruturas" v={st.base.structures} />
              <Row k="Segurança" v={st.base.security} />
              <Row k="Energia" v={st.base.power > 0 ? "ligada" : "sem gerador"} />
              <Row k="Água" v={st.base.water > 0 ? `${st.base.water} coletores` : "sem coletor"} />
            </div>
            <div>
              <Row k="Alimento" v={st.base.food.toFixed(1)} />
              <Row k="Moral" v={Math.round(st.base.morale)} />
              <Row k="Assaltos recebidos" v={st.base.raids} tone="#A83B2A" />
              <Row k="Hora" v={fmtTime(st.time)} />
            </div>
          </div>
          <Label className="mt-4 mb-1">Estruturas erguidas</Label>
          <div className="scroll-thin max-h-[220px] space-y-1 overflow-y-auto">
            {st.built.map((b, i) => (
              <div key={i} className="flex items-center gap-2 border-b border-dotted border-ink/30 py-1">
                <span className="flex-1 text-[13px]">{BUILDABLES.find((x) => x.id === b.id)?.name || b.kind}</span>
                <span className="mono text-[11px] text-ink/60">{b.x},{b.y}</span>
                <Btn onClick={() => { e.demolish(b.x, b.y); rerender(e); }}>Desmontar</Btn>
              </div>
            ))}
            {st.built.length === 0 && <div className="mono text-[12px] text-ink/50">Ainda não construíste nada.</div>}
          </div>
        </div>
      )}
    </Sheet>
  );
}

function MemberRow({ e, a, orders, orderLabel, self }: {
  e: Engine; a: Actor; orders?: Order[]; orderLabel?: Record<string, string>; self?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border border-ink/45 bg-paper2/50 p-2">
      <div className="flex items-center gap-3">
        <span className="h-8 w-8 shrink-0 border border-ink" style={{ background: a.color }} />
        <div className="min-w-0 flex-1">
          <div className="stencil truncate text-[17px] leading-none">{a.name} {self && <span className="mono text-[10px] text-oxide">TU</span>}</div>
          <div className="mono truncate text-[10px] text-ink/60">{a.backstory}</div>
        </div>
        <div className="w-[110px] shrink-0">
          <Meter label="" value={(a.hp / a.maxHp) * 100} tone="#A83B2A" segs={8} showVal={false} />
          <Meter label="" value={a.mind.morale} tone="#5E6B45" segs={8} showVal={false} />
        </div>
        {!self && (
          <Btn onClick={() => setOpen(!open)}>{open ? "Fechar" : "Gerir"}</Btn>
        )}
      </div>
      {!self && open && (
        <div className="mt-2 border-t border-ink/30 pt-2">
          <div className="flex flex-wrap items-center gap-2">
            <Label>Ordem</Label>
            {orders!.map((o) => (
              <button
                key={o}
                onClick={() => { e.setOrder(a.id, o); rerender(e); }}
                className={`label border px-2 py-1 ${a.order === o ? "border-ink bg-ink text-paper" : "border-ink/40 hover:border-ink"}`}
              >
                {orderLabel![o]}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Label>Afinidade</Label>
            <span className="mono text-[12px]">{Math.round(a.affinity)}</span>
            <span className="mono ml-3 text-[12px] text-ink/60">fome {Math.round(a.needs.food)} · sede {Math.round(a.needs.water)}</span>
            <span className="mono ml-3 text-[12px] text-ink/60">medo {Math.round(a.mind.fear)}</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {e.state.player.inventory.filter((i) => ITEMS[i.id]?.cat === "food" || ITEMS[i.id]?.cat === "weapon").slice(0, 6).map((i) => (
              <Btn key={i.uid} onClick={() => { e.gift(a.id, i.uid); rerender(e); }}>Dar {ITEMS[i.id]?.name}</Btn>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Btn tone="amber" onClick={() => { e.recruit(a.id); rerender(e); }}>Convidar para o grupo</Btn>
            <Btn onClick={() => { const med = e.state.player.inventory.find((x) => x.id === "bandage" || x.id === "medkit"); if (med) e.gift(a.id, med.uid); rerender(e); }}>Dar cuidados</Btn>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------- CRAFT */
function CraftPanel({ e, close }: { e: Engine; close: () => void }) {
  const [bench, setBench] = useState(e.state.craft || "none");
  const p = e.state.player;
  const near = (k: string) => e.nearBench(k);
  const benchNow = ["workbench", "medical", "gunbench", "mechanic", "kitchen"].filter(near);
  const shown = RECIPES.filter((r) => bench === "none" || r.bench === bench);
  return (
    <Sheet form={FORMS.craft} title="Fabricação" onClose={close} width={620}>
      <div className="mb-3 border border-ink/50 bg-paper2/60 p-2">
        <div className="label mb-1">Bancadas próximas</div>
        <div className="mono text-[12px]">
          {benchNow.length ? benchNow.map((b) => BENCH_LABEL[b]).join(" · ") : "Nenhuma — procura uma bancada, estação médica, cozinha ou oficina."}
        </div>
      </div>
      <Tabs items={[{ id: "none", label: "Tudo" }, { id: "workbench", label: "Ferramentas" }, { id: "medical", label: "Médica" }, { id: "gunbench", label: "Armas" }, { id: "kitchen", label: "Cozinha" }, { id: "mechanic", label: "Oficina" }]} value={bench} onChange={setBench} />
      <div className="space-y-2">
        {shown.map((r) => {
          const canBench = r.bench === "none" || near(r.bench);
          const canCost = r.cost.every(([id, n]) => countItem(p, id) >= n);
          const ok = canBench && canCost;
          const skillLvl = p.skills[r.skill] || 0;
          const skillVal = r.skill === "med" ? p.stats.med : r.skill === "mech" ? p.stats.mech : r.skill === "cook" ? p.stats.int : skillLvl;
          const canSkill = skillVal + skillLvl * 0.3 >= r.min;
          return (
            <div key={r.id} className={`border p-3 ${ok && canSkill ? "border-ink" : "border-ink/35 opacity-70"}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="stencil text-[19px] leading-none">{ITEMS[r.out[0]]?.name || r.out[0]} {r.out[1] > 1 ? `×${r.out[1]}` : ""}</div>
                  <div className="mono mt-1 text-[11px] text-ink/60">
                    {BENCH_LABEL[r.bench]} · {SKILL_LABEL[r.skill]} ≥ {r.min} · {r.time}
                  </div>
                </div>
                <Btn tone={ok && canSkill ? "amber" : "ghost"} disabled={!ok || !canSkill}
                  onClick={() => { e.craft(r.id); rerender(e); }}>
                  Fabricar
                </Btn>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {r.cost.map(([id, n]) => {
                  const have = countItem(p, id);
                  return (
                    <span key={id} className={`mono border px-2 py-0.5 text-[11px] ${have >= n ? "border-ink/50" : "border-oxide text-oxide"}`}>
                      {ITEMS[id]?.name || id} {have}/{n}
                    </span>
              );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}

/* -------------------------------------------------------------- BUILD */
function BuildPanel({ e, close }: { e: Engine; close: () => void }) {
  const p = e.state.player;
  return (
    <Sheet form={FORMS.build} title="Construção" onClose={close} width={620}>
      <div className="mb-3 border-l-4 border-amber bg-amber/15 px-3 py-2 text-[13px]">
        Seleciona uma estrutura e clica no chão (até 5 tiles de ti). Shift mantém o modo ativo.
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {BUILDABLES.map((b) => {
          const can = b.cost.every(([id, n]) => countItem(p, id) >= n);
          const skilled = (p.skills.build || 0) >= b.skill;
          return (
            <div key={b.id} className={`border p-3 ${e.state.buildMode === b.id ? "border-ink bg-amber/25" : can ? "border-ink/50" : "border-ink/30 opacity-70"}`}>
              <div className="flex items-center justify-between">
                <div className="stencil text-[18px] leading-none">{b.name}</div>
                <span className="mono text-[11px] text-ink/60">{b.hp} PV</span>
              </div>
              <p className="mt-1 text-[13px] leading-snug text-ink/75">{b.desc}</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {b.cost.map(([id, n]) => {
                  const have = countItem(p, id);
                  return <span key={id} className={`mono border px-1.5 py-0.5 text-[10px] ${have >= n ? "border-ink/50" : "border-oxide text-oxide"}`}>{ITEMS[id]?.name || id} {have}/{n}</span>;
                })}
              </div>
              <div className="mt-2 flex gap-2">
                <Btn tone="amber" disabled={!can || !skilled}
                  onClick={() => { e.state.buildMode = e.state.buildMode === b.id ? null : b.id; close(); rerender(e); }}>
                  {e.state.buildMode === b.id ? "Ativo" : "Selecionar"}
                </Btn>
                {!skilled && <span className="mono self-center text-[10px] text-oxide">construção {b.skill}</span>}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex gap-2 border-t border-ink/40 pt-3">
        <Btn onClick={() => { e.designateBase(); rerender(e); }}>Designar base neste sítio</Btn>
        <Btn onClick={() => { e.state.buildMode = null; rerender(e); }}>Cancelar modo</Btn>
      </div>
    </Sheet>
  );
}

/* ------------------------------------------------------------ JOURNAL */
function JournalPanel({ e, close }: { e: Engine; close: () => void }) {
  const st = e.state;
  return (
    <Sheet form={FORMS.journal} title="Diário de Bordo" onClose={close} width={640}>
      <Label className="mb-1">Objetivos opcionais</Label>
      <div className="space-y-2">
        {st.quests.map((q) => (
          <div key={q.id} className={`border p-3 ${q.done ? "border-moss bg-moss/15" : "border-ink/50"}`}>
            <div className="flex items-center justify-between">
              <div className="stencil text-[18px] leading-none">{q.title}</div>
              <span className="mono text-[11px]">{q.done ? "CONCLUÍDO" : `${q.progress}/${q.target}`}</span>
            </div>
            <p className="mt-1 text-[13px] text-ink/75">{q.detail}</p>
            <div className="mono mt-1 text-[11px] text-ink/60">
              Recompensa: {q.reward.xp} XP{q.reward.items?.map(([i]) => ` · ${ITEMS[i]?.name || i}`).join("")}
              {q.tag ? ` · ${q.tag}` : ""}
            </div>
            {q.x && !q.done && (
              <Btn className="mt-2" onClick={() => { st.markers.push({ x: q.x!, y: q.y!, label: q.title }); rerender(e); }}>Marcar no mapa</Btn>
            )}
          </div>
        ))}
      </div>
      <Label className="mt-4 mb-1">Registo</Label>
      <div className="scroll-thin max-h-[280px] space-y-1 overflow-y-auto border-t border-ink/30 pt-2">
        {[...st.log].reverse().map((l, i) => (
          <div key={i} className="flex gap-2 border-b border-dotted border-ink/25 py-1">
            <span className="mono shrink-0 text-[11px] text-ink/50">D{l.day} {fmtTime(l.t)}</span>
            <span className={`text-[13px] ${l.tone === "bad" ? "text-oxide" : l.tone === "good" ? "text-moss" : "text-ink/85"}`}>{l.text}</span>
          </div>
        ))}
      </div>
    </Sheet>
  );
}

/* --------------------------------------------------------------- RADIO */
function RadioPanel({ e, close }: { e: Engine; close: () => void }) {
  const st = e.state;
  const p = st.player;
  const has = countItem(p, "radio") > 0;
  return (
    <Sheet form={FORMS.radio} title="Transmissões" onClose={close} width={600}
      footer={
        <div className="flex gap-2">
          <Btn tone="amber" disabled={!has} onClick={() => { pushRadio(e, 1); rerender(e); }}>
            Sintonizar
          </Btn>
          {!has && <span className="mono self-center text-[11px] text-oxide">Precisas de um rádio portátil (E também abre o rádio).</span>}
        </div>
      }>
      {!has && (
        <div className="mb-3 border-l-4 border-oxide bg-oxide/10 px-3 py-2 text-[13px]">
          Sem rádio no inventário. Procura em escritórios, casas e postos militares.
        </div>
      )}
      <div className="space-y-2">
        {st.radio.map((m) => (
          <div key={m.id} className={`border p-3 ${m.read ? "border-ink/35" : "border-ink bg-amber/10"}`}>
            <div className="flex items-center justify-between">
              <span className="mono text-[12px] text-oxide">{m.freq} MHz · {m.from}</span>
              <span className="mono text-[11px] text-ink/55">D{m.day} {fmtTime(m.t)}</span>
            </div>
            <p className="mt-1 text-[14px] leading-snug">“{m.text}”</p>
            <div className="mt-2 flex gap-2">
              {m.x !== undefined && (
                <Btn onClick={() => { st.markers.push({ x: m.x!, y: m.y!, label: `Sinal ${m.freq}` }); m.read = true; pushLog(st, `Coordenadas marcadas a partir de ${m.freq}.`, "info"); rerender(e); }}>
                  Marcar coordenadas
                </Btn>
              )}
              {!m.read && <Btn onClick={() => { m.read = true; rerender(e); }}>Marcar como lida</Btn>}
            </div>
          </div>
        ))}
        {st.radio.length === 0 && <div className="border border-dashed border-ink/40 p-6 text-center mono text-[12px] text-ink/60">Estática.</div>}
      </div>
    </Sheet>
  );
}

/* -------------------------------------------------------------- PAUSE */
function PausePanel({ e, close, onQuit, onLoad, setPanel }: {
  e: Engine; close: () => void; onQuit: () => void; onLoad: (s: string) => void; setPanel: (p: string | null) => void;
}) {
  const st = e.state;
  return (
    <Sheet form={FORMS.pause} title="Pausa" onClose={close} width={460}>
      <div className="mono mb-4 border border-ink/40 bg-paper2/60 p-3 text-[12px]">
        DIA {st.day} · {fmtTime(st.time)} · {st.stats.kills} abates · {st.stats.looted} contentores · {st.stats.built} estruturas
      </div>
      <div className="flex flex-col gap-2">
        <Btn tone="amber" onClick={close}>Continuar</Btn>
        <Btn onClick={() => { e.save("1"); rerender(e); }}>Guardar (espaço 1)</Btn>
        <Btn onClick={() => { e.save("2"); rerender(e); }}>Guardar (espaço 2)</Btn>
        <Btn onClick={() => { onLoad("1"); close(); }}>Carregar espaço 1</Btn>
        <Btn onClick={() => { onLoad("auto"); close(); }}>Carregar autoguardação</Btn>
        <Btn onClick={() => setPanel("settings")}>Definições</Btn>
        <Btn onClick={() => setPanel("controls")}>Controlos (teclas)</Btn>
        <FullscreenButton label className="w-full" />
        <Btn tone="oxide" onClick={() => { e.save("auto"); onQuit(); }}>Guardar e sair para o menu</Btn>
      </div>
      <p className="mono mt-4 text-[11px] leading-relaxed text-ink/55">
        Autoguardação a cada 60 s no espaço “auto”. O mundo guarda portas, contentores, veículos, construções, mapa descoberto e progresso.
      </p>
    </Sheet>
  );
}

function SettingsPanel({ e, close, setPanel }: { e: Engine; close: () => void; setPanel: (p: string | null) => void }) {
  const [s, setS] = useState<Record<string, unknown>>({ ...e.settings });
  const apply = (next: Record<string, unknown>) => {
    setS(next);
    Object.assign(e.settings, next);
    rerender(e);
  };
  return (
    <Sheet form={FORMS.settings} title="Definições" onClose={() => setPanel("pause")} width={720}
      footer={<div className="flex gap-2"><Btn tone="amber" onClick={() => setPanel("pause")}>Voltar</Btn><Btn onClick={() => { e.save("1"); }}>Guardar agora</Btn></div>}>
      <SettingsForm s={s} set={apply} />
    </Sheet>
  );
}

export function SettingsForm({ s, set }: { s: Record<string, unknown>; set: (x: Record<string, unknown>) => void }) {
  const num = (label: string, key: string, min: number, max: number, step: number, fmt?: (v: number) => string) => (
    <label className="flex items-center gap-3 border-b border-dotted border-ink/30 py-2">
      <span className="label w-[150px] shrink-0 text-ink/65">{label}</span>
      <input type="range" min={min} max={max} step={step} value={Number(s[key] ?? min)}
        onChange={(ev) => set({ ...s, [key]: Number(ev.target.value) })} className="h-1 flex-1 accent-[#A83B2A]" />
      <span className="mono w-[64px] text-right text-[12px]">{fmt ? fmt(Number(s[key] ?? min)) : String(s[key])}</span>
    </label>
  );
  const tog = (label: string, key: string, on = "LIGADO", off = "DESLIGADO") => (
    <label className="flex cursor-pointer items-center justify-between border-b border-dotted border-ink/30 py-2">
      <span className="label text-ink/65">{label}</span>
      <button onClick={() => set({ ...s, [key]: !s[key] })}
        className={`label border px-3 py-1 ${s[key] ? "border-ink bg-ink text-paper" : "border-ink/50 text-ink/60"}`}>
        {s[key] ? on : off}
      </button>
    </label>
  );
  const vol = (label: string, key: string) => {
    const cur = (s.vol as Record<string, number>) || { music: 0.5, sfx: 0.8, amb: 0.6 };
    return (
      <label className="flex items-center gap-3 border-b border-dotted border-ink/30 py-2">
        <span className="label w-[150px] shrink-0 text-ink/65">{label}</span>
        <input type="range" min={0} max={1} step={0.05} value={cur[key]}
          onChange={(ev) => set({ ...s, vol: { ...cur, [key]: Number(ev.target.value) } })} className="h-1 flex-1 accent-[#A83B2A]" />
        <span className="mono w-[64px] text-right text-[12px]">{Math.round(cur[key] * 100)}%</span>
      </label>
    );
  };
  const ctrl = String(s.controls || "auto");
  return (
    <div className="grid gap-8 sm:grid-cols-2">
      <section>
        <Label className="mb-2">Jogabilidade</Label>
        <label className="flex items-center gap-3 border-b border-dotted border-ink/30 py-2">
          <span className="label w-[150px] shrink-0 text-ink/65">Dificuldade</span>
          <select value={String(s.difficulty || "normal")} onChange={(ev) => set({ ...s, difficulty: ev.target.value })}
            className="mono flex-1 border border-ink/50 bg-paper2 px-2 py-1 text-[13px]">
            {DIFFICULTIES.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </label>
        {num("Velocidade do tempo", "timeSpeed", 0.5, 6, 0.5, (v) => `${v}×`)}
        {num("Frequência de zombies", "density", 0.4, 2.5, 0.1, (v) => `${v}×`)}
        {num("Quantidade de recursos", "lootRate", 0.5, 2, 0.1, (v) => `${v}×`)}
        {tog("Assistência de mira", "aimAssist")}
        {tog("Autoguardação", "autosave")}
        <Label className="mb-2 mt-6">Áudio</Label>
        {vol("Música", "music")}
        {vol("Efeitos", "sfx")}
        {vol("Ambiente", "amb")}
      </section>
      <section>
        <Label className="mb-2">Controlos & ecrã</Label>
        <div className="border-b border-dotted border-ink/30 py-2">
          <div className="label mb-1.5 text-ink/65">Esquema de controlo</div>
          <div className="grid grid-cols-3 gap-1">
            {([["auto", "Automático"], ["touch", "Tátil"], ["desktop", "Teclado + rato"]] as [string, string][]).map(([id, lb]) => (
              <button key={id} onClick={() => set({ ...s, controls: id })}
                className={`label border px-1 py-2 ${ctrl === id ? "border-ink bg-ink text-paper" : "border-ink/50 text-ink/70"}`}>{lb}</button>
            ))}
          </div>
          <p className="mono mt-1.5 text-[10px] leading-snug text-ink/55">
            Automático: telemóvel/tablet → botões tácteis; computador → teclado e rato (muda sozinho se tocares no ecrã).
          </p>
        </div>
        {num("Zoom da câmara", "zoomMul", 0.7, 1.5, 0.05, (v) => `${Math.round(v * 100)}%`)}
        {num("Escala da interface", "uiScale", 0.85, 1.35, 0.05, (v) => `${Math.round(v * 100)}%`)}
        <Label className="mb-2 mt-5">Botões tácteis</Label>
        {num("Opacidade", "touchOpacity", 0.3, 1, 0.05, (v) => `${Math.round(v * 100)}%`)}
        {num("Tamanho", "touchScale", 0.8, 1.4, 0.05, (v) => `${Math.round(v * 100)}%`)}
        {tog("Modo canhoto", "touchSwap", "TROCADO", "NORMAL")}
        {tog("Mira assistida (tátil)", "touchAutoAim")}
        <div className="mt-4"><FullscreenButton label /></div>
      </section>
    </div>
  );
}

const BIND_LABEL: Record<string, string> = {
  up: "Mover cima", down: "Mover baixo", left: "Mover esquerda", right: "Mover direita",
  run: "Correr", interact: "Interagir", light: "Lanterna", reload: "Recarregar",
  prev: "Arma anterior", inv: "Inventário", map: "Mapa", group: "Grupo", build: "Construção",
  journal: "Diário", radio: "Rádio", pause: "Pausa", use: "Usar rápido", honk: "Buzina",
  slot1: "Slot 1", slot2: "Slot 2", slot3: "Slot 3", slot4: "Slot 4", slot5: "Slot 5",
};

function ControlsPanel({ e, close, setPanel }: { e: Engine; close: () => void; setPanel: (p: string | null) => void }) {
  const reb = e.state.rebinding;
  return (
    <Sheet form="FORM 01-B · CONTROLOS" title="Controlos" onClose={() => setPanel("settings")} width={640}
      footer={<div className="flex gap-2"><Btn tone="amber" onClick={() => setPanel("settings")}>Voltar</Btn>
        <Btn onClick={() => { Object.assign(e.bindings, JSON.parse(JSON.stringify(bindingsDefault()))); rerender(e); }}>Repor</Btn></div>}>
      <p className="mb-3 text-[13px] text-ink/75">
        Clica numa linha e pressiona a nova tecla. Rato: esquerda ataca, roda troca de arma, E interage.
      </p>
      <div className="grid gap-x-6 sm:grid-cols-2">
        {Object.keys(BIND_LABEL).map((k) => (
          <button key={k}
            onClick={() => e.rebind(k)}
            className={`flex items-center justify-between border-b border-dotted border-ink/30 py-1.5 text-left ${reb === k ? "bg-amber/40" : "hover:bg-ink/5"}`}>
            <span className="label text-ink/70">{BIND_LABEL[k]}</span>
            <span className="mono text-[12px]">
              {reb === k ? <span className="text-oxide">pressiona…</span> : (e.bindings[k] || "—").replace("Key", "").replace("Digit", "")}
            </span>
          </button>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Btn onClick={() => { e.state.buildMode = null; close(); setPanel(null); }}>Fechar tudo</Btn>
      </div>
    </Sheet>
  );
}

function bindingsDefault() {
  return {
    up: "KeyW", down: "KeyS", left: "KeyA", right: "KeyD", run: "ShiftLeft", interact: "KeyE",
    light: "KeyF", reload: "KeyR", prev: "KeyQ", inv: "Tab", map: "KeyM", group: "KeyC",
    build: "KeyB", journal: "KeyJ", radio: "KeyT", pause: "Escape", use: "KeyG", honk: "KeyH",
    slot1: "Digit1", slot2: "Digit2", slot3: "Digit3", slot4: "Digit4", slot5: "Digit5",
  };
}

/* -------------------------------------------------------------- DEATH */
function DeathPanel({ e, onQuit, onLoad }: { e: Engine; onQuit: () => void; onLoad: (s: string) => void }) {
  const st = e.state;
  return (
    <div className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center overflow-hidden px-4">
      <img src={hordeImg} alt="" className="absolute inset-0 h-full w-full object-cover opacity-60" />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(11,14,20,.72)_0%,rgba(11,14,20,.94)_75%)]" />
      <div className="hazard absolute inset-x-0 top-0 z-10 h-[8px]" />
      <div className="paper grain relative z-10 w-full max-w-[560px] border-2 border-ink p-6 shadow-[12px_12px_0_rgba(0,0,0,.55)]">
        <div className="mono text-[10px] tracking-[0.24em] text-oxide">RELATÓRIO DE ÓBITO · FORM 99-Z</div>
        <h2 className="stencil mt-1 text-[54px] leading-none">Morreste</h2>
        <p className="mt-2 border-l-4 border-oxide pl-3 text-[15px]">Causa: {st.causeOfDeath || "desconhecida"}</p>
        <div className="mt-4 grid grid-cols-2 gap-x-6">
          <Row k="Dias sobrevividos" v={st.day} />
          <Row k="Abates" v={st.stats.kills} />
          <Row k="Contentores vasculhados" v={st.stats.looted} />
          <Row k="Estruturas construídas" v={st.stats.built} />
          <Row k="Recrutados" v={st.stats.recruits} />
          <Row k="Distância (tiles)" v={Math.round(st.stats.distance)} />
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <Btn tone="amber" onClick={() => onLoad("auto")}>Carregar autoguardação</Btn>
          <Btn onClick={() => onLoad("1")}>Carregar espaço 1</Btn>
          <Btn tone="oxide" onClick={onQuit}>Menu principal</Btn>
        </div>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------- DISPATCH */
function DispatchCard({ e, close }: { e: Engine; close: () => void }) {
  const d = e.state.dispatch;
  if (!d) return null;
  const p = e.state.player;
  return (
    <div className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-night/70 px-4" onClick={close}>
      <div className="paper grain stamp-in relative w-full max-w-[620px] border-2 border-ink p-6 shadow-[10px_10px_0_rgba(0,0,0,.5)]"
        onClick={(ev) => ev.stopPropagation()} style={{ transform: "rotate(-1.2deg)" }}>
        <div className="hazard absolute inset-x-0 top-0 h-[6px]" />
        <div className="flex items-start justify-between">
          <div>
            <div className="mono text-[10px] tracking-[0.24em] text-oxide">TELEGRAMA URGENTE · {fmtTime(e.state.time)}</div>
            <h3 className="stencil mt-1 text-[30px] leading-none">{d.title}</h3>
          </div>
          <Stamp>{d.stamp}</Stamp>
        </div>
        <p className="mt-3 border-l-2 border-ink/40 pl-3 text-[15px] leading-snug">{d.body}</p>
        <div className="mt-4 space-y-2">
          {d.choices.map((c, i) => {
            let val = 0;
            if (c.req?.stat) val = p.stats[c.req.stat];
            else if (c.req?.skill) val = p.skills[c.req.skill] || 0;
            const pass = !c.req || val >= c.req.min || (c.req.trait && p.traits.includes(c.req.trait));
            return (
              <button key={i}
                onClick={() => { resolveDispatch(e, i); close(); }}
                className={`flex w-full items-center gap-3 border px-3 py-2.5 text-left transition ${pass ? "border-ink hover:bg-ink hover:text-paper" : "border-oxide/70 opacity-70"}`}>
                <span className="mono text-[11px] text-oxide">{String(i + 1).padStart(2, "0")}</span>
                <span className="flex-1 text-[15px]">{c.label}</span>
                {c.req && (
                  <span className="mono shrink-0 text-[11px]">
                    {c.req.trait ? `${TMAP[c.req.trait]?.name}` : `${c.req.stat ? STAT_LABEL[c.req.stat] : SKILL_LABEL[c.req.skill!]} ${val}/${c.req.min}`}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="mono mt-3 text-[10px] tracking-widest text-ink/50">SEM RESPOSTA · O TEMPO NÃO ESPERA</div>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- TALK */
function TalkCard({ e, id, close }: { e: Engine; id: string | null; close: () => void }) {
  const s = e.state.survivors.find((x) => x.id === id);
  if (!s) return null;
  const p = e.state.player;
  const chance = Math.min(0.95, 0.45 + p.stats.cha * 0.005 + p.stats.lead * 0.004 + s.affinity * 0.004);
  const lines = [
    `“${s.backstory}”`,
    s.affinity > 30 ? "“Estou a gostar de ti. Digamos que sim.”" : "“Ainda não te conheço de nada.”",
    s.mind.morale < 35 ? "“Estou cansado. Precisamos de comer.”" : "“Temo-me aguentar. Por agora.”",
  ];
  return (
    <div className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-night/70 px-4" onClick={close}>
      <div className="paper grain w-full max-w-[540px] border-2 border-ink p-5" onClick={(ev) => ev.stopPropagation()}>
        <div className="mono text-[10px] tracking-[0.24em] text-oxide">CONTATO · {fmtTime(e.state.time)}</div>
        <div className="flex items-center gap-3 border-b border-ink pb-2">
          <span className="h-10 w-10 border border-ink" style={{ background: s.color }} />
          <div>
            <div className="stencil text-[26px] leading-none">{s.name}</div>
            <div className="mono text-[11px] text-ink/60">afinidade {Math.round(s.affinity)} · moral {Math.round(s.mind.morale)} · {s.order}</div>
          </div>
        </div>
        <div className="mt-3 space-y-1.5">
          {lines.map((l, i) => <p key={i} className="text-[15px] leading-snug text-ink/85">{l}</p>)}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Btn tone="amber" disabled={s.order === "follow"} onClick={() => { e.recruit(s.id); rerender(e); }}>
            Convidar · {Math.round(chance * 100)}%
          </Btn>
          <Btn onClick={() => { const f = p.inventory.find((i) => ITEMS[i.id]?.cat === "food"); if (f) e.gift(s.id, f.uid); else e.toast("Sem comida para oferecer.", "bad"); rerender(e); }}>
            Dar comida
          </Btn>
          <Btn onClick={() => { e.setOrder(s.id, "guard"); rerender(e); }}>Pedir para vigiar</Btn>
          <Btn onClick={() => { e.setOrder(s.id, "scavenge"); rerender(e); }}>Pedir para saquear</Btn>
          <Btn tone="ghost" onClick={close}>Despedir-se</Btn>
        </div>
        <div className="mono mt-3 text-[10px] text-ink/50">Carisma e liderança aumentam a hipótese de aceitar.</div>
      </div>
    </div>
  );
}
