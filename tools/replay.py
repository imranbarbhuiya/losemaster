"""Replay A's decisions in a recorded node-limited match with a local UCI engine."""

import argparse
import asyncio
from pathlib import Path

import chess.engine
import chess.pgn

if __package__:
    from .match import outcome, player
    from .verify import forced_line
else:
    from match import outcome, player
    from verify import forced_line


def find_round(path, number):
    with path.open() as stream:
        while game := chess.pgn.read_game(stream):
            if game.headers["Round"] == number:
                if game.errors:
                    raise ValueError(f"invalid PGN in round {number}")
                return game
    raise ValueError(f"no round {number} in {path}")


async def replay(game, engine, nodes):
    """Ask the same live engine for each A move, retaining its search history."""
    headers = game.headers
    if {headers["White"], headers["Black"]} != {"A", "B"} or nodes <= 0:
        raise ValueError("expected A vs B and a positive node limit")
    board = game.board()
    opening = int(headers["OpeningPly"]) - board.ply()
    if opening < 0:
        raise ValueError("opening precedes the PGN start")
    side = headers["White"] == "A"
    decisions = 0
    for index, expected in enumerate(game.mainline_moves()):
        if not board.is_legal(expected) or outcome(board) is not None:
            raise ValueError(f"invalid continuation at {board.fen()}")
        if index >= opening and board.turn == side:
            result = await asyncio.wait_for(engine.play(board, chess.engine.Limit(nodes=nodes)), 30)
            if result.move != expected:
                raise ValueError(f"at {board.fen()} expected {expected}, played {result.move}")
            decisions += 1
        board.push(expected)
    score = (headers["Result"], headers["MisereResult"], headers["Reason"])
    if not decisions or outcome(board) != score:
        raise ValueError("empty replay or incorrect final score")
    return decisions, len(forced_line(board, opening)) // 2


async def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("games", type=Path)
    parser.add_argument("round")
    parser.add_argument("--engine", required=True, help="UCI command for A")
    parser.add_argument("--option", action="append", default=[], help="name=value")
    parser.add_argument("--nodes", required=True, type=int)
    args = parser.parse_args()
    game = find_round(args.games, args.round)
    async with player(args.engine, args.option) as engine:
        count, replies = await replay(game, engine, args.nodes)
    print(f"Round {args.round} matched all {count} engine decisions at {args.nodes} nodes.")
    print(f"Misère result {game.headers['MisereResult']}. Forced final replies {replies}.")


if __name__ == "__main__":
    asyncio.run(main())
