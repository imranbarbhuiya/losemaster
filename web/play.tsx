import { useEffect, useMemo, useState } from 'react'
import { DEFAULT_POSITION, type Color } from 'chess.js'
import { ChartNoAxesColumn, Download, Flag, Lightbulb, RotateCcw, Swords, Undo2 } from 'lucide-react'
import { Piece, colorName, other } from './pieces'
import { AnimateTurn, Stage } from './board'
import { asPgn, fromMoves, resultOf } from './rules'
import { useSearch, type Line } from './search'
import { IconButton, History, Level, Modal, downloadPgn } from './shared'

export type Match = Line & { player: Color; nodes: number; resigned?: Color }
type Props = {
  match: Match | null
  setMatch: (m: Match | null) => void
  analyze: (line: Line) => void
}

function Setup({
  side,
  choose,
  nodes,
  change,
  start,
}: {
  side: string
  choose: (side: Color | 'random') => void
  nodes: number
  change: (nodes: number) => void
  start: () => void
}) {
  return (
    <div className="panel setup">
      <div className="duel">
        <img src="/mascot.svg" alt="" draggable="false" />
      </div>
      <div className="options">
        <div className="intro">
          <h1>Misère chess</h1>
          <p>Get checkmated to win.</p>
        </div>
        <fieldset>
          <legend>Play as</legend>
          <div className="sides">
            {(['w', 'random', 'b'] as const).map((c) => (
              <button type="button" key={c} aria-pressed={side === c} onClick={() => choose(c)}>
                {c === 'random' ? (
                  <span className="split">
                    <Piece type="k" color="w" />
                    <Piece type="k" color="b" />
                  </span>
                ) : (
                  <Piece type="k" color={c} />
                )}
                {c === 'random' ? 'Random' : colorName(c)}
              </button>
            ))}
          </div>
        </fieldset>
        <Level nodes={nodes} change={change} />
        <button className="primary start" onClick={start}>
          <Swords />
          Start game
        </button>
      </div>
    </div>
  )
}

