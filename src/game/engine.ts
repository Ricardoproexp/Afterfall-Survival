// Engine: authoritative simulation. Owns the world, the loop, the player,
// survival needs, interaction, vehicles, events and persistence. React only
// reads state and calls commands — it never mutates the simulation.

import {
  MW, MH, TILE, T, makeWorld, solidAt, blocked, los, findPath, buildingAt,
  bkey, tileAt, type World,
} from "./world";
import {
  ITEMS, ZMAP, TRAITS, TMAP, DIFFICULTIES, DISPATCHES, RADIO_LINES, RECIPES,
  BUILDABLES, LOOT, FIRST, LAST, BACKSTORIES,
} from "./data";
import type {
  Actor, Item, LogEntry, Order, Quest, RadioMsg, Stats, Vehicle, Zombie, Toast, Dispatch, SkillId,
} from "./types";
import { clamp, mulberry32, rint, dist, angDiff, pick } from "./rng";
import { updateZombies, updateSurvivors, spawnDirector } from "./ai";
import { emitNoise, damageZombie, fireGun, meleeSwing, hurtActor, ORDER_LABEL } from "./combat";
import { render } from "./render";
import { Sfx } from "./audio";
import { pickLook } from "./art/people";
import { prewarmArt } from "./art/prewarm";

export interface Settings {
  difficulty: string;
  timeSpeed: number;
  density: number;
  lootRate: number;
  uiScale: number;
  zoom: number;
  zoomMul: number;
  controls: string;
  touchOpacity: number;
  touchScale: number;
  touchSwap: boolean;
  touchAutoAim: boolean;
  aimAssist: boolean;
  grain: boolean;
  autosave: boolean;
  touch: boolean;
  vol: { music: number; sfx: number; amb: number };
}

export interface Bindings { [action: string]: string }

export const DEFAULT_BINDINGS: Bindings = {
  up: "KeyW", down: "KeyS", left: "KeyA", right: "KeyD", run: "ShiftLeft",
  interact: "KeyE", light: "KeyF", reload: "KeyR", prev: "KeyQ",
  inv: "Tab", map: "KeyM", group: "KeyC", build: "KeyB", journal: "KeyJ",
  radio: "KeyT", pause: "Escape", use: "KeyG", honk: "KeyH", slot1: "Digit1",
  slot2: "Digit2", slot3: "Digit3", slot4: "Digit4", slot5: "Digit5",
};

export const DEFAULT_SETTINGS: Settings = {
  difficulty: "normal", timeSpeed: 2, density: 1, lootRate: 1, uiScale: 1,
  zoom: 1.7, zoomMul: 1, controls: "auto", touchOpacity: 0.85, touchScale: 1, touchSwap: false, touchAutoAim: true, aimAssist: false, grain: true, autosave: true, touch: false,
  vol: { music: 0.5, sfx: 0.8, amb: 0.6 },
};

export interface BaseState {
  x: number; y: number; name: string; structures: number; power: number;
  water: number; food: number; security: number; morale: number; raids: number;
}

export interface GameState {
  seed: number;
  day: number;
  time: number; // minutes 0..1440
  weather: { type: string; t: number; intensity: number; temp: number };
  player: Actor;
  survivors: Actor[];
  zombies: Zombie[];
  vehicles: Vehicle[];
  ground: (Item & { x: number; y: number })[];
  containers: Record<string, Item[]>;
  looted: Record<string, boolean>;
  built: { id: string; x: number; y: number; kind: string; hp: number; data?: string }[];
  barriers: { k: number; open: boolean; hp: number }[];
  quests: Quest[];
  log: LogEntry[];
  radio: RadioMsg[];
  dispatch: Dispatch | null;
  loot: { fid: string; name: string; items: Item[] } | null;
  box: { id: string; name: string; items: Item[] } | null;
  craft: string;
  buildMode: string | null;
  sleepT: number;
  lootT: { fid: string; t: number; dur: number; name: string; kind: string } | null;
  discovered: Uint8Array;
  markers: { x: number; y: number; label: string }[];
  base: BaseState;
  rep: Record<string, number>;
  stats: { kills: number; shots: number; looted: number; crafted: number; built: number; distance: number; recruits: number; days: number };
  toasts: Toast[];
  noises: { x: number; y: number; r: number; s: number; t: number }[];
  noiseLevel: number;
  threat: number;
  driving: string | null;
  flash: number;
  hurtFlash: number;
  rebinding: string | null;
  uiTick: number;
  lastSave: number;
  autosaveT: number;
  eventT: number;
  radioT: number;
  spawnT: number;
  ended: boolean;
  causeOfDeath: string;
  tutorial: number;
  tutT: number;
  playerBuilding: number; // -1 = outside, >= 0 = index into world.buildings
}

const STAT_KEYS: (keyof Stats)[] = ["str", "con", "spd", "agi", "acc", "int", "med", "mech", "stealth", "cha", "lead"];

