import { useMemo } from 'react'
import { CanvasTexture, Color, DoubleSide, RepeatWrapping, SRGBColorSpace, type Texture } from 'three'
import { Text } from '../world/WorldText'
import { PopcornBucket, PopcornKernels, domeSpots } from '../world/popcorn/PopcornBucket'
import { getPopcornFlavor, type PopcornFlavorId } from '../world/popcorn/popcornFlavors'
import { getPopcornStand } from './popcorn'
import type { ParkZoneId } from './parkZones'

/**
 * ポップコーンワゴン（大きな二輪＋ガラスケース＋縞の屋根）と右隣のゴミ箱。
 * 胴・屋根・中の粒の色は味ごと（Plaza の塩はクラシックな赤）。光らせるのは中の粒をほんのり程度。
 * 正面の羽目板に味の名前。
 */

const CREAM = '#f1e6cf'
const BRASS = '#c9a457'

/** 色を少し暗くする（車輪・屋根の縁など） */
function darken(hex: string, amount = 0.76): string {
  return `#${new Color(hex).multiplyScalar(amount).getHexString()}`
}

const stripeTextures = new Map<string, Texture>()

/** 2 色の縦縞（屋根）。色の組ごとに 1 枚 */
function getStripeTexture(a: string, b: string): Texture {
  const key = `${a}/${b}`
  const cached = stripeTextures.get(key)
  if (cached) return cached
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 4
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = b
    ctx.fillRect(0, 0, 64, 4)
    ctx.fillStyle = a
    ctx.fillRect(0, 0, 32, 4)
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  stripeTextures.set(key, texture)
  return texture
}

function useStripeTexture(a: string, b: string, repeat: number): Texture {
  return useMemo(() => {
    const texture = getStripeTexture(a, b).clone()
    texture.repeat.set(repeat, 1)
    texture.needsUpdate = true
    return texture
  }, [a, b, repeat])
}

function SpokedWheel({ x, rimColor }: { x: number; rimColor: string }) {
  const radius = 0.4
  const spokes = 8
  return (
    <group position={[x, radius + 0.02, 0]} rotation={[0, Math.PI / 2, 0]}>
      <mesh castShadow>
        <torusGeometry args={[radius, 0.032, 8, 32]} />
        <meshStandardMaterial color={rimColor} roughness={0.55} />
      </mesh>
      {Array.from({ length: spokes }, (_, i) => (
        <mesh key={i} rotation={[0, 0, (i / spokes) * Math.PI]}>
          <boxGeometry args={[radius * 2 - 0.04, 0.022, 0.022]} />
          <meshStandardMaterial color={BRASS} metalness={0.55} roughness={0.38} />
        </mesh>
      ))}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.07, 0.07, 0.1, 14]} />
        <meshStandardMaterial color={BRASS} metalness={0.6} roughness={0.35} />
      </mesh>
    </group>
  )
}

