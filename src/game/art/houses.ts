// House sprites: the user's own pixel-art assets, cropped from the sprite sheet.
// Imported as data URIs by Vite so they inline into the single-file build.

import h0 from "../../assets/houses/house_0.png";
import h1 from "../../assets/houses/house_1.png";
import h2 from "../../assets/houses/house_2.png";
import h3 from "../../assets/houses/house_3.png";
import h4 from "../../assets/houses/house_4.png";
import h5 from "../../assets/houses/house_5.png";
import h6 from "../../assets/houses/house_6.png";
import h7 from "../../assets/houses/house_7.png";
import h8 from "../../assets/houses/house_8.png";
import h9 from "../../assets/houses/house_9.png";
import h10 from "../../assets/houses/house_10.png";
import h11 from "../../assets/houses/house_11.png";

const URLS = [h0, h1, h2, h3, h4, h5, h6, h7, h8, h9, h10, h11];
const cache: (HTMLImageElement | null)[] = new Array(12).fill(null);
let loaded = 0;

// Pre-load all house images at startup
export function preloadHouses() {
  for (let i = 0; i < URLS.length; i++) {
    if (cache[i]) continue;
    const img = new Image();
    img.src = URLS[i];
    img.onload = () => { loaded++; };
    cache[i] = img;
  }
}

/** Returns the house image for a given hash (0–11). May return null if not loaded yet. */
export function getHouseSprite(hash: number): HTMLImageElement | null {
  const idx = ((hash >>> 0) % 12);
  if (!cache[idx]) preloadHouses();
  const img = cache[idx];
  return img && img.complete ? img : null;
}

export function housesReady(): boolean { return loaded >= 12; }
