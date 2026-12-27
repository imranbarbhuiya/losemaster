# Rookweft

A single-threaded UCI engine for **misère chess**, written in [Blood](https://blood-lang.org/). Both sides want to be checkmated. All normal chess moves, including castling, promotion and en passant, are legal. The king still has to escape check. Giving mate loses, receiving mate wins, and stalemate is a draw.

The search assumes the opponent will refuse to give mate whenever they have a better option. A useful piece can be worth keeping if it lets you check, pin, or block escape squares. A passed pawn can become a queen that forces the opponent's last move.

## Build and play

Use [Blood 0.0.25](https://github.com/anomalyco/blood/releases/tag/v0.0.25) and a host Clang. The Makefile defaults to one compiler worker, `/usr/bin/clang` and `blood` on PATH, preferring an isolated installation at `.local/toolchain/blood` if present. The executable uses POSIX polling for UCI input.

```sh
make BLOOD=/path/to/blood
./build/rookweft
```

Enter these UCI commands in order. Wait for `bestmove` before sending `quit`.

```text
uci
isready
ucinewgame
position fen 8/8/1Q6/2n5/k1N5/2b5/NR6/KB6 w - - 0 1
go mate 1
```

White can force Black to mate with **Qb3+** (`b6b3`). Black's only answer is **Nxb3#**. This position comes from the [Selfmate documentation](https://github.com/Jammies13/selfmate#analyze-a-position). The tests independently enumerate every legal first move and response.

To play from the initial position, use `position startpos`, then `go movetime 1000`. Send the complete move history on subsequent turns, for example `position startpos moves e2e4 e7e5`. Repetition detection depends on that history.

- The engine always plays misère chess. Standard GUIs display the orthodox winner. Disable GUI resignations, score adjudication and conventional endgame tablebases.
- Positive scores favor the side to move receiving mate. A positive mate distance counts moves by the side seeking selfmate. Heuristic scores have no ordinary-pawn calibration.
- `go` accepts depth, nodes, movetime in milliseconds, clocks and increments, movestogo, infinite and stop. `go mate N` searches up to 2N plies without selective reductions or check extensions. Give it a time or node cap to bound the work. Missing the target within a cap proves nothing.
- The match convention adjudicates the third occurrence and 100 reversible half-moves automatically, with checkmate taking priority. Timeouts and illegal moves forfeit. The engine also detects ordinary insufficient material.
- `setoption name Hash value 16` sets the search table size in MiB. Use `setoption name Clear Hash` to empty it.
- `setoption name EvalFile value models/first.rw` loads a trained network. Paths are relative to the engine's working directory. An invalid file yields an error and leaves the previous evaluator in place. Use `<empty>` to select the hand-built evaluator.
- Diagnostic commands include `legal`, `perft 4`, `eval` and `audit3`. Perft ignores draw rules.

## Search and testing

Blood implements bitboards, prefix-fill slider attacks, legal filtering, position history, iterative deepening, principal variation search, move ordering, a transposition table, time management and neural inference. A stored move can order a position seen via another history. Reusing its score requires matching the reversible history signature, halfmove clock, search mode and check extension budget.

Normal search uses late move reductions. It can overlook a move. Tactical tests use exhaustive reply enumeration for short forced finishes. The tests and tournament driver use the independent Python chess library as referee.

```sh
uv venv --python 3.12
uv pip install -r requirements.txt
make test
```

The six move-generation references are the [Chess Programming Wiki perft positions](https://chessprogramming.org/Perft_Results). The tests also compare legal sets with python-chess after deterministic random playouts and special moves. All checks raise exceptions or return nonzero on failure.

## Training

All training examples come from the engine's own games. The sampler plays a random legal opening, then uses limited search with occasional exploratory moves. Its 180-ply cap marks unfinished training games as neutral. The match runner has no such cap. No outside engine, network, opening book, or evaluation database supplies training targets.

The Python trainer uses PyTorch on one CPU thread. It fits a shared 20-input, 16-unit ReLU network to both sides and subtracts their outputs. Inputs include pieces, mobility, attackers, king flight squares, blockers and advanced pawns. Targets mix future search scores with game results and give more weight to decisive finishes. Every tenth game is held out as a unit for model selection. Validation error measures target fit, not strength.

The RW1 text format contains 320 input weights, 16 biases and 16 output weights. Integer inference in Blood folds feature scaling into the input weights and uses a 64-bit sum. Python tests compare the resulting values against an independent implementation. Training and match scripts are unnecessary to run the engine.
