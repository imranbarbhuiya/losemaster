# Rookweft match results

A win means Rookweft got checkmated. A game won by either engine ends at checkmate, even if the loser had no legal alternative. Each pair starts from the same position with colors reversed.

For the later builds, see the [Losemaster results](losemaster.md), [50,000-node matches against Fairy-Stockfish](deep.md) and [Space starting-position games](space.md).

## Original playing strength

At 5,000 requested nodes per move, Rookweft finished **14 wins, 178 draws and no losses** in 192 games against three adversarial engines. Each opponent played the same 32 openings in both colors. The referee verified that every legal final reply gave mate in all 14 wins. The games and choices of opponent overlap, so the aggregate is descriptive.

- Against Selfmate 0.2 the nine wins came from nine different pairs. The score was 57.0% with an approximate 95% interval of 52.9%–61.2% and exact paired p = 0.0039.
- Against Loserfish 1.0 the record was 5–59–0. This is a promising result with too few decisive pairs to establish an edge at the 5% level.
- Fairy-Stockfish with its misère network drew all 64 games. This match did not separate the two engines.

See the ordinary-opening rows beginning with `exchange-` below for the machine, budget, game files and statistics. The 400-node compositions form a separate benchmark. Earlier development versions lost games, including three losses by the baseline against Fairy-Stockfish. This is a limited tournament, and Rookweft can still lose.

## What changed

- The original neural evaluator drew all 128 games against the hand-built baseline. Estimating the opponent’s ability to check a trapped king and adding a search restricted to checking moves also drew every game. These trials provided no evidence of improvement.
- Searching for quiet moves that immobilize the enemy king as well as checks helped on the tactical set. It beat the baseline 22–18–8 there. All 128 games from ordinary openings against that baseline were drawn.
- Reweighting activity and retaining blocked pawns led to the first clear improvement from ordinary openings. In [round 7.1](pawn/games.pgn), **61.Ne2+ Kf2 62.Ng3 hxg3#** forced both Black replies. In [round 4.1](pawn/games.pgn), **117.Qcb7+ Kc5 118.Qb4+ axb4#** did the same. Pawns delivered 12 of the 14 winning mates.
- Extending search through captures and promotions added six wins against the preceding version. All six came from different opening pairs, with a forced pawn mate at the end. The result is modest. It also scored slightly lower against the same tactical opponents at 400 nodes. These are individual, unadjusted tests across several experiments.
- We also tried replacing the positional term with one third of the trained network’s output while keeping activity and pawn features. After the first 64 pairs we extended the test to the other 64 openings using the same shuffled order. Together these runs yielded 9 wins, 244 draws and 3 losses, a score of 51.2% (paired 95% interval 49.8%–52.5%, p = 0.146). This exploratory comparison did not justify switching the default. The hybrid is archived as a patch. The UCI EvalFile option in the release uses the network on its own.

## A finish against Loserfish

In [game 1.1](exchange-loserfish/games.pgn), White has three queens and can choose from 87 moves. Rookweft chose **267.Nd3+**. Black had just **267...Kg2**. White now had 89 choices and played **268.Qf3+**. The only reply was **268...exf3#**, so White won. These counts come from enumerating legal moves in the saved game. Both black moves are forced. This says nothing about whether Black could have escaped before move 267.

To search the position, start Rookweft and enter

```text
position fen 1Q6/3Q3B/5Q2/2P5/4pN2/N3P3/P2BKP1k/3RR3 w - - 15 267
go mate 2
```

## How to read the matches

Scores count one point for a win and half for a draw. **W–D–L** and the two-sided 95% interval refer to engine A. The last column gives the two-sided paired randomization p-value. Open a run for its PGN and exact settings. All ordinary openings use both colors. The tactical matches instead use all 24 compositions at 400 nodes per move. Several compositions share motifs and were used during development. The tactical results measure short finishes and can overstate general strength.

For sparse results, give the exact paired test more weight than the approximate interval. For example, against Loserfish the five decisive pairs all favored Rookweft. Their two-sided p-value is 2/32 = 0.0625, even though the approximate Student interval excludes 50%. The conservative bounds on 24 pairs can be wide for the opposite reason. They use only the range of possible scores.

