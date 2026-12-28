# Testing at 50,000 nodes

We repeated the [starting-board test](lock-start-50000/) with both colors. That is one deterministic opening pair. The opening and endgame matches below ask different questions. Every opponent receives the same UCI node request and plays with one thread. Engines count nodes differently. A win means the engine was checkmated. Use the PGN tag `MisereResult` when scoring games.

## Separating play from the opening and play from an endgame

The standard suite consists of 128 hand-written opening lines. The second suite consists of 256 generated opening lines, available via `--fresh`. Neither suite uses an engine to choose moves. These games measure play with almost all the pieces still on the board. The generated suite was used in an [earlier test at 1,000 nodes](losemaster.md#independent-opening-test).

The new [endgame set](../tools/endgames.txt) contains 120 positions from this project's earlier self-play. The [sampler](../tools/endgames.py) picks the first eligible position for each distinct opening line in a fixed sequence of archives. It reads no game scores or engine evaluations. Each row gives the source archive, round, ply and FEN. The positions start immediately after an irreversible move with the side to move out of check and at least two legal choices.

One player has a queen and five to ten pieces including the king. The other has two to four pieces, no rook or queen, and a pawn blocked by another pawn. At most 13 pieces remain. The stronger side often needs to keep that pawn alive to force a mating capture. Both engines play both sides. This is a specialized test of conversion and defense. It deliberately concentrates a common misère motif and cannot measure strength from a normal opening.

Regenerate and check the positions from the repository root with Python and chess 1.11.2.

```sh
python tools/endgames.py | diff - tools/endgames.txt
python -m unittest tests.test_match
```

The development endgame sample uses `--endgames --seed 347 --pairs 32`. The Fairy-Stockfish sample skips those 32 positions using `--endgames --seed 347 --skip 32 --pairs 32`. The opening samples use separate seeds. The [referee](../tools/match.py) plays until a rules-based result, and the [replay checker](../tools/verify.py) rejects illegal moves, premature endings and scoring errors. See the [paired test](README.md#match-protocol) and [pinned opponent binaries and NNUE](README.md#external-opponents) for details.

To compare two builds against a common opponent, run `python tools/verify.py results/net-start --compare results/anchor-start` or substitute another pair of directories. The checker first audits each match. It then checks the opponent command, options, limits and ordered starting positions including move history. It subtracts the second build’s score from the first build’s score within each position pair before computing a confidence interval and a two-sided sign-flip test. A shared opponent command cannot establish the identity of the binaries on disk. Verify the checksums separately.

## Candidates

Each patch is relative to the Lock engine at `a0ffb16`. Apply one patch to a clean copy of that engine, using the match tools from `03b51e5` or newer. All these experiments use the built-in evaluator. The name Net refers to a mating net, and does not indicate that the optional neural evaluator is enabled.

* [Tempo](tempo-lock/experiment.patch) searches quiet pawn attacks earlier, follows a forced check evasion at the horizon and screens root moves for a forced loss to a series of checks. It only excludes a move after finding a selfmate for the opponent against every legal defense. An incomplete search cannot exclude a move.
* [Fort](fort-lock/experiment.patch) adds king shelter, countermove ordering and more selective search to Tempo.
* [Net](net-lock/experiment.patch) adds an offensive three-turn proof and scores how much space the enemy king can reach in three steps. It values keeping a blocked pawn for the final capture and leaving a route for our own king.
* [Anchor](anchor-lock/experiment.patch) uses Net’s search with a different evaluation. It puts more weight on immobilizing an edge pawn.

At 5,000 nodes the two extra three-turn probes are disabled by their budget threshold. The other changes still apply. All rows below are exploratory. The original openings use seed 1248, the generated openings use `--fresh --seed 6105`, and the blocked pawns use `--endgames --seed 347`. Each row uses half as many pairs as games.

| Candidate vs Lock on Apple M3 | Positions | W–D–L | Score | Approx. 95% interval | Paired p |
| --- | --- | ---: | ---: | ---: | ---: |
| [Tempo](tempo-lock/) | Original | 2–124–2 | 50.00% | 48.39–51.61% | 1 |
| [Fort](fort-lock/) | Original | 4–121–3 | 50.39% | 48.26–52.52% | 1 |
| [Anchor](anchor-lock/) | Original | 5–119–4 | 50.39% | 47.97–52.81% | 1 |
| [Net](net-lock/) | Original | 6–120–2 | 51.56% | 49.32–53.81% | 0.2891 |
| [Net](net-confirm/) | Generated | 8–244–4 | 50.78% | 49.40–52.17% | 0.3877 |
| [Net](net-ended/) | Blocked pawns | 9–44–11 | 48.44% | 44.49–52.38% | 0.6875 |
| [Anchor](anchor-ended/) | Blocked pawns | 7–46–11 | 46.88% | 43.06–50.69% | 0.2188 |

There was no clear winner in these matches. Several experiments reuse the same openings within a suite, so adding up their results would overstate the evidence.

## Starting position and ordinary openings at 50,000 nodes

From the initial board on Apple M3, [Tempo](tempo-start/), [Fort](fort-start/) and [Net](net-start/) each drew both games. [Anchor](anchor-start/) lost one and drew one. Use `--startpos --pairs 1 --seed 1`. Repeating these deterministic games would give no independent evidence.

[Fort](fort-open/) drew all 16 games from the first eight ordinary opening pairs with seed 181. [Net](net-lines/) drew 23 and lost one in the next 12 pairs (`--seed 181 --skip 8`). Net was behind by 0.29 pawns on average after move 20 and by 5.12 after move 40, valuing minor pieces at three pawns, rooks at five and queens at ten. In 21 of those games it was the first player reduced to a lone king. These observations prompted another test of middlegame play.

On Windows, [Net](net-open/) drew 30 and lost two from the first 16 generated openings (`--fresh --seed 1906 --pairs 16`). Both losses ended with a compulsory mating move. Neither ordinary opening sample showed an advantage over Fairy-Stockfish.

## Endgames at 50,000 nodes

In the [Windows match](net-end/) against Fairy-Stockfish, Net scored **15 wins, 49 draws and no losses**. It won 15 position pairs and tied 17. The score was 61.72% (approximate paired 95% interval 57.13–66.31%, exact two-sided paired p = 0.000061). This is a result for blocked-pawn endgames. Losemaster converted 15 of its 32 games with the queen and drew all 32 with the weaker material.

In [game 27.2](net-end/games.pgn#L799), Fairy-Stockfish had just one legal move on each of its final 41 turns. Losemaster promoted a pawn, brought a second queen into play and finished with **109...Qa7+ 110.Kc6 Bb5+ 111.axb5#**. Replay confirms the forced replies without assuming that the engine predicted all 41 in advance. In all 15 wins, every legal final reply gave mate.

### Comparison with the default engine

[Lock](lock-end/) also beat Fairy-Stockfish on the same 32 Windows positions (10 wins, 54 draws and no losses, 57.81%, approximate 95% interval 53.55–62.08%, paired p = 0.00195). It won ten games with the queen and drew every game on the weaker side. To reproduce this control, use the Net endgame command below with `--a ./lock.exe` and a new output directory.

The difference between the two engines was smaller than either one's lead over Fairy-Stockfish. Net scored better on six pairs, the same on 25 and worse on one. The estimated gain of 3.91 percentage points has an approximate 95% interval from −0.15 to +7.96 points (exact paired p = 0.125). Run `python tools/verify.py results/net-end --compare results/lock-end` to reproduce this calculation.

At 50,000 nodes on Apple M3, [Net vs Lock](net-deep/) scored 12 wins, 38 draws and 14 losses (48.44%, approximate 95% interval 45.23–51.64%, paired p = 0.625). Use `--nodes 50000 --endgames --seed 347 --skip 64 --pairs 32`. Both players won from opposite colors in several pairs. The result gives no basis to promote Net over Lock. Lock remains the default. Use `setoption name DeepSearch value true` to try Net in the same UCI executable.

In the earlier [starting-board loss](lock-start-50000/games.pgn), Black had to promote on move 106. Both queen and rook allow **107.Qa6+ Ke4 108.Qe6+ Kd3 109.Qd1+** followed by a forced mating capture. At 50,000 nodes from that position the default engine chose a queen and Net chose a bishop. Independent enumeration with [winning_keys](../tools/tactics.py) found no three-move selfmate after either minor promotion. This only proves the short defense. The [regression test](../tests/test_search.py) checks the forcing line and the choice of a minor piece.

We compared the integrated engine to each original build at 50,000 nodes in 25 positions per setting. The best move, reported score, depth and node count matched in all 50 comparisons. These checks covered the initial position, ten ordinary openings, nine endgames and five defensive positions from losses. The integrated version also checks the clock during proof search and preserves an unrefuted fallback if a timed search ends before the first completed iteration.

A second check on Apple M3 timed 24 positions in three passes per executable at 50,000 nodes. Each pass used the initial position, eight hand-written lines with seed 245, six generated lines with seed 821 and nine endgames with seed 338. Wall time included the UCI round trip and a fresh game reset for each position. Median times were 23.93 ms for the original Lock build and 23.80 ms for the integrated default, 24.55 ms for the original Net build and 24.08 ms with DeepSearch. All decisions, depths, scores and reported node counts matched within each comparison. These short runs on a shared host check for a large slowdown and do not establish a speed advantage.

### Confirmation match

The [plan published before play](https://github.com/imranbarbhuiya/losemaster/commit/592c90a) reserved the last 24 positions in the shuffled set for a single color-reversed match between the integrated Net option and the pinned Apple Silicon Fairy-Stockfish. Use `--a build/losemaster --a-option DeepSearch=true --nodes 50000 --endgames --seed 347 --skip 96 --pairs 24` and the same opponent options as above. All 48 games count. The test requires a positive score difference and a two-sided paired p-value below 0.05. The holdout consists of different positions from the same sampling procedure. It can confirm performance on that type of endgame only.

The [integrated engine](https://github.com/imranbarbhuiya/losemaster/commit/363d147) passed this test with **10 wins, 37 draws and one loss** in [48 games](deep-confirm/). It won nine position pairs, tied 15 and lost none (59.38%, two-sided exact paired p = 0.00391). Both players converted the same position in pair 2. Losemaster won from the queen side in ten positions, Fairy-Stockfish in one. The conservative 95% Hoeffding interval for the score is 31.65–87.10%. With only 24 pairs it gives a much looser bound than the sign-flip test, which uses the sizes of the nine nonzero differences.

In [game 17.1](deep-confirm/games.pgn#L484), Fairy-Stockfish had a single legal reply on each of its last 44 turns. Losemaster finished with **126.Qa2+ Kd4 127.Qd1+ Kc3 128.Rb4 axb4#**. Verify the moves with `python tools/verify.py results/deep-confirm --lines`. Reproduce the match on Apple M3 with Blood 0.0.25 and the pinned Apple Silicon opponent.

```sh
make
python tools/match.py --a build/losemaster --a-option DeepSearch=true \
  --b "python tools/fairy.py /path/to/fairy-stockfish_apple-silicon" \
  --b-option EvalFile=misere-c488fb592f7b.nnue --b-option 'Use NNUE=true' \
  --b-option 'Move Overhead=0' --b-option Threads=1 --b-option Hash=16 \
  --nodes 50000 --endgames --seed 347 --skip 96 --pairs 24 --out build/confirm
python tools/verify.py build/confirm --lines
```

## Piece placement learned from self-play

[Map](map-confirm/experiment.patch) added a piece-square correction to Net with 14 or more pieces on the board. We fitted the 384 offsets with [NumPy](map-confirm/fit.py) on the first 130 plies of 2,048 games from 16 earlier engine-vs-engine experiments in this repository. All are Losemaster self-play, including games under its earlier name. No opponent games or evaluations supplied labels. The target measures the change in material nine to eighteen plies later, clipped to 380 centipawns in either direction. The fit penalizes extreme values and disagreements between adjacent squares.

The training set had 61,702 unique positions. We assigned whole opening lines to validation by a hash of their moves, leaving 4,969 validation positions. Root mean squared error fell from 171.43 to 169.75 centipawns with the rounded tables and a fitted side-to-move term. In play, Blood adds the integer offsets to the existing evaluation, which has its own tempo term. To regenerate the tables, run `python results/map-confirm/fit.py build/placement.blood` from the project root with the pinned packages and an existing build directory.

On Apple M3, [Map vs Lock](map-confirm/) at 5,000 nodes (`--fresh --seed 6120 --pairs 128`) scored 9 wins, 241 draws and 6 losses (50.59%, approximate 95% interval 49.03–52.14%, paired p = 0.6072). The [two starting-board games](map-start/) at 50,000 nodes against Fairy-Stockfish were a draw and a loss. The improvement on the prediction task did not establish better play.

## Further 50,000-node trials

[Checks](checks-start/experiment.patch) adds a middlegame bonus for up to three different unattacked squares from which a piece could give check. This estimate ignores pins. From the end of the opening through move 40 in [Net’s 24 games](net-lines/), with the material gap at most five pawns before the move, Fairy-Stockfish gave 48 noncapturing checks on unattacked squares and Net gave 12. That observation motivated the trial. It does not show whether the bonus helps. Checks [drew both games from the initial board](checks-start/) on Windows.

[Relay](relay-start/experiment.patch) adds a deeper search for chains of checks with compulsory replies. It also searches more check evasions at the horizon. On Apple M3 it [drew both games from the initial board](relay-start/) and [drew 30 and lost two](relay-open/) from 16 generated openings (`--fresh --seed 1906 --skip 32 --pairs 16`). Its opening score was 46.88% (conservative 95% interval 12.92–80.83%, paired p = 0.5).

One example explains the limits of emergency defense. In [game 7.1 of Net’s Windows opening match](net-open/games.pgn#L160), White could choose Kf8 or Ke8 on move 159. From either square, Black had **159...Qh8+ 160.Ke7 Qd6+ 161.Qxd6#**. The decisive mistake came earlier.

[Window](window-lock/experiment.patch) starts from Checks and uses aspiration windows, countermove ordering and history-dependent reductions for late quiet moves. On Apple M3 it [scored 9 wins, 115 draws and 4 losses against Lock](window-lock/) at 5,000 nodes with seed 1248 (51.95%, approximate 95% interval 49.09–54.82%, paired p = 0.2734). At 50,000 nodes against Fairy-Stockfish, it [drew both games from the initial board](window-start/) and [drew 22 and lost two](window-open/) on the same 12 openings as Net (`--seed 181 --skip 8 --pairs 12`). The score was 45.83% (conservative 95% interval 6.63–85.04%, paired p = 0.5). Compared directly on the same opening pairs, Window did worse on one and tied the rest. It remains an experiment.

### Follow-up tests for Checks

Checks scored **one win, 30 draws and one loss** in [32 Windows games](checks-open/) against Fairy-Stockfish (50.00%, conservative 95% interval 16.05–83.95%, paired p = 1). Use the Windows opponent command below with `--a ./checks.exe --nodes 50000 --fresh --seed 1906 --skip 16 --pairs 16` in place of the endgame settings.

In [game 8.1](checks-open/games.pgn#L186), the generated opening **1.c4 e6 2.d4 Nc6 3.Bg5 Bd6 4.Nc3 a6** left Black’s queen exposed. Both engines took it with **5.Bxd8** as White. Losemaster converted this advantage and held a draw with Black in game 8.2. At move 65 it pinned down the black king, then marched its h-pawn to promotion. Fairy-Stockfish had exactly one legal move on each of its last 13 turns. After **75.h8=Q Kd4 76.Qa3 Kc4 77.Rb5**, Black had to play **77...axb5#**. In game 9.1 Fairy-Stockfish won with seven compulsory replies.

We [specified a separate trial](https://github.com/imranbarbhuiya/losemaster/commit/a6d7baa) on 16 hand-written opening pairs with the same Checks build, the pinned Apple Silicon Fairy-Stockfish, `--nodes 50000 --seed 181 --pairs 16`, and no `--fresh` flag. None of these positions gives the first player an immediate queen capture by a pawn, knight, bishop or rook. In the [32 games](checks-lines/), Checks scored 0 wins, 31 draws and 1 loss (48.44%, conservative 95% interval 14.48–82.39%, paired p = 1). This small test is exploratory.

On Apple M3 the [comparison with Lock](checks-lock/) on 64 hand-written pairs at 5,000 nodes and seed 1248 produced 4 wins, 118 draws and 6 losses for Checks (49.22%, approximate 95% interval 46.43–52.01%, paired p = 0.7813). Checks remains a separate experiment.

## Replaying engine decisions

The [decision checker](../tools/replay.py) runs a local engine against the moves stored in one PGN round. It sends a new UCI search for every A move after the opening, keeps the engine’s search history, and exits with an error at the first different decision. B’s recorded moves are supplied directly. This checks reproducibility and does not count as another match.

```sh
python tools/replay.py results/deep-confirm/games.pgn 17.1 --engine build/losemaster --option DeepSearch=true --nodes 50000
```

The integrated engine reproduced all 76 decisions in that game on Apple M3. To build the separate Checks trial from a Git clone containing the original Lock revision, run `make checks`. This rebuilds the historical source with just the archived Checks patch under `build/checks`. The resulting executable is `build/losemaster-checks`. The main source tree and default executable are unchanged.

On Apple M3 the rebuilt Checks binary matched all 73 decisions in the Windows win. Substituting the default engine failed the check at move nine. To reproduce the positive test from a full clone, use the following commands.

```sh
make checks
python tools/replay.py results/checks-open/games.pgn 8.1 --engine build/losemaster-checks --nodes 50000
```

## Reproduction

On macOS we used an Apple M3, Blood 0.0.25 release mode with Apple Clang 21.0.0, Python 3.12.14 and chess 1.11.2. The Windows host has an Intel Core i7-12700F, Clang 19.1.5, Python 3.14.10 and chess 1.11.2. We generated Windows x64 IR with the same Blood compiler and used the [Windows link procedure](losemaster.md). Each game starts two new processes with a single search thread and 16 MiB of hash requested per engine. The opponent is the [pinned Fairy-Stockfish build](README.md#external-opponents) with the misère NNUE enabled.

For example, with the engine sources from `03b51e5`, the patches in this report, Python dependencies and Blood on PATH, run the following. Put the network beside the opponent binary. Replace the binary path with the Windows BMI2 build for the Windows matches. The JSON in each directory gives the exact settings. Paths in those files refer to temporary build locations.

```sh
mkdir -p build
BLOOD_JOBS=1 blood build --release -o build/lock
git apply results/net-lock/experiment.patch
BLOOD_JOBS=1 blood build --release -o build/net
python tools/match.py --a build/net --b build/lock --nodes 5000 --pairs 64 --seed 1248 --out build/compare
python tools/verify.py build/compare
python tools/match.py --a build/net --b "python tools/fairy.py /path/to/fairy-stockfish_apple-silicon" \
  --b-option EvalFile=misere-c488fb592f7b.nnue --b-option 'Use NNUE=true' \
  --b-option 'Move Overhead=0' --b-option Threads=1 --b-option Hash=16 \
  --nodes 50000 --pairs 12 --seed 181 --skip 8 --out build/lines
python tools/verify.py build/lines --lines
python tools/match.py --a ./net.exe --b "python tools/fairy.py fairy-stockfish_x86-64-bmi2.exe" \
  --b-option EvalFile=misere-c488fb592f7b.nnue --b-option 'Use NNUE=true' \
  --b-option 'Move Overhead=0' --b-option Threads=1 --b-option Hash=16 \
  --nodes 50000 --endgames --seed 347 --skip 32 --pairs 32 --out build/endgames
python tools/verify.py build/endgames --lines
```
