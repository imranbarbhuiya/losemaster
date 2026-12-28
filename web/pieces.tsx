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
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden="true"
      className="avatar"
      fill="none"
      stroke="#262238"
      strokeLinejoin="round"
      strokeLinecap="round"
      strokeWidth="2.3"
    >
      <rect width="48" height="48" rx="14" stroke="none" fill={bot ? '#dcd3ff' : '#ffdea5'} />
      {bot ? (
        <>
          <path d="M24 14V9" />
          <circle cx="24" cy="8" r="2.6" fill="#faca58" />
          <rect x="5.5" y="22" rx="3" width="37" height="9" fill="#8971e0" />
          <rect x="9.5" y="14" rx="9" width="29" height="24" fill="#fff" />
          <rect x="13" y="19" rx="6" width="22" height="13" fill="#29243e" />
          <path d="M19 24v3M29 24v3" stroke="#cfbdff" strokeWidth="3" />
        </>
      ) : (
        <>
          <path d="M11 46q2-12 13-12t13 12" fill="#9976ec" />
          <path d="M11 20c-6-2-6 9 1 9 3 12 22 11 24 0 7 0 7-11 1-9a13 13 0 0 0-26 0" fill="#ffbf7f" />
          <path d="M11 23C2 16 9 8 16 10 21 1 30 9 33 8c7-1 9 10 3 14l-4-7q-10 5-16 2Z" fill="#342d47" />
          <path d="M19 23v2M29 23v2m-8 5q3 3 6 0" />
        </>
      )}
    </svg>
  )
}