export class Engine {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  world: World;
  state!: GameState;
  settings: Settings = { ...DEFAULT_SETTINGS };
  bindings: Bindings = { ...DEFAULT_BINDINGS };
  running = false;
  paused = false;
  raf = 0;
  last = 0;
  acc = 0;
  keys = new Set<string>();
  mouse = { x: 0, y: 0, down: false, right: false, sx: 0, sy: 0 };
  touch = { mx: 0, my: 0, ax: 0, ay: 0, attack: false, aiming: false, run: false, active: false, tapT: 0, tapAng: NaN, moveId: null as number | null, aimId: null as number | null };
  isTouch = false;
  zoom = 2;
  decals: { x: number; y: number; v: number; a: number; s: number }[] = [];
  cam = { x: 0, y: 0 };
  onUi: () => void = () => {};
  onAction: (a: string) => void = () => {};
  uiT = 0;
  screenShake = 0;
  sfx = new Sfx();
  audioT = 0;
  hitstop = 0;
  hitMark = 0;
  killMark = 0;
  lastStep = -1;
  particles: { x: number; y: number; vx: number; vy: number; life: number; max: number; c: string; s: number }[] = [];
  floaters: { x: number; y: number; text: string; t: number; c: string }[] = [];
  corpses: { x: number; y: number; angle: number; kind: "zombie" | "human"; cloth: string; skin: string }[] = [];
  audio: AudioContext | null = null;
  private bindHandler: ((e: KeyboardEvent) => void) | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false })!;
    this.world = makeWorld((Math.random() * 1e9) | 0);
    this.bindInput();
  }

  /* ---------------------------------------------------------------- NEW GAME */
  newGame(opts: { seed?: number; name: string; gender: string; skin: string; hair: string; cloth: string; traits: string[]; stats: Stats; difficulty: string; hairStyle?: string; beard?: string; hat?: string; glasses?: boolean }) {
    const seed = opts.seed ?? ((Math.random() * 1e9) | 0);
    this.world = makeWorld(seed);
    this.settings.difficulty = opts.difficulty;
    const rng = mulberry32(seed ^ 0x9e3779b9);
    const player = makeActor(rng, opts.name, true);
    player.stats = { ...opts.stats };
    player.traits = [...opts.traits];
    player.skin = opts.skin;
    player.hair = opts.hair;
    player.color = opts.cloth;
    applyTraits(player);
    player.look = { style: opts.hairStyle || "Curto", beard: opts.beard || "Nenhuma", hat: opts.hat || "Nenhum", glasses: !!opts.glasses, female: opts.gender === "Feminino" };
    const sp = findSpawn(this.world);
    player.x = sp.x;
    player.y = sp.y;
    this.cam.x = sp.x; this.cam.y = sp.y;

    const st: GameState = {
      seed, day: 1, time: 8 * 60 + 20,
      weather: { type: "clear", t: 400, intensity: 0, temp: 18 },
      player, survivors: [], zombies: [], vehicles: this.world.vehicles.map((v) => ({ ...v, storage: [...v.storage] })),
      ground: [], containers: {}, looted: {}, built: [], barriers: [],
      quests: [], log: [], radio: [], dispatch: null, loot: null, box: null,
      craft: "none", buildMode: null, sleepT: 0, lootT: null,
      discovered: new Uint8Array(30 * 30), markers: [],
      base: { x: 0, y: 0, name: "", structures: 0, power: 0, water: 0, food: 0, security: 0, morale: 60, raids: 0 },
      rep: { vilarejo: 0, mercadores: 0, militares: 0, saqueadores: 0, ermitoes: 0 },
      stats: { kills: 0, shots: 0, looted: 0, crafted: 0, built: 0, distance: 0, recruits: 0, days: 1 },
      toasts: [], noises: [], noiseLevel: 0, threat: 0, driving: null,
      flash: 0, hurtFlash: 0, rebinding: null, uiTick: 0, lastSave: 0, autosaveT: 45,
      eventT: 140, radioT: 60, spawnT: 4, ended: false, causeOfDeath: "", tutorial: 0, tutT: 4, playerBuilding: -1,
    };
    this.state = st;

    // starting kit
    pushItem(player, "knife", 1);
    pushItem(player, "backpack", 1);
    pushItem(player, "water", 2);
    pushItem(player, "beans", 2);
    pushItem(player, "bandage", 2);
    pushItem(player, "lanterna", 1);
    pushItem(player, "cloth", 3);
    if (hasTrait(player, "veterano")) {
      pushItem(player, "pistol", 1); pushItem(player, "ammo9", 30);
      pushItem(player, "medkit", 1); pushItem(player, "vest", 1); pushItem(player, "machete", 1);
    } else if (rng() < 0.4) {
      pushItem(player, "bat", 1);
    } else {
      pushItem(player, "pipe", 1);
    }
    equipHotbarDefaults(player);

    // world life
    spawnZombies(this, rng);
    spawnSurvivors(this, rng);
    seedQuests(this, rng);
    pushLog(st, "Apanhaste o primeiro dia. A cidade está quieta demais.", "info");
    pushRadio(this, 0);
    this.reveal(true);
    prewarmArt();
    st.base.x = player.x; st.base.y = player.y; st.base.name = "Sem abrigo";
    return st;
  }

  /* ---------------------------------------------------------------- INPUT */
  private bindInput() {
    const kd = (e: KeyboardEvent) => {
      const st = this.state;
      if (st?.rebinding) {
        const act = st.rebinding;
        st.rebinding = null;
        this.setBinding(act, e.code);
        this.onUi();
        e.preventDefault();
        return;
      }
      if (e.code === "Tab") e.preventDefault();
      if (this.keys.has(e.code)) return;
      this.keys.add(e.code);
      const act = Object.keys(this.bindings).find((k) => this.bindings[k] === e.code);
      if (act) this.handleAction(act);
    };
    const ku = (e: KeyboardEvent) => this.keys.delete(e.code);
    this.bindHandler = kd;
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    this._ku = ku;
    const mm = (e: MouseEvent) => {
      const r = this.canvas.getBoundingClientRect();
      this.mouse.sx = e.clientX - r.left;
      this.mouse.sy = e.clientY - r.top;
    };
    const md = (e: MouseEvent) => {
      if (this.isTouch) return;
      if (e.button === 0) {
        if (this.state?.buildMode && !this.paused) { this.mouse.sx = e.clientX - this.canvas.getBoundingClientRect().left; this.mouse.sy = e.clientY - this.canvas.getBoundingClientRect().top; this.placeAtScreen(); return; }
        this.mouse.down = true;
      }
      if (e.button === 2) this.mouse.right = true;
      this.canvas.focus();
    };
    const mu = (e: MouseEvent) => {
      if (e.button === 0) this.mouse.down = false;
      if (e.button === 2) this.mouse.right = false;
    };
    const wh = (e: WheelEvent) => this.cycleWeapon(e.deltaY > 0 ? 1 : -1);
    const ctx = (e: Event) => e.preventDefault();
    this.canvas.addEventListener("mousemove", mm);
    this.canvas.addEventListener("mousedown", md);
    window.addEventListener("mouseup", mu);
    this.canvas.addEventListener("wheel", wh, { passive: true });
    this.canvas.addEventListener("contextmenu", ctx);
    this._clean = () => {
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      window.removeEventListener("mouseup", mu);
      this.canvas.removeEventListener("mousemove", mm);
      this.canvas.removeEventListener("mousedown", md);
      this.canvas.removeEventListener("wheel", wh);
      this.canvas.removeEventListener("contextmenu", ctx);
    };
  }
  private _ku: ((e: KeyboardEvent) => void) | null = null;
  private _clean: (() => void) | null = null;

  rebind(action: string) {
    if (this.state) this.state.rebinding = action;
    this.onUi();
  }
  setBinding(action: string, code: string) {
    for (const k of Object.keys(this.bindings)) if (this.bindings[k] === code) this.bindings[k] = "";
    this.bindings[action] = code;
  }

  handleAction(a: string) {
    const st = this.state;
    if (!st || st.ended) return;
    const p = st.player;
    switch (a) {
      case "interact": this.interact(); break;
      case "reload": this.reload(); break;
      case "light": p.gear; this.toggleLight(); break;
      case "prev": this.cycleWeapon(-1); break;
      case "use": this.useQuick(); break;
      case "honk": this.honk(); break;
      case "pause":
        if (st.buildMode) { st.buildMode = null; this.toast("Modo construção cancelado.", "info"); this.onUi(); break; }
        this.onAction(a); break;
      case "inv": case "map": case "group": case "build": case "journal": case "radio":
        this.sfx.play("ui", 0.55);
        this.onAction(a); break;
      case "slot1": case "slot2": case "slot3": case "slot4": case "slot5":
        this.equipSlot(+a.slice(4) - 1); break;
      default: break;
    }
  }

  /* ------------------------------------------------------------ GAME LOOP */
  start() {
    if (this.running) return;
    this.running = true;
    this.sfx.start();
    this.last = performance.now();
    const loop = (ts: number) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (ts - this.last) / 1000);
      this.last = ts;
      const sdt = this.hitstop > 0 ? 0 : dt; // hit-stop: freeze the sim for a beat on impacts
      this.hitstop = Math.max(0, this.hitstop - dt);
      try {
        if (!this.paused) this.update(sdt);
        render(this);
      } catch (err) {
        console.error(err);
      }
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }
  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this._clean?.();
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
  }

  update(dt: number) {
    const st = this.state;
    if (!st) return;
    if (this.canvas.width === 0) this.resize();
    this.zoom = this.fitZoom();
    if (this.touch.tapT > 0) {
      this.touch.tapT -= dt;
      if (Number.isNaN(this.touch.tapAng)) this.touch.tapAng = this.autoAimAngle(300);
    }

    // ---- clock
    const sp = this.settings.timeSpeed;
    const before = st.time;
    st.time += dt * 0.6 * sp;
    if (st.time >= 1440) {
      st.time -= 1440;
      st.day++;
      st.stats.days = st.day;
      pushLog(st, `Dia ${st.day}. Acordaste com um dia a menos de vida.`, "info");
      dailyTick(this);
    }
    const hour = st.time / 60;
    this.isNight = hour < 6.2 || hour >= 19.4;
    void before;

    // ---- weather
    st.weather.t -= dt * sp;
    if (st.weather.t <= 0) rollWeather(this);

    // ---- player
    if (!st.ended) this.updatePlayer(dt);

    // ---- ai
    updateZombies(this, dt);
    updateSurvivors(this, dt);
    spawnDirector(this, dt);

    // ---- vehicles
    this.updateVehicles(dt);

    // ---- needs & conditions
    this.updateNeeds(dt);

    // ---- timers
    st.eventT -= dt * sp;
    st.radioT -= dt * sp;
    st.autosaveT -= dt;
    st.noiseLevel = Math.max(0, st.noiseLevel - dt * 26);
    st.flash = Math.max(0, st.flash - dt * 6);
    this.hitMark = Math.max(0, this.hitMark - dt * 5);
    this.killMark = Math.max(0, this.killMark - dt * 2.4);
    st.hurtFlash = Math.max(0, st.hurtFlash - dt * 2.4);
    this.screenShake = Math.max(0, this.screenShake - dt * 14);
    for (const n of st.noises) n.t += dt;
    st.noises = st.noises.filter((n) => n.t < 6);
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.93;
      pt.vy *= 0.93;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    if (this.particles.length > 600) this.particles.splice(0, this.particles.length - 600);
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.t += dt;
      f.y -= 20 * dt;
      if (f.t > 1.15) this.floaters.splice(i, 1);
    }

    // first-time guidance: one hint at a time, only when it is relevant
    st.tutT -= dt;
    if (st.tutT <= 0) { st.tutT = 11; this.checkTutorial(); }

    if (st.eventT <= 0) { st.eventT = 150 + Math.random() * 220; maybeDispatch(this); }
    if (st.radioT <= 0) { st.radioT = 120 + Math.random() * 260; pushRadio(this, 1); }

    // ---- sleep / loot progress
    if (st.sleepT > 0) this.tickSleep(dt);
    if (st.lootT) {
      st.lootT.t += dt;
      if (st.lootT.t >= st.lootT.dur) this.finishLoot();
    }

    // ---- camera
    const tx = st.driving ? (this.vehicle()?.x ?? st.player.x) : st.player.x;
    const ty = st.driving ? (this.vehicle()?.y ?? st.player.y) : st.player.y;
    this.cam.x += (tx - this.cam.x) * Math.min(1, dt * 8);
    this.cam.y += (ty - this.cam.y) * Math.min(1, dt * 8);

    // ---- which building is the player inside?
    const pbi = this.world.bAt[Math.floor(st.player.y / TILE) * MW + Math.floor(st.player.x / TILE)];
    st.playerBuilding = pbi >= 0 && this.world.tiles[Math.floor(st.player.y / TILE) * MW + Math.floor(st.player.x / TILE)] !== T.WALL ? pbi : -1;

    // ---- discovery
    this.reveal(false);

    // ---- autosave
    if (this.settings.autosave && st.autosaveT <= 0) { st.autosaveT = 60; this.save("auto"); }

    // ---- audio bed (ambience, drone, distant threats)
    this.audioT -= dt;
    if (this.audioT <= 0) {
      this.audioT = 1.4;
      this.sfx.volumes = this.settings.vol;
      this.sfx.applyVolumes();
      this.sfx.setAmbient(st.weather.type as never, this.isNight ? 1 : 0);
      if (st.threat < 32 && Math.random() < 0.3) this.sfx.play(Math.random() < 0.75 ? "growl" : "groan", 0.32);
    }

    // ---- ui tick
    this.uiT += dt;
    if (this.uiT > 0.1) { this.uiT = 0; st.uiTick++; this.onUi(); }
  }

  isNight = false;

  /* -------------------------------------------------------------- PLAYER */
  private updatePlayer(dt: number) {
    const st = this.state, p = st.player;
    const B = this.bindings;
    const k = (a: string) => this.keys.has(B[a]);

    if (st.driving) return; // handled in updateVehicles

    let mx = (k("right") ? 1 : 0) - (k("left") ? 1 : 0);
    let my = (k("down") ? 1 : 0) - (k("up") ? 1 : 0);
    if (this.isTouch) { mx = this.touch.mx; my = this.touch.my; }
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }

    const running = (k("run") || this.touch.run) && p.stamina > 4 && len > 0.1;
    const heavy = this.weight() > this.capacity();
    let spd = 96 * (1 + p.stats.spd * 0.011);
    if (running) { spd *= 1.55; p.stamina -= (heavy ? 22 : 13) * dt; }
    else p.stamina += 7 * dt;
    p.stamina = clamp(p.stamina, 0, 100);

    // condition modifiers
    const c = conditionMult(p);
    spd *= c;
    // acceleration/deceleration: the character eases into and out of motion
    const wantX = mx * spd, wantY = my * spd;
    const ease = Math.min(1, dt * (len > 0.05 ? 13 : 19));
    p.vx += (wantX - p.vx) * ease;
    p.vy += (wantY - p.vy) * ease;
    if (len <= 0.05 && Math.abs(p.vx) < 1 && Math.abs(p.vy) < 1) { p.vx = 0; p.vy = 0; }
    p.inv = Math.max(0, (p.inv || 0) - dt);

    if (Math.abs(p.vx) + Math.abs(p.vy) > 3) {
      const moved = this.moveActor(p, p.vx * dt, p.vy * dt, 11);
      st.stats.distance += moved / TILE;
      p.walk += moved * 0.05;
      p.angle = Math.atan2(p.vy, p.vx);
      const step = Math.floor(p.walk / 7);
      if (moved > 0.15 && step !== this.lastStep) {
        this.lastStep = step;
        const foot = running ? 16 : 7;
        emitNoise(this, p.x, p.y, running ? 150 : 78, foot, false, null);
        this.sfx.play("step", running ? 0.5 : 0.32);
        st.noiseLevel = Math.max(st.noiseLevel, running ? 34 : 14);
        // kicked-up dust / scuff on each stride
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 9, y: p.y + 7,
          vx: (Math.random() - 0.5) * 16, vy: -3 - Math.random() * 7,
          life: 0.34, max: 0.34, c: running ? "rgba(176,170,152,.75)" : "rgba(150,146,132,.55)", s: 2 + Math.random() * 2,
        });
      }
    }

    // aim
    if (this.isTouch) {
      const t = this.touch;
      if (t.aiming) {
        let a = Math.atan2(t.ay, t.ax);
        if (this.settings.touchAutoAim) a = this.snapAim(a, 0.42, 480);
        p.aim = a;
      } else if (t.tapT > 0 && !Number.isNaN(t.tapAng)) p.aim = t.tapAng;
      else if (len > 0.1) p.aim = p.angle;
    } else {
      const w2 = this.screenToWorld(this.mouse.sx, this.mouse.sy);
      if (this.settings.aimAssist && this.mouse.down) {
        const t = nearestZombie(this, p.x, p.y, 520);
        p.aim = t ? Math.atan2(t.y - p.y, t.x - p.x) : Math.atan2(w2.y - p.y, w2.x - p.x);
      } else p.aim = Math.atan2(w2.y - p.y, w2.x - p.x);
    }

    // attack
    p.attackCd -= dt;
    p.swing = Math.max(0, p.swing - dt);
    if (p.reloadT > 0) {
      p.reloadT -= dt;
      if (p.reloadT <= 0) this.finishReload();
    }
    const wantAttack = this.mouse.down || (this.isTouch && (this.touch.attack || this.touch.tapT > 0));
    if (wantAttack && p.attackCd <= 0 && p.reloadT <= 0 && !st.loot && !st.sleepT) {
      this.attack();
      if (this.touch.tapT > 0 && !this.touch.attack) this.touch.tapT = 0; // a buffered tap is spent by one attack
    }

    // ground pickup
    for (let i = st.ground.length - 1; i >= 0; i--) {
      const g = st.ground[i];
      if (dist(g.x, g.y, p.x, p.y) < 22) {
        if (this.canCarry(g.id, g.qty)) { this.addItem(g.id, g.qty); st.ground.splice(i, 1); }
      }
    }

    // light battery flavour
    if (p.gear.includes("light_on")) { /* handled by flashlight flag */ }
  }

  fitZoom(): number {
    const W = this.canvas.clientWidth || window.innerWidth;
    const H = this.canvas.clientHeight || window.innerHeight;
    const tilesV = this.isTouch ? 7.4 : 11, tilesH = this.isTouch ? 12.5 : 19;
    let z = Math.min(H / (tilesV * 32), W / (tilesH * 32)) * (this.settings.zoomMul || 1);
    z = clamp(z, 1.0, 3.0);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const texel = (z * dpr) / 2;
    const rnd = Math.round(texel);
    if (rnd >= 1 && Math.abs(texel - rnd) < 0.14) z = (rnd * 2) / dpr;
    return z;
  }

  screenToWorld(sx: number, sy: number) {
    const W = this.canvas.clientWidth || window.innerWidth, H = this.canvas.clientHeight || window.innerHeight;
    return { x: this.cam.x + (sx - W / 2) / this.zoom, y: this.cam.y + (sy - H / 2) / this.zoom };
  }

  placeAtScreen(sx = this.mouse.sx, sy = this.mouse.sy) {
    const w = this.screenToWorld(sx, sy);
    this.placeBuild(Math.floor(w.x / TILE), Math.floor(w.y / TILE));
  }

  /** Soft aim assist for touch: bends the aim toward a zombie inside a cone. */
  snapAim(a: number, cone: number, range: number): number {
    const p = this.state.player;
    let best = a, bd = cone;
    for (const z of this.state.zombies) {
      if (z.dead) continue;
      const d = dist(z.x, z.y, p.x, p.y);
      if (d > range) continue;
      const za = Math.atan2(z.y - p.y, z.x - p.x);
      const df = Math.abs(angDiff(a, za));
      if (df < bd) { bd = df; best = za; }
    }
    return best;
  }

  autoAimAngle(range: number): number {
    const p = this.state.player;
    const z = nearestZombie(this, p.x, p.y, range);
    return z ? Math.atan2(z.y - p.y, z.x - p.x) : p.angle;
  }

  moveActor(a: { x: number; y: number }, dx: number, dy: number, r: number): number {
    const w = this.world;
    let moved = 0;
    const tryX = a.x + dx;
    if (!this.circleSolid(tryX, a.y, r)) { a.x = tryX; moved += Math.abs(dx); }
    const tryY = a.y + dy;
    if (!this.circleSolid(a.x, tryY, r)) { a.y = tryY; moved += Math.abs(dy); }
    void w;
    return moved;
  }

  circleSolid(x: number, y: number, r: number): boolean {
    const w = this.world;
    const x0 = Math.floor((x - r) / TILE), x1 = Math.floor((x + r) / TILE);
    const y0 = Math.floor((y - r) / TILE), y1 = Math.floor((y + r) / TILE);
    for (let ty = y0; ty <= y1; ty++)
      for (let tx = x0; tx <= x1; tx++) if (solidAt(w, tx, ty)) return true;
    for (const v of this.state.vehicles) {
      if (v.driver) continue;
      const dx = x - v.x, dy = y - v.y;
      if (dx * dx + dy * dy > 6400) continue;
      const c = Math.cos(-v.angle), s = Math.sin(-v.angle);
      const lx = dx * c - dy * s, ly = dx * s + dy * c;
      if (Math.abs(lx) < vehHalfLen(v.kind) + r && Math.abs(ly) < (v.kind === "moto" ? 6 : 13) + r) return true;
    }
    return false;
  }

  vehicleHit(v: Vehicle, nx: number, ny: number): boolean {
    const hl = Math.max(8, vehHalfLen(v.kind) - 10);
    for (const o of [-hl, 0, hl])
      if (this.circleSolid(nx + Math.cos(v.angle) * o, ny + Math.sin(v.angle) * o, 12)) return true;
    return false;
  }

  /* ------------------------------------------------------------ COMBAT */
  attack() {
    const st = this.state, p = st.player;
    const w = equippedWeapon(p);
    const spec = w ? ITEMS[w.id].weapon! : ITEMS.fist.weapon!;
    if (spec.kind === "gun") { fireGun(this, p, w); return; }
    meleeSwing(this, p, spec, w);
  }

  reload() {
    const st = this.state, p = st.player;
    const w = equippedWeapon(p);
    if (!w) return;
    const spec = ITEMS[w.id].weapon!;
    if (spec.kind !== "gun" || !spec.ammo) return;
    const need = (spec.mag || 0) - (w.mag || 0);
    if (need <= 0) return;
    const have = countItem(p, spec.ammo);
    if (have <= 0) { this.toast("Sem munição para esta arma.", "bad"); return; }
    const take = Math.min(need, have);
    removeItem(p, spec.ammo, take);
    w.mag = (w.mag || 0) + take;
    p.reloadT = spec.reload * (1 - p.stats.mech * 0.004);
    emitNoise(this, p.x, p.y, 90, 8, false);
  }

  finishReload() {
    this.sfx.play("reload", 0.75);
    const p = this.state.player;
    const w = equippedWeapon(p);
    if (w) w.mag = w.mag ?? 0;
    p.reloadT = 0;
  }

  equipSlot(i: number) {
    const p = this.state.player;
    const guns = p.inventory.filter((it) => ITEMS[it.id]?.weapon);
    const hot = hotbar(p);
    const id = hot[i];
    if (!id) return;
    const it = p.inventory.find((x) => x.id === id && ITEMS[x.id]?.weapon);
    if (!it) return;
    p.gear = p.gear.filter((g) => !g.startsWith("eq:"));
    p.gear.push("eq:" + it.id);
    void guns;
    this.onUi();
  }

  cycleWeapon(dir: number) {
    const p = this.state.player;
    const guns = p.inventory.filter((it) => ITEMS[it.id]?.weapon).map((it) => it.id);
    if (guns.length < 2) return;
    const cur = equippedWeapon(p);
    let i = cur ? guns.indexOf(cur.id) : -1;
    i = (i + dir + guns.length) % guns.length;
    p.gear = p.gear.filter((g) => !g.startsWith("eq:"));
    p.gear.push("eq:" + guns[i]);
    this.toast(`Equipado: ${ITEMS[guns[i]].name}`, "info");
  }

  toggleLight() {
    const p = this.state.player;
    const i = p.gear.indexOf("light_on");
    if (i >= 0) { p.gear.splice(i, 1); this.toast("Lanterna desligada.", "info"); }
    else {
      if (countItem(p, "lanterna") <= 0 && countItem(p, "flashlight") <= 0) { this.toast("Não tens lanterna.", "bad"); return; }
      p.gear.push("light_on");
      emitNoise(this, p.x, p.y, 60, 4, false);
      this.toast("Lanterna ligada.", "info");
    }
    this.onUi();
  }

  honk() {
    const v = this.vehicle();
    if (!v) return;
    v.honk = 0.6;
    emitNoise(this, v.x, v.y, 700, 92, true);
    this.toast("Buzina! A cidade toda ouviu.", "bad");
  }

  useQuick() {
    const st = this.state;
    const p = st.player;
    // standing next to a vehicle → open its trunk instead of eating
    if (!st.driving) {
      const near = st.vehicles.find((v) => dist(v.x, v.y, p.x, p.y) < 74);
      if (near) { this.openTrunk(near); return; }
    }
    const food = p.inventory.find((it) => ITEMS[it.id].use?.water && ITEMS[it.id].cat === "drink")
      || p.inventory.find((it) => ITEMS[it.id].use?.food);
    if (food) this.useItem(food.uid);
    else this.toast("Não há nada para consumir.", "bad");
  }

  /* --------------------------------------------------------- INTERACTION */
  interact() {
    const st = this.state, p = st.player;
    if (st.sleepT > 0) { st.sleepT = 0; this.toast("Acordaste.", "info"); return; }
    if (st.driving) { this.exitVehicle(); return; }
    if (st.loot) { st.loot = null; return; }
    if (st.box) { st.box = null; return; }

    const aheadX = p.x + Math.cos(p.aim) * 26;
    const aheadY = p.y + Math.sin(p.aim) * 26;

    // vehicles
    let best: { d: number; fn: () => void } | null = null;
    const consider = (d: number, fn: () => void) => { if (d < 62 && (!best || d < best.d)) best = { d, fn }; };

    for (const v of st.vehicles) {
      const d = dist(v.x, v.y, p.x, p.y);
      consider(d, () => this.enterVehicle(v));
    }
    for (const s of st.survivors) {
      if (s.dead) continue;
      const d = dist(s.x, s.y, p.x, p.y);
      consider(d, () => this.onAction("talk:" + s.id));
    }

    // barriers (doors / windows / barricades)
    for (let a = 0; a < 8; a++) {
      const ang = p.aim + (a % 2 === 0 ? 0 : a < 4 ? 0.5 : -0.5);
      const tx = Math.floor((p.x + Math.cos(ang) * 40) / TILE);
      const ty = Math.floor((p.y + Math.sin(ang) * 40) / TILE);
      const b = this.world.barriers.get(bkey(tx, ty));
      if (b) {
        const d = dist(tx * TILE + 16, ty * TILE + 16, p.x, p.y);
        if (b.kind === "door") consider(d, () => this.toggleDoor(tx, ty));
        else if (b.kind === "window") consider(d, () => this.breakWindow(tx, ty));
        else consider(d, () => this.toast("Barricada. Precisa de madeira para reparar.", "info"));
        break;
      }
    }

    // furniture
    const bi = this.world.bAt[Math.floor(p.y / TILE) * MW + Math.floor(p.x / TILE)];
    if (bi >= 0) {
      const b = this.world.buildings[bi];
      for (const f of b.furniture) {
        const cx = (f.x + f.w / 2) * TILE, cy = (f.y + f.h / 2) * TILE;
        const d = dist(cx, cy, p.x, p.y);
        const near = dist(cx, cy, aheadX, aheadY) < 46 || d < 44;
        if (!near) continue;
        if (f.container) consider(d, () => this.startLoot(f.id, f.label, f.container!));
        else if (["workbench", "medstation", "gunbench", "mechanic", "stove"].includes(f.kind))
          consider(d, () => this.openCraft(f.kind));
        else if (f.kind === "bed") consider(d, () => this.startSleep());
        else if (f.kind === "crate" || f.kind === "pallet") consider(d, () => this.startLoot(f.id, f.label, "crate"));
      }
    }

    // player-built structures
    for (const bt of st.built) {
      const d = dist(bt.x * TILE + 16, bt.y * TILE + 16, p.x, p.y);
      if (bt.kind === "box") consider(d, () => {
        const key = `BOX${bt.x},${bt.y}`;
        if (!st.containers[key]) st.containers[key] = [];
        st.box = { id: key, name: "Caixa de armazenamento", items: st.containers[key] };
        this.onAction("box");
      });
      else if (bt.kind === "campfire") consider(d, () => this.cookAt());
      else if (bt.kind === "bed") consider(d, () => this.startSleep());
    }

    // ground item
    for (const g of st.ground) {
      const d = dist(g.x, g.y, p.x, p.y);
      consider(d, () => { if (this.canCarry(g.id, g.qty)) { this.addItem(g.id, g.qty); st.ground = st.ground.filter((x) => x !== g); } });
    }

    // radio device in inventory
    if (countItem(p, "radio") > 0) consider(0, () => this.onAction("radio"));

    if (best) { (best as { fn: () => void }).fn(); this.onUi(); }
    else this.toast("Nada para interagir.", "info");
  }

  cookAt() {
    const st = this.state, p = st.player;
    const n = countItem(p, "meat_raw");
    p.needs.temp = clamp(p.needs.temp + 3, 0, 30);
    p.mind.morale = clamp(p.mind.morale + 2, 0, 100);
    if (n <= 0) { this.toast("A fogueira aquece-te. Sem carne crua para cozinhar.", "info"); return; }
    removeById(p, "meat_raw", n);
    pushItem(p, "meat_cooked", n);
    grantSkill(p, "cook", 3);
    emitNoise(this, p.x, p.y, 90, 10, false);
    this.toast(`Cozinhaste ${n} peça(s) de carne.`, "good");
    this.onUi();
  }

  toggleDoor(tx: number, ty: number) {
    const b = this.world.barriers.get(bkey(tx, ty));
    if (!b) return;
    b.open = !b.open;
    emitNoise(this, tx * TILE + 16, ty * TILE + 16, b.open ? 120 : 140, 14, false);
    this.syncBarriers();
    this.onUi();
  }

  breakWindow(tx: number, ty: number) {
    const b = this.world.barriers.get(bkey(tx, ty));
    if (!b) return;
    b.hp -= 20;
    emitNoise(this, tx * TILE + 16, ty * TILE + 16, 340, 48, true);
    this.screenShake = 4;
    if (b.hp <= 0) {
      this.world.tiles[ty * MW + tx] = T.FLOOR;
      this.world.barriers.delete(bkey(tx, ty));
      addItemGround(this, "glass", 1, tx * TILE + 16, ty * TILE + 16);
      this.sfx.play("window", 0.9);
      this.toast("Janela partida.", "info");
    }
    this.syncBarriers();
  }

  startLoot(fid: string, label: string, kind: string) {
    const st = this.state, p = st.player;
    if (st.lootT) return;
    const stealth = 1 - p.stats.stealth * 0.006 - (hasTrait(p, "ladrao") ? 0.35 : 0);
    st.lootT = { fid, t: 0, dur: Math.max(0.35, 1.15 * stealth), name: label, kind };
    emitNoise(this, p.x, p.y, 90, 9, false);
  }

  finishLoot() {
    const st = this.state;
    const { fid, name, kind } = st.lootT!;
    st.lootT = null;
    if (!st.containers[fid]) {
      const rng = mulberry32(hashStr(fid) ^ st.seed);
      const luck = this.settings.lootRate;
      const rolls = rollLootKind(kind, rng, luck);
      st.containers[fid] = rolls.map((r, i) => ({ uid: fid + i, id: r.id, qty: r.qty, spoil: ITEMS[r.id]?.perish ? st.day * 1440 + st.time + (ITEMS[r.id]?.perish || 0) : undefined }));
    }
    st.looted[fid] = true;
    st.stats.looted++;
    this.sfx.play("pickup", 0.7);
    st.loot = { fid, name, items: st.containers[fid] };
    this.onUi();
  }

  openCraft(kind: string) {
    this.state.craft = kind;
    this.onAction("craft");
  }

  startSleep() {
    const st = this.state;
    const near = nearestZombie(this, st.player.x, st.player.y, 320);
    if (near) { this.toast("Não podes dormir com mortos por perto.", "bad"); return; }
    st.sleepT = 1;
    this.toast("A dormir…", "info");
  }

  tickSleep(dt: number) {
    const st = this.state, p = st.player;
    st.sleepT += dt * 45 * this.settings.timeSpeed;
    p.needs.sleep = clamp(p.needs.sleep + dt * 9, 0, 100);
    p.needs.energy = clamp(p.needs.energy + dt * 5, 0, 100);
    p.needs.food = clamp(p.needs.food - dt * 0.5, 0, 100);
    p.needs.water = clamp(p.needs.water - dt * 0.7, 0, 100);
    p.hp = clamp(p.hp + dt * 1.4, 0, p.maxHp);
    if (st.time + dt * 45 * this.settings.timeSpeed >= 1440) { st.sleepT = 0; }
    if (st.sleepT > 480 || p.needs.sleep > 98) {
      st.sleepT = 0;
      p.mind.stress = clamp(p.mind.stress - 18, 0, 100);
      this.toast("Acordaste descansado.", "good");
      if (nearestZombie(this, p.x, p.y, 200)) { p.mind.fear = clamp(p.mind.fear + 25, 0, 100); this.toast("Havia algo lá fora.", "bad"); }
    }
    if (nearestZombie(this, p.x, p.y, 140)) { st.sleepT = 0; this.toast("Acordaste com um grito.", "bad"); }
  }

  /* -------------------------------------------------------------- VEHICLES */
  vehicle(): Vehicle | null {
    return this.state.vehicles.find((v) => v.id === this.state.driving) || null;
  }
  enterVehicle(v: Vehicle) {
    const st = this.state;
    if (v.hp <= 0) { this.toast("Viatura destruída.", "bad"); return; }
    if (v.fuel <= 0 && Math.abs(v.speed) < 4) this.toast("Sem combustível — podes empurrar.", "info");
    st.driving = v.id;
    v.driver = st.player.id;
    st.player.x = v.x; st.player.y = v.y;
    emitNoise(this, v.x, v.y, 260, 30, false);
    this.toast(`Entraste em ${v.name}.`, "info");
    this.onUi();
  }
  exitVehicle() {
    const v = this.vehicle();
    const st = this.state;
    if (!v) return;
    const a = v.angle + Math.PI / 2;
    const nx = v.x + Math.cos(a) * 30, ny = v.y + Math.sin(a) * 30;
    if (!this.circleSolid(nx, ny, 11)) { st.player.x = nx; st.player.y = ny; }
    v.driver = null; v.speed = 0; st.driving = null;
    this.onUi();
  }
  openTrunk(v: Vehicle) {
    this.state.box = { id: v.id, name: "Porta-malas · " + v.name, items: v.storage };
    this.onAction("box");
  }

  private updateVehicles(dt: number) {
    const st = this.state;
    for (const v of st.vehicles) {
      v.honk = Math.max(0, v.honk - dt);
      if (v.driver === st.player.id && st.driving === v.id) {
        const B = this.bindings;
        const up = this.keys.has(B.up) || this.touch.my < -0.3;
        const down = this.keys.has(B.down) || this.touch.my > 0.3;
        const left = this.keys.has(B.left) || this.touch.mx < -0.3;
        const right = this.keys.has(B.right) || this.touch.mx > 0.3;
        const maxSpeed = v.kind === "moto" ? 320 : 260;
        if (up) v.speed += 240 * dt;
        else if (down) v.speed -= 260 * dt;
        else v.speed *= 1 - 1.1 * dt;
        v.speed = clamp(v.speed, -120, maxSpeed);
        const turn = (left ? -1 : 0) + (right ? 1 : 0);
        v.angle += turn * dt * 2.3 * clamp(Math.abs(v.speed) / 90, 0, 1) * Math.sign(v.speed || 1);
        if (v.fuel > 0) v.fuel = clamp(v.fuel - Math.abs(v.speed) * dt * 0.0035, 0, 100);
        else v.speed *= 1 - 3 * dt;
        const nx = v.x + Math.cos(v.angle) * v.speed * dt;
        const ny = v.y + Math.sin(v.angle) * v.speed * dt;
        const hit = this.vehicleHit(v, nx, ny);
        if (v.hp < v.maxHp * 0.4 && Math.random() < dt * 9) this.particles.push({ x: v.x + Math.cos(v.angle) * 24, y: v.y + Math.sin(v.angle) * 24, vx: (Math.random() - 0.5) * 20, vy: -25 - Math.random() * 20, life: 0.9, max: 0.9, c: v.hp < v.maxHp * 0.2 ? "#2a2a2a" : "#6a6a66", s: 5 });
        if (hit) {
          if (Math.abs(v.speed) > 90) {
            v.hp -= Math.abs(v.speed) * 0.25;
            this.screenShake = 8;
            emitNoise(this, v.x, v.y, 420, 70, true);
            for (const z of st.zombies) if (dist(z.x, z.y, nx, ny) < 34) damageZombie(this, z, Math.abs(v.speed) * 0.6, 0, "vehicle");
          }
          v.speed *= -0.25;
        } else { v.x = nx; v.y = ny; }
        // run over zombies
        if (Math.abs(v.speed) > 70)
          for (const z of st.zombies)
            if (!z.dead && dist(z.x, z.y, v.x, v.y) < 30) damageZombie(this, z, Math.abs(v.speed) * 0.5, 160, "vehicle");
        st.player.x = v.x; st.player.y = v.y;
        st.player.angle = v.angle;
        if (Math.abs(v.speed) > 40) emitNoise(this, v.x, v.y, 420 + Math.abs(v.speed), 20 + Math.abs(v.speed) * 0.12, false);
        st.noiseLevel = Math.max(st.noiseLevel, clamp(Math.abs(v.speed) / 3, 0, 100));
        if (v.hp <= 0) { this.toast("A viatura foi ao ferro.", "bad"); this.exitVehicle(); }
      } else {
        v.speed *= 1 - 2.2 * dt;
        if (Math.abs(v.speed) > 1) {
          const nx = v.x + Math.cos(v.angle) * v.speed * dt;
          const ny = v.y + Math.sin(v.angle) * v.speed * dt;
          if (!this.circleSolid(nx, ny, 16)) { v.x = nx; v.y = ny; } else v.speed = 0;
        }
      }
    }
  }

  /* ---------------------------------------------------------------- NEEDS */
  private updateNeeds(dt: number) {
    const st = this.state, p = st.player;
    const gm = dt * 0.6 * this.settings.timeSpeed; // game minutes elapsed
    const diff = DIFFICULTIES.find((d) => d.id === this.settings.difficulty) || DIFFICULTIES[1];
    const nd = diff.needs;
    const n = p.needs;
    const night = this.isNight;

    n.food = clamp(n.food - 0.036 * gm * nd, 0, 100);
    n.water = clamp(n.water - 0.052 * gm * nd, 0, 100);
    n.energy = clamp(n.energy - 0.03 * gm * nd, 0, 100);
    n.sleep = clamp(n.sleep + 0.048 * gm * nd * (night ? 1.5 : 1) * (hasTrait(p, "insomne") ? 0.6 : 1), 0, 100);
    n.hygiene = clamp(n.hygiene - 0.022 * gm, 0, 100);

    // ambient temperature
    const base = 14 + Math.sin((st.time / 1440) * Math.PI * 2 - Math.PI / 2) * 8;
    let amb = base + (st.weather.type === "clear" ? 4 : st.weather.type === "storm" ? -3 : 0);
    const b = buildingAt(this.world, p.x, p.y);
    if (b) amb += 2;
    n.temp += clamp(amb - n.temp, -4 * gm, 4 * gm);
    if (st.built.some((b) => b.kind === "campfire" && dist(b.x * TILE + 16, b.y * TILE + 16, p.x, p.y) < 110)) n.temp = clamp(n.temp + 0.4 * gm, 0, 30);
    if (hasTrait(p, "coat") || countItem(p, "coat") > 0) n.temp += 0.02 * gm;
    n.stamina = clamp(p.stamina, 0, 100);

    // mind
    const near = this.threatAt(p.x, p.y);
    const fearTarget = clamp((100 - near) * (night ? 1.25 : 0.85) + (n.food < 20 ? 8 : 0), 0, 100);
    p.mind.fear += clamp(fearTarget - p.mind.fear, -6 * gm, 6 * gm) * (hasTrait(p, "corajoso") ? 0.5 : hasTrait(p, "medroso") ? 1.6 : 1);
    const stressT = clamp(near < 70 ? 70 : 12 + (night ? 18 : 0) + (n.food < 25 ? 10 : 0) + (n.water < 25 ? 10 : 0), 0, 100);
    p.mind.stress += clamp(stressT - p.mind.stress, -4 * gm, 4 * gm);
    const aura = p.traits.reduce((s, t) => s + (TMAP[t]?.mods?.aura || 0), 0);
    const moralT = clamp(46 + (n.food > 55 ? 14 : -12) + (n.water > 55 ? 8 : -10) + (n.sleep > 55 ? 10 : -8) + aura + (st.survivors.filter((s) => !s.dead).length ? 8 : -10) - (night ? 6 : 0), 0, 100);
    p.mind.morale += clamp(moralT - p.mind.morale, -3 * gm, 3 * gm);
    p.mind.lonely += clamp(st.survivors.filter((s) => !s.dead).length ? -3 : 6, -3 * gm, 6 * gm);
    p.mind.trust = clamp(p.mind.trust + 0.01 * gm, 0, 100);

    // consequences
    if (n.food <= 0) hurtRaw(this, p, 0.5 * dt, "inanição");
    if (n.water <= 0) hurtRaw(this, p, 0.8 * dt, "desidratação");
    if (n.temp < 22) p.mind.stress = clamp(p.mind.stress + 0.4 * dt, 0, 100);
    if (p.bleed > 0) { p.hp -= p.bleed * 0.35 * dt; p.bleed = clamp(p.bleed - 0.35 * dt, 0, 100); }
    if (p.pain > 0) p.pain = clamp(p.pain - 0.4 * dt, 0, 100);
    if (p.infection > 0) {
      p.infection = clamp(p.infection + (0.12 + (p.injuries.includes("infection") ? 0.2 : 0)) * dt * (n.water > 40 && n.food > 40 ? 0.5 : 1.4), 0, 100);
      if (p.infection >= 100) this.killPlayer("infecção zombie");
    }
    // healing
    const healRate = (n.food > 45 && n.water > 45 && n.sleep > 35 ? 0.55 : 0.12) * (1 + p.stats.med * 0.006);
    if (p.hp < p.maxHp && p.bleed < 5) p.hp = clamp(p.hp + healRate * dt, 0, p.maxHp);

    if (n.food < 15 && !p.hungerWarned) { p.hungerWarned = true; this.toast("Tens fome. A comida está no inventário.", "bad"); }
    if (n.food > 40) p.hungerWarned = false;

    // threat / noise for HUD
    st.threat = this.threatAt(p.x, p.y);
    const v = this.vehicle();
    st.noiseLevel = clamp(st.noiseLevel, 0, 100);
    void v;
  }

  threatAt(x: number, y: number): number {
    let best = 999;
    for (const z of this.state.zombies) {
      if (z.dead) continue;
      const d = dist(z.x, z.y, x, y);
      if (d < best) best = d;
    }
    return best > 700 ? 100 : clamp((best / 700) * 100, 0, 100);
  }

  /* ----------------------------------------------------------------- UI COMMANDS */
  toast(text: string, tone: "info" | "good" | "bad" | "radio" = "info") {
    const st = this.state;
    st.toasts.push({ id: (Math.random() * 1e9) | 0, text, tone });
    if (st.toasts.length > 4) st.toasts.shift();
    setTimeout(() => {
      const i = st.toasts.findIndex((t) => t.text === text);
      if (i >= 0) st.toasts.splice(i, 1);
      this.onUi();
    }, 3400);
  }

  canCarry(id: string, qty: number): boolean {
    return this.weight() + (ITEMS[id]?.weight || 0) * qty <= this.capacity();
  }
  weight(): number {
    return weightOf(this.state.player);
  }
  capacity(): number {
    return capacityOf(this.state.player);
  }
  addItem(id: string, qty = 1): boolean {
    const p = this.state.player;
    if (!this.canCarry(id, qty)) { this.toast("Mochila cheia.", "bad"); return false; }
    pushItem(p, id, qty);
    return true;
  }

  useItem(uid: string) {
    const st = this.state, p = st.player;
    const it = p.inventory.find((x) => x.uid === uid);
    if (!it) return;
    const def = ITEMS[it.id];
    if (!def) return;
    if (def.weapon) { this.equipByUid(it); return; }
    if (it.id === "molotov") {
      const tx = p.x + Math.cos(p.aim) * 60, ty = p.y + Math.sin(p.aim) * 60;
      this.explode(tx, ty, 140, 95);
      removeItem(p, it.uid, 1);
      pushLog(st, "Molotov partido. Cheiro a gasolina no ar.", "info");
      this.onUi();
      return;
    }
    if (it.id === "barricade_kit" || it.id === "spike_trap") {
      const tx = Math.floor((p.x + Math.cos(p.aim) * 40) / TILE);
      const ty = Math.floor((p.y + Math.sin(p.aim) * 40) / TILE);
      if (solidAt(this.world, tx, ty) || this.world.barriers.has(bkey(tx, ty))) { this.toast("Espaço ocupado.", "bad"); return; }
      const hp = it.id === "barricade_kit" ? 170 : 95;
      this.world.barriers.set(bkey(tx, ty), { x: tx, y: ty, kind: "barricade", open: false, hp, maxHp: hp, horiz: false });
      st.built.push({ id: it.id === "barricade_kit" ? "b_barricade" : "b_trap", x: tx, y: ty, kind: it.id === "barricade_kit" ? "barricade" : "trap", hp });
      removeItem(p, it.uid, 1);
      emitNoise(this, tx * TILE, ty * TILE, 220, 32, false);
      this.recomputeBase();
      this.toast("Erguido.", "good");
      this.onUi();
      return;
    }
    if (!def.use) { this.toast("Não dá para usar diretamente.", "info"); return; }
    if (it.spoil && st.time + st.day * 1440 > it.spoil) {
      if (Math.random() < 0.6) { p.injuries.push("infection"); p.infection = clamp(p.infection + 22, 0, 100); this.toast("Comida estragada. O estômago pagou.", "bad"); }
      else this.toast("Comida duvida. Comeste mesmo assim.", "info");
    }
    const u = def.use;
    const mult = hasTrait(p, "medico") && def.cat === "med" ? 1.6 : 1;
    if (u.hp) p.hp = clamp(p.hp + u.hp * mult, 0, p.maxHp);
    if (u.food) p.needs.food = clamp(p.needs.food + u.food * (hasTrait(p, "cozinheiro") ? 1.2 : 1), 0, 100);
    if (u.water) p.needs.water = clamp(p.needs.water + u.water, 0, 100);
    if (u.energy) p.needs.energy = clamp(p.needs.energy + u.energy, 0, 100);
    if (u.sleep) p.needs.sleep = clamp(p.needs.sleep + u.sleep, 0, 100);
    if (u.hygiene) p.needs.hygiene = clamp(p.needs.hygiene + u.hygiene, 0, 100);
    if (u.stress) p.mind.stress = clamp(p.mind.stress + u.stress, 0, 100);
    if (u.morale) p.mind.morale = clamp(p.mind.morale + u.morale, 0, 100);
    if (u.temp) p.needs.temp = clamp(p.needs.temp + u.temp, 0, 100);
    if (u.bleed) p.bleed = clamp(p.bleed + u.bleed, 0, 100);
    if (u.infection) p.infection = clamp(p.infection + u.infection, 0, 100);
    if (u.pain) p.pain = clamp(p.pain + u.pain, 0, 100);
    if (u.intox && Math.random() * 100 < u.intox) { p.injuries.push("fever"); this.toast("Intoxicação alimentar.", "bad"); }
    if (u.cure) p.injuries = p.injuries.filter((i) => i !== u.cure);
    if (p.bleed <= 0.5) p.injuries = p.injuries.filter((i) => i !== "bleed");
    if (u.hp && p.pain < 20) p.injuries = p.injuries.filter((i) => i !== "pain");
    removeItem(p, it.uid, 1);
    this.toast(`${def.name} usado.`, "good");
    this.onUi();
  }

  explode(x: number, y: number, r: number, dmg: number) {
    const st = this.state;
    emitNoise(this, x, y, r * 7, 100, true);
    this.screenShake = 16;
    st.flash = 1;
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 70 + Math.random() * 380;
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0.45 + Math.random() * 0.6, max: 1,
        c: Math.random() < 0.5 ? "#e8a33d" : "#a83b2a", s: 3 + Math.random() * 4,
      });
    }
    for (const z of st.zombies) {
      const d = dist(z.x, z.y, x, y);
      if (d < r) damageZombie(this, z, dmg * (1 - d / r), 340, "player", x, y);
    }
    const pd = dist(st.player.x, st.player.y, x, y);
    if (pd < r * 0.75) hurtActor(this, st.player, dmg * 0.5 * (1 - pd / (r * 0.75)), "explosão", x, y);
    this.sfx.play("explosion", 1);
    this.toast("BOOM.", "bad");
  }

  equipByUid(it: Item) {
    const p = this.state.player;
    p.gear = p.gear.filter((g) => !g.startsWith("eq:"));
    p.gear.push("eq:" + it.id);
    const spec = ITEMS[it.id].weapon!;
    if (spec.kind === "gun" && it.mag === undefined) it.mag = 0;
    this.toast(`Equipado: ${ITEMS[it.id].name}`, "info");
    this.onUi();
  }

  dropItem(uid: string, qty?: number) {
    const p = this.state.player;
    const it = p.inventory.find((x) => x.uid === uid);
    if (!it) return;
    const n = Math.min(qty ?? it.qty, it.qty);
    this.state.ground.push({ ...it, uid: it.uid + "_" + Math.random(), qty: n, x: p.x + Math.cos(p.aim) * 22, y: p.y + Math.sin(p.aim) * 22 });
    removeItem(p, uid, n);
    this.onUi();
  }

  transfer(uid: string, to: "box" | "vehicle" | "survivor", targetId?: string) {
    const p = this.state.player;
    const it = p.inventory.find((x) => x.uid === uid);
    if (!it) return;
    const n = it.qty;
    if (to === "box" && this.state.box) {
      pushItemInto(this.state.box.items, it.id, n);
      removeItem(p, uid, n);
    } else if (to === "vehicle") {
      const v = this.vehicle() || this.state.vehicles.find((x) => dist(x.x, x.y, p.x, p.y) < 70);
      if (v) { pushItemInto(v.storage, it.id, n); removeItem(p, uid, n); }
    } else if (to === "survivor" && targetId) {
      const s = this.state.survivors.find((x) => x.id === targetId);
      if (s) { pushItem(s, it.id, n); removeItem(p, uid, n); }
    }
    this.onUi();
  }

  takeFromBox(uid: string) {
    const box = this.state.box;
    if (!box) return;
    const it = box.items.find((x) => x.uid === uid);
    if (!it) return;
    if (!this.canCarry(it.id, it.qty)) { this.toast("Mochila cheia.", "bad"); return; }
    pushItem(this.state.player, it.id, it.qty);
    box.items.splice(box.items.indexOf(it), 1);
    if (box.items.length === 0 && box.id.startsWith("BOX")) this.state.box = null;
    this.onUi();
  }

  /* ------------------------------------------------------------- BUILD */
  placeBuild(tx: number, ty: number) {
    const st = this.state, p = st.player;
    const id = st.buildMode;
    if (!id) return;
    const bd = BUILDABLES.find((b) => b.id === id);
    if (!bd) return;
    const d = dist(tx * TILE + 16, ty * TILE + 16, p.x, p.y);
    if (d > 5 * TILE) { this.toast("Demasiado longe para construir.", "bad"); return; }
    if (solidAt(this.world, tx, ty)) { this.toast("Espaço ocupado.", "bad"); return; }
    if (this.world.barriers.has(bkey(tx, ty)) || st.built.some((b) => b.x === tx && b.y === ty)) { this.toast("Espaço ocupado.", "bad"); return; }
    for (const c of bd.cost) if (countItem(p, c[0]) < c[1]) { this.toast(`Falta ${ITEMS[c[0]]?.name || c[0]}.`, "bad"); return; }
    for (const c of bd.cost) removeItem(p, c[0], c[1]);
    const hp = bd.hp * (1 + (p.skills.build || 0) * 0.006);
    if (bd.kind === "wall" || bd.kind === "barricade" || bd.kind === "trap") {
      this.world.barriers.set(bkey(tx, ty), { x: tx, y: ty, kind: bd.kind === "wall" ? "wall" : bd.kind === "trap" ? "barricade" : "barricade", open: false, hp, maxHp: hp, horiz: false });
    } else if (bd.kind === "door") {
      this.world.tiles[ty * MW + tx] = T.FLOOR;
      this.world.barriers.set(bkey(tx, ty), { x: tx, y: ty, kind: "door", open: false, hp, maxHp: hp, horiz: false });
    }
    st.built.push({ id: bd.id, x: tx, y: ty, kind: bd.kind, hp });
    st.stats.built++;
    if (st.base.name && dist(tx * TILE, ty * TILE, st.base.x, st.base.y) < 900) st.base.structures++;
    this.recomputeBase();
    emitNoise(this, tx * TILE, ty * TILE, 200, 34, false);
    this.toast(`${bd.name} construída.`, "good");
    grantSkill(p, "build", 4);
    if (st.buildMode && !this.keys.has("ShiftLeft")) st.buildMode = null;
    this.onUi();
  }

  demolish(tx: number, ty: number) {
    const st = this.state;
    const i = st.built.findIndex((b) => b.x === tx && b.y === ty);
    if (i < 0) return;
    const b = st.built[i];
    st.built.splice(i, 1);
    this.world.barriers.delete(bkey(tx, ty));
    addItemGround(this, "plank", 2, tx * TILE + 16, ty * TILE + 16);
    this.recomputeBase();
    this.onUi();
  }

  recomputeBase() {
    const st = this.state;
    let struct = 0, sec = 0, power = 0, water = 0, food = 0, beds = 0;
    for (const b of st.built) {
      struct++;
      if (b.kind === "wall" || b.kind === "barricade") sec += 3;
      if (b.kind === "trap") sec += 2;
      if (b.kind === "generator") power++;
      if (b.kind === "collector") water++;
      if (b.kind === "bed") beds++;
      if (b.kind === "campfire") food++;
      if (b.kind === "garden") food += 2;
    }
    const p = st.player;
    for (const it of p.inventory) if (ITEMS[it.id].cat === "food") food += it.qty * 0.5;
    st.base.structures = struct;
    st.base.security = sec;
    st.base.power = power;
    st.base.water = water;
    st.base.food = food;
    st.base.morale = clamp(st.player.mind.morale + beds * 3 + food, 0, 100);
  }

  designateBase() {
    const st = this.state, p = st.player;
    st.base.x = p.x; st.base.y = p.y;
    const b = buildingAt(this.world, p.x, p.y);
    st.base.name = b ? b.name : "Acampamento ao ar livre";
    this.recomputeBase();
    this.toast(`Base designada: ${st.base.name}.`, "good");
    pushLog(st, `O grupo passa a chamar de casa a ${st.base.name}.`, "good");
    this.onUi();
  }

  /* -------------------------------------------------------------- CRAFT */
  craft(recipeId: string) {
    const st = this.state, p = st.player;
    const r = RECIPES.find((x) => x.id === recipeId);
    if (!r) return;
    const skillLvl = p.skills[r.skill as SkillId] ?? 0;
    const skillVal = r.skill === "med" ? p.stats.med : r.skill === "mech" ? p.stats.mech : r.skill === "cook" ? p.stats.int : skillLvl;
    if (skillVal + skillLvl * 0.3 < r.min) { this.toast("Competência insuficiente.", "bad"); return; }
    if (r.bench !== "none" && !this.nearBench(r.bench)) { this.toast(`Precisas de ${r.bench}.`, "bad"); return; }
    for (const c of r.cost) if (countItem(p, c[0]) < c[1]) { this.toast(`Falta ${ITEMS[c[0]]?.name || c[0]}.`, "bad"); return; }
    for (const c of r.cost) removeItem(p, c[0], c[1]);
    if (r.out[0] === "barricade_kit" || r.out[0] === "spike_trap" || r.out[0] === "molotov") {
      // converted straight into placeable/usable form
      if (r.out[0] === "molotov") { pushItem(p, "molotov", r.out[1]); }
      else pushItem(p, r.out[0], r.out[1]);
    } else pushItem(p, r.out[0], r.out[1]);
    st.stats.crafted++;
    grantSkill(p, r.skill, 6);
    p.x += 0;
    emitNoise(this, p.x, p.y, 140, 18, false);
    this.toast(`Fabricado: ${ITEMS[r.out[0]]?.name || r.out[0]}`, "good");
    this.sfx.play("confirm", 0.85);
    this.onUi();
  }

  nearBench(kind: string): boolean {
    const p = this.state.player;
    if (kind === "kitchen" && this.state.built.some((b) => b.kind === "campfire" && dist(b.x * TILE + 16, b.y * TILE + 16, p.x, p.y) < 90)) return true;
    const bi = this.world.bAt[Math.floor(p.y / TILE) * MW + Math.floor(p.x / TILE)];
    if (bi < 0) return false;
    const map: Record<string, string[]> = {
      workbench: ["workbench"], medical: ["medstation"], gunbench: ["gunbench"],
      mechanic: ["mechanic", "bench"], kitchen: ["stove"],
    };
    const b = this.world.buildings[bi];
    return b.furniture.some((f) => (map[kind] || []).includes(f.kind) && dist((f.x + f.w / 2) * TILE, (f.y + f.h / 2) * TILE, p.x, p.y) < 90);
  }

  /* ----------------------------------------------------------- DISCOVERY */
  reveal(initial: boolean) {
    const st = this.state;
    const p = st.player;
    const cx = Math.floor(p.x / TILE / 8), cy = Math.floor(p.y / TILE / 8);
    const rad = 2;
    for (let y = cy - rad; y <= cy + rad; y++)
      for (let x = cx - rad; x <= cx + rad; x++) {
        if (x < 0 || y < 0 || x >= 30 || y >= 30) continue;
        const i = y * 30 + x;
        if (!st.discovered[i]) {
          st.discovered[i] = 1;
          if (!initial && Math.random() < 0.12) {
            const wx = x * 8 * TILE, wy = y * 8 * TILE;
            for (const poi of this.world.pois)
              if (Math.abs(poi.x - wx) < 8 * TILE && Math.abs(poi.y - wy) < 8 * TILE) {
                const pkey = `poi_${poi.bid}`;
                if (!st.looted[pkey]) {
                  st.looted[pkey] = true;
                  this.toast(`Ponto de interesse descoberto: ${poi.name}`, "good");
                  pushLog(st, `Descobriste ${poi.name} no mapa.`, "info");
                }
              }
          }
        }
      }
    if (initial) {
      const pr = hasTrait(p, "explorador") ? 3 : 2;
      for (let y = cy - pr; y <= cy + pr; y++)
        for (let x = cx - pr; x <= cx + pr; x++) if (x >= 0 && y >= 0 && x < 30 && y < 30) st.discovered[y * 30 + x] = 1;
    }
  }

  syncBarriers() {
    this.state.barriers = [...this.world.barriers.entries()].map(([k, b]) => ({ k, open: b.open, hp: b.hp }));
  }

  /* --------------------------------------------------------------- DEATH */
  killPlayer(cause: string) {
    const st = this.state;
    if (st.ended) return;
    st.ended = true;
    st.causeOfDeath = cause;
    pushLog(st, `Morreste: ${cause}.`, "bad");
    this.onAction("dead");
    this.onUi();
  }

  checkTutorial() {
    const st = this.state;
    const p = st.player;
    const touch = this.isTouch;
    const say = (t: string) => this.toast(t, "info");
    if ((st.tutorial & 1) === 0) {
      st.tutorial |= 1;
      say(touch ? "Arrasta no ecrã esquerdo para te moveres · direito para mirar." : "WASD move · Shift corre · E interage · Tab abre o inventário.");
      return;
    }
    if ((st.tutorial & 2) === 0) {
      const bi = this.world.bAt[Math.floor(p.y / TILE) * MW + Math.floor(p.x / TILE)];
      const nearBox = bi >= 0 && this.world.buildings[bi].furniture.some(
        (f) => f.container && Math.hypot((f.x + f.w / 2) * 32 - p.x, (f.y + f.h / 2) * 32 - p.y) < 78,
      );
      if (nearBox) { st.tutorial |= 2; say(touch ? "Toca em E (AGIR) para vasculhar." : "Carrega em E para vasculhar o contentor."); return; }
    }
    if ((st.tutorial & 4) === 0) {
      const z = nearestZombie(this, p.x, p.y, 340);
      if (z) { st.tutorial |= 4; say(touch ? "Arrasta no ecrã direito para mirar e atacar." : "Clica para atacar · R recarrega · Q troca de arma."); return; }
    }
    if ((st.tutorial & 8) === 0 && st.stats.looted > 0) {
      st.tutorial |= 8;
      say(touch ? "Abre o inventário no topo para ver o que tens." : "M abre o mapa · C abre o grupo · B constrói.");
    }
  }

  /* ---------------------------------------------------------- GROUP ORDERS */
  recruit(id: string): boolean {
    const st = this.state;
    const s = st.survivors.find((x) => x.id === id);
    if (!s || s.dead || s.order === "follow") return false;
    const p = st.player;
    const chance = clamp(0.45 + p.stats.cha * 0.005 + p.stats.lead * 0.004 + s.affinity * 0.004 + (hasTrait(p, "empatico") ? 0.15 : 0) - (hasTrait(p, "desconfiado") ? 0 : 0), 0.05, 0.95);
    if (Math.random() < chance) {
      s.order = "follow";
      s.affinity = clamp(s.affinity + 15, -100, 100);
      st.stats.recruits++;
      grantXp(p, 40);
      pushLog(st, `${s.name} juntou-se ao grupo.`, "good");
      this.toast(`${s.name} entrou para o grupo.`, "good");
      this.onUi();
      return true;
    }
    s.affinity = clamp(s.affinity - 4, -100, 100);
    this.toast(`${s.name} recusa. Ainda não confia em ti.`, "bad");
    this.onUi();
    return false;
  }

  setOrder(id: string, order: Order) {
    const s = this.state.survivors.find((x) => x.id === id);
    if (!s || s.dead) return;
    s.order = order;
    s.path = null;
    pushLog(this.state, `${s.name}: ${ORDER_LABEL[order]}.`, "info");
    this.onUi();
  }

  gift(id: string, uid: string) {
    const s = this.state.survivors.find((x) => x.id === id);
    const p = this.state.player;
    if (!s) return;
    const it = p.inventory.find((x) => x.uid === uid);
    if (!it) return;
    pushItem(s, it.id, it.qty);
    removeItem(p, uid, it.qty);
    s.affinity = clamp(s.affinity + 8 * (hasTrait(p, "empatico") ? 1.5 : 1), -100, 100);
    s.mind.morale = clamp(s.mind.morale + 6, 0, 100);
    this.toast(`${s.name} aceitou.`, "good");
    this.onUi();
  }

  /* --------------------------------------------------------------- SAVE */
  save(slot: string) {
    const st = this.state;
    if (!st) return;
    try {
      const data = {
        v: 3, seed: this.world.seed, day: st.day, time: st.time, weather: st.weather,
        player: strip(st.player), survivors: st.survivors.map(strip), vehicles: st.vehicles,
        ground: st.ground, containers: st.containers, looted: st.looted, built: st.built,
        barriers: [...this.world.barriers.entries()].map(([k, b]) => ({ k, open: b.open, hp: b.hp, kind: b.kind, x: b.x, y: b.y, horiz: b.horiz, maxHp: b.maxHp })),
        quests: st.quests, log: st.log.slice(-60), radio: st.radio.slice(-30),
        discovered: Array.from(st.discovered), markers: st.markers, base: st.base, rep: st.rep,
        stats: st.stats, settings: this.settings, bindings: this.bindings,
        zombies: st.zombies.slice(0, 80).map((z) => {
          const c = JSON.parse(JSON.stringify(z));
          c.path = null; c.lastSeen = null;
          return c;
        }),
      };
      localStorage.setItem("afterfall_" + slot, JSON.stringify(data));
      const meta = JSON.parse(localStorage.getItem("afterfall_meta") || "{}");
      meta[slot] = { day: st.day, time: st.time, name: st.player.name, at: Date.now(), kills: st.stats.kills, difficulty: this.settings.difficulty };
      localStorage.setItem("afterfall_meta", JSON.stringify(meta));
      st.lastSave = 0;
      if (slot !== "auto") this.toast("Jogo guardado.", "good");
    } catch (e) {
      console.error(e);
      this.toast("Erro ao guardar.", "bad");
    }
  }

  load(slot: string): boolean {
    try {
      const raw = localStorage.getItem("afterfall_" + slot);
      if (!raw) return false;
      const d = JSON.parse(raw);
      this.world = makeWorld(d.seed);
      // re-apply barriers
      for (const b of d.barriers || []) {
        if (b.kind === "door" || b.kind === "window") this.world.barriers.set(b.k, { x: b.x, y: b.y, kind: b.kind, open: b.open, hp: b.hp, maxHp: b.maxHp, horiz: b.horiz });
        else if (b.kind === "barricade" || b.kind === "wall") {
          this.world.barriers.set(b.k, { x: b.x, y: b.y, kind: b.kind, open: false, hp: b.hp, maxHp: b.maxHp, horiz: b.horiz });
          if (b.kind === "wall") this.world.tiles[b.y * MW + b.x] = T.WALL;
        }
      }
      for (const b of d.built || []) {
        const bd = BUILDABLES.find((x) => x.id === b.id);
        if (!bd) continue;
        if (bd.kind === "door") this.world.tiles[b.y * MW + b.x] = T.FLOOR;
      }
      const st = this.state;
      Object.assign(st, {
        seed: d.seed, day: d.day, time: d.time, weather: d.weather,
        player: unstrip(d.player), survivors: (d.survivors || []).map(unstrip),
        vehicles: d.vehicles || [], ground: d.ground || [], containers: d.containers || {},
        looted: d.looted || {}, built: d.built || [], quests: d.quests || [], log: d.log || [],
        radio: d.radio || [], discovered: Uint8Array.from(d.discovered || new Array(900).fill(0)),
        markers: d.markers || [], base: d.base, rep: d.rep || {}, stats: d.stats,
        zombies: (d.zombies || []).map(unstrip), dispatch: null, loot: null, box: null,
        sleepT: 0, lootT: null, buildMode: null, ended: false, toasts: [],
      });
      if (d.settings) this.settings = { ...DEFAULT_SETTINGS, ...d.settings };
      if (d.bindings) this.bindings = { ...DEFAULT_BINDINGS, ...d.bindings };
      this.cam.x = st.player.x; this.cam.y = st.player.y;
      this.toast("Gravação carregada.", "good");
      return true;
    } catch (e) {
      console.error(e);
      this.toast("Gravação corrompida.", "bad");
      return false;
    }
  }

  /* --------------------------------------------------------------- HELP */
  toast_() {}
}

