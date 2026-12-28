import type { Color, PieceSymbol } from 'chess.js'

export const names = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
export const colorName = (c: Color) => (c === 'w' ? 'White' : 'Black')
export const other = (c: Color) => (c === 'w' ? 'b' : 'w')

export function Piece({ type, color, className }: { type: PieceSymbol; color: Color; className?: string }) {
  const white = color === 'w'
  const ink = '#211f32',
    fill = white ? '#fffefa' : '#302e45'
  const line = white ? ink : '#eeebfa',
    shade = white ? '#dddbea' : '#211f32'
  const width = type === 'p' ? 15 : type === 'b' ? 18 : 20
  const base = (
    <g>
      <path
        d={`M${32 - width} 51q0-3.6 4-3.6h${2 * width - 8}q4 0 4 3.6l1.2 4q.3 2.5-2.5 2.5H${33.3 - width}q-2.8 0-2.5-2.5Z`}
      />
      <path d={`M${33 - width} 54.5h${2 * width - 2}`} stroke={shade} strokeWidth="3" />
      <path d={`M${37 - width} 47.5h${2 * width - 10}`} stroke={line} strokeWidth={white ? 2.7 : 1.8} />
    </g>
  )
  return (
    <svg
      aria-hidden="true"
      className={className}
      viewBox="0 0 64 64"
      fill={fill}
      stroke={ink}
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {type === 'p' && (
        <>
          <path d="M20 48c5-6 7-11 7-18a10.5 10.5 0 1 1 10 0c0 7 2 12 7 18Z" />
          <path stroke="none" fill={shade} d="M35 29q-1 10-5 17h11q-5-8-5-16a9 9 0 0 0 3-14q2 9-4 13Z" />
          <path d="M25.5 31q6.5 2 13 0" fill="none" stroke={line} strokeWidth="2.2" />
        </>
      )}
      {type === 'r' && (
        <>
          <path d="M15 48q6-6 6-11V26l-6-5V9h8v7h5V9h8v7h5V9h8v12l-6 5v11q0 5 6 11Z" />
          <path d="M36 25h5v12q0 5 5 9H35q2-4 2-9Z" fill={shade} stroke="none" />
          <path d="M20.5 25h23M20 40h24" fill="none" stroke={line} strokeWidth="2.2" />
        </>
      )}
      {type === 'n' && (
        <>
          <path d="M15 48c1-7 8-9 13-15l-1-3-8 5-6-1-2-6 9-12 5-2-1-8 9 5c14 1 21 15 18 37Z" />
          <path d="M33 13q15 2 17 24l-.5 9h-9c4-13 0-25-7.5-33" fill={shade} stroke="none" />
          <path
            d="M31 12c10 4 15 16 13 27M35 27c-1 10-13 10-15 19"
            stroke={line}
            strokeWidth="2.3"
            fill="none"
          />
          <path d="M27 30l4-3" fill="none" stroke={line} strokeWidth="2.4" />
          <circle cx="23.6" cy="20.4" r="1.9" fill={line} stroke="none" />
          <path d="m16 29 1-.8" stroke={line} strokeWidth="2.3" />
        </>
      )}
      {type === 'b' && (
        <>
          <circle cx="32" cy="9.2" r="4.2" />
          <path d="M16 48q8-6 8-12c-11-10-2-18 8-24 10 6 19 14 8 24q0 6 8 12Z" />
          <path d="M36 17q6 13-1 18l2 11h8q-6-4-6-11 9-8-3-18" fill={shade} stroke="none" />
          <path d="m39 17-9 11m-6 8h16m-17 5h18" fill="none" stroke={line} strokeWidth="2.4" />
        </>
      )}
      {type === 'q' && (
        <>
          <path d="M15 48q6-7 4-13l-9-16 12 9-2-15 8 13 4-17 4 17 8-13-2 15 12-9-9 16q-2 6 4 13Z" />
          <path d="M38 35h5q-1 5 3 11H35q3-6 3-11" fill={shade} stroke="none" />
          <path d="M19 35q13-4 26 0M19 40q13-3 26 0" stroke={line} strokeWidth="2.2" fill="none" />
          {[
            [10, 19],
            [20, 13],
            [32, 9],
            [44, 13],
            [54, 19],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="3.35" strokeWidth="2.4" />
          ))}
        </>
      )}
      {type === 'k' && (
        <>
          <path d="M32 4v16M26 9.5h12" fill="none" strokeWidth="4" />
          <path d="M15 48q7-9 3-15C5 19 19 11 28 20l4 5 4-5c9-9 23-1 10 13q-4 6 3 15Z" />
          <path d="M36 34q10-1 12-14 4 6-4 13-3 6 2 13H35q3-6 1-12" fill={shade} stroke="none" />
          <path d="M32 25v6m-13 4q13-4 26 0M20 40q12-3 24 0" stroke={line} strokeWidth="2.25" fill="none" />
        </>
      )}
      {base}
    </svg>
  )
}

export function Avatar({ bot }: { bot: boolean }) {
  if (bot) return <img className="avatar bot-face" src="/mark.svg" alt="" />
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden="true"
      className="avatar"
      fill="none"
      stroke="#170f1c"
      strokeLinejoin="round"
      strokeLinecap="round"
      strokeWidth="2.3"
    >
      <circle cx="24" cy="24" r="23" stroke="none" fill="#ffce8a" />
      <path d="M4 32Q9 6 24 3q15 3 20 29l-9 9H13Z" fill="#665669" />
      <path d="M10 31Q12 17 24 12q12 5 14 19l-14 9Z" fill="#211827" />
      <path d="M14 23l8 3q-6 5-8-3m20 0-8 3q6 5 8-3" fill="#ffdc93" stroke="none" />
      <path d="M5 29q19 11 38 0l-3 9-16 8-16-8Z" fill="#a42330" />
      <path d="M11 34q10 5 23 1" stroke="#ff7961" />
      <path d="m24 36 4 5-4 6-4-6Z" fill="#ffc16b" />
    </svg>
  )
}
