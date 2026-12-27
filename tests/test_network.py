"""Cross-check integer inference independently of Blood's feature extractor."""

import os
from pathlib import Path
import subprocess
import tempfile
import unittest

import chess

ROOT = Path(__file__).resolve().parents[1]
ENGINE = Path(os.getenv("LOSEMASTER_ENGINE", ROOT / "build" / "losemaster")).resolve()
MODEL = ROOT / "models" / "first.rw"


def features(board, color):
    # Remove the other king so a slider also covers squares beyond it.
    def attacks(who):
        clone = board.copy()
        clone.remove_piece_at(board.king(not who))
        result = set()
        for square in chess.scan_forward(clone.occupied_co[who]):
            result.update(clone.attacks(square))
        return result

    us, them = (set(chess.scan_forward(board.occupied_co[who])) for who in [color, not color])
    ours, theirs = attacks(color), attacks(not color)
    king = board.king(color)
    pawns = set(chess.scan_forward(board.pawns))
    ring = set(chess.scan_forward(chess.BB_KING_ATTACKS[king]))
    flights = len(ring - us - theirs)
    return [
        *(len(board.pieces(pt, color)) for pt in range(1, 6)),
        len(ours - us), len(ours & them - pawns), len(ours & them - theirs),
        flights, int(flights == 0), int(flights <= 1), len(ring & us),
        len(ring & us & pawns), len(ring & theirs), len(ring & them - {board.king(not color)}),
        len(ring & them & pawns), 8 - len(ring),
        len(set(chess.scan_forward(chess.BB_KNIGHT_ATTACKS[king])) & theirs - us),
        sum(chess.square_rank(s) == (6 if color else 1) for s in us & pawns),
        int(king in theirs),
    ]


def prediction(weights, board):
    def value(side):
        x = features(board, side)
        return sum(
            weights[336 + i] * max(0, weights[320 + i] + sum(
                weights[20 * i + j] * a for j, a in enumerate(x)
            )) for i in range(16)
        )
    return max(-6000, min(6000, int((value(board.turn) - value(not board.turn)) / 8192)))


def run(lines):
    return subprocess.run([ENGINE], input="\n".join(lines + ["quit", ""]), timeout=5,
                          check=True, capture_output=True, text=True).stdout.splitlines()


class Network(unittest.TestCase):
    def test_inference(self):
        header, *tokens = MODEL.read_text().split()
        self.assertEqual(header, "RW1")
        self.assertEqual(len(tokens), 352)
        weights = list(map(int, tokens))
        commands = [f"setoption name EvalFile value {MODEL}", "ucinewgame"]
        expected = []
        for fen in (
            chess.STARTING_FEN,
            "8/8/1Q6/2n5/k1N5/2b5/NR6/KB6 w - - 0 1",
            "k7/4P3/5n2/8/2b2b2/8/P1p1N3/2K1R3 w - - 0 1",
            "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1",
        ):
            board = chess.Board(fen)
            self.assertTrue(board.is_valid(), fen)
            for move in list(board.legal_moves)[:16]:
                board.push(move)
                commands.extend([f"position fen {board.fen()}", "eval"])
                expected.append(f"eval {prediction(weights, board)}")
                board.pop()
        self.assertGreater(len(set(expected)), 5)
        self.assertEqual(run(commands), expected)

    def test_invalid_weights(self):
        with tempfile.TemporaryDirectory() as path:
            name = Path(path) / "invalid weights.rw"
            for payload in ["RW1 13", "RW1" + " 99999999" * 352, "RW1" + " oops" * 352]:
                name.write_text(payload)
                self.assertEqual(run([f"setoption name EvalFile value {name}"]),
                                 [f"info string invalid network {name}"])