No Elo or world ranking follows from these matches. Different engines count nodes differently. The fixed-time runs request a budget per move and allow the engine to stop itself, with a watchdog for a hung process. They do not simulate a tournament clock.

### Ordinary openings

| Run | A | B | Machine | Per move | Seed | W–D–L | Score | 95% interval | p |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [neural](neural/) | Neural | Baseline | Mac | 5 ms | 547 | 0–128–0 | 50.0% | 33.0%–67.0% | 1 |
| [pressure](pressure/) | Pressure | Baseline | PC | 1600 nodes | 49 | 0–128–0 | 50.0% | 33.0%–67.0% | 1 |
| [forcing](forcing/) | Checks | Baseline | PC | 1600 nodes | 49 | 0–128–0 | 50.0% | 33.0%–67.0% | 1 |
| [trap](trap/) | Quiet | Baseline | PC | 1600 nodes | 49 | 0–128–0 | 50.0% | 33.0%–67.0% | 1 |
| [pawn](pawn/) | Pawns | Quiet | PC | 5000 nodes | 821 | 14–114–0 | 55.5% | 52.6%–58.4% | 0.0002441 |
| [exchange](exchange/) | Exchanges | Pawns | PC | 5000 nodes | 14683 | 6–122–0 | 52.3% | 50.5%–54.2% | 0.03125 |
| [hybrid](hybrid/) | Hybrid | Exchanges | PC | 5000 nodes | 9127 | 5–122–1 | 51.6% | 49.6%–53.5% | 0.2188 |
| [hybrid-second](hybrid-second/) | Hybrid | Exchanges | PC | 5000 nodes | 9127 | 4–122–2 | 50.8% | 48.8%–52.7% | 0.6875 |
| [selfmate](selfmate/) | Baseline | Selfmate | PC | 5 ms | 181 | 0–64–0 | 50.0% | 26.0%–74.0% | 1 |
| [loserfish](loserfish/) | Baseline | Loserfish | Mac | 5 ms | 181 | 0–64–0 | 50.0% | 26.0%–74.0% | 1 |
| [fairy](fairy/) | Baseline | Fairy-Stockfish | Mac | 5 ms | 181 | 0–61–3 | 47.7% | 45.0%–50.3% | 0.25 |
| [selfmate-proof](selfmate-proof/) | Quiet | Selfmate | PC | 5000 nodes | 181 | 0–64–0 | 50.0% | 26.0%–74.0% | 1 |
| [pawn-selfmate](pawn-selfmate/) | Pawns | Selfmate | PC | 5000 nodes | 181 | 3–61–0 | 52.3% | 49.7%–55.0% | 0.25 |
| [pawn-fairy](pawn-fairy/) | Pawns | Fairy-Stockfish | PC | 5000 nodes | 181 | 0–63–1 | 49.2% | 47.6%–50.8% | 1 |
| [exchange-selfmate](exchange-selfmate/) | Final | Selfmate | Mac | 5000 nodes | 181 | 9–55–0 | 57.0% | 52.9%–61.2% | 0.003906 |
| [exchange-loserfish](exchange-loserfish/) | Final | Loserfish | Mac | 5000 nodes | 181 | 5–59–0 | 53.9% | 50.6%–57.2% | 0.0625 |
| [exchange-fairy](exchange-fairy/) | Exchanges | Fairy-Stockfish | PC | 5000 nodes | 181 | 0–64–0 | 50.0% | 26.0%–74.0% | 1 |

### Composed selfmates

