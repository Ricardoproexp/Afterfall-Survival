// Fullscreen toggle. Works everywhere the Fullscreen API exists (desktop, Android,
// iPad); on iPhone Safari — which only allows it for video — it explains the
// "Add to Home Screen" route instead of failing silently.
import { useState } from "react";
import { isIOS, useFullscreen } from "./device";

export function FsIcon({ on, size = 18 }: { on: boolean; size?: number }) {
  const s = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {on ? (
        <path {...s} d="M9 4v4a1 1 0 0 1-1 1H4M15 4v4a1 1 0 0 0 1 1h4M9 20v-4a1 1 0 0 0-1-1H4M15 20v-4a1 1 0 0 1 1-1h4" />
      ) : (
        <path {...s} d="M4 9V5a1 1 0 0 1 1-1h4M20 9V5a1 1 0 0 0-1-1h-4M4 15v4a1 1 0 0 0 1 1h4M20 15v4a1 1 0 0 1-1 1h-4" />
      )}
    </svg>
  );
}

export function FullscreenButton({
  className = "", label = false, dark = false, size = 18,
}: { className?: string; label?: boolean; dark?: boolean; size?: number }) {
  const { fs, supported, toggle } = useFullscreen();
  const [tip, setTip] = useState(false);
  const click = () => {
    if (supported) toggle();
    else setTip((t) => !t);
  };
  return (
    <span className="relative inline-block">
      <button
        onClick={click}
        title={fs ? "Sair do ecrã inteiro" : "Ecrã inteiro"}
        aria-label={fs ? "Sair do ecrã inteiro" : "Ecrã inteiro"}
        className={`flex items-center justify-center gap-2 border-2 transition ${
          dark ? "border-paper/60 bg-ink/70 text-paper hover:bg-amber hover:text-ink" : "paper border-ink text-ink hover:bg-ink hover:text-paper"
        } ${label ? "px-3 py-2" : "h-10 w-10"} ${className}`}
      >
        <FsIcon on={fs} size={size} />
        {label && <span className="label">{fs ? "Sair do ecrã inteiro" : "Ecrã inteiro"}</span>}
      </button>
      {tip && (
        <div
          className="paper absolute right-0 top-[calc(100%+6px)] z-[80] w-[250px] border-2 border-ink p-3 text-left shadow-[4px_4px_0_rgba(0,0,0,.4)]"
          onClick={() => setTip(false)}
        >
          <div className="label mb-1 text-oxide">{isIOS() ? "iPhone / iPad" : "Ecrã inteiro indisponível"}</div>
          <p className="text-[13px] leading-snug">
            {isIOS()
              ? "O Safari não deixa páginas web ocuparem o ecrã todo. Toca em Partilhar → “Adicionar ao ecrã principal” e abre o jogo a partir do ícone: fica sem barras e em modo horizontal."
              : "Este navegador não permite ecrã inteiro. Experimenta o Chrome ou o Firefox, ou usa F11."}
          </p>
        </div>
      )}
    </span>
  );
}
