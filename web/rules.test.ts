import { describe, expect, test } from 'bun:test'
import { Chess, DEFAULT_POSITION } from 'chess.js'
import { puzzleReply, finishers, asPgn, fromMoves, resultOf, validatePosition } from './rules'

const fool = ['f2f3', 'e7e5', 'g2g4', 'd8h4']
const castle = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'

describe('Misère adjudication', () => {
  test('the side receiving mate wins, even on the last reversible ply', () => {
    expect(resultOf(fromMoves(DEFAULT_POSITION, fool))).toEqual({ winner: 'w', reason: 'Checkmate' })
    const black = fromMoves('7k/6Q1/6K1/8/8/8/8/8 b - - 100 51', [])
    expect(resultOf(black)).toEqual({ winner: 'b', reason: 'Checkmate' })
    expect(() => fromMoves(DEFAULT_POSITION, [...fool, 'e2e4'])).toThrow()
  })

  test('automatic draws terminate replay', () => {
    for (const [fen, reason] of [
      ['7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', 'Stalemate'],
      ['7k/8/8/8/8/8/8/K7 w - - 0 1', 'Insufficient material'],
      ['7k/8/8/8/8/8/8/KR6 w - - 100 51', 'Fifty-move rule'],
    ]) {
      expect(resultOf(fromMoves(fen, []))).toEqual({ winner: null, reason })
      expect(() => fromMoves(fen, ['a1a2'])).toThrow()
    }
    const cycle = ['g1f3', 'g8f6', 'f3g1', 'f6g8']
    expect(resultOf(fromMoves(DEFAULT_POSITION, cycle))).toBeNull()
    const drawn = fromMoves(DEFAULT_POSITION, [...cycle, ...cycle])
    expect(resultOf(drawn)).toEqual({ winner: null, reason: 'Threefold repetition' })
    expect(() => fromMoves(DEFAULT_POSITION, [...cycle, ...cycle, 'a2a3'])).toThrow()
    expect(asPgn(drawn, 'You', 'Bot')).toContain('[MisereResult "1/2-1/2"]')
  })

  test('only a legal en passant capture changes repetition identity', () => {
    const cycle = ['h5h4', 'g8g7', 'h4h5', 'g7g8']
    const moves = ['f7f5', ...cycle, ...cycle]
    const pinned = '4r1k1/5p2/8/r5PK/8/8/8/8 b - - 0 1'
    expect(resultOf(fromMoves(pinned, moves))?.reason).toBe('Threefold repetition')
    expect(() => fromMoves(pinned, [...moves, 'h5h4'])).toThrow()
    expect(resultOf(fromMoves(pinned.replace('r5PK', '6PK'), moves))).toBeNull()
  })
})