/* ============================== HELPERS ================================== */

export function makeActor(rng: () => number, name: string, isPlayer: boolean): Actor {
  const stats = {} as Stats;
  for (const k of STAT_KEYS) stats[k] = isPlayer ? 30 : rint(rng, 18, 46);
  const skills = {} as Record<SkillId, number>;
  for (const k of ["melee", "gun", "stealth", "med", "mech", "cook", "build", "lead"] as SkillId[]) skills[k] = isPlayer ? 10 : rint(rng, 0, 30);
  return {
    id: (isPlayer ? "P" : "S") + Math.floor(rng() * 1e8).toString(36),
    name, x: 0, y: 0, vx: 0, vy: 0, angle: 0, aim: 0,
    hp: 100, maxHp: 100, stats,
    needs: { food: 80, water: 80, energy: 85, sleep: 80, hygiene: 70, temp: 18, stamina: 100 },
    mind: { stress: 12, fear: 10, morale: 62, lonely: 15, trust: 40 },
    traits: [], skills, xp: 0, level: 1, inventory: [], injuries: [], infection: 0,
    bleed: 0, pain: 0, stamina: 100, isPlayer, order: isPlayer ? "follow" : "follow",
    affinity: 0, color: "#4a5b6b", skin: "#c89a72", hair: "#2c2620", gear: [],
    attackCd: 0, swing: 0, reloadT: 0, hitFlash: 0, walk: 0, dead: false, killCount: 0,
    xpBy: {}, fear: 10, stuckT: 0, path: null, pathT: 0, target: null,
    backstory: pick(rng, BACKSTORIES),
  };
}

