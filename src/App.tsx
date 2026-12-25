// Screen router: title → creation → live game. Owns the Engine instance,
// detects the device (touch ↔ keyboard+mouse) and translates engine UI actions
// into React panel state.
import { useEffect, useRef, useState } from "react";
import { Engine, DEFAULT_SETTINGS } from "./game/engine";
import { Creator, SubScreen, TitleScreen } from "./ui/Start";
import type { CharCfg, SaveMeta } from "./ui/Start";
import { Hud } from "./ui/Hud";
import { Panels } from "./ui/Panels";
import { FullscreenButton } from "./ui/FullscreenButton";
import { enterFs, useDetectedTouch, usePortrait } from "./ui/device";

type Screen = "title" | "sub" | "creator" | "game";
type Start = { mode: "new"; char: CharCfg } | { mode: "load"; slot: string };

export default function App() {
  const [screen, setScreen] = useState<Screen>("title");
  const [sub, setSub] = useState("settings");
  const [meta, setMeta] = useState<SaveMeta>({});
  const [difficulty, setDifficulty] = useState("normal");
  const [settings, setSettings] = useState<Record<string, unknown>>({ ...DEFAULT_SETTINGS });
  const [start, setStart] = useState<Start | null>(null);
  const [engine, setEngine] = useState<Engine | null>(null);
  const [panel, setPanel] = useState<string | null>(null);
  const [talkId, setTalkId] = useState<string | null>(null);
  const [, bump] = useState(0);

  const detected = useDetectedTouch();
  const portrait = usePortrait();
  const ctrl = String((engine ? engine.settings.controls : settings.controls) || "auto");
  const touchMode = ctrl === "touch" ? true : ctrl === "desktop" ? false : detected;
  if (engine) engine.isTouch = touchMode; // set before the HUD renders in this pass
  const showRotate = screen === "game" && touchMode && portrait;

  const refreshMeta = () => {
    try { setMeta(JSON.parse(localStorage.getItem("afterfall_meta") || "{}")); } catch { setMeta({}); }
  };
  useEffect(() => { refreshMeta(); }, []);

  // phones: jump into fullscreen on the very tap that starts the game
  const goFullscreenIfTouch = () => { if (touchMode) void enterFs(); };

  const loadSlot = (slot: string) => {
    goFullscreenIfTouch();
    setStart({ mode: "load", slot });
    setPanel(null);
    setScreen("game");
  };

  const newGame = (char: CharCfg) => {
    goFullscreenIfTouch();
    setDifficulty(char.difficulty);
    setStart({ mode: "new", char });
    setPanel(null);
    setScreen("game");
  };

  const quit = () => {
    setEngine(null);
    setStart(null);
    setPanel(null);
    refreshMeta();
    setScreen("title");
  };

  const handleAction = (a: string) => {
    if (a.startsWith("talk:")) { setTalkId(a.slice(5)); setPanel("talk"); return; }
    if (a === "pause") { setPanel((p) => (p ? null : "pause")); return; } // Esc closes any dossier first
    if (["inv", "map", "group", "build", "journal", "radio"].includes(a)) { setPanel((p) => (p === a ? null : a)); return; }
    if (a === "craft") setPanel("craft");
    if (a === "box") setPanel("box");
    if (a === "loot") setPanel("loot");
    if (a === "dispatch") setPanel("dispatch");
    if (a === "dead") setPanel("dead");
  };

  const activePanel = engine ? effectivePanel(engine, panel) : panel;

  // the simulation freezes while a dossier is open or the phone is held upright
  useEffect(() => {
    if (!engine) return;
    engine.paused = !!activePanel || showRotate;
    if (engine.paused) { engine.mouse.down = false; engine.touch.attack = false; engine.touch.aiming = false; engine.touch.mx = 0; engine.touch.my = 0; }
  }, [engine, activePanel, showRotate]);

  useEffect(() => {
    if (!engine) return;
    engine.touch.mx = 0; engine.touch.my = 0; engine.touch.attack = false; engine.touch.aiming = false; engine.mouse.down = false;
  }, [engine, touchMode]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-night">
      {screen === "title" && (
        <>
          <TitleScreen
            meta={meta}
            onNew={() => setScreen("creator")}
            onContinue={() => {
              const slots = Object.keys(meta).sort((a, b) => (meta[b]?.at || 0) - (meta[a]?.at || 0));
              loadSlot(slots[0] || "1");
            }}
            onLoad={loadSlot}
            onSub={(s) => { setSub(s); setScreen("sub"); }}
          />
          <div className="absolute right-3 top-3 z-50" style={{ marginTop: "env(safe-area-inset-top)", marginRight: "env(safe-area-inset-right)" }}>
            <FullscreenButton dark label />
          </div>
        </>
      )}

      {screen === "sub" && (
        <SubScreen kind={sub} meta={meta} settings={settings} setSettings={setSettings} onSettings onBack={() => setScreen("title")} />
      )}

      {screen === "creator" && (
        <Creator difficulty={difficulty} setDifficulty={setDifficulty} onBack={() => setScreen("title")} onStart={newGame} />
      )}

      {screen === "game" && start && (
        <GameView start={start} settings={settings} touch={touchMode} onEngine={setEngine} onAction={handleAction} bump={() => bump((n) => n + 1)} />
      )}

      {screen === "game" && engine && (
        <>
          <Panels
            e={engine}
            panel={activePanel}
            setPanel={setPanel}
            talkId={talkId}
            onQuit={quit}
            onLoad={(slot) => { if (engine.load(slot)) setPanel(null); }}
          />
          <Hud e={engine} panel={activePanel} onPanel={handleAction} />
        </>
      )}

      {showRotate && (
        <div className="absolute inset-0 z-[70] flex flex-col items-center justify-center gap-5 bg-night/96 px-8 text-center text-paper">
          <svg width="92" height="92" viewBox="0 0 64 64" className="rotate-hint" aria-hidden="true">
            <rect x="21" y="6" width="22" height="42" rx="3" fill="none" stroke="#E8A33D" strokeWidth="3" />
            <circle cx="32" cy="42" r="2" fill="#E8A33D" />
            <path d="M12 54c8 8 30 8 40 0" fill="none" stroke="#E7E0D1" strokeWidth="3" strokeLinecap="round" />
            <path d="M48 46l4 8-9 1" fill="none" stroke="#E7E0D1" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <h2 className="stencil text-[36px] leading-none">Roda o telemóvel</h2>
          <p className="max-w-[300px] text-[16px] leading-snug text-paper/75">O AFTERFALL joga-se em modo horizontal. O jogo está em pausa.</p>
          <FullscreenButton dark label />
        </div>
      )}
    </div>
  );
}

