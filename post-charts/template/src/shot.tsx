import React from "react";
import { C } from "./house";
import { AbsoluteFill, Freeze, OffthreadVideo, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

// A 3D shot rendered by Bloodshot (scripts/shot.mjs, references/bloodshot.md) inside a scene:
//   import rise from "./shots/rise.json";
//   <Frame title=… source=…><Shot film={rise} /></Frame>                a picture on the paper
//   <Frame title=… source=… stage={<Shot film={rise} full />} />        the whole frame, words over it
//   <Shot film={chair} paper />                                         things stand on the page itself
// shot.mjs writes public/shots/NAME.mp4 and src/shots/NAME.json. A scene longer than its film
// holds the last frame, which reads as a stall: give both the same length.

// Words the film draws itself, in the clip's frames: the probe passes them to check.mjs.
type FilmText = { text: string; px: number; color: string; box: number[]; from: number; to: number };
export type Film = { film: string; width: number; height: number; seconds: number; draft: boolean; ground: number[]; texts: FilmText[] };

// box: x, y, width, height on the page; the film fills it, cropped when the shapes differ.
// paper: for a film on a light, plain ground. Its ground becomes the clip's paper: the film's own
// ground colour is brought to white and multiplied with the paper, and the edges of a box melt away.
// Over a full shot of this kind the words are dark: <Frame inks={C} stage=…>.
// cover: a full film that opens the clip and carries its own title.
export const Shot: React.FC<{ film: Film; full?: boolean; paper?: boolean; cover?: boolean; box?: [number, number, number, number] }> = ({ film, full, paper, cover, box = [72, 340, 936, 610] }) => {
  const f = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const [x, y, w, h] = full ? [0, 0, width, height] : box;
  const at = Math.min(f, Math.max(0, Math.floor(film.seconds * fps) - 1));
  const k = Math.max(w / film.width, h / film.height);
  const [dx, dy] = [x + (w - film.width * k) / 2, y + (h - film.height * k) / 2];
  const texts = film.texts
    .filter((t) => at >= t.from && at <= t.to)
    .map((t) => ({ text: t.text, px: t.px * k, color: t.color, box: [dx + t.box[0] * k, dy + t.box[1] * k, dx + t.box[2] * k, dy + t.box[3] * k] }));
  if (paper && Math.min(...film.ground) < 150) throw new Error(`<Shot paper /> needs a film on a light ground; ${film.film} has rgb(${film.ground.join(", ")})`);
  const id = `paper-${film.film}`;
  // 3% over white: the ground is never perfectly even
  const [r, g, b] = film.ground.map((c) => (255 * 1.03) / Math.max(1, c));
  const melt = `linear-gradient(to right, transparent, black 7%, black 93%, transparent), linear-gradient(to bottom, transparent, black 7%, black 93%, transparent)`;
  const onPaper: React.CSSProperties = paper ? { filter: `url(#${id})`, mixBlendMode: "multiply", ...(full ? {} : { maskImage: melt, maskComposite: "intersect" }) } : {};
  return (
    <AbsoluteFill data-cover={cover ? "" : undefined}>
      <div data-shot="" data-film-texts={texts.length ? JSON.stringify(texts) : undefined} style={{ position: "absolute", left: x, top: y, width: w, height: h, overflow: "hidden", ...(paper ? { background: C.bg, isolation: "isolate" } : {}) }}>
        {paper ? (
          <svg width={0} height={0} style={{ position: "absolute" }}>
            <filter id={id} colorInterpolationFilters="sRGB">
              <feColorMatrix values={`${r} 0 0 0 0  0 ${g} 0 0 0  0 0 ${b} 0 0  0 0 0 1 0`} />
            </filter>
          </svg>
        ) : null}
        <Freeze frame={at}>
          <OffthreadVideo muted src={staticFile(`shots/${film.film}.mp4`)} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", ...onPaper }} />
        </Freeze>
      </div>
    </AbsoluteFill>
  );
};
