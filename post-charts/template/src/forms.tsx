import React from "react";
import { Appear, C, lin, MONO, prog, Svg, tint, Txt, Typed, useNum, useT } from "./house";

// Forms of infographic in the house style, each with its motion. Not a menu: use one as it is,
// change it, or write your own next to these. references/gallery.png shows each one with real
// data; src/gallery.tsx is that gallery's source.
//
// Every form draws inside the content area (x 72..1008, from `top` down to about y 950) and
// starts moving at `at` seconds into the scene. Colours default to the palette's roles.

const X0 = 72,
  X1 = 1008;
type Fmt = (v: number) => string;


// ---- 1. dot strips: a few measures, two or three subjects, each measure on its own 0..max ----
export const DotStrips: React.FC<{
  rows: { label: string; max: number; values: { v: number; c: string; text?: string }[] }[];
  top?: number;
  step?: number;
  at?: number;
}> = ({ rows, top = 440, step = 180, at = 0.3 }) => {
  const t = useT();
  const num = useNum();
  const x0 = 90,
    x1 = 990;
  return (
    <Svg>
      {rows.map((r, i) => {
        const y = top + i * step,
          ly = y + 72;
        const p = prog(t, at + i * 0.3, 1.0);
        return (
          <g key={r.label} opacity={prog(t, at - 0.15 + i * 0.3, 0.3)}>
            <Txt x={X0} y={y} size={30} w={600}>
              {r.label}
            </Txt>
            <line x1={x0} y1={ly} x2={x1} y2={ly} stroke={C.grid} strokeWidth={3} />
            <Txt x={x0} y={ly + 42} size={24} c={C.grey} a="middle" tick>
              0
            </Txt>
            <Txt x={x1} y={ly + 42} size={24} c={C.grey} a="middle" tick>
              {num(r.max)}
            </Txt>
            {r.values.map((d) => {
              const x = x0 + ((x1 - x0) * d.v * p) / r.max;
              return (
                <g key={d.c}>
                  <circle cx={x} cy={ly} r={17} fill={d.c} />
                  <Txt x={x0 + ((x1 - x0) * d.v) / r.max} y={ly - 30} size={30} c={d.c} w={600} a="middle" o={prog(t, at + 0.7 + i * 0.3, 0.3)}>
                    {d.text ?? num(d.v)}
                  </Txt>
                </g>
              );
            })}
          </g>
        );
      })}
    </Svg>
  );
};

// ---- 2. dumbbells: one change per item; the new dot slides from the old value to its own ----
export const Dumbbells: React.FC<{
  rows: { label: string; from: number; to: number }[];
  max: number;
  ticks?: number[];
  top?: number;
  step?: number;
  fromC?: string;
  toC?: string;
  at?: number;
  fmt?: Fmt;
}> = ({ rows, max, ticks, top = 430, step = 122, fromC, toC, at = 0.6, fmt }) => {
  const t = useT();
  const num = useNum();
  const f = fmt ?? ((v: number) => num(v));
  const x0 = 90,
    x1 = 990;
  const X = (v: number) => x0 + ((x1 - x0) * v) / max;
  const cf = fromC ?? C.b,
    ct = toC ?? C.a;
  return (
    <Svg>
      {rows.map((r, i) => {
        const y = top + i * step,
          ly = y + 48;
        const p = prog(t, at + i * 0.25, 0.9);
        const xt = X(r.from + (r.to - r.from) * p);
        const right = r.to > r.from;
        return (
          <g key={r.label} opacity={prog(t, 0.15 + i * 0.15, 0.3)}>
            <Txt x={X0} y={y} size={30} w={600}>
              {r.label}
            </Txt>
            <line x1={x0} y1={ly} x2={x1} y2={ly} stroke={C.grid} strokeWidth={2} />
            <line x1={xt} y1={ly} x2={X(r.from)} y2={ly} stroke={C.axis} strokeWidth={5} />
            <circle cx={X(r.from)} cy={ly} r={15} fill={cf} />
            <circle cx={xt} cy={ly} r={15} fill={ct} />
            <Txt x={X(r.from) + (right ? -26 : 26)} y={ly + 10} size={28} c={cf} w={600} a={right ? "end" : "start"}>
              {f(r.from)}
            </Txt>
            <Txt x={X(r.to) + (right ? 26 : -26)} y={ly + 10} size={28} c={ct} w={600} a={right ? "start" : "end"} o={prog(t, at + 0.7 + i * 0.25, 0.3)}>
              {f(r.to)}
            </Txt>
          </g>
        );
      })}
      {(ticks ?? []).map((v) => (
        <Txt key={v} x={X(v)} y={top + rows.length * step + 14} size={25} c={C.grey} a="middle" tick>
          {f(v)}
        </Txt>
      ))}
    </Svg>
  );
};

