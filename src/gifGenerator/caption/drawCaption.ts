import { traceDots } from './dotText'

/**
 * pop = 頭の上に飛び出す立体文字 / backdrop = うしろの大きな立体文字（どちらも 3D: placeCaption.ts）
 * pixel = 画面に重ねる単色のドット文字 / text = 画面に重ねる縁取りつきの文字（どちらもここで描く）
 */
export type CaptionStyle = 'pop' | 'backdrop' | 'pixel' | 'text'
export type CaptionPosition = 'top' | 'bottom'

export function isFlatCaption(style: CaptionStyle) {
  return style === 'pixel' || style === 'text'
}

/** 縁取りつきの文字は、いつも白 */
export function hasCaptionColor(style: CaptionStyle) {
  return style !== 'text'
}

export type Caption = { text: string; style: CaptionStyle; position: CaptionPosition; color: string }

/** 画面に重ねる文字。プレビューと書き出しで同じ関数を使う */
export function drawCaption(ctx: CanvasRenderingContext2D, size: number, caption: Caption) {
  if (caption.style === 'pixel') drawPixelText(ctx, size, caption)
  else if (caption.style === 'text') drawOutlinedText(ctx, size, caption)
}

/** ページと同じフォントの、縁取りつきの文字 */
function drawOutlinedText(ctx: CanvasRenderingContext2D, size: number, caption: Caption) {
  const text = caption.text.trim()
  if (!text) return
  const margin = size * 0.05
  const family = getComputedStyle(document.body).fontFamily
  const font = (px: number) => `800 ${px}px ${family}`

  ctx.save()
  // 長い文字は枠に収まるまで小さくする
  let px = size * 0.1
  ctx.font = font(px)
  px *= Math.min(1, (size - margin * 2) / ctx.measureText(text).width)
  ctx.font = font(px)
  const height = px * 1.2
  const centerY = caption.position === 'top' ? margin + height / 2 : size - margin - height / 2

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.lineWidth = px * 0.2
  ctx.strokeStyle = '#101018'
  ctx.strokeText(text, size / 2, centerY)
  ctx.fillStyle = '#ffffff'
  ctx.fillText(text, size / 2, centerY + px * 0.04)
  ctx.restore()
}

/** 1 行の高さ・端からの余白（画面に対する割合） */
const PIXEL = { line: 0.08, margin: 0.06 }
/** ドットの大きさをそろえる単位（画面に対する割合）。400 / 800px でドットの縁がにじまない */
const DOT_STEP = 1 / 400

function drawPixelText(ctx: CanvasRenderingContext2D, size: number, caption: Caption) {
  const dots = traceDots(caption.text)
  if (!dots) return

  // 長い文字は枠に収まるまで小さくする
  const fit = Math.min(PIXEL.line, (1 - PIXEL.margin * 2) / dots.width)
  const snapped = Math.floor((fit * dots.dot) / DOT_STEP + 1e-6) * DOT_STEP
  const scale = (snapped > 0 ? snapped / dots.dot : fit) * size
  const { swell } = dots
  const left = Math.round((size - dots.width * scale) / 2)
  const top = Math.round(
    caption.position === 'top' ? size * PIXEL.margin : size * (1 - PIXEL.margin) - dots.height * scale,
  )

  ctx.save()
  ctx.fillStyle = caption.color
  ctx.beginPath()
  for (const run of dots.runs) {
    ctx.rect(
      left + (run.left + dots.width / 2 - swell) * scale,
      top + (dots.height / 2 - run.top - swell) * scale,
      (run.right - run.left + swell * 2) * scale,
      (run.top - run.bottom + swell * 2) * scale,
    )
  }
  // 1 回で塗ると、隣り合うドットの境目に線が出ない
  ctx.fill()
  ctx.restore()
}
