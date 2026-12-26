/** 美術館の床・壁の質感（手続き生成・小さなキャンバス 1 枚ずつ） */
import { CanvasTexture, RepeatWrapping, SRGBColorSpace, type Texture } from 'three'

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}

function makeTexture(size: number, paint: (ctx: CanvasRenderingContext2D, random: () => number) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx) paint(ctx, seeded(4274))
  const texture = new CanvasTexture(canvas)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.colorSpace = SRGBColorSpace
  // 斜めから見ても目地がぼけすぎない程度
  texture.anisotropy = 4
  return texture
}

/** 1 枚で SLABS × SLABS 枚の石板 */
const SLABS = 4
const floorCache = new Map<string, Texture>()

/** 色味がわずかに違う石板を目地で割った床 */
export function getSlabFloorTexture(joint: string, toneA: string, toneB: string): Texture {
  const key = `${joint}|${toneA}|${toneB}`
  let texture = floorCache.get(key)
  if (texture) return texture

  texture = makeTexture(512, (ctx, random) => {
    const slab = 512 / SLABS
    ctx.fillStyle = joint
    ctx.fillRect(0, 0, 512, 512)
    for (let row = 0; row < SLABS; row += 1) {
      for (let col = 0; col < SLABS; col += 1) {
        const x = col * slab
        const y = row * slab
        ctx.save()
        ctx.beginPath()
        ctx.rect(x + 1, y + 1, slab - 2, slab - 2)
        ctx.clip()
        ctx.fillStyle = toneA
        ctx.fillRect(x, y, slab, slab)
        ctx.globalAlpha = random() * 0.8
        ctx.fillStyle = toneB
        ctx.fillRect(x, y, slab, slab)
        // 石の粒と、ごく薄い縞
        for (let i = 0; i < 260; i += 1) {
          ctx.globalAlpha = 0.015 + random() * 0.025
          ctx.fillStyle = random() > 0.5 ? '#ffffff' : '#000000'
          ctx.fillRect(x + random() * slab, y + random() * slab, 1, 1)
        }
        ctx.strokeStyle = random() > 0.5 ? '#ffffff' : '#000000'
        for (let i = 0; i < 3; i += 1) {
          ctx.globalAlpha = 0.028
          ctx.lineWidth = 1 + random() * 2
          const y0 = y + random() * slab
          ctx.beginPath()
          ctx.moveTo(x, y0)
          ctx.bezierCurveTo(
            x + slab * 0.3, y0 + (random() - 0.5) * 50,
            x + slab * 0.7, y0 + (random() - 0.5) * 50,
            x + slab, y0 + (random() - 0.5) * 60,
          )
          ctx.stroke()
        }
        ctx.restore()
      }
    }
  })
  floorCache.set(key, texture)
  return texture
}

/** 床の一辺（m）と石板の一辺（m）から繰り返し回数を設定した複製を返す */
export function getRepeatedSlabFloor(base: Texture, floorSize: number, slabSize: number) {
  const texture = base.clone()
  const repeat = floorSize / (slabSize * SLABS)
  texture.repeat.set(repeat, repeat)
  return texture
}

let plaster: Texture | null = null

/** 塗り壁・石の台のざらつき。頂点カラーに掛けるので白に近い無彩色 */
export function getPlasterTexture(): Texture {
  plaster ??= makeTexture(128, (ctx, random) => {
    ctx.fillStyle = '#f4f4f4'
    ctx.fillRect(0, 0, 128, 128)
    for (let i = 0; i < 900; i += 1) {
      ctx.globalAlpha = 0.03 + random() * 0.06
      ctx.fillStyle = random() > 0.5 ? '#ffffff' : '#555555'
      const w = 1 + random() * 5
      ctx.fillRect(random() * 128, random() * 128, w, 1 + random() * 2)
    }
  })
  return plaster
}

let carpet: Texture | null = null