export function applyTraits(a: Actor) {
  for (const t of a.traits) {
    const m = TMAP[t]?.mods;
    if (!m) continue;
    if (m.str) a.stats.str = clamp(a.stats.str + m.str, 1, 100);
    if (m.med) a.stats.med = clamp(a.stats.med + m.med, 1, 100);
    if (m.mech) a.stats.mech = clamp(a.stats.mech + m.mech, 1, 100);
    if (m.cook) a.stats.int = clamp(a.stats.int + m.cook * 0.3, 1, 100);
    if (m.perception) a.stats.acc = clamp(a.stats.acc + m.perception * 0.3, 1, 100);
    if (m.gear) { a.xp += 0; }
  }
}

export function hasTrait(a: Actor, id: string) {
  return a.traits.includes(id);
}

export function weightOf(a: Actor): number {
  return a.inventory.reduce((s, it) => s + (ITEMS[it.id]?.weight || 0) * it.qty, 0);
}

export function capacityOf(a: Actor): number {
  let c = 22 + a.stats.str * 1.4 + (hasTrait(a, "fraco") ? -6 : 0);
  for (const it of a.inventory) if (ITEMS[it.id]?.capacity) c += ITEMS[it.id].capacity!;
  return c;
}

export function conditionMult(a: Actor): number {
  let m = 1;
  const n = a.needs;
  // over-encumbered: everything is harder
  if (weightOf(a) > capacityOf(a)) m *= 0.62;
  if (n.food < 20) m *= 0.86;
  if (n.food <= 0) m *= 0.7;
  if (n.water < 20) m *= 0.84;
  if (n.water <= 0) m *= 0.65;
  if (n.sleep < 18) m *= 0.85;
  if (n.energy < 15) m *= 0.9;
  if (a.injuries.includes("fracture")) m *= 0.62;
  if (a.injuries.includes("sprain")) m *= 0.8;
  if (a.pain > 50) m *= 0.9;
  if (n.temp < 20) m *= 0.9;
  if (a.mind.stress > 85) m *= 0.92;
  return m;
}

