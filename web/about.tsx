import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess, DEFAULT_POSITION } from 'chess.js'
import { ChartNoAxesCombined, ChevronLeft, ChevronRight, CodeXml, Pause, Play, RotateCcw } from 'lucide-react'
import { Chessboard } from './board'
import { IconButton } from './shared'
import { benchmarks, openingWin } from './replay'
import type { Line } from './search'
import games from '../results/space-start/games.pgn?raw'
import './about.css'

const repo = 'https://github.com/imranbarbhuiya/losemaster'
const reports = repo + '/blob/main/results/'

export function About({ analyze }: { analyze: (line: Line) => void }) {
  const moves = useMemo(() => openingWin(games), [])
  const end = moves.length
  const finish = end - 12
  const replay = useRef<HTMLElement>(null)
  const [ply, setPly] = useState(end - 1)
  const [playing, setPlaying] = useState(false)
  const last = moves[ply - 1]
  const game = new Chess(last?.after ?? DEFAULT_POSITION)
  const notation = last ? Math.ceil(ply / 2) + (ply % 2 ? '. ' : '… ') + last.san : 'Start'
  const status =
    ply === end
      ? 'White wins'
      : game.turn() === 'w'
        ? 'White to move'
        : game.moves().length === 1
          ? 'Black has one move'
          : 'Black to move'

  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(
      () => {
        setPly(ply + 1)
        if (ply + 1 === end) setPlaying(false)
      },
      ply === end - 1 ? 1800 : 920,
    )
    return () => clearTimeout(timer)
  }, [ply, playing, end])

  function seek(to: number) {
    setPlaying(false)
    setPly(to)
  }

  return (
    <main className="about">
      <section className="story">
        <div className="story-text">
          <h1>
            How to win <em>by losing</em>
          </h1>
          <p>
            In misère chess, you win when your opponent checkmates you. They’re trying to do the same thing.
          </p>
          <p>
            Playing White against Fairy-Stockfish, Losemaster had two queens. On move 79 it quietly pushed a
            pawn to <strong>b3</strong>. Black’s king couldn’t move. Neither pawn could advance.
          </p>
          <p>
            For the sixth turn in a row, Black had just one legal move. This time it was{' '}
            <strong>hxg2#</strong>. Losemaster got checkmated and won.
          </p>
          <button
            className="primary"
            onClick={() => {
              replay.current?.scrollIntoView({ block: 'nearest' })
              setPly(finish)
              setPlaying(true)
            }}
          >
            <RotateCcw /> Replay the last six moves
          </button>
        </div>
        <figure className="replay blood" ref={replay} aria-label="Losemaster as White against Fairy-Stockfish">
          <div inert>
            <Chessboard game={game} view="w" last={last?.lan} />
          </div>
          <figcaption>
            <div className="row" aria-live="polite">
              <strong>{notation}</strong>
              <span>{status}</span>
            </div>
            <input
              type="range"
              min={0}
              max={end}
              value={ply}
              aria-label="Game position"
              aria-valuetext={notation}
              onChange={(e) => seek(e.currentTarget.valueAsNumber)}
            />
            <div className="row">
              <div className="utilities">
                <IconButton label="Previous move" disabled={!ply} onClick={() => seek(ply - 1)}>
                  <ChevronLeft />
                </IconButton>
                <IconButton
                  label={playing ? 'Pause replay' : 'Play replay'}
                  onClick={() => {
                    if (ply === end) setPly(0)
                    setPlaying(!playing)
                  }}
                >
                  {playing ? <Pause /> : <Play />}
                </IconButton>
                <IconButton label="Next move" disabled={ply === end} onClick={() => seek(ply + 1)}>
                  <ChevronRight />
                </IconButton>
              </div>
              <button
                className="link"
                onClick={() =>
                  analyze({ fen: DEFAULT_POSITION, moves: moves.slice(0, ply).map((m) => m.lan) })
                }
              >
                <ChartNoAxesCombined /> Analyze
              </button>
            </div>
          </figcaption>
        </figure>
      </section>

      <section className="record">
        <h2>Against Fairy-Stockfish</h2>
        <p>Each engine played both colors from every position. A win means Losemaster got checkmated.</p>
        <table>
          <thead>
            <tr>
              <th scope="col">Starting position</th>
              <th scope="col">Wins</th>
              <th scope="col">Draws</th>
              <th scope="col">Losses</th>
            </tr>
          </thead>
          <tbody>
            {benchmarks.map(({ setting, profile, nodes, score }) => (
              <tr key={setting}>
                <th scope="row">
                  {setting}
                  <small>
                    {profile} · {nodes.toLocaleString('en-US')} nodes per move
                  </small>
                </th>
                {score.map((value, i) => (
                  <td key={i}>{value}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          We picked <a href={reports + 'space.md'}>Space</a> after testing 36 settings on the initial board.
          It won as White and drew as Black there, but struggled in other openings.{' '}
          <a href={reports + 'losemaster.md#independent-opening-test'}>Lock</a> was an earlier build tested on
          fresh openings.
        </p>
      </section>

      <section className="inside">
        <h2>Inside Losemaster</h2>
        <p>
          The engine is written in <a href="https://blood-lang.org/">Blood</a> and runs in your browser as
          WebAssembly. It looks for ways to block its own escape squares and leave its opponent only moves
          that give mate. On Hard, Space searches up to 50,000 positions per turn.
        </p>
        <p>
          Your moves and puzzle progress stay on this device. Cloudflare Web Analytics measures visits and
          page performance.
        </p>
        <a className="source" href={repo}>
          <CodeXml /> Source code and match records
        </a>
      </section>
    </main>
  )
}
