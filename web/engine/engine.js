// The worker owns one Blood search. Input and output are small byte slices.
// All board parsing, history replay, evaluation and search happen in Wasm.
const profiles = new Map([
  ['Classic', 0],
  ['DeepSearch', 1],
  ['Space', 2],
])
const encoder = new TextEncoder()
const decoder = new TextDecoder()
const replySize = 64

export async function createEngine(bytes) {
  const { instance } = await WebAssembly.instantiate(bytes)
  const api = instance.exports
  api.__wasm_call_ctors?.()
  let handle
  let mode

  return ({ fen, moves, profile, nodes, reset }) => {
    if (!profiles.has(profile)) throw new Error('Unknown search profile.')
    if (!Number.isInteger(nodes) || nodes < 1 || nodes > 0xffffffff) {
      throw new Error('Choose a positive node budget.')
    }
    if (!handle || reset || mode !== profile) {
      if (handle) api.losemaster_drop(handle)
      handle = api.losemaster_create(profiles.get(profile))
      mode = profile
    }
    const input = encoder.encode(`position fen ${fen} moves ${moves.join(' ')}`.trimEnd())
    const size = input.length + replySize
    const start = api.blood_alloc(size, 16) >>> 0
    if (!start) throw new Error('The browser could not allocate enough memory for the engine.')
    const end = start + input.length
    try {
      new Uint8Array(api.memory.buffer, start, input.length).set(input)
      const length = api.losemaster_play(handle, start, input.length, nodes, end, replySize)
      if (!length) throw new Error('Losemaster could not read that position or move history.')
      // Wasm may grow its memory in the call above, detaching existing views.
      const text = decoder.decode(new Uint8Array(api.memory.buffer, end, length))
      const [bestmove, depth, used, raw] = text.split(' ')
      const value = Number(raw)
      // Same score convention as the UCI "info" line in engine/search.blood.
      const mate = Math.abs(value) > 29500
      const score = mate ? Math.sign(value) * Math.ceil((30000 - Math.abs(value)) / 2) : value
      return { bestmove, depth: Number(depth), nodes: Number(used), score, mate }
    } finally {
      api.blood_free(start, size)
    }
  }
}
