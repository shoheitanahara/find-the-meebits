import { useEffect, useMemo, useState } from 'react'
import { Text } from '../../world/WorldText'
import { CanvasTexture, Color, SRGBColorSpace, TextureLoader, Vector2, type Texture } from 'three'
import { SHOOTING_GALLERY } from '../config'
import { PopcornBucket } from '../../world/popcorn/PopcornBucket'
import { BalloonMesh, CAN_RADIUS, DrinkCan } from '../../top/treats/TreatProps'
import type { BalloonColorId, DrinkId } from '../../top/treats/treatConfig'
import { getBottleLabelTexture, getDesignBottleLabelTexture, getMeebitsWordmarkTexture } from '../../top/treats/treatTextures'
import { POPCORN_FLAVOR_IDS } from '../../world/popcorn/popcornFlavors'
import {
  createSeededRng,
  getUtcDateKey,
  hashStringToSeed,
  MEEBIT_ID_MAX,
} from '../../top/dailyFeatured'
import {
  DEFAULT_PREVIEW_PRIORITY,
  getTargetPreviewImage,
  requestTargetPreview,
  subscribeTargetPreview,
} from '../../ui/targetPreviewCache'

/**
 * 山のロッジの中にある、Meebits Park の射的ブース。
 * 板張りの壁・丸太の梁・石積みの腰壁に、アルペン風の赤とクリームの差し色と暖色の電球。
 * ゲームに関わる寸法（部屋の広さ・カウンター・的の棚・的を見え隠れさせるバックバー）は変えない。
 */
const C = {
  /** ロッジの木（壁・幕板）。以前の紺の代わり */
  navy: '#5a3d28',
  navyDeep: '#33241a',
  navyStripe: '#4a3322',
  stone: '#76716a',
  stoneDark: '#615d57',
  timber: '#765033',
  cream: '#efe4cc',
  creamShade: '#d9cba9',
  coral: '#d9534a',
  coralDeep: '#a83c35',
  oak: '#8a6240',
  oakDark: '#5e4129',
  brass: '#d6ad62',
  bulb: '#ffe7ac',
  bulbGlow: '#ff9d2e',
} as const

const FLOOR_PLANK_Z = [-7.8, -6.2, -4.6, -3, -1.4, 0.2, 1.8, 3.4, 5] as const
const PENDANT_X = [-3.4, 0, 3.4] as const
const BOTTLE_PROFILE = [
  new Vector2(0, -0.29),
  new Vector2(0.12, -0.29),
  new Vector2(0.145, -0.25),
  new Vector2(0.15, -0.18),
  new Vector2(0.15, 0.12),
  new Vector2(0.14, 0.18),
  new Vector2(0.095, 0.25),
  new Vector2(0.06, 0.28),
  new Vector2(0.055, 0.43),
  new Vector2(0, 0.43),
]

