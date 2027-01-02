import React, { createContext, useContext } from "react";
import { AbsoluteFill, Easing, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

// The house style: an editorial chart page, the grammar of the FT's data graphics.
// Paper, a short bar on top, a title whose coloured words are the legend, the units under it,
// the source at the foot. A scene draws only its content: the paper and the bar belong to the
// whole clip, so a transition fades the content and the page stays put.

// ---- palettes ----------------------------------------------------------------------------
// The same roles in each. a and b are the two series a story compares (a: the subject or the
// newer thing, b: the baseline); third is a third series; code is quoted program text.
// Contrast on bg, measured: text ≥ 4.5:1 everywhere; series colours ≥ 3:1 (they are used at
// 26 px and up, bold, which WCAG counts as large text).
export type Palette = { bg: string; ink: string; grey: string; grid: string; axis: string; a: string; b: string; third: string; neutral: string; code: string; bar: string };
export const PALETTES = {
  // FT-like paper (the default): a blue 4.1, b claret 5.2, grey 5.6
  ft: { bg: "#FFF1E5", ink: "#33302E", grey: "#66605C", grid: "#E6D6C8", axis: "#BDAFA3", a: "#0D7AC4", b: "#CC0A3B", third: "#5E3A8C", neutral: "#8C8279", code: "#4A4542", bar: "#33302E" },
  // a paper of its own: oat, sea blue and terracotta; a 4.9, b 4.4, grey 5.9
  oat: { bg: "#F3EEE6", ink: "#1F1D1A", grey: "#5F5A53", grid: "#E2DACD", axis: "#B9AF9F", a: "#1D6F8A", b: "#C1461F", third: "#6B4E9B", neutral: "#8F877C", code: "#3F3A34", bar: "#1F1D1A" },
  // Rosé Pine, dark (the terminal theme): a 10.4, b 6.1, grey 5.5
  pine: { bg: "#191724", ink: "#E0DEF4", grey: "#908CAA", grid: "#26233A", axis: "#403D52", a: "#9CCFD8", b: "#EB6F92", third: "#C4A7E7", neutral: "#6E6A86", code: "#908CAA", bar: "#E0DEF4" },
  // Rosé Pine Dawn, light; soft and weak: grey 4.0, b 3.8, third 3.5. Big text only.
  dawn: { bg: "#FAF4ED", ink: "#464261", grey: "#797593", grid: "#E8DFD7", axis: "#CECACD", a: "#286983", b: "#B4637A", third: "#907AA9", neutral: "#9893A5", code: "#575279", bar: "#575279" },
} satisfies Record<string, Palette>;
export type PaletteName = keyof typeof PALETTES;

// The palette in use. Root sets it from the composition's props before a frame renders
// (every frame of one render uses one palette), so components read plain C.x.
export const C: Palette = { ...PALETTES.ft };
export const setPalette = (name: string) => Object.assign(C, PALETTES[(name in PALETTES ? name : "ft") as PaletteName]);

// A colour mixed with the paper: k = 0 the colour, 1 the paper. Solid, so lines do not show through.
export const tint = (c: string, k: number) => {
  const h = (x: string, i: number) => parseInt(x.slice(1 + 2 * i, 3 + 2 * i), 16);
  const m = (i: number) => Math.round(h(c, i) * (1 - k) + h(C.bg, i) * k).toString(16).padStart(2, "0");
  return `#${m(0)}${m(1)}${m(2)}`;
};

// ---- type --------------------------------------------------------------------------------
// Avenir Next is a macOS system font with Cyrillic in its regular, medium and demi bold
// (600) weights; JetBrains Mono is bundled (public/fonts) for quoted program text.
export const SANS = "'Avenir Next', 'Helvetica Neue', sans-serif";
export const MONO = "'JetBrains Mono', Menlo, monospace";
export const FontFaces: React.FC = () => (
  <style>{`
@font-face { font-family: 'JetBrains Mono'; font-weight: 400; src: url('${staticFile("fonts/JetBrainsMono-Regular.ttf")}'); }
@font-face { font-family: 'JetBrains Mono'; font-weight: 700; src: url('${staticFile("fonts/JetBrainsMono-Bold.ttf")}'); }
`}</style>
);

// ---- language ----------------------------------------------------------------------------
// One composition per language: Post-ru (Telegram), Post-en (LinkedIn). In a scene,
// const t = useText(); t("по-русски", "in English").
export type Lang = "ru" | "en";
export const LangContext = createContext<Lang>("ru");
export const useLang = () => useContext(LangContext);
export const useText = () => {
  const lang = useLang();
  return <T,>(ru: T, en: T): T => (lang === "ru" ? ru : en);
};
// Numbers the way each language writes them: 7,6, 8214 and 14 229 in Russian; 7.6, 8,214 and 14,229 in English.
export const useNum = () => {
  const lang = useLang();
  return (v: number, digits?: number) => {
    const s = digits === undefined ? String(v) : v.toFixed(digits);
    if (lang === "ru") {
      const [i, f] = s.split(".");
      // four digits stay whole (8214), five and more are grouped by a no-break space (14 229)
      return (i.replace("-", "").length > 4 ? i.replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0") : i) + (f ? `,${f}` : "");
    }
    const [i, f] = s.split(".");
    return i.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (f ? `.${f}` : "");
  };
};
// Percent: «10 %» in Russian (a space), «10%» in English.
export const usePct = () => {
  const lang = useLang();
  const num = useNum();
  return (v: number, digits?: number) => `${num(v, digits)}${lang === "ru" ? "\u00a0%" : "%"}`;
};

// ---- time --------------------------------------------------------------------------------
export const useT = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return f / fps;
};
export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const ease = Easing.bezier(0.22, 1, 0.36, 1);
// 0..1 from `at` seconds over `dur` seconds, eased: for things that travel and land
export const prog = (t: number, at: number, dur: number) => interpolate(t, [at, at + dur], [0, 1], { ...clamp, easing: ease });
// 0..1 at an even pace: for a counter that must keep step with what it measures
export const lin = (t: number, at: number, dur: number) => interpolate(t, [at, at + dur], [0, 1], clamp);

// ---- page --------------------------------------------------------------------------------
export const Paper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill style={{ background: C.bg }}>
    <FontFaces />
    <div style={{ position: "absolute", left: 72, top: 56, width: 96, height: 10, background: C.bar }} />
    {children}
  </AbsoluteFill>
);

