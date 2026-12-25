import { Text } from '../world/WorldText'
import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
  InstancedMesh,
  MathUtils,
  type MeshBasicMaterial,
  Object3D,
  type PointLight,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { getBlockTexture } from '../mountain/blockTextures'
import { applyWorldBoxUv } from '../world/staticGeometry'
import type { ParkLook } from './parkLook'
import { parkPlayerWorld } from './parkPlayerWorld'
import type { ParkGateDef, ParkZoneLayout } from './parkZones'
import { TiledVoxelMat, VoxelBlockMat } from './VoxelBlockMat'
import {
  buildPerimeterSpec,
  getBridgePlacement,
  getCardinalGatePlacement,
  getOpening,
  isFrontClearSide,
  isPerimeterGateOpening,
  wallGapOnSide,
  openCenterOnSide,
  northSouthRiverSpanX,
  shouldBuildPerimeterSide,
  shouldBuildRiverSide,
  splitAxisSegments,
  type CardinalSide,
  type ParkPerimeterDef,
  type PerimeterSpec,
} from './parkPerimeterSpec'

const snowScratch = new Object3D()

function snowHash(x: number, z: number) {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453
  return n - Math.floor(n)
}

/** クラシック園の境界パレット */
const STONE = '#4a4552'
const STONE_DARK = '#35303c'
const STONE_LIGHT = '#6a6570'
const GOLD = '#c4a060'
const GOLD_DIM = '#9a7a40'
const WATER = '#1a6a8a'
const WATER_DEEP = '#0f4a62'
const WATER_FOAM = '#8ec8e0'
/** マウンテン（マインクラフト山岳）パレット */
const MT_STONE_DARK = '#4a4e48'
const MT_GRASS = '#5a8a48'
const MT_DIRT = '#6a5a42'
const MT_WATER = '#2a7a9a'
const MT_WATER_DEEP = '#1a4a62'
const MT_WATER_FOAM = '#a0d8e8'
const MT_WOOD = '#7a5a38'

/** カルチャー（濃紺ギャラリー）パレット */
const CU_STONE = '#1a2a48'
const CU_STONE_DARK = '#0e1a30'
const CU_STONE_LIGHT = '#2a4068'
const CU_ACCENT = '#6a9ee8'
const CU_ACCENT_DIM = '#3a6aa8'
const CU_WATER = '#1a4a7a'
const CU_WATER_DEEP = '#0c2a48'
const CU_WATER_FOAM = '#6a9ec8'

/** シー（砂浜・海）パレット */
const SEA_SAND = '#d2b48c'
const SEA_SAND_DARK = '#b89868'
const SEA_SAND_WET = '#a89070'
const SEA_WOOD = '#8a6a48'
const SEA_WOOD_DARK = '#5a4030'
const SEA_WATER = '#1a7aaa'
const SEA_WATER_DEEP = '#0e4a6a'
const SEA_WATER_FOAM = '#a8d8e8'
const SEA_ACCENT = '#f0c878'

/** Astro（宇宙基地）パレット */
const AS_STONE = '#1a2234'
const AS_STONE_DARK = '#0e1422'
const AS_STONE_LIGHT = '#2a3448'
const AS_ACCENT = '#5ce0ff'
const AS_ACCENT_DIM = '#3a88b8'
const AS_WATER = '#1a3a68'
const AS_WATER_DEEP = '#0c2038'
const AS_WATER_FOAM = '#6ac8e8'
const AS_PURPLE = '#a878ff'

/** Music & Art（AVラウンジ）パレット */
const MA_STONE = '#1c1228'
const MA_STONE_DARK = '#120818'
const MA_STONE_LIGHT = '#3a2448'
const MA_ACCENT = '#e85cff'
const MA_ACCENT_DIM = '#a040a8'
const MA_WATER = '#3a1a58'
const MA_WATER_DEEP = '#1c0c30'
const MA_WATER_FOAM = '#d080e8'

function isMountainTheme(spec: PerimeterSpec) {
  return spec.theme === 'mountain'
}

function isCultureTheme(spec: PerimeterSpec) {
  return spec.theme === 'culture'
}

function isSeaTheme(spec: PerimeterSpec) {
  return spec.theme === 'sea'
}

function isAstroTheme(spec: PerimeterSpec) {
  return spec.theme === 'astro'
}

function isMusicArtTheme(spec: PerimeterSpec) {
  return spec.theme === 'musicArt'
}

/**
 * エリア外周: 崖・壁・川・滝・橋・封印門。
 * classic / mountain / culture / sea / astro / musicArt
 */
export function ParkPerimeter({
  layout,
  perimeter,
  gates,
  locale,
  look,
}: {
  layout: ParkZoneLayout
  perimeter: ParkPerimeterDef
  gates: ParkGateDef[]
  locale: 'en' | 'ja'
  look: ParkLook
}) {
  const spec = useMemo(
    () => buildPerimeterSpec(layout, perimeter, gates),
    [layout, perimeter, gates],
  )

  return (
    <group>
      {/* シーは広大な海＋砂浜を SeaDistrictGround が担う。ここは桟橋ゲートだけ */}
      {!isSeaTheme(spec) ? <RiverAndWalls spec={spec} /> : null}
      {!isSeaTheme(spec) && look.christmas ? <RiverBankSnowCover spec={spec} /> : null}
      <CardinalFeatures spec={spec} locale={locale} look={look} />
    </group>
  )
}

/**
 * 川の外側（川〜壁の立ち入れない帯）だけ雪ブロック。
 * 内岸〜川手前は ParkSnowCover（Mountain と同じ床グリッド）が担当。
 * 高さ均一・川面なし。橋デッキ幅だけ空けて岸は連続。
 */
function RiverBankSnowCover({ spec }: { spec: PerimeterSpec }) {
  const { cx, cz, riverInnerX, riverInnerZN, riverInnerZS, riverWidth, wallThickness } = spec
  const halfSpanZ =
    Math.max(riverInnerZN, riverInnerZS) + riverWidth + wallThickness * 0.5
  const halfSpanX = riverInnerX + riverWidth + wallThickness * 0.5
  const snowH = 0.08

  const patches = useMemo(() => {
    const list: Array<{ x: number; z: number }> = []
    const step = 1
    const riverOuterX = riverInnerX + riverWidth
    const riverOuterZS = riverInnerZS + riverWidth

    const onBridgeDeck = (side: CardinalSide, along: number) => {
      const opening = getOpening(spec, side)
      if (!isPerimeterGateOpening(opening)) return false
      const center = openCenterOnSide(spec, side)
      return Math.abs(along - center) <= spec.bridgeDeckWidth * 0.52
    }

    const push = (x: number, z: number) => {
      const snowPatch = snowHash(Math.floor(x * 10) + 17, Math.floor(z * 10) - 9)
      if (snowPatch > 0.58) return
      list.push({ x, z })
    }

    for (const sign of [-1, 1] as const) {
      const side: CardinalSide = sign > 0 ? 'e' : 'w'
      if (!shouldBuildPerimeterSide(spec, side)) continue
      const x0 = sign > 0 ? riverOuterX : -riverOuterX - 1
      for (let z = Math.floor(cz - halfSpanZ); z <= Math.floor(cz + halfSpanZ); z += step) {
        if (onBridgeDeck(side, z + 0.5)) continue
        push(x0, z)
        if (wallThickness > 1.05) push(x0 + sign, z)
      }
    }

    if (shouldBuildPerimeterSide(spec, 's')) {
      const z0 = cz - riverOuterZS - 1
      for (let x = Math.floor(cx - halfSpanX); x <= Math.floor(cx + halfSpanX); x += step) {
        if (onBridgeDeck('s', x + 0.5)) continue
        push(x, z0)
        if (wallThickness > 1.05) push(x, z0 - 1)
      }
    }

    return list
  }, [cx, cz, halfSpanX, halfSpanZ, riverInnerX, riverInnerZS, riverWidth, spec, wallThickness])

  const meshRef = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    const mesh = meshRef.current
    if (!mesh) return
    patches.forEach((p, i) => {
      snowScratch.position.set(p.x + 0.5, snowH * 0.5, p.z + 0.5)
      snowScratch.scale.set(0.98, snowH, 0.98)
      snowScratch.updateMatrix()
      mesh.setMatrixAt(i, snowScratch.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [patches, snowH])

  if (patches.length === 0) return null

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, patches.length]} receiveShadow>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="#e8eef4" roughness={0.92} metalness={0.02} />
    </instancedMesh>
  )
}