export function ShootingGalleryRoom() {
  const { roomHalfX, roomMinZ, roomMaxZ, counterZ } = SHOOTING_GALLERY
  const depth = roomMaxZ - roomMinZ
  const centerZ = (roomMaxZ + roomMinZ) * 0.5

  return (
    <group>
      <color attach="background" args={['#120e0b']} />
      <fog attach="fog" args={['#17110d', 14, 34]} />
      <ambientLight intensity={0.3} color="#c8c0b0" />
      <hemisphereLight args={['#8a9cc0', '#2a2018', 0.45]} />
      <directionalLight
        castShadow
        position={[-5, 11, 7]}
        intensity={2.0}
        color="#ffe2b8"
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={8}
        shadow-camera-bottom={-5}
        shadow-bias={-0.0002}
      />
      <spotLight
        castShadow
        position={[1.2, 4.8, 2.5]}
        intensity={65}
        distance={18}
        angle={0.52}
        penumbra={0.65}
        decay={2}
        color="#ffe0b0"
        shadow-mapSize={[1024, 1024]}
      />
      <pointLight position={[1.2, 3.5, -3.8]} intensity={22} distance={9} decay={2} color="#ffc27a" />
      <pointLight position={[-4.6, 2.6, -1.6]} intensity={8} distance={6} decay={2} color="#ffd2a0" />
      <pointLight position={[5.0, 2.6, -2.6]} intensity={8} distance={6} decay={2} color="#ffd2a0" />

      {/* 床（明るめのオークの板張り） */}
      {/* 土台の上面（-0.01）は板張り（0.01）より下。同じ高さだと視点を動かすとちらつく */}
      <mesh position={[0, -0.07, centerZ]} receiveShadow>
        <boxGeometry args={[roomHalfX * 2 + 2, 0.12, depth + 2]} />
        <meshStandardMaterial color={C.oakDark} roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.01, centerZ]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[roomHalfX * 2, depth]} />
        <meshStandardMaterial color="#7a5638" roughness={0.85} />
      </mesh>
      {FLOOR_PLANK_Z.map((z) => (
        <mesh key={`floor-seam-${z}`} position={[0, 0.018, z]} receiveShadow>
          <boxGeometry args={[roomHalfX * 2, 0.012, 0.025]} />
          <meshStandardMaterial color="#3e2b1d" roughness={0.95} />
        </mesh>
      ))}

      {/* 背壁・側壁：紺の壁に、クリームの腰板と真鍮の見切り */}
      <mesh position={[0, 2.4, roomMinZ - 0.2]} castShadow receiveShadow>
        <boxGeometry args={[roomHalfX * 2 + 1, 5.2, 0.4]} />
        <meshStandardMaterial color={C.navyDeep} roughness={0.9} />
      </mesh>
      {([-1, 1] as const).map((side) => (
        <group key={side}>
          <mesh position={[side * (roomHalfX + 0.15), 2.2, centerZ]} castShadow receiveShadow>
            <boxGeometry args={[0.35, 4.6, depth + 0.8]} />
            <meshStandardMaterial color={C.navy} roughness={0.9} />
          </mesh>
          {/* 丸太を積んだような横の目地 */}
          {[1.5, 1.95, 2.4, 2.85, 3.3, 3.75].map((y) => (
            <mesh key={y} position={[side * (roomHalfX - 0.03), y, centerZ]}>
              <boxGeometry args={[0.04, 0.05, depth]} />
              <meshStandardMaterial color={C.navyDeep} roughness={0.9} />
            </mesh>
          ))}
          {/* 石積みの腰壁 */}
          <mesh position={[side * (roomHalfX - 0.05), 0.55, centerZ]} receiveShadow>
            <boxGeometry args={[0.08, 1.1, depth]} />
            <meshStandardMaterial color={C.stone} roughness={0.95} />
          </mesh>
          {[-6.6, -4.4, -2.2, 0, 2.2, 4.4].map((z, i) => (
            <mesh key={`stone-${z}`} position={[side * (roomHalfX - 0.1), 0.28 + (i % 2) * 0.5, z + (i % 2) * 0.6]}>
              <boxGeometry args={[0.04, 0.36, 1.3]} />
              <meshStandardMaterial color={C.stoneDark} roughness={0.95} />
            </mesh>
          ))}
          <mesh position={[side * (roomHalfX - 0.08), 1.12, centerZ]}>
            <boxGeometry args={[0.05, 0.05, depth]} />
            <meshStandardMaterial color={C.brass} metalness={0.5} roughness={0.35} />
          </mesh>
        </group>
      ))}

      <TargetStage />

      {/* 天井：紺の梁と、梁に沿った電球のガーランド */}
      {[-4, -1, 2, 4.5].map((z) => (
        <group key={z}>
          <mesh position={[0, 4.35, z]} castShadow>
            <boxGeometry args={[roomHalfX * 2 - 0.4, 0.28, 0.28]} />
            <meshStandardMaterial color={C.timber} roughness={0.72} />
          </mesh>
          {z < 3 ? <BulbGarland z={z} width={roomHalfX * 2 - 1.2} /> : null}
        </group>
      ))}
      {PENDANT_X.map((x) => (
        <PendantLamp key={x} position={[x, 3.95, -0.8]} />
      ))}

      <ShootingCounter counterZ={counterZ} />
      {/* 三段のターゲット棚（寸法はそのまま。クリームの板にコーラルの縁） */}
      {SHOOTING_GALLERY.laneZ.map((z, index) => (
        <group key={z}>
          <mesh position={[1, 0.14 + index * 0.035, z]} receiveShadow castShadow>
            <boxGeometry args={[7.25, 0.2, 0.48]} />
            <meshStandardMaterial color={index % 2 === 0 ? C.creamShade : '#cbbd9b'} roughness={0.7} />
          </mesh>
          <mesh position={[1, 0.27 + index * 0.035, z + 0.22]}>
            <boxGeometry args={[7.05, 0.055, 0.045]} />
            <meshStandardMaterial color={C.coral} roughness={0.5} />
          </mesh>
        </group>
      ))}
      <CounterPopcorn />
      {SHOOTING_GALLERY.barObstacleSegments.map(({ x, z, width }, index) => (
        <BackBar key={`${x}-${z}`} position={[x, 0, z]} width={width} goods={index === 0 ? 'bottles' : 'cans'} />
      ))}

      {/* 景品の棚：左は瓶だけ、右は缶だけ */}
      <BottleShelf position={[-4.75, 2.05, -1.7]} />
      <CanShelf position={[5.15, 2.2, -2.8]} />

      {/* 景品の木箱と風船（丸太・岩・樽の代わり） */}
      <PrizeCrate position={[-4.8, 0, 1.6]} />
      <PrizeCrate position={[4.6, 0, 1.2]} scale={0.85} />
      <BalloonBunch position={[-5.3, 0, 3.3]} colors={['red', 'snoutz', 'yellow']} />
      <BalloonBunch position={[5.2, 0, 3.1]} colors={['blue', 'stylized', 'pink']} />
      <LogStack position={[-5.2, 0.38, -4.9]} />
      <LogStack position={[5.35, 0.38, -5.4]} />
      <Planter position={[-5.6, 0, -6.9]} />
      <Planter position={[5.6, 0, -7.0]} />

      <CounterSign counterZ={counterZ} />
    </group>
  )
}

