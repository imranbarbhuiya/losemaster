"""Fit a piece-square correction from earlier self-play, without opponent data."""

import argparse
from hashlib import sha256
from pathlib import Path

import chess
import chess.pgn
import numpy as np

ARCHIVES = ("exchange", "forcing", "hybrid", "hybrid-second", "lock-scout",
            "lure-base", "lure-safe", "neural", "pawn", "pressure", "safe-base",
            "scout-safe", "seal-lock", "swap-lock", "trap", "guard-scout")
VALUE = (0, 100, 325, 344, 540, 1040, 0)


def material(b):
    return sum(VALUE[p] * (b.pieces_mask(p, 1).bit_count() - b.pieces_mask(p, 0).bit_count())
               for p in range(1, 6))


def inputs(board):
    row = np.zeros(6 * 64 + 1)
    for color, sign in [(chess.WHITE, 1), (chess.BLACK, -1)]:
        for sq in chess.scan_forward(board.occupied_co[color]):
            kind = board.piece_type_at(sq) - 1
            square = sq if color else chess.square_mirror(sq)
            row[64 * kind + square] += sign
    row[-1] = 1 if board.turn else -1
    return row


def examples(root):
    seen = set()
    for name in ARCHIVES:
        with (root / "results" / name / "games.pgn").open() as fp:
            while g := chess.pgn.read_game(fp):
                if g.errors:
                    raise ValueError(f"invalid PGN in {name}")
                b = g.board()
                moves = list(g.mainline_moves())
                opening = int(g.headers["OpeningPly"])
                key = " ".join(m.uci() for m in moves[:opening])
                test = sha256(key.encode()).digest()[0] < 32
                rows, scores = [], []
                for ply, move in enumerate(moves[:130], 1):
                    capture = b.is_capture(move)
                    b.push(move)
                    score = material(b)
                    scores.append(score)
                    if b.occupied.bit_count() < 12:
                        break
                    if ply < max(10, opening + 2) or capture or abs(score) > 650 or b.is_check():
                        continue
                    signature = (b.pawns, b.knights, b.bishops, b.rooks, b.queens, b.kings,
                                 b.occupied_co[1], b.turn, b.castling_rights, b.ep_square)
                    if signature in seen:
                        continue
                    seen.add(signature)
                    rows.append((ply, inputs(b)))
                for ply, row in rows:
                    if ply + 18 <= len(scores):
                        future = sum(scores[ply + 8:ply + 18]) / 10
                        yield row, np.clip(future - scores[ply - 1], -380, 380), test


def fit(rows):
    features, target, test = map(np.asarray, zip(*rows))
    x, y = features[~test], target[~test]
    # Penalize rare placements and neighboring squares with very different values.
    penalty = 125 * np.eye(x.shape[1])
    for i in range(384):
        for j in chess.scan_forward(chess.BB_KING_ATTACKS[i % 64]):
            j += i // 64 * 64
            penalty[i, j] -= 28
            penalty[i, i] += 28
    weights = np.linalg.solve(x.T @ x + penalty, x.T @ y)
    # A view keeps the held-out prediction below on the exported integer scale.
    tables = weights[:-1].reshape(6, 64)
    tables -= tables.mean(axis=1, keepdims=True)
    tables[:] = np.clip(np.rint(tables), -55, 55)
    tables[0, :8] = tables[0, -8:] = 0
    residual = features[test] @ weights - target[test]
    print(f"train {len(y)} test {test.sum()} baseline {np.sqrt(np.mean(target[test] ** 2)):.3f}"
          f" fitted {np.sqrt(np.mean(residual ** 2)):.3f} tempo {weights[-1]:.1f}")
    return tables.astype(int)


def export(tables):
    lines = ["namespace losemaster", "", "// Piece-square offsets from self-play. Index from White's perspective.",
             "const PLACEMENT: [i32; 384] = ["]
    for piece, table in zip(chess.PIECE_NAMES[1:], tables):
        lines.append("    // " + piece)
        for rank in table.reshape(8, 8):
            lines.append("    " + ", ".join(f"{v:3}" for v in rank) + ",")
    lines.append("]")
    return "\n".join(lines) + "\n"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    args.output.write_text(export(fit(examples(Path.cwd()))))
