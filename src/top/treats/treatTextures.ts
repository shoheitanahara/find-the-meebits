import { CanvasTexture, SRGBColorSpace } from 'three'

/**
 * Meebits ロゴ（角丸の四角に縦長の目 2 つ。ポップコーンカップと同じ意匠）を Canvas で描く。
 * 画像ファイルは使わない。色の組み合わせごとに 1 枚だけ作って使い回す。
 */
function drawLogoMark(g: CanvasRenderingContext2D, cx: number, cy: number, size: number, fg: string, bg: string) {
  const half = size / 2
  const r = size * 0.18
  g.fillStyle = fg
  g.beginPath()
  g.roundRect(cx - half, cy - half, size, size, r)
  g.fill()
  g.fillStyle = bg
  const eyeW = size * 0.16
  const eyeH = size * 0.42
  g.fillRect(cx - size * 0.24 - eyeW / 2, cy - eyeH / 2 - size * 0.04, eyeW, eyeH)
  g.fillRect(cx + size * 0.24 - eyeW / 2, cy - eyeH / 2 - size * 0.04, eyeW, eyeH)
}

const cache = new Map<string, CanvasTexture>()

function cached(key: string, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number) {
  const hit = cache.get(key)
  if (hit) return hit
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const g = canvas.getContext('2d')!
  draw(g, w, h)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  cache.set(key, texture)
  return texture
}

/** 缶の胴に一周巻くラベル（横 = 円周） */
export function getCanLabelTexture(can: string, accent: string) {
  return cached(
    `can:${can}:${accent}`,
    (g, w, h) => {
      g.fillStyle = can
      g.fillRect(0, 0, w, h)
      // 上下の細い帯
      g.fillStyle = accent
      g.fillRect(0, h * 0.08, w, h * 0.05)
      g.fillRect(0, h * 0.87, w, h * 0.05)
      // 正面と背面にロゴ＋文字
      for (const cx of [w * 0.25, w * 0.75]) {
        drawLogoMark(g, cx, h * 0.4, h * 0.34, accent, can)
        g.fillStyle = accent
        g.font = `900 ${Math.round(h * 0.12)}px system-ui, sans-serif`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText('MEEBITS', cx, h * 0.72)
      }
    },
    256,
    128,
  )
}

/** 自販機の上部の看板（ロゴ＋ MEEBITS DRINKS） */
export function getVendingSignTexture(bg: string, fg: string) {
  return cached(
    `vsign:${bg}:${fg}`,
    (g, w, h) => {
      g.fillStyle = bg
      g.fillRect(0, 0, w, h)
      drawLogoMark(g, h * 0.62, h / 2, h * 0.62, fg, bg)
      g.fillStyle = fg
      g.font = `900 ${Math.round(h * 0.34)}px system-ui, sans-serif`
      g.textAlign = 'left'
      g.textBaseline = 'middle'
      g.fillText('MEEBITS', h * 1.12, h * 0.4)
      g.font = `700 ${Math.round(h * 0.2)}px system-ui, sans-serif`
      g.fillText('DRINKS', h * 1.14, h * 0.74)
    },
    256,
    96,
  )
}

/** ロゴ入り風船の模様（球に巻く equirect。正面と背面にロゴ） */
export function getBalloonLogoTexture(bg: string, fg: string) {
  return cached(
    `balloon:${bg}:${fg}`,
    (g, w, h) => {
      g.fillStyle = bg
      g.fillRect(0, 0, w, h)
      for (const cx of [w * 0.25, w * 0.75]) {
        // 球の横方向の引き伸ばしを打ち消すため、横は半分の幅で描く
        g.save()
        g.translate(cx, h * 0.48)
        g.scale(0.5, 1)
        drawLogoMark(g, 0, 0, h * 0.42, fg, bg)
        g.restore()
      }
    },
    256,
    128,
  )
}

/** 地面の光だまり（中心が明るい放射グラデーション。加算合成で使う） */
export function getGlowPoolTexture() {
  return cached(
    'glow-pool',
    (g, w, h) => {
      const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
      grad.addColorStop(0, 'rgba(255,255,255,1)')
      grad.addColorStop(0.35, 'rgba(255,255,255,0.55)')
      grad.addColorStop(0.7, 'rgba(255,255,255,0.15)')
      grad.addColorStop(1, 'rgba(255,255,255,0)')
      g.fillStyle = grad
      g.fillRect(0, 0, w, h)
    },
    128,
    128,
  )
}
