import { CanvasTexture, SRGBColorSpace } from 'three'

/**
 * Meebits ロゴ（真四角に縦長の目 2 つ。ポップコーンカップと同じ意匠）を Canvas で描く。
 * 画像ファイルは使わない。色の組み合わせごとに 1 枚だけ作って使い回す。
 */
function drawLogoMark(g: CanvasRenderingContext2D, cx: number, cy: number, size: number, fg: string, bg: string) {
  const half = size / 2
  // 角は丸めない（Meebits のロゴは真四角）
  g.fillStyle = fg
  g.fillRect(cx - half, cy - half, size, size)
  g.fillStyle = bg
  const eyeW = size * 0.16
  const eyeH = size * 0.42
  g.fillRect(cx - size * 0.24 - eyeW / 2, cy - eyeH / 2 - size * 0.04, eyeW, eyeH)
  g.fillRect(cx + size * 0.24 - eyeW / 2, cy - eyeH / 2 - size * 0.04, eyeW, eyeH)
}

/** Stylized の 4 色ストライプ */
const STYLIZED_COLORS = ['#e8a25a', '#f0525a', '#f052e8', '#a334f0'] as const

/**
 * Snoutz のロゴ: 横長の四角い鼻（Meebits の顔より横に広い）に、縦長の鼻の穴が 2 つ。
 * 穴は地の色で抜く。size = 高さ（幅はその 1.2 倍）。角は丸めない。
 */
function drawSnoutzMark(g: CanvasRenderingContext2D, cx: number, cy: number, size: number, fg: string, bg: string) {
  const h = size
  const w = size * 1.2
  g.fillStyle = fg
  g.fillRect(cx - w / 2, cy - h / 2, w, h)
  g.fillStyle = bg
  const holeW = w * 0.18
  const holeH = h * 0.56
  for (const side of [-1, 1]) {
    g.fillRect(cx + side * w * 0.25 - holeW / 2, cy - holeH / 2, holeW, holeH)
  }
}

/**
 * Snoutz のモノグラム柄: 鼻のロゴを格子に敷き詰め、市松に 90° 回したものを混ぜる。
 * cell = 1 マスの大きさ（px）。stretchY は風船のように縦に伸びる面で縦を縮める倍率。
 */
function drawSnoutzMonogram(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  cell: number,
  ink: string,
  bg: string,
  stretchY = 1,
  /** 柄を置く縦の範囲（0〜1）。指定すると、その中に行を均等に収める（缶の縁にかけない） */
  band?: readonly [number, number],
  /** 貼ったときに横へ伸びる倍率（缶は 1 周が高さより長いぶん横に伸びる）。先に縮めて描き、縦横の向きで形を同じにする */
  stretchX = 1,
) {
  g.fillStyle = bg
  g.fillRect(0, 0, w, h)
  const cellY = cell / stretchY
  const cols = Math.round(w / cell)
  const stepX = w / cols
  const top = band ? band[0] * h : 0
  const areaH = band ? (band[1] - band[0]) * h : h
  const rows = band ? Math.max(1, Math.round(areaH / cellY)) : Math.ceil(h / cellY)
  const stepY = band ? areaH / rows : cellY
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      g.save()
      g.translate((i + 0.5) * stepX, top + (j + 0.5) * stepY)
      // 伸びを打ち消してから回すので、横向きも縦向きも同じロゴ（向きだけ違う）
      g.scale(1 / stretchX, 1 / stretchY)
      if ((i + j) % 2 === 1) g.rotate(Math.PI / 2)
      drawSnoutzMark(g, 0, 0, cell * 0.66, ink, bg)
      g.restore()
    }
  }
}

/**
 * 缶のラベル（512×256）を貼ったときの横の伸び:
 * 1 周（2π × 半径 0.042）÷ 512px と、ラベルの高さ（0.86 × 0.13）÷ 256px の比 ≈ 1.18
 */
const CAN_LABEL_STRETCH_X = (2 * Math.PI * 0.042) / 512 / ((0.86 * 0.13) / 256)

/** Snoutz モノグラムの缶（白地に紺の鼻のロゴを敷き詰め、上下に紺の帯） */
export function getSnoutzMonogramCanTexture(bg: string, ink: string) {
  return cached(
    `can-snoutz-mono:${bg}:${ink}`,
    (g, w, h) => {
      // 柄は上下の紺の帯のあいだだけ（帯と縁にかからないよう、少しすき間をあける）
      drawSnoutzMonogram(g, w, h, w / 7, ink, bg, 1, [0.12, 0.88], CAN_LABEL_STRETCH_X)
      g.fillStyle = ink
      g.fillRect(0, 0, w, h * 0.07)
      g.fillRect(0, h * 0.93, w, h * 0.07)
    },
    512,
    256,
  )
}

