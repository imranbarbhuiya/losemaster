# Losemaster experiments

The [original matches](README.md) used the same game rules and the earlier name Rookweft. Here a win means engine A was checkmated. The [referee](../tools/match.py) plays each opening twice with colors reversed. It starts fresh UCI processes for each game. The [replay checker](../tools/verify.py) verifies every move, the first terminal position, both result conventions and the reported statistics. The `Result` tag is orthodox. The `MisereResult` tag scores the match.

## Fairy-Stockfish

The [50,000-node report](deep.md) covers opening matches, blocked-pawn endgames and the experimental DeepSearch setting.

**Lock** (`dd1e3a4`) won the [independent test](#independent-opening-test) at 1,000 nodes per move. On the original 128 openings at [5,000 nodes per move](lock-fairy/), Lock won two games, drew 254 and lost none (50.39%, approximate 95% interval 49.83–50.95%, paired p = 0.5). It is still unclear which engine is stronger with a larger search budget. Use `--a ./lock.exe --pairs 128 --seed 181 --nodes 5000` with the Fairy-Stockfish options below. The earlier versions and controls follow.

### Scout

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

### Full opening suite

We extended the run to all 128 openings by playing the [remaining 96 pairs](scout-rest/games.pgn) with the same seed and `--skip 32 --pairs 96`. Those games added one win, 188 draws and three losses. Together the two batches scored **2 wins, 251 draws and 3 losses** (49.80%, approximate 95% interval 48.91–50.70%, paired p = 1). The paired totals in half points were 1 in three openings, 2 in 123 openings and 3 in two openings. Both wins used a blocked edge pawn. In the second win, round 9.1 of the extension, White forced **124.Qa1+ Kc2 125.Qa2+ Kc3 126.b4 axb4#**.

At [1,000 nodes per move](scout-bullet/), Scout won five games and drew 251 with the same 128 openings (50.98%, approximate 95% interval 50.10–51.86%, paired p = 0.0625). With only five informative pairs, the approximate interval is optimistic. We use the exact paired test to judge the result. Use `--pairs 128 --seed 181 --nodes 1000` with the same opponent settings.

[Lock](lock-bullet/) also scored 5 wins, 251 draws and no losses under those conditions. It won on a different set of five openings. All five games ended with a sequence of at least eight consecutive turns on which Fairy-Stockfish had exactly one legal move. To see those sequences, run `python tools/verify.py results/lock-bullet --lines`.

In game 66.1 the first such move came after **50.Rxe1**. White marched its pawn from a2 to a8 and promoted it while the black king shuttled between f5 and f6. The new queen sacrificed itself with **62.Qg6+**. Black’s only legal answer, **62...hxg6#**, checkmated White. The replay certifies all 13 compulsory replies. The engine chose the moves one at a time, with no claim that it foresaw the entire continuation on move 50.

### Independent opening test

The [pre-match plan](https://github.com/imranbarbhuiya/losemaster/commit/93e774c) fixed the Lock build (`dd1e3a4`), the opponent, `--fresh --pairs 256 --seed 1906 --nodes 1000` and the two-sided paired test at 5%. All 512 games count. The 1,000-node limit was selected after seeing Scout’s results on the original suite. No game from that suite contributes to this test.

The [generator](../tools/match.py) plays eight quiet plies with pawns, knights and bishops. It prefers central squares and minor-piece development, excludes captures, checks and moves onto pawn attacks and removes duplicates against the original 128 positions. Neither engine evaluates or selects these lines. The [test](../tests/test_match.py) pins the 256 positions before shuffling. Conclusions apply to this opening distribution and budget.

In the [games](lock-fresh/games.pgn), Lock won **14**, drew **497** and lost **1**. Its [score](lock-fresh/summary.json) was 51.27% (approximate 95% interval 50.46–52.08%, exact paired p = 0.00171). It won 13 opening pairs, including a sweep of both colors in pair 186, tied 242 and lost one. Of its 14 wins, 12 ended with an a- or h-pawn capture, one with a d-pawn capture and one with a queen capture. Every legal last move gave mate in all 15 decisive games. A win in this setting gives no general Elo estimate.

### Starting position

With no opening moves supplied, we played one pair at each of [1,000](start-1000/), [2,000](start-2000/), [5,000](start-5000/), [10,000](start-10000/), [20,000](start-20000/) and [50,000](start-50000/) nodes per move. Both colors drew at every budget except 20,000, where Scout lost one and drew one. These are deterministic examples of a single position and cannot estimate playing strength. Use `--startpos --pairs 1 --seed 1` instead of the opening options and set the corresponding node limit.

The final build (`fe1ee98`, named `losemaster.exe`) drew both colors at [1,000](lock-start-1000/), [2,000](lock-start-2000/), [5,000](lock-start-5000/), [10,000](lock-start-10000/) and [20,000](lock-start-20000/) nodes per move. At [50,000](lock-start-50000/) it drew as White and lost as Black. In game 1.2, Fairy-Stockfish forced **107.Qa6+ Ke4 108.Qe6+ Kd3 109.Qd1+ Qxd1#**. Use the same starting-position command with `--a ./losemaster.exe`.

### Composed positions

On the [24 original selfmates in two](../tests/tactics.txt), Scout scored [22 wins, 13 draws and 13 losses](scout-tactics/) at 400 nodes per move (59.38%, conservative 95% interval 31.65–87.10%, exact paired p = 0.00391). It won nine pairs and tied fifteen. The exact test uses the nine unequal pairs, while the interval here uses a conservative bound on the mean for fewer than 30 pairs. These are known test positions chosen for a forced finish. This measures short tactics and gives no estimate of performance from ordinary openings. Use `--tactics --pairs 24 --seed 49 --nodes 400`.

[Lock](lock-tactics/) scored 23 wins, 14 draws and 11 losses in the same tactical match (62.50%, conservative 95% interval 34.78–90.22%, paired p = 0.000488). It won 12 pairs and tied 12. Use `--a ./lock.exe` to run the newer build.

### Fixed time per move

On the same 32 pairs at five milliseconds requested per move, Scout scored **3 wins, 59 draws and 2 losses** ([games](scout-time/games.pgn), [settings](scout-time/summary.json)). The score was 50.78% with a 95% interval of 47.15% to 54.41%, paired p = 1. Every decisive game ended with a forced final reply. Timing depends on system load. To repeat this run, replace `--nodes 5000` in the Fairy-Stockfish command below with `--movetime 5` and choose a new output directory.

[Lock](lock-time/) won one game and drew 127 across the first 64 pairs (50.39%, approximate 95% interval 49.59–51.19%, paired p = 1). Use `--a ./lock.exe --pairs 64 --seed 181 --movetime 5`. Both engines received the same UCI movetime request. No game ended by forfeit. This trial did not establish a speed advantage.

## Development matches

| Games | A | B | Seed | W–D–L | Score | 95% interval | Paired p |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [Safe vs baseline](safe-base/games.pgn) | `159a23f` | `3184e78` | 925 | 7–121–0 | 52.73% | 50.72–54.75% | 0.0156 |
| [Cage vs baseline](lure-base/games.pgn) | Cage | `3184e78` | 925 | 16–112–0 | 56.25% | 53.23–59.27% | 0.000061 |
| [Cage vs Safe](lure-safe/games.pgn) | Cage | `159a23f` | 1977 | 2–126–0 | 50.78% | 49.66–51.90% | 0.5 |
| [Scout vs Safe](scout-safe/games.pgn) | `f5df7bc` | `159a23f` | 1977 | 12–115–1 | 54.30% | 51.61–56.99% | 0.00342 |
| [Guard vs Scout](guard-scout/games.pgn) | Guard | `f5df7bc` | 777 | 6–120–2 | 51.56% | 49.32–53.81% | 0.289 |
| [Lock vs Scout](lock-scout/games.pgn) | `dd1e3a4` | `f5df7bc` | 777 | 10–118–0 | 53.91% | 51.30–56.51% | 0.00391 |
| [Seal vs Lock](seal-lock/games.pgn) | Seal | `dd1e3a4` | 1393 | 4–122–2 | 50.78% | 48.81–52.75% | 0.6875 |
| [Swap vs Lock](swap-lock/games.pgn) | Swap | `dd1e3a4` | 1393 | 5–120–3 | 50.78% | 48.51–53.06% | 0.7266 |

The first change rewards development and mobility on squares that enemy pawns cannot attack. It orders captures by potential gain and avoids spending the full budget on low-value exchanges. It limits the separate short selfmate search to positions with at most 18 pieces. The match tests this package as a whole. Each of its seven wins occurred in a different opening pair. Every legal final reply delivered mate in each win.

Cage is `159a23f` plus the [experimental evaluation patch](lure-base/experiment.patch). It rewards keeping a blocked pawn, bringing our king up behind our blocker and putting the other king two files away to cover escape squares. The standalone change did not establish a gain against Safe. Scout combined the geometry with passed-pawn bonuses, pawn-aware move ordering, a selective null-move search and use of completed improvements from interrupted iterations. Only that combination earned promotion against Safe. Null moves are a search heuristic and never legal game actions. The mate solver disables them.

[Guard](guard-scout/experiment.patch) added pawn structure, pressure near both kings, extra ordering for development and deeper exchange searches. The match was inconclusive, so Guard did not replace Scout. Apply the patch to `f5df7bc` to reproduce the experiment.

Lock built on Guard. It recognizes a second enemy pawn, a friendly knight or a friendly bishop as a potential pawn blocker. It reduces the value of extra material with a large lead against very few pieces. In search it demotes expensive captures on defended squares and lowers the priority of quiet moves that failed before a cutoff. This package beat Scout on nine opening pairs and tied the other 55. All ten wins ended with compulsory mate by an a- or h-pawn. The result measures the combined changes.

[Seal](seal-lock/experiment.patch) valued edge pawns more highly and estimated which squares the king could escape to after the intended pawn capture. It also rewarded keeping other pieces from defending the sacrifice square. Its two extra wins were inconclusive. Apply this patch to `fe1ee98`, which implements the same occupied-file mask as `dd1e3a4` with shifts. All 256 possible masks agree.

[Swap](swap-lock/experiment.patch) estimated capture sequences by finding the cheapest legal recapture on the target square, including newly exposed sliding pieces. It used the estimate to rank exchanges and skip some losing moves in selective search. Apply this patch independently to `fe1ee98`. The test did not establish a gain. Both experimental patches remain disabled.

## Conditions and reproduction

Each game used 5,000 requested nodes per move unless indicated. Node accounting varies across engines. The machine was an Intel Core i7-12700F running Windows x64. Each engine used one thread. These runs used Blood 0.0.25 release builds, Clang 19.1.5 and Python 3.14 with chess 1.11.2. Blood emitted Windows x64 LLVM IR on an Apple M3 with `blood build --release --target windows-x64 --emit ir -o NAME.ll`. Clang on Windows compiled the shards with the generated manifest flags and linked them with the generated resource and system libraries. Build each listed commit and name its executable as shown in the [settings](safe-base/summary.json).

```sh
python tools/match.py --a ./safe.exe --b ./base.exe --pairs 64 --seed 925 --nodes 5000 --out replay-safe
python tools/match.py --a ./lure.exe --b ./base.exe --pairs 64 --seed 925 --nodes 5000 --out replay-lure-base
python tools/match.py --a ./lure.exe --b ./safe.exe --pairs 64 --seed 1977 --nodes 5000 --out replay-lure-safe
python tools/match.py --a ./scout.exe --b ./safe.exe --pairs 64 --seed 1977 --nodes 5000 --out replay-scout-safe
python tools/match.py --a ./scout.exe --b "python tools/fairy.py fairy-stockfish_x86-64-bmi2.exe" --b-option EvalFile=misere-c488fb592f7b.nnue --b-option "Use NNUE=true" --b-option "Move Overhead=0" --b-option Threads=1 --b-option Hash=16 --pairs 32 --seed 181 --nodes 5000 --out replay-scout-fairy
python tools/verify.py replay-scout-fairy
python tools/match.py --a ./lock.exe --b "python tools/fairy.py fairy-stockfish_x86-64-bmi2.exe" --b-option EvalFile=misere-c488fb592f7b.nnue --b-option "Use NNUE=true" --b-option "Move Overhead=0" --b-option Threads=1 --b-option Hash=16 --fresh --pairs 256 --seed 1906 --nodes 1000 --out replay-lock-fresh
python tools/verify.py replay-lock-fresh --lines
python tools/match.py --a ./guard.exe --b ./scout.exe --pairs 64 --seed 777 --nodes 5000 --out replay-guard-scout
python tools/match.py --a ./lock.exe --b ./scout.exe --pairs 64 --seed 777 --nodes 5000 --out replay-lock-scout
python tools/match.py --a ./seal.exe --b ./lock.exe --pairs 64 --seed 1393 --nodes 5000 --out replay-seal-lock
python tools/match.py --a ./swap.exe --b ./lock.exe --pairs 64 --seed 1393 --nodes 5000 --out replay-swap-lock
```

Scores count wins plus half the draws, divided by games. Intervals use the [paired method](README.md#match-protocol) over opening pairs. The two-sided randomization test independently swaps A and B within each pair. Development matches are exploratory, with no adjustment for multiple trials. The independent opening test used a single prespecified comparison. Shared openings across matches mean their game counts cannot be pooled as independent evidence.