// Words over a full 3D shot (shot.tsx): light ink, since such films are dark. A bright film: inks={C}.
export const STAGE = { ink: "#FBF4E4", grey: "#AEBACB" };
type Stage = { stage?: React.ReactNode; inks?: { ink: string; grey: string } };
// The shot hides the paper with its bar: draw the bar again over it.
const Under: React.FC<{ stage?: React.ReactNode; ink: string }> = ({ stage, ink }) =>
  stage ? (
    <>
      {stage}
      <div style={{ position: "absolute", left: 72, top: 56, width: 96, height: 10, background: ink }} />
    </>
  ) : null;

// A scene's frame: the title states the finding (coloured words are the legend), the sub gives
// the units, the source sits at the foot. Content goes between, from about y = 340 to 950.
export const Frame: React.FC<{ title: React.ReactNode; sub?: React.ReactNode; source?: string; children?: React.ReactNode } & Stage> = ({ title, sub, source, children, stage, inks = stage ? STAGE : C }) => (
  <AbsoluteFill style={{ fontFamily: SANS, color: inks.ink }}>
    <Under stage={stage} ink={inks.ink} />
    <div style={{ position: "absolute", left: 72, top: 88, width: 936 }}>
      <div data-role="title" style={{ fontSize: 52, lineHeight: 1.16 }}>{title}</div>
      {sub ? <div data-role="sub" style={{ marginTop: 14, fontSize: 30, lineHeight: 1.35, color: inks.grey }}>{sub}</div> : null}
    </div>
    {children}
    {source ? (
      <div data-check-skip="" data-role="source" style={{ position: "absolute", left: 72, top: 984, width: 936, fontSize: 23, lineHeight: 1.3, color: inks.grey }}>
        {source}
      </div>
    ) : null}
  </AbsoluteFill>
);

