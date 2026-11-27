"""Design a fictional voice from a description, for a speaker who is not a real person (a third
participant, a narrator, a test caller). Nobody's voice is cloned, so no consent is involved.

Without a reference, every OmniVoice generation invents a new voice; so this renders one reference
sentence a few times (different seeds), keeps the takes the ASR hears word for word, and writes them
as candidates. Pass the one you want to render.py like any cloned reference: every turn then keeps
that same voice.

The description goes to OmniVoice's `instruct`: comma-separated attributes such as
"female, middle-aged, low pitch" or "male, elderly, low pitch" (gender, age, pitch, accent).
Measured: female descriptions gave a median F0 of 230-270 Hz, "male, elderly" about 150 Hz.

Run in the TTS environment, plus ASR:
  HF_HUB_OFFLINE=1 uv run --no-project --python 3.12 --with "mlx-audio==0.6.1" \
    --with "transformers==5.20.2" --with parakeet-mlx python design.py --key C \
    --describe "female, middle-aged, low pitch" --lang en --out voices [--n 4] [--line "..."]
Writes voices/C/cand_NN.wav + .txt (the exact sentence) + .json (description, seed, what ASR heard).
"""

import argparse
import difflib
import glob
import json
import os
import re

import mlx.core as mx
import numpy as np
from mlx_audio.audio_io import write as audio_write
from mlx_audio.tts.utils import load_model

import asr

LINES = {
    "ru": "Добрый день, коллеги. Я посмотрела материалы, и у меня есть пара вопросов по срокам и по бюджету.",
    "en": "Good afternoon, everyone. I went through the materials, and I have a couple of questions about the timeline.",
}


def words(s):
    return re.findall(r"[^\W_]+", s.lower().replace("ё", "е"))


def f0_median(y, sr):
    """Rough median pitch by autocorrelation over voiced 40 ms frames (no extra packages)."""
    n, out = int(0.04 * sr), []
    for i in range(0, len(y) - n, n):
        f = y[i : i + n] - np.mean(y[i : i + n])
        if np.sqrt(np.mean(f**2)) < 0.02:
            continue
        ac = np.correlate(f, f, "full")[n - 1 :]
        lo, hi = int(sr / 400), int(sr / 70)
        k = lo + int(np.argmax(ac[lo:hi]))
        if ac[k] > 0.3 * ac[0]:
            out.append(sr / k)
    return float(np.median(out)) if out else float("nan")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--key", required=True)
    ap.add_argument("--describe", required=True, help='e.g. "female, middle-aged, low pitch"')
    ap.add_argument("--lang", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--n", type=int, default=4, help="takes to try")
    ap.add_argument("--line", help="reference sentence (6-9 s when spoken); default per language")
    ap.add_argument("--model", default="k2-fsa/OmniVoice")
    a = ap.parse_args()
    line = a.line or LINES.get(a.lang)
    if not line:
        raise SystemExit(f"no default sentence for {a.lang!r}: pass --line in that language")
    model = load_model(a.model)
    d = os.path.join(a.out, a.key)
    os.makedirs(d, exist_ok=True)
    n_c = len(glob.glob(os.path.join(d, "cand_*.wav")))
    kept = 0
    for seed in range(a.n):
        mx.random.seed(seed)
        r = next(model.generate(text=line, language=a.lang, instruct=a.describe))
        y = np.array(r.audio, dtype=np.float32)
        heard = asr.transcribe(y, a.lang, r.sample_rate)[0]
        sm = difflib.SequenceMatcher(None, words(line), words(heard))
        errors = sum(max(i2 - i1, j2 - j1) for tag, i1, i2, j1, j2 in sm.get_opcodes() if tag != "equal")
        dur, f0 = len(y) / r.sample_rate, f0_median(y, r.sample_rate)
        status = "kept" if errors == 0 and 5.5 <= dur <= 9.5 else "dropped"
        print(f"seed {seed}: {dur:4.1f}s  F0 ~{f0:4.0f} Hz  errors {errors}  {status}  | {heard}")
        if status == "dropped":
            continue
        n_c += 1
        kept += 1
        path = os.path.join(d, f"cand_{n_c:02d}.wav")
        audio_write(path, y, r.sample_rate)
        open(path[:-4] + ".txt", "w", encoding="utf-8").write(line + "\n")
        json.dump({"designed": True, "describe": a.describe, "seed": seed, "asr": heard, "f0_median_hz": round(f0), "duration_s": round(dur, 2)}, open(path[:-4] + ".json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"{a.key}: {kept} designed candidates in {d}" + ("" if kept else " (none kept: change the description or --line, or raise --n)"))


if __name__ == "__main__":
    main()
