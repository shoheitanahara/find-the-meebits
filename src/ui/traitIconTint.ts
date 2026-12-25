/**
 * トレイトアイコン（濃いグレーの立体＋白い模様の webp）を、指定の色や柄に塗り替える。
 * - 濃い部分（本体）: 明るさを陰影として残し、色（または柄の画像）を掛ける
 * - 明るい部分（白い模様）: 白のまま。本体が明るい色のときは濃い色にして見えるようにする
 * 結果は (アイコン, 色) ごとに data URL でキャッシュする。
 */

export type TraitTint = { kind: 'color'; hex: string } | { kind: 'pattern'; path: string }

const cache = new Map<string, Promise<string | null>>()
const imageCache = new Map<string, Promise<HTMLImageElement>>()

function loadImage(src: string) {
  let promise = imageCache.get(src)
  if (!promise) {
    promise = new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image()
      img.decoding = 'async'
      img.onload = () => resolve(img)
      img.onerror = reject
      img.src = src
    })
    imageCache.set(src, promise)
  }
  return promise
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.replace(/(.)/g, '$1$1') : h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function luminance(r: number, g: number, b: number) {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
}

function smoothstep(a: number, b: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** 本体の明るさのうち、色そのものに当たる明るさ（これより明るい面はハイライト、暗い面は影） */
const BODY_MID = 0.17

/**
 * @param mode 'part' = 濃いグレーの立体（服・帽子）、'hair' = 肌色の頭つきの髪（髪の部分だけ塗る）
 */
/**
 * 本体が明るいグレー（濃いグレーではない）で描かれたアイコン。
 * keepWhite: 本体より明るい白をロゴとして残すか（Meepet の顔は白い）
 */
const LIGHT_BODY_ICONS: { name: string; keepWhite: boolean }[] = [
  { name: '/shirt_snoutz_tee.webp', keepWhite: false },
  { name: '/shirt_meepet_tee.webp', keepWhite: true },
]

/** はっきり色のついた画素（ロゴの色） */
function isSaturated(r: number, g: number, b: number) {
  return Math.max(r, g, b) - Math.min(r, g, b) > 40
}

export function getTintedTraitIcon(
  path: string,
  tint: TraitTint,
  mode: 'part' | 'hair' = 'part',
): Promise<string | null> {
  const key = `${mode}|${path}|${tint.kind === 'color' ? tint.hex : tint.path}`
  let promise = cache.get(key)
  if (!promise) {
    promise = (mode === 'hair' && tint.kind === 'color' ? buildTintedHair(path, tint.hex) : buildTinted(path, tint)).catch(
      () => null,
    )
    cache.set(key, promise)
  }
  return promise
}

function readPixels(img: HTMLImageElement, w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d', { willReadFrequently: true })
  if (!g) return null
  g.drawImage(img, 0, 0, w, h)
  return { canvas: c, g, data: g.getImageData(0, 0, w, h) }
}

/** 2 値マスクの連結成分（4 近傍）。ラベル（0 = なし）と各成分の面積・範囲を返す */
function labelComponents(mask: Uint8Array, w: number, h: number) {
  const labels = new Int32Array(w * h)
  const comps: { area: number; minX: number; maxX: number; minY: number; maxY: number }[] = [
    { area: 0, minX: 0, maxX: 0, minY: 0, maxY: 0 },
  ]
  const stack: number[] = []
  for (let start = 0; start < mask.length; start += 1) {
    if (!mask[start] || labels[start]) continue
    const id = comps.length
    const comp = { area: 0, minX: w, maxX: 0, minY: h, maxY: 0 }
    comps.push(comp)
    labels[start] = id
    stack.push(start)
    while (stack.length) {
      const p = stack.pop() as number
      const x = p % w
      const y = (p - x) / w
      comp.area += 1
      if (x < comp.minX) comp.minX = x
      if (x > comp.maxX) comp.maxX = x
      if (y < comp.minY) comp.minY = y
      if (y > comp.maxY) comp.maxY = y
      const next = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1]
      for (const n of next) {
        if (n >= 0 && mask[n] && !labels[n]) {
          labels[n] = id
          stack.push(n)
        }
      }
    }
  }
  return { labels, comps }
}

/**
 * 髪のアイコンは肌色の頭と目も描かれていて、肌の色も頭の位置もアイコンごとに違う。
 * 1. 濃い色の小さな縦長のかたまり＝目を探す
 * 2. 目の下（口のあたり＝必ず肌）の色味を肌の色とする
 * 3. 肌と色味が違う所・肌よりずっと暗い所のうち、大きなかたまりだけを髪として塗る（目は小さいので残る）
 */
