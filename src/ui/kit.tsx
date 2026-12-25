// Shared UI vocabulary: printed-form sheets, segmented gauges, stamps, tabs.
import type { CSSProperties, ReactNode } from "react";

export const FORMS: Record<string, string> = {
  inv: "FORM 04-B · INVENTÁRIO",
  map: "FORM 09-A · CARTA REGIONAL",
  group: "FORM 12-C · PESSOAL DO GRUPO",
  craft: "FORM 07-D · FABRICAÇÃO",
  build: "FORM 11-F · CONSTRUÇÃO",
  journal: "FORM 03-E · DIÁRIO DE BORDO",
  radio: "FORM 15-K · TRANSMISSÕES",
  settings: "FORM 01-A · DEFINIÇÕES",
  pause: "FORM 00-X · PAUSA",
  box: "FORM 05-M · ARMAZENAMENTO",
  loot: "FORM 06-L · VASILHAR",
  talk: "FORM 18-P · CONTATO",
  achievements: "FORM 21-Q · CONQUISTAS",
  credits: "FORM 22-R · CRÉDITOS",
  characters: "FORM 02-F · REGISTO",
};

export function Label({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`label text-ink/55 ${className}`}>{children}</div>;
}

export function Sheet({
  form, title, onClose, children, width = 560, footer,
}: {
  form: string; title: string; onClose: () => void; children: ReactNode; width?: number; footer?: ReactNode;
}) {
  return (
    <div className="pointer-events-auto absolute inset-0 z-40 flex justify-end bg-ink/45" onClick={onClose}>
      <aside
        className="paper grain drawer-in relative flex h-full flex-col border-l-2 border-ink shadow-[-18px_0_40px_rgba(0,0,0,.45)]"
        style={{ width: `min(${width}px, 100vw)`, paddingRight: "env(safe-area-inset-right)" }}
        onClick={(ev) => ev.stopPropagation()}
      >
        <header className="sheet-h flex items-start justify-between border-b-2 border-ink px-5 pt-4 pb-3">
          <div>
            <div className="mono text-[10px] tracking-[0.24em] text-oxide">{form}</div>
            <h2 className="sheet-t stencil mt-1 text-[30px] leading-none">{title}</h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="mt-1 flex h-9 w-9 items-center justify-center border border-ink text-lg leading-none transition hover:bg-ink hover:text-paper"
          >
            ×
          </button>
        </header>
        <div className="sheet-b scroll-thin flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <footer className="border-t border-ink/40 px-5 py-3">{footer}</footer>}
      </aside>
    </div>
  );
}