| Run | A | B | Machine | Per move | Seed | W–D–L | Score | 95% interval | p |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [tactical](tactical/) | Quiet | Baseline | PC | 400 nodes | 49 | 22–18–8 | 64.6% | 36.9%–92.3% | 0.0005188 |
| [selfmate-tactics](selfmate-tactics/) | Quiet | Selfmate | PC | 400 nodes | 49 | 22–26–0 | 72.9% | 45.2%–100.0% | 4.768e-07 |
| [pawn-selfmate-tactics](pawn-selfmate-tactics/) | Pawns | Selfmate | PC | 400 nodes | 49 | 23–25–0 | 74.0% | 46.2%–100.0% | 2.384e-07 |
| [pawn-fairy-tactics](pawn-fairy-tactics/) | Pawns | Fairy-Stockfish | PC | 400 nodes | 49 | 22–15–11 | 61.5% | 33.7%–89.2% | 0.003418 |
| [exchange-selfmate-tactics](exchange-selfmate-tactics/) | Exchanges | Selfmate | PC | 400 nodes | 49 | 21–27–0 | 71.9% | 44.2%–99.6% | 9.537e-07 |
| [exchange-loserfish-tactics](exchange-loserfish-tactics/) | Exchanges | Loserfish | Mac | 400 nodes | 49 | 21–22–5 | 66.7% | 38.9%–94.4% | 0.0004025 |
| [exchange-fairy-tactics](exchange-fairy-tactics/) | Exchanges | Fairy-Stockfish | PC | 400 nodes | 49 | 21–16–11 | 60.4% | 32.7%–88.1% | 0.006348 |

## Reproduction

Both machines used native release builds of Blood 0.0.25, one build worker and one search thread per engine. The Mac was an Apple M3 with 8 cores and 24 GB of RAM, macOS 27.2.1, Apple Clang 21.0.0 and Python 3.12. The PC used an Intel Core i7-12700F, Windows x64, Clang 19.1.5 and Python 3.14. Python chess 1.11.2 refereed every game. No GPU was needed.

Build each indicated revision with `blood build --release -o NAME` in its own source directory and use the resulting executables with the current runner. The executable names in the commands correspond to these revisions.

| Label | Git revision | Windows executable |
| --- | --- | --- |
| Baseline | `ef6fe84` | `rookweft.exe` |
| Neural | Baseline with `EvalFile=models/first.rw` | Same executable |
| Pressure | Baseline plus [pressure patch](pressure/experiment.patch) | `candidate.exe` |
| Checks | Baseline plus [checks patch](forcing/experiment.patch) | `proof.exe` |
| Quiet | `da0a116` | `trap.exe` |
| Pawns | `983fa05` | `pawn.exe` |
| Exchanges | `7ecf13d` | `exchange.exe` |
| Final | `8d750d1` | Same play, fixed `go mate N` cache bounds |
| Hybrid | Exchanges plus [hybrid patch](hybrid/experiment.patch) and `EvalFile=models/first.rw` | `hybrid.exe` |

The last correction affects explicit mate searches only. Regular node-limited matches use the same search as the Exchanges revision. The Mac build path was `./build/rookweft` for each revision. Patches apply individually with `git apply` at the specified base. Use a new output directory for each rematch. Directories in the archive have been renamed for clarity. The original output argument is preserved in each summary.

<details>
<summary>Commands for each match</summary>

Run from the project root with the test environment active. Replace executable paths with the corresponding local builds. Each command below uses a fresh output path.

