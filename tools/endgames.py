"""Rebuild a fixed set of blocked-pawn endgames from archived self-play."""

from pathlib import Path

import chess
import chess.pgn

ROOT = Path(__file__).resolve().parents[1]
SOURCES = ("neural", "safe-base", "lock-scout", "trap", "exchange", "pawn",
           "lure-safe", "scout-safe", "hybrid", "seal-lock", "swap-lock", "hybrid-second")
BOOK = Path(__file__).with_name("endgames.txt")


def eligible(board):
    # Begin immediately after an irreversible move so FEN carries the draw state.
    if board.halfmove_clock or board.is_check() or board.occupied.bit_count() > 13:
        return False
    strong = max(chess.COLORS, key=lambda side: board.occupied_co[side].bit_count())
    us, them = board.occupied_co[strong], board.occupied_co[not strong]
    if not (5 <= us.bit_count() <= 10 and 2 <= them.bit_count() <= 4):
        return False
    if not us & board.queens or them & (board.rooks | board.queens):
        return False
    blocked = board.pawns & them & (board.pawns << 8 if strong else board.pawns >> 8)
    return bool(blocked) and board.legal_moves.count() >= 2


def sample():
    seen, used = set(), set()
    for source in SOURCES:
        with (ROOT / "results" / source / "games.pgn").open() as stream:
            while game := chess.pgn.read_game(stream):
                if game.errors:
                    raise ValueError(f"PGN error in {source}")
                moves = list(game.mainline_moves())
                opening = tuple(moves[:int(game.headers["OpeningPly"])])
                if opening in used:
                    continue
                board = game.board()
                for move in moves:
                    board.push(move)
                    if eligible(board) and board.epd() not in seen:
                        used.add(opening)
                        seen.add(board.epd())
                        yield f"{source} {game.headers['Round']} {board.ply()} {board.fen()}"
                        break


def positions():
    boards = []
    seen = set()
    for line in BOOK.read_text().splitlines():
        _, _, _, fen = line.split(maxsplit=3)
        board = chess.Board(fen)
        if not board.is_valid() or not eligible(board) or board.epd() in seen:
            raise ValueError(f"Invalid endgame {line}")
        seen.add(board.epd())
        boards.append(board)
    return boards


if __name__ == "__main__":
    for row in sample():
        print(row)
