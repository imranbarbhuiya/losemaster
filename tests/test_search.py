"""Black-box UCI tests for misère chess, where getting checkmated wins."""

import asyncio
import os
from pathlib import Path
import unittest

import chess


ROOT = Path(__file__).resolve().parents[1]
ENGINE = Path(os.getenv("LOSEMASTER_ENGINE", ROOT / "build" / "losemaster")).resolve()

# In each case only one move forces the opponent to deliver mate on the next ply.
SELFMATES = (
    # Game 66.1 against Fairy-Stockfish. The bishop holds the pawn on h7.
    ("8/3R3p/Q6B/5k1K/7P/2P5/8/4R3 w - - 5 62", "a6g6", "h7g6"),
    ("8/8/1Q6/2n5/k1N5/2b5/NR6/KB6 w - - 0 1", "b6b3", "c5b3"),
    ("1q6/8/8/8/RR6/2P5/P1KP4/k7 w - - 0 1", "b4b1", "b8b1"),
    ("kb6/nr6/2B5/K1n5/2N5/1q6/8/8 b - - 0 1", "b3b6", "c4b6"),
    ("K7/p1kp4/2p5/rr6/8/8/8/1Q6 b - - 0 1", "b5b8", "b1b8"),
)


def forced_selfmates(board):
    """Exhaust all replies. Stalemating or mating the opponent never qualifies."""
    solutions = {}
    for move in list(board.legal_moves):
        board.push(move)
        replies = list(board.legal_moves)
        for reply in replies:
            board.push(reply)
            mate = board.is_checkmate()
            board.pop()
            if not mate:
                break
        else:
            if replies:
                solutions[move.uci()] = [reply.uci() for reply in replies]
        board.pop()
    return solutions


