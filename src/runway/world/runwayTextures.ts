import { CanvasTexture, ClampToEdgeWrapping, RepeatWrapping, SRGBColorSpace } from 'three'

/** 会場の淡い光と影の素材。暗いグラデーションは縞が出やすいので、細かいノイズを混ぜる */
function paintTexture(
  width: number,
  height: number,
  /** u, v は 0〜1（v=0 が上）。戻り値は明るさ 0〜1 */
  shade: (u: number, v: number) => number,
  asAlpha = false,
) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  const image = ctx.createImageData(width, height)
  let seed = 7
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const value = shade((x + 0.5) / width, (y + 0.5) / height)
      const level = value <= 0 ? 0 : value * 255 + (seed / 4294967296 - 0.5) * 1.6
      const i = (y * width + x) * 4
      image.data[i] = asAlpha ? 0 : level
      image.data[i + 1] = asAlpha ? 0 : level
      image.data[i + 2] = asAlpha ? 0 : level
      image.data[i + 3] = asAlpha ? level : 255
    }
  }
  ctx.putImageData(image, 0, 0)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

/** 壁の足元から立ち上がる間接光。横は 1 枚のパネル幅で、端に細い目地が入る */
export function createWallWashTexture(repeatX: number) {
  const texture = paintTexture(256, 512, (u, v) => {
    const up = 1 - v
    if (up < 0.03) return 0
    const wash = Math.exp(-(up - 0.03) * 4.2) * (1 - up)
    const seam = Math.min(u, 1 - u) < 0.007 ? 0.25 : 1
    return wash * seam
  })
  texture.wrapS = RepeatWrapping
  texture.wrapT = ClampToEdgeWrapping
  texture.repeat.set(repeatX, 1)
  texture.anisotropy = 4
  return texture
}

/** 四角い光源のまわりへにじむ光（スクリーン裏・ランウェイ脇）。innerX / innerY は光源の占める割合 */
export function createGlowTexture(innerX: number, innerY: number) {
  return paintTexture(256, 256, (u, v) => {
    const dx = Math.max(0, Math.abs(u * 2 - 1) - innerX) / (1 - innerX)
    const dy = Math.max(0, Math.abs(v * 2 - 1) - innerY) / (1 - innerY)
    const falloff = Math.max(0, 1 - Math.hypot(dx, dy))
    return falloff * falloff
  })
}

/** 足元の接地影 */
export function createContactShadowTexture() {
  return paintTexture(
    128,
    128,
    (u, v) => {
      const falloff = Math.max(0, 1 - Math.hypot(u * 2 - 1, v * 2 - 1))
      return falloff * falloff * (3 - 2 * falloff)
    },
    true,
  )
}
