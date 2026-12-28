"""Runner tests use scripted moves only. Run from the repository root with unittest."""

import argparse
from contextlib import asynccontextmanager, redirect_stderr, redirect_stdout
import hashlib
from io import StringIO
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import AsyncMock, Mock, patch

import chess
import chess.engine
import chess.pgn

from tools import match, replay, verify


def position(line):
    board = chess.Board()
    for san in line.split():
        board.push_san(san)
    return board


class Scoring(unittest.TestCase):
    def test_no_opening_book(self):
        settings = dict(startpos=True, pairs=1, seed=32)
        self.assertEqual(match.starting_positions(settings), [chess.Board()])
        for invalid in (dict(pairs=2), dict(skip=1), dict(tactics=True)):
            with self.assertRaises(ValueError):
                match.starting_positions(settings | invalid)

    def test_suite(self):
        boards = match.openings()
        self.assertEqual(len(set(board.epd() for board in boards)), 128)
        for board in boards:
            self.assertTrue(board.is_valid())
            self.assertIsNone(match.outcome(board))

    def test_fresh_openings(self):
        boards = match.fresh_openings()
        encoded = "".join(b.epd() + "\n" for b in boards).encode()
        self.assertEqual(hashlib.sha256(encoded).hexdigest(),
                         "95b595bc9348ab6d0d4f3a5e6077e7c200209ac6ac4aa97fc897aafe3244bcb5")
        epds = {b.epd() for b in boards}
        self.assertEqual(len(boards), 256)
        self.assertEqual(len(epds), 256)
        self.assertTrue(epds.isdisjoint(b.epd() for b in match.openings()))
        for b in boards:
            self.assertTrue(b.is_valid())
            self.assertEqual(b.ply(), 8)
            self.assertEqual(b.occupied.bit_count(), 32)
            self.assertIsNone(match.outcome(b))
        with self.assertRaises(ValueError):
            match.starting_positions(dict(fresh=True, tactics=True, seed=1, pairs=1))

    def test_endgames(self):
        args = dict(endgames=True, pairs=120, seed=347)
        suite = match.starting_positions(args)
        self.assertEqual(len({b.epd() for b in suite}), 120)
        for board in suite:
            self.assertEqual(board.halfmove_clock, 0)
            self.assertIsNone(match.outcome(board))
            self.assertGreaterEqual(board.legal_moves.count(), 2)
        self.assertEqual(match.starting_positions(args | dict(skip=60, pairs=60)), suite[60:])
        with self.assertRaises(ValueError):
            match.starting_positions(args | dict(fresh=True))

    def test_mate_and_draws(self):
        mate = position("f3 e5 g4 Qh4#")
        mate.halfmove_clock = 100
        self.assertEqual(match.outcome(mate), ("0-1", "1-0", "checkmate"))
        other = position("e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#")
        self.assertEqual(match.outcome(other), ("1-0", "0-1", "checkmate"))
        for fen, reason in [
            ("7k/5K2/6Q1/8/8/8/8/8 b - - 0 1", "stalemate"),
            ("7k/5K2/8/8/8/8/8/8 b - - 0 1", "insufficient"),
            ("7k/8/8/8/8/8/5K2/Q7 b - - 100 51", "fifty_moves"),
        ]:
            self.assertEqual(match.outcome(chess.Board(fen)), (match.DRAW, match.DRAW, reason))

    def test_forced_line_stops_at_opening_or_choice(self):
        b = chess.Board("8/8/4R2p/7P/5k1K/1Q3N1P/8/8 w - - 81 98")
        moves = "Re3 Kf5 Qe6+ Kf4 Ng5 hxg5#".split()
        for san in moves:
            self.assertEqual(verify.forced_line(b, 0), [])
            b.push_san(san)
        self.assertTrue(b.is_checkmate())
        self.assertEqual(verify.forced_line(b, 0), b.move_stack)
        self.assertEqual(verify.forced_line(b, 1), b.move_stack[2:])
        self.assertEqual(verify.forced_line(b, 6), [])
        self.assertEqual(len(b.move_stack), 6)
        self.assertEqual(verify.forced_line(position("f3 e5 g4 Qh4#"), 0), [])

    def test_actual_third_occurrence(self):
        board = position("Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1")
        self.assertTrue(board.can_claim_threefold_repetition())
        self.assertIsNone(match.outcome(board))
        board.push_san("Ng8")
        self.assertEqual(match.outcome(board), (match.DRAW, match.DRAW, "repetition"))

    def test_compare_the_same_opponent(self):
        settings = dict(b="opponent", nodes=50000, pairs=6, seed=1, endgames=True)
        a = verify.MatchResult(settings, [3, 3, 3, 4, 4, 4])
        b = verify.MatchResult(settings, [2, 2, 2, 2, 2, 2])
        comparison = verify.compare(a, b)
        self.assertEqual(comparison["better_equal_worse"], [6, 0, 0])
        self.assertEqual(comparison["score_difference"], 0.375)
        self.assertEqual(comparison["paired_p_two_sided"], 2 / 64)
        self.assertEqual(verify.compare(b, a)["score_difference"], -0.375)
        self.assertEqual(verify.compare(b, b)["paired_p_two_sided"], 1)
        for change in (dict(nodes=5000), dict(b="other"), dict(skip=1), dict(seed=2)):
            with self.assertRaisesRegex(ValueError, "mismatched"):
                verify.compare(a, verify.MatchResult(settings | change, b.points))
        with self.assertRaisesRegex(ValueError, "missing pairs"):
            verify.compare(a, verify.MatchResult(settings, b.points[1:]))

    def test_matched_material(self):
        settings = dict(b="opponent", pairs=6, seed=1)
        a = verify.MatchResult(settings, [2] * 6, 30, [0, -2] * 6)
        b = verify.MatchResult(settings, [2] * 6, 30, [-1, -5] * 6)
        report = verify.compare(a, b)
        self.assertEqual(report["score_difference"], 0)
        self.assertEqual(report["material_difference"]["mean_pawns_a"], 2)
        self.assertEqual(report["material_difference"]["paired_p_two_sided"], 2 / 64)
        b.material_move = 31
        with self.assertRaisesRegex(ValueError, "mismatched material move"):
            verify.compare(a, b)
        b.material_move = 30
        b.material.pop()
        with self.assertRaisesRegex(ValueError, "missing material samples"):
            verify.compare(a, b)

    def test_middlegame_material(self):
        b = position("e4 d5 exd5 Qxd5 Nc3 Qxg2")
        self.assertEqual(verify.material_at(b, 2, chess.WHITE), 0)
        self.assertEqual(verify.material_at(b, 3, chess.BLACK), 1)
        self.assertEqual(verify.material_at(b, 30, chess.WHITE), -1)
        self.assertEqual(b.ply(), 6)
        with self.assertRaises(ValueError):
            verify.material_at(chess.Board(b.fen()), 1, chess.BLACK)
        report = verify.material_report([4, -2] * 6)
        self.assertEqual(report["mean_pawns_a"], 1)
        self.assertEqual(report["paired_p_two_sided"], 2 / 64)
        with self.assertRaises(ValueError):
            verify.material_report([1, 0, 2])

    def test_paired_stats(self):
        stats = match.paired_stats([0, 2, 4] * 10)
        self.assertEqual(stats["score_a"], 0.5)
        self.assertEqual(stats["paired_p_two_sided"], 1.0)
        self.assertAlmostEqual(stats["ci95"][1], 0.5 + 2.05 * (5 / (29 * 30)) ** 0.5)
        self.assertEqual(match.paired_stats([4] * 6)["paired_p_two_sided"], 2 / 64)
        self.assertLess(match.paired_stats([2] * 60)["ci95"][0], 0.5)


