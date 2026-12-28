import { Chess, DEFAULT_POSITION, validateFen, type Color, type PieceSymbol, type Square } from 'chess.js'

const other = (color: Color): Color => (color === 'w' ? 'b' : 'w')

const reasons = {
  Checkmate: 'checkmate',
  'Insufficient material': 'insufficient',
  Stalemate: 'stalemate',
  'Fifty-move rule': 'fifty_moves',
  'Threefold repetition': 'repetition',
} as const

type Result = { winner: Color | null; reason: keyof typeof reasons }

// FEN suppresses en passant targets that would expose the king, whereas
// chess.js 1.4.0 counts those in its position hash. Compare legal rights.
const identity = (fen: string) => fen.split(' ', 4).join(' ')

function repeated(game: Chess) {
  if (game.isThreefoldRepetition()) return true
  const fen = game.fen()
  const [board, turn, , , half] = fen.split(' ')
  // A pinned capture needs adjacent pawns. Avoid scanning ordinary games.
  if (Number(half) < 8 || !/Pp|pP/.test(board.split('/')[turn === 'w' ? 3 : 4])) return false
  const key = identity(fen)
  return game.history({ verbose: true }).filter((m) => identity(m.before) === key).length >= 2
}

// Keep the order of adjudication in tools/match.py. Receiving mate wins.
export function resultOf(game: Chess): Result | null {
  if (game.isCheckmate()) return { winner: game.turn(), reason: 'Checkmate' }
  if (game.isInsufficientMaterial()) return { winner: null, reason: 'Insufficient material' }
  if (game.isStalemate()) return { winner: null, reason: 'Stalemate' }
  if (game.isDrawByFiftyMoves()) return { winner: null, reason: 'Fifty-move rule' }
  if (repeated(game)) return { winner: null, reason: 'Threefold repetition' }
  return null
}

function checkPieces(game: Chess, color: Color) {
  const squares = (type: PieceSymbol) => game.findPiece({ color, type })
  const pawns = squares('p').length
  const pieces = game
    .board()
    .flat()
    .filter((p) => p?.color === color)
  if (pieces.length > 16 || pawns > 8) {
    throw new Error('Each side can have at most 16 pieces, including at most eight pawns.')
  }

  // Each additional piece of a kind needs a pawn that could have promoted.
  const bishops = squares('b')
  const promotions =
    Math.max(0, squares('q').length - 1) +
    Math.max(0, squares('r').length - 2) +
    Math.max(0, squares('n').length - 2) +
    bishops.length -
    new Set(bishops.map((s) => game.squareColor(s))).size
  if (promotions + pawns > 8) throw new Error('Too many promoted pieces for the pawns left on the board.')
}

function checkEnPassant(game: Chess, target: Square, halfmoves: number, king: Square) {
  const white = game.turn() === 'w'
  const origin = `${target[0]}${white ? 7 : 2}` as Square
  const destination = `${target[0]}${white ? 5 : 4}` as Square
  const pawn = game.get(destination)
  if (halfmoves || game.get(target) || game.get(origin) || pawn?.type !== 'p' || pawn.color === game.turn()) {
    throw new Error('The en passant square must follow a two-square pawn move.')
  }
  // Undo the double push on a copy. It cannot have started with the other king in check.
  const before = new Chess(game.fen())
  before.remove(destination)
  before.put(pawn, origin)
  if (before.isAttacked(king, pawn.color)) throw new Error('The last pawn move could not create this check.')
}