// ---- 3. pairs: several measures of one change, each a pair of bars in its own units ----
// Small multiples: a panel per measure, its own scale from zero, the change written above.
export const Pairs: React.FC<{
  panels: { label: string; from: number; to: number; fromText: string; toText: string; delta: string; deltaC?: string }[];
  fromLabel: string;
  toLabel: string;
  fromC?: string;
  toC?: string;
  top?: number;
  bottom?: number;
  at?: number;
}> = ({ panels, fromLabel, toLabel, fromC, toC, top = 360, bottom = 860, at = 0.3 }) => {
  const t = useT();
  const cf = fromC ?? C.b,
    ct = toC ?? C.a;
  const n = panels.length,
    gap = 48;
  const pw = (X1 - X0 - gap * (n - 1)) / n;
  const bw = Math.min(110, (pw - 40) / 2);
  const chartTop = top + 150;
  return (
    <Svg>
      {panels.map((p, i) => {
        const x = X0 + i * (pw + gap);
        const max = Math.max(p.from, p.to) * 1.05;
        const H = (v: number) => ((bottom - chartTop) * v) / max;
        const g1 = prog(t, at + i * 0.25, 0.8),
          g2 = prog(t, at + 0.3 + i * 0.25, 0.8);
        const bx1 = x + pw / 2 - bw - 10,
          bx2 = x + pw / 2 + 10;
        const words = p.label.split(" ");
        const cut = Math.ceil(words.length / 2);
        return (
          <g key={p.label}>
            <Txt x={x + pw / 2} y={top} size={28} w={600} a="middle">
              {words.length > 3 ? words.slice(0, cut).join(" ") : p.label}
            </Txt>
            {words.length > 3 ? (
              <Txt x={x + pw / 2} y={top + 34} size={28} w={600} a="middle">
                {words.slice(cut).join(" ")}
              </Txt>
            ) : null}
            <Txt x={x + pw / 2} y={top + 100} size={40} w={600} c={p.deltaC ?? ct} a="middle" o={prog(t, at + 1.0 + i * 0.25, 0.4)}>
              {p.delta}
            </Txt>
            <line x1={x} y1={bottom} x2={x + pw} y2={bottom} stroke={C.axis} strokeWidth={2} />
            <rect x={bx1} y={bottom - H(p.from) * g1} width={bw} height={H(p.from) * g1} fill={cf} />
            <rect x={bx2} y={bottom - H(p.to) * g2} width={bw} height={H(p.to) * g2} fill={ct} />
            <Txt x={bx1 + bw / 2} y={bottom - H(p.from) - 14} size={28} w={600} c={cf} a="middle" o={prog(t, at + 0.7 + i * 0.25, 0.3)}>
              {p.fromText}
            </Txt>
            <Txt x={bx2 + bw / 2} y={bottom - H(p.to) - 14} size={28} w={600} c={ct} a="middle" o={prog(t, at + 1.0 + i * 0.25, 0.3)}>
              {p.toText}
            </Txt>
            <Txt x={bx1 + bw / 2} y={bottom + 36} size={24} c={C.grey} a="middle">
              {fromLabel}
            </Txt>
            <Txt x={bx2 + bw / 2} y={bottom + 36} size={24} c={C.grey} a="middle">
              {toLabel}
            </Txt>
          </g>
        );
      })}
    </Svg>
  );
};

