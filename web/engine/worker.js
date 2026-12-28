import { createEngine } from './engine.js'

async function load() {
  const response = await fetch(new URL('./losemaster.wasm', import.meta.url))
  if (!response.ok) throw new Error('Could not load Losemaster. Check your connection and retry.')
  return createEngine(await response.arrayBuffer())
}

let engine
self.onmessage = async ({ data }) => {
  try {
    engine ??= load()
    const play = await engine
    self.postMessage({ id: data.id, ...play(data) })
  } catch (error) {
    engine = undefined
    self.postMessage({ id: data.id, error: error.message || 'Engine search failed.' })
  }
}