function PopcornCartModel({ flavor }: { flavor: PopcornFlavorId }) {
  const f = getPopcornFlavor(flavor)
  const cartColor = f.cart
  const cartDark = darken(f.cart)
  const label = f.label.en.toUpperCase()
  const labelSize = Math.min(0.15, 1.0 / (label.length * 0.72))
  const roofStripes = useStripeTexture(f.roof, f.roofStripe, 8)
  const heap = useMemo(() => domeSpots(110, 0.58, 0.26, 1.0, 21), [])
  const kettleSpill = useMemo(() => domeSpots(14, 0.12, 0.05, 1.56, 5), [])

  const bodyW = 1.36
  const bodyD = 0.86
  const cabinetBottom = 0.4
  const cabinetTop = 0.96
  const glassTop = 1.72
  const glassH = glassTop - cabinetTop
  const cornerX = bodyW / 2 - 0.03
  const cornerZ = bodyD / 2 - 0.03
  const scallops = 7

  return (
    <group>
      <SpokedWheel x={-0.78} rimColor={cartDark} />
      <SpokedWheel x={0.78} rimColor={cartDark} />
      {/* 車軸 */}
      <mesh position={[0, 0.42, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.025, 0.025, 1.56, 8]} />
        <meshStandardMaterial color="#3a3236" metalness={0.5} roughness={0.5} />
      </mesh>
      {/* 前後の脚（止め脚） */}
      {[-0.32, 0.32].map((z) => (
        <mesh key={z} position={[0, (cabinetBottom + 0.02) / 2, z]} castShadow>
          <boxGeometry args={[0.06, cabinetBottom + 0.02, 0.06]} />
          <meshStandardMaterial color={BRASS} metalness={0.55} roughness={0.4} />
        </mesh>
      ))}

      {/* 下のキャビネット */}
      <mesh position={[0, (cabinetBottom + cabinetTop) / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[bodyW, cabinetTop - cabinetBottom, bodyD]} />
        <meshStandardMaterial color={cartColor} roughness={0.55} />
      </mesh>
      {/* 正面のクリームの羽目板と真鍮の縁 */}
      <mesh position={[0, (cabinetBottom + cabinetTop) / 2, bodyD / 2 + 0.006]}>
        <boxGeometry args={[bodyW - 0.22, cabinetTop - cabinetBottom - 0.16, 0.012]} />
        <meshStandardMaterial color={CREAM} roughness={0.6} />
      </mesh>
      <Text
        position={[0, (cabinetBottom + cabinetTop) / 2, bodyD / 2 + 0.014]}
        fontSize={labelSize}
        color={cartColor}
        anchorX="center"
        anchorY="middle"
        letterSpacing={0.08}
      >
        {label}
      </Text>
      {[cabinetBottom, cabinetTop].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <boxGeometry args={[bodyW + 0.04, 0.04, bodyD + 0.04]} />
          <meshStandardMaterial color={BRASS} metalness={0.55} roughness={0.38} />
        </mesh>
      ))}
      {/* 売り口のせり出し棚 */}
      <mesh position={[0, cabinetTop + 0.01, bodyD / 2 + 0.1]} castShadow>
        <boxGeometry args={[bodyW - 0.1, 0.035, 0.2]} />
        <meshStandardMaterial color={cartDark} roughness={0.5} />
      </mesh>
      {/* 棚の上に空のバケツ（左） */}
      <group position={[-0.44, cabinetTop + 0.03, bodyD / 2 + 0.1]}>
        <PopcornBucket flavor={flavor} />
      </group>
      {/* 押し手（左＝-X 側。右隣はゴミ箱） */}
      <mesh position={[-bodyW / 2 - 0.2, cabinetTop - 0.02, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.025, 0.025, bodyD * 0.8, 8]} />
        <meshStandardMaterial color={BRASS} metalness={0.6} roughness={0.35} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[-bodyW / 2 - 0.1, cabinetTop - 0.02, side * bodyD * 0.4]}
          rotation={[0, 0, Math.PI / 2]}
        >
          <cylinderGeometry args={[0.02, 0.02, 0.2, 8]} />
          <meshStandardMaterial color={BRASS} metalness={0.6} roughness={0.35} />
        </mesh>
      ))}

      {/* ガラスケース */}
      <mesh position={[0, cabinetTop + glassH / 2, 0]}>
        <boxGeometry args={[bodyW - 0.06, glassH, bodyD - 0.06]} />
        <meshStandardMaterial
          color="#e6f4ff"
          transparent
          opacity={0.16}
          roughness={0.08}
          metalness={0.1}
          depthWrite={false}
        />
      </mesh>
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} position={[sx * cornerX, cabinetTop + glassH / 2, sz * cornerZ]}>
            <cylinderGeometry args={[0.022, 0.022, glassH, 8]} />
            <meshStandardMaterial color={BRASS} metalness={0.6} roughness={0.35} />
          </mesh>
        )),
      )}
      {/* 中のポップコーンの山と、上から吊ったケトル */}
      <group scale={[1, 1, 0.62]}>
        <PopcornKernels spots={heap} size={0.034} glow={0.28} color={f.popcorn} glowColor={f.popcornGlow} />
      </group>
      <mesh position={[0, cabinetTop + 0.05, 0]} scale={[1, 0.22, 0.62]}>
        <sphereGeometry args={[0.56, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial
          color={f.popcorn}
          emissive={f.popcornGlow}
          emissiveIntensity={0.18}
          roughness={0.9}
        />
      </mesh>
      <mesh position={[0, glassTop - 0.08, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 0.16, 6]} />
        <meshStandardMaterial color="#9aa0a8" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh position={[0, glassTop - 0.24, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.13, 0.18, 18]} />
        <meshStandardMaterial color="#c8ccd2" metalness={0.85} roughness={0.25} />
      </mesh>
      <PopcornKernels spots={kettleSpill} size={0.026} glow={0.2} color={f.popcorn} glowColor={f.popcornGlow} />

      {/* 屋根：平板＋縞の四角錐＋スカラップのたれ */}
      <mesh position={[0, glassTop + 0.03, 0]} castShadow>
        <boxGeometry args={[bodyW + 0.18, 0.06, bodyD + 0.18]} />
        <meshStandardMaterial color={cartDark} roughness={0.55} />
      </mesh>
      <group position={[0, glassTop + 0.24, 0]} scale={[1, 1, (bodyD + 0.18) / (bodyW + 0.18)]}>
        <mesh rotation={[0, Math.PI / 4, 0]} castShadow>
          <cylinderGeometry args={[0.06, (bodyW + 0.18) / Math.SQRT2, 0.36, 4, 1, true]} />
          <meshStandardMaterial map={roofStripes} roughness={0.6} side={DoubleSide} />
        </mesh>
      </group>
      {[1, -1].map((sz) =>
        Array.from({ length: scallops }, (_, i) => {
          const w = (bodyW + 0.18) / scallops
          const x = -(bodyW + 0.18) / 2 + w * (i + 0.5)
          return (
            <mesh
              key={`f${sz}-${i}`}
              position={[x, glassTop, sz * ((bodyD + 0.18) / 2 + 0.004)]}
              rotation={[0, sz > 0 ? 0 : Math.PI, Math.PI]}
            >
              <circleGeometry args={[w / 2, 12, 0, Math.PI]} />
              <meshStandardMaterial color={i % 2 === 0 ? f.roof : f.roofStripe} roughness={0.6} side={DoubleSide} />
            </mesh>
          )
        }),
      )}
      <mesh position={[0, glassTop + 0.46, 0]}>
        <sphereGeometry args={[0.07, 14, 10]} />
        <meshStandardMaterial color={BRASS} metalness={0.65} roughness={0.32} />
      </mesh>

      {/* 屋根の上の看板（表裏） */}
      <group position={[0, glassTop + 0.62, 0]}>
        <mesh castShadow>
          <boxGeometry args={[1.18, 0.28, 0.05]} />
          <meshStandardMaterial color={CREAM} roughness={0.55} />
        </mesh>
        <mesh>
          <boxGeometry args={[1.24, 0.34, 0.03]} />
          <meshStandardMaterial color={BRASS} metalness={0.55} roughness={0.38} />
        </mesh>
        {[1, -1].map((sz) => (
          <Text
            key={sz}
            position={[0, 0, sz * 0.03]}
            rotation={[0, sz > 0 ? 0 : Math.PI, 0]}
            fontSize={0.17}
            color={cartColor}
            anchorX="center"
            anchorY="middle"
            letterSpacing={0.1}
          >
            POPCORN
          </Text>
        ))}
        <mesh position={[0, -0.21, 0]}>
          <boxGeometry args={[0.04, 0.12, 0.04]} />
          <meshStandardMaterial color={BRASS} metalness={0.55} roughness={0.38} />
        </mesh>
      </group>
    </group>
  )
}

