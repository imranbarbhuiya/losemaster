"""Check ordinary chess move legality, independent of which side wins on mate."""

import argparse
import random
import subprocess
from collections.abc import Iterator
from pathlib import Path

import chess


ENGINE = Path(__file__).resolve().parents[1] / "build" / "losemaster"

# Chess Programming Wiki contributors, https://chessprogramming.org/Perft_Results
# Positions 1–6, nodes at depths 1 onwards. The quick run omits the final depth.
PERFT = (
    (chess.STARTING_FEN, (20, 400, 8902, 197281, 4865609)),
    ("r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1",
     (48, 2039, 97862, 4085603)),
    ("8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1",
     (14, 191, 2812, 43238, 674624)),
    ("r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1",
     (6, 264, 9467, 422333)),
    ("rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8",
     (44, 1486, 62379, 2103487)),
    ("r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10",
     (46, 2079, 89890, 3894594)),
)

# A FEN and an optional UCI history to apply before asking for legal moves.
CASES = (
    ("4r1k1/8/8/8/8/8/4N3/4K3 w - - 0 1", ""),  # absolute pin
    ("4r1k1/8/8/8/8/8/4R3/4K3 w - - 0 1", ""),  # can move along pin
    ("4r1k1/8/8/8/1b6/8/R7/4K3 w - - 0 1", ""),  # double check
    ("4k3/8/8/r4pPK/8/8/8/8 w - f6 0 2", ""),  # en passant exposes rook
    ("4k3/8/8/3pP3/4K3/8/8/8 w - d6 0 2", ""),  # en passant evades check
    (chess.STARTING_FEN, "e2e4 a7a6 e4e5 d7d5"),
    (chess.STARTING_FEN, "e2e4 a7a6 e4e5 d7d5 e5d6"),
    ("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1", ""),
    ("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1", "e1g1 e8c8"),
    ("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1", "h1h2 a8a7 h2h1 a7a8"),
    ("4kr2/8/8/8/8/8/8/R3K2R w KQ - 0 1", ""),  # attacked transit square
    ("4k3/8/8/8/8/8/4r3/R3K2R w KQ - 0 1", ""),  # cannot castle out of check
    ("1r2k3/P7/8/8/8/8/7p/4K1R1 w - - 0 1", ""),  # all eight promotions
    ("1r2k3/P7/8/8/8/8/7p/4K1R1 w - - 0 1", "a7b8n"),
    ("7k/6Q1/6K1/8/8/8/8/8 b - - 0 1", ""),  # mate
    ("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1", ""),  # stalemate
)


def legal_queries(deep: bool) -> Iterator[tuple[str, str, list[str]]]:
    def query(fen: str, history: str, board: chess.Board):
        position = "position startpos" if fen == chess.STARTING_FEN else f"position fen {fen}"
        if history:
            position += f" moves {history}"
        return position, "legal", ["moves", *sorted(move.uci() for move in board.legal_moves)]

    for fen, history in CASES:
        board = chess.Board(fen)
        if not board.is_valid():
            raise ValueError(f"Invalid fixture {fen}")
        for move in history.split():
            board.push_uci(move)
        yield query(fen, history, board)

    rng = random.Random(60297)
    for game in range(24 if deep else 6):
        fen = PERFT[game % len(PERFT)][0]
        board = chess.Board(fen)
        moves = []
        for ply in range(1, 81):
            legal = list(board.legal_moves)
            if not legal:
                break
            move = rng.choice(legal)
            board.push(move)
            moves.append(move.uci())
            yield query(fen, " ".join(moves), board)
            # Test parsing the same board directly, including uncapturable EP targets.
            if board.ep_square is not None or ply % 10 == 0:
                yield query(board.fen(en_passant="fen"), "", board)


def check(engine: Path, deep: bool) -> None:
    # One process and one wall-clock deadline for all queries, including quit.
    queries = []
    nodes = 0
    for fen, counts in PERFT:
        for depth, count in enumerate(counts if deep else counts[:-1], start=1):
            queries.append((f"position fen {fen}", f"perft {depth}", ["nodes", str(count)]))
            nodes += count
    perfts = len(queries)
    queries.extend(legal_queries(deep))

    script = "".join(f"{position}\n{command}\n" for position, command, _ in queries)
    result = subprocess.run(
        [str(engine.resolve())], input=script + "quit\n", text=True, stdout=subprocess.PIPE,
        timeout=180 if deep else 30, check=True,
    )
    replies = result.stdout.splitlines()
    for i, (position, command, expected) in enumerate(queries):
        actual = replies[i].split() if i < len(replies) else []
        if command == "legal":
            actual[1:] = sorted(actual[1:])  # preserve duplicates to catch double emission
        if actual != expected:
            raise AssertionError(
                f"{position}\n{command}\nexpected {' '.join(expected)}\n"
                f"received {' '.join(actual) or '<no reply>'}"
            )
    if len(replies) != len(queries):
        raise AssertionError(f"Extra engine output: {replies[len(queries):][:3]}")
    print(f"Passed {perfts} perfts ({nodes:,} nodes) and {len(queries) - perfts} legal lists.")


def test_rules() -> None:
    check(ENGINE, deep=False)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--engine", type=Path, default=ENGINE)
    parser.add_argument("--deep", action="store_true", help="Add one perft ply and 18 games")
    options = parser.parse_args()
    check(options.engine, options.deep)
