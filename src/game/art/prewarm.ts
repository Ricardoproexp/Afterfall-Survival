// Builds every common texture once at start-up so walking into a new building
// or turning a corner never costs a frame (the main cause of stutter).
import { terrainTex, floorTexture, type FloorStyle } from "./tiles";
import { preloadHouses } from "./houses";
import { roofTexture, ROOF_STYLE, streetTexture, floorWear, type StreetKind } from "./roofs";
import { furnitureTex } from "./props";
import { humanTex } from "./people";
import { itemIcon } from "./items";

const FLOORS: FloorStyle[] = ["wood", "tile", "concrete", "carpet", "lino", "clinic"];
const STREETS: StreetKind[] = ["manhole", "drain", "pothole", "patch", "oil", "litter", "gum", "crack", "arrow", "stopbar", "weeds", "grate"];
const FURN: [string, number, number][] = [
  ["bed", 2, 1], ["fridge", 1, 1], ["cupboard", 1, 1], ["counter", 2, 1], ["stove", 1, 1],
  ["table", 2, 1], ["sofa", 2, 1], ["tv", 1, 1], ["bookshelf", 1, 1], ["shelf", 2, 1],
  ["crate", 1, 1], ["pallet", 1, 1], ["bench", 2, 1], ["desk", 2, 1], ["locker", 1, 1],
  ["rack", 2, 1], ["dresser", 1, 1], ["nightstand", 1, 1], ["wardrobe", 1, 1],
  ["cabinet", 1, 1], ["sink", 1, 1], ["toilet", 1, 1], ["medbed", 2, 1], ["register", 1, 1],
  ["machine", 1, 1], ["pew", 2, 1], ["altar", 2, 1], ["workbench", 2, 1], ["medstation", 2, 1],
  ["gunbench", 2, 1], ["mechanic", 2, 1],
];

let done = false;
export function prewarmArt() {
  if (done) return;
  done = true;
  try {
    preloadHouses();
    for (let t = 0; t < 14; t++) for (let v = 0; v < 4; v++) terrainTex(t, v, 0);
    for (let f = 0; f < 8; f++) terrainTex(6, f, f / 2.2);
    for (const s of FLOORS) for (let v = 0; v < 4; v++) floorTexture(s, v);
    const roofs = new Set(Object.values(ROOF_STYLE));
    for (const r of roofs) for (let v = 0; v < 4; v++) roofTexture(r, v);
    for (const k of STREETS) for (let f = 0; f < 3; f++) streetTexture(k, f);
    for (let f = 0; f < 3; f++) streetTexture("puddle", f);
    for (let v = 0; v < 4; v++) floorWear(v);
    for (const [k, tw, th] of FURN) for (let v = 0; v < 4; v++) furnitureTex(k, tw, th, v);
    // the player sprite, so the first frame has no work to do
    humanTex({ skin: "#c89a72", hair: "#2c2620", shirt: "#4a5b6b" }, 0, 0);
    for (const id of ["knife", "bat", "pistol", "water", "beans", "bandage", "ammo9", "plank"]) itemIcon(id);
  } catch (err) {
    console.warn("prewarm failed", err);
  }
}
