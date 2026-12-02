import { useEffect, useRef, useState } from 'react'
import { Check, Disc3, ListPlus } from 'lucide-react'
import { enqueueMany } from '../store'
import type { DeckId } from '../types'
import { DECK_ACCENT } from './waveforms'

/** デッキの印：プラッターのアイコン + モノスペースの文字。再生中は回る */
export function DeckMark({
  deck,
  spinning = false,
  size = 14,
  showLetter = true,
}: {
  deck: DeckId
  spinning?: boolean
  size?: number
  showLetter?: boolean
}) {
  const accent = DECK_ACCENT[deck]
  return (
    <span className="inline-flex shrink-0 items-center gap-1" style={{ color: accent }}>
      <Disc3
        size={size}
        strokeWidth={1.75}
        className={spinning ? 'animate-spin' : undefined}
        style={spinning ? { animationDuration: '1.8s' } : undefined}
      />
      {showLetter ? (
        <span className="font-mono font-bold leading-none" style={{ fontSize: Math.round(size * 0.78) }}>
          {deck}
        </span>
      ) : null}
    </span>
  )
}

/** デッキのキューへ追加するボタン。押すと一瞬チェックに変わってデッキの色で光る */
export function AddToDeckButton({
  deck,
  trackIds,
  label,
  disabled = false,
}: {
  deck: DeckId
  trackIds: string[]
  label: string
  disabled?: boolean
}) {
  const accent = DECK_ACCENT[deck]
  const [flash, setFlash] = useState(0)
  const timer = useRef<number | null>(null)
  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current)
  }, [])

  const done = flash > 0
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={() => {
        enqueueMany(deck, trackIds)
        setFlash((n) => n + 1)
        if (timer.current) window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => setFlash(0), 700)
      }}
      className="relative flex h-7 items-center gap-1 rounded-md border px-1.5 font-mono text-[11px] font-bold transition-[transform,background-color,border-color,color] duration-150 active:scale-90 disabled:pointer-events-none disabled:opacity-25"
      style={{
        borderColor: done ? accent : `${accent}40`,
        background: done ? accent : 'transparent',
        color: done ? '#0b0d12' : accent,
      }}
    >
      {done ? (
        // 押した瞬間にリングが広がる
        <span
          key={flash}
          className="pointer-events-none absolute inset-0 rounded-md animate-[dj-ping_0.55s_ease-out_forwards]"
          style={{ color: accent }}
        />
      ) : null}
      {done ? <Check size={13} strokeWidth={3} /> : <ListPlus size={13} strokeWidth={2.25} />}
      <span className="leading-none">{deck}</span>
    </button>
  )
}