/**
 * 暗いかたまりのすぐ下（ほお）が、明るく平らな色か。
 * 目の下は必ず肌で色がそろう。髪のすき間なら、下もばらばらの髪。
 * （目の上や横は前髪がかかることがあるので見ない）
 */
function ringUniformity(
  px: Uint8ClampedArray,
  lum: Float32Array,
  w: number,
  h: number,
  c: { minX: number; maxX: number; minY: number; maxY: number },
) {
  const pad = Math.max(3, Math.round((c.maxX - c.minX + 1) * 0.8))
  const x0 = Math.max(0, c.minX - pad)
  const x1 = Math.min(w - 1, c.maxX + pad)
  const y0 = Math.min(h - 1, c.maxY + 2)
  const y1 = Math.min(h - 1, c.maxY + 2 + pad)
  const samples: [number, number, number][] = []
  let bright = 0
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const p = y * w + x
      const i = p * 4
      if (px[i + 3] < 250) continue
      const sum = px[i] + px[i + 1] + px[i + 2] + 1
      samples.push([px[i] / sum, px[i + 1] / sum, lum[p]])
      if (lum[p] > 0.5) bright += 1
    }
  }
  if (samples.length < 8) return { ok: false, spread: 1 }
  let mr = 0
  let mg = 0
  for (const [r, g] of samples) {
    mr += r
    mg += g
  }
  mr /= samples.length
  mg /= samples.length
  let spread = 0
  for (const [r, g, l] of samples) spread += Math.abs(r - mr) + Math.abs(g - mg) + Math.abs(l - 0.75) * 0.1
  spread /= samples.length
  // 帯の大半が明るく、色がそろっていれば目のまわり
  return { ok: bright / samples.length > 0.55 && spread < 0.05, spread }
}

