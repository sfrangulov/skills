---
name: local-image-gen
description: Use when asked to generate, draw or edit a picture, photo, illustration, poster, card, cover or sign locally on an Apple Silicon Mac without a cloud service, or to change an existing image by reference - e.g. «нарисуй», «сгенерируй картинку», «сделай фото», «картинка для поста», «поменяй на картинке», «отредактируй фото» - and when such a local image comes out with misspelled lettering, gibberish text, the wrong shape for its use, or an over-sharpened look.
---

# Local image generation with MiniMax H3-Image

## Overview

MiniMax H3-Image (33B diffusion transformer, 6 fixed steps, no guidance or negative prompt,
4 to 16 MP, edits with up to 16 reference images) runs natively on the Mac through the
devin-lai MLX runtime with lossless BF16 weights. Everything stays on the machine.

**You are the prompt expander.** The model was trained on long English descriptions of the whole
image and has no other control. Turn every request, in any language, into a detailed English
caption following [references/captions.md](references/captions.md); a short prompt passed
through gives a flat, generic picture. **You cannot watch it render**, so you judge every result
by looking at it, and lettering only in full-resolution crops.

Measured on an M5 Max with 64 GB, one image per process:

| Job | Time | Peak memory |
|---|---|---|
| 4 MP (2048x2048), new image | ~45 s; ~75 s the first time after install | ~33 GB |
| 16 MP (4096x4096) | ~210 s | ~36 GB |
| Edit with one reference, 4 MP | 100-125 s | ~35 GB |

## Before the first image

1. `python3 scripts/doctor.py` must print `ready`. Otherwise follow its `->` lines. A fresh
   install downloads ~93 GB (`--install`); ask the user before starting it.
2. Licence (MiniMax H3-Image Community License): no use in the US, EU, UK or South Korea;
   written permission from MiniMax if the user's company with affiliates earns over 1 million USD
   a year, or for any hosted service; outputs may not train other models; a commercial product must
   show "MiniMax-H3-Image" in its interface. Personal images are fine. For work or client
   deliverables, say this in one line and ask whether the company has a MiniMax agreement.
3. Memory: one image needs ~35 GB. If `generate.py` warns that memory is short, unload local
   LLM servers or close large apps before running. Run one generation at a time, never two.
   On battery the Mac is slower; mention it if times matter.

## Making an image

1. **Read the request**: what it is for (post, story, slide, poster, avatar), the subject, any
   lettering and its exact words, reference images. Make reasonable assumptions instead of asking.
2. **Choose the aspect ratio** from the deliverable before writing details
   ([captions.md, Aspect ratio](references/captions.md#aspect-ratio)): a feed post 4:5 or 1:1, a
   story 9:16, a slide or header 16:9, a poster 2:3. Size: 4 MP unless the user needs print
   quality (`--mp 16`).
3. **Write the caption** to a file next to the outputs, following the recipe in captions.md.
   Keep the user's exact lettering; if you shorten or change it, say so in the report.
4. **Seeds**: one for a scene without lettering; three (`--seeds 42,7,11`) for any lettering in a
   non-Latin script, for long or small text, or when the user wants options.
5. **Render**:
   ```bash
   python3 scripts/generate.py --caption-file out/cafe.txt --ratio 4:5 --seeds 42,7,11 -o out/cafe.png
   ```
6. **Review** (Pillow is in the runtime's Python):
   ```bash
   PY=~/opt/h3-image/.venv/bin/python
   $PY scripts/inspect_image.py sheet out/cafe-s42.png out/cafe-s7.png out/cafe-s11.png  # read it
   $PY scripts/inspect_image.py grid out/cafe-s42.png      # find text boxes, in full-res pixels
   $PY scripts/inspect_image.py crop out/cafe-s42.png 600,300,1500,700
   ```
   Read the sheet for composition, then every lettering region in a full-resolution crop, letter
   by letter against the requested words (a "ф" drawn as "р", a "т" as "п" is invisible in a
   preview). Also look for unrequested gibberish text on menus, posters and screens, and for broken
   hands and faces in large figures.
7. **Report**: the chosen file(s), size, time, what you checked and every defect you saw, stated
   plainly. Offer the next step: more seeds, a changed caption, an edit, or (for lettering that
   keeps failing) a text-free version to letter in an editor.

## Editing an existing image

Pass references with `-i` in order and write the three-part edit caption from
[captions.md, Editing](references/captions.md#editing-with-reference-images): name the reused
parts as `<Subject N>` from `<Picture N>`, give each one a preserved/changed clause, then describe
only what changes. Keep the reference's shape: `--size` equal to the reference rounded to
multiples of 32, unless the user asks for a different canvas (then describe the new area).
A new canvas means the model redraws the scene around the kept subjects rather than cropping the
photo: tell the user the background is redrawn and the subject may come out smaller.
Some edits come out over-sharpened and "crunchy" (harsh fur, noisy flat walls); if you see that,
rerun with another seed or at 2048x2048 and compare.

## Quick reference

| Need | Command or rule |
|---|---|
| Check or install | `python3 scripts/doctor.py [--install [--weights-from DIR]]` |
| New image | `python3 scripts/generate.py --caption-file F --ratio W:H [--mp 4..16] [--seeds a,b,c] -o OUT.png` |
| Edit | add `-i REF.png` (repeat in `<Picture N>` order) and `--size WxH` of the reference |
| Look at results | `inspect_image.py sheet / grid / crop` with the runtime's Python |
| Outputs | `OUT.png` or `OUT-s<seed>.png`, caption `.txt`, record `.json` (timings, memory) |
| Install location | `H3_IMAGE_HOME`, default `~/opt/h3-image` (`runtime/`, `.venv/`, `model/`, `cache/`) |

## Common mistakes

| Mistake | Instead |
|---|---|
| Passing the user's short request, or a Russian sentence, as the prompt | Write the full English caption; quote lettering in its own language |
| Judging lettering from the preview or sheet | Crop every text region at full resolution and read it letter by letter |
| Quietly changing the requested words to dodge hard letters | Keep the words and render more seeds; if you change them, say so |
| Picking the ratio from the scenery ("a wide street", "cinematic") | Pick it from the deliverable and the main subject first |
| Two generations at once, or one next to a loaded local LLM | One at a time; free ~35 GB first |
| 16 MP by default | 4 MP; 16 MP only for print or heavy cropping (about five times slower) |
| Using the model for work deliverables without a word on the licence | One line on the licence, then ask about a MiniMax agreement |
