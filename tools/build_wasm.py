"""Compile the Blood search for a browser worker. Requires Clang and wasm-ld."""

import os
from pathlib import Path
import shutil
import subprocess
import sys


ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web" / "engine"
WORK = ROOT / "build" / "wasm"
SOURCES = ("board", "position", "search", "proof", "eval", "network")


def environment():
    env = dict(os.environ)
    env.setdefault("BLOOD_JOBS", "1")
    # Apple Clang may lack wasm32. Prefer Homebrew LLVM when available.
    if sys.platform == "darwin":
        for prefix in ("/opt/homebrew", "/usr/local"):
            clang = Path(prefix) / "opt" / "llvm" / "bin" / "clang"
            if clang.is_file():
                env.setdefault("BLOOD_CC", str(clang))
                break
    # Rust toolchains also ship LLD under the target's gcc-ld folder.
    if not env.get("BLOOD_WASM_LD") and not shutil.which("wasm-ld") and shutil.which("rustc"):
        result = subprocess.run(["rustc", "--print", "target-libdir"], text=True, capture_output=True)
        if result.returncode == 0:
            name = "wasm-ld.exe" if os.name == "nt" else "wasm-ld"
            linker = Path(result.stdout.strip()).parent / "bin" / "gcc-ld" / name
            if linker.is_file():
                env["BLOOD_WASM_LD"] = str(linker)
    return env


def build():
    # Blood packages have a single source directory. Stage only the engine
    # core and the worker entry point, avoiding native UCI, files and pipes.
    src = WORK / "src"
    src.mkdir(exist_ok=True, parents=True)
    for name in SOURCES:
        shutil.copyfile(ROOT / "engine" / f"{name}.blood", src / f"{name}.blood")
    shutil.copyfile(WEB / "bridge.blood", src / "bridge.blood")
    shutil.copyfile(WEB / "package.blood", WORK / "package.blood")
    local = ROOT / ".local" / "toolchain" / "blood"
    compiler = os.environ.get("BLOOD") or (str(local) if local.exists() else "blood")
    executable = shutil.which(compiler)
    if not executable:
        raise SystemExit("Set BLOOD to the location of the Blood compiler.")
    subprocess.run(
        [str(Path(executable).absolute()), "build", "--release",
         "--target", "wasm32-unknown-unknown", "--emit", "cdylib",
         "-o", str(WEB / "losemaster.wasm")],
        check=True, cwd=WORK, env=environment(),
    )


if __name__ == "__main__":
    build()
