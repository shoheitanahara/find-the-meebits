/** Jerry Mountain の建物。コースと同じゼリーのブロックを積んだ小山と門（1 描画コール） */
import { useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { Color, type InstancedMesh, Object3D } from 'three'
import { isMobilePerfMode } from '../game/perfConfig'
import { createJellyGeometry } from '../mountain/jelly/jellyGeometry'
import { createJellyEnvironment, createJellyMaterial } from '../mountain/jelly/jellyMaterial'
import { jellyColorAt } from '../mountain/jelly/jellyPalette'
import type { Attraction } from './topConfig'
import { getFinishMaterial } from './voxel/buildingFinish'

/** 奥の列（z = -3）から手前へ。数字は積む段数、列は x = -3〜3 */
const HEIGHTS = [
  [1, 2, 3, 4, 3, 3, 1],
  [2, 3, 5, 5, 4, 2, 2],
  [2, 4, 4, 6, 5, 3, 2],
  [3, 3, 5, 4, 4, 3, 1],
  [2, 3, 3, 4, 3, 2, 2],
  [1, 2, 2, 3, 3, 2, 1],
] as const
const PLINTH = { height: 0.3, size: [7.2, 0.3, 6.5] as const, z: -0.3 }
const GATE_CUBE = 0.62
const GATE_ROWS = 5
const LINTEL_COUNT = 6
/** 隣り合う面を重ねない（ちらつき防止） */
const GAP = 0.015
const FLAG_Y = PLINTH.height + 6

/** x, z は中心、top は上面の高さ */
type JellyCube = { x: number; top: number; z: number; size: number }

function buildCubes(frontZ: number, doorHalfWidth: number): JellyCube[] {
  const cubes: JellyCube[] = []
  HEIGHTS.forEach((row, iz) => {
    row.forEach((height, ix) => {
      const around = [HEIGHTS[iz - 1]?.[ix] ?? 0, HEIGHTS[iz + 1]?.[ix] ?? 0, row[ix - 1] ?? 0, row[ix + 1] ?? 0]
      for (let level = 1; level <= height; level += 1) {
        // 四方と上をふさがれた、見えないものは置かない
        if (level < height && around.every((neighbor) => neighbor >= level)) continue
        cubes.push({ x: ix - 3, top: PLINTH.height + level, z: iz - 3, size: 1 })
      }
    })
  })
  const gateX = doorHalfWidth + GATE_CUBE / 2 + 0.02
  const gateZ = frontZ - GATE_CUBE / 2 - 0.05
  for (const side of [-1, 1]) {
    for (let i = 1; i <= GATE_ROWS; i += 1) {
      cubes.push({ x: side * gateX, top: i * GATE_CUBE, z: gateZ, size: GATE_CUBE })
    }
  }
  for (let i = 0; i < LINTEL_COUNT; i += 1) {
    cubes.push({
      x: -gateX + (2 * gateX * i) / (LINTEL_COUNT - 1),
      top: (GATE_ROWS + 1) * GATE_CUBE,
      z: gateZ,
      size: GATE_CUBE,
    })
  }
  return cubes
}

export function JerryMountainLandmark({
  accent,
  footprint,
}: {
  accent: string
  footprint: Attraction['footprint']
}) {
  const gl = useThree((state) => state.gl)
  const meshRef = useRef<InstancedMesh>(null)
  const { halfDepth, doorHalfWidth } = footprint
  const cubes = useMemo(() => buildCubes(halfDepth, doorHalfWidth), [halfDepth, doorHalfWidth])
  const assets = useMemo(() => {
    const mobile = isMobilePerfMode()
    const environment = createJellyEnvironment(gl)
    return {
      environment,
      geometry: createJellyGeometry('cap', mobile ? 1 : 3),
      material: createJellyMaterial(environment.texture, { wobble: false, bubbles: !mobile, cube: true }),
    }
  }, [gl])
  useEffect(
    () => () => {
      Object.values(assets).forEach((asset) => asset.dispose())
    },
    [assets],
  )

  useLayoutEffect(() => {
    const mesh = meshRef.current
    if (!mesh) return
    const place = new Object3D()
    const color = new Color()
    cubes.forEach((cube, index) => {
      place.position.set(cube.x, cube.top, cube.z)
      place.scale.setScalar(cube.size - GAP)
      place.updateMatrix()
      mesh.setMatrixAt(index, place.matrix)
      mesh.setColorAt(index, jellyColorAt(cube.x * 5 + cube.top * 3, cube.z * 7 - cube.top * 11, color))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingBox()
    mesh.computeBoundingSphere()
  }, [cubes])

  return (
    <group>
      <mesh
        position={[0, PLINTH.height / 2, PLINTH.z]}
        material={getFinishMaterial({ finish: 'stone', color: '#2a2036', box: PLINTH.size })}
        receiveShadow
      >
        <boxGeometry args={[...PLINTH.size]} />
      </mesh>
      <instancedMesh
        ref={meshRef}
        key={cubes.length}
        args={[assets.geometry, assets.material, cubes.length]}
        castShadow
        receiveShadow
      />
      {/* 頂上の旗 */}
      <mesh position={[0, FLAG_Y + 0.45, -1]} material={getFinishMaterial({ finish: 'metal', color: '#9aa0b8' })} castShadow>
        <cylinderGeometry args={[0.04, 0.05, 1, 10]} />
      </mesh>
      <mesh position={[0.42, FLAG_Y + 0.72, -1]} castShadow>
        <boxGeometry args={[0.8, 0.42, 0.04]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.25} roughness={0.9} />
      </mesh>
    </group>
  )
}