async function buildTintedHair(path: string, hex: string): Promise<string | null> {
  const icon = await loadImage(path)
  const w = icon.naturalWidth
  const h = icon.naturalHeight
  if (!w || !h) return null
  const main = readPixels(icon, w, h)
  if (!main) return null
  const px = main.data.data
  const n = w * h

  let opaque = 0
  const lum = new Float32Array(n)
  for (let p = 0, i = 0; p < n; p += 1, i += 4) {
    lum[p] = luminance(px[i], px[i + 1], px[i + 2])
    if (px[i + 3] > 128) opaque += 1
  }
  if (opaque === 0) return null

  // 1. 目
  const dark = new Uint8Array(n)
  for (let p = 0; p < n; p += 1) dark[p] = px[p * 4 + 3] > 200 && lum[p] < 0.3 ? 1 : 0
  const darkComps = labelComponents(dark, w, h)
  const eyes = darkComps.comps
    .map((c, id) => ({ ...c, id }))
    .filter((c) => {
      if (c.id === 0) return false
      const bw = c.maxX - c.minX + 1
      const bh = c.maxY - c.minY + 1
      return c.area > opaque * 0.0008 && c.area < opaque * 0.02 && bh >= bw * 1.2 && c.area > bw * bh * 0.6
    })
    // 目は平らな肌に囲まれている。髪のすき間の暗い所は、まわりが凸凹の髪なので外す
    .map((c) => ({ ...c, ring: ringUniformity(px, lum, w, h, c) }))
    .filter((c) => c.ring.ok)
    .sort((a, b) => a.ring.spread - b.ring.spread)
    .slice(0, 2)
  // 2. 目の下の肌の色味と明るさ（目が見つからないときは、明るい暖色のいちばん多い色）
  let sr = 0
  let sg = 0
  let sb = 0
  let sl = 0
  let count = 0
  const addSkin = (p: number) => {
    const i = p * 4
    const sum = px[i] + px[i + 1] + px[i + 2] + 1
    sr += px[i] / sum
    sg += px[i + 1] / sum
    sb += px[i + 2] / sum
    sl += lum[p]
    count += 1
  }
  if (eyes.length > 0) {
    const eyeMinX = Math.min(...eyes.map((e) => e.minX))
    const eyeMaxX = Math.max(...eyes.map((e) => e.maxX))
    const eyeMaxY = Math.max(...eyes.map((e) => e.maxY))
    const y0 = Math.round(eyeMaxY + h * 0.04)
    const y1 = Math.round(eyeMaxY + h * 0.12)
    for (let y = y0; y < Math.min(h, y1); y += 1) {
      for (let x = eyeMinX; x <= eyeMaxX; x += 1) {
        const p = y * w + x
        if (px[p * 4 + 3] >= 250) addSkin(p)
      }
    }
  }
  if (count === 0) {
    const bins = new Map<number, number[]>()
    for (let p = 0, i = 0; p < n; p += 1, i += 4) {
      if (px[i + 3] < 250 || lum[p] < 0.35) continue
      const sum = px[i] + px[i + 1] + px[i + 2] + 1
      if ((px[i] - px[i + 2]) / sum < 0.1) continue
      const key = Math.round((px[i] / sum) * 60) * 100 + Math.round((px[i + 1] / sum) * 60)
      const list = bins.get(key) ?? []
      list.push(p)
      bins.set(key, list)
    }
    // 肌は髪より明るいことが多い。ある程度の広さがある色のうち、いちばん明るいもの
    const meanLum = (list: number[]) => list.reduce((acc, p) => acc + lum[p], 0) / list.length
    const lists = [...bins.values()]
    const wide = lists.filter((list) => list.length > opaque * 0.03)
    const best = (wide.length > 0 ? wide : lists).sort((a, b) =>
      wide.length > 0 ? meanLum(b) - meanLum(a) : b.length - a.length,
    )[0]
    if (!best) return null
    for (const p of best) addSkin(p)
  }
  sr /= count
  sg /= count
  sb /= count
  sl /= count

  // 3. 髪らしさ（0..1）と、大きなかたまりだけ残すためのマスク
  const hairness = new Float32Array(n)
  const solid = new Uint8Array(n)
  for (let p = 0, i = 0; p < n; p += 1, i += 4) {
    if (px[i + 3] === 0) continue
    const sum = px[i] + px[i + 1] + px[i + 2] + 1
    const d = Math.abs(px[i] / sum - sr) + Math.abs(px[i + 1] / sum - sg) + Math.abs(px[i + 2] / sum - sb)
    // 肌の陰の面は明るさが半分くらいまで下がるので、それよりずっと暗ければ髪
    const v = Math.max(smoothstep(0.075, 0.11, d), 1 - smoothstep(sl * 0.5, sl * 0.65, lum[p]))
    hairness[p] = v
    if (v > 0.5) solid[p] = 1
  }
  const hairComps = labelComponents(solid, w, h)
  const big = new Uint8Array(hairComps.comps.length)
  hairComps.comps.forEach((c, id) => {
    if (id > 0 && c.area > opaque * 0.025) big[id] = 1
  })
  const isBig = (p: number) => big[hairComps.labels[p]] === 1

  const hairMask = new Float32Array(n)
  const hairLums: number[] = []
  for (let p = 0; p < n; p += 1) {
    const v = hairness[p]
    if (v === 0) continue
    if (solid[p]) {
      if (!isBig(p)) continue
      hairMask[p] = v
      hairLums.push(lum[p])
      continue
    }
    // ふち（半分だけ髪らしい所）は、隣が髪のかたまりのときだけ
    const x = p % w
    const y = (p - x) / w
    const near =
      (x > 0 && isBig(p - 1)) || (x < w - 1 && isBig(p + 1)) || (y > 0 && isBig(p - w)) || (y < h - 1 && isBig(p + w))
    if (near) hairMask[p] = v
  }
  if (hairLums.length === 0) return null
  hairLums.sort((a, b) => a - b)
  // 髪の元の色はアイコンごとに違うので、髪の明るさの中央値を基準に陰影をつける
  const hairMid = Math.max(0.04, hairLums[Math.floor(hairLums.length / 2)])
  const [tr, tg, tb] = hexToRgb(hex)

  for (let p = 0, i = 0; p < n; p += 1, i += 4) {
    const m = hairMask[p]
    if (m === 0) continue
    const shade = Math.min(1.3, Math.max(0.45, 0.25 + 0.75 * (lum[p] / hairMid)))
    px[i] = px[i] + (Math.min(255, tr * shade) - px[i]) * m
    px[i + 1] = px[i + 1] + (Math.min(255, tg * shade) - px[i + 1]) * m
    px[i + 2] = px[i + 2] + (Math.min(255, tb * shade) - px[i + 2]) * m
  }

  main.g.putImageData(main.data, 0, 0)
  return main.canvas.toDataURL('image/png')
}

