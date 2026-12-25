/**
 * 8th Street の壁・床・窓のテクスチャ。
 * 1 ドット = 約 1.25cm のドット絵を実寸で並べる（拡大はニアレスト、縮小はミップマップ）。
 */
import {
  CanvasTexture,
  LinearMipmapLinearFilter,
  NearestFilter,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three'

/** レンガ・アスファルト 1 枚が覆う長さ（m） */
export const STREET_TILE = 2
const SIZE = 160

function makeRandom(seed: number) {
  let state = seed
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

function pixelTexture(width: number, height: number, color: boolean, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  paint(canvas.getContext('2d')!)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = color ? SRGBColorSpace : NoColorSpace
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.magFilter = NearestFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.anisotropy = 4
  return texture
}

/** 高さの配列から法線マップを作る（端はつながる） */
function normalFromHeight(height: Float32Array, strength: number) {
  return pixelTexture(SIZE, SIZE, false, (ctx) => {
    const image = ctx.createImageData(SIZE, SIZE)
    const at = (x: number, y: number) => height[((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)]
    for (let y = 0; y < SIZE; y += 1) {
      for (let x = 0; x < SIZE; x += 1) {
        const dx = (at(x - 1, y) - at(x + 1, y)) * strength
        const dy = (at(x, y + 1) - at(x, y - 1)) * strength
        const inv = 1 / Math.hypot(dx, dy, 1)
        const i = (y * SIZE + x) * 4
        image.data[i] = (dx * inv * 0.5 + 0.5) * 255
        image.data[i + 1] = (dy * inv * 0.5 + 0.5) * 255
        image.data[i + 2] = (inv * 0.5 + 0.5) * 255
        image.data[i + 3] = 255
      }
    }
    ctx.putImageData(image, 0, 0)
  })
}

function paintPixels(rgb: Float32Array) {
  return pixelTexture(SIZE, SIZE, true, (ctx) => {
    const image = ctx.createImageData(SIZE, SIZE)
    for (let i = 0; i < SIZE * SIZE; i += 1) {
      for (let c = 0; c < 3; c += 1) image.data[i * 4 + c] = Math.max(0, Math.min(255, rgb[i * 3 + c]))
      image.data[i * 4 + 3] = 255
    }
    ctx.putImageData(image, 0, 0)
  })
}

/** 25 × 12.5cm のレンガ。建物ごとの色は頂点カラーで掛けるので、明るめの色で描く */
export function createBrickMaps() {
  const brickW = 20
  const brickH = 10
  const rows = SIZE / brickH
  const cols = SIZE / brickW
  const random = makeRandom(8)
  const rgb = new Float32Array(SIZE * SIZE * 3)
  const height = new Float32Array(SIZE * SIZE)
  const bricks = Array.from({ length: rows * cols }, () => {
    const roll = random()
    // たまに焼きの濃いもの・白っぽいものを混ぜる
    const tone = roll < 0.1 ? 0.74 : roll > 0.93 ? 1.12 : 0.84 + random() * 0.2
    return { tone, warm: (random() - 0.5) * 18, lift: 0.8 + random() * 0.4, chip: random() }
  })
  for (let y = 0; y < SIZE; y += 1) {
    const row = Math.floor(y / brickH)
    const shift = row % 2 ? brickW / 2 : 0
    for (let x = 0; x < SIZE; x += 1) {
      const px = (x + shift) % SIZE
      const col = Math.floor(px / brickW)
      const bx = px % brickW
      const by = y % brickH
      const brick = bricks[row * cols + col]
      const i = y * SIZE + x
      const grain = random()
      const corner = brick.chip < 0.18 && bx > brickW - 4 && by < 2
      if (by === brickH - 1 || bx === brickW - 1 || corner) {
        const v = 92 + grain * 22
        rgb.set([v, v * 0.96, v * 0.92], i * 3)
        height[i] = grain * 0.12
        continue
      }
      // 上の辺は明るく、下と右の辺は暗く
      const edge = by === 0 ? 1.1 : by === brickH - 2 || bx === brickW - 2 ? 0.86 : 1
      const v = 205 * brick.tone * edge * (0.93 + grain * 0.12)
      rgb.set([v + brick.warm, v, v - brick.warm * 0.6], i * 3)
      height[i] = brick.lift + grain * 0.16
    }
  }
  return { map: paintPixels(rgb), normalMap: normalFromHeight(height, 0.75) }
}

export function createAsphaltMaps() {
  const random = makeRandom(31)
  const rgb = new Float32Array(SIZE * SIZE * 3)
  const height = new Float32Array(SIZE * SIZE)
  for (let i = 0; i < SIZE * SIZE; i += 1) {
    const x = (i % SIZE) / SIZE
    const y = Math.floor(i / SIZE) / SIZE
    // 継ぎ目が出ない、ゆるい濃淡
    const patch = Math.sin(x * Math.PI * 2 + Math.sin(y * Math.PI * 2) * 2) * Math.cos(y * Math.PI * 4 + x * Math.PI * 2)
    const grain = random()
    const stone = grain > 0.965 ? 34 : grain < 0.05 ? -16 : 0
    const v = 72 + patch * 6 + (random() - 0.5) * 16 + stone
    rgb.set([v, v * 1.01, v * 1.06], i * 3)
    height[i] = grain * 0.5 + (stone > 0 ? 0.5 : 0)
  }
  return { map: paintPixels(rgb), normalMap: normalFromHeight(height, 0.4) }
}

/** 石・木・鉄に共通のざらつき。頂点カラーに掛ける */
export function createGrainMap() {
  const random = makeRandom(77)
  const rgb = new Float32Array(SIZE * SIZE * 3)
  for (let i = 0; i < SIZE * SIZE; i += 1) {
    const v = 226 + (random() - 0.5) * 20 - (random() < 0.03 ? 18 : 0)
    rgb.set([v, v, v], i * 3)
  }
  return paintPixels(rgb)
}

// ---- 窓の中 --------------------------------------------------------------

export const PANE_COLS = 4
export const PANE_ROWS = 2
const CELL = 64

/** 窓の中の絵。番号は PANES の並び */
export const PANES = {
  curtains: 0,
  shelves: 1,
  plant: 2,
  blind: 3,
  shop: 4,
  cafe: 5,
  dark: 6,
  lamp: 7,
} as const

export type PaneKind = keyof typeof PANES

export function createPaneAtlas() {
  return pixelTexture(CELL * PANE_COLS, CELL * PANE_ROWS, true, (ctx) => {
    const random = makeRandom(5)
    const cell = (kind: PaneKind, paint: () => void) => {
      const index = PANES[kind]
      ctx.save()
      ctx.translate((index % PANE_COLS) * CELL, Math.floor(index / PANE_COLS) * CELL)
      ctx.beginPath()
      ctx.rect(0, 0, CELL, CELL)
      ctx.clip()
      paint()
      ctx.restore()
    }
    const rect = (color: string, x: number, y: number, w: number, h: number) => {
      ctx.fillStyle = color
      ctx.fillRect(x, y, w, h)
    }
    const room = (lampX: number, lampY: number, bright = 1) => {
      rect('#7a4a22', 0, 0, CELL, CELL)
      const glow = ctx.createRadialGradient(lampX, lampY, 2, lampX, lampY, 54)
      glow.addColorStop(0, `rgba(255,222,160,${bright})`)
      glow.addColorStop(0.45, `rgba(236,166,88,${0.8 * bright})`)
      glow.addColorStop(1, 'rgba(110,62,28,0)')
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, CELL, CELL)
    }
    const curtain = (from: number, to: number, base: [number, number, number]) => {
      for (let x = from; x < to; x += 1) {
        const fold = [1, 0.92, 0.78, 0.7, 0.84, 0.96][x % 6]
        rect(`rgb(${base.map((c) => Math.round(c * fold)).join(',')})`, x, 0, 1, CELL)
      }
    }
    const pendant = (x: number, y: number) => {
      rect('#3a2616', x, 0, 1, y)
      rect('#4a3018', x - 3, y, 7, 3)
      rect('#fff0c4', x - 2, y + 3, 5, 2)
    }

    cell('curtains', () => {
      room(32, 26)
      curtain(0, 17, [206, 150, 100])
      curtain(47, 64, [206, 150, 100])
      rect('#5a3a20', 0, 0, CELL, 3)
    })
    cell('shelves', () => {
      room(32, 12)
      for (let row = 0; row < 3; row += 1) {
        const y = 30 + row * 14
        rect('#4a2e18', 6, y, 52, 2)
        for (let x = 8; x < 55; ) {
          const w = 2 + Math.floor(random() * 3)
          const h = 6 + Math.floor(random() * 4)
          if (random() > 0.18) rect(['#8a4a30', '#6e6a40', '#a06a30', '#5a3c2c', '#6e5a48'][Math.floor(random() * 5)], x, y - h, w, h)
          x += w + 1
        }
      }
      pendant(32, 8)
    })
    cell('plant', () => {
      room(22, 18)
      pendant(22, 12)
      rect('#6a3a22', 41, 50, 12, 14)
      rect('#7c472a', 40, 48, 14, 4)
      for (let i = 0; i < 34; i += 1) {
        const x = 47 + Math.round((random() - 0.5) * 20)
        const y = 44 - Math.round(random() * 22)
        rect(random() > 0.5 ? '#3e4a26' : '#53602e', x, y, 3, 3)
      }
    })
    cell('blind', () => {
      room(32, 44)
      for (let y = 0; y < 34; y += 4) {
        rect('#d9ac70', 0, y, CELL, 3)
        rect('#8a5c30', 0, y + 3, CELL, 1)
      }
      rect('#6a4424', 0, 34, CELL, 2)
    })
    cell('shop', () => {
      room(32, 14)
      pendant(18, 7)
      pendant(46, 7)
      for (const y of [36, 54]) {
        rect('#54341c', 2, y, 60, 3)
        for (let x = 5; x < 57; x += 8) {
          const h = 5 + Math.floor(random() * 6)
          const color = ['#a4553a', '#d8c49a', '#5c6a44', '#c08a3e', '#7a4a38'][Math.floor(random() * 5)]
          rect(color, x, y - h, 5, h)
          rect('rgba(255,235,190,0.45)', x, y - h, 1, h)
        }
      }
    })
    cell('cafe', () => {
      room(32, 20)
      pendant(12, 14)
      pendant(32, 14)
      pendant(52, 14)
      rect('#5a361c', 0, 50, CELL, 14)
      rect('#8a5a30', 0, 48, CELL, 3)
      for (const x of [10, 28, 47]) {
        rect('#3c2414', x, 40, 7, 2)
        rect('#3c2414', x + 3, 42, 1, 6)
      }
    })
    cell('dark', () => {
      const sky = ctx.createLinearGradient(0, 0, 0, CELL)
      sky.addColorStop(0, '#2a3750')
      sky.addColorStop(1, '#10151f')
      ctx.fillStyle = sky
      ctx.fillRect(0, 0, CELL, CELL)
      for (let x = 0; x < 15; x += 1) rect(x % 5 < 3 ? '#1d2636' : '#161d2a', x, 0, 1, CELL)
      for (let x = 49; x < 64; x += 1) rect(x % 5 < 3 ? '#1d2636' : '#161d2a', x, 0, 1, CELL)
      // ガラスへの映り込み
      for (let y = 0; y < CELL; y += 1) rect('rgba(150,176,214,0.12)', 46 - Math.floor(y / 2), y, 9, 1)
    })
    cell('lamp', () => rect('#ffd596', 0, 0, CELL, CELL))
  })
}
