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

