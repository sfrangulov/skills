"""Check an assembled dialogue before anyone listens to it. Prints PASS / WARN lines.
Exits 0 when every line is PASS, 1 on any WARN, 2 when it could not run: timeline.json, mix.wav or a
speaker's track is missing, no language is known, the speech recognizer does not start, or it broke.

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
import sys
import traceback

import librosa
import numpy as np
import pyloudnorm as pyln
import soundfile as sf

import asr

SR = 24000
WARNINGS = []


def report(ok, text):
    """One PASS / WARN line; a WARN is remembered so the exit code can say so."""
    print(f"{'PASS' if ok else 'WARN'} {text}")
    if not ok:
        WARNINGS.append(text)


def cannot_run(why):
    """Exit code 2 with the reason: nothing was measured, which is neither a PASS nor a WARN."""
    print(f"check.py: {why}", file=sys.stderr)
    return 2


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
    tl_path = os.path.join(a.out, "timeline.json")
    if not os.path.isfile(tl_path):
        return cannot_run(f"no timeline.json in {a.out}")
    tl = json.load(open(tl_path, encoding="utf-8"))
    timeline = tl["items"] if isinstance(tl, dict) else tl
    lang = a.lang or (tl.get("lang") if isinstance(tl, dict) else None)
    if not lang:
        return cannot_run("pass --lang: timeline.json records no language")
    mix = os.path.join(a.out, "mix.wav")
    missing = [f"tracks/{k}.wav" for k in sorted({i["spk"] for i in timeline} - set(tracks))]
    missing += [] if os.path.isfile(mix) else ["mix.wav"]
    if missing:
        return cannot_run(f"no {', '.join(missing)} in {a.out}")
    meter = pyln.Meter(SR)

    louds = {}
    for k, y in tracks.items():
        c = clicks(y)
        report(not c, f"clicks in {k}: {len(c)}" + (f" at {[round(i / SR, 2) for i in c[:8]]} s" if c else ""))
        louds[k] = meter.integrated_loudness(y)
        db = frames_db(y)
        active = np.convolve((db > -45).astype(float), np.ones(81), mode="same") > 0
        quiet = db[active & (db < -45)]
        if len(quiet):
            med = float(np.median(quiet))
            report(med < -62, f"pause noise in {k}: median {med:.0f} dB (word edges reach {np.percentile(quiet, 90):.0f} dB)")
    spread = max(louds.values()) - min(louds.values()) if louds else 0
    report(spread <= 1.5, f"loudness: " + ", ".join(f"{k} {v:.1f} LUFS" for k, v in louds.items()) + f" (spread {spread:.1f} LU)")

    for item in timeline:
        if item["main"] or not item.get("over_spk"):
            continue
        other = tracks[item["over_spk"]][int(item["start"] * SR) : int(item["end"] * SR)]
        talk = float(np.mean(frames_db(other) > -40)) if len(other) > 480 else 0.0
        dur = item["end"] - item["start"]
        ok = talk >= 0.4 and dur <= 0.9
        report(ok, f"backchannel «{item['text']}» {item['spk']} at {item['start']:.1f}s, {dur:.2f}s, over {item['over_spk']}'s speech {100 * talk:.0f}%")

    total = max(i["end"] for i in timeline)
    cut_off = sum(1 for i in timeline if i["main"] and i["text"].endswith("—"))
    n_bc = sum(1 for i in timeline if not i["main"])
    print(f"INFO length {total:.1f}s, {sum(1 for i in timeline if i['main'])} turns, {n_bc} backchannels, {cut_off} interrupted turns")

    try:
        heard = asr.transcribe(mix, lang)[0]
    except (Exception, SystemExit) as e:  # asr.py leaves with SystemExit and a message, which would exit 1
        return cannot_run(f"speech recognition did not run, so the words are not checked: {e}")
    norm = lambda s: re.findall(r"[^\W_]+", s.lower().replace("ё", "е"))
    want = norm(" ".join(i["text"] for i in sorted(timeline, key=lambda i: i["start"]) if i["main"]))
    got = norm(heard)
    sm = difflib.SequenceMatcher(None, want, got)
    wer = sum(max(i2 - i1, j2 - j1) for tag, i1, i2, j1, j2 in sm.get_opcodes() if tag != "equal") / max(1, len(want))
    report(wer < 0.12, f"round trip: word error {100 * wer:.0f}% over {len(want)} scripted words (numbers written as digits by the ASR count as errors)")
    return 1 if WARNINGS else 0


if __name__ == "__main__":
    try:
        code = main()
    except Exception as e:
        traceback.print_exc()
        code = cannot_run(f"stopped by an error: {e}")
    sys.exit(code)
