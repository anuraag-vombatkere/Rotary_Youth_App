export function RotaryLogo({ className }: { className?: string }) {
  const teeth = Array.from({ length: 24 }, (_, i) => i * 15)
  const spokes = Array.from({ length: 6 }, (_, i) => i * 60)

  return (
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" className={className}>
      {/* Gear teeth */}
      {teeth.map((angle) => (
        <rect
          key={angle}
          x="48.5" y="1"
          width="3" height="9"
          fill="currentColor"
          transform={`rotate(${angle}, 50, 50)`}
        />
      ))}

      {/* Outer gear ring */}
      <circle cx="50" cy="50" r="35" fill="none" stroke="currentColor" strokeWidth="12" />

      {/* Spokes */}
      {spokes.map((angle) => (
        <rect
          key={angle}
          x="48.5" y="21"
          width="3" height="19"
          fill="currentColor"
          transform={`rotate(${angle}, 50, 50)`}
        />
      ))}

      {/* Center hub */}
      <circle cx="50" cy="50" r="11" fill="currentColor" />
      <circle cx="50" cy="50" r="5.5" fill="white" fillOpacity="0.25" />
    </svg>
  )
}