function RiverAndWalls({ spec }: { spec: PerimeterSpec }) {
  const { cx, cz, riverInnerX, riverInnerZN, riverInnerZS, riverWidth, wallThickness, wallHeight } =
    spec
  const riverMidX = riverInnerX + riverWidth * 0.5
  const wallMidX = riverInnerX + riverWidth + wallThickness * 0.5
  const riverMidZN = riverInnerZN + riverWidth * 0.5
  const riverMidZS = riverInnerZS + riverWidth * 0.5
  const wallMidZN = riverInnerZN + riverWidth + wallThickness * 0.5
  const wallMidZS = riverInnerZS + riverWidth + wallThickness * 0.5
  const halfSpanZ =
    Math.max(riverInnerZN, riverInnerZS) + riverWidth + wallThickness * 0.5
  const halfSpanX = riverInnerX + riverWidth + wallThickness * 0.5

  const sides: Array<{
    side: CardinalSide
    riverPos: [number, number, number]
    wallPos: [number, number, number]
    axis: 'z' | 'x'
  }> = [
    {
      side: 'e',
      riverPos: [cx + riverMidX, -0.35, cz],
      wallPos: [cx + wallMidX, wallHeight * 0.5, cz],
      axis: 'z',
    },
    {
      side: 'w',
      riverPos: [cx - riverMidX, -0.35, cz],
      wallPos: [cx - wallMidX, wallHeight * 0.5, cz],
      axis: 'z',
    },
    {
      side: 'n',
      riverPos: [cx, -0.35, cz + riverMidZN],
      wallPos: [cx, wallHeight * 0.5, cz + wallMidZN],
      axis: 'x',
    },
    {
      side: 's',
      riverPos: [cx, -0.35, cz - riverMidZS],
      wallPos: [cx, wallHeight * 0.5, cz - wallMidZS],
      axis: 'x',
    },
  ]

  return (
    <group>
      {sides.map((sideDef) => {
        // 水路は四辺（手前も）。壁は手前には置かない（カメラがふさがるため）
        const buildRiver = shouldBuildRiverSide(spec, sideDef.side)
        const buildWall = shouldBuildPerimeterSide(spec, sideDef.side)
        if (!buildRiver && !buildWall) return null

        const opening = getOpening(spec, sideDef.side)
        const isGateOpening = isPerimeterGateOpening(opening)
        // 水は橋の下も切らずに流す（床を切り取ったので、切れ目があると穴に見える）
        const riverGap = 0
        // ゲートは柱の外側まで壁を伸ばす（すき間なく柱に突き当てる）
        const wallGap = isGateOpening ? wallGapOnSide(spec, sideDef.side) : 0
        // 本ゲート／封印門とも同じ along（奥＝北は FAR 左寄り／手前＝南はセンター）
        const openCenter = openCenterOnSide(spec, sideDef.side)

        const span = sideDef.axis === 'z' ? halfSpanZ : halfSpanX
        // 南北の水路は東西の岸の内側まで（角は東西の水路だけが受け持ち、水面を重ねない）
        const nsSpan = northSouthRiverSpanX(spec)
        const riverSegments = buildRiver
          ? sideDef.axis === 'z'
            ? splitAxisSegments(cz, halfSpanZ, openCenter, riverGap)
            : splitAxisSegments(nsSpan.center, nsSpan.half, openCenter, riverGap)
          : []
        const wallSegments = buildWall
          ? splitAxisSegments(sideDef.axis === 'z' ? cz : cx, span, openCenter, wallGap)
          : []

        return (
          <group key={sideDef.side}>
            {riverSegments.map((seg, index) => {
              const riverSize: [number, number, number] =
                sideDef.axis === 'z'
                  ? [riverWidth, 0.55, seg.half * 2]
                  : [seg.half * 2, 0.55, riverWidth]
              const riverPos: [number, number, number] =
                sideDef.axis === 'z'
                  ? [sideDef.riverPos[0], sideDef.riverPos[1], seg.mid]
                  : [seg.mid, sideDef.riverPos[1], sideDef.riverPos[2]]

              return (
                <group key={`${sideDef.side}-river-${index}`}>
                  <RiverSegment
                    position={riverPos}
                    size={riverSize}
                    mountain={isMountainTheme(spec)}
                    culture={isCultureTheme(spec)}
                    sea={isSeaTheme(spec)}
                    astro={isAstroTheme(spec)}
                    musicArt={isMusicArtTheme(spec)}
                  />
                </group>
              )
            })}
            {buildRiver ? (
              <RiverBank spec={spec} side={sideDef.side} gap={isGateOpening} openCenter={openCenter} />
            ) : null}
            {wallSegments.map((seg, index) => {
              // シーエリア: 壁・砂丘は一切出さない（海と砂だけ）
              if (isSeaTheme(spec)) return null

              const wallSize: [number, number, number] =
                sideDef.axis === 'z'
                  ? [wallThickness, wallHeight, seg.half * 2]
                  : [seg.half * 2, wallHeight, wallThickness]
              const wallPos: [number, number, number] =
                sideDef.axis === 'z'
                  ? [sideDef.wallPos[0], sideDef.wallPos[1], seg.mid]
                  : [seg.mid, sideDef.wallPos[1], sideDef.wallPos[2]]

              return isMountainTheme(spec) ? (
                <VoxelCliff
                  key={`${sideDef.side}-wall-${index}`}
                  position={wallPos}
                  size={wallSize}
                  axis={sideDef.axis}
                />
              ) : (
                <ClassicWall
                  key={`${sideDef.side}-wall-${index}`}
                  position={wallPos}
                  size={wallSize}
                  axis={sideDef.axis}
                  culture={isCultureTheme(spec)}
                  astro={isAstroTheme(spec)}
                  musicArt={isMusicArtTheme(spec)}
                />
              )
            })}
            {isGateOpening && buildWall && !isSeaTheme(spec) && opening.kind === 'bridge-gate' ? (
              <GateWallEnds
                spec={spec}
                side={sideDef.side}
                wallMid={sideDef.axis === 'z' ? sideDef.wallPos[0] : sideDef.wallPos[2]}
                axis={sideDef.axis}
                openCenter={openCenter}
                gapHalf={wallGap}
              />
            ) : isGateOpening && buildWall && !isSeaTheme(spec) ? (
              <GateWallReveal
                spec={spec}
                side={sideDef.side}
                wallMid={sideDef.axis === 'z' ? sideDef.wallPos[0] : sideDef.wallPos[2]}
                axis={sideDef.axis}
                openCenter={openCenter}
              />
            ) : null}
          </group>
        )
      })}
    </group>
  )
}

/** 岸の石の縁の色（エリアの壁に合わせる） */
function bankColor(spec: PerimeterSpec) {
  if (isMountainTheme(spec)) return '#5d5a52'
  if (isAstroTheme(spec)) return '#3a4256'
  if (isMusicArtTheme(spec)) return '#2c2434'
  if (isCultureTheme(spec)) return '#34405a'
  return '#7a7266'
}

const BANK_THICKNESS = 0.32
const BANK_TOP = 0.17
const BANK_BOTTOM = -0.62

/**
 * 川の内側の岸（石の縁）。床の切り口を隠し、水面まで落ちる護岸に見せる。
 * 橋のところはデッキの幅だけ切る。川の角（奥と東西が交わるところ）までで止める。
 */
