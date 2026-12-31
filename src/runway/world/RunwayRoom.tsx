import { useEffect, useMemo } from 'react'
import { AdditiveBlending } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { RUNWAY } from '../config'
import { RunwayContactShadow } from './RunwayContactShadow'
import { RunwayFloor } from './RunwayFloor'
import { RunwayLighting } from './RunwayLighting'
import { createGlowTexture, createWallWashTexture } from './runwayTextures'
import { OCCLUDER_USER_DATA } from '../../world/CameraOcclusionFader'

const { cushion: CUSHION } = RUNWAY.benchShape
/** 座面は全ベンチで同じ形を共有する */
const cushionGeometry = new RoundedBoxGeometry(
  CUSHION.length,
  CUSHION.height,
  CUSHION.depth,
  2,
  CUSHION.radius,
)

/** 暗い部屋＋輝く白黒ランウェイ＋背面スクリーン枠 */
export function RunwayRoom() {
  const {
    roomHalfX,
    roomMinZ,
    roomMaxZ,
    wallHeight,
    ceilingY,
    runwayHalfWidth,
    runwayStartZ,
    runwayEndZ,
    runwayY,
    screen,
    benches,
    colors,
  } = RUNWAY

  const roomDepth = roomMaxZ - roomMinZ
  const roomCenterZ = (roomMinZ + roomMaxZ) / 2
  const runwayLength = runwayEndZ - runwayStartZ
  const runwayCenterZ = (runwayStartZ + runwayEndZ) / 2
  const entranceHalf = RUNWAY.entranceHalf
  const { ceilingLine, screenGlow, runwayGlow } = RUNWAY

  const glowWidth = screen.width + screenGlow.spreadX * 2
  const glowHeight = screen.height + screenGlow.spreadY * 2
  const floorGlowWidth = (runwayHalfWidth + runwayGlow.spread) * 2
  const floorGlowLength = runwayLength + runwayGlow.spread * 2
  const screenGlowTexture = useMemo(
    () => createGlowTexture(screen.width / glowWidth, screen.height / glowHeight),
    [screen, glowWidth, glowHeight],
  )
  const floorGlowTexture = useMemo(
    () => createGlowTexture((runwayHalfWidth * 2) / floorGlowWidth, runwayLength / floorGlowLength),
    [runwayHalfWidth, runwayLength, floorGlowWidth, floorGlowLength],
  )
  useEffect(() => () => screenGlowTexture.dispose(), [screenGlowTexture])
  useEffect(() => () => floorGlowTexture.dispose(), [floorGlowTexture])

  return (
    <group>
      {/* 部屋の外（カメラが壁の裏に回り込んだとき）は真っ黒 */}
      <color attach="background" args={['#000000']} />
      <fog attach="fog" args={['#050505', 28, 60]} />

      <RunwayLighting />
      <RunwayFloor width={roomHalfX * 2} depth={roomDepth} centerZ={roomCenterZ} />

      {/* 天井 */}
      <mesh position={[0, ceilingY, roomCenterZ]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[roomHalfX * 2, roomDepth]} />
        <meshStandardMaterial color={colors.ceiling} roughness={1} />
      </mesh>

      {/* 天井のライン照明 */}
      {[-1, 1].map((side) => (
        <mesh key={`ceiling-line-${side}`} position={[side * ceilingLine.x, ceilingY - 0.03, runwayCenterZ]}>
          <boxGeometry args={[ceilingLine.width, 0.03, runwayLength]} />
          <meshBasicMaterial color={ceilingLine.color} />
        </mesh>
      ))}

      {/* 奥壁（スクリーン側）。にじみは壁と一緒に透けるよう同じグループに入れる */}
      <group userData={OCCLUDER_USER_DATA}>
        <WallPanel position={[0, wallHeight / 2, roomMinZ]} size={[roomHalfX * 2, wallHeight, 0.4]} />
        <mesh position={[screen.x, screen.y, roomMinZ + 0.24]}>
          <planeGeometry args={[glowWidth, glowHeight]} />
          <meshBasicMaterial
            map={screenGlowTexture}
            transparent
            opacity={screenGlow.opacity}
            blending={AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* 手前壁は入口を開ける（カメラが外に出ても黒壁で塞がれない） */}
      {[-1, 1].map((side) => (
        <group key={`front-wall-${side}`} userData={OCCLUDER_USER_DATA}>
          <WallPanel
            position={[(side * (roomHalfX + entranceHalf)) / 2, wallHeight / 2, roomMaxZ]}
            size={[roomHalfX - entranceHalf, wallHeight, 0.4]}
          />
        </group>
      ))}
      {[-1, 1].map((side) => (
        <group key={`side-wall-${side}`} userData={OCCLUDER_USER_DATA}>
          <WallPanel
            position={[side * roomHalfX, wallHeight / 2, roomCenterZ]}
            size={[0.4, wallHeight, roomDepth]}
          />
        </group>
      ))}

      {/* ランウェイ本体。発光はごく弱くし、陰影と影が見えるようにする */}
      <mesh position={[0, runwayY, runwayCenterZ]} receiveShadow>
        <boxGeometry args={[runwayHalfWidth * 2, 0.1, runwayLength]} />
        <meshStandardMaterial
          color={colors.runway}
          emissive={colors.runwayEdge}
          emissiveIntensity={0.06}
          roughness={0.42}
        />
      </mesh>
      {/* 縁の細い光。本体に少し食い込ませ、面が重ならないようにする */}
      {[-1, 1].map((side) => (
        <mesh key={`edge-${side}`} position={[side * (runwayHalfWidth + 0.01), runwayY + 0.035, runwayCenterZ]}>
          <boxGeometry args={[0.04, 0.05, runwayLength + 0.06]} />
          <meshBasicMaterial color={colors.runwayEdge} />
        </mesh>
      ))}
      <mesh position={[0, runwayY + 0.033, runwayEndZ + 0.01]}>
        <boxGeometry args={[runwayHalfWidth * 2, 0.05, 0.04]} />
        <meshBasicMaterial color={colors.runwayEdge} />
      </mesh>
      {/* 縁から床へのにじみ */}
      <mesh position={[0, 0.012, runwayCenterZ]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[floorGlowWidth, floorGlowLength]} />
        <meshBasicMaterial
          map={floorGlowTexture}
          transparent
          opacity={runwayGlow.opacity}
          blending={AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* スクリーン枠 */}
      <mesh position={[screen.x, screen.y, screen.z - 0.12]}>
        <boxGeometry args={[screen.width + 0.16, screen.height + 0.16, 0.18]} />
        <meshStandardMaterial color="#1c1c1c" roughness={0.5} metalness={0.25} />
      </mesh>
      <mesh position={[screen.x, screen.y, screen.z]}>
        <boxGeometry args={[screen.width, screen.height, 0.07]} />
        <meshStandardMaterial
          color={colors.screenBg}
          emissive="#222222"
          emissiveIntensity={0.45}
          roughness={0.9}
        />
      </mesh>

      {benches.map((bench, index) => (
        <RunwayBench key={`bench-${index}`} x={bench.x} z={bench.z} rotationY={bench.rotationY} />
      ))}
    </group>
  )
}

