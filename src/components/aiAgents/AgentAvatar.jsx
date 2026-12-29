// An AI agent's face: a tinted tile with a geometric mark and the agent's initial, made from a seed so that the same
// agent always looks the same. Nothing is stored or fetched; the colours are the theme's --avatar-* tokens.

const HUES = 8

const ring = (r) => `M${12 - r} 12a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`

// Drawn in a 24×24 box, as strokes.
const MARKS = [
  ring(7),
  `${ring(1.4).replace('M10.6', 'M6.6')} ${ring(1.4).replace('M10.6', 'M14.6')} M7 16 Q12 19 17 16`,
  'M12 4 L20 19 L4 19 Z',
  'M12 3 L21 12 L12 21 L3 12 Z',
  'M12 3 L20 7.5 L20 16.5 L12 21 L4 16.5 L4 7.5 Z',
  'M12 4 V20 M4 12 H20',
  'M8 4 V20 M16 4 V20 M4 8 H20 M4 16 H20',
  'M3 9 Q7.5 5 12 9 T21 9 M3 15 Q7.5 11 12 15 T21 15',
  'M4 6 L12 12 L20 6 M4 12 L12 18 L20 12',
  `${ring(4)} ${ring(8.5)}`,
  `${ring(2.5)} M3 12 C3 7 21 7 21 12 C21 17 3 17 3 12`,
  'M4 9 V4 H9 M15 4 H20 V9 M20 15 V20 H15 M9 20 H4 V15',
]

const SIZES = {
  sm: { box: 'w-5 h-5 rounded', text: 'text-[10px]' },
  md: { box: 'w-8 h-8 rounded-md', text: 'text-sm' },
  lg: { box: 'w-11 h-11 rounded-lg', text: 'text-lg' },
}

// FNV-1a: a small, even spread of a string over 32 bits.
function hash(text) {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

function avatarOf(seed, name) {
  const h = hash(String(seed ?? name ?? ''))
  const initial = String(name ?? '').match(/[\p{L}\p{N}]/u)?.[0]?.toUpperCase() ?? '?'
  return { hue: `var(--avatar-${(h % HUES) + 1})`, mark: MARKS[Math.floor(h / HUES) % MARKS.length], initial }
}

// `seed` is the agent's id once it has one, so that renaming it keeps its face; before that, its name.
export default function AgentAvatar({ seed, name, size = 'md', className = '' }) {
  const { hue, mark, initial } = avatarOf(seed, name)
  const { box, text } = SIZES[size] ?? SIZES.md
  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden border ${box} ${className}`}
      style={{
        color: hue,
        background: `color-mix(in srgb, ${hue} 16%, var(--surface))`,
        borderColor: `color-mix(in srgb, ${hue} 35%, transparent)`,
      }}
    >
      <svg viewBox="0 0 24 24" className="absolute inset-0 w-full h-full opacity-30" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d={mark} />
      </svg>
      <span className={`relative font-bold leading-none ${text}`}>{initial}</span>
    </span>
  )
}
