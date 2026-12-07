import React from "react";
import { AbsoluteFill, Composition } from "remotion";
import { linearTiming, TransitionPresentation, TransitionPresentationComponentProps, TransitionSeries } from "@remotion/transitions";
import { dipOpacity, Lang, LangContext, Paper, setPalette } from "./house";
import { FORMS, Gallery, GALLERY_SECONDS } from "./gallery";
import { Probe } from "./probe";
import { SCENES } from "./scenes";
import timeline from "./timeline.json";

// timeline.json sets the order and length of the scenes, the languages and the palette;
// scenes.tsx maps each scene id to its component. scripts/ read the same file.
type Timeline = { fps: number; width: number; height: number; dip: number; palette: string; langs: Lang[]; scenes: { id: string; seconds: number }[] };
const TL = timeline as Timeline;
const frames = (s: number) => Math.round(s * TL.fps);
export const TOTAL = TL.scenes.reduce((a, x) => a + frames(x.seconds), 0) - TL.dip * (TL.scenes.length - 1);

type Empty = Record<string, never>;
const Dip: React.FC<TransitionPresentationComponentProps<Empty>> = ({ children, presentationDirection, presentationProgress }) => (
  <AbsoluteFill style={{ opacity: dipOpacity(presentationDirection, presentationProgress) }}>{children}</AbsoluteFill>
);
const dip = (): TransitionPresentation<Empty> => ({ component: Dip, props: {} });

export type VideoProps = { lang: Lang; palette?: string; check?: boolean };

const Video: React.FC<VideoProps> = ({ lang, palette, check }) => {
  setPalette(palette ?? TL.palette);
  return (
    <LangContext.Provider value={lang}>
      <Paper>
        <TransitionSeries>
          {TL.scenes.flatMap((x, i) => {
            const Scene = SCENES[x.id];
            if (!Scene) throw new Error(`timeline.json lists scene "${x.id}", but scenes.tsx has no component for it`);
            const seq = (
              <TransitionSeries.Sequence key={x.id} name={x.id} durationInFrames={frames(x.seconds)}>
                <Scene />
              </TransitionSeries.Sequence>
            );
            return i === 0 ? [seq] : [<TransitionSeries.Transition key={`t-${x.id}`} presentation={dip()} timing={linearTiming({ durationInFrames: TL.dip })} />, seq];
          })}
        </TransitionSeries>
        {check ? <Probe /> : null}
      </Paper>
    </LangContext.Provider>
  );
};

// The gallery of forms: not part of a clip; scripts/gallery.mjs renders it for the skill's docs.
const GalleryVideo: React.FC<{ palette?: string }> = ({ palette }) => {
  setPalette(palette ?? "ft");
  return (
    <LangContext.Provider value="ru">
      <Paper>
        <Gallery />
      </Paper>
    </LangContext.Provider>
  );
};

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Gallery" component={GalleryVideo} durationInFrames={FORMS.length * GALLERY_SECONDS * 30} fps={30} width={1080} height={1080} defaultProps={{ palette: "ft" }} />
    {TL.langs.map((lang) => (
      <Composition
        key={lang}
        id={`Post-${lang}`}
        component={Video}
        durationInFrames={TOTAL}
        fps={TL.fps}
        width={TL.width}
        height={TL.height}
        defaultProps={{ lang, palette: TL.palette, check: false } satisfies VideoProps}
      />
    ))}
  </>
);