function WallPanel({
  position,
  size,
}: {
  position: [number, number, number]
  size: [number, number, number]
}) {
  const { panelWidth, intensity } = RUNWAY.wallWash
  const length = Math.max(size[0], size[2])
  const texture = useMemo(
    () => createWallWashTexture(Math.round(length / panelWidth)),
    [length, panelWidth],
  )
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <mesh position={position}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={RUNWAY.colors.wall}
        roughness={0.92}
        emissive="#ffffff"
        emissiveMap={texture}
        emissiveIntensity={intensity}
        dithering
      />
    </mesh>
  )
}

/** 背もたれのない長椅子。2 人分に割った座面を、奥まった黒い台座が支える（座面が浮いて見える） */
function RunwayBench({ x, z, rotationY }: { x: number; z: number; rotationY: number }) {
  const { cushion, base } = RUNWAY.benchShape
  const baseHeight = cushion.topY - cushion.height + base.overlap + RUNWAY.benchLegEmbed
  return (
    <group position={[x, RUNWAY.benchGroundY, z]} rotation={[0, rotationY, 0]}>
      <RunwayContactShadow
        width={3.3}
        depth={2.1}
        y={RUNWAY.contactShadow.y - RUNWAY.benchGroundY}
        z={0.2}
      />
      {[-1, 1].map((side) => (
        <mesh
          key={`cushion-${side}`}
          geometry={cushionGeometry}
          position={[(side * (cushion.length + cushion.gap)) / 2, cushion.topY - cushion.height / 2, 0]}
        >
          <meshStandardMaterial color={RUNWAY.colors.seat} roughness={0.62} />
        </mesh>
      ))}
      <mesh position={[0, baseHeight / 2 - RUNWAY.benchLegEmbed, 0]}>
        <boxGeometry args={[base.length, baseHeight, base.depth]} />
        <meshStandardMaterial color={RUNWAY.colors.seatBase} roughness={0.5} />
      </mesh>
    </group>
  )
}
