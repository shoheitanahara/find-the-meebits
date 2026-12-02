import { useEffect, useRef, useState } from 'react'
import { getDeckPosition, JOG_SECONDS_PER_TURN, jogEnd, jogMove, jogStart, useDjStore } from '../store'
import type { DeckId } from '../types'
import { DECK_ACCENT } from './waveforms'

/**
 * レコードの盤面のようなジョグ。曲の位置に合わせて回り、
 * 押さえると止まり、ぐるっと回すと戻る・進む。離すと（再生中だったなら）そこから再開
 */
export function JogWheel({ deck, size = 136 }: { deck: DeckId; size?: number }) {
  const accent = DECK_ACCENT[deck]
  const discRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ angle: number; pointerId: number } | null>(null)
  const [touching, setTouching] = useState(false)
  const enabled = useDjStore((s) => {
    const d = s.decks[deck]
    return Boolean(d.trackId && !d.loading && !d.error && d.duration > 0)
  })

  // 盤面の角度 = 曲の位置（3 秒で 1 回転）。押さえて回すと、目印が指についてくる
  useEffect(() => {
    let raf = 0
    const draw = () => {
      const el = discRef.current
      if (el) el.style.transform = `rotate(${((getDeckPosition(deck) / JOG_SECONDS_PER_TURN) * 360) % 360}deg)`
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [deck])

  const angleOf = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2))
  }

  const release = () => {
    if (!drag.current) return
    drag.current = null
    setTouching(false)
    jogEnd(deck)

  }

  return (
    <div
      role="slider"
      aria-label={`Jog ${deck}`}
      aria-disabled={!enabled}
      className={`relative shrink-0 touch-none select-none rounded-full ${enabled ? 'cursor-grab active:cursor-grabbing' : 'cursor-not-allowed opacity-60'}`}
      style={{
        width: size,
        height: size,
        background: '#0b0d12',
        boxShadow: touching
          ? `0 0 0 2px ${accent}, 0 0 24px ${accent}55, inset 0 0 0 6px #1a1e27`
          : `0 0 0 1px rgba(255,255,255,0.08), inset 0 0 0 6px #1a1e27`,
        transition: 'box-shadow 120ms',
      }}
      onPointerDown={(e) => {
        if (e.button !== 0 || !enabled) return
        if (!jogStart(deck)) return
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = { angle: angleOf(e), pointerId: e.pointerId }
        setTouching(true)
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (!d || d.pointerId !== e.pointerId) return
        if (!(e.buttons & 1)) return release()
        const angle = angleOf(e)
        let delta = angle - d.angle
        if (delta > Math.PI) delta -= Math.PI * 2
        else if (delta < -Math.PI) delta += Math.PI * 2
        d.angle = angle
        jogMove(deck, (delta / (Math.PI * 2)) * JOG_SECONDS_PER_TURN)
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      {/* 回る盤面 */}
      <div
        ref={discRef}
        className="pointer-events-none absolute rounded-full"
        style={{
          inset: 8,
          background: `repeating-radial-gradient(circle at 50% 50%, #15181f 0px, #15181f 2px, #101318 3px, #101318 4px)`,
          boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.05)',
        }}
      >
        {/* 光の反射（盤面と一緒に回ると回転が見やすい） */}
        <div
          className="absolute inset-0 rounded-full"
          style={{
            background:
              'conic-gradient(from 20deg, transparent 0deg, rgba(255,255,255,0.06) 25deg, transparent 50deg, transparent 180deg, rgba(255,255,255,0.05) 205deg, transparent 230deg)',
          }}
        />
        {/* 目印 */}
        <div
          className="absolute left-1/2 top-0 rounded-full"
          style={{ width: 4, height: '34%', marginLeft: -2, marginTop: 4, background: accent, opacity: 0.9 }}
        />
        {/* センターラベル */}
        <div
          className="absolute left-1/2 top-1/2 flex items-center justify-center rounded-full font-mono text-sm font-black"
          style={{
            width: '36%',
            height: '36%',
            transform: 'translate(-50%, -50%)',
            background: `radial-gradient(circle, #12151c 0 14%, ${accent} 15%)`,
            color: '#12151c',
          }}
        >
          {/* 中央の穴と重ならないよう、ラベルの下側に置く */}
          <span className="absolute left-1/2 top-[62%] -translate-x-1/2 text-[10px] leading-none">{deck}</span>
        </div>
      </div>
    </div>
  )
}
