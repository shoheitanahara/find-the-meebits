import { MeshStandardMaterial } from 'three'
import { MuseumSigns } from './MuseumSigns'
import { MuseumSculptures } from './MuseumSculptures'
import { mergeStatic, staticBox } from './staticGeometry'
import {
  BENCH_POSITIONS,
  VRM_SCULPTURE_PLACEMENTS,
} from './worldLandmarks'
import { VrmSculpture } from './VrmSculpture'

/** 革張りの座面＋板脚の、美術館らしい背のないベンチ。全台で 1 つの形を共有する */
const BENCH_GEOMETRY = mergeStatic([
  staticBox([3.2, 0.13, 0.82], [0, 0.435, 0], '#3b2f28'),
  staticBox([3.06, 0.05, 0.7], [0, 0.35, 0], '#8c6a4a'),
  staticBox([0.09, 0.33, 0.66], [-1.2, 0.165, 0], '#8c6a4a'),
  staticBox([0.09, 0.33, 0.66], [1.2, 0.165, 0], '#8c6a4a'),
  // 座面のクッションの縫い目
  staticBox([0.02, 0.012, 0.8], [-0.53, 0.504, 0], '#231b16'),
  staticBox([0.02, 0.012, 0.8], [0.53, 0.504, 0], '#231b16'),
])
const BENCH_MATERIAL = new MeshStandardMaterial({ vertexColors: true, roughness: 0.66 })

export function Props() {
  return (
    <group>
      <MuseumSigns />
      {BENCH_POSITIONS.map(([x, , z]) => (
        <mesh
          key={`${x}-${z}`}
          castShadow
          receiveShadow
          dispose={null}
          position={[x, 0, z]}
          geometry={BENCH_GEOMETRY}
          material={BENCH_MATERIAL}
        />
      ))}
      <MuseumSculptures />
      {VRM_SCULPTURE_PLACEMENTS.map((placement) => (
        <VrmSculpture
          key={`vrm-${placement.meebitId}-${placement.position.join('-')}`}
          meebitId={placement.meebitId}
          pedestal={placement.pedestal}
          position={[placement.position[0], placement.position[1], placement.position[2]]}
        />
      ))}
    </group>
  )
}
