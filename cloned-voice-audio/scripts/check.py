"""Check an assembled dialogue before anyone listens to it. Prints PASS / WARN lines.

- clicks: isolated sample jumps (a spike with quiet on both sides; plosive onsets are not counted);
- loudness: speech loudness (EBU R128) per track, and the spread between tracks;
- pause noise: the level of the quiet frames inside each speaker's own turns;
- backchannels: how much of each one runs over the other speaker's speech (from timeline.json);
- round trip: the mix transcribed back and compared with the scripted words.

Run in the audio environment:
  uv run --no-project --python 3.12 --with librosa --with soundfile --with pyloudnorm \
    --with parakeet-mlx python check.py OUT
"""

import argparse
import difflib
import glob
import json
import os
import re
import librosa
import numpy as np
import pyloudnorm as pyln
import soundfile as sf

import asr

SR = 24000


def frames_db(y, hop=240):
    return 20 * np.log10(librosa.feature.rms(y=y, frame_length=480, hop_length=hop)[0] + 1e-9)


def clicks(y):
    """A click is a discontinuity: one or two samples jump, the rest of the next 3 ms does not.
    A plosive burst (the release of т, к, п) is noise lasting 5-20 ms and is not counted."""
    d = np.abs(np.diff(y))
    found, w3 = [], int(0.003 * SR)
    for i in np.flatnonzero(d > max(0.004, 0.025 * float(np.abs(y).max()))):
        win = d[max(0, i - w3) : i + w3]
        if np.count_nonzero(win > 0.35 * d[i]) > 3:
            continue
        if not found or i - found[-1] > int(0.02 * SR):
            found.append(i)
    return found


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("out")
    ap.add_argument("--lang", help="defaults to the language assemble.py recorded")
    a = ap.parse_args()
    tracks = {os.path.basename(p)[:-4]: sf.read(p, dtype="float32")[0] for p in sorted(glob.glob(os.path.join(a.out, "tracks", "*.wav")))}
    tl = json.load(open(os.path.join(a.out, "timeline.json"), encoding="utf-8"))
    timeline = tl["items"] if isinstance(tl, dict) else tl
    lang = a.lang or (tl.get("lang") if isinstance(tl, dict) else None)
    if not lang:
        raise SystemExit("pass --lang")
    meter = pyln.Meter(SR)

    louds = {}
    for k, y in tracks.items():
        c = clicks(y)
        print(f"{'PASS' if not c else 'WARN'} clicks in {k}: {len(c)}" + (f" at {[round(i / SR, 2) for i in c[:8]]} s" if c else ""))
        louds[k] = meter.integrated_loudness(y)
        db = frames_db(y)
        active = np.convolve((db > -45).astype(float), np.ones(81), mode="same") > 0
        quiet = db[active & (db < -45)]
        if len(quiet):
            med = float(np.median(quiet))
            print(f"{'PASS' if med < -62 else 'WARN'} pause noise in {k}: median {med:.0f} dB (word edges reach {np.percentile(quiet, 90):.0f} dB)")
    spread = max(louds.values()) - min(louds.values()) if louds else 0
    print(f"{'PASS' if spread <= 1.5 else 'WARN'} loudness: " + ", ".join(f"{k} {v:.1f} LUFS" for k, v in louds.items()) + f" (spread {spread:.1f} LU)")

    for item in timeline:
        if item["main"] or not item.get("over_spk"):
            continue
        other = tracks[item["over_spk"]][int(item["start"] * SR) : int(item["end"] * SR)]
        talk = float(np.mean(frames_db(other) > -40)) if len(other) > 480 else 0.0
        dur = item["end"] - item["start"]
        ok = talk >= 0.4 and dur <= 0.9
        print(f"{'PASS' if ok else 'WARN'} backchannel «{item['text']}» {item['spk']} at {item['start']:.1f}s, {dur:.2f}s, over {item['over_spk']}'s speech {100 * talk:.0f}%")

    total = max(i["end"] for i in timeline)
    cut_off = sum(1 for i in timeline if i["main"] and i["text"].endswith("—"))
    n_bc = sum(1 for i in timeline if not i["main"])
    print(f"INFO length {total:.1f}s, {sum(1 for i in timeline if i['main'])} turns, {n_bc} backchannels, {cut_off} interrupted turns")

    mix = os.path.join(a.out, "mix.wav")
    heard = asr.transcribe(mix, lang)[0]
    norm = lambda s: re.findall(r"[^\W_]+", s.lower().replace("ё", "е"))
    want = norm(" ".join(i["text"] for i in sorted(timeline, key=lambda i: i["start"]) if i["main"]))
    got = norm(heard)
    sm = difflib.SequenceMatcher(None, want, got)
    wer = sum(max(i2 - i1, j2 - j1) for tag, i1, i2, j1, j2 in sm.get_opcodes() if tag != "equal") / max(1, len(want))
    print(f"{'PASS' if wer < 0.12 else 'WARN'} round trip: word error {100 * wer:.0f}% over {len(want)} scripted words (numbers written as digits by the ASR count as errors)")


if __name__ == "__main__":
    main()