/** ホテルやラウンジにあるような、ひし形を織り込んだじゅうたん。頂点カラーに掛ける */
export function getCarpetTexture(): Texture {
  carpet ??= makeTexture(256, (ctx, random) => {
    ctx.fillStyle = '#c4c4c4'
    ctx.fillRect(0, 0, 256, 256)
    const diamond = (x: number, y: number, r: number) => {
      ctx.beginPath()
      ctx.moveTo(x, y - r)
      ctx.lineTo(x + r, y)
      ctx.lineTo(x, y + r)
      ctx.lineTo(x - r, y)
      ctx.closePath()
    }
    for (const [x, y] of [[0, 0], [256, 0], [0, 256], [256, 256], [128, 128]]) {
      ctx.fillStyle = '#a2a2a2'
      diamond(x, y, 118)
      ctx.fill()
      ctx.strokeStyle = '#ececec'
      ctx.lineWidth = 5
      diamond(x, y, 100)
      ctx.stroke()
      ctx.fillStyle = '#dcdcdc'
      diamond(x, y, 34)
      ctx.fill()
      ctx.fillStyle = '#929292'
      diamond(x, y, 15)
      ctx.fill()
    }
    // 毛足のむら
    for (let i = 0; i < 5200; i += 1) {
      ctx.globalAlpha = 0.05 + random() * 0.08
      ctx.fillStyle = random() > 0.5 ? '#ffffff' : '#000000'
      ctx.fillRect(random() * 256, random() * 256, 1, 2)
    }
  })
  return carpet
}

let deck: Texture | null = null

/** 宇宙ステーションの床。継ぎ目とボルトのある金属板（4 × 4 枚）。頂点カラーに掛ける */
export function getDeckTexture(): Texture {
  deck ??= makeTexture(512, (ctx, random) => {
    ctx.fillStyle = '#4c5257'
    ctx.fillRect(0, 0, 512, 512)
    for (let row = 0; row < 4; row += 1) {
      for (let col = 0; col < 4; col += 1) {
        const x = col * 128
        const y = row * 128
        const tone = 206 + Math.floor(random() * 26)
        ctx.globalAlpha = 1
        ctx.fillStyle = `rgb(${tone},${tone},${tone})`
        ctx.fillRect(x + 2, y + 2, 124, 124)
        // 上と左の縁だけ明るくして、板の厚みを見せる
        ctx.globalAlpha = 0.5
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(x + 2, y + 2, 124, 2)
        ctx.fillRect(x + 2, y + 2, 2, 124)
        ctx.fillStyle = '#5b6268'
        for (const [bx, by] of [[12, 12], [112, 12], [12, 112], [112, 112]]) ctx.fillRect(x + bx, y + by, 4, 4)
        const kind = (row * 4 + col * 3) % 8
        if (kind === 1) {
          // 通気口
          ctx.globalAlpha = 0.6
          for (let i = 0; i < 6; i += 1) ctx.fillRect(x + 36, y + 38 + i * 9, 56, 4)
        } else if (kind === 5) {
          // 点検口のふた
          ctx.globalAlpha = 0.45
          ctx.lineWidth = 2
          ctx.strokeStyle = '#5b6268'
          ctx.strokeRect(x + 30, y + 30, 68, 68)
        }
        // 細かな擦れ
        ctx.fillStyle = '#ffffff'
        for (let i = 0; i < 26; i += 1) {
          ctx.globalAlpha = 0.06
          ctx.fillRect(x + 6 + random() * 90, y + 6 + random() * 114, 6 + random() * 24, 1)
        }
      }
    }
  })
  return deck
}

let stars: Texture | null = null

/** 星空と、うっすらした星雲 */
export function getStarTexture(): Texture {
  stars ??= makeTexture(1024, (ctx, random) => {
    ctx.fillStyle = '#060a14'
    ctx.fillRect(0, 0, 1024, 1024)
    const clouds = ['60,90,170', '110,60,150', '30,110,140']
    for (let i = 0; i < 16; i += 1) {
      const r = 110 + random() * 170
      const x = r + random() * (1024 - r * 2)
      const y = r + random() * (1024 - r * 2)
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, r)
      gradient.addColorStop(0, `rgba(${clouds[i % 3]},0.16)`)
      gradient.addColorStop(1, `rgba(${clouds[i % 3]},0)`)
      ctx.fillStyle = gradient
      ctx.fillRect(x - r, y - r, r * 2, r * 2)
    }
    const tints = ['#ffffff', '#cfe0ff', '#ffe9c9', '#ffffff']
    for (let i = 0; i < 1500; i += 1) {
      const big = random() > 0.95
      ctx.globalAlpha = big ? 0.95 : 0.25 + random() * 0.6
      ctx.fillStyle = tints[i % 4]
      const size = big ? 3 : 1 + Math.floor(random() * 2)
      ctx.fillRect(random() * 1020, random() * 1020, size, size)
    }
  })
  return stars
}

