export function IndiaFlag({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 60 40"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      aria-label="India flag"
      role="img"
    >
      <rect width="60" height="40" fill="#fff" />
      <rect width="60" height="13.33" y="0" fill="#ff9933" />
      <rect width="60" height="13.33" y="26.67" fill="#138808" />
      <g transform="translate(30 20)">
        <circle r="5.4" fill="none" stroke="#0a3a8c" strokeWidth="1.1" />
        <circle r="0.9" fill="#0a3a8c" />
        {Array.from({ length: 24 }).map((_, i) => (
          <line
            key={i}
            x1="0"
            y1="0"
            x2="0"
            y2="-5.4"
            stroke="#0a3a8c"
            strokeWidth="0.35"
            transform={`rotate(${i * 15})`}
          />
        ))}
      </g>
    </svg>
  )
}

export function NewZealandFlag({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 60 40"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      aria-label="New Zealand flag"
      role="img"
    >
      <rect width="60" height="40" fill="#00247d" />
      {/* Union Jack canton */}
      <g>
        <rect width="30" height="20" fill="#00247d" />
        <path d="M0,0 L30,20 M30,0 L0,20" stroke="#fff" strokeWidth="3" />
        <path d="M0,0 L30,20 M30,0 L0,20" stroke="#cf142b" strokeWidth="1.3" />
        <path d="M15,0 V20 M0,10 H30" stroke="#fff" strokeWidth="5" />
        <path d="M15,0 V20 M0,10 H30" stroke="#cf142b" strokeWidth="2.6" />
      </g>
      {/* Southern Cross stars */}
      {[
        { x: 45, y: 9, r: 2.6 },
        { x: 51, y: 20, r: 2.2 },
        { x: 40, y: 24, r: 2.6 },
        { x: 46, y: 32, r: 2.9 },
      ].map((s, i) => (
        <Star key={i} cx={s.x} cy={s.y} r={s.r} />
      ))}
    </svg>
  )
}

function Star({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  const points = Array.from({ length: 10 }).map((_, i) => {
    const radius = i % 2 === 0 ? r : r * 0.42
    const angle = (Math.PI / 5) * i - Math.PI / 2
    return `${cx + radius * Math.cos(angle)},${cy + radius * Math.sin(angle)}`
  })
  return <polygon points={points.join(' ')} fill="#cf142b" stroke="#fff" strokeWidth="0.5" />
}
