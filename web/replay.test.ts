import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { Chess, DEFAULT_POSITION } from 'chess.js'
import { benchmarks, openingWin } from './replay'
import { fromMoves, resultOf } from './rules'

const read = (dir: string, file: string) =>
  readFileSync(new URL('../results/' + dir + '/' + file, import.meta.url), 'utf8')

test('the replay opens the recorded win and Black has only one reply for six turns', () => {
  const history = openingWin(read('space-start', 'games.pgn'))
  expect(history).toHaveLength(158)
  expect(history.at(-2)?.san).toBe('b3')
  expect(history.at(-1)?.san).toBe('hxg2#')
  for (const { before, san, color } of history.slice(-12)) {
    if (color === 'b') expect(new Chess(before).moves()).toEqual([san])
  }
  const game = fromMoves(
    DEFAULT_POSITION,
    history.map((m) => m.lan),
  )
  expect(resultOf(game)).toEqual({ winner: 'w', reason: 'Checkmate' })
})

test('every benchmark agrees with the move budget, engine and paired game records', () => {
  for (const { nodes, score, records, profile } of benchmarks) {
    const totals = [0, 0, 0]
    for (const dir of records) {
      const { settings, wdl_a } = JSON.parse(read(dir, 'summary.json'))
      expect(settings.nodes).toBe(nodes)
      expect(settings.a_option).toEqual(profile === 'Space' ? ['Space=true'] : [])
      expect(settings.b).toContain('fairy-stockfish')
      const counts = [0, 0, 0]
      for (const pgn of read(dir, 'games.pgn')
        .trim()
        .split(/\n\s*\n(?=\[Event )/)) {
        const side = pgn.match(/\[White "([AB])"\]/)![1]
        const result = pgn.match(/\[MisereResult "(1-0|0-1|1\/2-1\/2)"\]/)![1]
        const i = result === '1/2-1/2' ? 1 : (side === 'A') === (result === '1-0') ? 0 : 2
        counts[i]++
        totals[i]++
      }
      expect(counts).toEqual(wdl_a)
      expect(counts.reduce((a, b) => a + b)).toBe(2 * settings.pairs)
    }
    expect(totals).toEqual(score)
  }
})
