---
name: post-charts
description: Use when the user wants an animated clip, GIF or short silent video to attach to a Telegram or LinkedIn post, or wants a post's numbers, benchmark, comparison of models or tools, or how-to shown as a short animated chart or a 3D scene (path-traced shots, ready .glb models); also when such a clip has numbers that differ from the post, text that is too small, cut off or overlapping, a label that fits every series, a term used before it is explained, a caveat left in the small print, private data on screen, or an empty first frame. Triggers include "анимация для поста", "гифка к посту", "сделай гифку", "ролик для телеграма", "ролик к посту", "видео для линкедина", "видео к посту", "инфографика к посту", "3D-ролик к посту", "сделай на Bloodshot", "animate this post", "GIF for LinkedIn". Not for screen recordings of an app or videos with a voiceover.
---

# Post charts

## Overview

A square silent clip of 20–32 s for a post, Russian for Telegram and English for LinkedIn,
in the grammar of a newspaper's data graphics: **each scene states one finding in its title,
shows the chart or the real quote that proves it, and names its source.** The house style is
fixed (paper, a bar, the title as the legend, palettes); the scenes are not. There is no menu of
layouts: compose each scene for its story. `references/examples.md` shows how three real stories
were told; read it for the way of thinking, not for parts to copy.

**A clip is mostly pictures.** A cover, then 5–8 scenes: the cover names the topic over a
picture of the subject; the first scene after it shows the result; most show a chart, a
diagram or a counted picture, where words are labels (names, units), not sentences; at most two
are led by text (a real quote of a model or a program, the closing steps or caveat); and at least
one is drawn for this story alone, a picture no ready form makes. When a scene starts to fill
with bullets or a table of words, ask what the words compare and draw that.

**Two engines.** Remotion draws charts, quotes and all words. Bloodshot, a path tracer, draws 3D
shots: real light and depth, thousands of objects, ready `.glb` models. Use Remotion alone for a
story of numbers. Take Bloodshot for one or two scenes, or for the whole clip, when the user asks
for 3D or when the scene is about a thing with a shape, a count so large that its size is the story,
or a change in space. Either way it is the same project with the same cover, checks and files, and
Remotion sets the words. Before the first shot read `references/bloodshot.md`; a final shot renders
for minutes, so the storyboard is made on its draft.

