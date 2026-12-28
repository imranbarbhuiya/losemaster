# Playing from the initial position

The [development match](space-trial/) used the ordinary initial board in misère chess. Both engines received `go nodes 50000` on every turn, including move one. Neither had an opening book. Each game used fresh processes, one search thread and 16 MiB of hash per engine. A wins by getting checkmated. The PGN tag `MisereResult` gives the misère score. `Result` is orthodox.

## Development and selection

We tested [36 settings](space-sweep/README.md) of [one experimental build](space-trial/experiment.patch) on the starting board, with colors reversed for each setting. The patch applies to `6129c53`. The selected trial was 170 on Windows, with DeepSearch enabled. It scores the availability of central pawn breaks, territory and queen mobility, attacking chances and piece safety. It also searches escapes from attacks on valuable pieces earlier. Trial numbers encode these four weights from low to high in two bits each, so 170 sets each weight to two. The score does not depend on the opponent, move number, opening or recorded games.

Trial 170 won with White and drew with Black. The two games are a selected example from the search for a better configuration. They cannot establish superiority. The Windows machine has an Intel Core i7-12700F. We used Blood 0.0.25, Clang 19.1.5, Python 3.14.10, chess 1.11.2 and the [pinned Fairy-Stockfish BMI2 executable and misère network](README.md#external-opponents). Both checksums, the selected variant, network and a selfmate in one were verified before play.

Of the other settings, 33 drew twice. Trials 111 and 149 each lost one and drew one. We froze 170 as the experimental UCI option `Space` and [specified the follow-up tests before play](https://github.com/imranbarbhuiya/losemaster/commit/6ff2e54).

## Replay with the integrated engine

Both live matches, on [Apple M3](space-start/) and [Windows x64](space-windows/), produced exactly the same two games as the development trial. We also replayed all 405 Losemaster decisions on the Mac against the recorded Windows moves. These runs test reproducibility. They give just one selected opening pair, with a paired p-value of 1 and a score interval covering 0–100%.

The [White game](space-start/games.pgn#L12) began **1.c4 e6 2.Nc3 d5**. Material was level after 15 moves. White offered both knights with **17.Nxf7** and **19.Nxd5**, then gave up a bishop with **24.Bg6+**. After **24...Nxg6** White was five pawn units behind. **25.g8=Q+** put White three ahead, and by move 30 the lead was seven. The promotion left White with two queens to steer Black’s king.

In the finish, Black had exactly one legal move on each of its final six turns. The game establishes that Black had to give mate after **79.b3**. It does not establish a forced win from move one.

> 74.Qd3+ Ke1 75.Qe3+ Kd1 76.Kh1 h3 77.Qec1+ Ke2 78.Q8c4+ Kf2 79.b3 hxg2#

## What changed

Space runs in Blood. With at least 14 pieces on the board, its hand-built evaluation rewards space, coordinated attacks and potential checks on unattacked squares. It penalizes blocking central pawns, leaving pieces undefended under attack and exposing the king too early. The search also considers quiet escapes from threats earlier and protects them from late move pruning and reductions. This search runs even when the board has fewer pieces. Space includes DeepSearch. Loading a neural evaluator replaces the hand-built evaluation. No new network was trained for this experiment.

## Opening comparison

To isolate the middlegame changes from the earlier endgame search, compare Space to DeepSearch at **5,000 nodes per move** on all 128 hand-written opening pairs, seed 31415. Both engines use the same built-in evaluator apart from Space’s additional terms. The primary result is the completed game score with the exact two-sided paired test at 5%. Keep the default unchanged without evidence of an improvement. The secondary diagnostic is Space’s average material difference after move 30, with pawns worth one, minor pieces three, rooks five and queens nine. Use the final position if a game ends earlier. This measures one aspect of middlegame play. More material alone does not win a game of misère chess.
