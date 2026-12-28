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