class ScriptedPlay(unittest.IsolatedAsyncioTestCase):
    async def test_replay_skips_book_and_rejects_a_different_move(self):
        board = position("f3 e5 g4 Qh4#")
        game = chess.pgn.Game.from_board(board)
        game.headers.update(White="B", Black="A", OpeningPly="2",
                            MisereResult="1-0", Reason="checkmate")
        reply = chess.engine.PlayResult(chess.Move.from_uci("d8h4"), None)
        engine = Mock(play=AsyncMock(return_value=reply))
        self.assertEqual(await replay.replay(game, engine, 50000), (1, 0))
        engine.play.assert_awaited_once()
        self.assertEqual(engine.play.await_args.args[1].nodes, 50000)
        engine.play.return_value = chess.engine.PlayResult(chess.Move.from_uci("d8e7"), None)
        with self.assertRaisesRegex(ValueError, "expected d8h4"):
            await replay.replay(game, engine, 50000)

    async def test_replay_from_fen_and_reject_a_wrong_result(self):
        board = chess.Board("8/8/4P3/P7/4Q2p/2B2PNP/5k1K/7R b - - 4 62")
        start = board.ply()
        move = board.push_san("hxg3#")
        game = chess.pgn.Game.from_board(board)
        game.headers.update(White="B", Black="A", OpeningPly=str(start),
                            MisereResult="1-0", Reason="checkmate")
        engine = Mock(play=AsyncMock(return_value=chess.engine.PlayResult(move, None)))
        self.assertEqual(await replay.replay(game, engine, 50000), (1, 0))
        game.headers["MisereResult"] = "0-1"
        with self.assertRaisesRegex(ValueError, "incorrect final score"):
            await replay.replay(game, engine, 50000)

    async def test_move_overhead_and_options(self):
        engine = Mock(configure=AsyncMock(), ping=AsyncMock(), quit=AsyncMock())
        engine.options = {
            "Move Overhead": chess.engine.Option("Move Overhead", "spin", 10, 0, 5000, None),
            "Enabled": chess.engine.Option("Enabled", "check", True, None, None, None),
        }
        with patch.object(chess.engine, "popen_uci", AsyncMock(return_value=(Mock(), engine))):
            async with match.player("example", ["Move Overhead=0", "Enabled=False"]):
                engine.configure.assert_awaited_once_with({"Move Overhead": "0", "Enabled": False})

    async def test_forfeit_is_a_loss(self):
        limit = chess.engine.Limit(depth=2)
        with redirect_stderr(StringIO()):
            bad = Mock(play=AsyncMock(return_value=chess.engine.PlayResult(chess.Move.null(), None)))
            self.assertEqual(await match.play(chess.Board(), {True: bad}, limit, 1),
                             ("0-1", "0-1", "engine_error"))
            slow = Mock(play=AsyncMock(side_effect=TimeoutError()))
            self.assertEqual(await match.play(position("e4"), {False: slow}, limit, 1),
                             ("1-0", "1-0", "timeout"))

    async def test_pair_and_pgn(self):
        @asynccontextmanager
        async def fake_player(command, options):
            async def move(board, limit):
                self.assertGreater(limit.white_clock, 0)
                self.assertGreater(limit.black_clock, 0)
                return chess.engine.PlayResult(board.parse_san("Qh4#"), None)
            yield Mock(play=move)

        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "trial"
            args = argparse.Namespace(a="new", b="old", a_option=[], b_option=[], out=str(path),
                                      pairs=1, seed=1, clock=match.clock("5+0.01"), timeout=1)
            with patch.object(match, "openings", return_value=[position("f3 e5 g4")]), \
                    patch.object(match, "player", fake_player), redirect_stdout(StringIO()):
                self.assertEqual(await match.match(args), 0)
            summary = json.loads((path / "summary.json").read_text())
            self.assertEqual(summary["wdl_a"], [1, 0, 1])
            self.assertEqual(summary["reasons"], {"checkmate": 2})
            with (path / "games.pgn").open() as f:
                for white in ("A", "B"):
                    game = chess.pgn.read_game(f)
                    self.assertEqual(game.headers["White"], white)
                    self.assertEqual(game.headers["Result"], "0-1")
                    self.assertEqual(game.headers["MisereResult"], "1-0")
                    self.assertTrue(game.end().board().is_checkmate())

    async def test_audit_black_to_move_and_reject_bad_score(self):
        # A FEN can start on a high ply with no opening moves in its stack.
        board = chess.Board("8/8/4P3/P7/4Q2p/2B2PNP/5k1K/7R b - - 4 62")
        self.assertTrue(board.is_valid())
        self.assertEqual([board.san(m) for m in board.legal_moves], ["hxg3#"])

        @asynccontextmanager
        async def fake_player(command, options):
            reply = chess.engine.PlayResult(board.parse_san("hxg3#"), None)
            yield Mock(play=AsyncMock(return_value=reply))

        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "trial"
            args = argparse.Namespace(a="new", b="old", a_option=[], b_option=[], out=str(path),
                                      pairs=1, seed=1, clock=match.clock("5+0.01"), timeout=1)
            args.skip = 1
            # Seed 1 exchanges the two entries, leaving the test FEN second.
            with patch.object(match, "openings", side_effect=lambda _: [board, chess.Board()]), \
                    patch.object(match, "player", fake_player), redirect_stdout(StringIO()):
                self.assertEqual(await match.match(args), 0)
                verify.audit(path)
                report = path / "summary.json"
                data = json.loads(report.read_text())
                data["wdl_a"] = [2, 0, 0]
                report.write_text(json.dumps(data))
                with self.assertRaisesRegex(ValueError, "incorrect wdl_a"):
                    verify.audit(path)


if __name__ == "__main__":
    unittest.main()
