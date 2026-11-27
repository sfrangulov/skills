"""Rank reference candidates: how close their clones sound to the real voice, and how clean they are.

For each voice dir: the real voice = the centroid of real_*.wav speaker embeddings (Resemblyzer).
Per candidate: mean cosine similarity of its probe clones to that centroid, the candidate's noise
floor (10th percentile of 20 ms frame level) and its F0 spread. Also prints the ceiling (real clips
against the other real clips) and the floor (this voice against the other voices' centroids).

Run in the similarity environment:
  uv run --no-project --python 3.12 --with resemblyzer --with "setuptools<70" python score_refs.py voices/A voices/B
"""

import glob
import os
import sys

import librosa
import numpy as np
from resemblyzer import VoiceEncoder, preprocess_wav

enc = VoiceEncoder("cpu", verbose=False)


def emb(path):
    return enc.embed_utterance(preprocess_wav(path))


def unit(v):
    return v / np.linalg.norm(v)


def floor_db(path):
    y, _ = librosa.load(path, sr=24000)
    rms = librosa.feature.rms(y=y, frame_length=480, hop_length=240)[0]
    db = 20 * np.log10(rms + 1e-9)
    db = db[db > -110]  # leave out digital silence (codec DTX), or the floor reads -180 dB
    return float(np.percentile(db, 10)), float(np.percentile(db, 90))


def f0_spread(path):
    y, _ = librosa.load(path, sr=16000)
    f0, v, _ = librosa.pyin(y, fmin=60, fmax=400, sr=16000, frame_length=1024)
    f0 = f0[v & ~np.isnan(f0)]
    return float(np.std(12 * np.log2(f0 / np.median(f0)))) if len(f0) > 20 else float("nan")


def main(dirs):
    real = {}
    for d in dirs:
        clips = sorted(glob.glob(os.path.join(d, "real_*.wav")))
        if len(clips) < 2:
            raise SystemExit(f"{d}: need at least 2 real_*.wav held-out clips")
        real[d] = [emb(p) for p in clips]
    centroid = {d: unit(np.mean(v, axis=0)) for d, v in real.items()}
    for d, v in real.items():
        loo = [float(e @ unit(np.sum(v, axis=0) - e)) for e in v]
        others = [float(np.mean([e @ centroid[o] for e in v])) for o in real if o != d]
        print(f"{d}: real vs real (ceiling) {np.mean(loo):.3f}" + (f"; vs other voices {max(others):.3f}" if others else ""))
    for d in dirs:
        rows = []
        for ref in sorted(glob.glob(os.path.join(d, "cand_*.wav"))):
            name = os.path.basename(ref)[:-4]
            probes = sorted(glob.glob(os.path.join(d, "probe", f"{name}_*.wav")))
            sim = float(np.mean([emb(p) @ centroid[d] for p in probes])) if probes else float("nan")
            lo, hi = floor_db(ref)
            rows.append((sim, name, lo, hi - lo, f0_spread(ref)))
        print(f"\n{d}  (similarity of clones to the real voice; noise floor and SNR of the reference)")
        for sim, name, lo, snr, f0 in sorted(rows, key=lambda r: -np.nan_to_num(r[0], nan=-1)):
            flag = "  NOISY" if lo > -58 else ""
            print(f"  {name}  clones {sim:.3f}  floor {lo:6.1f} dB  SNR {snr:4.1f} dB  F0 spread {f0:4.2f} st{flag}")


if __name__ == "__main__":
    main(sys.argv[1:])
