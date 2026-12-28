// Optional full-length integration check. Retain the same hash between turns.
import { readFile } from 'node:fs/promises'
import { Chess, DEFAULT_POSITION } from 'chess.js'
import { createEngine } from './engine/engine.js'

const pgn = await readFile(new URL('../results/space-start/games.pgn', import.meta.url), 'utf8')
const wasm = await readFile(new URL('./engine/losemaster.wasm', import.meta.url))
const games = pgn.trim().split(/\n\s*\n(?=\[Event )/)
if (games.length !== 2) throw new Error('Expected both starting games')
for (const record of games) {
  const game = new Chess()
  game.loadPgn(record)
  const play = await createEngine(wasm)
  const { White, Round } = game.getHeaders()
  const side = White === 'A' ? 'w' : 'b'
  let checked = 0
  const moves = []
  for (const { color, lan } of game.history({ verbose: true })) {
    if (color === side) {
      const reply = play({ fen: DEFAULT_POSITION, moves, nodes: 50000, profile: 'Space' })
      if (reply.bestmove !== lan || reply.nodes > 50000) {
        throw new Error(
          'Round ' +
            Round +
            ' ply ' +
            (moves.length + 1) +
            ' expected ' +
            lan +
            ' but got ' +
            JSON.stringify(reply),
        )
      }
      checked++
    }
    moves.push(lan)
  }
  if (checked !== (side === 'w' ? 79 : 326)) throw new Error('Incomplete game')
  console.log('Matched all ' + checked + ' engine decisions in round ' + Round)
}