```sh
python tools/match.py --a ./build/rookweft --a-option EvalFile=models/first.rw --b ./build/rookweft --pairs 64 --seed 547 --movetime 5 --out .local/replay-neural
python tools/match.py --a ./candidate.exe --b ./rookweft.exe --pairs 64 --seed 49 --nodes 1600 --out .local/replay-pressure
python tools/match.py --a ./proof.exe --b ./rookweft.exe --pairs 64 --seed 49 --nodes 1600 --out .local/replay-forcing
python tools/match.py --a ./trap.exe --b ./rookweft.exe --pairs 64 --seed 49 --nodes 1600 --out .local/replay-trap
python tools/match.py --a ./pawn.exe --b ./trap.exe --pairs 64 --seed 821 --nodes 5000 --out .local/replay-pawn
python tools/match.py --a ./exchange.exe --b ./pawn.exe --pairs 64 --seed 14683 --nodes 5000 --out .local/replay-exchange
python tools/match.py --a ./hybrid.exe --a-option EvalFile=models/first.rw --b ./exchange.exe --pairs 64 --seed 9127 --nodes 5000 --out .local/replay-hybrid
python tools/match.py --a ./hybrid.exe --a-option EvalFile=models/first.rw --b ./exchange.exe --skip 64 --pairs 64 --seed 9127 --nodes 5000 --out .local/replay-hybrid-second
python tools/match.py --a ./rookweft.exe --b selfmate/bin/selfmate.exe --b-option 'Move Overhead=0' --pairs 32 --seed 181 --movetime 5 --out .local/replay-selfmate
python tools/match.py --a ./build/rookweft --b .local/rivals/loserfish/build/loserfish --b-option 'Move Overhead=0' --pairs 32 --seed 181 --movetime 5 --out .local/replay-loserfish
python tools/match.py --a ./build/rookweft --b .local/rivals/fairy/misere --b-option EvalFile=misere-c488fb592f7b.nnue --b-option 'Use NNUE=true' --b-option 'Move Overhead=0' --b-option Threads=1 --b-option Hash=16 --pairs 32 --seed 181 --movetime 5 --out .local/replay-fairy
python tools/match.py --a ./trap.exe --b selfmate/bin/selfmate.exe --pairs 32 --seed 181 --nodes 5000 --out .local/replay-selfmate-proof
python tools/match.py --a ./pawn.exe --b selfmate/bin/selfmate.exe --pairs 32 --seed 181 --nodes 5000 --out .local/replay-pawn-selfmate
python tools/match.py --a ./pawn.exe --b 'python tools/fairy.py fairy-stockfish_x86-64-bmi2.exe' --b-option EvalFile=misere-c488fb592f7b.nnue --b-option 'Use NNUE=true' --b-option 'Move Overhead=0' --b-option Threads=1 --b-option Hash=16 --pairs 32 --seed 181 --nodes 5000 --out .local/replay-pawn-fairy
python tools/match.py --a ./build/rookweft --b .local/rivals/selfmate/bin/selfmate --pairs 32 --seed 181 --nodes 5000 --out .local/replay-exchange-selfmate
python tools/match.py --a ./build/rookweft --b .local/rivals/loserfish/build/loserfish --pairs 32 --seed 181 --nodes 5000 --out .local/replay-exchange-loserfish
python tools/match.py --a ./exchange.exe --b 'python tools/fairy.py fairy-stockfish_x86-64-bmi2.exe' --b-option EvalFile=misere-c488fb592f7b.nnue --b-option 'Use NNUE=true' --b-option 'Move Overhead=0' --b-option Threads=1 --b-option Hash=16 --pairs 32 --seed 181 --nodes 5000 --out .local/replay-exchange-fairy
python tools/match.py --a ./trap.exe --b ./rookweft.exe --tactics --pairs 24 --seed 49 --nodes 400 --out .local/replay-tactical
python tools/match.py --a ./trap.exe --b selfmate/bin/selfmate.exe --tactics --pairs 24 --seed 49 --nodes 400 --out .local/replay-selfmate-tactics
python tools/match.py --a ./pawn.exe --b selfmate/bin/selfmate.exe --tactics --pairs 24 --seed 49 --nodes 400 --out .local/replay-pawn-selfmate-tactics
python tools/match.py --a ./pawn.exe --b 'python tools/fairy.py fairy-stockfish_x86-64-bmi2.exe' --b-option EvalFile=misere-c488fb592f7b.nnue --b-option 'Use NNUE=true' --b-option 'Move Overhead=0' --b-option Threads=1 --b-option Hash=16 --tactics --pairs 24 --seed 49 --nodes 400 --out .local/replay-pawn-fairy-tactics
python tools/match.py --a ./exchange.exe --b selfmate/bin/selfmate.exe --tactics --pairs 24 --seed 49 --nodes 400 --out .local/replay-exchange-selfmate-tactics
python tools/match.py --a ./build/rookweft --b .local/rivals/loserfish/build/loserfish --tactics --pairs 24 --seed 49 --nodes 400 --out .local/replay-exchange-loserfish-tactics
python tools/match.py --a ./exchange.exe --b 'python tools/fairy.py fairy-stockfish_x86-64-bmi2.exe' --b-option EvalFile=misere-c488fb592f7b.nnue --b-option 'Use NNUE=true' --b-option 'Move Overhead=0' --b-option Threads=1 --b-option Hash=16 --tactics --pairs 24 --seed 49 --nodes 400 --out .local/replay-exchange-fairy-tactics
```