/** Normalize a pasted FEN before sending it to the Blood parser. */
export function validatePosition(text: string): string {
  const fields = text.trim().split(/\s+/)
  if (fields.length === 4) fields.push('0', '1')
  const fen = fields.join(' ')
  const parsed = validateFen(fen)
  if (!parsed.ok) throw new Error(parsed.error)
  const [board, , rights, ep, half, full] = fields
  if (board.includes('0')) throw new Error('Use digits 1 to 8 to count empty squares.')
  if (![half, full].every((n) => /^\d+$/.test(n) && Number.isSafeInteger(Number(n)))) {
    throw new Error('Use whole numbers for the halfmove clock and move number.')
  }
  if (!/^(-|K?Q?k?q?)$/.test(rights)) throw new Error('Use KQkq in order for castling rights, or a dash.')

  const game = new Chess(fen)
  const us = game.turn()
  const them = other(us)
  for (const color of ['w', 'b'] as const) {
    checkPieces(game, color)
    const rank = color === 'w' ? '1' : '8'
    for (const [right, file] of [
      ['K', 'h'],
      ['Q', 'a'],
    ] as const) {
      if (!rights.includes(color === 'w' ? right : right.toLowerCase())) continue
      const rook = game.get(`${file}${rank}`)
      const king = game.get(`e${rank}`)
      if (rook?.type !== 'r' || rook.color !== color || king?.type !== 'k' || king.color !== color) {
        throw new Error('Castling requires the king and rook on their starting squares.')
      }
    }
  }
  const enemyKing = game.findPiece({ color: them, type: 'k' })[0]
  if (game.isAttacked(enemyKing, us)) throw new Error('Only the side to move can be in check.')
  const king = game.findPiece({ color: us, type: 'k' })[0]
  const checkers = game.attackers(king, them)
  if (checkers.length > 2) throw new Error('Three pieces cannot check the same king at once.')
  if (checkers.length === 2) {
    // Double check needs a discovered attack. A single move cannot open
    // opposite rays through the king, or uncover a knight or pawn attack.
    const [a, b] = checkers
    const dx = (s: Square) => s.charCodeAt(0) - king.charCodeAt(0)
    const dy = (s: Square) => Number(s[1]) - Number(king[1])
    if (dx(a) * dy(b) === dy(a) * dx(b) || checkers.every((s) => ['n', 'p'].includes(game.get(s)!.type))) {
      throw new Error('The last move could not have given this combination of checks.')
    }
  }
  if (ep !== '-') checkEnPassant(game, ep as Square, Number(half), king)
  return game.fen()
}

export function fromMoves(baseFen: string, moves: string[]): Chess {
  const game = new Chess(validatePosition(baseFen))
  const seen = new Map<string, number>()
  let key = identity(game.fen())
  for (const uci of moves) {
    // Count as we replay, without rebuilding the history at every ply.
    // Checkmate and stalemate already have no legal moves.
    const count = (seen.get(key) ?? 0) + 1
    if (count === 3 || game.isDrawByFiftyMoves() || game.isInsufficientMaterial()) {
      throw new Error('The game has already ended.')
    }
    seen.set(key, count)
    if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci))
      throw new Error('Expected a coordinate move such as e2e4.')
    const move = game.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    if (move.lan !== uci) throw new Error('Only a pawn on the last rank can promote.')
    key = identity(move.after)
  }
  return game
}

function score(winner: Color) {
  return winner === 'w' ? '1-0' : '0-1'
}

/** The orthodox PGN result makes the game replayable in ordinary chess software. */
export function asPgn(game: Chess, white: string, black: string, resigned?: Color): string {
  const result = resultOf(game)
  const unfinished = resigned ? score(other(resigned)) : '*'
  const misere = result ? (result.winner ? score(result.winner) : '1/2-1/2') : unfinished
  const orthodox = result?.winner ? score(other(result.winner)) : misere
  const history = game.history({ verbose: true })
  const start = history[0]?.before ?? game.fen()
  const [, turn, , , , full] = start.split(' ')
  const openingPly = 2 * (Number(full) - 1) + Number(turn === 'b')
  const headers = {
    Event: 'Misere Chess',
    Site: 'Losemaster',
    Date: new Date().toISOString().slice(0, 10).replaceAll('-', '.'),
    Round: '?',
    White: white,
    Black: black,
    Result: orthodox,
    MisereResult: misere,
    Reason: result ? reasons[result.reason] : resigned ? 'resignation' : 'ongoing',
    OpeningPly: String(openingPly),
    ...(start === DEFAULT_POSITION ? {} : { SetUp: '1', FEN: start }),
  }
  const tags = Object.entries(headers).map(([name, value]) => {
    const escaped = value.replace(/[\r\n]/g, ' ').replace(/["\\]/g, '\\$&')
    return `[${name} "${escaped}"]`
  })
  const notation = history.map(({ san, color }, i) => {
    const number = Math.floor((openingPly + i) / 2) + 1
    const prefix = color === 'w' ? `${number}. ` : i === 0 ? `${number}... ` : ''
    return prefix + san
  })
  return tags.join('\n') + '\n\n' + [...notation, orthodox].join(' ') + '\n'
}

// Every legal response to a selfmate in one must give checkmate.
export function finishers(game: Chess) {
  const pos = new Chess(game.fen())
  return pos
    .moves({ verbose: true })
    .filter((move) => {
      pos.move(move)
      const replies = pos.moves({ verbose: true })
      const wins =
        replies.length > 0 &&
        replies.every((reply) => {
          pos.move(reply)
          const won = pos.isCheckmate()
          pos.undo()
          return won
        })
      pos.undo()
      return wins
    })
    .map((m) => m.lan)
}

// All published keys force mate against every defense. Prefer a reply
// that makes the player find the second move when one is available.
export function puzzleReply(game: Chess) {
  const legal = game.moves({ verbose: true })
  return legal.find((m) => !m.san.endsWith('#')) ?? legal[0]
}