export function pushItem(a: Actor, id: string, qty: number) {
  const def = ITEMS[id];
  if (!def) return;
  if (def.stack) {
    const ex = a.inventory.find((i) => i.id === id && i.qty < 999);
    if (ex) { ex.qty += qty; return; }
  }
  a.inventory.push({ uid: id + "_" + Math.random().toString(36).slice(2, 8), id, qty });
}

export function pushItemInto(list: Item[], id: string, qty: number) {
  const def = ITEMS[id];
  if (def?.stack) {
    const ex = list.find((i) => i.id === id);
    if (ex) { ex.qty += qty; return; }
  }
  list.push({ uid: id + "_" + Math.random().toString(36).slice(2, 8), id, qty });
}

export function addItemGround(e: Engine, id: string, qty: number, x: number, y: number) {
  e.state.ground.push({ uid: id + "_" + Math.random().toString(36).slice(2, 8), id, qty, x, y });
}

export function countItem(a: Actor, id: string): number {
  return a.inventory.filter((i) => i.id === id).reduce((s, i) => s + i.qty, 0);
}

export function removeItem(a: Actor, uid: string, qty: number) {
  const i = a.inventory.findIndex((x) => x.uid === uid || (x.id === uid && !a.inventory.some((y) => y.uid === uid)));
  if (i < 0) return;
  const it = a.inventory[i];
  it.qty -= qty;
  if (it.qty <= 0) a.inventory.splice(i, 1);
}

