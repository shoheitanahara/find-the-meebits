import type { ReactNode } from 'react'
import { MeshStandardMaterial } from 'three'
import { MuseumSculptures } from './MuseumSculptures'
import { mergeStatic, staticBox } from './staticGeometry'
import { Text } from './WorldText'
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

const CENTER_CORRIDOR_GAP = 6

function getSplitWingOffsets(totalWidth: number, gap = CENTER_CORRIDOR_GAP) {
  const wingWidth = (totalWidth - gap) / 2
  const offsetX = gap / 2 + wingWidth / 2

  return { wingWidth, offsetX }
}

function SplitWingMeshes({
  totalWidth,
  height,
  depth,
  gap = CENTER_CORRIDOR_GAP,
  material,
}: {
  totalWidth: number
  height: number
  depth: number
  gap?: number
  material: ReactNode
}) {
  const { wingWidth, offsetX } = getSplitWingOffsets(totalWidth, gap)

  return (
    <>
      <mesh castShadow receiveShadow position={[-offsetX, 0, 0]}>
        <boxGeometry args={[wingWidth, height, depth]} />
        {material}
      </mesh>
      <mesh castShadow receiveShadow position={[offsetX, 0, 0]}>
        <boxGeometry args={[wingWidth, height, depth]} />
        {material}
      </mesh>
    </>
  )
}

function Stage() {
  const platformMaterial = <meshStandardMaterial color="#1c1917" roughness={0.78} />
  const backdropMaterial = <meshStandardMaterial color="#f5f5f4" roughness={0.72} />
  const { wingWidth: backdropWingWidth, offsetX: backdropOffsetX } = getSplitWingOffsets(14.4, 5)

  return (
    <group position={[0, 0.175, -22]}>
      <SplitWingMeshes totalWidth={14} height={0.35} depth={5} gap={5} material={platformMaterial} />
      <mesh castShadow position={[-backdropOffsetX, 0.525, -1.2]}>
        <boxGeometry args={[backdropWingWidth, 1.05, 0.35]} />
        {backdropMaterial}
      </mesh>
      <mesh castShadow position={[backdropOffsetX, 0.525, -1.2]}>
        <boxGeometry args={[backdropWingWidth, 1.05, 0.35]} />
        {backdropMaterial}
      </mesh>
      <Text
        color="#111111"
        fontSize={0.28}
        maxWidth={4.5}
        position={[0, 0.55, -1.42]}
        rotation={[0, 0, 0]}
        textAlign="center"
      >
        FIND THE{'\n'}MEEBIT
      </Text>
    </group>
  )
}

function Signboard() {
  return (
    <group position={[-15, 0.75, -15]} rotation={[0, 0.45, 0]}>
      <mesh castShadow position={[-1.6, -0.325, 0]}>
        <boxGeometry args={[0.18, 0.9, 0.18]} />
        <meshStandardMaterial color="#111111" />
      </mesh>
      <mesh castShadow position={[1.6, -0.325, 0]}>
        <boxGeometry args={[0.18, 0.9, 0.18]} />
        <meshStandardMaterial color="#111111" />
      </mesh>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[4, 0.8, 0.22]} />
        <meshStandardMaterial color="#fafaf9" roughness={0.8} />
      </mesh>
      <Text color="#111111" fontSize={0.16} maxWidth={3.4} position={[0, 0, 0.14]} textAlign="center">
        Find the target.{'\n'}No labels in the gallery.{'\n'}Talk with E.
      </Text>
    </group>
  )
}

function RuleBoard() {
  const totalWidth = 7.4
  const gap = 4
  const boardHeight = 1.2
  const legHeight = 1.25
  const legSize = 0.18
  const { wingWidth, offsetX } = getSplitWingOffsets(totalWidth, gap)
  const legX = offsetX + wingWidth / 2 - legSize / 2
  const boardBottomY = -boardHeight / 2
  const legCenterY = boardBottomY - legHeight / 2

  return (
    <group position={[0, 0.9, 52]}>
      <mesh castShadow position={[-legX, legCenterY, 0]}>
        <boxGeometry args={[legSize, legHeight, legSize]} />
        <meshStandardMaterial color="#111111" />
      </mesh>
      <mesh castShadow position={[legX, legCenterY, 0]}>
        <boxGeometry args={[legSize, legHeight, legSize]} />
        <meshStandardMaterial color="#111111" />
      </mesh>
      <mesh castShadow receiveShadow position={[-offsetX, 0, 0]}>
        <boxGeometry args={[wingWidth, 1.2, 0.22]} />
        <meshStandardMaterial color="#fafaf9" roughness={0.76} />
      </mesh>
      <mesh castShadow receiveShadow position={[offsetX, 0, 0]}>
        <boxGeometry args={[wingWidth, 1.2, 0.22]} />
        <meshStandardMaterial color="#fafaf9" roughness={0.76} />
      </mesh>
      <Text
        color="#111111"
        fontSize={0.15}
        maxWidth={2.8}
        position={[-offsetX, 0.11, 0.14]}
        textAlign="center"
      >
        FIND THE{'\n'}TARGET{'\n'}MEEBIT
      </Text>
      <Text
        color="#111111"
        fontSize={0.13}
        maxWidth={2.8}
        position={[offsetX, 0.11, 0.14]}
        textAlign="center"
      >
        1. Remember target{'\n'}2. Run the museum{'\n'}3. Press E on red dot
      </Text>
    </group>
  )
}

export function Props() {
  return (
    <group>
      <Stage />
      <Signboard />
      <RuleBoard />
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
