import { useEffect, useRef } from 'react'

/**
 * ドラッグ中にリストの上端・下端へ近づけたら自動でスクロールする（よくある並べ替え UI の動き）。
 * 端に近いほど速くなる。ドラッグが止まった・リストの外へ出たときは止める。
 */
export function useDragAutoScroll<T extends HTMLElement>({ edge = 56, maxSpeed = 16 } = {}) {
  const ref = useRef<T>(null)
  const speed = useRef(0)
  const lastOver = useRef(0)
  const raf = useRef(0)

  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  const loop = () => {
    const el = ref.current
    // dragover が 150ms 来なければ（ウィンドウ外へ出た等）止める
    if (!el || !speed.current || performance.now() - lastOver.current > 150) {
      speed.current = 0
      raf.current = 0
      return
    }
    el.scrollTop += speed.current
    raf.current = requestAnimationFrame(loop)
  }

  /** リストの onDragOver から呼ぶ */
  const onDragOver = (e: React.DragEvent) => {
    const el = ref.current
    if (!el) return
    lastOver.current = performance.now()
    const rect = el.getBoundingClientRect()
    const zone = Math.min(edge, rect.height / 3)
    let next = 0
    if (e.clientY < rect.top + zone) {
      next = -maxSpeed * Math.min(1, (rect.top + zone - e.clientY) / zone)
    } else if (e.clientY > rect.bottom - zone) {
      next = maxSpeed * Math.min(1, (e.clientY - (rect.bottom - zone)) / zone)
    }
    speed.current = next
    if (next && !raf.current) raf.current = requestAnimationFrame(loop)
  }

  /** ドロップ・ドラッグ終了・リストの外へ出たときに呼ぶ */
  const stop = () => {
    speed.current = 0
  }

  const onDragLeave = (e: React.DragEvent) => {
    const el = ref.current
    if (el && e.relatedTarget instanceof Node && el.contains(e.relatedTarget)) return
    stop()
  }

  return { ref, onDragOver, onDragLeave, stop }
}