/** 的の舞台：紺のストライプの幕板に、電球の縁取りのアーチ。上に Meebits のロゴ */
function TargetStage() {
  const { roomMinZ } = SHOOTING_GALLERY
  const stripes = useMemo(() => Array.from({ length: 16 }, (_, i) => -3.6 + 0.225 + i * 0.45), [])
  const wordmark = getMeebitsWordmarkTexture(C.cream, C.navyDeep)
  return (
    <group position={[1, 0, roomMinZ + 0.14]}>
      <mesh position={[0, 2.15, 0]} receiveShadow>
        <boxGeometry args={[7.35, 4.15, 0.16]} />
        <meshStandardMaterial color={C.navy} roughness={0.8} />
      </mesh>
      {/* 控えめな縦じま（テントの幕のように） */}
      {stripes.map((x, i) =>
        i % 2 === 0 ? (
          <mesh key={x} position={[x, 2.3, 0.09]}>
            <boxGeometry args={[0.45, 3.7, 0.02]} />
            <meshStandardMaterial color={C.navyStripe} roughness={0.85} />
          </mesh>
        ) : null,
      )}
      {/* 不揃いな石積みの腰壁 */}
      {[0.22, 0.64].map((y, row) =>
        [-3.25, -2.45, -1.65, -0.82, 0, 0.82, 1.65, 2.45, 3.25].map((x, index) => (
          <mesh
            key={`stone-${row}-${x}`}
            position={[x + (row === 0 ? 0 : 0.22), y, 0.12]}
            rotation={[0, 0, ((index + row) % 3 - 1) * 0.025]}
            castShadow
          >
            <boxGeometry args={[0.72 + ((index + row) % 2) * 0.08, 0.38, 0.14]} />
            <meshStandardMaterial color={(index + row) % 2 === 0 ? C.stone : C.stoneDark} roughness={0.96} />
          </mesh>
        )),
      )}
      {/* ロッジの柱・梁・方杖 */}
      {([-2.78, 2.78] as const).map((x) => (
        <mesh key={`lodge-post-${x}`} position={[x, 2.32, 0.2]} castShadow>
          <boxGeometry args={[0.24, 3.05, 0.2]} />
          <meshStandardMaterial color={C.timber} roughness={0.72} />
        </mesh>
      ))}
      <mesh position={[0, 3.22, 0.2]} castShadow>
        <boxGeometry args={[6.05, 0.25, 0.2]} />
        <meshStandardMaterial color={C.timber} roughness={0.7} />
      </mesh>
      {/* 柱と梁の角の短い方杖（プリントの上の余白に収める） */}
      {([-1, 1] as const).map((side) => (
        <mesh key={`brace-${side}`} position={[side * 2.5, 2.97, 0.2]} rotation={[0, 0, side * -0.78]} castShadow>
          <boxGeometry args={[0.56, 0.12, 0.16]} />
          <meshStandardMaterial color={C.timber} roughness={0.72} />
        </mesh>
      ))}
      <mesh position={[0, 0.86, 0.13]}>
        <boxGeometry args={[7.2, 0.05, 0.05]} />
        <meshStandardMaterial color={C.brass} metalness={0.5} roughness={0.35} />
      </mesh>

      <FeaturedMeebitPrints />

      {/* アーチ：クリームの柱と梁、コーラルの細い線、電球 */}
      {([-3.78, 3.78] as const).map((x) => (
        <group key={`stage-column-${x}`} position={[x, 2.15, 0.2]}>
          <mesh castShadow>
            <boxGeometry args={[0.32, 4.5, 0.3]} />
            <meshStandardMaterial color={C.timber} roughness={0.68} />
          </mesh>
          <mesh position={[0, 0, 0.16]}>
            <boxGeometry args={[0.07, 4.18, 0.03]} />
            <meshStandardMaterial color={C.coral} roughness={0.5} />
          </mesh>
          {[-1.6, -0.8, 0, 0.8, 1.6].map((y) => (
            <MarqueeBulb key={y} position={[0, y, 0.19]} />
          ))}
        </group>
      ))}
      <mesh position={[0, 4.3, 0.2]} castShadow>
        <boxGeometry args={[7.9, 0.42, 0.34]} />
        <meshStandardMaterial color={C.timber} roughness={0.68} />
      </mesh>
      <mesh position={[0, 4.3, 0.38]}>
        <boxGeometry args={[7.6, 0.06, 0.03]} />
        <meshStandardMaterial color={C.coral} roughness={0.5} />
      </mesh>
      {Array.from({ length: 13 }, (_, i) => -3.3 + i * 0.55).map((x) =>
        Math.abs(x) < 1.0 ? null : <MarqueeBulb key={x} position={[x, 4.3, 0.4]} />,
      )}
      {/* 中央の Meebits ロゴの銘板 */}
      <mesh position={[0, 4.3, 0.39]}>
        <boxGeometry args={[1.86, 0.5, 0.04]} />
        <meshStandardMaterial color={C.navyDeep} roughness={0.6} />
      </mesh>
      <mesh position={[0, 4.3, 0.415]}>
        <planeGeometry args={[1.74, 0.42]} />
        <meshStandardMaterial map={wordmark} emissiveMap={wordmark} emissive="#ffffff" emissiveIntensity={0.18} roughness={0.6} />
      </mesh>
    </group>
  )
}