/**
 * Punk のゾンビの顔（ピクセル）: 緑の隈に赤と黒の目、黒い鼻と口、口の端から緑のしずく。
 * size = 高さ（幅は約 0.5 倍）。
 */
const PUNK = { green: '#7a9e5c', red: '#e2453c', black: '#22222e' } as const
function drawPunkFace(g: CanvasRenderingContext2D, cx: number, cy: number, size: number) {
  const u = size / 12.2
  const x0 = cx - 3.1 * u
  const y0 = cy - 6.1 * u
  const rects: [string, number, number, number, number][] = [
    [PUNK.green, 0, 0, 2, 1.4],
    [PUNK.red, 0, 1.4, 1, 1.3],
    [PUNK.black, 1, 1.4, 1, 1.3],
    [PUNK.green, 0, 2.7, 1, 1.7],
    [PUNK.green, 4.2, 0, 2, 1.4],
    [PUNK.red, 4.2, 1.4, 1, 1.3],
    [PUNK.black, 5.2, 1.4, 1, 1.3],
    [PUNK.green, 4.2, 2.7, 1, 1.7],
    [PUNK.black, 2.15, 5.6, 2, 1.3],
    [PUNK.black, 1, 9.6, 3.2, 1.3],
    [PUNK.green, 1, 10.9, 1, 1.3],
  ]
  for (const [c, x, y, w, h] of rects) {
    g.fillStyle = c
    g.fillRect(x0 + x * u, y0 + y * u, w * u + 0.5, h * u + 0.5)
  }
}

/**
 * Glyph の紋様（15×15 のピクセル）: 四隅のかぎ、辺の中央の点、ひし形に並んだ 4 つの X と、そのあいだの点。
 * size = 一辺。
 */
const GLYPH_CELLS: [number, number][] = (() => {
  const cells: [number, number][] = [
    [0, 0], [1, 0], [0, 1],
    [13, 0], [14, 0], [14, 1],
    [0, 13], [0, 14], [1, 14],
    [14, 13], [13, 14], [14, 14],
    [7, 0], [7, 14], [0, 7], [14, 7],
    [5, 5], [9, 5], [5, 9], [9, 9],
  ]
  for (const [cx, cy] of [[7, 3], [3, 7], [11, 7], [7, 11]] as const) {
    cells.push([cx, cy], [cx - 1, cy - 1], [cx + 1, cy - 1], [cx - 1, cy + 1], [cx + 1, cy + 1])
  }
  return cells
})()
function drawGlyphMark(g: CanvasRenderingContext2D, cx: number, cy: number, size: number, ink: string) {
  const px = size / 15
  const x0 = cx - size / 2
  const y0 = cy - size / 2
  g.fillStyle = ink
  for (const [x, y] of GLYPH_CELLS) g.fillRect(x0 + x * px, y0 + y * px, px + 0.5, px + 0.5)
}

/** Punk の缶（ミントにゾンビの顔、上下に黒い帯） */
export function getPunkCanTexture(mint: string, dark: string) {
  return cached(
    `can-punk:${mint}:${dark}`,
    (g, w, h) => {
      g.fillStyle = mint
      g.fillRect(0, 0, w, h)
      g.fillStyle = dark
      g.fillRect(0, 0, w, h * 0.06)
      g.fillRect(0, h * 0.94, w, h * 0.06)
      for (const cx of [w * 0.25, w * 0.75]) drawPunkFace(g, cx, h * 0.5, h * 0.74)
    },
    256,
    128,
  )
}

/** Glyph の缶（白に紺の紋様、上下に紺の帯） */
export function getGlyphCanTexture(white: string, ink: string) {
  return cached(
    `can-glyph:${white}:${ink}`,
    (g, w, h) => {
      g.fillStyle = white
      g.fillRect(0, 0, w, h)
      g.fillStyle = ink
      g.fillRect(0, 0, w, h * 0.06)
      g.fillRect(0, h * 0.94, w, h * 0.06)
      for (const cx of [w * 0.25, w * 0.75]) drawGlyphMark(g, cx, h * 0.5, h * 0.66, ink)
    },
    256,
    128,
  )
}

