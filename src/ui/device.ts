// Device detection (touch vs keyboard+mouse), fullscreen and orientation helpers.
import { useCallback, useEffect, useState } from "react";

type AnyEl = HTMLElement & { webkitRequestFullscreen?: () => void };
type FsDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void };

const mq = (q: string) => typeof window !== "undefined" && !!window.matchMedia && window.matchMedia(q).matches;

/** True when the *primary* pointer is a finger (phones, tablets). */
export function primaryTouch(): boolean {
  if (typeof window === "undefined") return false;
  if (mq("(pointer: coarse)")) return true;
  const touchPoints = navigator.maxTouchPoints || 0;
  // no touchscreen at all → definitely mouse + keyboard
  if (touchPoints === 0 && !mq("(any-pointer: coarse)")) return false;
  if (touchPoints > 0) return true;
  return "ontouchstart" in window;
}

export const isIOS = () =>
  typeof navigator !== "undefined" &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

/**
 * Auto-detects the input scheme and keeps it up to date: the first real touch
 * switches to touch controls; a real mouse/keyboard (on devices whose primary
 * pointer is not a finger) switches back to keyboard + mouse.
 */
export function useDetectedTouch(): boolean {
  const [touch, setTouch] = useState<boolean>(primaryTouch);
  useEffect(() => {
    let lastTouch = 0;
    const onTouch = () => { lastTouch = Date.now(); setTouch(true); };
    const onMouse = (ev: MouseEvent) => {
      if (Date.now() - lastTouch < 1200) return; // emulated mouse events after a tap
      if (ev.movementX === 0 && ev.movementY === 0) return;
      if (mq("(pointer: coarse)")) return;
      setTouch(false);
    };
    const onKey = () => { if (!mq("(pointer: coarse)")) setTouch(false); };
    window.addEventListener("touchstart", onTouch, { passive: true });
    window.addEventListener("mousemove", onMouse, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("touchstart", onTouch);
      window.removeEventListener("mousemove", onMouse);
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  return touch;
}

/* ------------------------------- fullscreen ------------------------------- */
export function fsSupported(): boolean {
  const el = document.documentElement as AnyEl;
  return !!(el.requestFullscreen || el.webkitRequestFullscreen);
}
export function isFs(): boolean {
  const d = document as FsDoc;
  return !!(document.fullscreenElement || d.webkitFullscreenElement);
}
export async function enterFs() {
  const el = document.documentElement as AnyEl;
  try {
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: "hide" });
    else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
  } catch { /* user denied / unsupported */ }
  try {
    const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    await o?.lock?.("landscape");
  } catch { /* orientation lock is Android-only */ }
}
export async function exitFs() {
  const d = document as FsDoc;
  try {
    if (document.exitFullscreen) await document.exitFullscreen();
    else d.webkitExitFullscreen?.();
  } catch { /* noop */ }
  try { (screen.orientation as ScreenOrientation & { unlock?: () => void })?.unlock?.(); } catch { /* noop */ }
}

export function useFullscreen() {
  const [fs, setFs] = useState(isFs());
  useEffect(() => {
    const h = () => setFs(isFs());
    document.addEventListener("fullscreenchange", h);
    document.addEventListener("webkitfullscreenchange", h);
    return () => {
      document.removeEventListener("fullscreenchange", h);
      document.removeEventListener("webkitfullscreenchange", h);
    };
  }, []);
  const toggle = useCallback(() => { if (isFs()) void exitFs(); else void enterFs(); }, []);
  return { fs, supported: fsSupported(), toggle };
}

export function usePortrait(): boolean {
  const get = () => typeof window !== "undefined" && window.innerHeight > window.innerWidth * 1.05;
  const [p, setP] = useState(get);
  useEffect(() => {
    const h = () => setP(get());
    window.addEventListener("resize", h);
    window.addEventListener("orientationchange", h);
    return () => { window.removeEventListener("resize", h); window.removeEventListener("orientationchange", h); };
  }, []);
  return p;
}