export function removeById(a: Actor, id: string, qty: number) {
  let left = qty;
  for (let i = a.inventory.length - 1; i >= 0 && left > 0; i--) {
    if (a.inventory[i].id !== id) continue;
    const take = Math.min(left, a.inventory[i].qty);
    a.inventory[i].qty -= take;
    left -= take;
    if (a.inventory[i].qty <= 0) a.inventory.splice(i, 1);
  }
  return qty - left;
}

export function equippedWeapon(a: Actor): Item | null {
  const eq = a.gear.find((g) => g.startsWith("eq:"));
  if (eq) {
    const id = eq.slice(3);
    const it = a.inventory.find((x) => x.id === id && ITEMS[x.id]?.weapon);
    if (it) return it;
  }
  const g = a.inventory.find((x) => ITEMS[x.id]?.weapon);
  return g || null;
}

export function hotbar(a: Actor): (string | null)[] {
  const guns = a.inventory.filter((it) => ITEMS[it.id]?.weapon).map((it) => it.id);
  const out: (string | null)[] = [null, null, null, null, null];
  guns.slice(0, 5).forEach((g, i) => (out[i] = g));
  return out;
}

export function equipHotbarDefaults(a: Actor) {
  const first = a.inventory.find((it) => ITEMS[it.id]?.weapon);
  if (first) a.gear.push("eq:" + first.id);
}

