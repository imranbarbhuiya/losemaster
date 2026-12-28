import { useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { type Chess, type Color, type Square, type Move } from 'chess.js'
import { ArrowDownUp, SlidersHorizontal } from 'lucide-react'
import { Avatar, Piece, colorName, names, other } from './pieces'
import { Modal, IconButton, read, useSaved } from './shared'

type BoardProps = {
  game: Chess
  view: Color
  last?: string
  hint?: string
  onMove?: (uci: string) => void
}

export function Chessboard({ game, view, last, hint, onMove }: BoardProps) {
  const [source, setSource] = useState<Square>()
  const [promotion, setPromotion] = useState<string>()
  const [drag, setDrag] = useState<{ from: Square; x: number; y: number }>()
  const press = useRef<{ sq: Square; x: number; y: number; selected: boolean } | null>(null)
  const legal = useMemo(() => (source ? game.moves({ square: source, verbose: true }) : []), [game, source])
  const targets = new Set(legal.map((m) => m.to))
  const squares = useMemo(() => {
    const list = Array.from({ length: 64 }, (_, i) => ('abcdefgh'[i % 8] + (8 - Math.floor(i / 8))) as Square)
    return view === 'w' ? list : list.reverse()
  }, [view])
  const turn = game.turn()
  const canPick = (sq: Square) => !!onMove && game.get(sq)?.color === turn

  function move(from: Square, to: Square) {
    if (!onMove) return
    const options = game.moves({ square: from, verbose: true }).filter((m) => m.to === to)
    if (options.length > 1) setPromotion(from + to)
    else if (options.length) onMove(options[0].lan)
    setSource(undefined)
  }
  function tap(sq: Square, selected = source === sq) {
    if (source && targets.has(sq)) move(source, sq)
    else setSource(canPick(sq) && !selected ? sq : undefined)
  }
  function down(e: PointerEvent<HTMLButtonElement>, sq: Square) {
    if (!onMove || !e.isPrimary || e.button !== 0) return
    press.current = { sq, x: e.clientX, y: e.clientY, selected: source === sq }
    if (canPick(sq)) setSource(sq)
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function cancelDrag() {
    if (!press.current) return
    press.current = null
    setDrag(undefined)
    setSource(undefined)
  }
  function pointerMove(e: PointerEvent<HTMLDivElement>) {
    if (e.buttons === 0) {
      cancelDrag()
      return
    }
    const start = press.current
    if (!start || !e.isPrimary || !canPick(start.sq)) return
    if (!drag && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 5) return
    const r = e.currentTarget.getBoundingClientRect()
    setDrag({ from: start.sq, x: e.clientX - r.left, y: e.clientY - r.top })
  }
  function up(e: PointerEvent<HTMLDivElement>) {
    const start = press.current
    if (!start || !e.isPrimary) return
    press.current = null
    setDrag(undefined)
    const r = e.currentTarget.getBoundingClientRect()
    const col = Math.floor((8 * (e.clientX - r.left)) / r.width)
    const row = Math.floor((8 * (e.clientY - r.top)) / r.height)
    if (Math.min(col, row) < 0 || Math.max(col, row) > 7) return setSource(undefined)
    const sq = squares[col + row * 8]
    if (start.sq === sq && !drag) tap(sq, start.selected)
    else if (canPick(start.sq)) move(start.sq, sq)
  }
  const floating = drag && game.get(drag.from)
  const inCheck = game.inCheck()
  return (
    <>
      <div
        className="board"
        onPointerMove={pointerMove}
        onPointerUp={up}
        onPointerCancel={cancelDrag}
        onLostPointerCapture={cancelDrag}
        role="group"
        aria-label={'Chessboard, ' + colorName(view) + ' at bottom'}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setSource(undefined)
          const offset: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: 8, ArrowUp: -8 }
          if (e.key in offset) {
            e.preventDefault()
            e.stopPropagation()
            const index = Array.from(e.currentTarget.children).indexOf(e.target as Element)
            const next = e.currentTarget.children[index + offset[e.key]]
            if (next instanceof HTMLButtonElement) next.focus()
          }
        }}
      >
        {squares.map((sq, index) => {
          const pc = game.get(sq)
          const isTarget = targets.has(sq)
          const check = pc?.type === 'k' && pc.color === turn && inCheck
          const cls = [
            'sq',
            ((index % 8) + Math.floor(index / 8)) % 2 ? 'dark' : 'light',
            canPick(sq) && 'playable',
            last?.includes(sq) && 'last',
            hint?.includes(sq) && 'suggested',
            source === sq && 'selected',
            check && 'check',
            isTarget && (pc ? 'capture' : 'dot'),
          ]
            .filter(Boolean)
            .join(' ')
          return (
            <button
              className={cls}
              type="button"
              data-square={sq}
              key={sq}
              aria-label={[
                sq,
                pc ? colorName(pc.color) + ' ' + names[pc.type] : 'empty',
                isTarget ? 'legal destination' : '',
              ]
                .join(' ')
                .trim()}
              aria-pressed={source === sq}
              onPointerDown={(e) => down(e, sq)}
              onClick={(e) => {
                if (e.detail === 0 && onMove) tap(sq)
              }}
            >
              {index % 8 === 0 && <small className="rank">{sq[1]}</small>}
              {index >= 56 && <small className="file">{sq[0]}</small>}
              {pc && drag?.from !== sq && <Piece color={pc.color} type={pc.type} className="piece" />}
            </button>
          )
        })}
        {drag && floating && (
          <div className="floating" style={{ left: drag.x, top: drag.y }}>
            <Piece type={floating.type} color={floating.color} />
          </div>
        )}
      </div>
      {promotion && (
        <Modal title="Promote your pawn" close={() => setPromotion(undefined)}>
          <div className="promotions">
            {(['q', 'r', 'b', 'n'] as const).map((type) => (
              <button
                type="button"
                key={type}
                aria-label={'Promote to ' + names[type]}
                onClick={() => {
                  setPromotion(undefined)
                  onMove?.(promotion + type)
                }}
              >
                <Piece type={type} color={turn} />
                {names[type]}
              </button>
            ))}
          </div>
        </Modal>
      )}
    </>
  )
}