describe('position and move input', () => {
  test('accepts legal double check and a four-field position', () => {
    expect(validatePosition(' 4k3/8/8/1B6/8/8/8/4R1K1   b - - ')).toBe('4k3/8/8/1B6/8/8/8/4R1K1 b - - 0 1')
    expect(validatePosition('4r1k1/8/8/r4pPK/8/8/8/8 w - f6 0 2')).toBe('4r1k1/8/8/r4pPK/8/8/8/8 w - - 0 2')
  })

  test('checks kings, limits, castling, counters, and the last double push', () => {
    for (const fen of [
      '',
      '8/8/8/8/8/8/8/8 w - - 0 1',
      '8/8/8/8/8/8/4k3/4K3 w - - 0 1',
      '7k/8/8/8/8/8/8/K6R w - - 0 1',
      '7k/8/8/8/8/8/8/K6P b - - 0 1',
      '7k/8/8/8/8/P7/PPPPPPPP/K7 w - - 0 1',
      DEFAULT_POSITION.replace('8', 'Q7'),
      '7k/8/8/8/8/8/PPPPPPPP/KQQ5 w - - 0 1',
      '7k/8/8/8/8/8/8/4K3 w K - 0 1',
      castle.replace('KQkq', 'KK'),
      castle.replace('0 1', '0 1.5'),
      castle.replace('0 1', '3x 1'),
      castle + ' go nodes 1',
      '4k3/8/8/8/8/8/8/4K3 w - e6 0 1',
      '4k3/4r3/8/4p3/8/8/8/4K3 w - e6 0 2',
      '4k3/8/8/4p3/8/8/8/4K3 w - e6 1 2',
      '4k3/8/4N3/4p3/8/8/8/4K3 w - e6 0 2',
      '4r1k1/8/8/3p4/8/8/8/4K3 w - d6 0 2',
      '7k/8/8/8/8/8/2n3n1/4K3 w - - 0 1',
      '7k/8/8/8/8/8/8/r3K2r w - - 0 1',
    ])
      expect(() => validatePosition(fen), fen).toThrow()
  })

  test('legal castle, en passant and underpromotion use UCI coordinates', () => {
    expect(fromMoves(castle, ['e1g1', 'e8c8']).history()).toEqual(['O-O', 'O-O-O'])
    const capture = fromMoves('4k3/8/8/3pP3/4K3/8/8/8 w - d6 0 2', ['e5d6'])
    expect(capture.get('d5')).toBeUndefined()
    expect(capture.get('d6')?.type).toBe('p')
    const promo = '1r2k3/P7/8/8/8/8/7p/4K1R1 w - - 0 1'
    expect(fromMoves(promo, ['a7b8n']).get('b8')?.type).toBe('n')
    expect(() => fromMoves(promo, ['a7b8'])).toThrow()
    for (const bad of ['0000', 'e4', 'e2e4q', 'e2e5', 'a9b8', 'e2e4\nquit']) {
      expect(() => fromMoves(DEFAULT_POSITION, [bad])).toThrow()
    }
  })

  test('all 24 puzzles have a finish after every defense and play the full line', async () => {
    const source = await Bun.file(new URL('../tests/tactics.txt', import.meta.url)).text()
    const puzzles = source.split('\n').filter((row) => row.includes('|') && !row.startsWith('#'))
    expect(puzzles.length).toBe(24)
    for (const row of puzzles) {
      const [, fen, key] = row.split(' | ')
      const afterKey = fromMoves(fen, [key])
      const replies = afterKey.moves({ verbose: true })
      expect(replies.length).toBeGreaterThan(0)
      expect(puzzleReply(afterKey).san.endsWith('#')).toBe(false)
      for (const move of replies) {
        afterKey.move(move)
        if (!afterKey.isCheckmate()) {
          const winning = finishers(afterKey)
          expect(winning.length).toBeGreaterThan(0)
          const complete = fromMoves(fen, [key, move.lan, winning[0]])
          complete.move(puzzleReply(complete))
          expect(complete.isCheckmate()).toBe(true)
        }
        afterKey.undo()
      }
    }
  })
})

describe('PGN downloads', () => {
  test('ordinary score and movetext stay replayable while the variant score is reversed', () => {
    const game = fromMoves(DEFAULT_POSITION, fool)
    const headers = game.getHeaders()
    const pgn = asPgn(game, 'You', 'Losemaster')
    expect(pgn).toContain('[Result "0-1"]')
    expect(pgn).toContain('[MisereResult "1-0"]')
    expect(pgn).toContain('[Reason "checkmate"]')
    expect(pgn).toContain('1. f3 e5 2. g4 Qh4# 0-1')
    expect(game.getHeaders()).toEqual(headers)
    const replay = new Chess()
    replay.loadPgn(pgn)
    expect(replay.fen()).toBe(game.fen())
  })

  test('custom black-to-move setup, in-progress game, and resignation', () => {
    const fen = '4k3/8/8/8/8/8/4P3/4K3 b - - 0 21'
    const game = fromMoves(fen, ['e8d8', 'e2e4'])
    const pgn = asPgn(game, 'A', 'B')
    expect(pgn).toContain('[FEN "' + fen + '"]')
    expect(pgn).toContain('[OpeningPly "41"]')
    expect(pgn).toContain('21... Kd8 22. e4 *')
    const replay = new Chess()
    replay.loadPgn(pgn)
    expect(replay.fen()).toEqual(game.fen())
    const resigned = asPgn(game, 'A', 'B', 'b')
    expect(resigned).toContain('[Result "1-0"]')
    expect(resigned).toContain('[MisereResult "1-0"]')
    expect(resigned).toContain('[Reason "resignation"]')
  })
})
