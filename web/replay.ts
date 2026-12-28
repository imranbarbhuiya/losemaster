import { Chess } from 'chess.js'

// The first game uses the orthodox score for PGN readers. White received mate.
export function openingWin(pgn: string) {
  const game = new Chess()
  game.loadPgn(pgn.trim().split(/\n\s*\n(?=\[Event )/, 1)[0])
  return game.history({ verbose: true })
}

export const benchmarks = [
  { setting: 'Initial board', profile: 'Space', nodes: 50000, score: [1, 1, 0], records: ['space-start'] },
  {
    setting: '28 other openings',
    profile: 'Space',
    nodes: 50000,
    score: [1, 50, 5],
    records: ['space-pc-lines', 'space-open'],
  },
  {
    setting: '256 fresh openings',
    profile: 'Lock',
    nodes: 1000,
    score: [14, 497, 1],
    records: ['lock-fresh'],
  },
]