/** 絵 8 枚（展示室 4 × 2 枚）を 1 枚の画像にまとめたもの */
export const PAINTING_ATLAS = { columns: 4, rows: 2, order: ['blue', 'red', 'green', 'yellow'] as readonly string[] } as const

/** [地の色, 色面 3 つ] */
const PAINTING_COLORS: ReadonlyArray<ReadonlyArray<readonly [string, string, string, string]>> = [
  [['#1f3a5c', '#3f6ea3', '#8fb4d6', '#e3e0d2'], ['#dfe3e2', '#2c5282', '#6d97c0', '#16293f']],
  [['#7a2c24', '#c1543f', '#e39a78', '#f0dcc4'], ['#efe2d3', '#a83c30', '#d9785a', '#4f1c18']],
  [['#2f4a38', '#5f8a63', '#a9c49a', '#e8e4cf'], ['#e6e6d6', '#3f6b4b', '#86a97c', '#1e3326']],
  [['#8a6420', '#d3a23c', '#eccb7a', '#f6ecd2'], ['#f3ead6', '#c48f2a', '#e2b95a', '#553c12']],
]

let paintings: Texture | null = null

/** 色面だけの静かな抽象画。端をにじませて、絵の具の塗りに見せる */
export function getPaintingAtlas(): Texture {
  if (paintings) return paintings
  const size = 1024
  const cellW = size / PAINTING_ATLAS.columns
  const cellH = size / 4 / PAINTING_ATLAS.rows
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = cellH * PAINTING_ATLAS.rows
  const ctx = canvas.getContext('2d')
  const random = seeded(1874)
  const field = (x: number, y: number, w: number, h: number, color: string) => {
    if (!ctx) return
    ctx.fillStyle = color
    for (let i = 0; i < 26; i += 1) {
      ctx.globalAlpha = 0.16
      const j = () => (random() - 0.5) * 5
      ctx.fillRect(x + j(), y + j(), w + j(), h + j())
    }
    // 横方向の筆あと
    for (let i = 0; i < 90; i += 1) {
      ctx.globalAlpha = 0.05
      ctx.fillStyle = random() > 0.5 ? '#ffffff' : '#000000'
      ctx.fillRect(x + random() * w * 0.7, y + random() * h, w * (0.1 + random() * 0.3), 1)
    }
  }
  if (ctx) {
    PAINTING_COLORS.forEach((pair, column) =>
      pair.forEach(([ground, a, b, c], row) => {
        const x = column * cellW
        const y = row * cellH
        ctx.save()
        ctx.beginPath()
        ctx.rect(x, y, cellW, cellH)
        ctx.clip()
        ctx.globalAlpha = 1
        ctx.fillStyle = ground
        ctx.fillRect(x, y, cellW, cellH)
        if (row === 0) {
          // 横に並ぶ 3 つの色面
          field(x + 10, y + 12, cellW * 0.42, cellH - 24, a)
          field(x + cellW * 0.5, y + 12, cellW * 0.2, cellH - 24, b)
          field(x + cellW * 0.74, y + 12, cellW * 0.22, cellH - 24, c)
        } else {
          // 水平線のある景色のような重なり
          field(x + 12, y + 12, cellW - 24, cellH * 0.36, b)
          field(x + 12, y + cellH * 0.52, cellW - 24, cellH * 0.38, a)
          field(x + cellW * 0.62, y + cellH * 0.3, cellW * 0.14, cellH * 0.42, c)
        }
        ctx.restore()
      }),
    )
  }
  paintings = new CanvasTexture(canvas)
  paintings.colorSpace = SRGBColorSpace
  paintings.anisotropy = 4
  return paintings
}