/** 真鍮の縁と丸い蓋のゴミ箱（正面に投入口） */
function TrashCanModel() {
  const bodyH = 0.78
  return (
    <group>
      <mesh position={[0, bodyH / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.3, 0.27, bodyH, 16]} />
        <meshStandardMaterial color="#2c3a34" roughness={0.6} metalness={0.2} flatShading />
      </mesh>
      {[0.06, bodyH - 0.04].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[y < 0.4 ? 0.275 : 0.302, 0.018, 6, 24]} />
          <meshStandardMaterial color={BRASS} metalness={0.55} roughness={0.38} />
        </mesh>
      ))}
      {/* 蓋 */}
      <mesh position={[0, bodyH, 0]} scale={[1, 0.55, 1]} castShadow>
        <sphereGeometry args={[0.31, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#2c3a34" roughness={0.55} metalness={0.25} />
      </mesh>
      <mesh position={[0, bodyH + 0.19, 0]}>
        <sphereGeometry args={[0.045, 12, 8]} />
        <meshStandardMaterial color={BRASS} metalness={0.6} roughness={0.35} />
      </mesh>
      {/* 投入口（手前） */}
      <mesh position={[0, bodyH + 0.07, 0.24]} rotation={[-0.55, 0, 0]}>
        <boxGeometry args={[0.26, 0.1, 0.02]} />
        <meshStandardMaterial color="#0e1210" roughness={0.9} />
      </mesh>
      <Text
        position={[0, bodyH * 0.55, 0.3]}
        fontSize={0.07}
        color={BRASS}
        anchorX="center"
        anchorY="middle"
        letterSpacing={0.06}
      >
        THANK YOU
      </Text>
    </group>
  )
}

/** エリアのワゴン＋ゴミ箱 */
export function PopcornStand({ zoneId }: { zoneId: ParkZoneId }) {
  const { cart, trash, flavor } = getPopcornStand(zoneId)
  return (
    <>
      <group position={cart}>
        <PopcornCartModel flavor={flavor} />
      </group>
      <group position={trash}>
        <TrashCanModel />
      </group>
    </>
  )
}
