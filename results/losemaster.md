# Losemaster experiments

The [original matches](README.md) used the same game rules and the earlier name Rookweft. Here a win means engine A was checkmated. The [referee](../tools/match.py) plays each opening twice with colors reversed. It starts fresh UCI processes for each game. The [replay checker](../tools/verify.py) verifies every move, the first terminal position, both result conventions and the reported statistics. The `Result` tag is orthodox. The `MisereResult` tag scores the match.

## Fairy-Stockfish

In the first [64-game match](scout-fairy/games.pgn) with revision `f5df7bc`, Losemaster won one game and drew 63. The score was 50.78% with an approximate 95% interval of 49.18% to 52.38% and paired p = 1. This was a forced win from a normal opening. It does not establish overall superiority.

The [settings](scout-fairy/summary.json) use the same 32 opening pairs, seed 181 and 5,000 nodes per move as the earlier [all-draw match](exchange-fairy/summary.json). We used the [same pinned Windows executable and misère network](README.md#external-opponents) with 16 MiB of hash and one thread. Before play, we verified both SHA-256 digests and checked the reported network name and positive mate-in-one score on the short UCI example. The network is a test dependency of the opponent only.

In game 27.1 White played **98.Re3 Kf5 99.Qe6+ Kf4 100.Ng5 hxg5#**. Both the rook retreat and the last knight sacrifice were quiet. Each of Black’s three replies was its only legal move. Independent enumeration found ten winning keys in three and none in two. After 98...Kf5, only Qe6+ works in two. Verify the lines from the project root with the test environment active.

```sh
python - <<'PY'
import chess
from tools.tactics import winning_keys, proof_lines

board = chess.Board("8/8/4R2p/7P/5k1K/1Q3N1P/8/8 w - - 81 98")
for turns in range(1, 4):
    solutions = dict(winning_keys(board, turns))
    print(turns, len(solutions))
    for first, answers in solutions.items():
        for line in proof_lines(first, answers):
            print(board.variation_san(line))
PY
```

### Fixed time per move

On the same 32 pairs at five milliseconds requested per move, Scout scored **3 wins, 59 draws and 2 losses** ([games](scout-time/games.pgn), [settings](scout-time/summary.json)). The score was 50.78% with a 95% interval of 47.15% to 54.41%, paired p = 1. Every decisive game ended with a forced final reply. Timing depends on system load. To repeat this run, replace `--nodes 5000` in the Fairy-Stockfish command below with `--movetime 5` and choose a new output directory.

## Development matches

| Games | A | B | Seed | W–D–L | Score | 95% interval | Paired p |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [Safe vs baseline](safe-base/games.pgn) | `159a23f` | `3184e78` | 925 | 7–121–0 | 52.73% | 50.72–54.75% | 0.0156 |
| [Cage vs baseline](lure-base/games.pgn) | Cage | `3184e78` | 925 | 16–112–0 | 56.25% | 53.23–59.27% | 0.000061 |
| [Cage vs Safe](lure-safe/games.pgn) | Cage | `159a23f` | 1977 | 2–126–0 | 50.78% | 49.66–51.90% | 0.5 |
| [Scout vs Safe](scout-safe/games.pgn) | `f5df7bc` | `159a23f` | 1977 | 12–115–1 | 54.30% | 51.61–56.99% | 0.00342 |

The first change rewards development and mobility on squares that enemy pawns cannot attack. It orders captures by potential gain and avoids spending the full budget on low-value exchanges. It limits the separate short selfmate search to positions with at most 18 pieces. The match tests this package as a whole. Each of its seven wins occurred in a different opening pair. Every legal final reply delivered mate in each win.

Cage is `159a23f` plus the [experimental evaluation patch](lure-base/experiment.patch). It rewards keeping a blocked pawn, bringing our king up behind our blocker and putting the other king two files away to cover escape squares. The standalone change did not establish a gain against Safe. Scout combined the geometry with passed-pawn bonuses, pawn-aware move ordering, a selective null-move search and use of completed improvements from interrupted iterations. Only that combination earned promotion against Safe. Null moves are a search heuristic and never legal game actions. The mate solver disables them.

## Conditions and reproduction

Each game used 5,000 requested nodes per move unless indicated. Node accounting varies across engines. The machine was an Intel Core i7-12700F running Windows x64. Each engine used one thread. These runs used Blood 0.0.25 release builds, Clang 19.1.5 and Python 3.14 with chess 1.11.2. Blood emitted Windows x64 LLVM IR on an Apple M3 with `blood build --release --target windows-x64 --emit ir -o NAME.ll`. Clang on Windows compiled the shards with the generated manifest flags and linked them with the generated resource and system libraries. Build each listed commit and name its executable as shown in the [settings](safe-base/summary.json).

```sh
python tools/match.py --a ./safe.exe --b ./base.exe --pairs 64 --seed 925 --nodes 5000 --out replay-safe
python tools/match.py --a ./lure.exe --b ./base.exe --pairs 64 --seed 925 --nodes 5000 --out replay-lure-base
python tools/match.py --a ./lure.exe --b ./safe.exe --pairs 64 --seed 1977 --nodes 5000 --out replay-lure-safe
python tools/match.py --a ./scout.exe --b ./safe.exe --pairs 64 --seed 1977 --nodes 5000 --out replay-scout-safe
python tools/match.py --a ./scout.exe --b "python tools/fairy.py fairy-stockfish_x86-64-bmi2.exe" --b-option EvalFile=misere-c488fb592f7b.nnue --b-option "Use NNUE=true" --b-option "Move Overhead=0" --b-option Threads=1 --b-option Hash=16 --pairs 32 --seed 181 --nodes 5000 --out replay-scout-fairy
python tools/verify.py replay-scout-fairy
```

Scores count wins plus half the draws, divided by games. Intervals use the [paired method](README.md#match-protocol) over opening pairs. The two-sided randomization test independently swaps A and B within each pair. Results are exploratory, with no adjustment for multiple trials. Shared openings across matches mean their game counts cannot be pooled as independent evidence.