// ---- 4. unit chart: whole things counted one by one; `on` of them change colour ----
export const UnitChart: React.FC<{ total: number; on: number; cols?: number; cell?: number; top?: number; onC?: string; legendOn: string; legendOff: string; at?: number }> = ({
  total,
  on,
  cols = 14,
  cell = 64,
  top = 400,
  onC,
  legendOn,
  legendOff,
  at = 0.6,
}) => {
  const t = useT();
  const c = onC ?? C.b;
  const rows = Math.ceil(total / cols);
  const legendY = top + rows * cell + 24;
  return (
    <Svg>
      {Array.from({ length: total }, (_, i) => {
        const cx = X0 + cell / 2 + (i % cols) * cell,
          cy = top + Math.floor(i / cols) * cell;
        const p = i < on ? prog(t, at + i * (1.1 / Math.max(on, 1)), 0.2) : 0;
        const s = 1 + 0.25 * Math.sin(Math.PI * p);
        return <circle key={i} cx={cx} cy={cy} r={cell * 0.34 * s} fill={p > 0.5 ? c : C.grid} opacity={prog(t, 0.05 + i * 0.004, 0.25)} />;
      })}
      <g opacity={prog(t, at + 1.3, 0.4)}>
        <circle cx={X0 + 14} cy={legendY - 10} r={14} fill={c} />
        <Txt x={X0 + 40} y={legendY} size={30} w={600} c={c}>
          {legendOn}
        </Txt>
        <circle cx={X0 + 602} cy={legendY - 10} r={14} fill={C.grid} />
        <Txt x={X0 + 628} y={legendY} size={30} c={C.grey}>
          {legendOff}
        </Txt>
      </g>
    </Svg>
  );
};

// ---- 5. share bar: a small part of a whole; the part grows ----
export const ShareBar: React.FC<{ share: number; label: string; whole: string; top?: number; c?: string; at?: number }> = ({ share, label, whole, top = 470, c, at = 0.5 }) => {
  const t = useT();
  const col = c ?? C.b;
  const w = X1 - X0,
    h = 84;
  return (
    <Svg>
      <rect x={X0} y={top} width={w} height={h} fill={C.grid} opacity={prog(t, 0.1, 0.4)} />
      <rect x={X0} y={top} width={w * share * prog(t, at, 0.8)} height={h} fill={col} />
      <g opacity={prog(t, at + 0.6, 0.3)}>
        <line x1={X0 + Math.max(12, (w * share) / 2)} y1={top + h} x2={X0 + Math.max(12, (w * share) / 2)} y2={top + h + 46} stroke={col} strokeWidth={3} />
        <Txt x={X0 + Math.max(12, (w * share) / 2) + 14} y={top + h + 44} size={34} c={col} w={600}>
          {label}
        </Txt>
      </g>
      <Txt x={X1} y={top - 18} size={26} c={C.grey} a="end" o={prog(t, 0.1, 0.4)} tick>
        {whole}
      </Txt>
    </Svg>
  );
};

// ---- 6. lines: measures over a continuous axis; every series draws at the same pace ----
export const Lines: React.FC<{
  series: { pts: [number, number][]; c: string }[];
  xMax: number;
  yMax: number;
  xTicks: { v: number; text: string }[];
  yTicks: number[];
  xLabel: string;
  marker?: { x: number; text: string; values: { y: number; c: string; text: string }[] };
  top?: number;
  bottom?: number;
  at?: number;
  dur?: number;
}> = ({ series, xMax, yMax, xTicks, yTicks, xLabel, marker, top = 420, bottom = 880, at = 0.3, dur = 2.6 }) => {
  const t = useT();
  const x0 = 150,
    x1 = 1000;
  const X = (v: number) => x0 + ((x1 - x0) * v) / xMax;
  const Y = (v: number) => bottom - ((bottom - top) * v) / yMax;
  const clipX = x0 + (x1 - x0 + 20) * prog(t, at, dur);
  const mark = marker && clipX >= X(marker.x) + 4 ? prog(t, at + dur * 0.4, 0.35) : 0;
  const id = React.useId().replace(/:/g, "");
  return (
    <Svg>
      <defs>
        <clipPath id={`draw${id}`}>
          <rect x={0} y={0} width={clipX} height={1080} />
        </clipPath>
      </defs>
      {yTicks.map((v) => (
        <g key={v}>
          <line x1={x0} y1={Y(v)} x2={x1} y2={Y(v)} stroke={v ? C.grid : C.axis} strokeWidth={2} />
          <Txt x={x0 - 16} y={Y(v) + 9} size={25} c={C.grey} a="end" tick>
            {v}
          </Txt>
        </g>
      ))}
      {xTicks.map((k) => (
        <Txt key={k.v} x={X(k.v)} y={bottom + 40} size={25} c={C.grey} a="middle" tick>
          {k.text}
        </Txt>
      ))}
      <Txt x={x1} y={bottom + 78} size={25} c={C.grey} a="end" tick>
        {xLabel}
      </Txt>
      {marker ? (
        <g opacity={mark}>
          <line x1={X(marker.x)} y1={top - 10} x2={X(marker.x)} y2={bottom} stroke={C.ink} strokeWidth={2} strokeDasharray="6 6" />
          <Txt x={X(marker.x) - 14} y={top - 8} size={25} w={600} a="end">
            {marker.text}
          </Txt>
        </g>
      ) : null}
      <g clipPath={`url(#draw${id})`}>
        {series.map((s) => (
          <polyline key={s.c} points={s.pts.map(([a, b]) => `${X(a).toFixed(1)},${Y(b).toFixed(1)}`).join(" ")} fill="none" stroke={s.c} strokeWidth={7} strokeLinejoin="round" strokeLinecap="round" />
        ))}
      </g>
      {marker ? (
        <g opacity={mark}>
          {marker.values.map((m) => (
            <g key={m.c}>
              <circle cx={X(marker.x)} cy={Y(m.y)} r={11} fill={m.c} />
              <Txt x={X(marker.x) + 18} y={Y(m.y) - 18} size={32} c={m.c} w={600}>
                {m.text}
              </Txt>
            </g>
          ))}
        </g>
      ) : null}
    </Svg>
  );
};