function MarqueeBulb({ position }: { position: [number, number, number] }) {
  return (
    <mesh position={position}>
      <sphereGeometry args={[0.05, 10, 8]} />
      <meshStandardMaterial color={C.bulb} emissive={C.bulbGlow} emissiveIntensity={2.3} />
    </mesh>
  )
}

/** 梁に沿って、少したるんだ電球の列（本物のライトは使わない） */
function BulbGarland({ z, width }: { z: number; width: number }) {
  const bulbs = useMemo(() => {
    const n = 14
    return Array.from({ length: n }, (_, i) => {
      const t = i / (n - 1)
      const x = -width / 2 + t * width
      const sag = Math.sin(t * Math.PI * 3) ** 2 * 0.22
      return { x, y: 4.12 - sag }
    })
  }, [width])
  return (
    <group position={[0, 0, z + 0.2]}>
      {bulbs.map(({ x, y }) => (
        <mesh key={x} position={[x, y, 0]}>
          <sphereGeometry args={[0.04, 8, 6]} />
          <meshStandardMaterial color={C.bulb} emissive={C.bulbGlow} emissiveIntensity={1.8} />
        </mesh>
      ))}
    </group>
  )
}

function PendantLamp({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 0.5, 6]} />
        <meshStandardMaterial color="#222222" />
      </mesh>
      <mesh castShadow>
        <cylinderGeometry args={[0.12, 0.34, 0.24, 20, 1, true]} />
        <meshStandardMaterial color={C.cream} roughness={0.45} metalness={0.2} side={2} />
      </mesh>
      <mesh position={[0, -0.1, 0]}>
        <sphereGeometry args={[0.1, 16, 10]} />
        <meshStandardMaterial color="#fff2cc" emissive="#ffb85a" emissiveIntensity={2.4} />
      </mesh>
    </group>
  )
}

/** 射撃カウンター（寸法はそのまま。コーラルの腰板にクリームの天板） */
function ShootingCounter({ counterZ }: { counterZ: number }) {
  return (
    <group>
      <mesh position={[0, 0.7, counterZ]} castShadow receiveShadow>
        <boxGeometry args={[8.2, 1.15, 0.7]} />
        <meshStandardMaterial color={C.coralDeep} roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.32, counterZ]} castShadow>
        <boxGeometry args={[8.5, 0.14, 0.9]} />
        <meshStandardMaterial color={C.cream} roughness={0.55} />
      </mesh>
      {[-3.05, -1.02, 1.02, 3.05].map((x) => (
        <group key={`counter-panel-${x}`} position={[x, 0.7, counterZ + 0.365]}>
          <mesh>
            <boxGeometry args={[1.72, 0.82, 0.045]} />
            <meshStandardMaterial color={C.coral} roughness={0.6} />
          </mesh>
          <mesh position={[0, 0, 0.03]}>
            <boxGeometry args={[1.5, 0.62, 0.02]} />
            <meshStandardMaterial color={C.cream} roughness={0.65} />
          </mesh>
          <mesh position={[0, 0, 0.045]}>
            <boxGeometry args={[1.38, 0.5, 0.012]} />
            <meshStandardMaterial color={C.coral} roughness={0.6} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 1.4, counterZ + 0.1]}>
        <boxGeometry args={[8.15, 0.035, 0.72]} />
        <meshStandardMaterial color={C.creamShade} roughness={0.5} />
      </mesh>
      <mesh position={[0, 1.39, counterZ + 0.455]}>
        <boxGeometry args={[8.5, 0.05, 0.03]} />
        <meshStandardMaterial color={C.brass} metalness={0.5} roughness={0.35} />
      </mesh>
      {/* 真鍮のフットレール */}
      <mesh position={[0, 0.38, counterZ + 0.66]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.035, 0.035, 7.5, 14]} />
        <meshStandardMaterial color={C.brass} metalness={0.76} roughness={0.25} />
      </mesh>
      {[-3.45, 3.45].map((x) => (
        <mesh key={`foot-rail-bracket-${x}`} position={[x, 0.38, counterZ + 0.48]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 0.38, 12]} />
          <meshStandardMaterial color={C.brass} metalness={0.7} roughness={0.28} />
        </mesh>
      ))}
    </group>
  )
}