export function PlayGame({ match, setMatch, analyze }: Props) {
  const [view, setView] = useState<Color>(match?.player ?? 'w')
  const [side, setSide] = useState<Color | 'random'>(view)
  const [nodes, setNodes] = useState(match?.nodes ?? 50000)
  const [cursor, setCursor] = useState<number | null>(null)
  const [modal, setModal] = useState<'new' | 'resign' | null>(null)
  const [hint, setHint] = useState(false)
  const live = useMemo(() => fromMoves(match?.fen ?? DEFAULT_POSITION, match?.moves ?? []), [match])
  const history = useMemo(() => live.history({ verbose: true }), [live])
  const index = cursor ?? history.length
  const review = index !== history.length
  const shown = useMemo(
    () => (review ? fromMoves(match!.fen, match!.moves.slice(0, index)) : live),
    [match, index, review, live],
  )
  const result = match?.resigned ? { winner: other(match.resigned), reason: 'Resignation' } : resultOf(live)
  const player = match?.player ?? (side === 'b' ? 'b' : 'w')
  const thinking = !!match && !result && live.turn() !== player
  const search = useSearch(
    match && (thinking || hint) && !result
      ? { fen: match.fen, moves: match.moves, nodes: match.nodes, profile: 'Space' }
      : null,
    live.fen(),
  )
  useEffect(() => {
    if (!thinking || !search.reply || !match) return
    const move = search.reply.bestmove
    const timer = setTimeout(() => setMatch({ ...match, moves: [...match.moves, move] }), 270)
    return () => clearTimeout(timer)
  }, [thinking, search.reply, match, setMatch])

  function start(first?: string) {
    const color = side === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : side
    setView(color)
    setMatch({ player: color, nodes, fen: DEFAULT_POSITION, moves: first ? [first] : [] })
  }
  function change(m: Match | null) {
    setCursor(null)
    setHint(false)
    setModal(null)
    setMatch(m)
  }
  function newGame() {
    change(null)
    setView(side === 'b' ? 'b' : 'w')
  }
  const undo = history.length - (thinking ? 1 : 2)
  const myTurn = (!match ? side === 'w' : !thinking) && !result && !review
  const headline = result
    ? result.winner
      ? result.winner === player
        ? 'You win!'
        : 'Losemaster wins'
      : 'Draw'
    : thinking
      ? 'Losemaster is thinking'
      : 'Your turn'
  const summary =
    result?.reason === 'Checkmate'
      ? colorName(live.turn()) + ' received checkmate.'
      : result?.reason === 'Resignation'
        ? 'You resigned.'
        : result?.reason
  return (
    <Stage
      game={shown}
      view={view}
      setView={setView}
      player={player}
      history={history.slice(0, index)}
      last={match?.moves[index - 1]}
      hint={hint && !review ? search.reply?.bestmove : undefined}
      status={
        review ? (
          'Reviewing'
        ) : result ? (
          headline
        ) : thinking && !search.error ? (
          <AnimateTurn text="Thinking" />
        ) : undefined
      }
      onMove={
        myTurn
          ? (uci) => (match ? change({ ...match, moves: [...match.moves, uci] }) : start(uci))
          : undefined
      }
    >
      {!match ? (
        <Setup
          side={side}
          choose={(c) => {
            setSide(c)
            setView(c === 'b' ? 'b' : 'w')
          }}
          nodes={nodes}
          change={setNodes}
          start={() => start()}
        />
      ) : (
        <div className="panel game-panel">
          <div className="game-state" aria-live="polite">
            <h2>{review ? 'Review moves' : search.error && thinking ? 'Search paused' : headline}</h2>
            <p>
              {review
                ? 'Move through the game with the arrows below.'
                : (summary ??
                  (live.inCheck()
                    ? colorName(live.turn()) + ' must escape check.'
                    : colorName(player) +
                      ' against Space · ' +
                      match.nodes.toLocaleString('en-US') +
                      ' nodes'))}
            </p>
          </div>
          <History
            moves={history}
            cursor={index}
            seek={(i) => {
              setHint(false)
              setCursor(i === history.length ? null : i)
            }}
            extra={
              <>
                <IconButton
                  label="Analyze position"
                  onClick={() => analyze({ fen: match.fen, moves: match.moves.slice(0, index) })}
                >
                  <ChartNoAxesColumn />
                </IconButton>
                <IconButton
                  label="Download PGN"
                  onClick={() =>
                    downloadPgn(
                      asPgn(
                        live,
                        player === 'w' ? 'You' : 'Losemaster',
                        player === 'b' ? 'You' : 'Losemaster',
                        match.resigned,
                      ),
                    )
                  }
                >
                  <Download />
                </IconButton>
              </>
            }
          />
          {search.error && (
            <p className="error" role="alert">
              {search.error} <button onClick={search.retry}>Retry</button>
            </p>
          )}
          {hint && !search.error && (
            <p className="notice" role="status">
              {search.reply ? 'Try ' + search.reply.san : 'Looking for a move…'}
            </p>
          )}
          {review ? (
            <button className="primary" onClick={() => setCursor(null)}>
              Return to game
            </button>
          ) : result ? (
            <>
              <button className="primary" onClick={newGame}>
                <Swords />
                New game
              </button>
              <button
                className="secondary"
                onClick={() => {
                  setView(player)
                  change({ fen: match.fen, moves: [], player, nodes })
                }}
              >
                <RotateCcw />
                Rematch
              </button>
            </>
          ) : (
            <>
              <div className="pair">
                <button
                  className="secondary"
                  disabled={undo < 0}
                  onClick={() => change({ ...match, moves: match.moves.slice(0, undo) })}
                >
                  <Undo2 />
                  Take back
                </button>
                <button
                  className="secondary"
                  disabled={thinking}
                  aria-pressed={hint}
                  onClick={() => setHint(!hint)}
                >
                  <Lightbulb />
                  {hint ? 'Hide hint' : 'Hint'}
                </button>
              </div>
              <button className="primary" onClick={() => (history.length ? setModal('new') : newGame())}>
                <Swords />
                New game
              </button>
              <button className="plain" onClick={() => setModal('resign')}>
                <Flag />
                Resign
              </button>
            </>
          )}
        </div>
      )}
      {modal && (
        <Modal
          title={modal === 'new' ? 'Start a new game?' : 'Resign this game?'}
          close={() => setModal(null)}
        >
          <p>
            {modal === 'new'
              ? 'Your current game will be cleared.'
              : 'Resigning gives Losemaster the win. To win yourself, you need to get checkmated.'}
          </p>
          <div className="pair">
            <button className="secondary" onClick={() => setModal(null)}>
              Keep playing
            </button>
            <button
              className="primary"
              onClick={() => (modal === 'new' ? newGame() : change({ ...match!, resigned: player }))}
            >
              {modal === 'new' ? 'New game' : 'Resign'}
            </button>
          </div>
        </Modal>
      )}
    </Stage>
  )
}