// ---- 7. ranked bars: a ranking from zero, sorted, values at the ends; one may stand out ----
export const RankedBars: React.FC<{ rows: { label: string; v: number; c?: string; text?: string }[]; max: number; top?: number; step?: number; at?: number }> = ({
  rows,
  max,
  top = 400,
  step: stepIn,
  at = 0.3,
}) => {
  const t = useT();
  const num = useNum();
  const sorted = [...rows].sort((a, b) => b.v - a.v);
  const step = stepIn ?? Math.min(150, 500 / rows.length);
  const bh = Math.min(80, step * 0.6);
  const bx = 380,
    bw = 540;
  return (
    <Svg>
      <line x1={bx} y1={top - 20} x2={bx} y2={top + (sorted.length - 1) * step + bh + 20} stroke={C.axis} strokeWidth={2} />
      {sorted.map((r, i) => {
        const y = top + i * step;
        const w = (bw * r.v * prog(t, at + i * 0.15, 0.9)) / max;
        const col = r.c ?? C.neutral;
        return (
          <g key={r.label}>
            <Txt x={bx - 22} y={y + bh / 2 + 11} size={32} w={r.c ? 600 : 400} c={r.c ?? C.ink} a="end">
              {r.label}
            </Txt>
            <rect x={bx} y={y} width={w} height={bh} fill={col} />
            <Txt x={bx + w + 14} y={y + bh / 2 + 12} size={32} w={600} c={col} o={prog(t, at + 0.8 + i * 0.15, 0.3)}>
              {r.text ?? num(r.v)}
            </Txt>
          </g>
        );
      })}
    </Svg>
  );
};

// ---- 8. waterfall: how parts add up to a change, from the start total to the end total ----
export const Waterfall: React.FC<{ start: { label: string; v: number }; steps: { label: string; d: number }[]; end: string; max: number; fmt?: Fmt; top?: number; bottom?: number; at?: number }> = ({
  start,
  steps,
  end,
  max,
  fmt,
  top = 400,
  bottom = 820,
  at = 0.3,
}) => {
  const t = useT();
  const num = useNum();
  const f = fmt ?? ((v: number) => num(v));
  const cols = steps.length + 2;
  const gap = 24,
    cw = (X1 - X0 - gap * (cols - 1)) / cols;
  const H = (v: number) => ((bottom - top) * v) / max;
  let level = start.v;
  const bars = [
    { label: start.label, y0: 0, y1: start.v, c: C.neutral, text: f(start.v) },
    ...steps.map((s) => {
      const b = { label: s.label, y0: level, y1: level + s.d, c: s.d < 0 ? C.a : C.b, text: (s.d > 0 ? "+" : s.d < 0 ? "−" : "") + f(Math.abs(s.d)) };
      level += s.d;
      return b;
    }),
    { label: end, y0: 0, y1: level, c: C.ink, text: f(Math.round(level * 10) / 10) },
  ];
  return (
    <Svg>
      <line x1={X0} y1={bottom} x2={X1} y2={bottom} stroke={C.axis} strokeWidth={2} />
      {bars.map((b, i) => {
        const p = prog(t, at + i * 0.3, 0.6);
        const lo = Math.min(b.y0, b.y1),
          hi = Math.max(b.y0, b.y1);
        const x = X0 + i * (cw + gap);
        // a step grows from its starting level; the totals grow from zero
        const from = i === 0 || i === bars.length - 1 ? 0 : b.y0;
        const cur = from + (b.y1 - from) * p;
        const top2 = bottom - H(Math.max(from, cur)),
          h = Math.max(2, H(Math.abs(cur - from)));
        const words = b.label.split(" ");
        const half = Math.ceil(words.length / 2);
        return (
          <g key={b.label}>
            {i > 0 && i < bars.length ? <line x1={x - gap} y1={bottom - H(b.y0)} x2={x} y2={bottom - H(b.y0)} stroke={C.axis} strokeWidth={2} strokeDasharray="4 4" opacity={p} /> : null}
            <rect x={x} y={top2} width={cw} height={h} fill={b.c} opacity={lo === hi && i > 0 && i < bars.length - 1 ? 0.4 : 1} />
            <Txt x={x + cw / 2} y={bottom - H(hi) - 14} size={28} w={600} c={b.c} a="middle" o={prog(t, at + i * 0.3 + 0.5, 0.3)}>
              {b.text}
            </Txt>
            <Txt x={x + cw / 2} y={bottom + 36} size={24} a="middle">
              {words.slice(0, half).join(" ")}
            </Txt>
            <Txt x={x + cw / 2} y={bottom + 64} size={24} a="middle">
              {words.slice(half).join(" ")}
            </Txt>
          </g>
        );
      })}
    </Svg>
  );
};