export function grantSkill(a: Actor, s: SkillId, amount: number) {
  const mult = hasTrait(a, "inteligente") ? 1.25 : 1;
  a.skills[s] = clamp((a.skills[s] || 0) + amount * mult * 0.4, 0, 100);
}

export function grantXp(a: Actor, amount: number) {
  const mult = hasTrait(a, "inteligente") ? 1.25 : 1;
  a.xp += amount * mult;
  const need = a.level * 120;
  if (a.xp >= need) {
    a.xp -= need;
    a.level++;
    a.maxHp += 4;
    a.hp = Math.min(a.maxHp, a.hp + 20);
    if (a.isPlayer) a.stats[STAT_KEYS[a.level % STAT_KEYS.length]] += 1;
  }
}

export function pushLog(st: GameState, text: string, tone: LogEntry["tone"] = "info") {
  st.log.push({ t: st.time, day: st.day, text, tone });
  if (st.log.length > 120) st.log.shift();
}

export function pushRadio(e: Engine, kind: number) {
  const st = e.state;
  const rng = mulberry32(st.seed + st.day * 71 + st.radio.length * 13);
  const line = RADIO_LINES[Math.floor(rng() * RADIO_LINES.length)];
  const msg: RadioMsg = {
    id: "R" + st.radio.length + "_" + Math.floor(rng() * 1e6),
    freq: line.freq, from: line.from, text: line.text, t: st.time, day: st.day,
    read: false,
  };
  if (rng() < 0.35 && !line.quest) {
    const poi = e.world.pois[Math.floor(rng() * e.world.pois.length)];
    if (poi) { msg.x = poi.x; msg.y = poi.y; }
  }
  st.radio.unshift(msg);
  if (st.radio.length > 40) st.radio.pop();
  if (kind === 1) e.toast(`Rádio ${msg.freq} — ${msg.from}`, "radio");
}

export function maybeDispatch(e: Engine) {
  const st = e.state;
  if (st.dispatch) return;
  const pool = DISPATCHES.filter((d) => (d.minDay || 1) <= st.day);
  if (!pool.length) return;
  if (Math.random() < 0.45) return;
  const d = pool[Math.floor(Math.random() * pool.length)];
  st.dispatch = JSON.parse(JSON.stringify(d)) as Dispatch;
  emitNoise(e, st.player.x, st.player.y, 60, 2, false);
  e.onAction("dispatch");
  e.onUi();
}

export function resolveDispatch(e: Engine, idx: number) {
  const st = e.state;
  const d = st.dispatch;
  if (!d) return;
  const ch = d.choices[idx];
  if (!ch) return;
  const p = st.player;
  let ok = true;
  if (ch.req) {
    const val = ch.req.stat ? p.stats[ch.req.stat] : ch.req.skill ? p.skills[ch.req.skill as SkillId] || 0 : 0;
    const bonus = ch.req.trait && hasTrait(p, ch.req.trait) ? 100 : 0;
    if (val + bonus < ch.req.min) { ok = false; e.toast(`Falhou: ${ch.label}`, "bad"); }
  }
  const fx = ch.fx;
  if (ok) {
    if (fx.hp) p.hp = clamp(p.hp + fx.hp, 0, p.maxHp);
    if (fx.food) p.needs.food = clamp(p.needs.food + fx.food, 0, 100);
    if (fx.water) p.needs.water = clamp(p.needs.water + fx.water, 0, 100);
    if (fx.energy) p.needs.energy = clamp(p.needs.energy + fx.energy, 0, 100);
    if (fx.morale) p.mind.morale = clamp(p.mind.morale + fx.morale, 0, 100);
    if (fx.stress) p.mind.stress = clamp(p.mind.stress + fx.stress, 0, 100);
    if (fx.fear) p.mind.fear = clamp(p.mind.fear + fx.fear, 0, 100);
    if (fx.lonely) p.mind.lonely = clamp(p.mind.lonely + fx.lonely, 0, 100);
    if (fx.xp) grantXp(p, fx.xp);
    if (fx.items) for (const [id, q] of fx.items) pushItem(p, id, q);
    if (fx.lose) for (const [id, q] of fx.lose) removeById(p, id, q);
    if (fx.injury) p.injuries.push(fx.injury);
    if (fx.infection) p.infection = clamp(p.infection + fx.infection, 0, 100);
    if (fx.reputation) st.rep.mercadores = clamp((st.rep.mercadores || 0) + fx.reputation, -100, 100);
    if (fx.horde) spawnHordeAt(e, st.player.x + (Math.random() - 0.5) * 1400, st.player.y + (Math.random() - 0.5) * 1400, fx.horde);
    if (fx.noise) emitNoise(e, st.player.x, st.player.y, fx.noise * 6, fx.noise, true);
    if (fx.recruit) recruitNearby(e);
    if (fx.quest) addQuest(e, fx.quest);
    if (fx.log) pushLog(st, fx.log, "info");
    e.toast("Decisão tomada.", "good");
  } else {
    p.mind.stress = clamp(p.mind.stress + 6, 0, 100);
    pushLog(st, `Falhou em: ${ch.label}.`, "bad");
  }
  st.dispatch = null;
  e.onUi();
}

export function spawnHordeAt(e: Engine, x: number, y: number, n: number) {
  const st = e.state;
  const rng = mulberry32((Math.random() * 1e9) | 0);
  const horde = "H" + Math.floor(Math.random() * 1e6);
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, r = 220 + rng() * 340;
    const tx = Math.floor((x + Math.cos(a) * r) / TILE), ty = Math.floor((y + Math.sin(a) * r) / TILE);
    if (tx < 1 || ty < 1 || tx >= MW - 1 || ty >= MH - 1) continue;
    if (solidAt(e.world, tx, ty)) continue;
    st.zombies.push(makeZombie(e, tx * TILE + 16, ty * TILE + 16, pick(rng, ["shambler", "shambler", "runner", "crawler"]), horde));
  }
  pushLog(st, `Uma horda aproxima-se (${n} contactos).`, "bad");
}

export function makeZombie(e: Engine, x: number, y: number, type: string, horde: string | null = null): Zombie {
  const zt = ZMAP[type] || ZMAP.shambler;
  return {
    id: "Z" + Math.floor(Math.random() * 1e9).toString(36), type, x, y, vx: 0, vy: 0,
    angle: Math.random() * Math.PI * 2, hp: zt.hp, maxHp: zt.hp, state: "wander",
    target: null, lastSeen: null, attackCd: 0, walk: Math.random() * 6, hitFlash: 0,
    path: null, pathT: Math.random() * 0.6, stuckT: 0, wanderT: Math.random() * 3,
    doorT: 0, dead: false, horde, feedT: 0,
  };
  void e;
}

