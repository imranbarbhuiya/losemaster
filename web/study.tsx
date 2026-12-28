import { useEffect, useMemo, useState } from 'react'
import { Chess, DEFAULT_POSITION, type Color, type PieceSymbol } from 'chess.js'
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Lightbulb,
  Puzzle,
  RotateCcw,
  Swords,
} from 'lucide-react'
import { Stage } from './board'
import { puzzleReply, finishers, asPgn, fromMoves, resultOf, validatePosition } from './rules'
import { colorName, names } from './pieces'
import { useSearch, type Profile, type Line } from './search'
import { History, IconButton, Modal, downloadPgn, useSaved } from './shared'
import tactics from '../tests/tactics.txt?raw'

export const puzzles = tactics
  .trim()
  .split(/\r?\n/)
  .filter((row) => row && !row.startsWith('#'))
  .map((row) => {
    const [name, fen, key] = row.split(' | ')
    return { name: name.slice(3), fen, key }
  })
export function Puzzles() {
  const [index, choose] = useSaved('puzzle', 0)
  const [solved, setSolved] = useSaved<number[]>('solved', [])
  const [list, setList] = useState(false)
  const puzzle = puzzles[index]
  const side = puzzle.fen.split(' ')[1] as Color
  const [view, setView] = useState(side)
  const [moves, setMoves] = useState<string[]>([])
  const [feedback, setFeedback] = useState('')
  const [hint, setHint] = useState(false)
  const game = useMemo(() => fromMoves(puzzle.fen, moves), [puzzle, moves])
  const finished = game.isCheckmate()

  function select(n: number) {
    choose(n)
    setView(puzzles[n].fen.split(' ')[1] as Color)
    setFeedback('')
    setMoves([])
    setHint(false)
    setList(false)
  }
  function solve(uci: string) {
    if (moves.length === 0 ? uci !== puzzle.key : !finishers(game).includes(uci)) {
      setFeedback('That move leaves an escape. Try again.')
      return
    }
    const pos = new Chess(game.fen())
    pos.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    const response = puzzleReply(pos)
    pos.move(response)
    setHint(false)
    setFeedback('Good move! Find the finish.')
    setMoves([...moves, uci, response.lan])
    if (pos.isCheckmate() && !solved.includes(index)) setSolved([...solved, index])
  }
  const help = hint ? (moves.length ? finishers(game)[0] : puzzle.key) : undefined
  return (
    <Stage
      history={game.history({ verbose: true })}
      view={view}
      setView={setView}
      game={game}
      last={moves.at(-1)}
      status={finished ? 'Solved' : undefined}
      hint={help}
      onMove={finished ? undefined : solve}
    >
      <div className="panel study puzzles">
        <div className="row">
          <h3>
            <Puzzle />
            Puzzles
          </h3>
          <button className="link" onClick={() => setList(true)}>
            {solved.length} / {puzzles.length} solved
          </button>
        </div>
        <progress value={solved.length} max={puzzles.length} aria-label="Puzzles solved" />
        <div className="puzzle-heading">
          <p>
            Puzzle {index + 1} of {puzzles.length}
          </p>
          <h1>{puzzle.name}</h1>
          <p>Force {colorName(side === 'w' ? 'b' : 'w')} to checkmate you in two moves.</p>
        </div>
        <p className={'notice ' + (finished ? 'success' : '')} role="status">
          {finished
            ? 'Solved! You received checkmate.'
            : help
              ? 'Try moving from ' +
                help.slice(0, 2) +
                ' to ' +
                help.slice(2, 4) +
                (help[4] ? ' and promote to a ' + names[help[4] as PieceSymbol] + '.' : '.')
              : feedback || colorName(side) + ' plays first.'}
        </p>
        <div className="variation">
          {game.history().map((san, i) => (
            <span key={i}>{san}</span>
          ))}
        </div>
        {finished ? (
          <button className="primary" onClick={() => select((index + 1) % puzzles.length)}>
            Next puzzle
            <ArrowRight />
          </button>
        ) : (
          <button className="primary" onClick={() => setHint(!hint)}>
            <Lightbulb />
            {hint ? 'Hide hint' : 'Show hint'}
          </button>
        )}
        <div className="pair">
          <button className="secondary" onClick={() => select(index)}>
            <RotateCcw />
            Restart
          </button>
          <button className="secondary" onClick={() => setList(true)}>
            All puzzles
          </button>
        </div>
        <div className="row">
          <IconButton label="Previous puzzle" onClick={() => select(index - 1)} disabled={index === 0}>
            <ChevronLeft />
          </IconButton>
          <span>
            {index + 1} / {puzzles.length}
          </span>
          <IconButton
            label="Next puzzle"
            onClick={() => select(index + 1)}
            disabled={index === puzzles.length - 1}
          >
            <ChevronRight />
          </IconButton>
        </div>
      </div>
      {list && (
        <Modal title="Choose a puzzle" close={() => setList(false)}>
          <div className="puzzle-list">
            {puzzles.map(({ name }, i) => (
              <button key={i} aria-current={i === index ? 'step' : undefined} onClick={() => select(i)}>
                {i + 1}. {name}
                {solved.includes(i) && <Check aria-label="Solved" />}
              </button>
            ))}
          </div>
        </Modal>
      )}
    </Stage>
  )
}

