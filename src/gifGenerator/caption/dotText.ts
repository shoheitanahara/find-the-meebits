import '@fontsource/press-start-2p/400.css'
import '@fontsource/dotgothic16/400.css'

/**
 * ドットフォント。英数字は太い 8 ドット、日本語などは 16 ドット。
 * 16 ドットの字は線が細いので、各ドットを四方へ swell（ドット比）だけ膨らませ、全体も size 倍にする。
 * 1 ドットぶん太らせると「お」などの中がつぶれる
 */
const LATIN = { family: 'Press Start 2P', dots: 8, swell: 0, size: 1 }
const JAPANESE = { family: 'DotGothic16', dots: 16, swell: 0.3, size: 1.35 }

function fontFor(text: string) {
  return /^[\x20-\x7e]*$/.test(text) ? LATIN : JAPANESE
}

/** 1 ドットを何 px で描いて読み取るか */
const PIXELS_PER_DOT = 8
/** この文字数を超えて空白があれば 2 行にする */
const WRAP_LENGTH = 9
const LINE_GAP = 0.25

function wrapLines(text: string) {
  const words = text.trim().split(/\s+/)
  if (text.trim().length <= WRAP_LENGTH || words.length < 2) return [words.join(' ')]
  let best = [words.join(' ')]
  let bestLength = Infinity
  for (let i = 1; i < words.length; i += 1) {
    const lines = [words.slice(0, i).join(' '), words.slice(i).join(' ')]
    const length = Math.max(lines[0].length, lines[1].length)
    if (length < bestLength) {
      best = lines
      bestLength = length
    }
  }
  return best
}

/** 使う文字のフォントを読み込む（日本語は、使う文字を含むファイルだけが届く） */
export async function loadCaptionFont(text: string) {
  if (!text.trim()) return
  const { family } = fontFor(text)
  await document.fonts.load(`16px "${family}"`, text).catch(() => [])
}

/**
 * DotGothic16 は、字によって半ドットずれて作られている（「お」「で」など）。
 * そのまま読むと 1 本の線が 2 ドットに化けて太く見えるので、ずれた字だけ戻す量を返す。
 */
function halfDotShift(ctx: CanvasRenderingContext2D, char: string) {
  const { actualBoundingBoxLeft, actualBoundingBoxDescent } = ctx.measureText(char)
  const shift = (edge: number) => {
    const phase = ((edge % PIXELS_PER_DOT) + PIXELS_PER_DOT) % PIXELS_PER_DOT
    return Math.abs(phase - PIXELS_PER_DOT / 2) < PIXELS_PER_DOT / 4 ? PIXELS_PER_DOT / 2 : 0
  }
  return { x: shift(-actualBoundingBoxLeft), y: shift(actualBoundingBoxDescent) }
}

/** 横に続くドットをまとめた帯。1 行の高さを 1 とし、y は上が正、原点は文字の中心 */
type DotRun = { left: number; right: number; top: number; bottom: number }

export type DotText = {
  runs: DotRun[]
  /** 1 ドットの大きさと、線を太らせる量（どちらも 1 行の高さを 1 として） */
  dot: number
  swell: number
  width: number
  height: number
}

/** 文字をドットに分解する。立体文字と平らな文字で共用。wrap = 長いときに 2 行へ折り返す */
export function traceDots(text: string, wrap = true): DotText | null {
  if (!text.trim()) return null
  const font = fontFor(text)
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null

  const cssFont = `${font.dots * PIXELS_PER_DOT}px "${font.family}", monospace`
  const dot = font.size / font.dots
  const runs: DotRun[] = []

  const lines = wrap ? wrapLines(text) : [text.trim()]
  lines.forEach((line, lineIndex) => {
    ctx.font = cssFont
    const columns = Math.ceil(ctx.measureText(line).width / PIXELS_PER_DOT) + 1
    // はみ出す字のために上下 2 ドットずつ余白をとる
    const rows = font.dots + 4
    canvas.width = columns * PIXELS_PER_DOT
    canvas.height = rows * PIXELS_PER_DOT
    ctx.font = cssFont
    ctx.textBaseline = 'alphabetic'
    const baseline = (2 + Math.round(font.dots * 0.875)) * PIXELS_PER_DOT
    let x = 0
    for (const char of line) {
      const shift = halfDotShift(ctx, char)
      ctx.fillText(char, x - shift.x, baseline - shift.y)
      x += ctx.measureText(char).width
    }
    const { data, width } = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const inked = (col: number, row: number) => {
      if (col < 0 || col >= columns) return false
      const x = Math.floor((col + 0.5) * PIXELS_PER_DOT)
      const y = Math.floor((row + 0.5) * PIXELS_PER_DOT)
      return data[(y * width + x) * 4 + 3] > 127
    }

    const lineTop = -lineIndex * (1 + LINE_GAP) * font.size
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < columns; col += 1) {
        if (!inked(col, row)) continue
        const start = col
        while (inked(col + 1, row)) col += 1
        runs.push({
          left: (start - columns / 2) * dot,
          right: (col + 1 - columns / 2) * dot,
          top: lineTop - row * dot,
          bottom: lineTop - (row + 1) * dot,
        })
      }
    }
  })

  if (runs.length === 0) return null
  const left = Math.min(...runs.map((run) => run.left))
  const right = Math.max(...runs.map((run) => run.right))
  const top = Math.max(...runs.map((run) => run.top))
  const bottom = Math.min(...runs.map((run) => run.bottom))
  const centerX = (left + right) / 2
  const centerY = (top + bottom) / 2
  for (const run of runs) {
    run.left -= centerX
    run.right -= centerX
    run.top -= centerY
    run.bottom -= centerY
  }
  return { runs, dot, swell: dot * font.swell, width: right - left, height: top - bottom }
}
