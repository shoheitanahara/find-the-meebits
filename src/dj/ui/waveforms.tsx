import { useEffect, useRef } from 'react'
import { BIN_RATE, getCachedAnalysis, type TrackAnalysis } from '../engine/analysis'
import { canSeek, endScrub, getDeckPosition, getDeckSource, getTrack, scrubDeck, useDjStore } from '../store'
import type { DeckId } from '../types'

export const DECK_ACCENT: Record<DeckId, string> = { A: '#4fd1ff', B: '#ffb547' }
/** プレイリストの行をデッキへドラッグするときの dataTransfer 型 */
export const TRACK_DRAG_TYPE = 'application/x-meebits-dj-track'

/** TRACK_DRAG_TYPE の中身（JSON の ID 配列。旧形式の単一 ID にも対応） */
export function readDraggedTrackIds(data: string): string[] {
  if (!data) return []
  try {
    const parsed = JSON.parse(data)
    if (Array.isArray(parsed)) return parsed.filter((id): id is string => typeof id === 'string')
  } catch {
    // 単一 ID
  }
  return [data]
}

export const HOT_CUE_COLORS = ['#ff4d6d', '#ffb547', '#3ee69a', '#a78bfa']

function useCanvasSize(ref: React.RefObject<HTMLCanvasElement | null>) {
  const size = useRef({ w: 0, h: 0, dpr: 1 })
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const update = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      size.current = { w: rect.width, h: rect.height, dpr }
      canvas.width = Math.max(1, Math.round(rect.width * dpr))
      canvas.height = Math.max(1, Math.round(rect.height * dpr))
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [ref])
  return size
}

function binColor(analysis: TrackAnalysis, bin: number, dim: number) {
  const r = analysis.rgb[bin * 3] * dim
  const g = analysis.rgb[bin * 3 + 1] * dim
  const b = analysis.rgb[bin * 3 + 2] * dim
  return `rgb(${r | 0},${g | 0},${b | 0})`
}

/* ------------------------------------------------------------------ */
/* 拡大波形（再生位置が中央に固定され、波形が流れる）                     */
/* ------------------------------------------------------------------ */

export function ZoomWaveform({ deck, zoom }: { deck: DeckId; zoom: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const size = useCanvasSize(ref)
  const zoomRef = useRef(zoom)
  zoomRef.current = zoom
  const drag = useRef<{ x: number; pos: number; wasPlaying: boolean } | null>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    let raf = 0
    const accent = DECK_ACCENT[deck]

    const draw = () => {
      raf = requestAnimationFrame(draw)
      const { w, h, dpr } = size.current
      if (!w) return
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = '#0b0d12'
      ctx.fillRect(0, 0, w, h)

      const d = useDjStore.getState().decks[deck]
      const track = getTrack(d.trackId)
      const pps = 120 * zoomRef.current
      const pos = getDeckPosition(deck)
      const center = w / 2
      const toX = (t: number) => center + (t - pos) * pps
      const mid = h / 2

      if (track) {
        // ビートグリッド
        if (d.bpm) {
          const period = 60 / d.bpm
          const firstVisible = pos - center / pps
          const startBeat = Math.ceil((firstVisible - d.beatOffset) / period)
          for (let beat = startBeat; ; beat += 1) {
            const t = d.beatOffset + beat * period
            const x = toX(t)
            if (x > w) break
            if (t < 0) continue
            const bar = beat % 4 === 0
            ctx.fillStyle = bar ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.09)'
            ctx.fillRect(Math.round(x), 0, 1, h)
          }
        }

        const analysis = getCachedAnalysis(track.id)
        if (analysis) {
          const step = 2
          for (let x = 0; x < w; x += step) {
            const t = pos + (x - center) / pps
            if (t < 0 || t >= analysis.duration) continue
            const bin = Math.min(analysis.amp.length - 1, Math.floor(t * BIN_RATE))
            // 拡大率が低いときは区間内の最大を使う
            const span = Math.max(1, Math.floor((step / pps) * BIN_RATE))
            let a = 0
            let best = bin
            for (let k = 0; k < span && bin + k < analysis.amp.length; k += 1) {
              if (analysis.amp[bin + k] > a) {
                a = analysis.amp[bin + k]
                best = bin + k
              }
            }
            const amp = a * (h / 2 - 3)
            ctx.fillStyle = binColor(analysis, best, x < center ? 0.55 : 1)
            ctx.fillRect(x, mid - amp, step - 0.5, amp * 2)
          }
        } else if (track.source === 'youtube' && d.duration) {
          // YouTube: 時間ルーラーだけ
          ctx.fillStyle = 'rgba(255,255,255,0.05)'
          ctx.fillRect(Math.max(0, toX(0)), mid - 10, Math.min(w, toX(d.duration)) - Math.max(0, toX(0)), 20)
          ctx.fillStyle = 'rgba(255,255,255,0.18)'
          const startSec = Math.floor(pos - center / pps)
          for (let s = Math.max(0, startSec); s <= d.duration; s += 1) {
            const x = toX(s)
            if (x > w) break
            const tall = s % 10 === 0
            ctx.fillRect(Math.round(x), mid - (tall ? 10 : 4), 1, tall ? 20 : 8)
          }
        }

        // キュー / ホットキュー
        const marker = (t: number, color: string) => {
          const x = toX(t)
          if (x < -6 || x > w + 6) return
          ctx.fillStyle = color
          ctx.fillRect(Math.round(x), 0, 2, h)
          ctx.beginPath()
          ctx.moveTo(x - 4, 0)
          ctx.lineTo(x + 5, 0)
          ctx.lineTo(x + 1, 6)
          ctx.fill()
        }
        d.hotCues.forEach((cue, i) => cue !== null && marker(cue, HOT_CUE_COLORS[i]))
        marker(d.cue, '#ff8a3d')
      }

      // 再生ヘッド
      ctx.fillStyle = accent
      ctx.fillRect(center - 1, 0, 2, h)
      ctx.globalAlpha = 0.15
      ctx.fillRect(center - 5, 0, 10, h)
      ctx.globalAlpha = 1
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [deck, size])

  return (
    <canvas
      ref={ref}
      className="block h-full w-full cursor-grab touch-none active:cursor-grabbing"
      onPointerDown={(e) => {
        const source = getDeckSource(deck)
        // 曲の長さが分からないあいだは動かせない
        if (!source || !canSeek(deck)) return
        e.currentTarget.setPointerCapture(e.pointerId)
        const wasPlaying = source.isPlaying()
        if (wasPlaying && source.kind === 'local') source.pause()
        drag.current = { x: e.clientX, pos: getDeckPosition(deck), wasPlaying }
      }}
      onPointerMove={(e) => {
        if (!drag.current) return
        const pps = 120 * zoomRef.current
        scrubDeck(deck, drag.current.pos - (e.clientX - drag.current.x) / pps)
      }}
      onPointerUp={() => {
        if (!drag.current) return
        endScrub(deck)
        const source = getDeckSource(deck)
        if (drag.current.wasPlaying && source?.kind === 'local' && !source.isPlaying()) source.play()
        drag.current = null
      }}
      onPointerCancel={() => {
        if (!drag.current) return
        endScrub(deck)
        drag.current = null
      }}
    />
  )
}

