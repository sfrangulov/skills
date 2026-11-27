"""Check that this machine can run the cloned-voice-audio scripts, and say what to install.

Standard library only: `python3 doctor.py` (macOS's python3 comes with the Xcode Command Line
Tools), or `uv run --no-project python doctor.py`. With --smoke it also runs each environment once (downloads models if missing):
a short TTS line, its ASR round trip, and a speaker embedding.
"""

import os
import platform
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
HF = os.environ.get("HF_HUB_CACHE") or os.path.join(os.environ.get("HF_HOME", os.path.expanduser("~/.cache/huggingface")), "hub")
TTS = ["uv", "run", "-q", "--no-project", "--python", "3.12", "--with", "mlx-audio==0.6.1", "--with", "transformers==5.20.2", "python"]
AUDIO = ["uv", "run", "-q", "--no-project", "--python", "3.12", "--with", "librosa", "--with", "soundfile", "--with", "scipy", "--with", "praat-parselmouth", "--with", "pyloudnorm", "--with", "parakeet-mlx", "python"]
SIM = ["uv", "run", "-q", "--no-project", "--python", "3.12", "--with", "resemblyzer", "--with", "setuptools<70", "python"]
problems = 0


def report(ok, what, fix=""):
    global problems
    problems += 0 if ok else 1
    print(f"{'ok  ' if ok else 'MISS'} {what}" + ("" if ok or not fix else f"\n     -> {fix}"))


def cached(repo):
    return os.path.isdir(os.path.join(HF, "models--" + repo.replace("/", "--"), "snapshots"))


def macos_version():
    try:
        return tuple(int(x) for x in platform.mac_ver()[0].split(".")[:2])
    except ValueError:
        return (0, 0)


def main():
    mac_arm = sys.platform == "darwin" and platform.machine() == "arm64"
    report(mac_arm, "macOS on Apple Silicon (MLX runs only there)", "use an Apple Silicon Mac; the TTS and ASR here are MLX ports")
    report(macos_version() >= (14, 0), f"macOS 14 or newer (this is {platform.mac_ver()[0] or '?'})", "update macOS; current MLX wheels need macOS 14+")
    clt = subprocess.run(["xcode-select", "-p"], capture_output=True).returncode == 0 if shutil.which("xcode-select") else False
    report(clt, "Xcode Command Line Tools (a C compiler: Resemblyzer's webrtcvad builds from source)", "xcode-select --install")
    free_gb = shutil.disk_usage(os.path.expanduser("~")).free / 1e9
    report(free_gb >= 10, f"free disk space: {free_gb:.0f} GB (models ~4.5 GB, environments ~3 GB)", "free up at least 10 GB")
    if not shutil.which("brew"):
        print("info Homebrew not found; it is the easy way to get uv and ffmpeg: https://brew.sh")
    report(bool(shutil.which("uv")), "uv", "brew install uv   (or: curl -LsSf https://astral.sh/uv/install.sh | sh)")
    report(bool(shutil.which("ffmpeg")), "ffmpeg", "brew install ffmpeg")
    report(cached("k2-fsa/OmniVoice"), "OmniVoice weights in the Hugging Face cache (about 3 GB)",
           'uv run --no-project --with huggingface-hub python -c "from huggingface_hub import snapshot_download as d; d(\'k2-fsa/OmniVoice\')"')
    backend = os.environ.get("CVA_ASR", "parakeet").lower()
    if backend == "parakeet":
        report(cached("mlx-community/parakeet-tdt-0.6b-v3"), "ASR (CVA_ASR=parakeet): Parakeet v3 weights (about 1.2 GB)",
               'uv run --no-project --with huggingface-hub python -c "from huggingface_hub import snapshot_download as d; d(\'mlx-community/parakeet-tdt-0.6b-v3\')"   (or let the first run fetch it)')
    elif backend == "whisper":
        repo = os.environ.get("CVA_WHISPER_MODEL", "mlx-community/whisper-large-v3-turbo")
        report(cached(repo), f"ASR (CVA_ASR=whisper): {repo} weights", f'add `--with mlx-whisper` to the audio environment; weights: snapshot_download("{repo}")')
    elif backend == "fluidaudio":
        report(bool(shutil.which("fluidaudiocli")), "ASR (CVA_ASR=fluidaudio): fluidaudiocli on PATH", "build FluidAudio's CLI (github.com/FluidInference/FluidAudio) or use CVA_ASR=parakeet")
    else:
        report(False, f"ASR backend {backend!r}", "set CVA_ASR to parakeet, whisper or fluidaudio")
    print(f"     Hugging Face cache: {HF}")

    if "--smoke" in sys.argv:
        with tempfile.TemporaryDirectory() as d:
            wav = os.path.join(d, "smoke.wav")
            code = ("from mlx_audio.tts.utils import load_model; from mlx_audio.audio_io import write; import numpy as np; "
                    "m = load_model('k2-fsa/OmniVoice'); r = next(m.generate(text='This is a quick test of the speech model.', language='en')); "
                    f"write({wav!r}, np.array(r.audio), r.sample_rate)")
            r = subprocess.run(TTS + ["-c", code], capture_output=True, text=True)
            report(r.returncode == 0 and os.path.exists(wav), "TTS environment renders a line", (r.stderr.strip().splitlines() or ["?"])[-1])
            if os.path.exists(wav):
                code = f"import sys; sys.path.insert(0, {HERE!r}); import asr; print(asr.transcribe({wav!r}, 'en')[0])"
                r = subprocess.run(AUDIO + ["-c", code], capture_output=True, text=True)
                heard = r.stdout.strip().splitlines()[-1] if r.stdout.strip() else ""
                report(r.returncode == 0 and "test" in heard.lower(), f"audio environment + ASR hear it: {heard!r}", (r.stderr.strip().splitlines() or ["?"])[-1])
                code = f"from resemblyzer import VoiceEncoder, preprocess_wav; e = VoiceEncoder('cpu', verbose=False).embed_utterance(preprocess_wav({wav!r})); print(e.shape)"
                r = subprocess.run(SIM + ["-c", code], capture_output=True, text=True)
                report(r.returncode == 0, "similarity environment embeds a voice", (r.stderr.strip().splitlines() or ["?"])[-1])
    print("all set" if problems == 0 else f"{problems} thing(s) to fix")
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
