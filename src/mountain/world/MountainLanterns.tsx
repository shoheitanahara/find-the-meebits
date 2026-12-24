/**
 * Mt. Meeb の夕方・夜だけ灯る、山道わきの灯籠（ランタン）。
 * 本物のライトは使わず、光る箱 + 足もとの光だまり（加算合成の板）で明るく見せる。
 * すべてインスタンス描画なので、数十本立てても軽い。
 */
import { useLayoutEffect, useMemo, useRef } from 'react'
import { AdditiveBlending, Color, InstancedMesh, Object3D } from 'three'
import { getGlowPoolTexture } from '../../top/treats/treatTextures'
import { getMountainRuntime, type VoxelColumn } from '../config'

/** 何ブロックごとに 1 本（左右交互） */
const SPACING_Z = 6
/** 道の外側へ、何ブロックまで探すか */
const SEARCH_OUT = 4

type Lantern = { x: number; y: number; z: number }

function findLanterns(): Lantern[] {
  const runtime = getMountainRuntime()
  const byCell = new Map<string, VoxelColumn>()
  for (const col of runtime.columns) byCell.set(`${col.x},${col.z}`, col)

  const out: Lantern[] = []
  const zStart = Math.floor(runtime.start.z) - 2
  let side = 1
  for (let z = zStart; z > runtime.goalZ + 2; z -= SPACING_Z, side = -side) {
    const lanes = runtime.pathLaneCenters(z)
    const edge = side > 0 ? Math.max(...lanes) : Math.min(...lanes)
    // 道（path）の外側で、最初に見つかった足場の上に立てる
    let placed: Lantern | null = null
    for (let step = 1; step <= SEARCH_OUT + 2 && !placed; step += 1) {
      const x = Math.round(edge) + side * step
      const col = byCell.get(`${x},${z}`)
      if (!col || col.kind === 'path') continue
      placed = { x: col.x, y: col.h, z: col.z }
    }
    if (placed) out.push(placed)
  }
  // 頂上の旗の左右にも 1 対
  const gx = runtime.pathCenterX(runtime.goalZ)
  out.push({ x: gx - 2.6, y: runtime.goalY, z: runtime.goalZ - 0.5 })
  out.push({ x: gx + 2.6, y: runtime.goalY, z: runtime.goalZ - 0.5 })
  return out
}

const POST_H = 1.15
const LAMP_SIZE = 0.34

export function MountainLanterns({ night, terrainVersion }: { night: boolean; terrainVersion: number }) {
  // terrainVersion はステージ切り替えで地形が変わったときに作り直すため
  const lanterns = useMemo(() => findLanterns(), [terrainVersion])
  const postRef = useRef<InstancedMesh>(null)
  const lampRef = useRef<InstancedMesh>(null)
  const capRef = useRef<InstancedMesh>(null)
  const poolRef = useRef<InstancedMesh>(null)
  const glow = getGlowPoolTexture()

  useLayoutEffect(() => {
    const o = new Object3D()
    const put = (mesh: InstancedMesh | null, f: (l: Lantern) => void) => {
      if (!mesh) return
      lanterns.forEach((l, i) => {
        o.position.set(0, 0, 0)
        o.rotation.set(0, 0, 0)
        o.scale.set(1, 1, 1)
        f(l)
        o.updateMatrix()
        mesh.setMatrixAt(i, o.matrix)
      })
      mesh.count = lanterns.length
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
    put(postRef.current, (l) => o.position.set(l.x, l.y + POST_H / 2, l.z))
    put(lampRef.current, (l) => o.position.set(l.x, l.y + POST_H + LAMP_SIZE / 2, l.z))
    put(capRef.current, (l) => o.position.set(l.x, l.y + POST_H + LAMP_SIZE + 0.04, l.z))
    put(poolRef.current, (l) => {
      o.position.set(l.x, l.y + 0.03, l.z)
      o.rotation.set(-Math.PI / 2, 0, 0)
    })
  }, [lanterns])

  const n = lanterns.length
  return (
    <group>
      <instancedMesh ref={postRef} args={[undefined, undefined, n]} castShadow frustumCulled={false}>
        <boxGeometry args={[0.12, POST_H, 0.12]} />
        <meshStandardMaterial color="#3a2a1e" roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={lampRef} args={[undefined, undefined, n]} frustumCulled={false}>
        <boxGeometry args={[LAMP_SIZE, LAMP_SIZE, LAMP_SIZE]} />
        <meshStandardMaterial
          color="#ffe2a8"
          emissive={new Color('#ffb85a')}
          emissiveIntensity={night ? 2.2 : 1.4}
          roughness={0.5}
        />
      </instancedMesh>
      <instancedMesh ref={capRef} args={[undefined, undefined, n]} frustumCulled={false}>
        <boxGeometry args={[LAMP_SIZE + 0.1, 0.08, LAMP_SIZE + 0.1]} />
        <meshStandardMaterial color="#2a1f18" roughness={0.9} />
      </instancedMesh>
      {/* 足もとの光だまり */}
      <instancedMesh ref={poolRef} args={[undefined, undefined, n]} frustumCulled={false} renderOrder={2}>
        <planeGeometry args={[4.2, 4.2]} />
        <meshBasicMaterial
          map={glow}
          color="#ffb060"
          transparent
          opacity={night ? 0.55 : 0.35}
          depthWrite={false}
          blending={AdditiveBlending}
          toneMapped={false}
        />
      </instancedMesh>
    </group>
  )
}
