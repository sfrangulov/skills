"""Generate several takes of every turn of a dialogue script with OmniVoice (mlx-audio).

Each turn is generated whole (never sentence by sentence: every separate generation is another
chance for reference leakage and a prosody restart). Takes: greedy, then sampled at 0.3, 0.3, 0.15,
0.5. A pause marker after a bare word gets an ellipsis so the model pauses there itself.

Script format: one turn per line, `KEY|opts|text`; `#` starts a comment. See SKILL.md.

Run in the TTS environment:
  HF_HUB_OFFLINE=1 uv run --no-project --python 3.12 --with "mlx-audio==0.6.1" \
    --with "transformers==5.20.2" python render.py SCRIPT --lang en --voice A=refs/a.wav \
    --voice B=refs/b.wav [--pace A=1.12 --pace B=0.93] [--takes 5] --out takes/
Each --voice WAV needs its exact transcript next to it (same name, .txt). Re-running with the
same arguments resumes (existing takes are kept; a larger --takes adds takes). Changing the script,
a voice, --pace or --lang needs a new --out folder; the script refuses to mix them.
"""

import argparse
import json
import os
import re
import wave

import numpy as np
from mlx_audio.audio_io import write as audio_write
from mlx_audio.tts.utils import load_model

TEMPS = (0.0, 0.3, 0.3, 0.15, 0.5, 0.3, 0.3)
MARK = re.compile(r"\s*/([\d.]+)/\s*")
WORD = re.compile(r"[^\W_]+(?:-[^\W_]+)*")


def parse(path):
    turns = []
    for line in open(path, encoding="utf-8"):
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        key, opts, text = line.rstrip("\n").split("|", 2)
        opt = {}
        for o in filter(None, opts.split(";")):
            k, v = o.split("=")
            opt[k.strip()] = v.strip() if k.strip() == "over" else float(v)
        pieces = MARK.split(text.strip())
        tts, marks = "", []
        for i in range(0, len(pieces), 2):
            tts += pieces[i]
            if i + 1 < len(pieces):
                marks.append((len(WORD.findall(tts)), float(pieces[i + 1])))
                tts += "… " if re.search(r"\w$", tts) else " "
        turns.append({"spk": key.strip(), "opt": opt, "tts": tts.strip(), "marks": marks})
    return turns


def pairs(items):
    return {k: v for k, v in (i.split("=", 1) for i in items or [])}


def length_s(path):
    with wave.open(path) as w:
        return w.getnframes() / w.getframerate()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("script")
    ap.add_argument("--voice", action="append", required=True, help="KEY=reference.wav (transcript in reference.txt)")
    ap.add_argument("--pace", action="append", help="KEY=factor on the model's own duration; >1 slower")
    ap.add_argument("--takes", type=int, default=5)
    ap.add_argument("--lang", required=True, help="language code for the model, e.g. en, ru")
    ap.add_argument("--model", default="k2-fsa/OmniVoice", help="Hugging Face repo id or a local snapshot dir")
    ap.add_argument("--out", required=True)
    a = ap.parse_args()

    voices = {k: (v, open(os.path.splitext(v)[0] + ".txt", encoding="utf-8").read().strip()) for k, v in pairs(a.voice).items()}
    pace = {k: float(v) for k, v in pairs(a.pace).items()}
    turns = parse(a.script)
    missing = {t["spk"] for t in turns} - set(voices)
    if missing:
        raise SystemExit(f"no --voice for speaker(s): {', '.join(sorted(missing))}")
    os.makedirs(a.out, exist_ok=True)
    params = {"voices": {k: os.path.abspath(v[0]) for k, v in voices.items()}, "pace": pace, "lang": a.lang}
    mpath = os.path.join(a.out, "manifest.json")
    if os.path.exists(mpath):
        old = json.load(open(mpath, encoding="utf-8"))
        old_params = old.get("params") if isinstance(old, dict) else None
        old_turns = old.get("turns") if isinstance(old, dict) else old
        if old_params != params or old_turns != turns:
            raise SystemExit(f"{a.out} holds takes from another script, voice, pace or language; "
                             "resuming would mix them. Render into a new --out folder.")
    json.dump({"params": params, "turns": turns}, open(mpath, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    model = load_model(a.model)

    def say(t, k, turn, temp, duration):
        wav, ref_text = voices[turn["spk"]]
        r = next(model.generate(text=turn["tts"], language=a.lang, ref_audio=wav, ref_text=ref_text, class_temperature=temp, duration_s=duration))
        audio_write(os.path.join(a.out, f"{t}_{k}.wav"), np.array(r.audio, dtype=np.float32), r.sample_rate)

    for t, turn in enumerate(turns):
        factor = 1.0 if "over" in turn["opt"] else pace.get(turn["spk"], 1.0) * turn["opt"].get("rate", 1.0)
        duration = None
        if factor != 1.0:
            # The model estimates duration from the reference's speaking rate; scale that estimate.
            base = os.path.join(a.out, f"{t}_base.wav")
            if not os.path.exists(base):
                wav, ref_text = voices[turn["spk"]]
                r = next(model.generate(text=turn["tts"], language=a.lang, ref_audio=wav, ref_text=ref_text))
                audio_write(base, np.array(r.audio, dtype=np.float32), r.sample_rate)
            duration = length_s(base) * factor
        for k in range(a.takes):
            if not os.path.exists(os.path.join(a.out, f"{t}_{k}.wav")):
                say(t, k, turn, TEMPS[k % len(TEMPS)], duration)
        print(f"{t:3d} {turn['spk']} {turn['tts'][:70]}", flush=True)


if __name__ == "__main__":
    main()