// The cover: the clip's first scene, and frame 0 is the preview in the feed. The topic in the
// author's words (no finding, no number needed), a sub with what the clip covers, one picture of
// the subject drawn from real material (children: content from about y = 440 to 920) and where
// that material comes from at the foot. check.mjs fails a clip whose frame 0 is not a Cover.
export const Cover: React.FC<{ title: React.ReactNode; sub?: React.ReactNode; source: string; children?: React.ReactNode } & Stage> = ({ title, sub, source, children, stage, inks = stage ? STAGE : C }) => (
  <AbsoluteFill data-cover="" style={{ fontFamily: SANS, color: inks.ink }}>
    <Under stage={stage} ink={inks.ink} />
    <div style={{ position: "absolute", left: 72, top: 96, width: 936 }}>
      <div data-role="title" style={{ fontSize: 62, lineHeight: 1.12, fontWeight: 600 }}>{title}</div>
      {sub ? <div data-role="sub" style={{ marginTop: 22, fontSize: 32, lineHeight: 1.35, color: inks.grey }}>{sub}</div> : null}
    </div>
    {children}
    <div data-check-skip="" data-role="source" style={{ position: "absolute", left: 72, top: 984, width: 936, fontSize: 23, lineHeight: 1.3, color: inks.grey }}>
      {source}
    </div>
  </AbsoluteFill>
);

// A coloured word in a title: the legend of the chart under it.
export const W: React.FC<{ c: string; children: React.ReactNode }> = ({ c, children }) => <span style={{ color: c, fontWeight: 600 }}>{children}</span>;
// An underlined coloured word in a sub line: a legend for a series named in the units.
export const U: React.FC<{ c: string; children: React.ReactNode }> = ({ c, children }) => (
  <span style={{ color: c, fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 6, textDecorationThickness: 3 }}>{children}</span>
);

// SVG text in the house font (mono: JetBrains Mono, for program text). tick marks an axis label (the check allows it 22 px and does not
// compare its numbers with the post); skip marks text whose numbers are not claims (a version).
export const Txt: React.FC<{ x: number; y: number; size?: number; c?: string; w?: number; a?: "start" | "middle" | "end"; o?: number; mono?: boolean; tick?: boolean; skip?: boolean; children: React.ReactNode }> = ({
  x,
  y,
  size = 28,
  c,
  w = 400,
  a = "start",
  o = 1,
  mono,
  tick,
  skip,
  children,
}) => (
  <text x={x} y={y} fontSize={size} fill={c ?? C.ink} fontWeight={w} textAnchor={a} fontFamily={mono ? MONO : "Avenir Next, Helvetica Neue, sans-serif"} opacity={o} data-tick={tick ? "" : undefined} data-check-skip={skip ? "" : undefined}>
    {children}
  </text>
);

export const Svg: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg width={1080} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
    {children}
  </svg>
);

// Text that follows the data: a fade with a small lift.
export const Appear: React.FC<{ at: number; style?: React.CSSProperties; children: React.ReactNode }> = ({ at, style, children }) => {
  const t = useT();
  const p = prog(t, at, 0.4);
  return <div style={{ ...style, opacity: p, transform: `translateY(${(1 - p) * 10}px)` }}>{children}</div>;
};

// Program text typed in at `cps` characters a second from `at`, with a block cursor.
export const Typed: React.FC<{ text: string; at: number; cps?: number; style?: React.CSSProperties; cursorUntil?: number }> = ({ text, at, cps = 24, style, cursorUntil = Infinity }) => {
  const t = useT();
  const n = Math.max(0, Math.min(text.length, Math.floor((t - at) * cps)));
  const typing = n < text.length;
  const on = (typing || Math.floor(t / 0.5) % 2 === 0) && t < cursorUntil;
  return (
    <div style={{ fontFamily: MONO, whiteSpace: "pre", ...style }}>
      {text.slice(0, n)}
      <span style={{ display: "inline-block", width: "0.55em", height: "0.95em", verticalAlign: "-0.12em", background: C.ink, opacity: on ? 1 : 0 }} />
    </div>
  );
};

// The transition between scenes: the old content fades into the paper, then the new one comes up.
export const dipOpacity = (direction: "entering" | "exiting", p: number) => (direction === "exiting" ? Math.max(0, 1 - p * 2) : Math.max(0, p * 2 - 1));