// ---- 9. ticks: how often something happens; a playhead sweeps the span, events tick ----
export const Ticks: React.FC<{ rows: { label: string; every: number; c: string; count: string }[]; span: number; spanLabel: string; top?: number; step?: number; at?: number; dur?: number }> = ({
  rows,
  span,
  spanLabel,
  top = 440,
  step = 170,
  at = 0.3,
  dur = 2.4,
}) => {
  const t = useT();
  const x0 = X0,
    x1 = 860;
  const X = (s: number) => x0 + ((x1 - x0) * s) / span;
  const head = span * lin(t, at, dur);
  return (
    <Svg>
      {rows.map((r, i) => {
        const y = top + i * step;
        const n = Math.floor(span / r.every);
        const shown = Array.from({ length: n }, (_, k) => (k + 1) * r.every).filter((s) => s <= head + 1e-6);
        return (
          <g key={r.label}>
            <Txt x={x0} y={y} size={30} w={600} c={r.c}>
              {r.label}
            </Txt>
            <line x1={x0} y1={y + 60} x2={x1} y2={y + 60} stroke={C.grid} strokeWidth={4} />
            {shown.map((s) => (
              <rect key={s} x={X(s) - 5} y={y + 32} width={10} height={56} rx={3} fill={r.c} />
            ))}
            <Txt x={x1 + 26} y={y + 72} size={34} w={600} c={r.c} o={prog(t, at + dur, 0.3)}>
              {r.count}
            </Txt>
          </g>
        );
      })}
      <line x1={X(head)} y1={top - 30} x2={X(head)} y2={top + rows.length * step - 40} stroke={C.ink} strokeWidth={2} opacity={head < span ? 0.6 : 0} />
      <Txt x={x0} y={top + rows.length * step} size={25} c={C.grey} tick>
        0
      </Txt>
      <Txt x={x1} y={top + rows.length * step} size={25} c={C.grey} a="end" tick>
        {spanLabel}
      </Txt>
    </Svg>
  );
};