class Search(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.engine = await asyncio.create_subprocess_exec(
            str(ENGINE), stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.PIPE,
        )
        self.addAsyncCleanup(self.shutdown)
        self.send("uci")
        hello = await self.until("uciok")
        self.assertTrue(any(line.startswith("id name ") for line in hello))
        self.hello = hello
        self.send("ucinewgame\nisready")
        await self.until("readyok")

    async def shutdown(self):
        try:
            output, _ = await asyncio.wait_for(self.engine.communicate(b"quit\n"), 3)
        finally:
            if self.engine.returncode is None:
                self.engine.kill()
                await self.engine.wait()
        self.assertEqual(self.engine.returncode, 0)
        self.assertNotIn(b"bestmove", output)

    def send(self, command):
        self.engine.stdin.write((command + "\n").encode())

    async def until(self, token, timeout=5):
        lines = []
        async with asyncio.timeout(timeout):
            while True:
                raw = await self.engine.stdout.readline()
                self.assertTrue(raw, f"Engine closed stdout before {token}. Last lines {lines[-3:]}")
                line = raw.decode().strip()
                lines.append(line)
                if line == token or line.startswith(token + " "):
                    return lines
                self.assertFalse(line.startswith("bestmove"), f"Unexpected reply {line}")
                self.assertNotIn("invalid position", line)

    async def result(self, board, timeout=5):
        lines = await self.until("bestmove", timeout)
        move = lines[-1].split()[1]
        if board.legal_moves:
            self.assertIn(chess.Move.from_uci(move), board.legal_moves)
        else:
            self.assertEqual(move, "0000")
        return move, [line for line in lines if line.startswith("info depth ")]

    async def go(self, board, limit, timeout=5):
        self.send(f"position fen {board.fen()}\ngo {limit}")
        return await self.result(board, timeout)

    async def test_forced_selfmates(self):
        for fen, win, forced in SELFMATES:
            with self.subTest(fen=fen):
                board = chess.Board(fen)
                self.assertTrue(board.is_valid())
                self.assertEqual(forced_selfmates(board), {win: [forced]})
                move, info = await self.go(board, "depth 2")
                self.assertEqual(move, win)
                self.assertIn("score mate 1 ", info[-1])

                board.push_uci(win)
                move, info = await self.go(board, "depth 2")
                self.assertEqual(move, forced)
                self.assertIn("score mate -1 ", info[-1])
                board.push_uci(forced)
                self.assertTrue(board.is_checkmate())
                await self.go(board, "depth 2")

    async def test_exact_two(self):
        board = chess.Board("8/8/1Q6/2n5/k7/2b5/NR6/KB6 w - - 0 1")
        self.assertEqual(forced_selfmates(board), {})

        def wins(remaining):
            if board.is_checkmate():
                return board.turn == chess.WHITE
            replies = list(board.legal_moves)
            if not remaining or not replies:
                return False
            return (any if board.turn == chess.WHITE else all)(
                child(move, remaining) for move in replies
            )

        def child(move, remaining):
            board.push(move)
            try:
                return wins(remaining - 1)
            finally:
                board.pop()

        self.assertEqual([m.uci() for m in list(board.legal_moves) if child(m, 4)], ["b6b5"])
        best, info = await self.go(board, "mate 2")
        self.assertEqual(best, "b6b5")
        self.assertIn("score mate 2 ", info[-1])

    async def test_three_piece_invariant(self):
        self.send("audit3")
        # Independent count of available extra-piece squares, excluding
        # checks on the bare king, overlapping pieces and back-rank pawns.
        counts = [163328, 205496, 193284, 175168, 144508]
        lines = await self.until("positions", timeout=15)
        self.assertEqual(lines, [f"positions {sum(counts)}"])

    async def test_exact_mate_horizon_with_warm_table(self):
        board = chess.Board("8/8/4P3/P7/4Q2p/2B2P1P/7K/5kNR w - - 1 61")
        _, deep = await self.go(board, "mate 2")
        self.assertIn("score mate 2 ", deep[-1])
        _, shallow = await self.go(board, "mate 1")
        self.assertNotIn("score mate ", shallow[-1])

    async def test_quiet_selfmate_from_match(self):
        # Round 7.1 of the pawn match. Black cannot move the king after Ng3.
        board = chess.Board("8/8/4P3/P7/4Q2p/2B2P1P/7K/5kNR w - - 1 61")
        self.assertEqual(forced_selfmates(board), {})
        for distance, move, reply in [(2, "Ne2+", "Kf2"), (1, "Ng3", "hxg3#")]:
            key, info = await self.go(board, "nodes 5000")
            self.assertEqual(key, board.parse_san(move).uci())
            self.assertIn(f"score mate {distance} ", info[-1])
            board.push_uci(key)
            self.assertEqual(list(board.legal_moves), [board.parse_san(reply)])
            board.push_san(reply)
        self.assertTrue(board.is_checkmate())

    async def test_fairy_finish(self):
        # Round 27.1. Several rook retreats win, then the last two keys are unique.
        board = chess.Board("8/8/4R2p/7P/5k1K/1Q3N1P/8/8 w - - 81 98")
        best, info = await self.go(board, "mate 3")
        winning = "e6e8 e6e7 e6e3 e6e2 e6e1 f3g5 f3h2 f3d2 f3g1 f3e1".split()
        self.assertIn(best, winning)
        self.assertIn("score mate 3 ", info[-1])
        for distance, key, forced in [(3, "Re3", "Kf5"), (2, "Qe6+", "Kf4"), (1, "Ng5", "hxg5#")]:
            if distance < 3:
                move, info = await self.go(board, "nodes 5000")
                self.assertEqual(move, board.parse_san(key).uci())
                self.assertIn(f"score mate {distance} ", info[-1])
            board.push_san(key)
            self.assertEqual(list(board.legal_moves), [board.parse_san(forced)])
            board.push_san(forced)
        self.assertTrue(board.is_checkmate())

    async def test_space_profile(self):
        self.assertIn("option name Space type check default false", self.hello)
        opening = chess.Board()
        opening.push_san("Nc3")

        async def evaluation(board):
            self.send(f"position fen {board.fen()}\neval")
            return int((await self.until("eval"))[-1].split()[1])

        self.send("setoption name DeepSearch value true")
        normal = await evaluation(opening)
        self.send("setoption name Space value true\nucinewgame\nsetoption name Hash value 16")
        # A blocked c-pawn is bad for White. Score is from Black's perspective.
        score = await evaluation(opening)
        self.assertGreater(score, normal)
        self.assertEqual(await evaluation(opening.mirror()), score)
        self.send("setoption name Space value invalid")
        await self.until("info string invalid Space value")
        self.assertEqual(await evaluation(opening), score)
        self.send("setoption name Space value false")
        self.assertEqual(await evaluation(opening), normal)

    async def test_space_pawn_break(self):
        # After 15...Be7 in the starting-position win, with an empty hash.
        # These are regression checks, not a claim that only f5 wins.
        board = chess.Board("r1bq3r/1p2bpk1/1np3pp/p2pN3/P2P1P2/1QNBP3/1P4PP/2R2RK1 w - - 1 16")
        self.send("setoption name DeepSearch value true")
        old, _ = await self.go(board, "nodes 50000")
        self.assertEqual(board.parse_uci(old), board.parse_san("Rf3"))
        self.send("setoption name Space value true")
        new, _ = await self.go(board, "nodes 50000")
        self.assertEqual(board.parse_uci(new), board.parse_san("f5"))

    async def test_space_start_and_finish(self):
        self.send("setoption name Space value true\nucinewgame")
        first, info = await self.go(chess.Board(), "nodes 50000")
        self.assertEqual(first, "c2c4")
        self.assertTrue(info)
        for line in info:
            fields = line.split()
            self.assertLessEqual(int(fields[fields.index("nodes") + 1]), 50000)

        # The six compulsory replies in the win from the initial board.
        board = chess.Board("2Q5/8/8/p7/P2P3p/2Q5/1P4PP/3k2K1 w - - 0 74")
        for key, reply in zip("Qd3+ Qe3+ Kh1 Qec1+ Q8c4+ b3".split(),
                              "Ke1 Kd1 h3 Ke2 Kf2 hxg2#".split(), strict=True):
            if key == "b3":
                solutions = forced_selfmates(board)
                self.assertEqual(solutions["b2b3"], ["h3g2"])
                move, info = await self.go(board, "nodes 50000")
                self.assertIn(move, solutions)
                self.assertIn("score mate 1 ", info[-1])
            board.push_san(key)
            self.assertEqual(list(board.legal_moves), [board.parse_san(reply)])
            board.push_san(reply)
        self.assertTrue(board.is_checkmate())
        self.assertEqual(board.turn, chess.WHITE)

    async def test_deep_underpromotion(self):
        # In the original no-book loss, promoting to queen or rook gave
        # White a forced selfmate in three. Both minor pieces defend it.
        self.assertIn("option name DeepSearch type check default false", self.hello)
        board = chess.Board("8/3R4/2Q5/5N2/p2N4/Pp1k3B/1P3p2/K1Q5 b - - 11 106")
        self.assertEqual({m.uci() for m in board.legal_moves}, {"f2f1" + p for p in "qrbn"})
        for promotion in "qr":
            line = board.copy()
            line.push_uci("f2f1" + promotion)
            for key, forced in zip(("Qa6+", "Qe6+", "Qd1+"), ("Ke4", "Kd3", promotion.upper() + "xd1#")):
                line.push_san(key)
                self.assertEqual(list(line.legal_moves), [line.parse_san(forced)])
                line.push_san(forced)
            self.assertTrue(line.is_checkmate())
        self.send("setoption name DeepSearch value true\nucinewgame\nsetoption name Hash value 8")
        move, info = await self.go(board, "nodes 50000")
        self.assertIn(move, ("f2f1b", "f2f1n"))
        self.assertTrue(info)
        for line in info:
            fields = line.split()
            self.assertLessEqual(int(fields[fields.index("nodes") + 1]), 50000)

    async def test_deep_switch_and_exact_search(self):
        board = chess.Board("8/8/4P3/P7/4Q2p/2B2P1P/7K/5kNR w - - 1 61")
        async def evaluation():
            self.send(f"position fen {board.fen()}\neval")
            return (await self.until("eval"))[-1]
        base = await evaluation()
        self.send("setoption name DeepSearch value true")
        self.assertNotEqual(await evaluation(), base)
        key, deep = await self.go(board, "mate 2")
        self.assertEqual(key, board.parse_san("Ne2+").uci())
        self.assertIn("score mate 2 ", deep[-1])
        _, shallow = await self.go(board, "mate 1")
        self.assertNotIn("score mate ", shallow[-1])
        self.send("setoption name DeepSearch value false")
        self.assertEqual(await evaluation(), base)

    async def test_avoid_giving_mate(self):
        board = chess.Board("7k/8/5KQ1/8/8/8/8/8 w - - 0 1")
        for side in (board, board.mirror()):
            with self.subTest(fen=side.fen()):
                self.assertIn("Qg7#" if side.turn else "Qg2#", [side.san(m) for m in side.legal_moves])
                move, _ = await self.go(side, "depth 2")
                side.push_uci(move)
                self.assertFalse(side.is_checkmate())

    async def test_stalemate(self):
        board = chess.Board("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1")
        self.assertTrue(board.is_stalemate())
        await self.go(board, "depth 2")

    async def test_limits(self):
        board = chess.Board()
        _, info = await self.go(board, "depth 2")
        self.assertEqual(info[-1].split()[2], "2")
        await self.go(board, "nodes 1")  # fallback before a full iteration
        _, info = await self.go(board, "nodes 128", timeout=2)
        self.assertTrue(info)
        for line in info:
            fields = line.split()
            self.assertLessEqual(int(fields[fields.index("nodes") + 1]), 128)
        await self.go(board, "movetime 30", timeout=2)
        board.push_uci("e2e4")
        await self.go(board, "wtime 60000 btime 500 winc 100 binc 5 movestogo 20", timeout=2)

    async def test_batched_stop(self):
        self.send("position startpos\ngo infinite\nstop\nisready")
        await self.result(chess.Board(), timeout=2)
        await self.until("readyok")

    async def test_isready_during_infinite(self):
        self.send("position startpos\ngo infinite")
        await self.until("info depth")
        self.send("isready")
        await self.until("readyok", timeout=2)
        self.send("stop")
        await self.result(chess.Board(), timeout=2)

    async def test_stop_infinite(self):
        self.send("position startpos\ngo infinite")
        await self.until("info depth")
        self.send("stop")
        await self.result(chess.Board(), timeout=2)
        self.send("isready")
        await self.until("readyok")  # rejects a second bestmove before the barrier


if __name__ == "__main__":
    unittest.main()