/** カウンター上の看板 */
function CounterSign({ counterZ }: { counterZ: number }) {
  return (
    <group position={[0, 3.9, counterZ + 0.2]}>
      <mesh position={[0, 0, -0.06]} castShadow>
        <boxGeometry args={[5.55, 1.3, 0.2]} />
        <meshStandardMaterial color={C.coral} roughness={0.55} />
      </mesh>
      <mesh>
        <boxGeometry args={[5.25, 1.02, 0.2]} />
        <meshStandardMaterial color={C.cream} roughness={0.55} />
      </mesh>
      <Text position={[0, 0.06, 0.12]} fontSize={0.4} color={C.navyDeep} anchorX="center" anchorY="middle" letterSpacing={0.04}>
        SHOOTING GALLERY
      </Text>
      <Text position={[0, -0.33, 0.12]} fontSize={0.15} color={C.coralDeep} anchorX="center" anchorY="middle" letterSpacing={0.2}>
        MEEBITS PARK
      </Text>
      {[-2.45, -1.75, -1.05, -0.35, 0.35, 1.05, 1.75, 2.45].map((x) => (
        <MarqueeBulb key={`marquee-bulb-${x}`} position={[x, 0.6, 0.12]} />
      ))}
    </group>
  )
}

/**
 * プリントの Meebit は日替わりの固定 2 体。
 * 訪問ごとの完全ランダムにすると毎回新規プレビュー生成が走るため、
 * 日付シードで全ユーザー共通にしてキャッシュを効かせる。
 */
function pickDailyPosterIds(): [number, number] {
  const rng = createSeededRng(hashStringToSeed(`shooting-gallery-poster:${getUtcDateKey()}`))
  const first = Math.floor(rng() * MEEBIT_ID_MAX) + 1
  let second = Math.floor(rng() * MEEBIT_ID_MAX) + 1
  if (second === first) {
    second = (second % MEEBIT_ID_MAX) + 1
  }
  return [first, second]
}

const POSTER_MEEBIT_IDS = pickDailyPosterIds()

/** 既存プレビューキャッシュ（静止画 → VRM キャプチャ）経由でテクスチャを得る。 */
function useMeebitPosterTexture(meebitNumber: number) {
  const [imageSrc, setImageSrc] = useState(() => getTargetPreviewImage(meebitNumber))
  const [texture, setTexture] = useState<Texture | null>(null)

  useEffect(() => {
    requestTargetPreview(meebitNumber, DEFAULT_PREVIEW_PRIORITY)
    setImageSrc(getTargetPreviewImage(meebitNumber))
    return subscribeTargetPreview(meebitNumber, () => {
      setImageSrc(getTargetPreviewImage(meebitNumber))
    })
  }, [meebitNumber])

  useEffect(() => {
    if (!imageSrc) return
    let disposed = false
    let loaded: Texture | null = null
    new TextureLoader().load(imageSrc, (next) => {
      if (disposed) {
        next.dispose()
        return
      }
      next.colorSpace = SRGBColorSpace
      loaded = next
      setTexture(next)
    })
    return () => {
      disposed = true
      loaded?.dispose()
    }
  }, [imageSrc])

  return texture
}

function FeaturedMeebitPrints() {
  const [leftMeebitId, rightMeebitId] = POSTER_MEEBIT_IDS
  const leftTexture = useMeebitPosterTexture(leftMeebitId)
  const rightTexture = useMeebitPosterTexture(rightMeebitId)
  return (
    <group>
      <FramedPrint position={[-1.9, 1.95, 0.24]} meebitId={leftMeebitId} texture={leftTexture} stampTilt={0.22} />
      <FramedPrint position={[1.9, 1.95, 0.24]} meebitId={rightMeebitId} texture={rightTexture} stampTilt={-0.18} />
    </group>
  )
}

/** 赤いインクの WANTED スタンプ（二重の枠、インクのかすれ） */
let wantedStamp: CanvasTexture | null = null
function getWantedStampTexture() {
  if (wantedStamp) return wantedStamp
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 206
  const g = canvas.getContext('2d')!
  const ink = 'rgba(196, 38, 38, 0.86)'
  g.strokeStyle = ink
  g.lineWidth = 14
  g.strokeRect(10, 10, 492, 186)
  g.lineWidth = 5
  g.strokeRect(28, 28, 456, 150)
  g.fillStyle = ink
  g.font = '900 112px system-ui, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText('WANTED', 256, 108)
  // インクのかすれ（決まった位置を少し抜く）
  g.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 70; i += 1) {
    const x = ((i * 97 + 31) % 509) + 1
    const y = ((i * 53 + 17) % 203) + 1
    const r = 2 + (i % 4) * 1.6
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fill()
  }
  wantedStamp = new CanvasTexture(canvas)
  wantedStamp.colorSpace = SRGBColorSpace
  return wantedStamp
}

