import { useEffect, useRef, type ReactNode } from 'react'
import { readMeter } from '../engine/audioGraph'

/* ------------------------------------------------------------------ */
/* Knob: 上下ドラッグで回す。ダブルクリックでリセット                    */
/* ------------------------------------------------------------------ */

type KnobProps = {
  label: string
  value: number
  min: number
  max: number
  defaultValue: number
  onChange: (value: number) => void
  accent?: string
  /** 中央から左右に色を伸ばす（EQ / フィルター） */
  bipolar?: boolean
  disabled?: boolean
  size?: number
  /** 見た目のラベルを出さない（aria-label には使う） */
  hideLabel?: boolean
  children?: ReactNode
}

export function Knob({
  label,
  value,
  min,
  max,
  defaultValue,
  onChange,
  accent = '#e5e7eb',
  bipolar = false,
  disabled = false,
  size = 40,
  hideLabel = false,
  children,
}: KnobProps) {
  const drag = useRef<{ y: number; value: number } | null>(null)
  const t = (value - min) / (max - min)
  const angle = -135 + t * 270

  const r = size / 2 - 3
  const c = size / 2
  const arc = (from: number, to: number) => {
    const a0 = ((from - 90) * Math.PI) / 180
    const a1 = ((to - 90) * Math.PI) / 180
    const large = Math.abs(to - from) > 180 ? 1 : 0
    const sweep = to > from ? 1 : 0
    return `M ${c + r * Math.cos(a0)} ${c + r * Math.sin(a0)} A ${r} ${r} 0 ${large} ${sweep} ${c + r * Math.cos(a1)} ${c + r * Math.sin(a1)}`
  }
  const startAngle = bipolar ? 0 : -135

  return (
    <div className={`flex flex-col items-center gap-1 select-none ${disabled ? 'opacity-35' : ''}`}>
      <div
        role="slider"
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={Number(value.toFixed(2))}
        tabIndex={disabled ? -1 : 0}
        className="relative cursor-ns-resize touch-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        style={{ width: size, height: size }}
        onPointerDown={(e) => {
          if (disabled || e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { y: e.clientY, value }
        }}
        onPointerMove={(e) => {
          // ボタンを押したままのときだけ動かす（離したあとのホバーでは絶対に動かない）
          if (!drag.current) return
          if (!(e.buttons & 1)) {
            drag.current = null
            return
          }
          const delta = (drag.current.y - e.clientY) / (e.shiftKey ? 600 : 160)
          let next = drag.current.value + delta * (max - min)
          next = Math.max(min, Math.min(max, next))
          // 中央に吸着
          if (Math.abs(next - defaultValue) < (max - min) * 0.02) next = defaultValue
          onChange(next)
        }}
        onPointerUp={() => {
          drag.current = null
        }}
        onPointerCancel={() => {
          drag.current = null
        }}
        onLostPointerCapture={() => {
          drag.current = null
        }}
        onDoubleClick={() => !disabled && onChange(defaultValue)}
        onKeyDown={(e) => {
          if (disabled) return
          const step = (max - min) / 40
          if (e.key === 'ArrowUp' || e.key === 'ArrowRight') onChange(Math.min(max, value + step))
          else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') onChange(Math.max(min, value - step))
          else return
          e.preventDefault()
          e.stopPropagation()
        }}
      >
        <svg width={size} height={size} className="absolute inset-0">
          <path d={arc(-135, 135)} stroke="#2a2f3a" strokeWidth={3} fill="none" strokeLinecap="round" />
          {Math.abs(angle - startAngle) > 1 ? (
            <path
              d={arc(Math.min(startAngle, angle), Math.max(startAngle, angle))}
              stroke={accent}
              strokeWidth={3}
              fill="none"
              strokeLinecap="round"
            />
          ) : null}
        </svg>
        <div
          className="absolute rounded-full bg-gradient-to-b from-[#3a404d] to-[#1b1f27] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
          style={{ inset: 6, transform: `rotate(${angle}deg)` }}
        >
          <div className="absolute left-1/2 top-[3px] h-[35%] w-[2px] -translate-x-1/2 rounded bg-white/85" />
        </div>
      </div>
      {hideLabel ? null : (
        <div className="flex items-center gap-1 text-[9px] font-bold tracking-[0.12em] text-white/45">
          {label}
          {children}
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Fader                                                               */
/* ------------------------------------------------------------------ */

type FaderProps = {
  label: string
  value: number
  min: number
  max: number
  onChange: (value: number) => void
  orientation: 'vertical' | 'horizontal'
  /** vertical で上を min にしたいとき（ピッチフェーダーは上が −） */
  invert?: boolean
  length: number
  accent?: string
  defaultValue?: number
  centerMark?: boolean
}

export function Fader({
  label,
  value,
  min,
  max,
  onChange,
  orientation,
  invert = false,
  length,
  accent = '#e5e7eb',
  defaultValue,
  centerMark = false,
}: FaderProps) {
  const trackRef = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)
  const vertical = orientation === 'vertical'
  let t = (value - min) / (max - min)
  if (vertical !== invert) t = 1 - t // vertical は上 = max が標準

  const setFromPointer = (clientX: number, clientY: number) => {
    const el = trackRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    let ratio = vertical ? (clientY - rect.top) / rect.height : (clientX - rect.left) / rect.width
    ratio = Math.max(0, Math.min(1, ratio))
    if (vertical !== invert) ratio = 1 - ratio
    onChange(min + ratio * (max - min))
  }

  const thumbLong = 14
  return (
    <div
      ref={trackRef}
      role="slider"
      aria-label={label}
      aria-orientation={orientation}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={Number(value.toFixed(3))}
      tabIndex={0}
      className="relative shrink-0 cursor-pointer touch-none select-none outline-none focus-visible:ring-2 focus-visible:ring-white/30 rounded"
      style={vertical ? { height: length, width: 28 } : { width: length, height: 28 }}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        dragging.current = true
        setFromPointer(e.clientX, e.clientY)
      }}
      onPointerMove={(e) => {
        // 押してドラッグしているあいだだけ動かす
        if (!dragging.current) return
        if (!(e.buttons & 1)) {
          dragging.current = false
          return
        }
        setFromPointer(e.clientX, e.clientY)
      }}
      onPointerUp={() => {
        dragging.current = false
      }}
      onPointerCancel={() => {
        dragging.current = false
      }}
      onLostPointerCapture={() => {
        dragging.current = false
      }}
      onDoubleClick={() => defaultValue !== undefined && onChange(defaultValue)}
      onKeyDown={(e) => {
        const step = (max - min) / 50
        const up = e.key === 'ArrowUp' || e.key === 'ArrowRight'
        const down = e.key === 'ArrowDown' || e.key === 'ArrowLeft'
        if (!up && !down) return
        const dir = (up ? 1 : -1) * (vertical && invert ? -1 : 1)
        onChange(Math.max(min, Math.min(max, value + dir * step)))
        e.preventDefault()
        e.stopPropagation()
      }}
    >
      <div
        className="absolute rounded-full bg-black/60 shadow-[inset_0_1px_2px_rgba(0,0,0,0.6)]"
        style={vertical ? { left: 12, width: 4, top: 4, bottom: 4 } : { top: 12, height: 4, left: 4, right: 4 }}
      />
      {centerMark ? (
        <div
          className="absolute bg-white/25"
          style={vertical ? { left: 4, right: 4, top: '50%', height: 1 } : { top: 4, bottom: 4, left: '50%', width: 1 }}
        />
      ) : null}
      <div
        className="absolute rounded-[3px] border border-white/10 bg-gradient-to-b from-[#4a505c] to-[#272b33] shadow-md"
        style={
          vertical
            ? { left: 2, right: 2, height: thumbLong, top: `calc(${t} * (100% - ${thumbLong}px))` }
            : { top: 2, bottom: 2, width: thumbLong, left: `calc(${t} * (100% - ${thumbLong}px))` }
        }
      >
        <div
          className="absolute"
          style={
            vertical
              ? { left: 3, right: 3, top: '50%', height: 2, marginTop: -1, background: accent }
              : { top: 3, bottom: 3, left: '50%', width: 2, marginLeft: -1, background: accent }
          }
        />
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* VU meter                                                            */
/* ------------------------------------------------------------------ */

export function Meter({ analyser, height }: { analyser: AnalyserNode | null; height: number }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas || !analyser) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const scratch = new Float32Array(analyser.fftSize)
    const segments = 14
    let level = 0
    let peak = 0
    let peakHold = 0
    let raf = 0
    const draw = () => {
      const rms = readMeter(analyser, scratch)
      const db = 20 * Math.log10(Math.max(1e-5, rms))
      const target = Math.max(0, Math.min(1, (db + 42) / 42))
      level = target > level ? target : level * 0.9 + target * 0.1
      if (level >= peak) {
        peak = level
        peakHold = 30
      } else if (peakHold > 0) peakHold -= 1
      else peak = Math.max(level, peak - 0.015)

      const w = canvas.width
      const h = canvas.height
      ctx.clearRect(0, 0, w, h)
      const segH = h / segments
      for (let i = 0; i < segments; i += 1) {
        const ratio = (i + 1) / segments
        const lit = ratio <= level + 0.001
        const isPeak = Math.abs(ratio - Math.ceil(peak * segments) / segments) < 0.001 && peak > 0.02
        const color = i >= segments - 2 ? '#ff4d6d' : i >= segments - 5 ? '#ffc247' : '#3ee69a'
        ctx.fillStyle = lit || isPeak ? color : 'rgba(255,255,255,0.06)'
        ctx.fillRect(0, h - (i + 1) * segH + 1, w, segH - 2)
      }
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [analyser])

  return <canvas ref={ref} width={6} height={height} style={{ width: 6, height }} className="rounded-sm" />
}
