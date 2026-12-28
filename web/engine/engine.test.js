import { expect, test } from 'bun:test'
import { DEFAULT_POSITION } from 'chess.js'
import { createEngine } from './engine.js'

const bytes = await Bun.file(new URL('./losemaster.wasm', import.meta.url)).arrayBuffer()
const start = { fen: DEFAULT_POSITION, moves: [], profile: 'Space', nodes: 50000 }

// These moves, depths and side-to-move scores are from the native UCI engine
// with the same node budget. The first three turns share its search state.
test('Blood plays the recorded White opening with history retained, then resets', async () => {
  const play = await createEngine(bytes)
  expect(play(start)).toEqual({ bestmove: 'c2c4', depth: 7, score: 27, nodes: 50000, mate: false })
  expect(play({ ...start, moves: ['c2c4', 'e7e6'] })).toMatchObject({ bestmove: 'b1c3', depth: 8, score: 44 })
  expect(play({ ...start, moves: ['c2c4', 'e7e6', 'b1c3', 'd7d5'] })).toMatchObject({
    bestmove: 'c4d5',
    depth: 7,
    score: 105,
  })
  expect(play({ ...start, reset: true })).toMatchObject({ bestmove: 'c2c4', depth: 7, score: 27 })
  expect(play({ ...start, profile: 'Classic' })).toMatchObject({ bestmove: 'b1c3', depth: 9, score: 19 })
  expect(play({ ...start, profile: 'DeepSearch' })).toMatchObject({ bestmove: 'g1f3', depth: 8, score: 13 })
})

test('custom FEN, early selfmate, bad move history and malformed requests', async () => {
  const play = await createEngine(bytes)
  expect(() => play({ ...start, moves: ['e2e5'] })).toThrow()
  expect(() => play({ ...start, fen: 'invalid' })).toThrow()
  expect(() => play({ ...start, nodes: 0 })).toThrow()
  expect(() => play({ ...start, profile: 'unknown' })).toThrow()
  expect(play({ ...start, fen: '8/8/1Q6/2n5/k1N5/2b5/NR6/KB6 w - - 0 1' })).toEqual({
    bestmove: 'b6b3',
    depth: 2,
    nodes: 20,
    mate: true,
    score: 1,
  })
})
