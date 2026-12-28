"""Replay a completed paired match. Audit every move, result and final choice."""

import argparse
from collections import Counter
from dataclasses import dataclass
import json
import math
from pathlib import Path
import statistics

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


def material_at(board, number, side):
    """Material for side minus its opponent after Black's move, or at an earlier finish."""
    if number < 1 or 2 * number < board.ply() - len(board.move_stack):
        raise ValueError("requested move precedes this game")
    pos = board.copy()
    while pos.ply() > 2 * number:
        pos.pop()
    return sum(weight * (len(pos.pieces(piece, side)) - len(pos.pieces(piece, not side)))
               for piece, weight in enumerate((1, 3, 3, 5, 9), start=chess.PAWN))


def material_report(values):
    """Treat an opening pair as one observation. Material is a diagnostic only."""
    if not values or len(values) % 2:
        raise ValueError("expected complete opening pairs")
    totals = [a + b for a, b in zip(values[::2], values[1::2])]
    avg = statistics.mean(totals) / 2
    report = {"mean_pawns_a": avg, "paired_p_two_sided": sign_flip(totals)}
    if len(totals) >= 30 and len(set(totals)) > 1:
        margin = 2.05 * statistics.stdev(totals) / (2 * math.sqrt(len(totals)))
        report["approximate_ci95"] = [avg - margin, avg + margin]
    return report


@dataclass
class MatchResult:
    settings: dict
    points: list[int]
    material_move: int | None = None
    material: list[int] | None = None


def audit(path, show_lines=False, material_move=None):
    stats = json.loads((path / "summary.json").read_text())
    args = stats["settings"]
    book = starting_positions(args)
    points = []
    material = []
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
            if material_move is not None:
                material.append(material_at(board, material_move, h["White"] == "A"))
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
    if material_move is not None:
        print(f"Material after move {material_move} or at an earlier finish")
        print(json.dumps(material_report(material), indent=2))
    return MatchResult(args, points, material_move, material if material_move is not None else None)


def compare(candidate, baseline):
    """Compare both A engines against the same B, grouping both colors by position."""
    settings, current = candidate.settings, candidate.points
    reference, previous = baseline.settings, baseline.points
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
    report = {
        "better_equal_worse": [sum(d > 0 for d in delta), delta.count(0), sum(d < 0 for d in delta)],
        "score_difference": diff,
        "ci95": interval,
        "interval_method": method,
        "paired_p_two_sided": sign_flip(delta),
    }
    if candidate.material_move != baseline.material_move:
        raise ValueError("mismatched material move")
    if candidate.material_move is not None:
        a, b = candidate.material, baseline.material
        if not a or not b or len(a) != len(b) or len(a) != 2 * len(current):
            raise ValueError("missing material samples")
        report["material_move"] = candidate.material_move
        report["material_difference"] = material_report([x - y for x, y in zip(a, b)])
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", type=Path)
    parser.add_argument("--lines", action="store_true", help="print finishes with only one legal reply per turn")
    parser.add_argument("--compare", type=Path, metavar="BASELINE",
                        help="compare with another match against B on the same opening pairs")
    parser.add_argument("--material-at", type=int, metavar="N",
                        help="measure A's material lead in pawns after move N in this match")
    args = parser.parse_args()
    result = audit(args.path, args.lines, args.material_at)
    if args.compare:
        baseline = audit(args.compare, material_move=args.material_at)
        print(json.dumps(compare(result, baseline), indent=2))
