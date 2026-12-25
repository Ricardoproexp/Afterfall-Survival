// Shared type vocabulary for AFTERFALL. Kept deliberately flat so new content
// (items, zombies, buildings, events) can be added without touching systems.

export type Cat =
  | "weapon"
  | "ammo"
  | "food"
  | "drink"
  | "med"
  | "material"
  | "tool"
  | "gear"
  | "misc";

export interface WeaponSpec {
  kind: "melee" | "gun";
  damage: number;
  range: number; // world px
  cd: number; // seconds between attacks
  stamina: number;
  noise: number; // 0..100 emitted on use
  knock: number;
  dur?: number; // melee durability hits
  ammo?: string; // item id of ammo
  mag?: number;
  reload: number; // seconds
  spread: number; // radians at full spread
  pellets?: number;
  auto?: boolean;
  reach?: number;
}

export interface ItemDef {
  id: string;
  name: string;
  cat: Cat;
  weight: number;
  stack: boolean;
  desc: string;
  weapon?: WeaponSpec;
  /** consumable effects, applied on "usar" */
  use?: {
    hp?: number;
    food?: number;
    water?: number;
    energy?: number;
    sleep?: number;
    hygiene?: number;
    stress?: number;
    morale?: number;
    temp?: number;
    bleed?: number;
    infection?: number;
    cure?: string;
    pain?: number;
    intox?: number;
  };
  perish?: number; // game-minutes until spoilage
  capacity?: number; // backpacks
  slot?: "head" | "body" | "feet" | "back" | "eyes";
  armor?: number;
  color?: string;
}

export interface Item {
  uid: string;
  id: string;
  qty: number;
  dur?: number;
  mag?: number;
  spoil?: number;
}

export type SkillId =
  | "melee"
  | "gun"
  | "stealth"
  | "med"
  | "mech"
  | "cook"
  | "build"
  | "lead";

export type StatId =
  | "str"
  | "con"
  | "spd"
  | "agi"
  | "acc"
  | "int"
  | "med"
  | "mech"
  | "stealth"
  | "cha"
  | "lead";

export interface Stats extends Record<StatId, number> {}

export interface Needs {
  food: number;
  water: number;
  energy: number;
  sleep: number;
  hygiene: number;
  temp: number;
  stamina: number;
}

export interface Mind {
  stress: number;
  fear: number;
  morale: number;
  lonely: number;
  trust: number;
}

export type Injury =
  | "scratch"
  | "cut"
  | "bleed"
  | "fracture"
  | "infection"
  | "fever"
  | "sprain"
  | "pain";

export type Order =
  | "follow"
  | "stay"
  | "guard"
  | "scavenge"
  | "avoid"
  | "build"
  | "medic"
  | "leave";

export interface Actor {
  id: string;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number; // body facing
  aim: number; // weapon aim
  hp: number;
  maxHp: number;
  stats: Stats;
  needs: Needs;
  mind: Mind;
  traits: string[];
  skills: Record<SkillId, number>;
  xp: number;
  level: number;
  inventory: Item[];
  injuries: Injury[];
  infection: number;
  bleed: number;
  pain: number;
  stamina: number;
  isPlayer: boolean;
  order: Order;
  affinity: number; // -100..100 towards player
  color: string;
  skin: string;
  hair: string;
  gear: string[]; // visual ids
  attackCd: number;
  swing: number;
  reloadT: number;
  hitFlash: number;
  walk: number;
  dead: boolean;
  killCount: number;
  backstory: string;
  fear: number;
  inv?: number;
  shelterId?: string;
  lastAttacker?: string;
  stuckT: number;
  path: number[] | null;
  pathT: number;
  target: string | null;
  memory?: { x: number; y: number; t: number } | null;
  lastSeen?: { x: number; y: number; t: number } | null;
  hungerWarned?: boolean;
  look?: { style: string; beard: string; hat: string; glasses: boolean; female: boolean };
  xpBy: Partial<Record<SkillId, number>>;
}

export interface ZombieType {
  id: string;
  name: string;
  hp: number;
  speed: number;
  dmg: number;
  vision: number;
  hearing: number;
  xp: number;
  breakDoors: number; // 0 = cannot
  aggro: number;
  size: number;
  skin: string;
  cloth: string;
  eye: string;
  day?: number; // unlocked from day N
  noise: number; // sensitivity multiplier
  desc: string;
}

export interface Zombie {
  id: string;
  type: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  hp: number;
  maxHp: number;
  state: "idle" | "wander" | "investigate" | "chase" | "attack" | "feed";
  target: { x: number; y: number } | null;
  lastSeen: { x: number; y: number; t: number } | null;
  attackCd: number;
  walk: number;
  hitFlash: number;
  path: number[] | null;
  pathT: number;
  stuckT: number;
  wanderT: number;
  doorT: number;
  dead: boolean;
  horde: string | null;
  feedT: number;
  stagger?: number;
}

export interface Vehicle {
  id: string;
  kind: string;
  name: string;
  x: number;
  y: number;
  angle: number;
  speed: number;
  fuel: number;
  maxFuel: number;
  hp: number;
  maxHp: number;
  body: string;
  storage: Item[];
  driver: string | null;
  honk: number;
  alarmT: number;
}

export interface FurnitureDef {
  id: string;
  x: number; // tile
  y: number;
  w: number;
  h: number;
  kind: string;
  container?: string;
  solid: boolean;
  label: string;
  hp?: number;
}

export interface Building {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  type: string;
  name: string;
  poi: boolean;
  district: string;
  rooms: { x: number; y: number; w: number; h: number; role: string }[];
  furniture: FurnitureDef[];
  floor: number;
}

export interface Barrier {
  x: number;
  y: number;
  kind: "door" | "window" | "barricade" | "wall";
  open: boolean;
  hp: number;
  maxHp: number;
  horiz: boolean;
}

export interface Quest {
  id: string;
  kind: string;
  title: string;
  detail: string;
  target?: number;
  progress: number;
  reward: { xp: number; items?: [string, number][]; morale?: number };
  done: boolean;
  x?: number;
  y?: number;
  tag?: string;
}

export interface LogEntry {
  t: number;
  day: number;
  text: string;
  tone: "info" | "good" | "bad" | "radio";
}

export interface RadioMsg {
  id: string;
  freq: string;
  from: string;
  text: string;
  t: number;
  day: number;
  x?: number;
  y?: number;
  quest?: string;
  read: boolean;
}

export interface DispatchChoice {
  label: string;
  req?: { stat?: StatId; skill?: SkillId; trait?: string; min: number };
  hint?: string;
  fx: Fx;
}

export interface Fx {
  hp?: number;
  food?: number;
  water?: number;
  energy?: number;
  lonely?: number;
  morale?: number;
  stress?: number;
  fear?: number;
  xp?: number;
  items?: [string, number][];
  lose?: [string, number][];
  horde?: number;
  noise?: number;
  reputation?: number;
  recruit?: boolean;
  injury?: Injury;
  infection?: number;
  quest?: string;
  unlock?: string;
  log?: string;
}

export interface Dispatch {
  id: string;
  stamp: string;
  title: string;
  body: string;
  choices: DispatchChoice[];
  x?: number;
  y?: number;
  minDay?: number;
}

export interface Toast {
  id: number;
  text: string;
  tone: "info" | "good" | "bad" | "radio";
}