</details>

## Match protocol

Play each opening twice, reversing colors with fresh single-threaded engine processes for every game. Use identical limits for the two sides. The 128 hand-written openings include ordinary development, gambits and exposed kings. Draw without replacement using the reported seed. The tests reject duplicate positions, games already over, and illegal opening lines.

A win means the engine was checkmated. Stalemate, insufficient material, a third occurrence or the 50-move boundary score half a point. No evaluation adjudication, resignations or draw offers. A process error, timeout or illegal move is a forfeit and invalidates the run. PGNs keep standard chess results so ordinary software can replay them. Use the **MisereResult** tag to score this variant.

The unit of analysis is an opening pair. The runner reports the mean score and a two-sided 95% interval across pairs. It uses an approximate Student interval with multiplier 2.05 for a nonconstant sample of at least 30 pairs and a conservative Hoeffding interval otherwise. The exact two-sided randomization test independently swaps engine labels within each pair under the null. These intervals describe the chosen opening distribution and time control. They do not establish a general rating.

Check the archive with `.venv/bin/python tools/verify.py results/NAME`. This replays legal moves, checks that the game ended at the first terminal position, recalculates the summary and counts finishes in which *every* legal last move would deliver checkmate. A forced last move alone does not certify that the entire preceding sequence was forced.

## External opponents

The opponent binaries and Fairy-Stockfish network are separate test dependencies. No code, games, scores or network from these engines is used for training. The command lines assume the test executables were installed separately under the ignored `.local/rivals/` folder.

- [Selfmate 0.2](https://github.com/Jammies13/selfmate/tree/e3f6270b79bad98bd9f378615b48c5ae0990800e). Build from this revision with CMake release mode, `-DBUILD_TESTING=OFF`, target `selfmate`. Use `selfmate/bin/selfmate`. On Windows the build used `clang++.exe -std=c++17 -O3 -DNDEBUG -DNO_PREFETCH -DIS_64BIT -Ivendor/stockfish/src -Isrc vendor/stockfish/src/bitboard.cpp vendor/stockfish/src/movegen.cpp src/stockfish_position.cpp src/engine.cpp src/search.cpp src/main.cpp -o bin/selfmate.exe` from the Selfmate directory.
- [Loserfish 1.0](https://github.com/Berat121/Loserfish/tree/b21fa5ac2c447a63a0a86ad38d23d02700113445). Build with CMake release mode, `-DLOSERFISH_NATIVE=ON`, target `loserfish`. Use `loserfish/build/loserfish` in its default adversarial mode.
- [Fairy-Stockfish](https://github.com/fairy-stockfish/Fairy-Stockfish/tree/73dd55cb0d5f368dce67e2c8df7fdf291739df92), native Apple Silicon build from [upstream CI](https://github.com/fairy-stockfish/Fairy-Stockfish/actions/runs/52127450649), binary SHA-256 `d6a0dcd180eedee7c686c803b82111fb0d53c049488461c815ff4481441d591d`. To rebuild in src, use `make -j1 build COMP=clang ARCH=apple-silicon EXE=fairy-stockfish_apple-silicon`. Pair it with belzedar_'s 2022-06-26 misere entry from the [official network list](https://fairy-stockfish.github.io/nnue/), SHA-256 `c488fb592f7bba34373ee66aa352b9a2bd5804e714d7bf14a7b349a7f3500602`. This network is only for testing that opponent and is not distributed here.

On Windows the [BMI2 binary from the same run](https://github.com/fairy-stockfish/Fairy-Stockfish/actions/runs/52127450649/artifacts/17984623723) had SHA-256 `6aad11387d70670422a53fdb2cd1533d810a52579e0f12584b2a9d4cbf626851`. Place the network next to the binary. The [Python adapter](../tools/fairy.py) selected misère mode. A preflight on the selfmate-in-one example confirmed both the expected move and the network name in UCI output.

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
