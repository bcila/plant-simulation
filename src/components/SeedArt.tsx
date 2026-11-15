import type { PlantId } from '../data/plants'

/** Tohum kartları için sevimli, yapay zekâ destekli vektör illüstrasyonlar. */
export function SeedArt({ id }: { id: PlantId }) {
  return (
    <svg viewBox="0 0 160 120" className="seed-art" aria-hidden="true">
      <defs>
        <linearGradient id={`soil-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7c5638" />
          <stop offset="100%" stopColor="#4a3221" />
        </linearGradient>
        <linearGradient id={`bean-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#d0875a" />
          <stop offset="100%" stopColor="#9b5738" />
        </linearGradient>
        <linearGradient id={`sun-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#5f5044" />
          <stop offset="100%" stopColor="#332a23" />
        </linearGradient>
        <linearGradient id={`tom-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff4d6" />
          <stop offset="100%" stopColor="#dcc79a" />
        </linearGradient>
      </defs>

      <ellipse cx="80" cy="101" rx="55" ry="13" fill="rgba(60,90,50,0.12)" />
      <path
        d="M28 88c0-9 23-16 52-16s52 7 52 16v9c0 9-23 16-52 16s-52-7-52-16z"
        fill={`url(#soil-${id})`}
      />
      <path
        d="M34 86c6-6 25-10 46-10s40 4 46 10c-8 5-26 8-46 8s-38-3-46-8z"
        fill="#8a6742"
        opacity=".55"
      />

      {id === 'bean' && (
        <g>
          <path
            d="M121 84c8-13 4-24-4-25-8-1-12 9-7 18 3 6 2 8-1 9z"
            fill="#6db84f"
          />
          <path d="M80 52c14 0 24 7 24 17s-10 17-24 17-24-7-24-17 10-17 24-17z" fill={`url(#bean-${id})`} />
          <path d="M62 60c5-5 12-7 18-7" stroke="#e9b189" strokeWidth="4" strokeLinecap="round" fill="none" opacity=".7" />
          <ellipse cx="72" cy="80" rx="7" ry="4" fill="#f5dcc4" opacity=".75" />
        </g>
      )}

      {id === 'sunflower' && (
        <g>
          <path d="M117 85c7-10 5-20-2-21-7-1-11 8-7 15 2 5 2 6 0 6z" fill="#6db84f" />
          <path d="M80 38c8 0 13 9 13 23s-5 25-13 25-13-11-13-25 5-23 13-23z" fill={`url(#sun-${id})`} />
          <path d="M80 40c2 8 2 36 0 44" stroke="#efe1c4" strokeWidth="3.5" strokeLinecap="round" opacity=".8" />
          <path d="M73 44c-1 8-1 30 1 38" stroke="#efe1c4" strokeWidth="2" strokeLinecap="round" opacity=".5" />
        </g>
      )}

      {id === 'tomato' && (
        <g>
          <path d="M80 46v20" stroke="#63a94c" strokeWidth="4" strokeLinecap="round" />
          <path d="M80 54c-9-2-16-9-17-17 10-1 16 5 17 13z" fill="#75c25a" />
          <path d="M80 54c9-2 16-9 17-17-10-1-16 5-17 13z" fill="#8bd06c" />
          {[
            [62, 80],
            [78, 84],
            [94, 79],
          ].map(([x, y], i) => (
            <ellipse key={i} cx={x} cy={y} rx="8" ry="5.5" fill={`url(#tom-${id})`} transform={`rotate(${i * 15 - 15} ${x} ${y})`} />
          ))}
        </g>
      )}
    </svg>
  )
}