/** 額装した Meebit のプリント（オークの額・クリームのマット） */
function FramedPrint({
  position,
  meebitId,
  texture,
  stampTilt,
}: {
  position: [number, number, number]
  meebitId: number
  texture: Texture | null
  stampTilt: number
}) {
  return (
    <group position={position}>
      <mesh castShadow>
        <boxGeometry args={[1.12, 1.4, 0.06]} />
        <meshStandardMaterial color={C.oak} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0, 0.032]}>
        <planeGeometry args={[0.98, 1.26]} />
        <meshStandardMaterial color={C.cream} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.08, 0.036]}>
        <planeGeometry args={[0.78, 0.86]} />
        <meshBasicMaterial map={texture ?? undefined} color={texture ? '#ffffff' : '#9aa3b8'} toneMapped={false} />
      </mesh>
      <Text position={[0, -0.48, 0.04]} fontSize={0.085} color={C.navyDeep} anchorX="center" anchorY="middle" letterSpacing={0.08}>
        {`MEEBIT #${meebitId}`}
      </Text>
      {/* 写真の上に押した赤い WANTED のスタンプ */}
      <mesh position={[0.08, -0.12, 0.04]} rotation={[0, 0, stampTilt]}>
        <planeGeometry args={[0.72, 0.29]} />
        <meshBasicMaterial map={getWantedStampTexture()} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  )
}

/** 的を完全には隠さず、移動中に見え隠れさせるバックバーの什器（寸法はそのまま） */
function BackBar({
  position,
  width,
  goods,
}: {
  position: [number, number, number]
  width: number
  goods: 'bottles' | 'cans'
}) {
  return (
    <group position={position}>
      <mesh position={[0, 0.43, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, 0.78, 0.62]} />
        <meshStandardMaterial color={C.navyDeep} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.84, 0.02]} castShadow receiveShadow>
        <boxGeometry args={[width + 0.16, 0.13, 0.76]} />
        <meshStandardMaterial color={C.cream} roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.91, 0.03]}>
        <boxGeometry args={[width + 0.08, 0.025, 0.66]} />
        <meshStandardMaterial color={C.creamShade} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.5, 0.315]}>
        <boxGeometry args={[width * 0.92, 0.05, 0.02]} />
        <meshStandardMaterial color={C.coral} roughness={0.5} />
      </mesh>
      {goods === 'bottles'
        ? ([-0.3, 0, 0.3] as const).map((ratio) => (
            <DecorativeBottle key={ratio} position={[ratio * width, 0.922, 0.02]} color="#50745e" scale={0.82} />
          ))
        : ([-0.36, -0.12, 0.12, 0.36] as const).map((ratio) => (
            <group key={ratio} position={[ratio * width, 0.922, 0.05]}>
              <DrinkCan drink="cola" scale={SHELF_CAN_SCALE} />
            </group>
          ))}
    </group>
  )
}