// ---- 10. chain: what one action sets off, in order; a size bar beside each one whose size is known ----
export const Chain: React.FC<{ items: { name: string; size?: number; sizeText?: string }[]; maxSize: number; top?: number; step?: number; at?: number; total?: { text: string; c?: string } }> = ({
  items,
  maxSize,
  top = 360,
  step = 72,
  at = 0.3,
  total,
}) => {
  const t = useT();
  const nameW = 150,
    bx = X0 + nameW + 24,
    bw = 520;
  return (
    <Svg>
      {items.map((it, i) => {
        const y = top + i * step;
        const p = prog(t, at + i * 0.22, 0.35);
        return (
          <g key={it.name} opacity={p}>
            {i > 0 ? <line x1={X0 + 24} y1={y - step + 46} x2={X0 + 24} y2={y} stroke={C.axis} strokeWidth={3} /> : null}
            <rect x={X0} y={y} width={nameW} height={46} rx={6} fill={C.grid} />
            <Txt x={X0 + 16} y={y + 33} size={28} w={700} mono>
              {it.name}
            </Txt>
            {it.size ? <rect x={bx} y={y + 8} width={((bw * it.size) / maxSize) * prog(t, at + i * 0.22 + 0.2, 0.6)} height={30} fill={C.b} /> : null}
            {it.sizeText ? (
              <Txt x={bx + (bw * (it.size ?? 0)) / maxSize + 16} y={y + 33} size={28} w={600} c={C.b} o={prog(t, at + i * 0.22 + 0.6, 0.3)}>
                {it.sizeText}
              </Txt>
            ) : null}
          </g>
        );
      })}
      {total ? (
        <Txt x={X0} y={top + items.length * step + 56} size={56} w={600} c={total.c ?? C.b} o={prog(t, at + items.length * 0.22 + 0.2, 0.4)}>
          {total.text}
        </Txt>
      ) : null}
    </Svg>
  );
};

// ---- 11. quote: a program's or a model's own words, then what the check printed ----
export const Quote: React.FC<{ who: React.ReactNode; text: string; output?: { label: string; lines: { text: string; c?: string; bold?: boolean }[] }; note?: string; top?: number; at?: number; size?: number }> = ({
  who,
  text,
  output,
  note,
  top = 340,
  at = 0.35,
  size = 84,
}) => {
  const t = useT();
  const typedFor = text.length / 26;
  const outAt = at + typedFor + 0.6;
  return (
    <div style={{ position: "absolute", left: X0, top, width: X1 - X0 }}>
      <div style={{ fontSize: 28, color: C.grey }}>{who}</div>
      <div style={{ marginTop: 12, borderLeft: `6px solid ${C.b}`, padding: "6px 0 6px 28px", minHeight: size * 1.4 }}>
        <Typed text={text} at={at} cps={26} cursorUntil={outAt} style={{ fontSize: size, fontWeight: 700, color: C.ink }} />
      </div>
      {output ? (
        <div style={{ opacity: t >= outAt ? 1 : 0 }}>
          <div style={{ marginTop: 52, fontSize: 28, color: C.grey }}>{output.label}</div>
          <div style={{ marginTop: 12, borderLeft: `6px solid ${C.grey}`, padding: "6px 0 6px 28px", fontFamily: MONO, fontSize: 38, lineHeight: 1.5 }}>
            {output.lines.map((l, i) => (
              <div key={i} style={{ color: l.c ?? C.ink, fontWeight: l.bold ? 700 : 400, opacity: t >= outAt + 0.3 * i ? 1 : 0 }}>
                {l.text}
              </div>
            ))}
          </div>
        </div>
      ) : null}
      {note ? (
        <Appear at={outAt + 0.9} style={{ marginTop: 32, fontSize: 34, lineHeight: 1.4 }}>
          {note}
        </Appear>
      ) : null}
    </div>
  );
};

