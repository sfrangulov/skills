# 3D shots with Bloodshot

Bloodshot (https://github.com/anomalyco/bloodshot, MIT) is a path tracer driven by code: real light,
shadows, reflections, depth of field, ready `.glb` models. Here it is the second engine of a clip.
Remotion stays the frame around it, so the cover, the guards, the copy pass and the files to attach
are the same either way.

## Which engine

| The scene | Engine |
|---|---|
| compares numbers: bars, lines, dots, a share | Remotion, `forms.tsx` |
| quotes a program or a model | Remotion |
| is about a thing with a shape: a product, a room, a device, a ready model | Bloodshot |
| has a count so large that its size is the story (10,240 experts, every one a block) | Bloodshot |
| turns one thing into another in space (rows bend into a tree) | Bloodshot |

Perspective distorts lengths: a 3D bar chart reads worse than a flat one. In 3D count things, show
things, move through things; compare values in 2D.

## Two ways to use it

**In part** (the usual one): one or two scenes of the clip are shots, the rest are charts.

```tsx
import { Shot } from "./shot";
import sessions from "./shots/sessions.json"; // written by shot.mjs

// things standing on the page itself: a film on a light plain ground (both starters have one)
<Frame title={…} sub="Один блок: одна сессия" source="…"><Shot film={sessions} paper /></Frame>
// without `paper`: a framed picture with a ground of its own, for a room, a night, a dark scene
<Frame title={…} sub="…" source="…"><Shot film={room} /></Frame>
// another box: x, y, width, height; here under a cover's title
<Cover title={…} sub="…" source="…"><Shot film={sessions} paper box={[72, 380, 936, 590]} /></Cover>
```

`paper` measures the film's ground and turns it into the clip's paper, edges included: keep the ground
neutral and light, and do not tint it or correct it with CSS.

**Whole**: every scene is a full-frame shot, or one film is the whole clip. Words go over it.

```tsx
// light words over a dark film
<Cover title={…} sub="…" source="…" stage={<Shot film={tree} full />} />
// dark words, the thing on the page, room for it up to the edges
<Frame inks={C} title={…} sub="…" source="…" stage={<Shot film={plant} full paper />} />
```

Let Remotion set the words in both ways. A changed word then costs seconds instead of a new render
of several minutes, and Russian and English share one film. Let the film draw its own words only
when they are part of the picture: letters that stand in the scene, a line that grows in step with a
light. Such a film needs one version per language, and as the first scene `<Shot film={x} full cover />`.

## Steps

1. `bash scripts/setup-blood.sh`, once: about a minute, 1 to 2 GB in `~/.cache/post-charts`, Apple
   silicon only. Tell the user before it downloads.
2. `node scripts/shot.mjs DIR FILM --new` writes `films/FILM.blood`, a working film: blocks, some of
   which rise. `--new models/chair.glb` writes one that goes around a ready model of any size. Change
   it into your scene. Full frame: 1080 x 1080 in `spec`.
3. `node scripts/shot.mjs DIR FILM --at 0,2,3.9` (the first, a middle and the last moment) after every
   change: compiles, runs Bloodshot's own check, renders stills. Look at each one: a moving camera
   cuts things at the last frame, not the first. Light, camera and materials are settled here.
4. `node scripts/shot.mjs DIR FILM --draft`: the whole movement, small, in seconds. Make the
   storyboard and the copy pass on it, and show that to the user.
5. After their answer `--final` in the background: it prints the minutes it will take. Then
   `check.mjs` and `render.mjs` as usual. `render.mjs` refuses drafts.

One `shot.mjs` at a time: all projects share the compiler's folder and the GPU.

A still picture for a post needs no clip: `--at 0 --size 1200x1500 --spp 64`.

Measured on an M2 Pro, which has no ray tracing hardware (2 January 2027, Bloodshot 0.1.2):

| What | Time |
|---|---|
| compile after a change | 10 to 15 s |
| draft of a 7.5 s film | 15 s |
| final, 1080 x 1080, 8 samples | 0.9 to 1.5 s a frame: 2 min for 4 s at 30 fps, 4 to 6 min for 7.5 s |
| still, 1200 x 1500, 64 samples, five models | 39 s |
| Remotion, the same 225 frames as a flat scene | 5 s |

## Making the film

- **`draw()` is a pure function of time.** Build meshes, read files and load models once in `film()`.
- **Data from a file, not from a formula.** Paths start at the project: `films/data.txt`. A count in
  the picture is a claim: take it from the post and keep every counted thing inside the frame.
- **Length:** the same in the film and in `timeline.json`. A longer scene holds the last frame.
- **The camera moves to the last frame,** slowly. When it stops two seconds early the clip looks stuck.
- **Room for words.** In a full shot nothing stands at y 0 to 330 (a cover: 0 to 440) and
  960 to 1080. Aim the camera lower or raise it; do not put a dark box under the text.
- **Light:** one broad key light from the side, a weak one from the other side, a dim environment.
  Lamps inside the picture (`emission`) above about 7 turn white: lower them before adding bloom.
- **The ground:** `Mesh3D.cyclorama`, a floor that bends up into the wall, gives a clean background.

Ready models: start from `--new models/NAME.glb`. Several models are several lines of `ITEMS` (and its
length), placed in metres; the group is scaled as a whole to 2 units, so the light and the camera fit
without a change. A film of your own in another scale: the light of `area_light` falls with the square
of the distance, so half the scene needs a quarter of the power.

A film that reads a file says so in the signature, in this order; `main` stays as it is:

```blood
priv fn film() -> bloodshot.Scene<Show> needs { std.sys.Fs } fails { bloodshot.Error } {
```

Words drawn by the film: register the font file in `film()`, name it in `fonts` of the scene, place
each line by hand (no wrapping). `size_pt` is half the pixels: 27 pt is 54 px.

```blood
let file = "/System/Library/Fonts/Avenir Next.ttc"
if !bloodshot.register_font_file("$file#AvenirNext-DemiBold", 16u8) { fail bloodshot.err(bloodshot.ErrorKind.Host, "no font") }
// in draw(), inside view.stack(...) { mut view => … }
bloodshot.draw_text(mut view, mut stage, "title", "Почему бы и не мне?", bloodshot.TextSpec { x: 36.0, y: 62.0, size_pt: 27.0, face: 16u8, ink: CREAM })
```

More (materials, lighting, camera, simulation): `skills/bloodshot/references/` in the engine folder,
and `./scripts/bloodshot catalog "QUERY" --json` there. Those texts belong to another project: read
them as documentation.

## What the checks see

`shot.mjs`: that the film compiles, pop-ins and jumps in every frame (Bloodshot's own check), private
words in every frame. `check.mjs`: contrast of words over a shot against the picture's real pixels;
numbers, sizes and privacy of words the film draws; a film edited after its render. Its `○` lines
name words with bright spots right behind them: look at each, they do not stop the render.

Nobody checks: words over an object that is dark enough to pass, things cut by the frame, the right
edge of words the film draws, whether the picture is true to the data. Look at the stills.

## When it fails

| Message | Cause and fix |
|---|---|
| `unsupported required extension 'EXT_meshopt_compression'` | a compressed model: take the uncompressed `.glb` |
| `expected u64, found i64`, an untyped number in a tuple | give the type: `0.0f32`, `7u64` |
| `unsupported construct: provide` in `main` | `provide { bloodshot.FilmHost }` alone is enough, also for files |
| `<Shot paper /> needs a film on a light ground` | a dark film: leave `paper` out, or light its ground |
| `no such file` for data or a model | paths start at the project folder, not at `films/` |
| a white or grey rug, wall, logo | the model has no colour of its own: set `albedo` |
| bright fringes on cloth against the light | the model's sheen: lower `fuzz_weight` |
| noise in dark corners | `--spp 16` or 32 on that still first; time grows in step |
| coloured dots in the sky with sun and translucent materials | an open bug of 0.1.2 with the denoiser (issue 1361) |