function effectivePanel(e: Engine, panel: string | null): string | null {
  if (panel) return panel;
  if (e.state?.ended) return "dead";
  if (e.state?.loot) return "loot";
  if (e.state?.dispatch) return "dispatch";
  return null;
}

/* ------------------------------------------------------------- GAME VIEW */
function GameView({
  start, settings, touch, onEngine, onAction, bump,
}: {
  start: Start;
  settings: Record<string, unknown>;
  touch: boolean;
  onEngine: (e: Engine | null) => void;
  onAction: (a: string) => void;
  bump: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current || !canvasRef.current) return;
    started.current = true;
    const e = new Engine(canvasRef.current);
    Object.assign(e.settings, settings);
    e.isTouch = touch;

    let ok = false;
    if (start.mode === "load") ok = e.load(start.slot);
    if (!ok) {
      const c = start.mode === "new" ? start.char : undefined;
      e.newGame({
        name: c?.name || "Sobrevivente",
        gender: c?.gender || "Neutro",
        skin: c?.skin || "#c89a72",
        hair: c?.hair || "#2c2620",
        cloth: c?.cloth || "#4a5b6b",
        traits: c?.traits || [],
        stats: c?.stats || ({ str: 30, con: 30, spd: 30, agi: 30, acc: 30, int: 30, med: 25, mech: 25, stealth: 25, cha: 25, lead: 25 } as never),
        difficulty: c?.difficulty || "normal",
        hairStyle: c?.hairStyle, beard: c?.beard, hat: c?.hat, glasses: c?.glasses,
      });
    }
    e.onUi = () => bump();
    e.onAction = (a) => onAction(a);
    (window as unknown as { __afterfall?: Engine }).__afterfall = e; // debug / automated tests
    onEngine(e);
    e.start();

    // safety net: if the browser drops a pointer (release outside the window,
    // tab switch, gesture cancel) the sticks must never stay pressed
    const release = (ev: PointerEvent) => {
      if (ev.pointerId === e.touch.aimId) { e.touch.aimId = null; e.touch.attack = false; e.touch.aiming = false; }
      if (ev.pointerId === e.touch.moveId) { e.touch.moveId = null; e.touch.mx = 0; e.touch.my = 0; e.touch.active = false; }
    };
    const blur = () => {
      e.keys.clear();
      e.mouse.down = false;
      e.touch.attack = false; e.touch.aiming = false;
      e.touch.mx = 0; e.touch.my = 0;
      e.touch.moveId = null; e.touch.aimId = null;
    };
    const vis = () => {
      if (document.hidden) {
        blur();
        try { if (e.settings.autosave) e.save("auto"); } catch { /* noop */ }
      }
    };
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    window.addEventListener("blur", blur);
    document.addEventListener("visibilitychange", vis);
    return () => {
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", vis);
      e.stop();
      onEngine(null);
      started.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="absolute inset-0">
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" style={{ touchAction: "none", cursor: "crosshair" }} />
    </div>
  );
}
