import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { ChevronDown, ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, X } from 'lucide-react'
import type { Move } from 'chess.js'

export const repo = 'https://github.com/imranbarbhuiya/losemaster'

export function read<T>(key: string, fallback: T) {
  try {
    return JSON.parse(localStorage.getItem('lm.' + key) ?? 'null') ?? fallback
  } catch {
    return fallback
  }
}
export function useSaved<T>(key: string, fallback: T) {
  const [value, set] = useState<T>(() => read(key, fallback))
  useEffect(() => {
    try {
      localStorage.setItem('lm.' + key, JSON.stringify(value))
    } catch {
      /* Private browsing can disable storage. */
    }
  }, [key, value])
  return [value, set] as const
}
export function IconButton({ label, children, ...props }: ComponentProps<'button'> & { label: string }) {
  return (
    <button className="icon-button" type="button" title={label} aria-label={label} {...props}>
      {children}
    </button>
  )
}
export function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const modal = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = modal.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={modal}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="dialog-body">
        <div className="row">
          <h2>{title}</h2>
          <IconButton label="Close" onClick={close}>
            <X />
          </IconButton>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export const levels = [
  { label: 'Easy', nodes: 1000 },
  { label: 'Medium', nodes: 10000 },
  { label: 'Hard', nodes: 50000 },
]
export function Level({ nodes, change }: { nodes: number; change: (n: number) => void }) {
  const index = levels.findIndex((l) => l.nodes === nodes)
  return (
    <label className="field">
      Difficulty
      <span className="select-box">
        <span className="signal" aria-hidden="true">
          {levels.map((l, i) => (
            <i key={l.label} className={i <= index ? 'on' : ''} />
          ))}
        </span>
        <b>{levels[index].label}</b>
        <span className="nodes">{nodes.toLocaleString('en-US')} nodes</span>
        <ChevronDown />
        <select aria-label="Difficulty" value={nodes} onChange={(e) => change(Number(e.target.value))}>
          {levels.map((l) => (
            <option key={l.nodes} value={l.nodes}>
              {l.label} · {l.nodes.toLocaleString('en-US')} nodes
            </option>
          ))}
        </select>
      </span>
    </label>
  )
}

export function History({
  moves,
  cursor,
  seek,
  extra,
}: {
  moves: Move[]
  cursor: number
  seek: (i: number) => void
  extra?: ReactNode
}) {
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = list.current!
    const active = el.querySelector<HTMLElement>('[aria-current="step"]')
    if (!active) el.scrollTop = 0
    else if (
      active.offsetTop < el.scrollTop ||
      active.offsetTop + active.offsetHeight > el.scrollTop + el.clientHeight
    )
      el.scrollTop = active.offsetTop - el.clientHeight / 2
  }, [cursor])
  const skip = moves[0]?.color === 'b' ? 1 : 0
  const number = Number(moves[0]?.before.split(' ')[5] ?? 1)
  return (
    <div className="history">
      <div className="row">
        <h3>Moves</h3>
        <div className="utilities">{extra}</div>
      </div>
      <div ref={list} className="move-list">
        {moves.length === 0 && <span>Waiting for the first move</span>}
        {Array.from({ length: Math.ceil((moves.length + skip) / 2) }, (_, i) => (
          <div key={i} className="move-row">
            <span>{number + i}.</span>
            {[2 * i - skip, 2 * i + 1 - skip].map((idx) =>
              moves[idx] ? (
                <button
                  key={idx}
                  onClick={() => seek(idx + 1)}
                  aria-current={cursor === idx + 1 ? 'step' : undefined}
                >
                  {moves[idx].san}
                </button>
              ) : (
                <span key={idx}>{idx < 0 ? '…' : ''}</span>
              ),
            )}
          </div>
        ))}
      </div>
      <div className="transport">
        <IconButton label="First position" disabled={!cursor} onClick={() => seek(0)}>
          <ChevronFirst />
        </IconButton>
        <IconButton label="Previous move" disabled={!cursor} onClick={() => seek(cursor - 1)}>
          <ChevronLeft />
        </IconButton>
        <IconButton label="Next move" disabled={cursor === moves.length} onClick={() => seek(cursor + 1)}>
          <ChevronRight />
        </IconButton>
        <IconButton
          label="Last position"
          disabled={cursor === moves.length}
          onClick={() => seek(moves.length)}
        >
          <ChevronLast />
        </IconButton>
      </div>
    </div>
  )
}

export function downloadPgn(body: string) {
  const a = document.createElement('a')
  const url = URL.createObjectURL(new Blob([body], { type: 'application/x-chess-pgn' }))
  a.href = url
  a.download = 'losemaster.pgn'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
