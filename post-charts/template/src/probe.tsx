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
//   data-shot        a 3D shot (shot.tsx): text over it is measured against the picture's pixels
//   data-film-texts  the words the film draws itself, with their places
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
// A 3D shot under a text has no CSS colour, so read its pixels: the one at `q` of their brightness
// (0 the darkest, 1 the brightest) in the part of the picture that the box covers. busy: how far the
// bright spots there stand out from the middle, 0 to 255: a few lamps behind the letters leave the
// contrast good and the line hard to read.
const pixel = (img: HTMLImageElement, r: { left: number; top: number; width: number; height: number }, q: number) => {
  const b = img.getBoundingClientRect();
  const k = Math.max(b.width / img.naturalWidth, b.height / img.naturalHeight); // object-fit: cover
  const [ox, oy] = [(img.naturalWidth - b.width / k) / 2, (img.naturalHeight - b.height / k) / 2];
  const canvas = document.createElement("canvas");
  canvas.width = 96;
  canvas.height = 24;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(img, ox + (r.left - b.left) / k, oy + (r.top - b.top) / k, r.width / k, r.height / k, 0, 0, 96, 24);
  const d = ctx.getImageData(0, 0, 96, 24).data;
  const px: { r: number; g: number; b: number; a: number }[] = [];
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 0) px.push({ r: d[i], g: d[i + 1], b: d[i + 2], a: 1 });
  if (!px.length) return null;
  px.sort((m, n) => lum(m) - lum(n));
  const level = (x: number) => 255 * lum(px[Math.floor(x * (px.length - 1))]) ** (1 / 2.2);
  return { ...px[Math.floor(q * (px.length - 1))], busy: Math.round(Math.max(level(0.98) - level(0.5), level(0.5) - level(0.02))) };
};
// What is behind a text: the first filled shape or background under the middle of its box,
// the paper when there is none. A label on a coloured bar is measured against the bar.
type Ground = { r: number; g: number; b: number; a: number; busy?: number };
const behind = (el: Element, r: DOMRect, color: string): Ground => {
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
    if (under instanceof HTMLImageElement && under.closest("[data-shot]")) {
      const fg = rgb(color);
      // light text is lost on the bright spots of a picture, dark text on the dark ones
      const p = pixel(under, r, fg && lum(fg) > 0.35 ? 0.9 : 0.1);
      if (p) return p;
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

type Item = { frame: number; kind: "text"; text: string; px: number; box: number[]; lines: number[][]; contrast: number; weight: number; tick: boolean; skip: boolean; texture: boolean; title: boolean; cover: boolean; role: string; film?: boolean; busy?: number };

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
    const ground = behind(el, rect, cs.fill);
    items.push({ frame, kind: "text", text, px: parseFloat(cs.fontSize), box: b, lines: [b], busy: ground.busy, contrast: contrast(cs.fill, o, ground), weight: Number(cs.fontWeight), ...flags(el) });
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
    const ground = behind(el, rects[0], cs.color);
    items.push({ frame, kind: "text", text: own, px: parseFloat(cs.fontSize), box: [l, t, r, b].map(Math.round), lines: rects.map((x) => box(x)), busy: ground.busy, contrast: contrast(cs.color, o, ground), weight: Number(cs.fontWeight), ...flags(el) });
  }
  // The words of a 3D film are pixels: shot.mjs took them from the film's layout. The ground is the
  // middle brightness of the box, as the letters themselves cover less than half of it. Widths in
  // that layout are estimates, so check.mjs compares neither the right edge nor overlaps (film: true).
  document.querySelectorAll("[data-film-texts]").forEach((el) => {
    const img = el.querySelector("img");
    if (opacityOf(el) < 0.5) return;
    for (const t of JSON.parse(el.getAttribute("data-film-texts") ?? "[]") as { text: string; px: number; color: string; box: number[] }[]) {
      const [l, top, r, b] = t.box;
      const right = Math.min(r, window.innerWidth);
      const bg = img ? pixel(img, { left: l, top, width: right - l, height: b - top }, 0.5) : null;
      const title = t.px >= 48;
      items.push({ frame, kind: "text", text: t.text, px: t.px, box: [l, top, right, b].map(Math.round), lines: [[l, top, right, b].map(Math.round)], contrast: contrast(t.color, 1, bg ?? undefined), weight: 600, ...flags(el), title, role: title ? "title" : "body", film: true });
    }
  });
  return items;
};
// A shot's picture arrives after the page: wait for it, or its pixels read as nothing.
const shotsLoaded = async () => {
  const ready = () => [...document.querySelectorAll("[data-shot]")].every((s) => [...s.querySelectorAll("img")].some((i) => i.complete && i.naturalWidth > 0));
  for (let i = 0; i < 400 && !ready(); i++) await new Promise((r) => setTimeout(r, 50));
};

// The title, sub and source as whole lines: the text items above split a title at its coloured
// words, and words.md (the copy pass) needs each line as the viewer reads it.
type Block = { frame: number; kind: "block"; role: string; text: string };
const filmTitle = (frame: number): Block[] =>
  [...document.querySelectorAll("[data-film-texts]")]
    .filter((el) => opacityOf(el) >= 0.5)
    .map((el) => (JSON.parse(el.getAttribute("data-film-texts") ?? "[]") as { text: string; px: number }[]).filter((t) => t.px >= 48))
    .filter((ts) => ts.length)
    .map((ts) => ({ frame, kind: "block" as const, role: "title", text: ts.map((t) => t.text).join(" ") }));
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
    document.fonts.ready.then(shotsLoaded).then(() => {
      // after the scene's own effects and layout
      requestAnimationFrame(() => {
        for (const item of [...collect(frame), ...blocks(frame), ...filmTitle(frame)]) console.log(`${TAG} ${JSON.stringify(item)}`);
        console.log(`${TAG} ${JSON.stringify({ frame, kind: "done" })}`);
        if (!done) continueRender(handle);
        done = true;
      });
    });
  }, [frame, handle]);
  return null;
};
