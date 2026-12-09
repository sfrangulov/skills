#!/usr/bin/env python3
"""Make review images of generated pictures, for reading them with an image-viewing tool.

  grid IMG [-o OUT.jpg]            the whole image at 1024 px with a grid labelled in FULL-resolution
                                   pixels, to find the box of a sign, a face or a hand
  crop IMG x0,y0,x1,y1 [-o OUT]    that box from the full-resolution file, enlarged or kept at 1:1,
                                   never shrunk below 1:1 unless wider than 1600 px
  sheet IMG... [-o OUT.jpg]        several images side by side (seeds, before/after), labelled

Lettering, fingers and faces cannot be judged from a downscaled preview: a wrong letter (ф drawn
as р, т as п) only shows in a full-resolution crop. Needs Pillow: run it with the runtime's Python,
  ~/opt/h3-image/.venv/bin/python scripts/inspect_image.py grid out.png
Prints the path of the image it wrote.
"""

import argparse
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


def font(size):
    for path in ("/System/Library/Fonts/Helvetica.ttc", "/System/Library/Fonts/SFNS.ttf"):
        try:
            return ImageFont.truetype(path, size)
        except OSError:
            continue
    return ImageFont.load_default()


def label(im, text, f):
    d = ImageDraw.Draw(im)
    box = d.textbbox((0, 0), text, font=f)
    d.rectangle((0, 0, box[2] + 16, box[3] + 10), fill="black")
    d.text((8, 4), text, fill="white", font=f)
    return im


def grid(img, out):
    im = Image.open(img).convert("RGB")
    W, H = im.size
    scale = 1024 / max(W, H)
    small = im.resize((round(W * scale), round(H * scale)), Image.LANCZOS)
    d, f = ImageDraw.Draw(small), font(16)
    step = 256 if max(W, H) <= 2560 else 512
    for x in range(step, W, step):
        d.line((x * scale, 0, x * scale, small.height), fill=(255, 0, 0), width=1)
        d.text((x * scale + 3, 3), str(x), fill=(255, 255, 0), font=f, stroke_width=2, stroke_fill="black")
    for y in range(step, H, step):
        d.line((0, y * scale, small.width, y * scale), fill=(255, 0, 0), width=1)
        d.text((3, y * scale + 3), str(y), fill=(255, 255, 0), font=f, stroke_width=2, stroke_fill="black")
    small.save(out, quality=88)


def crop(img, box, out):
    im = Image.open(img).convert("RGB")
    x0, y0, x1, y1 = (int(v) for v in box.split(","))
    x0, y0, x1, y1 = max(0, x0), max(0, y0), min(im.width, x1), min(im.height, y1)
    c = im.crop((x0, y0, x1, y1))
    if c.width > 1600:
        print("inspect: crop is wider than 1600 px and was shrunk; crop narrower to check letters at 1:1",
              file=sys.stderr)
        c = c.resize((1600, round(c.height * 1600 / c.width)), Image.LANCZOS)
    elif c.width < 800:
        k = 800 / c.width
        c = c.resize((800, round(c.height * k)), Image.LANCZOS)
    label(c, f"{Path(img).name} [{x0},{y0},{x1},{y1}]", font(20)).save(out, quality=92)


def sheet(imgs, out):
    tiles = []
    for p in imgs:
        im = Image.open(p).convert("RGB")
        im = im.resize((700, round(im.height * 700 / im.width)), Image.LANCZOS)
        tiles.append(label(im, Path(p).name, font(20)))
    cols = 3 if len(tiles) > 4 else 2 if len(tiles) > 1 else 1
    rows = [tiles[i:i + cols] for i in range(0, len(tiles), cols)]
    H = sum(max(t.height for t in r) for r in rows) + 10 * len(rows)
    cv = Image.new("RGB", (cols * 710, H), "white")
    y = 0
    for r in rows:
        for i, t in enumerate(r):
            cv.paste(t, (i * 710, y))
        y += max(t.height for t in r) + 10
    cv.save(out, quality=88)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    g = sub.add_parser("grid"); g.add_argument("img"); g.add_argument("-o")
    c = sub.add_parser("crop"); c.add_argument("img"); c.add_argument("box"); c.add_argument("-o")
    s = sub.add_parser("sheet"); s.add_argument("imgs", nargs="+"); s.add_argument("-o")
    a = p.parse_args()
    first = Path(a.img if a.cmd != "sheet" else a.imgs[0])
    tag = a.cmd + ("-" + a.box.replace(",", "-") if a.cmd == "crop" else "")
    out = Path(a.o) if a.o else first.with_name(f"{first.stem}.{tag}.jpg")
    if a.cmd == "grid":
        grid(a.img, out)
    elif a.cmd == "crop":
        crop(a.img, a.box, out)
    else:
        sheet(a.imgs, out)
    print(out)


if __name__ == "__main__":
    main()
