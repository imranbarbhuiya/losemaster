# Playing from the initial position

The [development match](space-trial/) used the ordinary initial board in misère chess. Both engines received `go nodes 50000` on every turn, including move one. Neither had an opening book. Each game used fresh processes, one search thread and 16 MiB of hash per engine. A wins by getting checkmated. The PGN tag `MisereResult` gives the misère score. `Result` is orthodox.

## Development and selection

We are testing 36 settings of [one experimental build](space-trial/experiment.patch) on the starting board, with colors reversed for each setting. The patch applies to `6129c53`. The selected trial is 170 on Windows, with DeepSearch enabled. It scores the availability of central pawn breaks, territory and queen mobility, attacking chances and piece safety. It also searches escapes from attacks on valuable pieces earlier. Trial numbers encode these four weights from low to high in two bits each, so 170 sets each weight to two. The score does not depend on the opponent, move number, opening or recorded games.

Trial 170 won with White and drew with Black. The two games are a selected example from the search for a better configuration. They cannot establish superiority. The Windows machine has an Intel Core i7-12700F. We used Blood 0.0.25, Clang 19.1.5, Python 3.14.10, chess 1.11.2 and the [pinned Fairy-Stockfish BMI2 executable and misère network](README.md#external-opponents). Both checksums, the selected variant, network and a selfmate in one were verified before play.

## Follow-up plan

Freeze trial 170 as the Space option. Rebuild and play both colors from the initial position at 50,000 nodes on Apple M3. Repeated play of the same position tests reproducibility. It does not add independent observations.

To isolate the middlegame changes from the earlier endgame search, compare Space to DeepSearch at **5,000 nodes per move** on all 128 hand-written opening pairs, seed 31415. Both engines use the same built-in evaluator apart from Space’s additional terms. The primary result is the completed game score with the exact two-sided paired test at 5%. Keep the default unchanged without evidence of an improvement. The secondary diagnostic is Space’s average material difference after move 30, with pawns worth one, minor pieces three, rooks five and queens nine. Use the final position if a game ends earlier. This measures one aspect of middlegame play. More material alone does not win a game of misère chess.
