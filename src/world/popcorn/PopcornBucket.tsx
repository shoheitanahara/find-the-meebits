import { useLayoutEffect, useMemo, useRef } from 'react'
import { DoubleSide, type InstancedMesh, Object3D } from 'three'
import { getPopcornFlavor, type PopcornFlavorId } from './popcornFlavors'

/**
 * Meebits ロゴのポップコーンバケツ（画像なし・形だけで作る）。
 * 胴は縦縞の扇形パネル、正面と背面にロゴ（四角い地に縦長の目 2 つ）を胴に沿った曲面で貼る。
 * 色は味ごと（popcornFlavors.ts）。
 */

export const POPCORN_COLOR = '#f4d98a'
export const POPCORN_EMISSIVE = '#ffcf6a'

const BUCKET_H = 0.2
const BUCKET_R_TOP = 0.1
const BUCKET_R_BOTTOM = 0.075
const STRIPES = 12

/** 底からの高さ y での胴の半径 */
function radiusAt(y: number) {
  return BUCKET_R_BOTTOM + (BUCKET_R_TOP - BUCKET_R_BOTTOM) * (y / BUCKET_H)
}

/** 決まった並びの疑似乱数（毎回同じ山の形にする） */
function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

export type KernelSpot = [number, number, number, number]

/** 山盛りの粒の位置（半径 r・高さ h のドーム） */
export function domeSpots(count: number, r: number, h: number, baseY: number, seed: number): KernelSpot[] {
  const rand = seeded(seed)
  const spots: KernelSpot[] = []
  for (let i = 0; i < count; i += 1) {
    const a = rand() * Math.PI * 2
    const d = Math.sqrt(rand()) * r
    const top = h * Math.sqrt(Math.max(0, 1 - (d / r) ** 2))
    spots.push([Math.cos(a) * d, baseY + top * (0.55 + rand() * 0.45), Math.sin(a) * d, rand() * 3])
  }
  return spots
}

/** ポップコーン粒をまとめて描く */
export function PopcornKernels({
  spots,
  size,
  glow = 0,
  color = POPCORN_COLOR,
  glowColor = POPCORN_EMISSIVE,
}: {
  spots: KernelSpot[]
  size: number
  glow?: number
  color?: string
  glowColor?: string
}) {
  const ref = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const dummy = new Object3D()
    spots.forEach(([x, y, z, rot], i) => {
      dummy.position.set(x, y, z)
      dummy.rotation.set(rot, rot * 1.7, rot * 0.6)
      dummy.scale.setScalar(0.8 + (rot % 0.4))
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  }, [spots])

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, spots.length]} castShadow={false}>
      <icosahedronGeometry args={[size, 0]} />
      <meshStandardMaterial
        color={color}
        emissive={glowColor}
        emissiveIntensity={glow}
        roughness={0.85}
        flatShading
      />
    </instancedMesh>
  )
}

/**
 * 胴に沿った曲面パネル（高さ y0..y1、中心角 center、幅 width[m]）。
 * lift だけ胴から浮かせて重なりのちらつきを防ぐ。
 */
function SurfacePanel({
  y0,
  y1,
  center,
  width,
  lift,
  color,
}: {
  y0: number
  y1: number
  center: number
  width: number
  lift: number
  color: string
}) {
  const thetaLength = width / radiusAt((y0 + y1) / 2)
  return (
    <mesh position={[0, (y0 + y1) / 2, 0]}>
      <cylinderGeometry
        args={[
          radiusAt(y1) + lift,
          radiusAt(y0) + lift,
          y1 - y0,
          6,
          1,
          true,
          center - thetaLength / 2,
          thetaLength,
        ]}
      />
      <meshStandardMaterial color={color} roughness={0.5} />
    </mesh>
  )
}