async function buildTinted(path: string, tint: TraitTint): Promise<string | null> {
  const icon = await loadImage(path)
  const w = icon.naturalWidth
  const h = icon.naturalHeight
  if (!w || !h) return null

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const g = canvas.getContext('2d', { willReadFrequently: true })
  if (!g) return null
  g.drawImage(icon, 0, 0)
  const data = g.getImageData(0, 0, w, h)
  const px = data.data

  // 柄はアイコンの大きさに合わせて並べ、本体の色として読む
  let pattern: Uint8ClampedArray | null = null
  let flat: [number, number, number] = [128, 128, 128]
  if (tint.kind === 'pattern') {
    const img = await loadImage(tint.path)
    const pc = document.createElement('canvas')
    pc.width = w
    pc.height = h
    const pg = pc.getContext('2d', { willReadFrequently: true })
    if (!pg) return null
    // 柄は少し大きめのタイルで敷く（細かすぎると模様に見えない）
    const tile = Math.round(w * 0.5)
    for (let y = 0; y < h; y += tile) {
      for (let x = 0; x < w; x += tile) pg.drawImage(img, x, y, tile, tile)
    }
    pattern = pg.getImageData(0, 0, w, h).data
  } else {
    flat = hexToRgb(tint.hex)
  }

  // 本体が明るいグレーで描かれたアイコン（Snoutz Tee・Meepet Tee）は、明るい所に色を塗る
  const lightIcon = LIGHT_BODY_ICONS.find((icon) => path.endsWith(icon.name))
  const lightBody = lightIcon !== undefined
  let lightMid = 0.8
  if (lightBody) {
    const ls: number[] = []
    for (let i = 0; i < px.length; i += 16) {
      if (px[i + 3] < 250 || isSaturated(px[i], px[i + 1], px[i + 2])) continue
      const L = luminance(px[i], px[i + 1], px[i + 2])
      if (L > 0.45) ls.push(L)
    }
    ls.sort((a, b) => a - b)
    if (ls.length > 0) lightMid = ls[Math.floor(ls.length / 2)]
  }

  // 本体がほぼ白のときだけ、模様は濃い色に（黄色やグレーの服は、実物どおり白い模様のまま）
  const bodyLum =
    tint.kind === 'color' ? luminance(flat[0], flat[1], flat[2]) : 0.45
  const detail: [number, number, number] =
    bodyLum > 0.86 ? [43, 43, 46] : [250, 250, 250]

  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] === 0) continue
    // ロゴの色（Snoutz のオレンジ、インベーダーのミントなど）は服の色に関係なくそのまま
    if (isSaturated(px[i], px[i + 1], px[i + 2])) continue
    const L = luminance(px[i], px[i + 1], px[i + 2])
    if (lightBody) {
      // 本体 = 明るいグレーの面（陰の面も含む）。ずっと暗い線・ずっと明るい白はロゴなので残す
      const body =
        smoothstep(0.22, 0.32, L) *
        (lightIcon?.keepWhite ? 1 - smoothstep(lightMid * 1.1, lightMid * 1.18, L) : 1)
      if (body === 0) continue
      const shade = Math.min(1.25, Math.max(0.35, L / lightMid))
      const tr = (pattern ? pattern[i] : flat[0]) * shade
      const tg = (pattern ? pattern[i + 1] : flat[1]) * shade
      const tb = (pattern ? pattern[i + 2] : flat[2]) * shade
      px[i] = px[i] + (Math.min(255, tr) - px[i]) * body
      px[i + 1] = px[i + 1] + (Math.min(255, tg) - px[i + 1]) * body
      px[i + 2] = px[i + 2] + (Math.min(255, tb) - px[i + 2]) * body
      continue
    }
    // 0 = 本体、1 = 白い模様（境目はなめらかに）
    const t = smoothstep(0.36, 0.62, L)
    const shade = Math.min(1.35, Math.max(0.32, L / BODY_MID))
    const cr = pattern ? pattern[i] : flat[0]
    const cg = pattern ? pattern[i + 1] : flat[1]
    const cb = pattern ? pattern[i + 2] : flat[2]
    const r = Math.min(255, cr * shade)
    const gg = Math.min(255, cg * shade)
    const b = Math.min(255, cb * shade)
    px[i] = r + (detail[0] - r) * t
    px[i + 1] = gg + (detail[1] - gg) * t
    px[i + 2] = b + (detail[2] - b) * t
  }

  g.putImageData(data, 0, 0)
  return canvas.toDataURL('image/png')
}
