"""Compare speaking style between real and synthetic speech: articulation rate (syllables per
second of speech, pauses over 0.25 s left out) and intonation spread (std of F0 in semitones).
Use it to set render.py --pace and assemble.py --expand from evidence, per speaker.

Run in the audio environment:
  uv run --no-project --python 3.12 --with librosa --with soundfile --with parakeet-mlx python style.py \
    --lang en "real A=voices/A/real_*.wav" "synth A=out/turns/*_A.wav"
Measure turns (out/turns/), never whole tracks: silence and room tone corrupt pitch tracking.
Each argument is NAME=glob; prints the median per group.
"""

import argparse
import glob
import re

import librosa
import numpy as np

import asr

# Vowel letters as a syllable count: Latin and Cyrillic scripts. Extend for other scripts.
VOWELS = re.compile(r"[аеёиоуыэюяaeiouyàâäéèêëîïôöùûüÿæœáíóúñåø]", re.I)


def measure(path, lang):
    y, sr = librosa.load(path, sr=16000)
    syllables = len(VOWELS.findall(asr.transcribe(path, lang)[0]))
    iv = librosa.effects.split(y, top_db=35, frame_length=512, hop_length=128)
    speech = 0.0
    for i, (a, b) in enumerate(iv):
        speech += (b - a) / sr
        if i + 1 < len(iv) and (iv[i + 1][0] - b) / sr < 0.25:
            speech += (iv[i + 1][0] - b) / sr
    f0, v, _ = librosa.pyin(y, fmin=60, fmax=400, sr=sr, frame_length=1024)
    f0 = f0[v & ~np.isnan(f0)]
    spread = float(np.std(12 * np.log2(f0 / np.median(f0)))) if len(f0) > 20 else np.nan
    rate = syllables / speech if speech > 0.5 and syllables >= 6 else np.nan
    return rate, spread


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("groups", nargs="+")
    ap.add_argument("--lang", required=True, help="language code, e.g. en, ru")
    a = ap.parse_args()
    for g in a.groups:
        name, pattern = g.split("=", 1)
        files = sorted(glob.glob(pattern))
        if not files:
            print(f"{name}: no files for {pattern}")
            continue
        vals = np.array([measure(p, a.lang) for p in files], dtype=float)
        print(f"{name:24s} n={len(files):3d}  rate {np.nanmedian(vals[:, 0]):4.2f} syl/s  F0 spread {np.nanmedian(vals[:, 1]):4.2f} st")


if __name__ == "__main__":
    main()