/** Zombie Punk の自販機の看板（黒地にゾンビの顔＋ ZOMBIE PUNK） */
export function getPunkSignTexture(dark: string, mint: string) {
  return cached(
    `vsign-punk:${dark}:${mint}`,
    (g, w, h) => {
      g.fillStyle = dark
      g.fillRect(0, 0, w, h)
      g.fillStyle = mint
      g.fillRect(h * 0.28, h * 0.08, h * 0.56, h * 0.84)
      drawPunkFace(g, h * 0.56, h / 2, h * 0.74)
      g.fillStyle = mint
      g.font = `700 ${Math.round(h * 0.22)}px system-ui, sans-serif`
      g.textAlign = 'left'
      g.textBaseline = 'middle'
      g.fillText('ZOMBIE', h * 1.1, h * 0.32)
      g.font = `900 ${Math.round(h * 0.4)}px system-ui, sans-serif`
      g.fillText('PUNK', h * 1.08, h * 0.66)
    },
    256,
    96,
  )
}

/** Glyph の自販機の看板（白地に紺の紋様＋ GLYPH） */
export function getGlyphSignTexture(ink: string, white: string) {
  return cached(
    `vsign-glyph:${ink}:${white}`,
    (g, w, h) => {
      g.fillStyle = white
      g.fillRect(0, 0, w, h)
      drawGlyphMark(g, h * 0.6, h / 2, h * 0.72, ink)
      g.fillStyle = ink
      g.font = `900 ${Math.round(h * 0.38)}px system-ui, sans-serif`
      g.textAlign = 'left'
      g.textBaseline = 'middle'
      g.fillText('GLYPH', h * 1.12, h * 0.54)
    },
    256,
    96,
  )
}

/** 瓶のラベル（Punk / Glyph 版）。どこから見えるよう 4 か所にマーク */
export function getDesignBottleLabelTexture(design: 'punk' | 'glyph') {
  return cached(
    `bottle-${design}`,
    (g, w, h) => {
      g.fillStyle = design === 'punk' ? '#b7d3ae' : '#f3f3f7'
      g.fillRect(0, 0, w, h)
      g.fillStyle = design === 'punk' ? '#262833' : '#24263c'
      g.fillRect(0, h * 0.04, w, h * 0.05)
      g.fillRect(0, h * 0.91, w, h * 0.05)
      for (let i = 0; i < 4; i += 1) {
        const cx = (w / 4) * (i + 0.5)
        if (design === 'punk') drawPunkFace(g, cx, h / 2, h * 0.78)
        else drawGlyphMark(g, cx, h / 2, h * 0.72, '#24263c')
      }
    },
    1024,
    176,
  )
}

/** Stylized のロゴ: 4 色を横に並べたストライプ。地の色に埋もれないよう細い縁取り。w = 全体の幅 */
function drawStylizedMark(g: CanvasRenderingContext2D, cx: number, cy: number, w: number, edge: string) {
  const cell = w / 4
  const h = cell * 0.85
  const left = cx - w / 2
  const top = cy - h / 2
  const pad = Math.max(2, cell * 0.08)
  g.fillStyle = edge
  g.fillRect(left - pad, top - pad, w + pad * 2, h + pad * 2)
  STYLIZED_COLORS.forEach((c, i) => {
    g.fillStyle = c
    g.fillRect(left + cell * i, top, cell + 0.5, h)
  })
}

/** ブランドのマーク（ロゴ部分だけ）。size はおおよその高さ */
function drawBrandMark(
  g: CanvasRenderingContext2D,
  brand: 'meebits' | 'snoutz' | 'stylized',
  cx: number,
  cy: number,
  size: number,
  fg: string,
  bg: string,
) {
  if (brand === 'meebits') drawLogoMark(g, cx, cy, size, fg, bg)
  else if (brand === 'snoutz') drawSnoutzMark(g, cx, cy, size * 0.9, fg, bg)
  else drawStylizedMark(g, cx, cy, size * 1.25, fg)
}

const BRAND_NAME = { meebits: 'MEEBITS', snoutz: 'SNOUTZ', stylized: 'STYLIZED' } as const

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

/**
 * 瓶の胴に巻く紙ラベル（横 = 円周）。どこから見てもロゴが見えるよう 4 か所に入れる。
 * 角丸なしの Meebits ロゴ + MEEBITS の文字、上下に細い罫線。
 */