/** 景品棚の枠（紺の背板・クリームの棚板・真鍮の縁） */
function ShelfFrame({ shelfLevels }: { shelfLevels: readonly number[] }) {
  return (
    <group>
      <mesh position={[0, 0.1, -0.16]} castShadow receiveShadow>
        <boxGeometry args={[1.75, 2.75, 0.16]} />
        <meshStandardMaterial color={C.navyDeep} roughness={0.85} />
      </mesh>
      {([-0.83, 0.83] as const).map((x) => (
        <mesh key={`shelf-side-${x}`} position={[x, 0.1, 0]} castShadow>
          <boxGeometry args={[0.12, 2.9, 0.42]} />
          <meshStandardMaterial color={C.cream} roughness={0.6} />
        </mesh>
      ))}
      {shelfLevels.map((shelfY) => (
        <group key={shelfY}>
          <mesh position={[0, shelfY, 0]} castShadow>
            <boxGeometry args={[1.68, 0.11, 0.46]} />
            <meshStandardMaterial color={C.cream} roughness={0.6} />
          </mesh>
          <mesh position={[0, shelfY + 0.02, 0.24]}>
            <boxGeometry args={[1.55, 0.035, 0.035]} />
            <meshStandardMaterial color={C.brass} metalness={0.45} roughness={0.36} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 1.5, 0]} castShadow>
        <boxGeometry args={[1.82, 0.16, 0.46]} />
        <meshStandardMaterial color={C.cream} roughness={0.6} />
      </mesh>
    </group>
  )
}

const SHELF_LEVELS = [-0.78, 0, 0.78] as const

/** 瓶だけの棚。下から Meebits・Zombie Punk・Glyph の段に分けて、同じ大きさで等間隔に */
const BOTTLE_ROWS = [
  { color: '#567f6b', label: 'meebits' },
  { color: '#5b7d55', label: 'punk' },
  { color: '#3d4f7a', label: 'glyph' },
] as const

function BottleShelf({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <ShelfFrame shelfLevels={SHELF_LEVELS} />
      {SHELF_LEVELS.map((shelfY, row) =>
        ([-0.57, -0.19, 0.19, 0.57] as const).map((x) => (
          <DecorativeBottle
            key={`${shelfY}-${x}`}
            position={[x, shelfY + 0.055, 0.06]}
            color={BOTTLE_ROWS[row]!.color}
            label={BOTTLE_ROWS[row]!.label}
            scale={0.7}
          />
        )),
      )}
    </group>
  )
}

/** 缶だけの棚。下から Meebits・Snoutz・Stylized の段に分けて、正面向きに並べる */
const SHELF_CAN_SCALE = 2.6
const CAN_ROWS: readonly (readonly DrinkId[])[] = [
  ['cola', 'ramune', 'mango', 'grape'],
  ['snoutzOrange', 'snoutzOrange', 'snoutzOrange', 'snoutzOrange'],
  ['stylizedSunset', 'stylizedSunset', 'stylizedSunset', 'stylizedSunset'],
]

function CanShelf({ position }: { position: [number, number, number] }) {
  const step = CAN_RADIUS * SHELF_CAN_SCALE * 2 + 0.12
  return (
    <group position={position}>
      <ShelfFrame shelfLevels={SHELF_LEVELS} />
      {SHELF_LEVELS.map((shelfY, row) =>
        CAN_ROWS[row]!.map((drink, i) => (
          <group key={`${shelfY}-${i}`} position={[(i - 1.5) * step, shelfY + 0.055, 0.06]}>
            <DrinkCan drink={drink} scale={SHELF_CAN_SCALE} />
          </group>
        )),
      )}
    </group>
  )
}

/** ラベルの文字色は瓶の色を濃くしたもの */
function labelInkFor(bottle: string) {
  const c = new Color(bottle).multiplyScalar(0.55)
  return `#${c.getHexString()}`
}

function DecorativeBottle({
  position,
  color,
  scale,
  label = 'meebits',
}: {
  position: [number, number, number]
  color: string
  scale: number
  label?: 'meebits' | 'punk' | 'glyph'
}) {
  const labelMap =
    label === 'meebits' ? getBottleLabelTexture('#e6d8b2', labelInkFor(color)) : getDesignBottleLabelTexture(label)
  return (
    // 原点 = 瓶の底（置く面の高さをそのまま渡す）
    <group position={position} scale={scale}>
      <group position={[0, 0.29, 0]}>
        <mesh castShadow receiveShadow>
          <latheGeometry args={[BOTTLE_PROFILE, 28]} />
          <meshPhysicalMaterial
            color={color}
            roughness={0.18}
            metalness={0.02}
            transmission={0.08}
            thickness={0.18}
            transparent
            opacity={0.92}
          />
        </mesh>
        {/* 胴を一周する紙ラベル（Meebits / Punk / Glyph） */}
        <mesh position={[0, -0.04, 0]} castShadow>
          <cylinderGeometry args={[0.152, 0.152, 0.16, 28, 1, true]} />
          <meshStandardMaterial map={labelMap} roughness={0.76} />
        </mesh>
        <mesh position={[0, 0.43, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.056, 0.012, 8, 20]} />
          <meshStandardMaterial color="#bd9255" metalness={0.42} roughness={0.34} />
        </mesh>
        <mesh position={[0, 0.47, 0]} castShadow>
          <cylinderGeometry args={[0.048, 0.048, 0.075, 18]} />
          <meshStandardMaterial color="#8d6845" roughness={0.88} />
        </mesh>
        <mesh position={[-0.1, 0.08, 0.12]} rotation={[0, 0.25, 0]}>
          <planeGeometry args={[0.025, 0.24]} />
          <meshBasicMaterial color="#d9f4de" transparent opacity={0.36} />
        </mesh>
      </group>
    </group>
  )
}

/** 景品の木箱（クリームとコーラルに塗った板、正面に Meebits のロゴ） */
function PrizeCrate({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  const wordmark = getMeebitsWordmarkTexture(C.cream, C.coralDeep)
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.95, 0.84, 0.95]} />
        <meshStandardMaterial color={C.cream} roughness={0.7} />
      </mesh>
      {[0.1, 0.74].map((y) => (
        <mesh key={y} position={[0, y, 0]} castShadow>
          <boxGeometry args={[0.99, 0.08, 0.99]} />
          <meshStandardMaterial color={C.coral} roughness={0.6} />
        </mesh>
      ))}
      <mesh position={[0, 0.42, 0.48]}>
        <planeGeometry args={[0.8, 0.2]} />
        <meshStandardMaterial map={wordmark} roughness={0.7} />
      </mesh>
      {/* 箱の上に各ブランドの缶を 1 本ずつ */}
      {(['cola', 'snoutzOrange', 'stylizedSunset'] as const).map((drink, i) => (
        <group key={drink} position={[(i - 1) * 0.28, 0.84, 0.05]}>
          <DrinkCan drink={drink} scale={SHELF_CAN_SCALE} />
        </group>
      ))}
    </group>
  )
}