function RiverBank({
  spec,
  side,
  gap,
  openCenter,
}: {
  spec: PerimeterSpec
  side: CardinalSide
  gap: boolean
  openCenter: number
}) {
  const { cx, cz, riverInnerX, riverInnerZN, riverInnerZS, riverWidth, wallThickness } = spec
  const halfH = (BANK_TOP - BANK_BOTTOM) / 2
  const y = BANK_BOTTOM + halfH
  const color = bankColor(spec)
  const gapHalf = gap ? spec.bridgeDeckWidth * 0.5 + 0.02 : 0
  // 縁の中心：岸の線から陸側へ厚みの大半、水側へ少しだけ
  const inset = BANK_THICKNESS / 2 - 0.06

  let segments: Array<{ mid: number; half: number }>
  let pos: (mid: number) => [number, number, number]
  let size: (half: number) => [number, number, number]

  if (side === 'e' || side === 'w') {
    const sign = side === 'e' ? 1 : -1
    const x = cx + sign * (riverInnerX - inset)
    // 奥の川があるならその岸まで、手前は川の端まで
    const zMin = shouldBuildRiverSide(spec, 's') ? cz - riverInnerZS + inset : cz - riverInnerZS - riverWidth
    const zMax = shouldBuildRiverSide(spec, 'n')
      ? cz + riverInnerZN - inset
      : cz + Math.max(riverInnerZN, riverInnerZS) + riverWidth + wallThickness * 0.5
    const center = (zMin + zMax) / 2
    segments = splitAxisSegments(center, (zMax - zMin) / 2, openCenter, gapHalf)
    pos = (mid) => [x, y, mid]
    size = (half) => [BANK_THICKNESS, halfH * 2, half * 2]
  } else {
    const sign = side === 'n' ? 1 : -1
    const z = cz + sign * ((side === 'n' ? riverInnerZN : riverInnerZS) - inset)
    const xMax = shouldBuildRiverSide(spec, 'e') ? cx + riverInnerX - inset : cx + riverInnerX + riverWidth
    const xMin = shouldBuildRiverSide(spec, 'w') ? cx - riverInnerX + inset : cx - riverInnerX - riverWidth
    const center = (xMin + xMax) / 2
    segments = splitAxisSegments(center, (xMax - xMin) / 2, openCenter, gapHalf)
    pos = (mid) => [mid, y, z]
    size = (half) => [half * 2, halfH * 2, BANK_THICKNESS]
  }

  return (
    <group>
      {segments.map((seg, index) => (
        <mesh key={index} position={pos(seg.mid)} castShadow receiveShadow>
          <boxGeometry args={size(seg.half)} />
          <meshStandardMaterial color={color} roughness={0.92} metalness={0.04} />
        </mesh>
      ))}
    </group>
  )
}