// ---- 12. flow: who hands what to whom, top to bottom; a dashed branch is what no longer happens ----
export const Flow: React.FC<{ nodes: { text: string; mono?: boolean; c?: string }[]; instead?: { after: number; text: string; note?: string }; top?: number; step?: number; at?: number }> = ({
  nodes,
  instead,
  top = 370,
  step = 170,
  at = 0.3,
}) => {
  const t = useT();
  const nw = 500,
    nh = 92,
    cx = X0 + nw / 2;
  const arrow = (x: number, y1: number, y2: number, c: string, dash?: boolean) => (
    <g>
      <line x1={x} y1={y1} x2={x} y2={y2 - 16} stroke={c} strokeWidth={4} strokeDasharray={dash ? "10 8" : undefined} />
      <path d={`M ${x - 11} ${y2 - 18} L ${x} ${y2} L ${x + 11} ${y2 - 18} Z`} fill={c} />
    </g>
  );
  return (
    <Svg>
      {nodes.map((n, i) => {
        const y = top + i * step;
        const p = prog(t, at + i * 0.5, 0.4);
        return (
          <g key={n.text} opacity={p}>
            {i > 0 ? arrow(cx, y - step + nh + 6, y - 6, C.ink) : null}
            <rect x={X0} y={y} width={nw} height={nh} rx={12} fill={C.bg} stroke={n.c ?? C.ink} strokeWidth={4} />
            <Txt x={cx} y={y + nh / 2 + 12} size={34} w={600} c={n.c ?? C.ink} a="middle" mono={n.mono}>
              {n.text}
            </Txt>
          </g>
        );
      })}
      {instead
        ? (() => {
            // the old way: a dashed box to the right of the node it replaced, reached by an elbow
            const from = top + instead.after * step + nh / 2;
            const row = top + (instead.after + 1) * step;
            const bx = X0 + nw + 100,
              bw = X1 - bx;
            const q = prog(t, at + (instead.after + 1) * 0.5 + 0.3, 0.4);
            const strike = prog(t, at + nodes.length * 0.5 + 0.3, 0.5);
            const tw = Math.min(bw - 40, instead.text.length * 26 * 0.6);
            return (
              <g opacity={q}>
                <path d={`M ${X0 + nw + 6} ${from} L ${bx + bw / 2 - 12} ${from} Q ${bx + bw / 2} ${from} ${bx + bw / 2} ${from + 12} L ${bx + bw / 2} ${row - 22}`} fill="none" stroke={C.axis} strokeWidth={4} strokeDasharray="10 8" />
                <path d={`M ${bx + bw / 2 - 11} ${row - 24} L ${bx + bw / 2} ${row - 6} L ${bx + bw / 2 + 11} ${row - 24} Z`} fill={C.axis} />
                <rect x={bx} y={row} width={bw} height={nh} rx={12} fill="none" stroke={C.axis} strokeWidth={4} strokeDasharray="10 8" />
                <Txt x={bx + bw / 2} y={row + nh / 2 + 10} size={27} c={C.ink} a="middle" mono o={0.7}>
                  {instead.text}
                </Txt>
                <line x1={bx + bw / 2 - tw / 2 - 6} y1={row + nh / 2 + 1} x2={bx + bw / 2 - tw / 2 - 6 + (tw + 12) * strike} y2={row + nh / 2 + 1} stroke={C.b} strokeWidth={2.5} opacity={0.85} />
                {instead.note ? (
                  <Txt x={bx + bw / 2} y={row + nh + 44} size={28} c={C.b} w={600} a="middle" o={strike}>
                    {instead.note}
                  </Txt>
                ) : null}
              </g>
            );
          })()
        : null}
    </Svg>
  );
};

// ---- 13. range bars: a value known only as a range (from..to), next to single values ----
export const RangeBars: React.FC<{ rows: { label: string; lo: number; hi?: number; c: string; text: string }[]; max: number; ticks: { v: number; text: string }[]; top?: number; step?: number; at?: number }> = ({
  rows,
  max,
  ticks,
  top = 420,
  step: stepIn,
  at = 0.3,
}) => {
  const t = useT();
  const step = stepIn ?? Math.min(230, 460 / rows.length);
  const bh = Math.min(110, step * 0.45);
  const bw = 700;
  const W = (v: number) => (bw * v) / max;
  return (
    <Svg>
      {ticks.map((k) => (
        <g key={k.v}>
          {rows.map((_, i) => (
            <line key={i} x1={X0 + W(k.v)} y1={top + i * step + 10} x2={X0 + W(k.v)} y2={top + i * step + 18 + bh + 10} stroke={C.grid} strokeWidth={2} />
          ))}
          <Txt x={X0 + W(k.v)} y={top + (rows.length - 1) * step + 18 + bh + 44} size={24} c={C.grey} a="middle" tick>
            {k.text}
          </Txt>
        </g>
      ))}
      {rows.map((r, i) => {
        const y = top + i * step;
        const p = prog(t, at + i * 0.3, 0.9);
        return (
          <g key={r.label}>
            <Txt x={X0} y={y} size={30} w={600} c={r.c}>
              {r.label}
            </Txt>
            <rect x={X0} y={y + 18} width={W(r.lo) * p} height={bh} fill={r.c} />
            {r.hi ? <rect x={X0 + W(r.lo) * p} y={y + 18} width={W(r.hi - r.lo) * p} height={bh} fill={tint(r.c, 0.55)} /> : null}
            <Txt x={X0 + W(r.hi ?? r.lo) * p + 16} y={y + 18 + bh / 2 + 12} size={32} w={600} c={r.c} o={prog(t, at + 0.8 + i * 0.3, 0.3)}>
              {r.text}
            </Txt>
          </g>
        );
      })}
    </Svg>
  );
};
