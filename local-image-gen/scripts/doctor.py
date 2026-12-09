#!/usr/bin/env python3
"""Check (and with --install, set up) the local MiniMax H3-Image runtime.

  python3 scripts/doctor.py                     what is there, what is missing, the command that fixes it
  python3 scripts/doctor.py --install           runtime + venv, then download the weights (~93 GB)
  python3 scripts/doctor.py --install --weights-from DIR
                                                runtime + venv, link weights already downloaded with
                                                `h3-mlx download --variant packed12` (a packed12 folder)

Layout under H3_IMAGE_HOME (default ~/opt/h3-image):
  runtime/   devin-lai/MiniMax-H3-Image-mlx inference code, pinned to v0.4.1
  .venv/     Python 3.12 with that runtime, torch (CPU noise) and mlx 0.32.4 (pinned by the runtime)
  model/     the lossless packed BF16 weights (27 GiB) + the MiniMax-H3 text encoder (62 GiB)
  cache/     exact conditioning cache the runtime reuses for repeated captions
Needs Apple Silicon, 64 GB of memory (one image peaks at ~35 GB), uv, and ~100 GB of disk.
Exit codes: 0 ready, 1 something missing, 2 install failed.
"""

import argparse
import os
import platform
import shutil
import subprocess
import sys
from pathlib import Path

RUNTIME_REPO = "devin-lai/MiniMax-H3-Image-mlx"
RUNTIME_REV = "c1384123e94827d91dec9160655a7c1c2447321e"  # tag v0.4.1
MLX = "mlx==0.32.4"


def sh(cmd, **kw):
    print("  $ " + " ".join(str(c) for c in cmd), flush=True)
    return subprocess.run([str(c) for c in cmd], **kw)


def memory_gb():
    try:
        return int(subprocess.run(["sysctl", "-n", "hw.memsize"], capture_output=True, text=True).stdout) / 2**30
    except ValueError:
        return 0


def check(home):
    problems = []
    if sys.platform != "darwin" or platform.machine() != "arm64":
        problems.append(("not an Apple Silicon Mac", "H3-Image runs on MLX, which needs Apple Silicon"))
    mem = memory_gb()
    if mem < 48:
        problems.append((f"{mem:.0f} GB of memory", "one image peaks at ~35 GB; 64 GB or more is needed"))
    elif mem < 64:
        print(f"  note: {mem:.0f} GB of memory; close other large apps while generating")
    if not shutil.which("uv"):
        problems.append(("uv is not installed", "brew install uv"))
    py = home / ".venv" / "bin" / "python"
    if not (home / ".venv" / "bin" / "h3-mlx").exists():
        problems.append((f"no runtime in {home}", "python3 scripts/doctor.py --install"))
    else:
        r = subprocess.run([py, "-I", "-c", "import mlx.core as mx, importlib.metadata as m; "
                            "print(m.version('mlx'), m.version('minimax-h3-image-mlx'), mx.metal.is_available())"],
                           capture_output=True, text=True)
        got = r.stdout.split()
        if r.returncode != 0 or len(got) != 3:
            problems.append(("the runtime venv does not import", "rm -rf ~/opt/h3-image/.venv; python3 scripts/doctor.py --install"))
        else:
            print(f"  runtime {got[1]}, mlx {got[0]}, Metal {got[2]}")
            if got[0] != MLX.split("==")[1]:
                problems.append((f"mlx {got[0]} instead of {MLX}", f"uv pip install --python {py} '{MLX}'"))
            if got[2] != "True":
                problems.append(("Metal is not available", "run on the Mac itself, not in a VM or container"))
    model = home / "model"
    if not (model / "release.json").exists() or not (model / "text_encoder" / "config.json").exists():
        problems.append((f"no weights in {model}", "python3 scripts/doctor.py --install (93 GB download)"))
    free = shutil.disk_usage(home if home.exists() else Path.home()).free / 2**30
    print(f"  memory {mem:.0f} GB, disk free {free:.0f} GB, home {home}")
    for what, fix in problems:
        print(f"! {what}\n  -> {fix}")
    if not problems:
        print("ready")
    return problems


def install(home, weights_from):
    if not shutil.which("uv"):
        print("! uv is not installed\n  -> brew install uv")
        return 2
    home.mkdir(parents=True, exist_ok=True)
    (home / "cache").mkdir(exist_ok=True)
    if not (home / "runtime" / "pyproject.toml").exists():
        print("runtime: downloading pinned inference code")
        code = (f"from huggingface_hub import snapshot_download as d; "
                f"d('{RUNTIME_REPO}', revision='{RUNTIME_REV}', local_dir=r'{home / 'runtime'}', "
                f"allow_patterns=['h3_mlx/*', 'pyproject.toml', 'config.json', 'LICENSE', 'NOTICE'])")
        if sh(["uv", "run", "--no-project", "--with", "huggingface-hub==0.36.2", "python", "-c", code]).returncode:
            return 2
    if not (home / ".venv" / "bin" / "h3-mlx").exists():
        print("venv: Python 3.12 with the runtime")
        if sh(["uv", "venv", "--python", "3.12", home / ".venv"]).returncode:
            return 2
        env = {**os.environ, "VIRTUAL_ENV": str(home / ".venv")}
        if sh(["uv", "pip", "install", f"{home / 'runtime'}[native]", MLX], env=env).returncode:
            return 2
    model = home / "model"
    if not (model / "release.json").exists():
        if weights_from:
            src = Path(weights_from).expanduser().resolve()
            if not (src / "release.json").exists():
                print(f"! {src} has no release.json; point --weights-from at a packed12 folder")
                return 2
            if model.is_symlink() or model.exists():
                model.unlink()
            model.symlink_to(src)
            print(f"weights: linked {model} -> {src}")
        else:
            print("weights: downloading packed12 + text encoder (~93 GB) with checksum verification")
            env = {**os.environ, "HF_HUB_CACHE": str(home / "hf-cache")}
            if sh([home / ".venv" / "bin" / "h3-mlx", "download", "--variant", "packed12",
                   "--model-dir", model, "--verify"], env=env).returncode:
                return 2
    return 0


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--install", action="store_true")
    p.add_argument("--weights-from", help="existing packed12 folder to link instead of downloading")
    p.add_argument("--home", type=Path, default=Path(os.environ.get("H3_IMAGE_HOME", "~/opt/h3-image")).expanduser())
    a = p.parse_args()
    if a.install:
        rc = install(a.home, a.weights_from)
        if rc:
            return rc
    return 1 if check(a.home) else 0


if __name__ == "__main__":
    sys.exit(main())
