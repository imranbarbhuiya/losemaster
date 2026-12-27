"""Verify the selfmate-in-two compositions and optionally score a UCI engine."""

import argparse
from pathlib import Path

import chess
import chess.engine


SUITE = Path(__file__).resolve().parents[1] / "tests" / "tactics.txt"


def winning_keys(board, turns):
    """Yield winning first moves with a complete defense tree for each one.

    Each of our moves must leave a reply. Every reply must mate us immediately
    or allow another selfmate within the remaining turns. The depth and initial
    halfmove clock rule out draws by repetition or the fifty-move rule.
    """
    for key in board.legal_moves:
        board.push(key)
        defenses = {}
        for reply in board.legal_moves:
            board.push(reply)
            if board.is_checkmate():
                proof = ()
            elif turns > 1:
                proof = next(winning_keys(board, turns - 1), None)
            else:
                proof = None
            board.pop()
            if proof is None:
                break
            defenses[reply] = proof
        else:
            if defenses:
                board.pop()
                yield key, defenses
                continue
        board.pop()


def proof_lines(key, defenses):
    for reply, child in defenses.items():
        if child:
            for line in proof_lines(*child):
                yield [key, reply, *line]
        else:
            yield [key, reply]


def verified_suite(show_lines=False):
    seen = set()
    cases = []
    for row in SUITE.read_text().splitlines():
        if not row.strip() or row.startswith("#"):
            continue
        name, fen, expected = row.split(" | ")
        board = chess.Board(fen)
        if not board.is_valid() or board.halfmove_clock != 0 or board.legal_moves.count() < 2:
            raise ValueError(f"{name} needs a valid position, fresh clock and multiple choices")
        canonical = board if board.turn else board.mirror()
        signature = min(canonical.epd(), canonical.transform(chess.flip_horizontal).epd())
        if signature in seen:
            raise ValueError(f"{name} duplicates another position")
        seen.add(signature)
        if next(winning_keys(board, 1), None):
            raise ValueError(f"{name} has a shorter solution")
        solutions = dict(winning_keys(board, 2))
        if [m.uci() for m in solutions] != [expected]:
            raise ValueError(f"{name} expected {expected}, found {list(solutions)}")
        key, defenses = next(iter(solutions.items()))
        if show_lines:
            for line in proof_lines(key, defenses):
                print(f"{name}  {board.variation_san(line)}")
        cases.append((name, board, key))
    if len(cases) < 24:
        raise ValueError("Incomplete tactical suite")
    print(f"Verified {len(cases)} unique selfmates in two.")
    return cases


def benchmark(cases, path, nodes):
    limit = chess.engine.Limit(nodes=nodes) if nodes else chess.engine.Limit(mate=2)
    correct = favorable = solved = 0
    with chess.engine.SimpleEngine.popen_uci(str(path.resolve()), timeout=15) as engine:
        for name, board, key in cases:
            result = engine.play(board, limit, game=object(), info=chess.engine.INFO_ALL)
            score = result.info.get("score")
            value = score.relative if score else None
            hit = result.move == key
            positive = hit and value is not None and value > chess.engine.Cp(0)
            proof = hit and value is not None and value.mate() == 2
            correct += hit
            favorable += positive
            solved += proof
            if not proof:
                print(f"{name}  expected {key}  played {result.move}  score {value}")
    print(f"Out of {len(cases)}: {correct} keys, {favorable} with positive score, {solved} with +mate 2.")
    return (favorable if nodes else solved) == len(cases)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--lines", action="store_true", help="Show all first replies and a win for each")
    parser.add_argument("--engine", type=Path, help="Test a UCI executable with go mate 2")
    parser.add_argument("--nodes", type=int, help="Use go nodes N instead, require key and positive score")
    args = parser.parse_args()
    if args.nodes is not None and (args.nodes < 1 or not args.engine):
        parser.error("--nodes requires a positive budget and --engine")
    cases = verified_suite(args.lines)
    if args.engine and not benchmark(cases, args.engine, args.nodes):
        raise SystemExit(1)
