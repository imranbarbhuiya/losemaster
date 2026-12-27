"""Replay a completed paired match. Audit every move, result and final choice."""

import argparse
from collections import Counter
import json
from pathlib import Path
import random

import chess
import chess.pgn

if __package__:
    from .match import openings, outcome, paired_stats
else:
    from match import openings, outcome, paired_stats


def forced_finish(board):
    """Every *legal* reply must give mate. A stalemate does not qualify."""
    alternatives = list(board.legal_moves)
    if not alternatives:
        return False
    for move in alternatives:
        board.push(move)
        mate = board.is_checkmate()
        board.pop()
        if not mate:
            return False
    return True


def audit(path):
    stats = json.loads((path / "summary.json").read_text())
    args = stats["settings"]
    book = openings(args.get("tactics", False))
    random.Random(args["seed"]).shuffle(book)
    skip = args.get("skip", 0)
    if skip < 0 or args["pairs"] < 1 or skip + args["pairs"] > len(book):
        raise ValueError("invalid opening range")
    book = book[skip:]
    points = []
    scores = Counter()
    reasons = Counter()
    forced = Counter()
    with (path / "games.pgn").open() as f:
        for index in range(args["pairs"] * 2):
            game = chess.pgn.read_game(f)
            if game is None or game.errors:
                raise ValueError(f"missing or invalid PGN for game {index + 1}")
            opening = book[index // 2]
            order = ("A", "B") if index % 2 == 0 else ("B", "A")
            h = game.headers
            moves = list(game.mainline_moves())
            if (h["White"], h["Black"]) != order or moves[:len(opening.move_stack)] != opening.move_stack:
                raise ValueError(f"unexpected colors or opening for game {index + 1}")
            board = game.board()
            if board != opening.root():
                raise ValueError(f"wrong starting position in game {index + 1}")
            for move in moves:
                if not board.is_legal(move) or outcome(board) is not None:
                    raise ValueError(f"invalid continuation in game {index + 1}")
                board.push(move)
            if outcome(board) != (h["Result"], h["MisereResult"], h["Reason"]):
                raise ValueError(f"invalid result or forfeit for game {index + 1}")
            reasons[h["Reason"]] += 1
            pts = 1
            if board.is_checkmate():
                winner = h["White"] if board.turn else h["Black"]
                pts = 2 if winner == "A" else 0
                board.pop()
                if forced_finish(board):
                    forced[winner] += 1
            scores[pts] += 1
            if index % 2 == 0:
                points.append(0)
            points[-1] += pts
        if chess.pgn.read_game(f) is not None:
            raise ValueError("extra game")
    expected = dict(wdl_a=[scores[2], scores[1], scores[0]], reasons=dict(reasons),
                    repetition_rate=reasons["repetition"] / (args["pairs"] * 2),
                    **paired_stats(points))
    for key, value in expected.items():
        if value != stats[key]:
            raise ValueError(f"incorrect {key}")
    print(f"{2 * len(points)} games verified. Forced final replies: A {forced['A']}/{scores[2]}, "
          f"B {forced['B']}/{scores[0]}.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", type=Path)
    audit(parser.parse_args().path)
