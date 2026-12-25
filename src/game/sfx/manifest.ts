// Bundled sound effects (CC0, from SpritePilot's free game SFX pack).
// Vite inlines these as data URIs, so the single-file build carries them.
import shot from "../../assets/sfx/shot.mp3";
import shotHeavy from "../../assets/sfx/shot_heavy.mp3";
import explosion from "../../assets/sfx/explosion.mp3";
import glass from "../../assets/sfx/glass.mp3";
import brk from "../../assets/sfx/break.mp3";
import kill from "../../assets/sfx/kill.mp3";
import reload from "../../assets/sfx/reload.mp3";
import hit from "../../assets/sfx/hit.mp3";
import swing from "../../assets/sfx/swing.mp3";
import growl from "../../assets/sfx/growl.mp3";
import groan from "../../assets/sfx/groan.mp3";
import step from "../../assets/sfx/step.mp3";
import ui from "../../assets/sfx/ui.mp3";
import confirm from "../../assets/sfx/confirm.mp3";
import rain from "../../assets/sfx/rain.mp3";
import wind from "../../assets/sfx/wind.mp3";

export const SFX_URLS: Record<string, string> = {
  shot, shot_heavy: shotHeavy, explosion, glass, brk, kill, reload, hit, swing,
  growl, groan, step, ui, confirm, rain, wind,
};

/** Sounds that loop forever (ambience). */
export const SFX_LOOPS = ["rain", "wind"];
