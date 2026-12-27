"""UCI adapter for testing an external Fairy-Stockfish in its misere mode."""

from pathlib import Path
import subprocess
import sys


if __name__ == "__main__":
    executable = Path(sys.argv[1]).resolve()
    with subprocess.Popen([executable, "noautoload"], stdin=subprocess.PIPE,
                          cwd=executable.parent, text=True, bufsize=1) as engine:
        for line in sys.stdin:
            # python-chess normally sends 'chess' because it sees orthodox moves.
            if line.startswith("setoption name UCI_Variant "):
                continue
            engine.stdin.write(line)
            if line.strip() == "uci":
                engine.stdin.write("setoption name UCI_Variant value misere\n")
            if line.strip() == "quit":
                break