function RiverSegment({
  position,
  size,
  mountain = false,
  culture = false,
  sea = false,
  astro = false,
  musicArt = false,
}: {
  position: [number, number, number]
  size: [number, number, number]
  mountain?: boolean
  culture?: boolean
  sea?: boolean
  astro?: boolean
  musicArt?: boolean
}) {
  const deep = mountain
    ? MT_WATER_DEEP
    : musicArt
      ? MA_WATER_DEEP
      : culture
        ? CU_WATER_DEEP
        : sea
          ? SEA_WATER_DEEP
          : astro
            ? AS_WATER_DEEP
            : WATER_DEEP
  const mid = mountain
    ? MT_WATER
    : musicArt
      ? MA_WATER
      : culture
        ? CU_WATER
        : sea
          ? SEA_WATER
          : astro
            ? AS_WATER
            : WATER
  const foam = mountain
    ? MT_WATER_FOAM
    : musicArt
      ? MA_WATER_FOAM
      : culture
        ? CU_WATER_FOAM
        : sea
          ? SEA_WATER_FOAM
          : astro
            ? AS_WATER_FOAM
            : WATER_FOAM
  // 海は少し浅く・広く見せる（Y を下げて砂浜に溶ける感じ）
  const seaY = sea ? -0.12 : 0
  return (
    <group position={[position[0], position[1] + seaY, position[2]]}>
      <mesh receiveShadow>
        <boxGeometry args={sea ? [size[0], size[1] * 0.85, size[2]] : size} />
        <meshStandardMaterial
          color={deep}
          emissive={mid}
          emissiveIntensity={sea ? 0.48 : 0.35}
          metalness={sea ? 0.45 : 0.55}
          roughness={sea ? 0.22 : 0.18}
          transparent
          opacity={sea ? 0.88 : 0.92}
        />
      </mesh>
      <mesh position={[0, size[1] * (sea ? 0.36 : 0.42), 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[size[0] * 0.92, size[2] * 0.92]} />
        <meshStandardMaterial
          color={mid}
          emissive={foam}
          emissiveIntensity={sea ? 0.32 : 0.22}
          transparent
          opacity={sea ? 0.42 : 0.35}
          roughness={0.1}
          metalness={0.6}
        />
      </mesh>
      {sea ? (
        <mesh position={[0, size[1] * 0.48, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[size[0] * 0.55, size[2] * 0.55]} />
          <meshStandardMaterial
            color="#3a9ec8"
            emissive={foam}
            emissiveIntensity={0.2}
            transparent
            opacity={0.28}
            roughness={0.08}
            metalness={0.5}
          />
        </mesh>
      ) : null}
    </group>
  )
}

/** 付け柱の間隔の目安と、壁面からの出 */
const PILASTER_SPACING = 6
const PILASTER_WIDTH = 0.7
const PILASTER_DEPTH = 0.075
/** 石積み・金属パネルのテクスチャ 1 枚ぶんの長さ（m） */
const WALL_TILE = 2

/** 壁の本体＋足元の段＋付け柱を 1 メッシュにまとめる（テクスチャは実寸で繰り返す） */
function buildClassicWallGeometry([sx, sy, sz]: [number, number, number], axis: 'x' | 'z') {
  const length = axis === 'z' ? sz : sx
  const thick = axis === 'z' ? sx : sz
  const box = (along: number, y: number, len: number, h: number, depth: number) => {
    const size: [number, number, number] = axis === 'z' ? [depth, h, len] : [len, h, depth]
    const geometry = applyWorldBoxUv(new BoxGeometry(...size), size, WALL_TILE)
    return geometry.translate(axis === 'z' ? 0 : along, y, axis === 'z' ? along : 0)
  }
  const parts = [box(0, 0, length, sy, thick)]
  // 端はゲートの角柱と面が重ならないよう、少し手前で止める
  if (length > 1) parts.push(box(0, -sy / 2 + 0.28, length - 0.16, 0.6, thick + 0.12))
  const bays = Math.floor(length / PILASTER_SPACING)
  for (let i = 1; i < bays; i += 1) {
    parts.push(
      box(-length / 2 + (length / bays) * i, 0.01, PILASTER_WIDTH, sy - 0.02, thick + PILASTER_DEPTH * 2),
    )
  }
  const merged = mergeGeometries(parts)
  parts.forEach((part) => part.dispose())
  return merged
}

function ClassicWall({
  position,
  size,
  axis,
  culture = false,
  astro = false,
  musicArt = false,
}: {
  position: [number, number, number]
  size: [number, number, number]
  axis: 'x' | 'z'
  culture?: boolean
  astro?: boolean
  musicArt?: boolean
}) {
  const [sx, sy, sz] = size
  // テクスチャの明るさのぶん暗くなるので、本体は一段明るい石の色を使う
  const body = musicArt ? MA_STONE_LIGHT : astro ? AS_STONE_LIGHT : culture ? CU_STONE_LIGHT : STONE_LIGHT
  const top = musicArt ? MA_STONE_DARK : astro ? AS_STONE_DARK : culture ? CU_STONE_DARK : STONE_DARK
  const cap = musicArt ? MA_ACCENT_DIM : astro ? AS_ACCENT : culture ? CU_ACCENT_DIM : GOLD_DIM
  const bodyGeometry = useMemo(() => buildClassicWallGeometry([sx, sy, sz], axis), [sx, sy, sz, axis])
  return (
    <group position={position}>
      <mesh castShadow receiveShadow geometry={bodyGeometry}>
        <meshStandardMaterial
          color={body}
          map={getBlockTexture(astro ? 'metalWall' : 'masonry')}
          roughness={astro ? 0.55 : 0.92}
          metalness={astro ? 0.35 : 0}
        />
      </mesh>
      {/* 控えめな上層バンド（門を隠すほどの崖にはしない）。付け柱より厚くして柱頭を受ける */}
      <mesh position={[0, sy * 0.5 + 0.35, 0]} castShadow receiveShadow>
        <boxGeometry
          args={[
            axis === 'z' ? sx * 1.15 : sx,
            0.7,
            axis === 'z' ? sz : sz * 1.15,
          ]}
        />
        <meshStandardMaterial
          color={top}
          roughness={astro ? 0.48 : 0.94}
          metalness={astro ? 0.6 : 0}
        />
      </mesh>
      <mesh position={[0, sy * 0.5 + 0.78, 0]} castShadow>
        <boxGeometry
          args={[
            // 長さ方向は伸ばさない（伸ばすと端がゲート側へはみ出して角柱と重なる）
            axis === 'z' ? sx * 1.24 : sx,
            0.16,
            axis === 'z' ? sz : sz * 1.24,
          ]}
        />
        <meshStandardMaterial
          color={cap}
          emissive={cap}
          emissiveIntensity={astro ? 0.35 : 0}
          metalness={astro ? 0.7 : 0.42}
          roughness={0.5}
        />
      </mesh>
    </group>
  )
}

/** 実寸でタイルが並ぶ箱（1m = 1 ブロック） */
function WorldUvBox({ size }: { size: [number, number, number] }) {
  const [w, h, d] = size
  const geometry = useMemo(() => applyWorldBoxUv(new BoxGeometry(w, h, d), [w, h, d]), [w, h, d])
  return <primitive object={geometry} attach="geometry" />
}

/** 砂丘バンパー（壁の代わり） */
function BeachDune({
  position,
  size,
  axis,
}: {
  position: [number, number, number]
  size: [number, number, number]
  axis: 'x' | 'z'
}) {
  const [sx, sy, sz] = size
  return (
    <group position={position}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[sx, sy, sz]} />
        <meshStandardMaterial color={SEA_SAND_DARK} roughness={0.96} />
      </mesh>
      <mesh position={[0, sy * 0.35, 0]} castShadow receiveShadow>
        <boxGeometry
          args={[
            axis === 'z' ? sx * 1.15 : sx * 0.95,
            sy * 0.55,
            axis === 'z' ? sz * 0.95 : sz * 1.15,
          ]}
        />
        <meshStandardMaterial color={SEA_SAND} roughness={0.94} />
      </mesh>
      <mesh position={[0, sy * 0.55, 0]} receiveShadow>
        <boxGeometry
          args={[
            axis === 'z' ? sx * 1.25 : sx * 0.85,
            0.18,
            axis === 'z' ? sz * 0.85 : sz * 1.25,
          ]}
        />
        <meshStandardMaterial color={SEA_SAND_WET} roughness={0.9} />
      </mesh>
    </group>
  )
}

/** マインクラフト風の段々崖（石＋草ブロック天面） */
function VoxelCliff({
  position,
  size,
  axis,
}: {
  position: [number, number, number]
  size: [number, number, number]
  axis: 'x' | 'z'
}) {
  const [sx, sy, sz] = size
  const tiers = 3
  return (
    <group position={position}>
      {Array.from({ length: tiers }, (_, tier) => {
        const t = tier / tiers
        const h = sy / tiers
        const inset = tier * 0.18
        const tw = axis === 'z' ? sx + inset : sx - inset * 0.5
        const td = axis === 'z' ? sz - inset * 0.5 : sz + inset
        return (
          <mesh
            key={tier}
            position={[0, -sy * 0.5 + h * (tier + 0.5), 0]}
            castShadow
            receiveShadow
          >
            <WorldUvBox size={[Math.max(tw, 0.4), h * 0.96, Math.max(td, 0.4)]} />
            <VoxelBlockMat
              kind={tier === tiers - 1 ? 'stone' : tier === 0 ? 'darkStone' : 'stone'}
            />
          </mesh>
        )
      })}
      {/* 草ブロック天面 */}
      <mesh position={[0, sy * 0.5 + 0.12, 0]} castShadow receiveShadow>
        <WorldUvBox
          size={[
            axis === 'z' ? sx * 1.05 : sx * 0.92,
            0.28,
            axis === 'z' ? sz * 0.92 : sz * 1.05,
          ]}
        />
        <VoxelBlockMat kind="grass" face="top" />
      </mesh>
      <mesh position={[0, sy * 0.5 - 0.05, 0]} receiveShadow>
        <WorldUvBox
          size={[
            axis === 'z' ? sx * 0.98 : sx * 0.88,
            0.2,
            axis === 'z' ? sz * 0.88 : sz * 0.98,
          ]}
        />
        <VoxelBlockMat kind="dirt" />
      </mesh>
    </group>
  )
}

/**
 * ゲートの両脇の壁の端。壁は柱の外側まで伸びているので、
 * 端に壁より少し高い角柱を立てて、切り口をきれいに見せる（門の柱と並ぶ）。
 */
function GateWallEnds({
  spec,
  side,
  wallMid,
  axis,
  openCenter,
  gapHalf,
}: {
  spec: PerimeterSpec
  side: CardinalSide
  wallMid: number
  axis: 'x' | 'z'
  openCenter: number
  gapHalf: number
}) {
  const mountain = isMountainTheme(spec)
  const culture = isCultureTheme(spec)
  const astro = isAstroTheme(spec)
  const musicArt = isMusicArtTheme(spec)
  // 壁のいちばん高い所・厚い所より、ひと回り大きくする（面が重なるとちらつく）
  //  classic: 上層バンド 0.7 + 笠石 0.16、笠石の厚み ×1.24
  //  mountain: 草ブロック +0.26、段の張り出し +0.36
  const wallTop = mountain ? spec.wallHeight + 0.26 : spec.wallHeight + 0.86
  const wallMaxThick = mountain ? spec.wallThickness + 0.36 : spec.wallThickness * 1.24
  const h = wallTop + 0.24
  const along = 0.62
  const depth = wallMaxThick + 0.14
  // 内側の面は壁の切り口・門の柱の外側の面（gapHalf）と重ねず、少しだけ門側へ入れる
  const innerInset = 0.03
  const bodyColor = musicArt ? MA_STONE_LIGHT : culture ? CU_STONE_LIGHT : astro ? AS_STONE_LIGHT : STONE_LIGHT
  const capColor = musicArt ? MA_ACCENT : culture ? CU_ACCENT : astro ? AS_ACCENT : GOLD
  return (
    <group>
      {([-1, 1] as const).map((dir) => {
        const a = openCenter + dir * (gapHalf - innerInset + along / 2)
        const position: [number, number, number] = axis === 'z' ? [wallMid, h / 2, a] : [a, h / 2, wallMid]
        const size: [number, number, number] = axis === 'z' ? [depth, h, along] : [along, h, depth]
        const cap: [number, number, number] = axis === 'z' ? [depth + 0.1, 0.16, along + 0.1] : [along + 0.1, 0.16, depth + 0.1]
        return (
          <group key={`${side}-end-${dir}`} position={position}>
            <mesh castShadow receiveShadow>
              <WorldUvBox size={size} />
              {mountain ? <VoxelBlockMat kind="stone" /> : <meshStandardMaterial color={bodyColor} roughness={0.88} />}
            </mesh>
            <mesh position={[0, h / 2 + 0.08, 0]} castShadow>
              <WorldUvBox size={cap} />
              {mountain ? (
                <VoxelBlockMat kind="grass" face="top" />
              ) : (
                <meshStandardMaterial color={capColor} metalness={0.3} roughness={0.55} />
              )}
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

/**
 * ゲート開口の両脇を翼壁にし、門を額縁のように見せる。
 * mountain はボクセル崖の柱で門に自然につなぐ。
 */
function GateWallReveal({
  spec,
  side,
  wallMid,
  axis,
  openCenter,
}: {
  spec: PerimeterSpec
  side: CardinalSide
  wallMid: number
  axis: 'x' | 'z'
  openCenter: number
}) {
  const mountain = isMountainTheme(spec)
  const culture = isCultureTheme(spec)
  const sea = isSeaTheme(spec)
  const astro = isAstroTheme(spec)
  const musicArt = isMusicArtTheme(spec)
  const wing = mountain ? 1.55 : sea ? 1.4 : astro ? 1.25 : 1.15
  const h = mountain
    ? Math.min(spec.wallHeight * 0.85, 3.1)
    : sea
      ? Math.min(spec.wallHeight * 0.9, 1.05)
      : astro
        ? Math.min(spec.wallHeight * 0.65, 2.1)
        : Math.min(spec.wallHeight * 0.55, 1.55)
  const t = spec.wallThickness * (mountain ? 1.05 : sea ? 0.95 : astro ? 0.9 : 0.85)
  const edge = spec.wallOpeningHalf * 0.92
  const wingColor = sea
    ? SEA_SAND
    : musicArt
      ? MA_STONE_LIGHT
      : culture
        ? CU_STONE_LIGHT
        : astro
          ? AS_STONE_LIGHT
          : STONE_LIGHT
  const capColor = sea
    ? SEA_WOOD
    : musicArt
      ? MA_ACCENT
      : culture
        ? CU_ACCENT
        : astro
          ? AS_ACCENT
          : GOLD

  return (
    <group>
      {([-1, 1] as const).map((dir) => {
        const along = openCenter + dir * edge
        const position: [number, number, number] =
          axis === 'z' ? [wallMid, h * 0.5, along] : [along, h * 0.5, wallMid]
        const size: [number, number, number] =
          axis === 'z' ? [t, h, wing] : [wing, h, t]
        return (
          <group key={`${side}-wing-${dir}`} position={position}>
            <mesh castShadow receiveShadow>
              <WorldUvBox size={size} />
              {mountain ? (
                <VoxelBlockMat kind="stone" />
              ) : (
                <meshStandardMaterial color={wingColor} roughness={0.9} />
              )}
            </mesh>
            {mountain ? (
              <>
                <mesh position={[0, h * 0.15, dir * 0.15]} castShadow>
                  <boxGeometry
                    args={
                      axis === 'z'
                        ? [t * 1.15, h * 0.55, wing * 0.7]
                        : [wing * 0.7, h * 0.55, t * 1.15]
                    }
                  />
                  <VoxelBlockMat kind="darkStone" />
                </mesh>
                <mesh position={[0, h * 0.5 + 0.14, 0]} castShadow>
                  <WorldUvBox
                    size={
                      axis === 'z'
                        ? [t * 1.2, 0.32, wing * 1.1]
                        : [wing * 1.1, 0.32, t * 1.2]
                    }
                  />
                  <VoxelBlockMat kind="grass" face="top" />
                </mesh>
              </>
            ) : (
              <mesh position={[0, h * 0.5 + 0.08, 0]} castShadow>
                <WorldUvBox
                  size={
                    axis === 'z'
                      ? [t * 1.15, 0.14, wing * 1.05]
                      : [wing * 1.05, 0.14, t * 1.15]
                  }
                />
                <meshStandardMaterial color={capColor} metalness={sea ? 0.05 : 0.45} roughness={0.5} />
              </mesh>
            )}
          </group>
        )
      })}
    </group>
  )
}

function CardinalFeatures({
  spec,
  locale,
  look,
}: {
  spec: PerimeterSpec
  locale: 'en' | 'ja'
  look: ParkLook
}) {
  return (
    <group>
      <BridgeLampLights spec={spec} look={look} />
      {(['n', 's', 'e', 'w'] as const).map((side) => {
        const opening = getOpening(spec, side)
        if (!opening) return null
        if (opening.kind === 'bridge-gate') {
          // 手前クリア辺でもゲート（＋橋アプローチ）は可
          return (
            <BridgeGateApproach
              key={side}
              spec={spec}
              side={side}
              look={look}
              passable
            />
          )
        }
        // シー: 封印門も橋も出さない（海が続くだけ）
        if (isSeaTheme(spec)) return null
        // 手前クリア辺: 封印門・壁飾りも禁止（ゲート以外すべて不可）
        if (isFrontClearSide(spec, side)) return null
        return (
          <group key={side}>
            <BridgeGateApproach spec={spec} side={side} look={look} />
            <SealedPortal spec={spec} side={side} locale={locale} />
          </group>
        )
      })}
    </group>
  )
}

function BridgeGateApproach({
  spec,
  side,
  look,
  passable = false,
}: {
  spec: PerimeterSpec
  side: CardinalSide
  look: ParkLook
  /** 本ゲートの通れる橋だけライトを置く */
  passable?: boolean
}) {
  const placement = getBridgePlacement(spec, side)
  if (!placement) return null

  const { x, z, rotationY, length } = placement
  const w = spec.bridgeDeckWidth
  const mountain = isMountainTheme(spec)
  const culture = isCultureTheme(spec)
  const sea = isSeaTheme(spec)
  const astro = isAstroTheme(spec)
  const musicArt = isMusicArtTheme(spec)
  // エリア世界観に合わせたデッキ材
  // Plaza=レンガ / Mountain=木道 / Sea=桟橋材 / Culture=紺タイル / Astro=金属パネル
  const deckKind = mountain
    ? 'path'
    : sea
      ? 'pierWood'
      : culture || musicArt
        ? 'gallery'
        : astro
          ? 'panel'
          : 'brick'
  const railKind = deckKind
  const postKind =
    mountain || sea ? 'dirt' : culture || musicArt || astro ? 'darkStone' : 'stone'
  const deckW = w * 0.96
  // 崖ボクセルと同じく「約1ワールド単位＝1タイル」でリピート（引き伸ばし防止）
  const deckRepeatX = Math.max(1, Math.round(length))
  const deckRepeatZ = Math.max(1, Math.round(deckW))
  const railRepeatX = Math.max(1, Math.round(length * 0.96))

  return (
    <group position={[x, 0, z]} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0.02, 0]} castShadow receiveShadow>
        <boxGeometry args={[length, 0.28, deckW]} />
        <TiledVoxelMat kind={deckKind} repeatX={deckRepeatX} repeatY={deckRepeatZ} />
      </mesh>
      {([-1, 1] as const).map((sideSign) => (
        <group key={sideSign} position={[0, 0, sideSign * (w * 0.48)]}>
          <mesh position={[0, 0.72, 0]} castShadow>
            <boxGeometry args={[length * 0.96, 0.1, 0.1]} />
            <TiledVoxelMat kind={railKind} repeatX={railRepeatX} repeatY={1} />
          </mesh>
          {[-0.38, -0.13, 0.13, 0.38].map((t) => (
            <mesh key={t} position={[t * length, 0.42, 0]} castShadow>
              <boxGeometry args={[0.1, 0.7, 0.1]} />
              <VoxelBlockMat kind={postKind} />
            </mesh>
          ))}
        </group>
      ))}
      {passable ? (
        <BridgePassageLights look={look} deckWidth={w} theme={spec.theme} />
      ) : null}
    </group>
  )
}

/**
 * 通れる橋の街灯（左右の手すりに 1 本ずつ）。光そのものは BridgeLampLights が受け持つ。
 */
function BridgePassageLights({
  look,
  deckWidth,
  theme,
}: {
  look: ParkLook
  deckWidth: number
  theme: PerimeterSpec['theme']
}) {
  const railZ = deckWidth * 0.52
  const bulbColor =
    theme === 'musicArt'
      ? '#ffd0f0'
      : theme === 'astro'
        ? '#dff8ff'
        : theme === 'culture'
          ? '#c8dcff'
          : look.lampBulbColor
  const emissiveColor =
    theme === 'musicArt'
      ? '#e85cff'
      : theme === 'astro'
        ? '#5ce0ff'
        : theme === 'culture'
          ? '#6a9ee8'
          : look.lampEmissiveColor
  const emissiveIntensity = Math.max(1.4, look.lampEmissiveIntensity * 0.7)

  return (
    <group>
      {([-1, 1] as const).map((sideSign) => (
        <group key={sideSign} position={[0, 0, sideSign * railZ]}>
          <mesh position={[0, 0.55, 0]} castShadow>
            <boxGeometry args={[0.12, 1.1, 0.12]} />
            <meshStandardMaterial color="#2a262e" metalness={0.55} roughness={0.4} />
          </mesh>
          <mesh position={[0, 1.22, 0]} castShadow>
            <boxGeometry args={[0.22, 0.22, 0.22]} />
            <meshStandardMaterial
              color={bulbColor}
              emissive={emissiveColor}
              emissiveIntensity={emissiveIntensity}
              roughness={0.35}
              fog={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** 橋の街灯がともる距離（プレイヤーから橋まで。この間で少しずつ明るくなる） */
const BRIDGE_LIGHT_FULL = 18
const BRIDGE_LIGHT_OFF = 26

/** 中心から外へ消えていく光の絵。spots は中心の位置（0〜1）、radius は高さに対する半径 */
function createGlowTexture(width: number, height: number, spots: [number, number][], radius: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')!
  for (const [u, v] of spots) {
    const x = u * width
    const y = v * height
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius * height)
    gradient.addColorStop(0, 'rgba(255,255,255,0.9)')
    gradient.addColorStop(0.35, 'rgba(255,255,255,0.4)')
    gradient.addColorStop(1, 'rgba(255,255,255,0)')
    context.fillStyle = gradient
    context.fillRect(0, 0, width, height)
  }
  return new CanvasTexture(canvas)
}

let bridgeGlowTextures: { deck: CanvasTexture; halo: CanvasTexture } | null = null
function getBridgeGlowTextures() {
  bridgeGlowTextures ??= {
    deck: createGlowTexture(128, 128, [[0.5, 0], [0.5, 1]], 0.62),
    halo: createGlowTexture(64, 64, [[0.5, 0.5]], 0.5),
  }
  return bridgeGlowTextures
}

/** 本物の光が当たっていない橋の、床の光だまりの濃さ */
const BRIDGE_DECK_GLOW = 1

/**
 * 橋の街灯の光。遠くの橋も道しるべとしてともり続けるように、二段構えにしている。
 * - 全部の橋: 床の光だまりと電球のにじみ（光源ではない、光って見える板。とても軽い）
 * - いちばん近い橋: 本物の点光源を左右の街灯に 1 つずつ。合計 2 つを使い回す
 * three.js は点光源の数だけ全ピクセルで光を計算するため、橋の数だけ増やさない。
 * 移す瞬間は必ず明るさ 0 なので、切り替わりは見えない。
 */
function BridgeLampLights({ spec, look }: { spec: PerimeterSpec; look: ParkLook }) {
  const refs = [useRef<PointLight>(null), useRef<PointLight>(null)]
  const deckGlowRefs = useRef<(MeshBasicMaterial | null)[]>([])
  const textures = getBridgeGlowTextures()
  const bridges = useMemo(
    () =>
      (['n', 's', 'e', 'w'] as const).flatMap((side) => {
        if (getOpening(spec, side)?.kind !== 'bridge-gate') return []
        const placement = getBridgePlacement(spec, side)
        return placement ? [placement] : []
      }),
    [spec],
  )
  const color =
    spec.theme === 'musicArt'
      ? '#ff9ae0'
      : spec.theme === 'astro'
        ? '#9ae8ff'
        : spec.theme === 'culture'
          ? '#a8c8ff'
          : look.lampPointColor
  // 加算合成は白っぽく見えるので、板のほうは色味の濃い発光色を使う
  const glowColor =
    spec.theme === 'musicArt'
      ? '#ff70d8'
      : spec.theme === 'astro'
        ? '#5ce0ff'
        : spec.theme === 'culture'
          ? '#6a9ee8'
          : '#ffa040'
  const intensity = Math.max(5.5, look.lampLightIntensity * 0.65)
  const railZ = spec.bridgeDeckWidth * 0.52

  useFrame(() => {
    let nearest = bridges[0]
    let first = Infinity
    let second = Infinity
    for (const bridge of bridges) {
      const distance = Math.hypot(parkPlayerWorld.x - bridge.x, parkPlayerWorld.z - bridge.z)
      if (distance < first) {
        second = first
        first = distance
        nearest = bridge
      } else if (distance < second) {
        second = distance
      }
    }
    if (!nearest) return
    const level =
      (1 - MathUtils.smoothstep(first, BRIDGE_LIGHT_FULL, BRIDGE_LIGHT_OFF)) *
      MathUtils.smoothstep(second - first, 0, 4)
    // 本物の光が当たるぶん、床の光だまりは薄くして明るさをそろえる
    bridges.forEach((bridge, i) => {
      const material = deckGlowRefs.current[i]
      if (material) material.opacity = BRIDGE_DECK_GLOW * (bridge === nearest ? 1 - level : 1)
    })
    refs.forEach(({ current: light }, i) => {
      if (!light) return
      const z = i === 0 ? -railZ : railZ
      light.position.set(
        nearest.x + z * Math.sin(nearest.rotationY),
        1.45,
        nearest.z + z * Math.cos(nearest.rotationY),
      )
      light.intensity = intensity * level
    })
  })

  if (bridges.length === 0) return null
  return (
    <>
      {refs.map((ref, i) => (
        <pointLight key={i} ref={ref} color={color} intensity={0} distance={12} decay={2} />
      ))}
      {bridges.map((bridge, i) => (
        <group key={i} position={[bridge.x, 0, bridge.z]} rotation={[0, bridge.rotationY, 0]}>
          {/* 橋の床（上面 0.16）から少し浮かせる */}
          <mesh position={[0, 0.18, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[bridge.length, spec.bridgeDeckWidth * 0.94]} />
            <meshBasicMaterial
              ref={(material) => {
                deckGlowRefs.current[i] = material
              }}
              map={textures.deck}
              color={glowColor}
              toneMapped={false}
              transparent
              opacity={BRIDGE_DECK_GLOW}
              blending={AdditiveBlending}
              depthWrite={false}
              fog={false}
            />
          </mesh>
          {[-railZ, railZ].map((z) => (
            <sprite key={z} position={[0, 1.22, z]} scale={2.4}>
              <spriteMaterial
                map={textures.halo}
                color={glowColor}
                toneMapped={false}
                opacity={0.95}
                blending={AdditiveBlending}
                depthWrite={false}
                fog={false}
              />
            </sprite>
          ))}
        </group>
      ))}
    </>
  )
}

function sealedGateCopy(
  side: CardinalSide,
  locale: 'en' | 'ja',
  mountain: boolean,
  culture = false,
  sea = false,
  astro = false,
  musicArt = false,
) {
  const pick = (mountainLabel: string, cultureLabel: string, seaLabel: string, astroLabel: string, musicLabel: string, fallback: string) =>
    mountain
      ? mountainLabel
      : musicArt
        ? musicLabel
        : culture
          ? cultureLabel
          : sea
            ? seaLabel
            : astro
              ? astroLabel
              : fallback

  if (locale === 'ja') {
    if (side === 'e') {
      return { label: pick('東の峰', '東ギャラリー', '東桟橋', '東ドッキング', '東ホール', '東の庭園'), sub: '準備中' }
    }
    if (side === 'w') {
      return { label: pick('西坑道', '西アトリエ', '西の入り江', '西ベイ', '西ラウンジ', '西の翼'), sub: '準備中' }
    }
    if (side === 'n') {
      return { label: pick('北の谷', '北フォワイエ', '北ビーチ', '北エアロック', '北フォワイエ', '北門'), sub: '準備中' }
    }
    return { label: pick('坑道入口', '南サロン', '南ラグーン', '南ハッチ', '南ステージ', '南の回廊'), sub: '準備中' }
  }
  if (side === 'e') {
    return { label: pick('EAST PEAK', 'EAST GALLERY', 'EAST PIER', 'EAST DOCK', 'EAST HALL', 'EAST GARDEN'), sub: 'Coming Soon' }
  }
  if (side === 'w') {
    return { label: pick('WEST MINE', 'WEST ATELIER', 'WEST COVE', 'WEST BAY', 'WEST LOUNGE', 'WEST WING'), sub: 'Coming Soon' }
  }
  if (side === 'n') {
    return { label: pick('NORTH VALE', 'NORTH FOYER', 'NORTH BEACH', 'NORTH AIRLOCK', 'NORTH FOYER', 'NORTH GATE'), sub: 'Coming Soon' }
  }
  return { label: pick('MINE ENTRY', 'SOUTH SALON', 'SOUTH LAGOON', 'SOUTH HATCH', 'SOUTH STAGE', 'SOUTH COURT'), sub: 'Coming Soon' }
}

/**
 * 封印門 — 本ゲートと同じ壁開口ライン＋橋の先に置く。
 * 通過不可の閉じた門として、クラシック／山岳それぞれの本ゲート品質に揃える。
 */
function SealedPortal({
  spec,
  side,
  locale,
}: {
  spec: PerimeterSpec
  side: CardinalSide
  locale: 'en' | 'ja'
}) {
  const mountain = isMountainTheme(spec)
  const culture = isCultureTheme(spec)
  const sea = isSeaTheme(spec)
  const astro = isAstroTheme(spec)
  const musicArt = isMusicArtTheme(spec)
  const { x, z, rotationY } = getCardinalGatePlacement(spec, side)
  const { label, sub } = sealedGateCopy(side, locale, mountain, culture, sea, astro, musicArt)
  const halfW = spec.openingHalf

  return (
    <group position={[x, 0, z]} rotation={[0, rotationY, 0]}>
      {mountain ? (
        <MountainSealedGate halfW={halfW} label={label} sub={sub} />
      ) : sea ? (
        <BeachSealedGate halfW={halfW} label={label} sub={sub} />
      ) : (
        <ClassicSealedGate
          halfW={halfW}
          label={label}
          sub={sub}
          culture={culture}
          astro={astro}
          musicArt={musicArt}
        />
      )}
    </group>
  )
}

/** シー封印：木の桟橋門＋閉じた板戸 */
function BeachSealedGate({
  halfW,
  label,
  sub,
}: {
  halfW: number
  label: string
  sub: string
}) {
  const pillarZ = halfW * 0.92
  return (
    <group>
      <mesh position={[0, 0.06, 0.55]} receiveShadow>
        <boxGeometry args={[halfW * 1.55, 0.12, 1.35]} />
        <meshStandardMaterial color={SEA_SAND} roughness={0.92} />
      </mesh>
      {[-pillarZ, pillarZ].map((pz) => (
        <group key={pz} position={[0, 0, pz]}>
          <mesh position={[0, 1.55, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.55, 3.1, 0.55]} />
            <meshStandardMaterial color={SEA_WOOD_DARK} roughness={0.85} />
          </mesh>
          <mesh position={[0, 3.25, 0]} castShadow>
            <boxGeometry args={[0.7, 0.28, 0.7]} />
            <meshStandardMaterial color={SEA_WOOD} roughness={0.8} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 3.15, 0]} castShadow>
        <boxGeometry args={[0.4, 0.28, halfW * 2.05]} />
        <meshStandardMaterial color={SEA_WOOD} roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.5, 0.08]} castShadow>
        <boxGeometry args={[0.16, 2.85, halfW * 1.5]} />
        <meshStandardMaterial color="#3a2a20" roughness={0.75} />
      </mesh>
      <group position={[0.5, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <Text position={[0, 4.0, 0]} fontSize={0.22} color="#f5e6c8" anchorX="center" anchorY="middle">
          {label}
        </Text>
        <Text position={[0, 3.7, 0]} fontSize={0.14} color={SEA_ACCENT} anchorX="center" anchorY="middle">
          {sub}
        </Text>
      </group>
    </group>
  )
}

/** Plaza 系: 石柱＋金縁アーチ＋鉄の封印扉（PlazaReturnGate と同系） */
function ClassicSealedGate({
  halfW,
  label,
  sub,
  culture = false,
  astro = false,
  musicArt = false,
}: {
  halfW: number
  label: string
  sub: string
  culture?: boolean
  astro?: boolean
  musicArt?: boolean
}) {
  const pillarZ = halfW * 0.92
  const pillar = musicArt
    ? MA_STONE_DARK
    : astro
      ? AS_STONE_DARK
      : culture
        ? CU_STONE_DARK
        : '#3a3530'
  const base = musicArt
    ? MA_STONE_LIGHT
    : astro
      ? AS_STONE_LIGHT
      : culture
        ? CU_STONE_LIGHT
        : STONE_LIGHT
  const step = musicArt ? '#1a1020' : astro ? '#121824' : culture ? '#1a2844' : '#7a7268'
  const accent = musicArt ? MA_ACCENT : astro ? AS_ACCENT : culture ? CU_ACCENT : GOLD
  const accentDim = musicArt
    ? MA_ACCENT_DIM
    : astro
      ? AS_ACCENT_DIM
      : culture
        ? CU_ACCENT_DIM
        : GOLD_DIM
  const arch = musicArt ? '#100814' : astro ? '#0a101c' : culture ? '#0c1528' : '#2a2520'
  const door = musicArt ? '#0e0814' : astro ? '#080c16' : culture ? '#0a1424' : '#1e1a1c'
  const doorPanel = musicArt ? '#241830' : astro ? '#141c2c' : culture ? '#152038' : '#2a2428'
  return (
    <group>
      {/* 足元敷石 */}
      <mesh position={[0, 0.06, 0.55]} receiveShadow>
        <boxGeometry args={[halfW * 1.55, 0.12, 1.35]} />
        <meshStandardMaterial color={base} roughness={0.86} />
      </mesh>
      <mesh position={[0, 0.1, 0.55]} receiveShadow>
        <boxGeometry args={[halfW * 1.25, 0.06, 1.05]} />
        <meshStandardMaterial color={step} roughness={0.9} />
      </mesh>

      {[-pillarZ, pillarZ].map((pz) => (
        <group key={pz} position={[0, 0, pz]}>
          <mesh position={[0, 1.85, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.72, 3.7, 0.72]} />
            <meshStandardMaterial color={pillar} roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.12, 0.15]} castShadow>
            <boxGeometry args={[0.9, 0.24, 0.9]} />
            <meshStandardMaterial color={culture ? CU_STONE : STONE} roughness={0.88} />
          </mesh>
          <mesh position={[0, 3.82, 0]} castShadow>
            <boxGeometry args={[0.9, 0.34, 0.9]} />
            <meshStandardMaterial color={accent} metalness={0.4} roughness={0.42} />
          </mesh>
          <mesh position={[0, 4.2, 0]} castShadow>
            <coneGeometry args={[0.24, 0.5, 8]} />
            <meshStandardMaterial color={accent} metalness={0.55} roughness={0.35} />
          </mesh>
        </group>
      ))}

      {/* アーチ梁 */}
      <mesh position={[0, 3.55, 0]} castShadow>
        <boxGeometry args={[0.58, 0.42, halfW * 2.1]} />
        <meshStandardMaterial color={arch} roughness={0.75} />
      </mesh>
      <mesh position={[0, 3.88, 0]} castShadow>
        <boxGeometry args={[0.42, 0.18, halfW * 1.9]} />
        <meshStandardMaterial color={accent} metalness={0.42} roughness={0.4} />
      </mesh>

      {/* 封印された鉄扉 */}
      <mesh position={[0, 1.65, 0.08]} castShadow>
        <boxGeometry args={[0.18, 3.15, halfW * 1.55]} />
        <meshStandardMaterial color={door} metalness={0.72} roughness={0.32} />
      </mesh>
      {[-0.55, 0.55].map((oz) => (
        <mesh key={oz} position={[0.12, 1.65, oz]} castShadow>
          <boxGeometry args={[0.08, 2.9, halfW * 0.68]} />
          <meshStandardMaterial color={doorPanel} metalness={0.65} roughness={0.38} />
        </mesh>
      ))}
      {/* 横桟・鍵板 */}
      {[0.55, 1.35, 2.15, 2.85].map((y) => (
        <mesh key={y} position={[0.16, y, 0]} castShadow>
          <boxGeometry args={[0.1, 0.08, halfW * 1.5]} />
          <meshStandardMaterial color={accentDim} metalness={0.55} roughness={0.4} />
        </mesh>
      ))}
      <mesh position={[0.22, 1.7, 0]} castShadow>
        <boxGeometry args={[0.14, 0.55, 0.55]} />
        <meshStandardMaterial color={accent} metalness={0.6} roughness={0.35} />
      </mesh>
      {/* 鎖 */}
      {([-1, 1] as const).map((s) => (
        <mesh key={s} position={[0.28, 2.4, s * 0.35]} rotation={[0, 0, s * 0.35]} castShadow>
          <cylinderGeometry args={[0.04, 0.04, 1.4, 8]} />
          <meshStandardMaterial
            color={culture ? '#5a7aa0' : '#8a7a50'}
            metalness={0.7}
            roughness={0.35}
          />
        </mesh>
      ))}

      {/* 看板 */}
      <group position={[0.55, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, 4.55, 0]} castShadow>
          <boxGeometry args={[3.4, 0.95, 0.14]} />
          <meshStandardMaterial color="#1a1510" roughness={0.72} />
        </mesh>
        <mesh position={[0, 4.55, 0.09]}>
          <boxGeometry args={[3.15, 0.75, 0.04]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.12} roughness={0.5} />
        </mesh>
        <Text position={[0, 4.7, 0.14]} fontSize={0.24} color="#1a1208" anchorX="center" anchorY="middle">
          {label}
        </Text>
        <Text position={[0, 4.38, 0.14]} fontSize={0.15} color="#3a2a10" anchorX="center" anchorY="middle">
          {sub}
        </Text>
      </group>
    </group>
  )
}

/** Mountain 系: ボクセル岩塔＋板打ち封印（MountainPortalGate と同系） */
function MountainSealedGate({
  halfW,
  label,
  sub,
}: {
  halfW: number
  label: string
  sub: string
}) {
  const rockZ = halfW * 0.95
  return (
    <group>
      <mesh position={[0, 0.08, 0.5]} receiveShadow>
        <boxGeometry args={[halfW * 1.6, 0.16, 1.4]} />
        <VoxelBlockMat kind="dirt" />
      </mesh>
      <mesh position={[0, 0.14, 0.5]} receiveShadow>
        <boxGeometry args={[halfW * 1.2, 0.08, 1.05]} />
        <VoxelBlockMat kind="grass" face="top" />
      </mesh>

      {/* 左右の岩塔 */}
      {([-1, 1] as const).map((s) => (
        <group key={s} position={[0.15, 0, s * rockZ]}>
          <mesh position={[0, 1.1, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.35, 2.2, 1.35]} />
            <VoxelBlockMat kind="stone" />
          </mesh>
          <mesh position={[s * 0.15, 2.35, 0.1]} castShadow>
            <boxGeometry args={[1.1, 1.5, 1.1]} />
            <VoxelBlockMat kind="darkStone" />
          </mesh>
          <mesh position={[0, 3.35, 0]} castShadow>
            <boxGeometry args={[0.85, 1.0, 0.85]} />
            <VoxelBlockMat kind="stone" />
          </mesh>
          <mesh position={[0, 4.0, 0]} castShadow>
            <boxGeometry args={[0.55, 0.55, 0.55]} />
            <VoxelBlockMat kind="snow" />
          </mesh>
          <mesh position={[0, 2.25 + 0.05, 0]} castShadow>
            <boxGeometry args={[1.45, 0.28, 1.45]} />
            <VoxelBlockMat kind="grass" face="top" />
          </mesh>
          {/* 足元の小岩 */}
          <mesh position={[0.55, 0.35, s * 0.4]} castShadow>
            <boxGeometry args={[0.55, 0.7, 0.5]} />
            <VoxelBlockMat kind="darkStone" />
          </mesh>
        </group>
      ))}

      {/* アーチ梁 */}
      <mesh position={[0, 3.45, 0]} castShadow>
        <boxGeometry args={[0.7, 0.55, halfW * 2.05]} />
        <VoxelBlockMat kind="stone" />
      </mesh>
      <mesh position={[0, 3.85, 0]} castShadow>
        <boxGeometry args={[0.85, 0.35, halfW * 1.7]} />
        <VoxelBlockMat kind="grass" face="top" />
      </mesh>
      <mesh position={[0, 4.15, 0]} castShadow>
        <boxGeometry args={[0.5, 0.35, halfW * 0.9]} />
        <VoxelBlockMat kind="snow" />
      </mesh>

      {/* 板打ち封印扉 */}
      <mesh position={[0, 1.55, 0.05]} castShadow>
        <boxGeometry args={[0.22, 3.0, halfW * 1.5]} />
        <meshStandardMaterial color={MT_WOOD} roughness={0.88} />
      </mesh>
      {[-0.7, -0.2, 0.3, 0.8].map((oz, i) => (
        <mesh key={oz} position={[0.14, 1.55, oz * halfW * 0.55]} castShadow>
          <boxGeometry args={[0.1, 2.85, 0.42]} />
          <meshStandardMaterial color={i % 2 === 0 ? '#6a4a30' : '#5a3a28'} roughness={0.9} />
        </mesh>
      ))}
      {[0.7, 1.5, 2.3].map((y) => (
        <mesh key={y} position={[0.2, y, 0]} castShadow>
          <boxGeometry args={[0.12, 0.12, halfW * 1.45]} />
          <meshStandardMaterial color="#3a2a18" roughness={0.85} />
        </mesh>
      ))}
      {/* X 封鎖 */}
      <mesh position={[0.28, 1.7, 0]} rotation={[0.55, 0, 0]} castShadow>
        <boxGeometry args={[0.1, 0.14, halfW * 1.6]} />
        <meshStandardMaterial color="#2a2010" roughness={0.8} />
      </mesh>
      <mesh position={[0.28, 1.7, 0]} rotation={[-0.55, 0, 0]} castShadow>
        <boxGeometry args={[0.1, 0.14, halfW * 1.6]} />
        <meshStandardMaterial color="#2a2010" roughness={0.8} />
      </mesh>

      {/* 看板 */}
      <group position={[0.6, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, 4.55, 0]} castShadow>
          <boxGeometry args={[3.2, 0.9, 0.14]} />
          <meshStandardMaterial color="#1a2018" roughness={0.75} />
        </mesh>
        <Text position={[0, 4.68, 0.12]} fontSize={0.22} color="#d8e8c8" anchorX="center" anchorY="middle">
          {label}
        </Text>
        <Text position={[0, 4.4, 0.12]} fontSize={0.14} color={MT_GRASS} anchorX="center" anchorY="middle">
          {sub}
        </Text>
      </group>
    </group>
  )
}

