// Title screen + character creation.
import { useEffect, useMemo, useRef, useState } from "react";
import titleImg from "../assets/title.jpg";
import campImg from "../assets/camp.jpg";
import { Btn, Icon, Label, Stamp } from "./kit";
import { STAT_LABEL, TRAITS, TMAP } from "../game/data";
import { humanTex, type Dir } from "../game/art/people";
import { SettingsForm } from "./Panels";
import type { Stats } from "../game/types";

export interface SaveMeta { [slot: string]: { day: number; time: number; name: string; at: number; kills: number; difficulty: string } }

const SKINS = ["#f0d0b0", "#e0b48c", "#c89a72", "#a87c52", "#8d6244", "#5e4230"];
const HAIRS = ["#1a1a1a", "#2c2620", "#4a3a28", "#7a6a4a", "#a89a80", "#8a3a2a"];
const CLOTHS = ["#4a5b6b", "#5e6b45", "#7d5b3a", "#6b4a5b", "#3f4a3a", "#8a4a3a", "#2f3a44"];
const HAIR_STYLES = ["Curto", "Médio", "Rapado", "Coque", "Desgrenhado"];
const HATS = ["Nenhum", "Boné", "Gorro"];
const BEARDS = ["Nenhuma", "Barba cheia", "Barba por fazer", "Bigode"];

export function TitleScreen({
  meta, onNew, onContinue, onLoad, onSub,
}: {
  meta: SaveMeta;
  onNew: () => void;
  onContinue: () => void;
  onLoad: (slot: string) => void;
  onSub: (s: string) => void;
}) {
  const [sel, setSel] = useState(0);
  const slots = ["1", "2", "3", "auto"].filter((s) => meta[s]);
  const items: { id: string; label: string; sub?: string; fn: () => void; dis?: boolean }[] = [
    { id: "cont", label: "Continuar", sub: slots.length ? `Dia ${meta[slots[0]].day} · ${meta[slots[0]].name}` : "sem gravação", fn: onContinue, dis: !slots.length },
    { id: "new", label: "Novo Jogo", fn: onNew },
    { id: "load", label: "Carregar", sub: slots.length ? `${slots.length} espaço(s)` : "vazio", fn: () => onLoad(slots[0] || "1"), dis: !slots.length },
    { id: "chars", label: "Personagens", fn: () => onSub("characters") },
    { id: "set", label: "Definições", fn: () => onSub("settings") },
    { id: "ach", label: "Conquistas", fn: () => onSub("achievements") },
    { id: "cred", label: "Créditos", fn: () => onSub("credits") },
  ];

  return (
    <div className="relative h-full w-full overflow-hidden bg-night text-paper">
      <img src={titleImg} alt="" className="absolute inset-0 h-full w-full object-cover object-center opacity-90" />
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(11,14,20,.96)_0%,rgba(11,14,20,.86)_38%,rgba(11,14,20,.35)_70%,rgba(11,14,20,.6)_100%)]" />
      <div className="hazard absolute inset-x-0 top-0 h-[10px]" />
      <div className="hazard absolute inset-x-0 bottom-0 h-[6px] opacity-70" />

      <div className="scroll-thin relative flex h-full flex-col justify-between gap-6 overflow-y-auto px-6 py-7 sm:px-12 sm:py-9">
        <div className="flex items-start justify-between">
          <div className="mono max-w-[60%] text-[10px] tracking-[0.3em] text-amber [@media(max-height:520px)]:text-[9px]">
            REGIÃO 07 · DISTRITO DE VALE ESCURO · SINAL ABERTO
          </div>
          
        </div>

        <div className="max-w-[720px]">
          <div className="mb-3 flex items-center gap-3">
            <Stamp className="border-amber text-amber">Sobrevivência</Stamp>
            <span className="mono text-[11px] tracking-[0.22em] text-paper/60">MUNDO ABERTO · 2D</span>
          </div>
          <h1 className="stencil text-[clamp(44px,min(12vw,19vh),150px)] leading-[0.82] tracking-tight text-paper">
            AFTER<span className="text-amber">FALL</span>
          </h1>
          <p className="mt-3 max-w-[520px] border-l-2 border-amber pl-4 text-[15px] leading-snug text-paper/80 sm:text-[16px] [@media(max-height:520px)]:hidden">
            A cidade caiu há três semanas. Não há missão, não há roteiro — há fome, escuridão,
            um rádio a Chiado e uma porta que não aguenta muito tempo.
          </p>

          <nav className="mt-5 grid grid-cols-1 gap-x-8 [@media(max-height:520px)]:grid-cols-2">
            {items.map((it, i) => (
              <button
                key={it.id}
                disabled={it.dis}
                onMouseEnter={() => setSel(i)}
                onClick={it.fn}
                className={`group flex items-center gap-4 border-b border-paper/15 py-1.5 text-left transition disabled:opacity-30 sm:py-2 ${
                  sel === i ? "pl-3" : "pl-0"
                }`}
                style={{ transitionDuration: "140ms" }}
              >
                <span className={`mono w-7 text-[11px] ${sel === i ? "text-amber" : "text-paper/40"}`}>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span
                  className={`stencil text-[22px] leading-none transition-colors sm:text-[27px] ${
                    sel === i ? "text-amber" : "text-paper"
                  }`}
                >
                  {it.label}
                </span>
                {it.sub && <span className="mono ml-auto text-[11px] text-paper/45">{it.sub}</span>}
                <span className={`h-[2px] w-8 bg-amber transition-opacity ${sel === i ? "opacity-100" : "opacity-0"}`} />
              </button>
            ))}
          </nav>
        </div>

        <div className="mono flex flex-wrap items-center gap-x-6 gap-y-1 text-[10px] tracking-[0.18em] text-paper/45">
          <span>WASD MOVER</span><span>SHIFT CORRER</span><span>E INTERAGIR</span>
          <span>R RECARREGAR</span><span>TAB INVENTÁRIO</span><span>M MAPA</span>
          <span>C GRUPO</span><span>B CONSTRUIR</span><span>ESC PAUSA</span>
        </div>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------- SUB SCREENS */