export function getBottleLabelTexture(paper: string, ink: string) {
  return cached(
    `bottle:${paper}:${ink}`,
    (g, w, h) => {
      g.fillStyle = paper
      g.fillRect(0, 0, w, h)
      g.fillStyle = ink
      g.fillRect(0, h * 0.07, w, h * 0.045)
      g.fillRect(0, h * 0.885, w, h * 0.045)
      const cell = w / 4
      const brands: (keyof typeof BRAND_NAME)[] = ['meebits', 'meebits', 'meebits', 'meebits']
      brands.forEach((brand, i) => {
        const cx = cell * (i + 0.5)
        const logo = h * 0.5
        const markX = cx - cell * 0.24
        drawBrandMark(g, brand, markX, h / 2, logo, ink, paper)
        g.fillStyle = ink
        g.font = `900 ${Math.round(h * 0.25)}px system-ui, sans-serif`
        g.textAlign = 'left'
        g.textBaseline = 'middle'
        g.fillText(BRAND_NAME[brand], markX + logo * (brand === 'stylized' ? 0.78 : 0.68), h * 0.52)
      })
    },
    1024,
    176,
  )
}

/**
 * Snoutz の缶: 白い缶に、オレンジの鼻のロゴと SNOUTZ。上下にオレンジの帯。
 * ロゴは Meebits の缶と同じく 1/4 と 3/4（正面と背面）。
 */
export function getSnoutzCanTexture(white: string, orange: string) {
  return cached(
    `can-snoutz:${white}:${orange}`,
    (g, w, h) => {
      g.fillStyle = white
      g.fillRect(0, 0, w, h)
      g.fillStyle = orange
      g.fillRect(0, 0, w, h * 0.1)
      g.fillRect(0, h * 0.9, w, h * 0.1)
      for (const cx of [w * 0.25, w * 0.75]) {
        drawSnoutzMark(g, cx, h * 0.4, h * 0.32, orange, white)
        g.fillStyle = orange
        g.font = `900 ${Math.round(h * 0.13)}px system-ui, sans-serif`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText('SNOUTZ', cx, h * 0.74)
      }
    },
    256,
    128,
  )
}

/**
 * Stylized の缶: ラベンダーの缶に、胸の 4 色ストライプ。横には袖のような 4 色の点。下に STYLIZED。
 */
export function getStylizedCanTexture(lavender: string, indigo: string) {
  return cached(
    `can-stylized:${lavender}:${indigo}`,
    (g, w, h) => {
      g.fillStyle = lavender
      g.fillRect(0, 0, w, h)
      g.fillStyle = indigo
      g.fillRect(0, h * 0.08, w, h * 0.035)
      g.fillRect(0, h * 0.885, w, h * 0.035)
      for (const cx of [w * 0.25, w * 0.75]) {
        drawStylizedMark(g, cx, h * 0.38, w * 0.2, lavender)
        g.fillStyle = indigo
        g.font = `900 ${Math.round(h * 0.12)}px system-ui, sans-serif`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText('STYLIZED', cx, h * 0.66)
      }
      // 袖の点（側面、縦に 4 つ）
      for (const cx of [w * 0.5, 0, w]) {
        STYLIZED_COLORS.forEach((c, i) => {
          g.fillStyle = c
          const s = h * 0.07
          g.fillRect(cx - s / 2, h * 0.2 + i * h * 0.15, s, s)
        })
      }
    },
    256,
    128,
  )
}

/** Snoutz の自販機の看板（オレンジ地に白い鼻のロゴ＋ SNOUTZ SODA） */
export function getSnoutzSignTexture(orange: string, white: string) {
  return cached(
    `vsign-snoutz:${orange}:${white}`,
    (g, w, h) => {
      g.fillStyle = orange
      g.fillRect(0, 0, w, h)
      drawSnoutzMark(g, h * 0.66, h / 2, h * 0.56, white, orange)
      g.fillStyle = white
      g.font = `900 ${Math.round(h * 0.34)}px system-ui, sans-serif`
      g.textAlign = 'left'
      g.textBaseline = 'middle'
      g.fillText('SNOUTZ', h * 1.14, h * 0.4)
      g.font = `700 ${Math.round(h * 0.2)}px system-ui, sans-serif`
      g.fillText('SODA', h * 1.16, h * 0.74)
    },
    256,
    96,
  )
}

/** Stylized の自販機の看板（藍色の地に 4 色ストライプ＋ STYLIZED） */
export function getStylizedSignTexture(indigo: string, light: string) {
  return cached(
    `vsign-stylized:${indigo}:${light}`,
    (g, w, h) => {
      g.fillStyle = indigo
      g.fillRect(0, 0, w, h)
      drawStylizedMark(g, w / 2, h * 0.3, w * 0.42, indigo)
      g.fillStyle = light
      g.font = `900 ${Math.round(h * 0.3)}px system-ui, sans-serif`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText('STYLIZED', w / 2, h * 0.7)
    },
    256,
    96,
  )
}

