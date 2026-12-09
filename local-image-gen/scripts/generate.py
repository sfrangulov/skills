#!/usr/bin/env python3
"""Render images with MiniMax H3-Image on this Mac through the devin-lai MLX runtime.

  python3 scripts/generate.py --caption-file cafe.txt --ratio 4:5 --seeds 42,7,11 -o out/cafe.png
  python3 scripts/generate.py --caption "The target image ..." -i photo.png -o out/edit.png

The caption is the full, detailed English description of the whole image (references/captions.md),
never the user's short request. Size: --ratio W:H at --mp megapixels (default 1:1 at 4 MP), or an
exact --size WxH; both sides become multiples of 32. Each image is a fresh process: about 45 s at
4 MP plus ~30 s the first time (kernel compilation), ~35 GB of memory, one image at a time.

Writes OUT.png (OUT-s<seed>.png for several seeds), the caption as OUT.txt and a record with
timings and memory as OUT.json. Exit codes: 0 all images written, 1 some failed, 2 setup error.
Environment: H3_IMAGE_HOME (default ~/opt/h3-image) holds .venv, model and cache; see doctor.py.
"""

import argparse
import json
import math
import os
import re
import subprocess
import sys
import time
from pathlib import Path

TUNED = ["--compile-blocks", "--eval-every", "0", "--prefetch-blocks", "4", "--compile-vae",
         "--vae-batch", "4", "--kernel", "metal-qk-exact", "--tune-matmul"]
NEEDED_GB = 38


def size_for(ratio, mp):
    a, b = (int(x) for x in ratio.split(":"))
    area = mp * 1024 * 1024
    w = math.sqrt(area * a / b)
    return int(round(w / 32) * 32), int(round(w * b / a / 32) * 32)


def available_gb():
    """Free + inactive + speculative + purgeable pages: what a new process can get without swap."""
    try:
        out = subprocess.run(["vm_stat"], capture_output=True, text=True, check=True).stdout
    except (OSError, subprocess.CalledProcessError):
        return None
    m = re.search(r"page size of (\d+)", out)
    if not m:
        return None
    page = int(m.group(1))
    pages = 0
    for key in ("Pages free", "Pages inactive", "Pages speculative", "Pages purgeable"):
        m = re.search(rf"{key}:\s+(\d+)", out)
        pages += int(m.group(1)) if m else 0
    return pages * page / 1e9


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    src = p.add_mutually_exclusive_group(required=True)
    src.add_argument("--caption", help="the full English caption")
    src.add_argument("--caption-file", type=Path, help="file with the full English caption")
    p.add_argument("--ratio", default="1:1", help="aspect ratio W:H (default 1:1)")
    p.add_argument("--mp", type=float, default=4.0, help="megapixels, 4 to 16 (default 4; 16 takes ~5x longer)")
    p.add_argument("--size", help="exact WIDTHxHEIGHT instead of --ratio/--mp")
    p.add_argument("--seeds", default="42", help="comma-separated seeds, one image each (default 42)")
    p.add_argument("-i", "--image", action="append", default=[], type=Path,
                   help="reference image for editing, in <Picture N> order; repeat up to 16")
    p.add_argument("-o", "--out", required=True, type=Path, help="output PNG path")
    p.add_argument("--home", type=Path, default=Path(os.environ.get("H3_IMAGE_HOME", "~/opt/h3-image")).expanduser())
    a = p.parse_args()

    caption = (a.caption if a.caption is not None else a.caption_file.read_text()).strip()
    if len(caption.split()) < 40:
        print("generate: warning: the caption has under 40 words; H3-Image wants a detailed English "
              "description of the whole image (references/captions.md)", file=sys.stderr)
    cli, model = a.home / ".venv" / "bin" / "h3-mlx", a.home / "model"
    if not cli.exists() or not (model / "text_encoder").exists():
        print(f"generate: no runtime or weights under {a.home}; run: python3 scripts/doctor.py", file=sys.stderr)
        return 2
    for ref in a.image:
        if not ref.exists():
            print(f"generate: reference not found: {ref}", file=sys.stderr)
            return 2
    if a.size:
        width, height = (int(x) for x in a.size.lower().split("x"))
        width, height = round(width / 32) * 32, round(height / 32) * 32
    else:
        width, height = size_for(a.ratio, a.mp)
    seeds = [int(s) for s in a.seeds.split(",") if s.strip()]
    free = available_gb()
    if free is not None and free < NEEDED_GB:
        print(f"generate: warning: about {free:.0f} GB of memory is free and H3-Image needs ~{NEEDED_GB} GB; "
              "close large apps or unload local LLMs first, or expect swapping", file=sys.stderr)

    a.out.parent.mkdir(parents=True, exist_ok=True)
    failed = 0
    for seed in seeds:
        out = a.out if len(seeds) == 1 else a.out.with_name(f"{a.out.stem}-s{seed}{a.out.suffix or '.png'}")
        out = out.with_suffix(".png").resolve()
        cmd = [str(cli), "generate", "--model", str(model), "--text-encoder", str(model / "text_encoder"),
               "--cache-dir", str(a.home / "cache"), caption, "--width", str(width), "--height", str(height),
               "--seed", str(seed), "--output", str(out), *TUNED]
        for ref in a.image:
            cmd += ["--image", str(ref.resolve())]
        t = time.perf_counter()
        run = subprocess.run(cmd, capture_output=True, text=True, env={**os.environ, "MLX_ENABLE_TF32": "0"})
        wall = time.perf_counter() - t
        if run.returncode != 0 or not out.exists():
            failed += 1
            tail = "\n".join((run.stderr or run.stdout).strip().splitlines()[-8:])
            print(f"generate: seed {seed} failed (exit {run.returncode}):\n{tail}", file=sys.stderr)
            continue
        try:
            rec = json.loads(run.stdout[run.stdout.index("{"):])
        except ValueError:
            rec = {}
        mem = rec.get("memory", {})
        record = {"caption": caption, "width": width, "height": height, "seed": seed,
                  "references": [str(r.resolve()) for r in a.image], "wall_s": round(wall, 1),
                  "timings": rec.get("timings"), "memory": mem}
        out.with_suffix(".txt").write_text(caption + "\n")
        out.with_suffix(".json").write_text(json.dumps(record, indent=1, ensure_ascii=False) + "\n")
        peak = mem.get("process_lifetime_peak_physical_gb")
        print(f"{out}  {width}x{height}  seed {seed}  {wall:.0f} s" + (f"  peak {peak:.0f} GB" if peak else ""))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