/** ロゴ 250px 基準の目（x=55–83 / 167–195、y=97–152） */
const LOGO_SIZE = 0.074
const LOGO_CENTER_Y = 0.104
const EYE_W = (28 / 250) * LOGO_SIZE
const EYE_H = (55 / 250) * LOGO_SIZE
const EYE_OFFSET = ((69 - 125) / 250) * LOGO_SIZE
const EYE_CENTER_Y = LOGO_CENTER_Y + ((125 - 124.5) / 250) * LOGO_SIZE

/** 正面（θ=0 が +Z）と背面に貼る Meebits ロゴ */
function BucketLogo({ center, ground, eye }: { center: number; ground: string; eye: string }) {
  const r = radiusAt(LOGO_CENTER_Y)
  const border = 0.004
  return (
    <group>
      {/* 縞と分ける細い縁 */}
      <SurfacePanel
        y0={LOGO_CENTER_Y - LOGO_SIZE / 2 - border}
        y1={LOGO_CENTER_Y + LOGO_SIZE / 2 + border}
        center={center}
        width={LOGO_SIZE + border * 2}
        lift={0.0012}
        color={eye}
      />
      <SurfacePanel
        y0={LOGO_CENTER_Y - LOGO_SIZE / 2}
        y1={LOGO_CENTER_Y + LOGO_SIZE / 2}
        center={center}
        width={LOGO_SIZE}
        lift={0.0024}
        color={ground}
      />
      {[-1, 1].map((side) => (
        <SurfacePanel
          key={side}
          y0={EYE_CENTER_Y - EYE_H / 2}
          y1={EYE_CENTER_Y + EYE_H / 2}
          center={center + (side * -EYE_OFFSET) / r}
          width={EYE_W}
          lift={0.0036}
          color={eye}
        />
      ))}
    </group>
  )
}

/** Meebits ロゴのバケツ。原点は底の中心、ロゴは +Z と -Z を向く */
export function PopcornBucket({ flavor }: { flavor?: PopcornFlavorId | null }) {
  const f = getPopcornFlavor(flavor)
  const kernels = useMemo(() => domeSpots(16, 0.085, 0.07, 0.2, 7), [])
  const stripeTheta = (Math.PI * 2) / STRIPES

  return (
    <group>
      {/* 縦縞（扇形パネルを交互の色で一周） */}
      {Array.from({ length: STRIPES }, (_, i) => (
        <mesh key={i} position={[0, BUCKET_H / 2, 0]} castShadow={i === 0}>
          <cylinderGeometry
            args={[
              BUCKET_R_TOP,
              BUCKET_R_BOTTOM,
              BUCKET_H,
              3,
              1,
              true,
              // ロゴの中心（θ=0）が縞の境目に来ないよう半本ずらす
              i * stripeTheta - stripeTheta / 2,
              stripeTheta,
            ]}
          />
          <meshStandardMaterial
            color={i % 2 === 0 ? f.cup : f.cupStripe}
            roughness={0.55}
            side={DoubleSide}
          />
        </mesh>
      ))}
      <BucketLogo center={0} ground={f.cup} eye={f.cupStripe} />
      <BucketLogo center={Math.PI} ground={f.cup} eye={f.cupStripe} />
      {/* 底 */}
      <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[BUCKET_R_BOTTOM, 16]} />
        <meshStandardMaterial color={f.base} roughness={0.7} />
      </mesh>
      {/* 口の縁 */}
      <mesh position={[0, BUCKET_H, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[BUCKET_R_TOP, 0.008, 6, 24]} />
        <meshStandardMaterial color={f.rim} roughness={0.5} />
      </mesh>
      {/* 中身（下地＋粒） */}
      <mesh position={[0, BUCKET_H - 0.005, 0]} scale={[1, 0.45, 1]}>
        <sphereGeometry args={[0.094, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={f.popcorn} roughness={0.9} />
      </mesh>
      <PopcornKernels spots={kernels} size={0.022} color={f.popcorn} glowColor={f.popcornGlow} />
    </group>
  )
}