/** 重しにつないだ風船の束（静止） */
function BalloonBunch({ position, colors }: { position: [number, number, number]; colors: BalloonColorId[] }) {
  const tops = colors.map((_, i) => {
    const a = (i / colors.length) * Math.PI * 2 + 0.5
    return [Math.cos(a) * 0.26, 2.2 + (i % 2) * 0.3, Math.sin(a) * 0.22] as const
  })
  return (
    <group position={position}>
      <mesh position={[0, 0.1, 0]} castShadow>
        <cylinderGeometry args={[0.18, 0.22, 0.2, 14]} />
        <meshStandardMaterial color={C.coral} roughness={0.6} />
      </mesh>
      {tops.map(([x, y, z], i) => {
        const dy = y - 0.2
        const len = Math.hypot(x, dy, z)
        return (
          <group key={colors[i]}>
            <mesh position={[x / 2, 0.2 + dy / 2, z / 2]} rotation={[Math.atan2(z, dy), 0, -Math.atan2(x, dy)]}>
              <cylinderGeometry args={[0.004, 0.004, len, 4]} />
              <meshStandardMaterial color="#f4f1ea" roughness={0.9} />
            </mesh>
            {/* ロゴ（テクスチャの 1/4）がカメラ側を向くように回す */}
            <group position={[x, y, z]} rotation={[0, -Math.PI / 2, 0]}>
              <BalloonMesh colorId={colors[i]!} size={1.2} />
            </group>
          </group>
        )
      })}
    </group>
  )
}

function LogStack({ position }: { position: [number, number, number] }) {
  const logs = [
    [-0.34, 0, 0],
    [0.34, 0, 0],
    [0, 0.42, 0],
  ] as const
  return (
    <group position={position}>
      {logs.map(([x, y, z]) => (
        <group key={`${x}-${y}`} position={[x, y, z]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.28, 0.3, 0.72, 14]} />
            <meshStandardMaterial color="#654127" roughness={0.82} />
          </mesh>
          <mesh position={[0, 0, 0.37]}>
            <circleGeometry args={[0.255, 14]} />
            <meshStandardMaterial color="#b47b49" roughness={0.76} />
          </mesh>
          <mesh position={[0, 0, 0.375]}>
            <ringGeometry args={[0.11, 0.135, 14]} />
            <meshStandardMaterial color="#7c4d2b" roughness={0.8} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** 奥の角の植木鉢（クリームの鉢に、ボクセルの葉） */
function Planter({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.32, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.7, 0.64, 0.7]} />
        <meshStandardMaterial color={C.cream} roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.62, 0]}>
        <boxGeometry args={[0.74, 0.06, 0.74]} />
        <meshStandardMaterial color={C.coral} roughness={0.6} />
      </mesh>
      {(
        [
          [0, 1.0, 0, 0.6],
          [0.18, 1.4, 0.05, 0.42],
          [-0.16, 1.32, -0.08, 0.4],
          [0.02, 1.72, -0.02, 0.32],
        ] as const
      ).map(([x, y, z, s]) => (
        <mesh key={`${x}-${y}`} position={[x, y, z]} castShadow>
          <boxGeometry args={[s, s, s]} />
          <meshStandardMaterial color={y > 1.5 ? '#4f8a52' : '#3f7444'} roughness={0.8} />
        </mesh>
      ))}
    </group>
  )
}

/**
 * カウンターの上に置きっぱなしのポップコーン（来るたびにランダムで 2 個）。
 * 置き場所は、カメラから的への視線がカウンターを横切る範囲（x ≈ -0.3〜2.4）を外した両端だけ。
 * 的の当たり判定は的だけを見るので、ここに何を置いても射撃には影響しない。
 */
const COUNTER_POPCORN_SLOTS = [-3.4, -2.6, -1.7, 3.0, 3.7] as const
const COUNTER_POPCORN_COUNT = 2
/** カウンター天板の上面と、手前寄りの奥行き位置 */
const COUNTER_TOP_Y = 1.418
const COUNTER_POPCORN_Z_OFFSET = 0.2

function CounterPopcorn() {
  const buckets = useMemo(() => {
    const slots = [...COUNTER_POPCORN_SLOTS]
    for (let i = slots.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[slots[i], slots[j]] = [slots[j], slots[i]]
    }
    return slots.slice(0, COUNTER_POPCORN_COUNT).map((x) => ({
      x: x + (Math.random() - 0.5) * 0.3,
      z: SHOOTING_GALLERY.counterZ + COUNTER_POPCORN_Z_OFFSET + (Math.random() - 0.5) * 0.12,
      rotationY: Math.random() * Math.PI * 2,
      flavor: POPCORN_FLAVOR_IDS[Math.floor(Math.random() * POPCORN_FLAVOR_IDS.length)],
    }))
  }, [])

  return (
    <>
      {buckets.map((bucket) => (
        <group
          key={bucket.x}
          position={[bucket.x, COUNTER_TOP_Y, bucket.z]}
          rotation={[0, bucket.rotationY, 0]}
        >
          <PopcornBucket flavor={bucket.flavor} />
        </group>
      ))}
    </>
  )
}
