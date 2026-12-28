"""Replay a completed paired match. Audit every move, result and final choice."""

import argparse
from collections import Counter
import json
from pathlib import Path

import chess
import chess.pgn

if __package__:
    from .match import starting_positions, outcome, paired_interval, paired_stats, sign_flip
else:
    from match import starting_positions, outcome, paired_interval, paired_stats, sign_flip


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


def forced_line(board, opening_plies):
    """Return the longest finish where the losing side had one move on each turn.

    The caller has already verified the whole game. Do not count book moves
    or assume that the winning side saw the entire sequence in advance.
    """
    if not board.is_checkmate():
        return []
    pos = board.copy()
    while len(pos.move_stack) >= opening_plies + 2:
        reply = pos.pop()
        if pos.legal_moves.count() != 1:
            pos.push(reply)
            break
        pos.pop()
    return board.move_stack[len(pos.move_stack):]


def audit(path, show_lines=False):
    stats = json.loads((path / "summary.json").read_text())
    args = stats["settings"]
    book = starting_positions(args)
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
                if show_lines:
                    line = forced_line(board, len(opening.move_stack))
                    for _ in line:
                        board.pop()
                    san = board.variation_san(line)
                    print(f"{h['Round']} {winner} won with {len(line) // 2} forced replies. {san}")
                    for move in line:
                        board.push(move)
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
    return args, points


def compare(candidate, baseline):
    """Compare both A engines against the same B, grouping both colors by position."""
    settings, current = candidate
    reference, previous = baseline
    # Match both the initial board and history. Different move orders can affect draws.
    for key in ("b", "b_option", "nodes", "depth", "movetime", "clock", "timeout"):
        if settings.get(key) != reference.get(key):
            raise ValueError(f"mismatched {key}")
    left = starting_positions(settings)
    right = starting_positions(reference)
    if len(current) != len(left) or len(previous) != len(right) or not current:
        raise ValueError("missing pairs")
    if len(left) != len(right) or any(a.root() != b.root() or a.move_stack != b.move_stack
                                       for a, b in zip(left, right)):
        raise ValueError("mismatched opening pairs or order")
    delta = [a - b for a, b in zip(current, previous)]
    diff, interval, method = paired_interval(delta, -1, 1)
    return {
        "better_equal_worse": [sum(d > 0 for d in delta), delta.count(0), sum(d < 0 for d in delta)],
        "score_difference": diff,
        "ci95": interval,
        "interval_method": method,
        "paired_p_two_sided": sign_flip(delta),
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", type=Path)
    parser.add_argument("--lines", action="store_true", help="print finishes with only one legal reply per turn")
    parser.add_argument("--compare", type=Path, metavar="BASELINE",
                        help="compare with another match against B on the same opening pairs")
    args = parser.parse_args()
    result = audit(args.path, args.lines)
    if args.compare:
        print(json.dumps(compare(result, audit(args.compare)), indent=2))
