/** Jerry Mountain の見た目（ゼリーの山・空・底の海・照明）。地形の形は config の columns のまま */
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import {
  Color,
  type DirectionalLight,
  InstancedBufferAttribute,
  type InstancedMesh,
  type Mesh,
  Object3D,
} from 'three'
import { isMobilePerfMode } from '../../game/perfConfig'
import { getMountainRuntime, type VoxelColumn } from '../config'
import { createJellyGeometry } from './jellyGeometry'
import { tickJellyImpacts } from './jellyImpact'
import { createBubbleMaterial, createJellyEnvironment, createJellyMaterial, createJellySkyMaterial } from './jellyMaterial'
import { JELLY_SKY, jellyColorAt } from './jellyPalette'

const SKY_RADIUS = 370
/** ゼリーの海の水面（奈落の底） */
const SYRUP_Y = -2.2

export function JellyMountain({ terrainVersion }: { terrainVersion: number }) {
  const gl = useThree((state) => state.gl)
  const columns = useMemo(() => getMountainRuntime().columns, [terrainVersion])
  const shafts = useMemo(() => columns.filter((column) => column.h > 1), [columns])
  const assets = useMemo(() => {
    const mobile = isMobilePerfMode()
    const environment = createJellyEnvironment(gl)
    const segments = mobile ? 1 : 2
    return {
      environment,
      cap: createJellyGeometry('cap', segments),
      shaft: createJellyGeometry('shaft', segments),
      capMaterial: createJellyMaterial(environment.texture, { wobble: true, bubbles: !mobile }),
      shaftMaterial: createJellyMaterial(environment.texture, { wobble: false, bubbles: !mobile }),
    }
  }, [gl])
  useEffect(
    () => () => {
      Object.values(assets).forEach((asset) => asset.dispose())
    },
    [assets],
  )

  useFrame((_, delta) => tickJellyImpacts(Math.min(delta, 0.05)))

  return (
    <group>
      <JellyBatch columns={columns} part="cap" geometry={assets.cap} material={assets.capMaterial} />
      <JellyBatch columns={shafts} part="shaft" geometry={assets.shaft} material={assets.shaftMaterial} />
      <mesh position={[0, SYRUP_Y, -120]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[500, 48]} />
        <meshStandardMaterial
          color="#160c34"
          roughness={0.24}
          envMap={assets.environment.texture}
          envMapIntensity={0.55}
        />
      </mesh>
    </group>
  )
}

function JellyBatch({
  columns,
  part,
  geometry,
  material,
}: {
  columns: VoxelColumn[]
  part: 'cap' | 'shaft'
  geometry: ReturnType<typeof createJellyGeometry>
  material: ReturnType<typeof createJellyMaterial>
}) {
  const meshRef = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    const mesh = meshRef.current
    if (!mesh) return
    const placer = new Object3D()
    const color = new Color()
    const heights = new Float32Array(columns.length)
    columns.forEach((column, index) => {
      heights[index] = column.h
      if (part === 'cap') {
        placer.position.set(column.x, column.h, column.z)
        placer.scale.set(1, 1, 1)
      } else {
        placer.position.set(column.x, (column.h - 1) / 2, column.z)
        placer.scale.set(1, column.h - 1, 1)
      }
      placer.updateMatrix()
      mesh.setMatrixAt(index, placer.matrix)
      mesh.setColorAt(index, jellyColorAt(column.x, column.z, color))
    })
    geometry.setAttribute('aHeight', new InstancedBufferAttribute(heights, 1))
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [columns, geometry, part])

  return (
    <instancedMesh
      key={columns.length}
      ref={meshRef}
      args={[geometry, material, columns.length]}
      castShadow
      receiveShadow
    />
  )
}

const BUBBLE_COUNT = 70

/** 海からゆっくり昇る気泡。コースの外側だけに置き、足場と見間違えないようにする */
export function JellyBubbles() {
  const meshRef = useRef<InstancedMesh>(null)
  const bubbles = useMemo(() => {
    const random = (i: number, salt: number) => {
      const n = Math.sin(i * 91.7 + salt * 47.3) * 43758.5453
      return n - Math.floor(n)
    }
    return Array.from({ length: BUBBLE_COUNT }, (_, i) => ({
      x: (i % 2 === 0 ? 1 : -1) * (30 + random(i, 1) * 26),
      z: 10 - (i / BUBBLE_COUNT) * 290,
      size: 0.16 + random(i, 2) ** 2 * 0.7,
      speed: 0.35 + random(i, 3) * 0.4,
      offset: random(i, 4) * 60,
    }))
  }, [])
  const placer = useMemo(() => new Object3D(), [])
  const material = useMemo(createBubbleMaterial, [])
  useEffect(() => () => material.dispose(), [material])

  useFrame(({ clock }) => {
    const mesh = meshRef.current
    if (!mesh) return
    bubbles.forEach((bubble, index) => {
      const rise = (clock.elapsedTime * bubble.speed + bubble.offset) % 60
      placer.position.set(
        bubble.x + Math.sin(clock.elapsedTime * 0.4 + bubble.offset) * 0.5,
        SYRUP_Y + rise,
        bubble.z,
      )
      // 出始めと消え際は小さく
      placer.scale.setScalar(bubble.size * Math.min(1, rise / 3, (60 - rise) / 6))
      placer.updateMatrix()
      mesh.setMatrixAt(index, placer.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={meshRef} args={[undefined, material, BUBBLE_COUNT]} frustumCulled={false}>
      <sphereGeometry args={[1, 20, 14]} />
    </instancedMesh>
  )
}

/** 空と照明。主光は 1 灯だけで、影がどの高さでも出るようカメラに付いて動く */
export function JellyAtmosphere({ fogNear, fogFar }: { fogNear: number; fogFar: number }) {
  const skyRef = useRef<Mesh>(null)
  const sunRef = useRef<DirectionalLight>(null)
  const skyMaterial = useMemo(createJellySkyMaterial, [])
  useEffect(() => () => skyMaterial.dispose(), [skyMaterial])
  const sunTarget = useMemo(() => new Object3D(), [])
  const shadowSize = useMemo(() => (isMobilePerfMode() ? 1024 : 2048), [])

  useFrame(({ camera }) => {
    skyRef.current?.position.copy(camera.position)
    // 影のにじみが泳がないよう、2m 刻みで動かす
    const x = Math.round(camera.position.x / 2) * 2
    const y = Math.round((camera.position.y - 5) / 2) * 2
    const z = Math.round((camera.position.z - 20) / 2) * 2
    sunTarget.position.set(x, y, z)
    sunRef.current?.position.set(x + 32, y + 42, z + 18)
  })

  return (
    <>
      <color attach="background" args={[JELLY_SKY.horizon]} />
      <fog attach="fog" args={[JELLY_SKY.horizon, fogNear, fogFar]} />
      <mesh ref={skyRef} material={skyMaterial} renderOrder={-1} frustumCulled={false}>
        <sphereGeometry args={[SKY_RADIUS, 32, 20]} />
      </mesh>
      <hemisphereLight args={['#d8ccff', '#5a3a78', 1.7]} />
      <primitive object={sunTarget} />
      <directionalLight
        ref={sunRef}
        target={sunTarget}
        castShadow
        intensity={3}
        color="#fff1e0"
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.05}
        shadow-camera-left={-38}
        shadow-camera-right={38}
        shadow-camera-top={38}
        shadow-camera-bottom={-38}
        shadow-camera-near={1}
        shadow-camera-far={120}
      />
    </>
  )
}
