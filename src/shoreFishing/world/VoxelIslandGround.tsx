/**
 * 岸釣り孤島のボクセル床。砂／砂利／土の 1×1 タイル。
 */
import { useLayoutEffect, useMemo, useRef } from 'react'
import {
  Color,
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
  type Texture,
} from 'three'
import { getBlockTexture } from '../../mountain/blockTextures'
import { SHORE_FISHING } from '../config'
import {
  distToWater,
  getIslandTiles,
  ISLAND_TILE,
  type IslandFloorKind,
  type IslandTile,
} from '../islandTiles'

type TileSpot = { x: number; z: number; tint: string }

const tint = new Color()
const scratch = new Object3D()
const TILE_H = SHORE_FISHING.islandTileTopY

/** 波打ちぎわは濡れた砂、内側へ行くほど乾いた色。隣との差は小さく保つ */
function tileTint({ tx, tz, kind }: IslandTile) {
  const shore = Math.min(distToWater(tx, tz), 4)
  const n = Math.abs(Math.sin(tx * 12.98 + tz * 78.23) * 43758.5) % 1
  const light = [0, 78, 90, 96, 100][shore] - n * 5 - (kind === 'dirt' ? 7 : 0)
  if (kind === 'gravel') return `rgb(${light - 9}%, ${light - 8}%, ${light - 3}%)`
  return `rgb(${light}%, ${light - 2}%, ${light - (kind === 'dirt' ? 9 : 4)}%)`
}

function FloorBatch({
  positions,
}: {
  positions: TileSpot[]
}) {
  const meshRef = useRef<InstancedMesh>(null)
  const material = useMemo(() => {
    // どの区画も砂の粒で描き、色だけ少し変える（市松に見せない）
    const map = getBlockTexture('sand', 'all') as Texture
    return new MeshStandardMaterial({
      map,
      roughness: 0.94,
      metalness: 0.02,
    })
  }, [])

  useLayoutEffect(() => {
    const mesh = meshRef.current
    if (!mesh) return
    positions.forEach((pos, index) => {
      scratch.position.set(pos.x + ISLAND_TILE * 0.5, TILE_H * 0.5, pos.z + ISLAND_TILE * 0.5)
      scratch.scale.set(ISLAND_TILE, TILE_H, ISLAND_TILE)
      scratch.updateMatrix()
      mesh.setMatrixAt(index, scratch.matrix)
      mesh.setColorAt(index, tint.set(pos.tint))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [positions])

  if (positions.length === 0) return null

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, positions.length]}
      receiveShadow
      castShadow={false}
    >
      <boxGeometry args={[1, 1, 1]} />
      <primitive object={material} attach="material" />
    </instancedMesh>
  )
}

export function VoxelIslandGround() {
  const batches = useMemo(() => {
    const byKind = new Map<IslandFloorKind, TileSpot[]>()
    for (const tile of getIslandTiles()) {
      const list = byKind.get(tile.kind) ?? []
      list.push({ x: tile.tx * ISLAND_TILE, z: tile.tz * ISLAND_TILE, tint: tileTint(tile) })
      byKind.set(tile.kind, list)
    }
    return (['sand', 'gravel', 'dirt'] as const).map((kind) => ({
      kind,
      positions: byKind.get(kind) ?? [],
    }))
  }, [])

  return (
    <group>
      {batches.map((batch) => (
        <FloorBatch key={batch.kind} positions={batch.positions} />
      ))}
    </group>
  )
}
