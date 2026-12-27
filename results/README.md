# Match protocol

Play each opening twice, reversing colors with fresh single-threaded engine processes for every game. Use identical limits for the two sides. The 128 hand-written openings include ordinary development, gambits and exposed kings. Draw without replacement using the reported seed. The tests reject duplicate positions, games already over, and illegal opening lines.

A win means the engine was checkmated. Stalemate, insufficient material, a third occurrence or the 50-move boundary score half a point. No evaluation adjudication, resignations or draw offers. A process error, timeout or illegal move is a forfeit and invalidates the run. PGNs keep standard chess results so ordinary software can replay them. Use the **MisereResult** tag to score this variant.

The unit of analysis is an opening pair. The runner reports the mean score and a two-sided 95% interval across pairs. It uses an approximate Student interval with multiplier 2.05 for at least 30 nonconstant pairs and a conservative Hoeffding interval otherwise. The exact two-sided randomization test independently swaps engine labels within each pair under the null. These intervals describe the chosen opening distribution and time control. They do not establish a general rating.

Check the archive with `.venv/bin/python tools/verify.py results/NAME`. This replays legal moves, checks that the game ended at the first terminal position, recalculates the summary and counts finishes in which *every* legal last move would deliver checkmate. A forced last move alone does not certify that the entire preceding sequence was forced.

## External opponents

Only the external executables are needed for rematches. No code, games, scores or network from these engines is used for training. The command lines assume the test executables were installed separately under the ignored `.local/rivals/` folder.

- [Selfmate 0.2](https://github.com/Jammies13/selfmate/tree/e3f6270b79bad98bd9f378615b48c5ae0990800e). Build from this revision with CMake release mode, `-DBUILD_TESTING=OFF`, target `selfmate`. Use `selfmate/bin/selfmate`.
- [Loserfish 1.0](https://github.com/Berat121/Loserfish/tree/b21fa5ac2c447a63a0a86ad38d23d02700113445). Build with CMake release mode, `-DLOSERFISH_NATIVE=ON`, target `loserfish`. Use `loserfish/build/loserfish` in its default adversarial mode.
- [Fairy-Stockfish](https://github.com/fairy-stockfish/Fairy-Stockfish/tree/73dd55cb0d5f368dce67e2c8df7fdf291739df92), native Apple Silicon build from [upstream CI](https://github.com/fairy-stockfish/Fairy-Stockfish/actions/runs/52127450649), binary SHA-256 `d6a0dcd180eedee7c686c803b82111fb0d53c049488461c815ff4481441d591d`. To rebuild in src, use `make -j1 build COMP=clang ARCH=apple-silicon EXE=fairy-stockfish_apple-silicon`. Pair it with belzedar_'s 2022-06-26 misere entry from the [official network list](https://fairy-stockfish.github.io/nnue/), SHA-256 `c488fb592f7bba34373ee66aa352b9a2bd5804e714d7bf14a7b349a7f3500602`. This network is only for testing that opponent and is not distributed here.

For Fairy-Stockfish, place the following macOS adapter at `.local/rivals/fairy/misere`, mark it executable and put the binary and its network beside it. It selects the built-in misere rules and keeps python-chess from switching back to standard scoring. The referee uses ordinary chess legal moves.

```sh
#!/bin/sh
set -eu
cd "$(dirname "$0")"
sed -l '
  /^setoption name UCI_Variant /d
  /^uci$/a\
setoption name UCI_Variant value misere
  /^quit$/q
' | ./fairy-stockfish_apple-silicon noautoload | sed -l '/^info string variant misere /d'

```
