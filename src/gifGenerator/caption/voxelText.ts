import { BoxGeometry, type BufferGeometry } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { traceDots } from './dotText'

/** 厚み（文字の高さに対する割合） */
const DEPTH = 0.16

export type VoxelText = {
  geometry: BufferGeometry
  /** 1 行の高さを 1 としたときの全体の大きさ */
  width: number
  height: number
}

/** 文字を立体のブロックにする。原点は文字の中心、正面は +Z */
export function createVoxelText(text: string, wrap = true): VoxelText | null {
  const dots = traceDots(text, wrap)
  if (!dots) return null
  const { runs, swell, width, height } = dots
  const boxes = runs.map(({ left, right, top, bottom }) =>
    new BoxGeometry(right - left + swell * 2, top - bottom + swell * 2, DEPTH).translate(
      (left + right) / 2,
      (top + bottom) / 2,
      0,
    ),
  )
  const geometry = mergeGeometries(boxes)
  for (const box of boxes) box.dispose()
  return { geometry, width, height }
}