type BtnTone = "ink" | "amber" | "ghost" | "oxide" | "moss";
export function Btn({
  children, onClick, tone = "ghost", disabled, className = "", title,
}: {
  children: ReactNode; onClick?: () => void; tone?: BtnTone; disabled?: boolean; className?: string; title?: string;
}) {
  const tones: Record<BtnTone, string> = {
    ink: "bg-ink text-paper border-ink hover:bg-slate",
    amber: "bg-amber text-ink border-ink hover:bg-amber2 hover:text-paper",
    ghost: "bg-transparent text-ink border-ink/60 hover:bg-ink hover:text-paper",
    oxide: "bg-oxide text-paper border-ink hover:bg-oxide2",
    moss: "bg-moss text-paper border-ink hover:bg-ink",
  };
  return (
    <button
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`label border px-3 py-2 transition disabled:cursor-not-allowed disabled:opacity-35 ${tones[tone]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Row({ k, v, tone }: { k: string; v: ReactNode; tone?: string }) {
  return (
    <div className="flex items-baseline gap-2 border-b border-dotted border-ink/30 py-[5px]">
      <span className="label shrink-0 text-ink/60">{k}</span>
      <span className="h-[1px] flex-1" />
      <span className={`mono text-[13px] ${tone || "text-ink"}`}>{v}</span>
    </div>
  );
}

export function Meter({
  label, value, tone = "#14150F", segs = 16, showVal = true, unit = "",
}: { label: string; value: number; tone?: string; segs?: number; showVal?: boolean; unit?: string }) {
  const filled = Math.round((Math.max(0, Math.min(100, value)) / 100) * segs);
  return (
    <div className="flex items-center gap-2">
      <span className="label w-[64px] shrink-0 text-ink/60">{label}</span>
      <div className="flex flex-1 gap-[2px]">
        {Array.from({ length: segs }).map((_, i) => (
          <span
            key={i}
            className="h-[9px] flex-1 border border-ink/25"
            style={{ background: i < filled ? tone : "rgba(20,21,15,0.07)" }}
          />
        ))}
      </div>
      {showVal && <span className="mono w-[44px] text-right text-[11px] text-ink/70">{Math.round(value)}{unit}</span>}
    </div>
  );
}

export function Tabs({ items, value, onChange }: { items: { id: string; label: string }[]; value: string; onChange: (id: string) => void }) {
  return (
    <div className="-mx-1 mb-3 flex flex-wrap gap-1">
      {items.map((t) => (
        <button
          key={t.id}
          onClick={() => onChange(t.id)}
          className={`label border px-2.5 py-1.5 transition ${
            value === t.id ? "border-ink bg-ink text-paper" : "border-ink/40 text-ink/70 hover:border-ink hover:bg-ink/10"
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function Key({ children }: { children: ReactNode }) {
  return (
    <span className="mono inline-flex min-w-[20px] items-center justify-center border border-ink/70 bg-paper2 px-1 py-[1px] text-[10px] leading-4">
      {children}
    </span>
  );
}

export function Stamp({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`stamp px-2 py-0.5 text-[11px] font-bold ${className}`}>{children}</span>;
}

/* ------------------------------- ICONS ---------------------------------- */
const S = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const p: Record<string, ReactNode> = {
    inv: <><path {...S} d="M4 7h16v13H4z" /><path {...S} d="M8 7V5a4 4 0 0 1 8 0v2" /></>,
    map: <><path {...S} d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" /><path {...S} d="M9 4v14M15 6v14" /></>,
    group: <><circle {...S} cx="8" cy="8" r="3" /><circle {...S} cx="17" cy="9" r="2.4" /><path {...S} d="M3 19c0-3 2.5-5 5-5s5 2 5 5M14.5 19c.4-2 1.6-3.4 3.5-3.4S21 17 21 19" /></>,
    craft: <><path {...S} d="M4 20l7-7" /><path {...S} d="M13 11l3-3a4 4 0 1 0-5-4l3 3-2 2z" /><path {...S} d="M14 14l6 6" /></>,
    build: <><path {...S} d="M3 21h18" /><path {...S} d="M5 21V9l7-5 7 5v12" /><path {...S} d="M10 21v-6h4v6" /></>,
    journal: <><path {...S} d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z" /><path {...S} d="M9 8h7M9 12h7" /></>,
    radio: <><rect {...S} x="3" y="8" width="18" height="12" /><path {...S} d="M7 8l10-4" /><circle {...S} cx="8.5" cy="14" r="2.5" /><path {...S} d="M14 12h4M14 16h4" /></>,
    pause: <><path {...S} d="M9 5v14M15 5v14" /></>,
    sun: <><circle {...S} cx="12" cy="12" r="4" /><path {...S} d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" /></>,
    cloud: <><path {...S} d="M6 17h11a4 4 0 0 0 0-8 6 6 0 0 0-11.3 1.6A3.5 3.5 0 0 0 6 17z" /></>,
    rain: <><path {...S} d="M6 14h11a4 4 0 0 0 0-8 6 6 0 0 0-11.3 1.6A3.5 3.5 0 0 0 6 14z" /><path {...S} d="M8 18l-1 3M13 18l-1 3M18 18l-1 3" /></>,
    storm: <><path {...S} d="M6 13h11a4 4 0 0 0 0-8 6 6 0 0 0-11.3 1.6A3.5 3.5 0 0 0 6 13z" /><path {...S} d="M13 16l-3 4h4l-3 4" /></>,
    fog: <><path {...S} d="M4 9h16M4 13h16M6 17h12" /></>,
    gear: <><circle {...S} cx="12" cy="12" r="3.2" /><path {...S} d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" /></>,
    skull: <><path {...S} d="M5 11a7 7 0 1 1 14 0c0 3-2 4-2 6H7c0-2-2-3-2-6z" /><circle cx="9.5" cy="11" r="1.6" fill="currentColor" /><circle cx="14.5" cy="11" r="1.6" fill="currentColor" /><path {...S} d="M9 20h6" /></>,
    noise: <><path {...S} d="M4 10v4h3l4 4V6L7 10z" /><path {...S} d="M15 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" /></>,
    weight: <><path {...S} d="M6 8h12l2 12H4z" /><circle {...S} cx="12" cy="6" r="2.5" /></>,
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {p[name] || p.inv}
    </svg>
  );
}

export const WEATHER_ICON: Record<string, string> = {
  clear: "sun", clouds: "cloud", rain: "rain", storm: "storm", fog: "fog",
};

export function fmtTime(min: number) {
  const h = Math.floor(min / 60) % 24;
  const m = Math.floor(min % 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export const cssVar = (o: Record<string, string>) => o as CSSProperties;
