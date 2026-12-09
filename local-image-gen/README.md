# local-image-gen

Make and edit pictures on your Mac with MiniMax H3-Image, an open image model that draws
photographs, illustrations, posters and signs at 4 to 16 megapixels and edits an image from up to
16 references. Nothing is sent anywhere.

It is a Claude Code skill (`SKILL.md`, which Claude reads) plus three Python scripts (`scripts/`).
This README is for people.

## How it works, in one paragraph

The model wants a long, precise English description of the whole picture: what is in it, where,
in what light, through which lens, with what exact lettering. MiniMax ships a separate 27B model
that writes such descriptions from short requests; this skill drops it and lets Claude do that
part instead, so you can ask in a few words, in any language. Claude picks the picture's shape for
where it will be used, writes the description, renders one or several variants, then looks at
them, checking any lettering letter by letter in full-resolution crops, because the model gets
non-Latin letters wrong about half the time.

## Licence of the model

The weights are under the MiniMax H3-Image Community License, not MIT. It does not allow use in the
US, the EU, the UK or South Korea; a company (with affiliates) earning over 1 million USD a year,
and any hosted service, needs written permission from MiniMax; outputs may not be used to train
other models; a commercial product must show "MiniMax-H3-Image" in its interface. Read
[the licence](https://huggingface.co/MiniMaxAI/MiniMax-H3-Image/blob/main/LICENSE) before using it
for work. The skill's own files are MIT.

## Set up (once)

You need an Apple Silicon Mac with **64 GB of memory** (one picture peaks at about 35 GB), about
**100 GB of free disk**, `uv` (`brew install uv`) and internet for the first run.

```bash
python3 scripts/doctor.py --install    # code, Python environment, then ~93 GB of weights
python3 scripts/doctor.py              # prints "ready" when everything is in place
```

Everything goes to `~/opt/h3-image` (set `H3_IMAGE_HOME` to change it). The weights are the
[devin-lai lossless packed BF16 conversion](https://huggingface.co/devin-lai/MiniMax-H3-Image-mlx)
(27 GiB) plus the MiniMax-H3 text encoder (62 GiB). If you already downloaded them with
`h3-mlx download --variant packed12`, link them instead: `--install --weights-from DIR`.

## Use

Ask Claude in any language: "draw a picture for a post: ...", "make a 16:9 header with ...",
"turn this photo into ...". Or run the script yourself with a caption you wrote:

```bash
python3 scripts/generate.py --caption-file caption.txt --ratio 4:5 --seeds 42,7,11 -o out/picture.png
python3 scripts/generate.py --caption-file edit.txt -i photo.png --size 2368x1760 -o out/edit.png
```

On an M5 Max a 4 MP picture takes about 45 seconds, 16 MP about 3.5 minutes, an edit about two
minutes. [references/captions.md](references/captions.md) explains how to write the description.

## Choosing this build

Three MLX builds of H3-Image were tested side by side on an M5 Max (64 GB): nativ-community 4-bit
through mlx-vlm, Anionex h3-image-mlx INT8, and devin-lai lossless BF16. Speed was within 30 % of
each other, Cyrillic lettering was right in about half of the signs for all three, and the BF16
build looked best to the person who compared them. The 4-bit build makes the cleanest edits but
needs ~52 GB for them; the INT8 build is the fastest and needs the least memory but over-sharpened
two of five edits.