The template is a Remotion project whose sample is a real post (a personal CLI that saved the
agent's tokens). The shared runtime means a project costs a few KB and nothing is downloaded.

## Workflow

1. **Setup, once:** `bash scripts/setup.sh`. It clones an existing install with the same pinned
   lockfile, or downloads about 800 MB once: if it says it will download, tell the user first.
2. **Project:** `bash scripts/new.sh DIR` (a new folder, or one holding only the post's files).
   Never `npm install` inside it.
3. **Facts.** Read the post in every language it exists in. List what the clip can show and where
   each number comes from: the post, a results file, a log. Gather real material worth quoting
   (a model's message, a test's output, a command). Every number on screen that the post does
   not state gets a row in `DIR/facts.md` with its source (a new project starts with an empty
   table; a row allows its number in every language). **If a chart needs data you do not
   have, choose another chart; never invent or round a series to make a shape.**
4. **Storyboard.** A post in one language makes a clip in one language: set `"langs": ["ru"]`
   (or `["en"]`) in `timeline.json`; check and render then handle only that one. Look at
   `references/gallery.png` first: thirteen ways sentences of three
   real posts became pictures. The first scene is the cover (below). It is a vocabulary, not a set of parts; the forms are in
   `src/forms.tsx` to adapt or to learn from. Write `src/scenes.tsx` (the components and
   `SCENES`; a 3D scene needs its film first: `node scripts/shot.mjs DIR FILM --new`, stills with
   `--at`, then `--draft`) and `src/timeline.json` (order, seconds, languages; the palette stays `ft` unless the
   user asks for another). Then
   `node scripts/stills.mjs DIR` renders each scene's settled frame, a contact sheet and
   `words.md` (every visible string, scene by scene) for every language: read every sheet
   yourself (a longer English title can push the sub onto a chart), and open each scene you drew
   yourself at full size (the sheet's 360 px tiles hide small labels and strike-throughs); fix
   what you see.
5. **Copy pass.** Load the ui-copy-check skill and run its pass on each language's `words.md`,
   with the reader, the kinds of text and the fixes of `references/copy-pass.md`. Fix the
   scenes, run `stills.mjs` again and read the new `words.md`. Then **show the sheets to the
   user (open them) with the line «Kept off the clip: …», and wait for their answer before
   polishing motion or rendering.** Write into the clip only what they approved; do not turn
   every remark into a rule for the next scenes.
6. **Check.** If the clip has 3D shots, first render each one with `shot.mjs DIR FILM --final`, in
   the background. Then `node scripts/check.mjs DIR --post-ru POST_RU [--post-en POST_EN]`. Fix every
   `!` line, and look at the contact sheets it writes. If words changed after the copy pass,
   read the `words.md` it writes the same way.
7. **Render:** `node scripts/render.mjs DIR --name SLUG` makes the Telegram and LinkedIn files
   and verifies them with ffprobe. It refuses a state that has not passed the check. To look at
   a file yourself, pull a few frames with ffmpeg and read them; then open the files for the
   user and tell them where they are.

## The cover

The first scene is a `Cover` (house.tsx), 3–4 s. Frame 0 is the preview in the feed: a cover's
title tells a scrolling reader what the clip is about, where a chart's title reads as a fragment.
It has four parts:

- **Title: the topic in the author's words,** as the post's opening states it: «Как я выбирал
  модели, чтобы расшифровывать совещания на маке». It needs no finding and no number. Three
  lines at most.
- **Sub: what the clip goes through,** in the post's words: «Три шага: кто когда говорит, что
  сказано и кто это».
- **Picture: the subject itself, drawn from real material,** not a chart and not an icon: the
  recording, the document, the program's output, the script the agent wrote. It draws in for
  2–3 s, often in two beats (the material, then what the story reveals in it) and holds. Two
  covers made this way: two minutes of a meeting's loudness as bars, then coloured by the
  speaker a model heard; a real one-off script as texture, then the command that replaced it.
- **Source:** where that material comes from.

## Writing a scene

- **Title: the finding with its number,** like a newspaper chart title: «Inkling решила все 12
  прогонов, Qwen4 11, зато быстрее», not «Результаты на коде». Its coloured words (`W`) are the
  legend: «<W c={C.a}>С my</W> агент пишет почти вдвое меньше». Two lines, three at most.
- **Sub: what is measured and in what units.** **Source** at the foot: where the numbers come
  from, the setup, the sample.
- **The picture follows what the sentence compares.** Some sentences and what they became in the
  gallery:

  | The sentence says | It became |
  |---|---|
  | A is better on one measure, B on another | dot strips, each measure on its own scale |
  | each item changed from x to y | dumbbells |
  | several measures of one change | pairs of bars, a panel per measure in its own units |
  | N of M things | a unit chart |
  | a small part of a whole | a share bar |
  | a measure along a continuous axis | lines drawn left to right |
  | who ranks where | ranked bars |
  | which parts made up a change | a waterfall |
  | how often something happens | ticks on a time span |
  | one action sets off a chain | a chain of boxes, sized if sizes are known |
  | a model or a program claimed something | its real words in mono, then the check's output |
  | what calls what, and what no longer happens | a flow with a crossed-out branch |
  | a value known only as a range | range bars |

  For every other relationship (a deviation from a target, two measures together, a spread of
  many runs, a timeline, a sankey, swimlanes…) read `references/vocabulary.md`: the FT Visual
  Vocabulary's categories with when to use each form, plus diagrams for guides, and what not to
  draw. A sentence that fits nothing there gets its own picture: write the component.
- **Label directly:** values beside dots and bar ends, category names above rows. Bars start at
  zero; an axis that does not, says so.
- **Motion carries data:** dots travel along their scale, lines draw along x, squares fill,
  counters count (`lin`, an even pace, so a counter keeps step with what it measures; `prog`
  eases and lands early), program text types. Other text appears after the data it explains.
  The page never moves; scenes change through the dip transition.
- **Sizes:** title 52 px, sub 30, labels 26–34, axis ticks 22–26, source 23. Code shown only as
  texture may be smaller; mark it `data-texture`.
- **Both languages** from one component: `const tx = useText(); tx("по-русски", "in English")`,
  numbers through `useNum()` (7,6, 8214 and 14 229 in Russian; 7.6, 8,214 and 14,229 in English) and percents
  through `usePct()` («10 %», «10%»). Program text in SVG: `<Txt mono>`.
- **Never** a publication's name or logo, invented data, client material, private paths, emails
  or keys.

`references/style.md` has the page geometry, the palettes with their measured contrast, the motion
timings and the rules for words on screen.

## What the check catches

`check.mjs` judges no design; it renders frame 0, every settled frame and every scene's middle
with the template's probe and reports: a number not in the post or `facts.md`; anything private,
mid-motion included (paths, emails, keys, the user's denylist at
`~/.config/post-charts/denylist.txt`); text under 22 px (ticks 20); contrast under 4.5:1 (3:1 for
large text; over a 3D shot against the picture's own pixels); text outside the 24 px margin; overlapping text; a title over three lines; an empty
first frame or one that is not a `Cover`; a clip over 35 s; a 3D film edited after its render; more than two text-led scenes (over 18 words in the body; title,
sub, source, axis labels, numbers and a repeated label not counted). It notes a palette other than `ft`. It does
not see text lying over a chart's shapes: the sheets do. Nor does it judge words: it writes
`words.md` next to each sheet for the copy pass. Mark an axis label `tick` and a
non-claim (a version, a step number) `skip` (`data-check-skip` in HTML) so their numbers are not
compared with the post. A diagram's labels count as words: keep each box to a few words.

## Files

| File | What it does |
|---|---|
| `scripts/setup.sh` | the shared pinned Remotion runtime, once |
| `scripts/new.sh DIR` | a project from the template, linked to the runtime |
| `scripts/stills.mjs DIR [--lang] [--palette] [--at SCENE:SEC]` | settled frames, a sheet and `words.md` per language; `--at` frames in motion.png |
| `scripts/check.mjs DIR --post-ru F [--post-en F]` | the guards above; a clean run unlocks render |
| `scripts/render.mjs DIR --name SLUG [--only telegram,linkedin,gif]` | the files to attach, verified |
| `scripts/setup-blood.sh` | Bloodshot with its pinned compiler, once, only for 3D shots: 1 to 2 GB, Apple silicon |
| `scripts/shot.mjs DIR FILM --new [MODEL.glb]\|--at\|--draft\|--final` | a 3D shot: the film, its stills, a quick version, the final |
| `blood/starter.blood`, `blood/model.blood` | the films `--new` copies: blocks, some of them rise; a ready model, the camera goes around it |
| `template/src/shot.tsx` | `Shot`: a film inside a scene, in a box, over the full frame or standing on the paper (`paper`) |
| `template/src/house.tsx` | palettes, `tint`, `Paper`, `Frame`, `Cover`, `W`, `U`, `Txt`, `Svg`, `Appear`, `Typed`, `prog`, `lin`, `useText`, `useNum`, `usePct` |
| `template/src/forms.tsx` | the thirteen forms of the gallery, each with its motion |
| `template/src/scenes.tsx` | the sample's scenes: replace with yours, keep `SCENES` |
| `references/gallery.png`, `references/gallery/` | the forms drawn with real data, one sheet and one PNG each |
| `references/vocabulary.md` | what a sentence says → which picture, by the FT's categories |
| `references/bloodshot.md` | which engine, the two ways to use it, making a film, times, errors |
| `references/copy-pass.md` | ui-copy-check's pass on a clip: its reader, what a frame may hold, what to fix |
| `scripts/gallery.mjs DIR` | for maintainers: re-renders the gallery after forms change |
| `template/src/timeline.json` | scene order and seconds, languages, palette, dip length |
| `template/facts.md` | numbers on screen that the post does not state, with sources; a claim in words gets a row with the number left empty |

## Common mistakes

| Mistake | Instead |
|---|---|
| Opening on the first chart: the feed's preview shows a finding with no topic | a `Cover` first, the topic in the post's words over the subject |
| A cover of an icon, a logo or a stock picture | the subject from real material: the recording, the document, the output |
| A title that describes («Замер токенов») | the finding with its number |
| A legend box | coloured words in the title or sub |
| A chart for data you do not have (a ranking nobody saved) | a chart of the data you have |
| Animating and rendering before the user saw the storyboard | stills first, their answer, then motion |
| Showing the storyboard before reading `words.md` | the copy pass first: a sheet hides the label that fits every bar and the caveat in the small print |
| Every scene the same chart | the chart follows each scene's comparison |
| A scene of bullets or a table of words | what do the words compare? draw that |
| Every scene a ready form | at least one picture drawn for this story alone |
| A bar chart or a comparison of values in 3D | perspective distorts lengths: a flat chart; 3D for things, large counts and changes in space |
| A 3D film with the title drawn inside it | Remotion sets the words over it: a changed word takes seconds, both languages share the film |
| `--final` before the user saw the storyboard | `--draft` in the storyboard, the final after their answer |
| `pine` or `oat` because the topic seemed to suit it | `ft`, unless the user asked |
| `npm install` in the project | `bash scripts/new.sh DIR` relinks it |
| A number from the logs on screen without a source | a row in `facts.md` |
