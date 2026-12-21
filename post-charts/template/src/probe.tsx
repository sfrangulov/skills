import React, { useEffect, useState } from "react";
import { continueRender, delayRender, useCurrentFrame } from "remotion";
import { C } from "./house";

// Runs only in renders made by scripts/check.mjs and scripts/stills.mjs (input prop check: true);
// it draws nothing. On every rendered frame it reports each piece of visible text through the
// browser console; the renderer forwards console output and the scripts read the lines that
// start with TAG.
// Marks on an element or an ancestor:
//   data-tick        an axis label: a smaller font floor, its numbers are not claims
//   data-check-skip  not a claim (a version, a source line): its numbers are not compared
//   data-texture     code shown as texture, small on purpose: no size or contrast floor
// Every visible text is reported, so the privacy check reads all of it.

const TAG = "[post-check]";

const rgb = (css: string) => {
  const m = css.match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const [r, g, b, a = "1"] = m[1].split(",").map((x) => x.trim());
  return { r: +r, g: +g, b: +b, a: +a };
};
const hex = (h: string) => ({ r: parseInt(h.slice(1, 3), 16), g: parseInt(h.slice(3, 5), 16), b: parseInt(h.slice(5, 7), 16), a: 1 });
const lum = ({ r, g, b }: { r: number; g: number; b: number }) => {
  const lin = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};
const opacityOf = (el: Element) => {
  let o = 1;
  for (let e: Element | null = el; e; e = e.parentElement) {
    const cs = getComputedStyle(e);
    if (cs.display === "none" || cs.visibility === "hidden") return 0;
    o *= Number(cs.opacity);
  }
  return o;
};
// What is behind a text: the first filled shape or background under the middle of its box,
// the paper when there is none. A label on a coloured bar is measured against the bar.
const behind = (el: Element, r: DOMRect) => {
  const x = r.left + r.width / 2,
    y = r.top + r.height / 2;
  for (const under of document.elementsFromPoint(x, y)) {
    if (under === el || el.contains(under)) continue;
    const cs = getComputedStyle(under);
    if (under instanceof SVGElement) {
      if (["svg", "g", "text", "tspan", "line", "polyline", "defs", "clipPath"].includes(under.tagName)) continue;
      const fill = rgb(cs.fill);
      if (fill && fill.a > 0.5 && cs.fill !== "none" && Number(cs.fillOpacity) > 0.5 && opacityOf(under) > 0.5) return fill;
      continue;
    }
    const bg = rgb(cs.backgroundColor);
    if (bg && bg.a > 0.5) return bg;
  }
  return hex(C.bg);
};
// Contrast of the text colour, its opacity included, on what is behind it.
const contrast = (color: string, opacity: number, bg = hex(C.bg)) => {
  const fg = rgb(color);
  if (!fg) return 21;
  const a = fg.a * opacity;
  const mix = { r: fg.r * a + bg.r * (1 - a), g: fg.g * a + bg.g * (1 - a), b: fg.b * a + bg.b * (1 - a) };
  const [x, y] = [lum(mix), lum(bg)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

type Item = { frame: number; kind: "text"; text: string; px: number; box: number[]; lines: number[][]; contrast: number; weight: number; tick: boolean; skip: boolean; texture: boolean; title: boolean; cover: boolean; role: string };

const collect = (frame: number): Item[] => {
  const items: Item[] = [];
  const flags = (el: Element) => ({ tick: !!el.closest("[data-tick]"), skip: !!el.closest("[data-check-skip]"), texture: !!el.closest("[data-texture]"), title: !!el.closest("[data-role=title]"), cover: !!el.closest("[data-cover]"), role: el.closest("[data-role]")?.getAttribute("data-role") ?? "body" });
  const box = (r: DOMRect) => [r.left, r.top, r.right, r.bottom].map((v) => Math.round(v));
  // SVG text: one item per <text>
  document.querySelectorAll("svg text").forEach((el) => {
    const text = (el.textContent ?? "").trim();
    const o = opacityOf(el);
    if (!text || o < 0.5) return;
    const cs = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    const b = box(rect);
    items.push({ frame, kind: "text", text, px: parseFloat(cs.fontSize), box: b, lines: [b], contrast: contrast(cs.fill, o, behind(el, rect)), weight: Number(cs.fontWeight), ...flags(el) });
  });
  // HTML text: one item per element with its own text, one box per rendered line
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set<Element>();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!el || seen.has(el) || el.closest("svg") || el.closest("style")) continue;
    const own = [...el.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent ?? "").join("").replace(/​/g, "").trim();
    if (!own) continue;
    seen.add(el);
    const o = opacityOf(el);
    if (o < 0.5) continue;
    const cs = getComputedStyle(el);
    // boxes of the element's own text nodes only: a child element reports its own text
    const rects: DOMRect[] = [];
    for (const c of el.childNodes) {
      if (c.nodeType !== 3 || !(c.textContent ?? "").trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(c);
      rects.push(...[...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1));
    }
    if (!rects.length) continue;
    const l = Math.min(...rects.map((r) => r.left)),
      t = Math.min(...rects.map((r) => r.top)),
      r = Math.max(...rects.map((r) => r.right)),
      b = Math.max(...rects.map((r) => r.bottom));
    items.push({ frame, kind: "text", text: own, px: parseFloat(cs.fontSize), box: [l, t, r, b].map(Math.round), lines: rects.map((x) => box(x)), contrast: contrast(cs.color, o, behind(el, rects[0])), weight: Number(cs.fontWeight), ...flags(el) });
  }
  return items;
};

// The title, sub and source as whole lines: the text items above split a title at its coloured
// words, and words.md (the copy pass) needs each line as the viewer reads it.
type Block = { frame: number; kind: "block"; role: string; text: string };
const blocks = (frame: number): Block[] =>
  [...document.querySelectorAll("[data-role]")]
    .filter((el) => opacityOf(el) >= 0.5)
    .map((el) => ({ frame, kind: "block" as const, role: el.getAttribute("data-role") ?? "", text: (el.textContent ?? "").replace(/​/g, "").replace(/\s+/g, " ").trim() }))
    .filter((b) => b.text);

export const Probe: React.FC = () => {
  const frame = useCurrentFrame();
  const [handle] = useState(() => delayRender("post-check probe"));
  useEffect(() => {
    let done = false;
    document.fonts.ready.then(() => {
      // after the scene's own effects and layout
      requestAnimationFrame(() => {
        for (const item of [...collect(frame), ...blocks(frame)]) console.log(`${TAG} ${JSON.stringify(item)}`);
        console.log(`${TAG} ${JSON.stringify({ frame, kind: "done" })}`);
        if (!done) continueRender(handle);
        done = true;
      });
    });
  }, [frame, handle]);
  return null;
};