function Player({ color, player, moves }: { color: Color; player?: Color; moves: Move[] }) {
  const bot = !!player && player !== color
  return (
    <div className="player">
      {player ? (
        <Avatar bot={bot} />
      ) : (
        <span className="side-avatar">
          <Piece color={color} type="k" />
        </span>
      )}
      <span className="player-name">{player ? (bot ? 'Losemaster' : 'You') : colorName(color)}</span>
      {bot && <span className="bot-tag">Bot</span>}
      <div className="captured">
        {moves
          .filter((m) => m.color === color && m.captured)
          .map((m, i) => (
            <Piece key={i} type={m.captured!} color={other(color)} />
          ))}
      </div>
    </div>
  )
}

const palettes = ['blood', 'iris', 'sage', 'sky', 'maple']
// The previous site saved Iris even if the player never opened the settings.
const previousBoard = read<string>('board', 'iris')
const initialBoard = previousBoard !== 'iris' && palettes.includes(previousBoard) ? previousBoard : 'blood'

export function Stage({
  game,
  view,
  setView,
  last,
  hint,
  onMove,
  player,
  history,
  status,
  children,
}: BoardProps & {
  setView: (c: Color) => void
  player?: Color
  history: Move[]
  status?: ReactNode
  children: ReactNode
}) {
  const [settings, setSettings] = useState(false)
  const [theme, setTheme] = useSaved('palette', initialBoard)
  const [coords, setCoords] = useSaved('coordinates', true)
  const [guide, setGuide] = useSaved('guide', true)
  return (
    <main className="stage">
      <section className={'table ' + theme + (!coords ? ' no-coords' : '') + (!guide ? ' no-guide' : '')}>
        <div className="player-strip">
          <Player color={other(view)} player={player} moves={history} />
          <div className="utilities">
            <IconButton label="Flip board" onClick={() => setView(other(view))}>
              <ArrowDownUp />
            </IconButton>
            <IconButton label="Board settings" onClick={() => setSettings(true)}>
              <SlidersHorizontal />
            </IconButton>
          </div>
        </div>
        <Chessboard
          key={game.fen() + view + !!onMove}
          game={game}
          view={view}
          onMove={onMove}
          last={last}
          hint={hint}
        />
        <div className="player-strip">
          <Player color={view} player={player} moves={history} />
          <div role="status" className="turn">
            {status ?? (
              <>
                <span className={'disc ' + game.turn()} />
                {colorName(game.turn())} to move
              </>
            )}
          </div>
        </div>
      </section>
      <aside>{children}</aside>
      {settings && (
        <Modal title="Board settings" close={() => setSettings(false)}>
          <p>Board color</p>
          <div className="swatches">
            {palettes.map((name) => (
              <button
                key={name}
                className={name}
                aria-pressed={theme === name}
                onClick={() => setTheme(name)}
              >
                <span />
                {name}
              </button>
            ))}
          </div>
          <label className="toggle">
            Show coordinates
            <input type="checkbox" checked={coords} onChange={() => setCoords(!coords)} />
          </label>
          <label className="toggle">
            Show legal moves
            <input type="checkbox" checked={guide} onChange={() => setGuide(!guide)} />
          </label>
        </Modal>
      )}
    </main>
  )
}

export function AnimateTurn({ text }: { text: string }) {
  return (
    <span className="thinking">
      <i />
      {text}
    </span>
  )
}
