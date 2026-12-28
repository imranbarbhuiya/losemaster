import { useEffect, useRef, useState } from 'react'
import { Chess } from 'chess.js'

export type Profile = 'Space' | 'DeepSearch' | 'Classic'
export type Line = { fen: string; moves: string[] }
type Search = Line & { nodes: number; profile: Profile }
type Reply = { bestmove: string; depth: number; nodes: number; score: number; mate: boolean; san: string }

// The worker keeps its hash table for consecutive turns of the same game.
export function useSearch(request: Search | null, position: string) {
  const [answer, setAnswer] = useState<{ key: string; reply?: Reply; error?: string }>()
  const [retry, setRetry] = useState(0)
  const worker = useRef<Worker | null>(null)
  const last = useRef<Search | null>(null)
  const sequence = useRef(0)
  const key = request ? JSON.stringify(request) : ''
  useEffect(
    () => () => {
      worker.current?.terminate()
      worker.current = null
      last.current = null
    },
    [],
  )
  useEffect(() => {
    setAnswer(undefined)
    if (!key) return
    const job: Search = JSON.parse(key)
    const id = ++sequence.current
    const prev = last.current
    const reset =
      !prev ||
      prev.fen !== job.fen ||
      prev.nodes !== job.nodes ||
      prev.profile !== job.profile ||
      prev.moves.length + 2 !== job.moves.length ||
      prev.moves.some((move, i) => job.moves[i] !== move)
    let done = false
    function fail(error: string) {
      if (done) return
      done = true
      worker.current?.terminate()
      worker.current = null
      last.current = null
      setAnswer({ key, error })
    }
    const timer = setTimeout(() => fail('The search took too long. Try again.'), 30000)
    try {
      const w = (worker.current ??= new Worker(new URL('./engine/worker.js', import.meta.url), {
        type: 'module',
      }))
      w.onmessage = ({ data }) => {
        if (done || data.id !== id) return
        if (data.error) return fail(data.error)
        const move = new Chess(position).moves({ verbose: true }).find((m) => m.lan === data.bestmove)
        if (!move) return fail('The engine returned an illegal move. Please retry.')
        done = true
        last.current = job
        setAnswer({ key, reply: { ...data, san: move.san } })
      }
      w.onerror = () => fail('The engine could not start. Reload or try again.')
      w.postMessage({ ...job, id, reset })
    } catch {
      fail('The browser could not start the engine.')
    }
    return () => {
      clearTimeout(timer)
      if (!done) {
        done = true
        worker.current?.terminate()
        worker.current = null
        last.current = null
      }
    }
  }, [key, position, retry])
  const current = answer?.key === key ? answer : undefined
  return { ...current, retry: () => setRetry((n) => n + 1) }
}
