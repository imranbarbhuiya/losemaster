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

## Reproduction

On macOS we used an Apple M3, Blood 0.0.25 release mode with Apple Clang, Python 3.12.14 and chess 1.11.2. The Windows host has an Intel Core i7-12700F, Clang 19.1.5, Python 3.14.10 and chess 1.11.2. We generated Windows x64 IR with the same Blood compiler and used the [Windows link procedure](losemaster.md). Each game starts two new processes with a single search thread and 16 MiB of hash requested per engine. The opponent is the [pinned Fairy-Stockfish build](README.md#external-opponents) with the misère NNUE enabled.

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
```