export function SubScreen({ kind, meta, onBack, onSettings, settings, setSettings }: {
  kind: string;
  meta: SaveMeta;
  onBack: () => void;
  onSettings?: boolean;
  settings: Record<string, unknown>;
  setSettings: (s: Record<string, unknown>) => void;
}) {
  const titles: Record<string, string> = {
    characters: "Personagens", settings: "Definições", achievements: "Conquistas", credits: "Créditos",
  };
  const list = Object.entries(meta);
  return (
    <div className="paper grain relative h-full w-full overflow-y-auto text-ink">
      <div className="hazard absolute inset-x-0 top-0 h-[8px]" />
      <div className="mx-auto max-w-[860px] px-6 pt-14 pb-16">
        <div className="mono text-[10px] tracking-[0.24em] text-oxide">{kind === "settings" ? "FORM 01-A" : "FORM 02-F"}</div>
        <div className="flex items-end justify-between border-b-2 border-ink pb-3">
          <h1 className="stencil text-[46px] leading-none">{titles[kind] || kind}</h1>
          <Btn onClick={onBack} tone="ink">← Voltar</Btn>
        </div>

        {kind === "characters" && (
          <div className="mt-6 space-y-3">
            {list.length === 0 && (
              <div className="border border-dashed border-ink/40 p-8 text-center">
                <div className="stencil text-[22px]">Nenhum registo</div>
                <p className="mono mt-2 text-[12px] text-ink/60">Cria um personagem para começar a sobreviver.</p>
              </div>
            )}
            {list.map(([slot, m]) => (
              <div key={slot} className="flex items-center gap-4 border border-ink/50 bg-paper2/50 px-4 py-3">
                <div className="stencil text-[24px]">{m.name}</div>
                <div className="mono text-[12px] text-ink/70">DIA {m.day} · {String(Math.floor(m.time / 60)).padStart(2, "0")}:{String(Math.floor(m.time % 60)).padStart(2, "0")} · {m.kills} ABATES</div>
                <div className="mono ml-auto text-[11px] uppercase tracking-widest text-oxide">{m.difficulty}</div>
              </div>
            ))}
          </div>
        )}

        {kind === "achievements" && (
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {([
              ["Primeiro dia", "Sobreviver 24 horas", true],
              ["Limpo", "25 abates", (meta["1"]?.kills || 0) >= 25],
              ["Comandante", "Recrutar 3 sobreviventes", false],
              ["Arquiteto", "Construir 10 estruturas", false],
              ["Rodas", "Conduzir 5 km", false],
              ["Rádio Viva", "Ouvir 10 transmissões", false],
            ] as [string, string, boolean][]).map(([t, d, got]) => (
              <div key={t} className={`border p-4 ${got ? "border-ink bg-amber/25" : "border-ink/35 opacity-60"}`}>
                <div className="flex items-center justify-between">
                  <div className="stencil text-[20px]">{t}</div>
                  <span className="mono text-[10px] tracking-widest">{got ? "CONCLUÍDA" : "POR FAZER"}</span>
                </div>
                <div className="mono mt-1 text-[12px] text-ink/70">{d}</div>
              </div>
            ))}
          </div>
        )}

        {kind === "credits" && (
          <div className="mt-6 space-y-4 text-[15px] leading-relaxed">
            <p><strong>AFTERFALL</strong> — sobrevivência zombie em mundo aberto, 2D, jogável no navegador.</p>
            <p className="text-ink/75">Design, código, mundo procedural, interfaces e conteúdo originais. Referência visual: manuais de defesa civil dos anos 70 e a legibilidade de sprites top-down dos jogos de sobrevivência.</p>
            <div className="mono border border-ink/40 p-4 text-[12px] leading-geralt">
              <div>MUNDO · geração procedural de 240×240 tiles, 20+ tipologias de edifício</div>
              <div>IA · A* por tiles, visão por cone, audição por ruído, hordas</div>
              <div>SISTEMAS · necessidades, ferimentos, infecção, construção, veículos, facções</div>
            </div>
            <div className="border border-ink/40 p-4">
              <Label className="mb-1">Áudio</Label>
              <p className="text-[13px] leading-snug text-ink/80">
                Efeitos sonoros e loops de ambiente do pack gratuito <strong>SpritePilot — Free Sound
                Effects for Games</strong>, licenciados em <strong>CC0 1.0</strong> (uso comercial livre,
                sem obrigação de crédito). Foram cortados, normalizados e re-codificados para o jogo.
                Tiros, portas, buzina e o resto do áudio continuam a ser sintetizados em tempo real com WebAudio.
              </p>
            </div>
            <p className="mono text-[11px] tracking-widest text-ink/50">CC0 · SEM DADOS EXTERNOS · MUNDO GERADO LOCALMENTE</p>
          </div>
        )}

        {kind === "settings" && onSettings && <div className="mt-6"><SettingsForm s={settings} set={setSettings} /></div>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ CREATOR */
export interface CharCfg {
  name: string; gender: string; skin: string; hair: string; cloth: string;
  hairStyle: string; beard: string; hat: string; glasses: boolean; traits: string[]; stats: Stats; difficulty: string;
}

export function Creator({ onStart, onBack, difficulty, setDifficulty }: {
  onStart: (c: CharCfg) => void; onBack: () => void; difficulty: string; setDifficulty: (d: string) => void;
}) {
  const [tab, setTab] = useState("ident");
  const [name, setName] = useState("Rui Sequeira");
  const [gender, setGender] = useState("Masculino");
  const [skin, setSkin] = useState(SKINS[1]);
  const [hair, setHair] = useState(HAIRS[1]);
  const [cloth, setCloth] = useState(CLOTHS[0]);
  const [hairStyle, setHairStyle] = useState(HAIRS.length ? "Curto" : "");
  const [beard, setBeard] = useState("Nenhuma");
  const [hat, setHat] = useState("Nenhum");
  const [glasses, setGlasses] = useState(false);
  const [pts, setPts] = useState(60);
  const [stats, setStats] = useState<Stats>(() => {
    const s = {} as Stats;
    (Object.keys(STAT_LABEL) as (keyof Stats)[]).forEach((k) => (s[k] = 25));
    return s;
  });
  const [traits, setTraits] = useState<string[]>(["corajoso", "medroso"].slice(0, 1));

  const traitPts = useMemo(() => traits.reduce((s, t) => s + (TMAP[t]?.pts || 0), 0), [traits]);
  const spent = (Object.values(stats) as number[]).reduce((a, b) => a + (b - 25), 0);

  const bump = (k: keyof Stats, d: number) => {
    const cur = stats[k];
    const next = cur + d;
    if (next < 5 || next > 75) return;
    if (d > 0 && pts - 1 < 0) return;
    setStats({ ...stats, [k]: next });
    setPts((p) => p - d);
  };

  const toggleTrait = (id: string) => {
    setTraits((t) => (t.includes(id) ? t.filter((x) => x !== id) : t.length >= 4 ? t : [...t, id]));
  };

  const preview = { skin, hair, cloth, hairStyle, beard, gender, name, hat, glasses };

  return (
    <div className="paper grain relative flex h-full w-full flex-col overflow-hidden text-ink">
      <div className="hazard absolute inset-x-0 top-0 z-10 h-[8px]" />
      <header className="flex items-center justify-between border-b-2 border-ink px-6 pt-6 pb-3">
        <div>
          <div className="mono text-[10px] tracking-[0.24em] text-oxide">FORM 02-F · REGISTO DE SOBREVIVENTE</div>
          <h1 className="stencil text-[38px] leading-none">Criação de Personagem</h1>
        </div>
        <div className="flex gap-2">
          <Btn onClick={onBack} tone="ghost">← Voltar</Btn>
          <Btn onClick={() => onStart({ name, gender, skin, hair, cloth, hairStyle, beard, hat, glasses, traits, stats, difficulty })} tone="amber">
            Começar a sobreviver →
          </Btn>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* preview */}
        <div className="relative hidden w-[300px] shrink-0 border-r-2 border-ink bg-[#20241d] lg:block">
          <img src={campImg} alt="" className="absolute inset-0 h-full w-full object-cover opacity-35" />
          <div className="absolute inset-0 bg-gradient-to-b from-[#14150f]/40 to-[#14150f]/85" />
          <div className="relative flex h-full flex-col items-center justify-end p-6">
            <PixelPreview {...preview} scale={5} />
            <div className="mt-5 w-full border border-paper/25 bg-ink/70 p-3 text-paper">
              <div className="stencil text-[22px] leading-none">{name || "SEM NOME"}</div>
              <div className="mono mt-1 text-[11px] tracking-widest text-amber">{gender.toUpperCase()} · {traits.length} TRAÇOS</div>
              <div className="mono mt-2 text-[11px] text-paper/70">
                PONTOS {pts} · ATRIBUTOS {spent} · TRAÇOS {traitPts}
              </div>
            </div>
          </div>
        </div>

        {/* form */}
        <div className="scroll-thin min-w-0 flex-1 overflow-y-auto px-6 py-5">
          <div className="mb-4 flex flex-wrap gap-1">
            {[["ident", "Identidade"], ["attr", "Atributos"], ["tr", "Traços"], ["dif", "Dificuldade"]].map(([id, lb]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`label border px-3 py-2 ${tab === id ? "border-ink bg-ink text-paper" : "border-ink/40 hover:bg-ink/10"}`}
              >
                {lb}
              </button>
            ))}
          </div>

          {tab === "ident" && (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <Label>Nome</Label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mono mt-1 w-full border border-ink/60 bg-paper2 px-3 py-2 text-[15px] outline-none focus:border-ink"
                  />
                </label>
                <label className="block">
                  <Label>Aparência</Label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="mono mt-1 w-full border border-ink/60 bg-paper2 px-3 py-2 text-[15px] outline-none"
                  >
                    <option>Masculino</option>
                    <option>Feminino</option>
                    <option>Neutro</option>
                  </select>
                </label>
              </div>
              <SwatchRow label="Tom de pele" colors={SKINS} value={skin} onChange={setSkin} />
              <SwatchRow label="Cabelo" colors={HAIRS} value={hair} onChange={setHair} />
              <SwatchRow label="Roupa" colors={CLOTHS} value={cloth} onChange={setCloth} />
              <div className="grid gap-4 sm:grid-cols-2">
                <label>
                  <Label>Penteado</Label>
                  <select value={hairStyle} onChange={(e) => setHairStyle(e.target.value)} className="mono mt-1 w-full border border-ink/60 bg-paper2 px-3 py-2 text-[14px]">
                    {HAIR_STYLES.map((h) => <option key={h}>{h}</option>)}
                  </select>
                </label>
                <label>
                  <Label>Barba</Label>
                  <select value={beard} onChange={(e) => setBeard(e.target.value)} className="mono mt-1 w-full border border-ink/60 bg-paper2 px-3 py-2 text-[14px]">
                    {BEARDS.map((h) => <option key={h}>{h}</option>)}
                  </select>
                </label>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label>
                  <Label>Chapéu</Label>
                  <select value={hat} onChange={(e) => setHat(e.target.value)} className="mono mt-1 w-full border border-ink/60 bg-paper2 px-3 py-2 text-[14px]">
                    {HATS.map((h) => <option key={h}>{h}</option>)}
                  </select>
                </label>
                <div>
                  <Label>Óculos</Label>
                  <button onClick={() => setGlasses(!glasses)} className={`label mt-1 w-full border px-3 py-[11px] ${glasses ? "border-ink bg-ink text-paper" : "border-ink/60"}`}>
                    {glasses ? "Com óculos" : "Sem óculos"}
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-4 border border-ink/30 bg-ink/90 p-3 text-paper lg:hidden">
                <PixelPreview {...preview} scale={3} />
                <p className="mono text-[11px] leading-relaxed text-paper/75">Toca no boneco para o rodar. Roupa, cabelo, mochila e colete aparecem no mundo.</p>
              </div>
              <p className="mono hidden border-l-2 border-oxide pl-3 text-[12px] leading-relaxed text-ink/70 lg:block">
                A roupa, o cabelo, a mochila e o colete são desenhados sobre o personagem no mundo.
              </p>
            </div>
          )}

          {tab === "attr" && (
            <div>
              <div className="mb-3 flex items-center justify-between border-b border-ink/40 pb-2">
                <Label>Pontos restantes</Label>
                <div className="mono text-[26px] leading-none">{pts}</div>
              </div>
              <div className="space-y-1">
                {(Object.keys(STAT_LABEL) as (keyof Stats)[]).map((k) => (
                  <div key={k} className="flex items-center gap-3 border-b border-dotted border-ink/30 py-1.5">
                    <span className="label w-[150px] shrink-0 text-ink/70">{STAT_LABEL[k]}</span>
                    <div className="flex flex-1 gap-[2px]">
                      {Array.from({ length: 25 }).map((_, i) => (
                        <span key={i} className="h-[10px] flex-1 border border-ink/20" style={{ background: i < Math.round(stats[k] / 4) ? "#14150F" : "rgba(20,21,15,.06)" }} />
                      ))}
                    </div>
                    <span className="mono w-[34px] text-right text-[13px]">{stats[k]}</span>
                    <span className="flex gap-1">
                      <button onClick={() => bump(k, -1)} className="mono h-6 w-6 border border-ink/60 leading-none hover:bg-ink hover:text-paper">−</button>
                      <button onClick={() => bump(k, 1)} className="mono h-6 w-6 border border-ink/60 leading-none hover:bg-ink hover:text-paper">+</button>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "tr" && (
            <div>
              <div className="mb-3 flex items-center justify-between border-b border-ink/40 pb-2">
                <Label>Traços escolhidos</Label>
                <div className="mono text-[13px]">{traits.length}/4 · saldo {traitPts}</div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {TRAITS.map((t) => {
                  const on = traits.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      onClick={() => toggleTrait(t.id)}
                      className={`border p-3 text-left transition ${on ? (t.pos ? "border-ink bg-moss/25" : "border-ink bg-oxide/20") : "border-ink/35 hover:border-ink"}`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="stencil text-[17px]">{t.name}</span>
                        <span className={`mono text-[12px] ${t.pts > 0 ? "text-moss" : "text-oxide"}`}>
                          {t.pts > 0 ? `+${t.pts}` : t.pts}
                        </span>
                      </div>
                      <div className="mt-1 text-[13px] leading-snug text-ink/75">{t.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tab === "dif" && (
            <div className="space-y-2">
              {[
                ["facil", "Fácil", "Menos mortos, mais comida. Para conhecer o mapa."],
                ["normal", "Normal", "O equilíbrio pretendido. Cada decisão conta."],
                ["dificil", "Difícil", "Recursos escassos, dano elevado, eventos frequentes."],
                ["pesadelo", "Pesadelo", "Sem segunda hipótese. Morte permanente."],
              ].map(([id, t, d]) => (
                <button
                  key={id}
                  onClick={() => setDifficulty(id)}
                  className={`flex w-full items-center gap-4 border p-4 text-left ${difficulty === id ? "border-ink bg-amber/25" : "border-ink/35 hover:border-ink"}`}
                >
                  <span className="stencil text-[24px]">{t}</span>
                  <span className="text-[14px] text-ink/75">{d}</span>
                  {difficulty === id && <span className="mono ml-auto text-[11px] tracking-widest text-oxide">SELEÇÃO</span>}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SwatchRow({ label, colors, value, onChange }: { label: string; colors: string[]; value: string; onChange: (c: string) => void }) {
  return (
    <div>
      <Label>{label}</Label>
      <div className="mt-1 flex flex-wrap gap-2">
        {colors.map((c) => (
          <button
            key={c}
            onClick={() => onChange(c)}
            aria-label={c}
            className={`h-8 w-8 border-2 transition ${value === c ? "border-ink scale-110" : "border-ink/30"}`}
            style={{ background: c }}
          />
        ))}
      </div>
    </div>
  );
}

function PixelPreview({ skin, hair, cloth, hairStyle, beard, gender, name, hat, glasses, scale = 5 }: {
  skin: string; hair: string; cloth: string; hairStyle: string; beard: string; gender: string; name: string; hat: string; glasses: boolean; scale?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [frame, setFrame] = useState(0);
  const [dir, setDir] = useState<Dir>(0);
  useEffect(() => { const id = window.setInterval(() => setFrame((f) => (f + 1) & 3), 190); return () => window.clearInterval(id); }, []);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const g = cv.getContext("2d");
    if (!g) return;
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, 64, 64);
    g.fillStyle = "rgba(0,0,0,.35)";
    g.beginPath(); g.ellipse(32, 56, 15, 5, 0, 0, 6.28); g.fill();
    g.drawImage(humanTex({ skin, hair, shirt: cloth, style: hairStyle, beard, female: gender === "Feminino", hat, glasses, backpack: true }, dir, frame), 0, 0);
  }, [skin, hair, cloth, hairStyle, beard, gender, hat, glasses, dir, frame]);
  return (
    <button onClick={() => setDir(((dir + 1) % 4) as Dir)} title="Rodar" aria-label={`Pré-visualização de ${name}`} className="block">
      <canvas ref={ref} width={64} height={64} style={{ width: 64 * scale, height: 64 * scale, imageRendering: "pixelated" }} />
    </button>
  );
}

export { Icon };
