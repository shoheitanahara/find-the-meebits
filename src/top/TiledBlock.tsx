/** ブロックテクスチャを引き伸ばさず、約 1m ごとに繰り返す箱 */
import { useEffect, useMemo } from 'react'
import { BoxGeometry, type Material } from 'three'
import type { BlockKind } from '../mountain/blockTextures'
import { createBlockMaterial, createGrassBoxMaterials } from './VoxelBlockMat'

const materials = new Map<BlockKind, Material | Material[]>()

function getMaterial(kind: BlockKind) {
  let material = materials.get(kind)
  if (!material) {
    material = kind === 'grass' ? createGrassBoxMaterials() : createBlockMaterial(kind)
    materials.set(kind, material)
  }
  return material
}

/** 1 枚を何回繰り返すか。端で模様が切れないよう整数にする */
const tiles = (length: number) => Math.max(1, Math.round(length))

export function TiledBlock({
  position,
  size,
  kind,
}: {
  position: [number, number, number]
  size: [number, number, number]
  kind: BlockKind
}) {
  const [width, height, depth] = size
  const geometry = useMemo(() => {
    const box = new BoxGeometry(width, height, depth)
    const uv = box.attributes.uv
    // 面の並びは +X, -X, +Y, -Y, +Z, -Z（4 頂点ずつ）
    for (let i = 0; i < uv.count; i += 1) {
      const face = Math.floor(i / 8)
      const across = face === 0 ? depth : width
      const up = face === 1 ? depth : height
      uv.setXY(i, uv.getX(i) * tiles(across), uv.getY(i) * tiles(up))
    }
    return box
  }, [width, height, depth])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh position={position} geometry={geometry} material={getMaterial(kind)} castShadow receiveShadow />
  )
}