export function spawnZombies(e: Engine, rng: () => number) {
  const st = e.state;
  const diff = DIFFICULTIES.find((d) => d.id === e.settings.difficulty) || DIFFICULTIES[1];
  const total = Math.floor(170 * diff.zombie * e.settings.density);
  const cx = Math.floor(st.player.x / TILE), cy = Math.floor(st.player.y / TILE);
  let placed = 0, guard = 0;
  while (placed < total && guard++ < total * 30) {
    const tx = rint(rng, 4, MW - 5), ty = rint(rng, 4, MH - 5);
    const d = Math.hypot(tx - cx, ty - cy);
    if (d < 22) continue;
    if (solidAt(e.world, tx, ty)) continue;
    const district = districtOf(e, tx, ty);
    const p = district === "downtown" ? 1 : district === "commercial" ? 0.9 : district === "residential" ? 0.7 : district === "forest" ? 0.3 : 0.5;
    if (rng() > p * 1.4) continue;
    const pool = ["shambler", "shambler", "shambler", "crawler"];
    st.zombies.push(makeZombie(e, tx * TILE + 16, ty * TILE + 16, pick(rng, pool)));
    placed++;
  }
}

export function districtOf(e: Engine, tx: number, ty: number): string {
  const dx = tx - MW / 2, dy = ty - MH / 2;
  const r = Math.hypot(dx, dy);
  if (r < 52) return "downtown";
  if (r < 92) return "commercial";
  if (r < 138) return "residential";
  return "outskirts";
}

export function spawnSurvivors(e: Engine, rng: () => number) {
  const st = e.state;
  const spots = [...e.world.campSpots];
  const count = 9;
  for (let i = 0; i < count && spots.length; i++) {
    const s = spots.splice(Math.floor(rng() * spots.length), 1)[0];
    const a = makeActor(rng, `${pick(rng, FIRST)} ${pick(rng, LAST)}`, false);
    a.x = s.x; a.y = s.y;
    a.traits = [pick(rng, TRAITS).id, pick(rng, TRAITS).id].filter((v, i2, arr) => arr.indexOf(v) === i2);
    applyTraits(a);
    a.color = pick(rng, ["#5e6b45", "#7d5b3a", "#4a5b6b", "#6b4a5b", "#3f4a3a"]);
    a.skin = pick(rng, ["#e0b48c", "#c89a72", "#8d6244", "#5e4230", "#f0d0b0"]);
    a.hair = pick(rng, ["#2c2620", "#4a3a28", "#7a6a4a", "#1a1a1a", "#8a8a80", "#7a3a22"]);
    a.look = { ...pickLook(rng), female: rng() < 0.45 };
    a.order = "stay";
    a.affinity = rint(rng, -10, 40);
    if (rng() < 0.5) pushItem(a, pick(rng, ["bat", "knife", "pipe", "wrench", "plank"]), 1);
    if (rng() < 0.35) pushItem(a, "pistol", 1);
    st.survivors.push(a);
  }
}

export function seedQuests(e: Engine, rng: () => number) {
  const st = e.state;
  const pois = e.world.pois;
  const templates = [
    { kind: "loot", title: "Recolher medicamentos", detail: "Encontra 3 ligaduras ou kits para o abrigo.", target: 3, reward: { xp: 90, items: [["ammo9", 15] as [string, number]], morale: 8 } },
    { kind: "explore", title: "Investigar transmissão 88.4", detail: "Encontra a origem do sinal de rádio.", target: 1, reward: { xp: 120, items: [["medkit", 1] as [string, number]] } },
    { kind: "clear", title: "Limpar a rua", detail: "Abate 12 zombies na tua zona.", target: 12, reward: { xp: 140, items: [["ammo12", 8] as [string, number]], morale: 6 } },
    { kind: "visit", title: "Mapear a região", detail: "Visita 4 pontos de interesse.", target: 4, reward: { xp: 110, items: [["mapitem", 1] as [string, number]] } },
    { kind: "rescue", title: "Resgatar um sobrevivente", detail: "Encontra e recruta alguém vivo.", target: 1, reward: { xp: 150, items: [["mre", 2] as [string, number]], morale: 12 } },
  ];
  for (let i = 0; i < 3; i++) {
    const t = templates[Math.floor(rng() * templates.length)];
    const poi = pois[Math.floor(rng() * Math.max(1, pois.length))];
    st.quests.push({
      id: "Q" + i + Math.floor(rng() * 1e5), kind: t.kind, title: t.title, detail: t.detail,
      target: t.target, progress: 0, reward: t.reward, done: false,
      x: poi?.x, y: poi?.y, tag: poi?.name,
    });
  }
}

export function addQuest(e: Engine, kind: string) {
  const st = e.state;
  const map: Record<string, { title: string; detail: string; target: number; kind: string }> = {
    rescue: { title: "Resgatar o acampamento", detail: "Vai ao acampamento marcado e ajuda quem lá está.", target: 1, kind: "visit" },
    rooftop: { title: "Recuperar a criança do telhado", detail: "Volta à garagem marcada.", target: 1, kind: "visit" },
  };
  const m = map[kind];
  if (!m) return;
  const poi = e.world.pois[Math.floor(Math.random() * e.world.pois.length)];
  st.quests.push({ id: "Q" + Math.floor(Math.random() * 1e6), kind: m.kind, title: m.title, detail: m.detail, target: m.target, progress: 0, reward: { xp: 130, items: [["medkit", 1]], morale: 10 }, done: false, x: poi?.x, y: poi?.y, tag: poi?.name });
}

export function recruitNearby(e: Engine) {
  void e;
  const st = e.state;
  const p = st.player;
  const s = st.survivors.find((x) => !x.dead && x.order !== "follow" && dist(x.x, x.y, p.x, p.y) < 260);
  if (s) { s.order = "follow"; st.stats.recruits++; }
}

export function dailyTick(e: Engine) {
  const st = e.state;
  e.recomputeBase();
  // group eats
  for (const s of st.survivors) {
    if (s.dead) continue;
    s.needs.food = clamp(s.needs.food - 55, 0, 100);
    s.needs.water = clamp(s.needs.water - 60, 0, 100);
    s.needs.sleep = clamp(s.needs.sleep - 50, 0, 100);
    if (s.needs.food < 40) {
      const food = st.player.inventory.find((i) => ITEMS[i.id].cat === "food" && ITEMS[i.id].use?.food);
      if (food) { removeById(st.player, food.id, 1); s.needs.food = clamp(s.needs.food + 45, 0, 100); pushLog(st, `${s.name} comeu ${ITEMS[food.id].name}.`, "info"); }
      else { s.mind.morale = clamp(s.mind.morale - 14, 0, 100); s.affinity -= 6; pushLog(st, `${s.name} não comeu. A moral caiu.`, "bad"); }
    }
    if (s.needs.water < 30) s.mind.morale = clamp(s.mind.morale - 8, 0, 100);
    if (s.affinity < -60 && Math.random() < 0.4) { s.order = "leave"; pushLog(st, `${s.name} abandona o grupo.`, "bad"); }
    if (s.affinity > 70 && Math.random() < 0.15) { s.mind.morale = clamp(s.mind.morale + 6, 0, 100); pushLog(st, `${s.name} diz que confia em ti.`, "good"); }
  }
  // base production: gardens grow food, collectors fill with rain
  for (const bt of st.built) {
    if (bt.kind !== "garden" && bt.kind !== "collector") continue;
    const id = bt.kind === "garden" ? (Math.random() < 0.5 ? "carrot" : "potato") : "water";
    const qty = bt.kind === "garden" ? 2 : st.weather.type === "rain" || st.weather.type === "storm" ? 3 : 1;
    const box = st.built.find((b) => b.kind === "box" && dist(b.x, b.y, bt.x, bt.y) < 14);
    if (box) {
      const key = `BOX${box.x},${box.y}`;
      if (!st.containers[key]) st.containers[key] = [];
      pushItemInto(st.containers[key], id, qty);
    } else addItemGround(e, id, qty, bt.x * TILE + 16, bt.y * TILE + 36);
    pushLog(st, `${bt.kind === "garden" ? "A horta deu" : "O coletor encheu"}: ${qty}× ${ITEMS[id].name}.`, "good");
  }
  // base raid
  if (st.base.structures > 0 && Math.random() < 0.55) {
    const n = 6 + Math.floor(Math.random() * 12) + Math.floor(st.day / 3);
    spawnHordeAt(e, st.base.x, st.base.y, n);
    st.base.raids++;
  }
  // food in base decays conceptually
  st.stats.days = st.day;
}

function rollWeather(e: Engine) {
  const st = e.state;
  const r = Math.random();
  const prev = st.weather.type;
  if (r < 0.4) st.weather = { type: "clear", t: 320 + Math.random() * 400, intensity: 0, temp: 20 };
  else if (r < 0.62) st.weather = { type: "clouds", t: 260 + Math.random() * 300, intensity: 0.3, temp: 17 };
  else if (r < 0.8) st.weather = { type: "rain", t: 220 + Math.random() * 300, intensity: 0.6, temp: 14 };
  else if (r < 0.92) st.weather = { type: "storm", t: 160 + Math.random() * 220, intensity: 1, temp: 12 };
  else st.weather = { type: "fog", t: 200 + Math.random() * 260, intensity: 0.9, temp: 13 };
  if (st.weather.type !== prev) {
    const msg = { clear: "O céu abriu.", clouds: "Nublado.", rain: "Começou a chover.", storm: "Tempestade a aproximar-se.", fog: "Nevoeiro denso." }[st.weather.type] || "";
    if (msg) pushLog(st, msg, "info");
  }
}

export function hurtRaw(e: Engine, a: Actor, dmg: number, cause: string) {
  a.hp -= dmg;
  if (a.hp <= 0) {
    if (a.isPlayer) e.killPlayer(cause);
    else { a.dead = true; pushLog(e.state, `${a.name} morreu: ${cause}.`, "bad"); }
  }
}

export function nearestZombie(e: Engine, x: number, y: number, maxD: number): Zombie | null {
  let best: Zombie | null = null, bd = maxD * maxD;
  for (const z of e.state.zombies) {
    if (z.dead) continue;
    const d = (z.x - x) ** 2 + (z.y - y) ** 2;
    if (d < bd) { bd = d; best = z; }
  }
  return best;
}

export function findSpawn(w: World): { x: number; y: number } {
  const cx = Math.floor(MW / 2), cy = Math.floor(MH / 2);
  const free = (tx: number, ty: number) => {
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) if (solidAt(w, tx + ox, ty + oy)) return false;
    return true;
  };
  for (const strict of [true, false])
    for (let r = 0; r < 90; r++)
      for (let a = 0; a < 32; a++) {
        const tx = Math.floor(cx + Math.cos((a / 32) * Math.PI * 2) * r);
        const ty = Math.floor(cy + Math.sin((a / 32) * Math.PI * 2) * r);
        if (tx < 3 || ty < 3 || tx >= MW - 3 || ty >= MH - 3) continue;
        const t = w.tiles[ty * MW + tx];
        if (strict && (w.bAt[ty * MW + tx] >= 0 || (t !== T.SIDE && t !== T.PLAZA && t !== T.ROAD))) continue;
        if (!free(tx, ty) || blocked(w, tx, ty)) continue;
        const px = tx * TILE + 16, py = ty * TILE + 16;
        if (w.vehicles.some((v) => Math.hypot(v.x - px, v.y - py) < 90)) continue;
        return { x: px, y: py };
      }
  return { x: cx * TILE, y: cy * TILE };
}

export function vehHalfLen(kind: string): number {
  return kind === "camper" ? 37 : kind === "moto" ? 15 : kind === "pickup" ? 31 : 29;
}

export function rollLootKind(kind: string, rng: () => number, luck: number) {
  const table = (LOOT[kind] || LOOT.shelf).filter((e) => e.p > 0);
  const out: { id: string; qty: number }[] = [];
  const rolls = 1 + Math.floor(rng() * 2.4 * luck);
  for (let i = 0; i < rolls; i++) {
    for (const e of table) {
      if (rng() < e.p * luck) { out.push({ id: e.id, qty: rint(rng, e.qty[0], e.qty[1]) }); break; }
    }
  }
  // a searched container always yields at least one object
  if (out.length === 0 && table.length) {
    const e = table[Math.floor(rng() * table.length)];
    out.push({ id: e.id, qty: rint(rng, e.qty[0], e.qty[1]) });
  }
  return out;
}

export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function strip(a: Actor) {
  const c = JSON.parse(JSON.stringify(a)) as Actor;
  c.path = null; c.memory = null;
  return c;
}
function unstrip(a: Actor): Actor {
  a.path = null; a.attackCd = 0; a.reloadT = 0;
  return a;
}

export function angTo(ax: number, ay: number, bx: number, by: number) {
  return Math.atan2(by - ay, bx - ax);
}
export { angDiff };