export function Analysis({ start, play }: { start: Line; play: (line: Line) => void }) {
  const [line, set] = useState(start)
  const [index, seek] = useState(start.moves.length)
  const [view, setView] = useState<Color>('w')
  const [edit, showEdit] = useState(false)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [copied, copy] = useState('')
  const [nodes, setNodes] = useState(50000)
  const [profile, setProfile] = useState<Profile>('Space')
  const all = useMemo(() => fromMoves(line.fen, line.moves), [line])
  const game = useMemo(
    () => (index === line.moves.length ? all : fromMoves(line.fen, line.moves.slice(0, index))),
    [index, all, line],
  )
  const history = useMemo(() => all.history({ verbose: true }), [all])
  const current = { fen: line.fen, moves: line.moves.slice(0, index) }
  const end = resultOf(game)
  const search = useSearch(end ? null : { ...current, nodes, profile }, game.fen())
  const answer = search.reply
  useEffect(() => {
    if (copied) {
      const timer = setTimeout(() => copy(''), 1800)
      return () => clearTimeout(timer)
    }
  }, [copied])
  function move(uci: string) {
    set({ fen: line.fen, moves: [...current.moves, uci] })
    seek(index + 1)
  }
  function load(fen: string) {
    try {
      set({ fen: validatePosition(fen), moves: [] })
      seek(0)
      showEdit(false)
    } catch (err) {
      setError((err as Error).message)
    }
  }
  function open() {
    setError('')
    setDraft(game.fen())
    showEdit(true)
  }
  return (
    <Stage
      view={view}
      setView={setView}
      game={game}
      history={history.slice(0, index)}
      last={current.moves.at(-1)}
      status={end?.reason}
      onMove={end ? undefined : move}
      hint={answer?.bestmove}
    >
      <div className="panel study analysis">
        <div className="row">
          <h2>Analysis</h2>
          <button className="link" onClick={open}>
            Load FEN
          </button>
        </div>
        <div className="pair">
          <label className="field">
            Profile
            <select
              className="control"
              value={profile}
              onChange={(e) => setProfile(e.target.value as Profile)}
            >
              {['Space', 'DeepSearch', 'Classic'].map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Nodes
            <select className="control" value={nodes} onChange={(e) => setNodes(Number(e.target.value))}>
              {[1000, 10000, 50000, 100000, 250000].map((n) => (
                <option key={n} value={n}>
                  {n.toLocaleString('en-US')}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="suggestion" aria-live="polite">
          {end ? (
            <>
              <strong>{end.winner ? colorName(end.winner) + ' wins' : 'Draw'}</strong>
              <p>{end.reason}</p>
            </>
          ) : search.error ? (
            <p className="error">
              {search.error} <button onClick={search.retry}>Retry</button>
            </p>
          ) : answer ? (
            <>
              <div className="row">
                <strong>
                  Best move <b>{answer.san}</b>
                </strong>
                <button className="link" onClick={() => move(answer.bestmove)}>
                  Play move
                </button>
              </div>
              <p>
                Depth {answer.depth} · {answer.nodes.toLocaleString('en-US')} nodes
              </p>
              <p>
                {answer.mate
                  ? (answer.score > 0 ? colorName(game.turn()) : colorName(game.turn() === 'w' ? 'b' : 'w')) +
                    ' has selfmate in ' +
                    Math.abs(answer.score)
                  : 'Score ' +
                    (answer.score > 0 ? '+' : '') +
                    answer.score +
                    ' for ' +
                    colorName(game.turn())}
              </p>
            </>
          ) : (
            <strong>Analyzing…</strong>
          )}
        </div>
        <History
          moves={history}
          cursor={index}
          seek={seek}
          extra={
            <>
              <IconButton
                label="Copy FEN"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(game.fen())
                    copy('FEN copied')
                  } catch {
                    open()
                  }
                }}
              >
                {copied ? <Check /> : <Copy />}
              </IconButton>
              <IconButton label="Download PGN" onClick={() => downloadPgn(asPgn(all, 'White', 'Black'))}>
                <Download />
              </IconButton>
              <IconButton label="Reset position" onClick={() => load(DEFAULT_POSITION)}>
                <RotateCcw />
              </IconButton>
            </>
          }
        />
        <button className="primary" disabled={!!end} onClick={() => play(current)}>
          <Swords />
          Play from here
        </button>
      </div>
      {edit && (
        <Modal title="Load position" close={() => showEdit(false)}>
          <label className="field">
            FEN
            <textarea
              rows={4}
              autoFocus
              spellCheck={false}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value)
                setError('')
              }}
            />
          </label>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <div className="examples">
            <button className="link" onClick={() => setDraft(DEFAULT_POSITION)}>
              Starting position
            </button>
            <button className="link" onClick={() => setDraft('8/8/4P3/P7/4Q2p/2B2P1P/7K/5kNR w - - 1 61')}>
              Selfmate in two
            </button>
          </div>
          <button className="primary" onClick={() => load(draft)}>
            Load position
          </button>
        </Modal>
      )}
    </Stage>
  )
}
