"""Clone two fixed test lines from every reference candidate, so score_refs.py can compare them.

Run in the TTS environment:
  HF_HUB_OFFLINE=1 uv run --no-project --python 3.12 --with "mlx-audio==0.6.1" \
    --with "transformers==5.20.2" python probe.py voices/A voices/B --lang en [--line "..."]
Writes voices/KEY/probe/cand_NN_1.wav and _2.wav (greedy, so candidates are comparable).
"""

import argparse
import glob
import os

import numpy as np
from mlx_audio.audio_io import write as audio_write
from mlx_audio.tts.utils import load_model

LINES = {
    "ru": [
        "Ну смотри, я сегодня посмотрел, что у нас по документам, и там, в принципе, почти всё готово.",
        "А вот по срокам вопрос открытый: кто это будет делать и к какому числу, пока непонятно.",
    ],
    "en": [
        "Okay, so I went through the documents this morning, and honestly, most of it is already there.",
        "The open question is the timeline: who is doing this, and by when, nobody has said yet.",
    ],
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("dirs", nargs="+")
    ap.add_argument("--lang", required=True, help="language code, e.g. en, ru")
    ap.add_argument("--line", action="append", help="test line(s) instead of the defaults")
    ap.add_argument("--model", default="k2-fsa/OmniVoice", help="Hugging Face repo id or a local snapshot dir")
    a = ap.parse_args()
    lines = a.line or LINES.get(a.lang)
    if not lines:
        raise SystemExit(f"no default test lines for {a.lang!r}: pass two --line sentences in that language")
    model = load_model(a.model)
    for d in a.dirs:
        os.makedirs(os.path.join(d, "probe"), exist_ok=True)
        for ref in sorted(glob.glob(os.path.join(d, "cand_*.wav"))):
            text = open(ref[:-4] + ".txt", encoding="utf-8").read().strip()
            for n, line in enumerate(lines, 1):
                out = os.path.join(d, "probe", f"{os.path.basename(ref)[:-4]}_{n}.wav")
                if os.path.exists(out):
                    continue
                r = next(model.generate(text=line, language=a.lang, ref_audio=ref, ref_text=text))
                audio_write(out, np.array(r.audio, dtype=np.float32), r.sample_rate)
            print(ref, flush=True)


if __name__ == "__main__":
    main()
