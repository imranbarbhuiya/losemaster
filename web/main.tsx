import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import { DEFAULT_POSITION } from 'chess.js'
import { MarkGithubIcon } from '@primer/octicons-react/MarkGithubIcon'
import { BookOpen, ChartNoAxesCombined, CodeXml, Info, Moon, Puzzle, Sun, Swords } from 'lucide-react'
import { About } from './about'
import { PlayGame, type Match } from './play'
import { Analysis, Puzzles } from './study'
import { fromMoves } from './rules'
import { IconButton, Modal, levels, read, repo, useSaved } from './shared'
import type { Line } from './search'
import './styles.css'

const nav = [
  { id: 'play', label: 'Play', icon: Swords },
  { id: 'puzzles', label: 'Puzzles', icon: Puzzle },
  { id: 'analysis', label: 'Analysis', icon: ChartNoAxesCombined },
  { id: 'about', label: 'About', icon: Info },
]
function current() {
  return nav.find((item) => '#' + item.id === location.hash)?.id ?? 'play'
}

function resume(): Match | null {
  try {
    const m: Match | null = read('session', null)
    if (!m || !levels.some((l) => l.nodes === m.nodes) || !['w', 'b'].includes(m.player)) return null
    fromMoves(m.fen, m.moves)
    return m
  } catch {
    return null
  }
}
function Site() {
  const [tab, setTab] = useState(current)
  const [dark, toggle] = useSaved('night', true)
  const [rules, showRules] = useState(false)
  const [match, setMatch] = useState(resume)
  const [analysis, inspect] = useState<Line>({ fen: DEFAULT_POSITION, moves: [] })
  const [replace, confirm] = useState<Line>()
  useEffect(() => {
    document.title =
      tab === 'play'
        ? 'Losemaster – Misère chess'
        : nav.find((item) => item.id === tab)!.label + ' – Losemaster'
  }, [tab])
  useEffect(() => {
    const change = () => {
      setTab(current())
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  useEffect(() => {
    try {
      localStorage.setItem('lm.session', JSON.stringify(match))
    } catch {
      /* Storage is optional. */
    }
  }, [match])
  useEffect(() => {
    document.documentElement.dataset.mode = dark ? 'dark' : 'light'
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#180f17' : '#fffaf1')
  }, [dark])
  function analyze(line: Line) {
    inspect(line)
    location.hash = 'analysis'
  }
  function play(line: Line) {
    const player = fromMoves(line.fen, line.moves).turn()
    setMatch({ ...line, player, nodes: 50000 })
    confirm(undefined)
    location.hash = 'play'
  }
  return (
    <>
      <header>
        <div className="top">
          <a className="brand" href="#play">
            <img src="/mark.svg" alt="" />
            Losemaster
          </a>
          <nav aria-label="Main">
            {nav.map(({ id, label, icon: Icon }) => (
              <a href={'#' + id} key={id} aria-current={tab === id ? 'page' : undefined}>
                <Icon />
                {label}
              </a>
            ))}
          </nav>
          <div className="header-tools">
            <button className="help" onClick={() => showRules(true)} aria-label="How to play">
              <BookOpen />
              <span>How to play</span>
            </button>
            <a
              className="github-star"
              href={repo}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Star us on GitHub"
              title="Star us on GitHub"
            >
              <MarkGithubIcon size={19} aria-hidden="true" />
              <span>
                Star<span className="star-detail"> us on GitHub</span>
              </span>
            </a>
            <div className="divider" />
            <IconButton
              label={'Switch to ' + (dark ? 'light' : 'dark') + ' mode'}
              onClick={() => toggle(!dark)}
            >
              {dark ? <Sun /> : <Moon />}
            </IconButton>
          </div>
        </div>
      </header>
      {tab === 'play' ? (
        <PlayGame match={match} setMatch={setMatch} analyze={analyze} />
      ) : tab === 'puzzles' ? (
        <Puzzles />
      ) : tab === 'about' ? (
        <About analyze={analyze} />
      ) : (
        <Analysis start={analysis} play={(line) => (match ? confirm(line) : play(line))} />
      )}
      {rules && (
        <Modal title="How to play" close={() => showRules(false)}>
          <div className="help-text">
            <h3>Get checkmated to win</h3>
            <p>
              Both players want to be checkmated. Give checkmate to your opponent and you lose. A stalemate is
              a draw.
            </p>
            <h3>Normal chess moves still apply</h3>
            <p>
              You must escape check if you can. You can’t move your king into danger or ignore a check.
              Captures are optional.
            </p>
            <h3>Make them do it</h3>
            <p>
              Try blocking your king’s escape squares, then leave the opponent a single legal move that gives
              mate.
            </p>
            <p>
              Threefold repetition, 50 moves without a pawn move or capture, and insufficient material are
              draws. Resigning loses.
            </p>
            <p>
              Tap a piece and a destination or drag to move. Games run in this browser and a game in progress
              is saved on this device.
            </p>
          </div>
          <a
            className="source"
            href={repo}
            rel="noopener noreferrer"
            target="_blank"
          >
            <CodeXml />
            Source code on GitHub
          </a>
          <button className="primary" onClick={() => showRules(false)}>
            Got it
          </button>
        </Modal>
      )}
      {replace && (
        <Modal title="Replace your game?" close={() => confirm(undefined)}>
          <p>Start a game as the side to move in this position. Your previous game will be cleared.</p>
          <div className="pair">
            <button className="secondary" onClick={() => confirm(undefined)}>
              Cancel
            </button>
            <button className="primary" onClick={() => play(replace)}>
              Play from here
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}

createRoot(document.getElementById('root')!).render(<Site />)
