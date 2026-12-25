/**
 * 動かない箱ものを 1 メッシュにまとめるための部品。
 * 色は頂点カラー、UV は実寸（1 = 1m）なので、大きさが違ってもテクスチャの粒がそろう。
 */
import { BoxGeometry, BufferAttribute, type BufferGeometry, Color } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

type Triple = readonly [number, number, number]

const scratchColor = new Color()

/** 箱の UV を実寸にする。tile = テクスチャ 1 枚ぶんの長さ（m） */
export function applyWorldBoxUv(geometry: BoxGeometry, size: Triple, tile = 1) {
  const [w, h, d] = size
  const uv = geometry.getAttribute('uv')
  // BoxGeometry の面の順: +x, -x, +y, -y, +z, -z（各 4 頂点）
  const faces: ReadonlyArray<readonly [number, number]> = [
    [d, h], [d, h], [w, d], [w, d], [w, h], [w, h],
  ]
  for (let i = 0; i < uv.count; i += 1) {
    const [u, v] = faces[Math.floor(i / 4)]
    uv.setXY(i, (uv.getX(i) * u) / tile, (uv.getY(i) * v) / tile)
  }
  return geometry
}

export function staticBox(size: Triple, position: Triple, color: string, rotationY = 0): BufferGeometry {
  const geometry = applyWorldBoxUv(new BoxGeometry(...size), size)
  if (rotationY) geometry.rotateY(rotationY)
  geometry.translate(...position)
  scratchColor.set(color)
  const colors = new Float32Array(geometry.getAttribute('position').count * 3)
  for (let i = 0; i < colors.length; i += 3) scratchColor.toArray(colors, i)
  geometry.setAttribute('color', new BufferAttribute(colors, 3))
  return geometry
}

export function mergeStatic(parts: BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries(parts)
  parts.forEach((part) => part.dispose())
  return merged
}
