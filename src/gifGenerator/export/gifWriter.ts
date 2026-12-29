import { GIFEncoder, quantize, type GifPalette } from 'gifenc'

const BIN_BITS = 6
const BIN_SHIFT = 8 - BIN_BITS

function hexToRgb(hex: string) {
  const n = Number.parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/**
 * GIF の色決めと圧縮。
 * - パレットは全コマ共通、色の割り当ても全コマ共通の表を使う。
 *   コマごとに色を選び直すと、止まっている所までちらつくため。
 * - 背景ありのときは、前のコマから変わった画素だけを書く（ファイルが小さくなる）。
 */
export function createGifWriter(options: {
  size: number
  delayMs: number
  /** パレット作り用に間引いた画素（不透明なものだけ） */
  samples: Uint8Array
  /** null = 透過 */
  background: string | null
  alphaThreshold: number
}) {
  const { size, delayMs, samples, background, alphaThreshold } = options
  const palette: GifPalette = quantize(samples, background ? 254 : 255).map((color) => color.slice(0, 3))
  const colorCount = palette.length
  /** 色 → パレット番号の表。使う色だけ、その場で埋める */
  const table = new Int16Array(1 << (BIN_BITS * 3)).fill(-1)
  const binOf = (r: number, g: number, b: number) =>
    ((r >> BIN_SHIFT) << (BIN_BITS * 2)) | ((g >> BIN_SHIFT) << BIN_BITS) | (b >> BIN_SHIFT)

  if (background) {
    // 背景色は近い色で代用せず、選んだ色をそのまま出す
    const rgb = hexToRgb(background)
    table[binOf(rgb[0], rgb[1], rgb[2])] = palette.length
    palette.push(rgb)
  }
  const transparentIndex = palette.length
  palette.push([0, 0, 0])

  const nearest = (bin: number) => {
    const mask = (1 << BIN_BITS) - 1
    const half = 1 << (BIN_SHIFT - 1)
    const r = ((bin >> (BIN_BITS * 2)) << BIN_SHIFT) + half
    const g = (((bin >> BIN_BITS) & mask) << BIN_SHIFT) + half
    const b = ((bin & mask) << BIN_SHIFT) + half
    let best = 0
    let bestDistance = Infinity
    for (let i = 0; i < colorCount; i += 1) {
      const c = palette[i]
      const distance = (c[0] - r) ** 2 + (c[1] - g) ** 2 + (c[2] - b) ** 2
      if (distance < bestDistance) {
        bestDistance = distance
        best = i
      }
    }
    return best
  }

  const encoder = GIFEncoder()
  const pixelCount = size * size
  let previous: Uint8Array | null = null

  return {
    addFrame(rgba: Uint8ClampedArray) {
      const index = new Uint8Array(pixelCount)
      for (let p = 0, o = 0; p < pixelCount; p += 1, o += 4) {
        if (!background && rgba[o + 3] < alphaThreshold) {
          index[p] = transparentIndex
          continue
        }
        const bin = binOf(rgba[o], rgba[o + 1], rgba[o + 2])
        if (table[bin] < 0) table[bin] = nearest(bin)
        index[p] = table[bin]
      }

      let frame = index
      if (background && previous) {
        frame = index.slice()
        for (let p = 0; p < pixelCount; p += 1) {
          if (index[p] === previous[p]) frame[p] = transparentIndex
        }
      }
      encoder.writeFrame(frame, size, size, {
        palette: previous ? undefined : palette,
        delay: delayMs,
        repeat: 0,
        transparent: true,
        transparentIndex,
        dispose: background ? 1 : 2,
      })
      previous = index
    },
    finish() {
      encoder.finish()
      return new Blob([encoder.bytes().slice()], { type: 'image/gif' })
    },
  }
}
