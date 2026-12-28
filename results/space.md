# Playing from the initial position

The [development match](space-trial/) used the ordinary initial board in misère chess. Both engines received `go nodes 50000` on every turn, including move one. Neither had an opening book. Each game used fresh processes, one search thread and 16 MiB of hash per engine. A wins by getting checkmated. The PGN tag `MisereResult` gives the misère score. `Result` is orthodox.

## Development and selection

We tested [36 settings](space-sweep/README.md) of [one experimental build](space-trial/experiment.patch) on the starting board, with colors reversed for each setting. The patch applies to `6129c53`. The selected trial was 170 on Windows, with DeepSearch enabled. It scores the availability of central pawn breaks, territory and queen mobility, attacking chances and piece safety. It also searches escapes from attacks on valuable pieces earlier. Trial numbers encode these four weights from low to high in two bits each, so 170 sets each weight to two. The score does not depend on the opponent, move number, opening or recorded games.

Trial 170 won with White and drew with Black. The two games are a selected example from the search for a better configuration. They cannot establish superiority. The Windows machine has an Intel Core i7-12700F. We used Blood 0.0.25, Clang 19.1.5, Python 3.14.10, chess 1.11.2 and the [pinned Fairy-Stockfish BMI2 executable and misère network](README.md#external-opponents). Both checksums, the selected variant, network and a selfmate in one were verified before play.

Of the other settings, 33 drew twice. Trials 111 and 149 each lost one and drew one. We froze 170 as the experimental UCI option `Space` and [specified the follow-up tests before play](https://github.com/imranbarbhuiya/losemaster/commit/6ff2e54).

## Replay with the integrated engine

Both live matches, on [Apple M3](space-start/) and [Windows x64](space-windows/), produced exactly the same two games as the development trial. We also replayed all 405 Losemaster decisions on the Mac against the recorded Windows moves. These runs test reproducibility. They give just one selected opening pair, with a paired p-value of 1 and a score interval covering 0–100%.

The [White game](space-start/games.pgn#L12) began **1.c4 e6 2.Nc3 d5**. Material was level after 15 moves. From this same board with an empty hash and 50,000 nodes, DeepSearch chose **16.Rf3** and Space chose **16.f5**. The [regression test](../tests/test_search.py) checks both choices. Whether **16.Rf3** could also win is unknown. White offered both knights with **17.Nxf7** and **19.Nxd5**, then gave up a bishop with **24.Bg6+**. After **24...Nxg6** White was five pawn units behind. **25.g8=Q+** put White three ahead, and by move 30 the lead was seven. The new queen was White’s original f-pawn. **29.Rxb7+** forced Black to block with **29...Qc7**. After **30.Qxf8+**, Black had to play **30...Kd7**, leaving White to take the queen with **31.Qxc7+**.

In the finish, Black had exactly one legal move on each of its final six turns. After **79.b3**, the black king had no legal move. White’s pawns on a4 and h2 blocked both black pawn pushes. The only move left was **79...hxg2#**. The king on f2 defended g2, so White could not capture the pawn. The game does not establish a forced win from move one.

> 74.Qd3+ Ke1 75.Qe3+ Kd1 76.Kh1 h3 77.Qec1+ Ke2 78.Q8c4+ Kf2 79.b3 hxg2#

## What changed

Space runs in Blood. With at least 14 pieces on the board, its hand-built evaluation rewards space, coordinated attacks and potential checks on unattacked squares. It penalizes blocking central pawns, leaving pieces undefended under attack and exposing the king too early. The search also considers quiet escapes from threats earlier and protects them from late move pruning and reductions. This search runs even when the board has fewer pieces. Space includes DeepSearch. Loading a neural evaluator replaces the hand-built evaluation. No new network was trained for this experiment.

## Opening comparison

In [256 games](space-deep/) on the Apple M3, Space won **10**, drew **237** and lost **9** against DeepSearch. The engines played both colors from all 128 hand-written openings at **5,000 nodes per move**, seed 31415. Both used the built-in evaluation. This lower budget switches off the three-turn selfmate probes for both engines.

Space scored 50.20% (approximate paired 95% interval 48.44–51.95%, exact two-sided paired p = 1). The [prespecified test](https://github.com/imranbarbhuiya/losemaster/commit/6ff2e54) found no clear improvement at the 5% level. The default stays unchanged.

We also measured Space’s material minus its opponent’s after Black’s 30th move, using the final position if a game ended earlier. A pawn counts as one unit, a knight or bishop three, a rook five and a queen nine. The mean was **+0.016 pawns** (approximate paired 95% interval −0.334 to +0.365, paired p = 0.945). The average was close to zero despite the big swing in the starting game. This is a secondary measure. Material alone cannot decide a misère game.

## Cross-check against Fairy-Stockfish

At 50,000 nodes, repeat the [12 earlier hand-written opening pairs](net-lines/) with Space using the same Mac opponent, network, seed 181 and skip 8. On Windows also repeat the [16 generated opening pairs](net-open/) with the original seed 1906 and no skip. Compare finished games and, separately, the change in material after move 30 for each opening pair. These openings have been used before. This is an exploratory cross-check at the target budget.

## Reproduction

Use the current match and verification tools. Build [the integrated engine](https://github.com/imranbarbhuiya/losemaster/commit/f02ae69) with Blood 0.0.25. We used one compiler worker, Apple Clang 21.0.0, Python 3.12.14 and chess 1.11.2 on an Apple M3. For the Windows run we used the [Windows x64 build procedure](losemaster.md#conditions-and-reproduction) and the BMI2 opponent. The adapter selects misère and starts Fairy-Stockfish in the folder containing the [verified executable and network](README.md#external-opponents). Each engine has its own definition of a node.

Run these commands from the project root in the Python environment described in the [build instructions](../README.md#search-and-testing). Use new output directories for each run.

```sh
make
python tools/match.py --a build/losemaster --a-option Space=true \
  --b "python tools/fairy.py /path/to/fairy-stockfish_apple-silicon" \
  --b-option EvalFile=misere-c488fb592f7b.nnue --b-option 'Use NNUE=true' \
  --b-option 'Move Overhead=0' --b-option Threads=1 --b-option Hash=16 \
  --nodes 50000 --startpos --seed 1 --pairs 1 --out build/start
python tools/verify.py build/start --lines

python tools/replay.py results/space-trial/games.pgn 1.1 --engine build/losemaster --option Space=true --nodes 50000
python tools/replay.py results/space-trial/games.pgn 1.2 --engine build/losemaster --option Space=true --nodes 50000

python tools/match.py --a build/losemaster --a-option Space=true \
  --b build/losemaster --b-option DeepSearch=true \
  --nodes 5000 --pairs 128 --seed 31415 --out build/comparison
python tools/verify.py build/comparison --material-at 30
```

For the 12-pair Fairy-Stockfish cross-check, replace `--startpos --seed 1 --pairs 1 --out build/start` with `--seed 181 --skip 8 --pairs 12 --out build/lines` in the first match command. For the Windows match, use `--fresh --seed 1906 --pairs 16 --out build/open` with the Windows executable names.
