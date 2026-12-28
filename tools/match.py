"""Paired Misère Chess matches. PGN uses orthodox Result and separate MisereResult.

Example: python tools/match.py --a ./engine --b ./engine --b-option Eval=old \
             --pairs 64 --nodes 1000 --out .local/first

Choose the pair count and seed before running. Draw openings without replacement
from the hand-written suite, then play both colors with fresh engines. Intervals
describe variation across these openings, not strength against other opponents.
"""

import argparse
import asyncio
from collections import Counter
from contextlib import asynccontextmanager, suppress
import json
import math
from pathlib import Path
import random
import shlex
import statistics
import sys
from time import monotonic

import chess
import chess.engine
import chess.pgn


BOOK = Path(__file__).with_name("openings.txt")
DRAW = "1/2-1/2"


def openings(tactical=False):
    seen = set()
    boards = []
    source = BOOK.parents[1] / "tests" / "tactics.txt" if tactical else BOOK
    for line in source.read_text().splitlines():
        if not line or line.startswith("#"):
            continue
        if tactical:
            board = chess.Board(line.split(" | ")[1])
        else:
            board = chess.Board()
            for token in line.split():
                board.push_san(token)
        if board.epd() in seen or board.is_game_over():
            raise ValueError(f"duplicate or terminal opening: {line}")
        seen.add(board.epd())
        boards.append(board)
    return boards


def fresh_openings():
    """An independent set of 256 short lines. No engine scores select moves."""
    rng = random.Random(902781)
    seen = {board.epd() for board in openings()}
    boards = []
    for _ in range(10000):
        board = chess.Board()
        for _ in range(8):
            moves = []
            for move in sorted(board.legal_moves, key=chess.Move.uci):
                piece = board.piece_type_at(move.from_square)
                if piece not in (chess.PAWN, chess.KNIGHT, chess.BISHOP):
                    continue
                if board.is_capture(move) or board.gives_check(move):
                    continue
                if piece != chess.PAWN and chess.square_rank(move.from_square) not in (0, 7):
                    continue
                # Favor central pawns and minor piece development, but allow
                # quieter flanks. Avoid offering a piece to an enemy pawn.
                if board.attackers_mask(not board.turn, move.to_square) & board.pawns:
                    continue
                central = chess.square_file(move.to_square) in range(2, 6)
                weight = 1 + 3 * central + 2 * (piece != chess.PAWN)
                moves.extend([move] * weight)
            if not moves:
                break
            board.push(rng.choice(moves))
        if board.ply() != 8 or board.is_game_over() or board.epd() in seen:
            continue
        seen.add(board.epd())
        boards.append(board)
        if len(boards) == 256:
            return boards
    raise ValueError("could not generate 256 distinct fresh openings")


def starting_positions(settings):
    """Choose a shuffled slice, or one color-reversed pair without a book."""
    if sum(bool(settings.get(k)) for k in ("startpos", "tactics", "fresh", "endgames")) > 1:
        raise ValueError("choose a single starting suite")
    if settings.get("endgames"):
        if __package__:
            from .endgames import positions
        else:
            from endgames import positions
        suite = positions()
    elif settings.get("fresh"):
        suite = fresh_openings()
    elif settings.get("startpos"):
        suite = [chess.Board()]
    else:
        suite = openings(settings.get("tactics", False))
    skip = settings.get("skip", 0)
    pairs = settings["pairs"]
    if skip < 0 or pairs < 1 or skip + pairs > len(suite):
        raise ValueError(f"choose a nonempty range within {len(suite)} pairs")
    random.Random(settings["seed"]).shuffle(suite)
    return suite[skip:skip + pairs]


def result(winner):
    return "1-0" if winner == chess.WHITE else "0-1"


def outcome(board):
    """(orthodox result, misère result, reason). Draws require actual positions."""
    if board.is_checkmate():
        return result(not board.turn), result(board.turn), "checkmate"
    if board.is_insufficient_material():
        return DRAW, DRAW, "insufficient"
    if board.is_stalemate():
        return DRAW, DRAW, "stalemate"
    if board.halfmove_clock >= 100:
        return DRAW, DRAW, "fifty_moves"
    if board.is_repetition(3):
        return DRAW, DRAW, "repetition"
    return None


def sign_flip(differences):
    """Exact two-sided p under independent sign flips of paired integer differences."""
    ways = Counter({0: 1})
    for value in differences:
        nxt = Counter()
        for total, count in ways.items():
            nxt[total + value] += count
            nxt[total - value] += count
        ways = nxt
    observed = abs(sum(differences))
    extreme = sum(count for value, count in ways.items() if abs(value) >= observed)
    return extreme / 2**len(differences)


def paired_interval(points, lower, upper):
    """Each pair contributes a score or a score difference in quarter points."""
    n = len(points)
    score = sum(points) / (4 * n)
    if n >= 30 and len(set(points)) > 1:
        # 2.05 rounds up the 97.5th Student quantile for >= 29 degrees of freedom.
        delta = 2.05 * statistics.stdev(points) / (4 * math.sqrt(n))
        method = "approximate paired t"
    else:
        # No t estimate for constant samples. Hoeffding uses only the score bounds.
        delta = (upper - lower) * math.sqrt(math.log(40) / (2 * n))
        method = "Hoeffding"
    return score, [max(lower, score - delta), min(upper, score + delta)], method


def paired_stats(points):
    """Each observation is A's total in half-points for one pair (0 through 4)."""
    score, interval, method = paired_interval(points, 0, 1)
    return {
        "score_a": score,
        "ci95": interval,
        "interval_method": method,
        "paired_p_two_sided": sign_flip([p - 2 for p in points]),
        "pair_counts_0_to_4": [points.count(i) for i in range(5)],
    }