/** ブランドの風船（Snoutz = オレンジに白い鼻のロゴ、Stylized = ラベンダーに 4 色ストライプ） */
export function getBrandBalloonTexture(
  brand: 'snoutz' | 'snoutzMonogram' | 'stylized' | 'punk' | 'glyph',
  bg: string,
) {
  return cached(
    `balloon-${brand}:${bg}`,
    (g, w, h) => {
      if (brand === 'punk' || brand === 'glyph') {
        g.fillStyle = bg
        g.fillRect(0, 0, w, h)
        for (const cx of [w * 0.25, w * 0.75]) {
          g.save()
          g.translate(cx, h * 0.48)
          g.scale(1.1, 1 / BALLOON_STRETCH_Y)
          if (brand === 'punk') drawPunkFace(g, 0, 0, h * 0.5)
          else drawGlyphMark(g, 0, 0, h * 0.36, '#24263c')
          g.restore()
        }
        return
      }
      if (brand === 'snoutzMonogram') {
        // 白い風船に紺のモノグラム（赤道まわりで正しい比率になるよう縦を縮める）
        drawSnoutzMonogram(g, w, h, w / 6, '#2b2e4f', bg, BALLOON_STRETCH_Y)
        return
      }
      g.fillStyle = bg
      g.fillRect(0, 0, w, h)
      for (const cx of [w * 0.25, w * 0.75]) {
        g.save()
        g.translate(cx, h * 0.47)
        g.scale(1, 1 / BALLOON_STRETCH_Y)
        if (brand === 'snoutz') {
          // 球の丸みで横が縮んで縦長に見えるので、小さめにして横へ少し広げる
          g.scale(1.15, 1)
          drawSnoutzMark(g, 0, 0, h * 0.26, '#fbf8f2', bg)
        }
        else drawStylizedMark(g, 0, 0, h * 0.62, '#fbf8f2')
        g.restore()
      }
    },
    512,
    256,
  )
}

/** Meebits のロゴ＋ワードマーク（横長の看板用。角丸なし） */
export function getMeebitsWordmarkTexture(bg: string, fg: string) {
  return cached(
    `wordmark:${bg}:${fg}`,
    (g, w, h) => {
      g.fillStyle = bg
      g.fillRect(0, 0, w, h)
      const logo = h * 0.56
      g.font = `900 ${Math.round(h * 0.42)}px system-ui, sans-serif`
      const text = 'MEEBITS'
      const tw = g.measureText(text).width
      const gap = h * 0.22
      const left = (w - (logo + gap + tw)) / 2
      drawLogoMark(g, left + logo / 2, h / 2, logo, fg, bg)
      g.fillStyle = fg
      g.textAlign = 'left'
      g.textBaseline = 'middle'
      g.fillText(text, left + logo + gap, h * 0.53)
    },
    512,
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

/** 自販機の取り出し口の上の味の名前（白地に缶の色の文字） */
export function getVendingFlavorTexture(text: string, color: string) {
  return cached(
    `vflavor:${text}:${color}`,
    (g, w, h) => {
      g.fillStyle = '#f7f5f0'
      g.fillRect(0, 0, w, h)
      g.fillStyle = color
      g.fillRect(0, 0, h * 0.18, h)
      g.fillRect(w - h * 0.18, 0, h * 0.18, h)
      let size = Math.round(h * 0.62)
      g.font = `800 ${size}px system-ui, sans-serif`
      while (g.measureText(text).width > w * 0.84 && size > 10) {
        size -= 2
        g.font = `800 ${size}px system-ui, sans-serif`
      }
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(text, w / 2, h * 0.54)
    },
    512,
    100,
  )
}

/**
 * 風船の模様（球に巻く equirect。正面と背面に Meebits ロゴ）。
 * 横 256 = 一周、縦 128 = 半周なので赤道付近は 1px が縦横同じ長さ。
 * 風船は縦に 1.16 倍のばしてあるので、そのぶん縦を縮めて描くと真四角に見える。
 */
const BALLOON_STRETCH_Y = 1.16

export function getBalloonLogoTexture(bg: string, fg: string) {
  return cached(
    `balloon:${bg}:${fg}`,
    (g, w, h) => {
      g.fillStyle = bg
      g.fillRect(0, 0, w, h)
      for (const cx of [w * 0.25, w * 0.75]) {
        g.save()
        g.translate(cx, h * 0.47)
        g.scale(1, 1 / BALLOON_STRETCH_Y)
        drawLogoMark(g, 0, 0, h * 0.3, fg, bg)
        g.restore()
      }
    },
    512,
    256,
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
