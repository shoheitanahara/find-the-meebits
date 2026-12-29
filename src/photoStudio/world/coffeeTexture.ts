import { CanvasTexture, SRGBColorSpace } from 'three'

const SIZE = 512
let texture: CanvasTexture | null = null

/**
 * 上から見たブラックコーヒー。中心は濃く、カップに触れる縁ほど薄い琥珀色になり、縁に細かい泡が残る。
 * どのマグでも同じなので、1 枚だけ作って使い回す。
 */
export function getCoffeeTexture() {
  if (texture) return texture
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const ctx = canvas.getContext('2d')
  if (ctx) paintCoffee(ctx)
  texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

function paintCoffee(ctx: CanvasRenderingContext2D) {
  const c = SIZE / 2
  // 毎回同じ模様にする（プレビューと書き出しで変わらない）
  let seed = 7
  const random = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }

  const liquid = ctx.createRadialGradient(c, c, 0, c, c, c)
  liquid.addColorStop(0, '#2a1208')
  liquid.addColorStop(0.62, '#34170a')
  liquid.addColorStop(0.84, '#54280f')
  liquid.addColorStop(0.94, '#8a4c1f')
  liquid.addColorStop(1, '#b0713a')
  ctx.fillStyle = liquid
  ctx.fillRect(0, 0, SIZE, SIZE)

  // 縁に寄った泡。まばらな所と集まった所を作る
  for (let i = 0; i < 520; i += 1) {
    const angle = random() * Math.PI * 2
    const cluster = 0.5 + 0.5 * Math.sin(angle * 2 + 0.8) * Math.sin(angle * 3 + 2)
    if (random() > 0.2 + cluster * 0.8) continue
    const distance = c * (0.955 - random() ** 2 * (0.05 + cluster * 0.13))
    const radius = 2 + random() * 5
    const x = c + Math.cos(angle) * distance
    const y = c + Math.sin(angle) * distance
    ctx.fillStyle = `rgba(206, 154, 98, ${0.35 + random() * 0.4})`
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.fill()
    // 泡の中は下のコーヒーが透ける
    ctx.fillStyle = 'rgba(96, 48, 20, 0.45)'
    ctx.beginPath()
    ctx.arc(x + radius * 0.15, y + radius * 0.15, radius * 0.55, 0, Math.PI * 2)
    ctx.fill()
  }
}