@asynccontextmanager
async def player(command, options):
    transport, engine = await asyncio.wait_for(chess.engine.popen_uci(shlex.split(command)), 15)
    try:
        config = {}
        for option in options:
            name, value = option.split("=", 1)
            if engine.options[name].type == "check":
                if value.lower() not in ("true", "false"):
                    raise ValueError(f"expected true or false: {option}")
                value = value.lower() == "true"
            config[name] = value
        await engine.configure(config)
        await asyncio.wait_for(engine.ping(), 15)
        yield engine
    finally:
        with suppress(chess.engine.EngineError, TimeoutError):
            await asyncio.wait_for(engine.quit(), 1)
        transport.close()


async def play(board, engines, limit, watchdog):
    while (end := outcome(board)) is None:
        engine = engines[board.turn]
        remaining = limit.white_clock if board.turn else limit.black_clock
        timeout = remaining if remaining is not None else watchdog + (limit.time or 0)
        start = monotonic()
        try:
            response = await asyncio.wait_for(engine.play(board, limit), timeout)
            elapsed = monotonic() - start
            if remaining is not None and elapsed >= remaining:
                raise TimeoutError
            if not response.move or not board.is_legal(response.move):
                raise chess.engine.EngineError(f"illegal move: {response.move}")
        except (TimeoutError, chess.engine.EngineError) as error:
            winner = result(not board.turn)
            reason = "timeout" if isinstance(error, TimeoutError) else "engine_error"
            print(f"{reason} at {board.fen()}: {error}", file=sys.stderr)
            return winner, winner, reason
        if remaining is not None:
            if board.turn:
                limit.white_clock += limit.white_inc - elapsed
            else:
                limit.black_clock += limit.black_inc - elapsed
        board.push(response.move)
    return end


def limit_for(args):
    if args.clock:
        base, inc = args.clock
        return chess.engine.Limit(white_clock=base, black_clock=base, white_inc=inc, black_inc=inc)
    return chess.engine.Limit(nodes=args.nodes, depth=args.depth,
                              time=args.movetime / 1000 if args.movetime else None)


async def match(args):
    suite = starting_positions(vars(args))
    path = Path(args.out)
    path.mkdir(parents=True, exist_ok=False)
    reasons, scores, pairs = Counter(), Counter(), []
    with (path / "games.pgn").open("x") as f:
        for i, opening in enumerate(suite, 1):
            total = 0
            for a_white in (True, False):
                board = opening.copy()
                async with player(args.a, args.a_option) as a, player(args.b, args.b_option) as b:
                    ordinary, misere, reason = await play(
                        board, {a_white: a, not a_white: b}, limit_for(args), args.timeout)
                points = 1 if misere == DRAW else 2 if misere == result(a_white) else 0
                total += points
                scores[points] += 1
                reasons[reason] += 1
                game = chess.pgn.Game.from_board(board)
                game.headers.update(
                    Event="Misere Chess", Round=f"{i}.{1 if a_white else 2}",
                    White="A" if a_white else "B", Black="B" if a_white else "A",
                    Result=ordinary, MisereResult=misere, Reason=reason,
                    OpeningPly=str(opening.ply()))
                print(game, file=f, end="\n\n", flush=True)
            pairs.append(total)
            print(f"{i}/{args.pairs} pairs  A +{scores[2]} ={scores[1]} -{scores[0]}"
                  f"  repetitions {reasons['repetition']}", flush=True)
    summary = {
        "settings": vars(args),
        "wdl_a": [scores[2], scores[1], scores[0]],
        "reasons": dict(reasons),
        "repetition_rate": reasons["repetition"] / (args.pairs * 2),
        **paired_stats(pairs),
    }
    report = json.dumps(summary, indent=2)
    (path / "summary.json").write_text(report + "\n")
    print(report)
    return 1 if reasons["timeout"] or reasons["engine_error"] else 0


def positive(value):
    n = int(value)
    if n < 1:
        raise argparse.ArgumentTypeError("must be positive")
    return n


def clock(value):
    base, inc = map(float, value.split("+"))
    if not (0 < base < math.inf and 0 <= inc < math.inf):
        raise argparse.ArgumentTypeError("expected positive base and nonnegative increment")
    return base, inc


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for side in ["a", "b"]:
        parser.add_argument("--" + side, required=True, help="quoted engine command")
        parser.add_argument("--" + side + "-option", action="append", default=[], metavar="Name=value")
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--nodes", type=positive)
    mode.add_argument("--depth", type=positive)
    mode.add_argument("--movetime", type=positive, help="milliseconds per move")
    mode.add_argument("--clock", type=clock, metavar="BASE+INC", help="seconds, e.g. 10+0.1")
    parser.add_argument("--timeout", type=positive, default=30, help="watchdog seconds outside clock mode")
    starting = parser.add_mutually_exclusive_group()
    starting.add_argument("--tactics", action="store_true", help="start from the composed selfmate positions")
    starting.add_argument("--endgames", action="store_true", help="blocked-pawn positions from self-play")
    starting.add_argument("--fresh", action="store_true", help="independently generated eight-ply openings")
    starting.add_argument("--startpos", action="store_true", help="one pair from the initial board, no opening moves")
    parser.add_argument("--pairs", type=positive, help="default 64 for openings, 24 for tactics, 1 for startpos")
    parser.add_argument("--skip", type=int, default=0,
                        help="skip this many shuffled pairs to test unused openings with the same seed")
    parser.add_argument("--seed", type=int, default=1)
    parser.add_argument("--out", required=True, help="new directory for games.pgn and summary.json")
    args = parser.parse_args()
    if args.pairs is None:
        args.pairs = 1 if args.startpos else 24 if args.tactics else 64
    return asyncio.run(match(args))


if __name__ == "__main__":
    sys.exit(main())