/* ------------------------------------------------------------------ */
/* 全体波形（クリックでシーク）                                          */
/* ------------------------------------------------------------------ */

function renderOverview(analysis: TrackAnalysis, w: number, h: number, dpr: number) {
  const off = document.createElement('canvas')
  off.width = Math.max(1, Math.round(w * dpr))
  off.height = Math.max(1, Math.round(h * dpr))
  const ctx = off.getContext('2d')!
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  const bins = analysis.amp.length
  const mid = h / 2
  for (let x = 0; x < w; x += 1) {
    const from = Math.floor((x / w) * bins)
    const to = Math.max(from + 1, Math.floor(((x + 1) / w) * bins))
    let a = 0
    let best = from
    for (let b = from; b < to && b < bins; b += 1) {
      if (analysis.amp[b] > a) {
        a = analysis.amp[b]
        best = b
      }
    }
    const amp = a * (h / 2 - 1)
    ctx.fillStyle = binColor(analysis, best, 1)
    ctx.fillRect(x, mid - amp, 1, amp * 2)
  }
  return off
}

export function OverviewWaveform({ deck }: { deck: DeckId }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const size = useCanvasSize(ref)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    let raf = 0
    let cacheKey = ''
    let cached: HTMLCanvasElement | null = null
    const accent = DECK_ACCENT[deck]

    const draw = () => {
      raf = requestAnimationFrame(draw)
      const { w, h, dpr } = size.current
      if (!w) return
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = 'rgba(0,0,0,0.35)'
      ctx.fillRect(0, 0, w, h)

      const d = useDjStore.getState().decks[deck]
      if (!d.trackId || !d.duration) return
      const analysis = getCachedAnalysis(d.trackId)
      const key = `${d.trackId}:${w}:${h}:${dpr}`
      if (analysis && key !== cacheKey) {
        cached = renderOverview(analysis, w, h, dpr)
        cacheKey = key
      } else if (!analysis) {
        cached = null
        cacheKey = ''
      }

      const pos = getDeckPosition(deck)
      const px = (pos / d.duration) * w
      if (cached) {
        ctx.drawImage(cached, 0, 0, w, h)
        ctx.fillStyle = 'rgba(11,13,18,0.55)'
        ctx.fillRect(0, 0, px, h)
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.08)'
        ctx.fillRect(0, h / 2 - 2, w, 4)
        ctx.fillStyle = accent
        ctx.globalAlpha = 0.6
        ctx.fillRect(0, h / 2 - 2, px, 4)
        ctx.globalAlpha = 1
      }
      d.hotCues.forEach((cue, i) => {
        if (cue === null) return
        ctx.fillStyle = HOT_CUE_COLORS[i]
        ctx.fillRect((cue / d.duration) * w, 0, 2, h)
      })
      ctx.fillStyle = '#ff8a3d'
      ctx.fillRect((d.cue / d.duration) * w, 0, 1, h)
      ctx.fillStyle = '#fff'
      ctx.fillRect(px - 1, 0, 2, h)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [deck, size])

  // 曲の長さが分かるまでは触れない（位置が決められないため）
  const seekable = useDjStore((s) => !s.decks[deck].loading && s.decks[deck].duration > 0)
  const dragging = useRef(false)

  const seekFromEvent = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = useDjStore.getState().decks[deck]
    if (!d.duration) return
    const rect = e.currentTarget.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    scrubDeck(deck, ratio * d.duration)
  }
  const finish = () => {
    if (!dragging.current) return
    dragging.current = false
    endScrub(deck)
  }

  return (
    <canvas
      ref={ref}
      aria-disabled={!seekable}
      className={`block h-full w-full touch-none rounded ${seekable ? 'cursor-pointer' : 'cursor-not-allowed'}`}
      onPointerDown={(e) => {
        if (!canSeek(deck)) return
        e.currentTarget.setPointerCapture(e.pointerId)
        dragging.current = true
        seekFromEvent(e)
      }}
      onPointerMove={(e) => {
        if (dragging.current) seekFromEvent(e)
      }}
      onPointerUp={finish}
      onPointerCancel={finish}
    />
  )
}
