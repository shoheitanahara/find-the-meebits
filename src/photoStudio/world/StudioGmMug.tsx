import { useEffect, useMemo } from 'react'
import { CanvasTexture, DoubleSide, SRGBColorSpace, Vector2 } from 'three'
import { PHOTO_STUDIO, getGmMugColorVariant, type PhotoStudioGmMugColorId } from '../config'
import { getCoffeeTexture } from './coffeeTexture'

type StudioGmMugProps = {
  /** スタジオ背景色。GM 文字に使う */
  letterColor: string
  colorId: PhotoStudioGmMugColorId
}

/** GIF の文字（Press Start 2P）と同じドットの形 */
const GM_DOTS = [
  '..#####.##...##',
  '.##.....###.###',
  '##......#######',
  '##..###.#######',
  '##...##.##.#.##',
  '.##..##.##...##',
  '..#####.##...##',
]
/** 1 ドットの幅と高さ（px）。小さい GIF でも読めるよう、少し縦長にする */
const DOT = { width: 31, height: 42 }

function createGmLabelTexture(letterColor: string) {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return new CanvasTexture(canvas)
  }

  const left = Math.round((size - GM_DOTS[0].length * DOT.width) / 2)
  const top = Math.round((size - GM_DOTS.length * DOT.height) / 2)
  ctx.fillStyle = letterColor
  GM_DOTS.forEach((row, y) => {
    for (let x = 0; x < row.length; x += 1) {
      if (row[x] === '#') ctx.fillRect(left + x * DOT.width, top + y * DOT.height, DOT.width, DOT.height)
    }
  })

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 8
  tex.needsUpdate = true
  return tex
}

/** ふちの断面（半径, 高さ）。外側 → 上 → 内側の壁 */
const LIP_PROFILE = [
  [0.0545, 0.106],
  [0.0568, 0.1072],
  [0.0572, 0.1115],
  [0.056, 0.115],
  [0.0535, 0.1162],
  [0.0512, 0.115],
  [0.0503, 0.1115],
  [0.0495, 0.06],
].map(([radius, height]) => new Vector2(radius, height))

/** 液面。ふちから少し下げて、内側の壁が見えるようにする */
const COFFEE = { level: 0.1085, radius: 0.0512, roughness: 0.14, reflection: 0.12 }

/** ラベル弧（ラジアン）。+Z 正面を中心にカップ曲面へ沿わせる */
const LABEL_ARC = 1.35
const LABEL_THETA_START = Math.PI / 8 - LABEL_ARC

/**
 * GM ポーズ用マグカップ。
 * 取っ手は本体に食い込ませて隙間なし。GM は円弧シェルでカップ外面に密着。
 */
export function StudioGmMug({ letterColor, colorId }: StudioGmMugProps) {
  const { scale, rotation } = PHOTO_STUDIO.gmMug
  const { colors } = getGmMugColorVariant(colorId)
  const labelTexture = useMemo(
    () => createGmLabelTexture(letterColor),
    [letterColor],
  )

  useEffect(() => {
    return () => {
      labelTexture.dispose()
    }
  }, [labelTexture])

  // 原点付近＝底〜掌。持ちやすいよう底を y≈0 付近に置く。
  return (
    <group
      scale={scale}
      rotation={[rotation[0], rotation[1], rotation[2]]}
    >
      {/*
        外壁は中空シェル（openEnded）。中実だと上面キャップがコーヒーを隠す。
      */}
      <mesh position={[0, 0.055, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.055, 0.06, 0.115, 20, 1, true]} />
        <meshStandardMaterial
          color={colors.body}
          roughness={0.68}
          metalness={0.03}
          side={DoubleSide}
        />
      </mesh>
      {/* ふち〜内側の壁。外壁の上端から折り返して、カップの厚みを見せる */}
      <mesh castShadow>
        <latheGeometry args={[LIP_PROFILE, 32]} />
        <meshStandardMaterial color={colors.rim} roughness={0.6} metalness={0.02} side={DoubleSide} />
      </mesh>
      {/* コーヒー液面。端は内側の壁に食い込ませて、すき間を作らない */}
      <mesh position={[0, COFFEE.level, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[COFFEE.radius, 40]} />
        <meshStandardMaterial
          map={getCoffeeTexture()}
          roughness={COFFEE.roughness}
          metalness={0}
          // 周りの映り込みが強いと、液面が灰色に見える
          envMapIntensity={COFFEE.reflection}
        />
      </mesh>
      {/* 底（掌に載せる基準） */}
      <mesh position={[0, 0, 0]} castShadow>
        <cylinderGeometry args={[0.058, 0.058, 0.012, 16]} />
        <meshStandardMaterial color={colors.rim} roughness={0.75} metalness={0.03} />
      </mesh>

      {/*
        C ハンドル — 本体半径 (~0.057) に食い込ませて接続。
        水平バーを壁の内側まで伸ばし、隙間をなくす。
      */}
      <group position={[-0.05, 0.055, 0]}>
        <mesh position={[-0.012, 0.032, 0]} castShadow>
          <boxGeometry args={[0.04, 0.016, 0.024]} />
          <meshStandardMaterial color={colors.handle} roughness={0.65} metalness={0.04} />
        </mesh>
        <mesh position={[-0.012, -0.028, 0]} castShadow>
          <boxGeometry args={[0.04, 0.016, 0.024]} />
          <meshStandardMaterial color={colors.handle} roughness={0.65} metalness={0.04} />
        </mesh>
        <mesh position={[-0.034, 0.002, 0]} castShadow>
          <boxGeometry args={[0.016, 0.072, 0.024]} />
          <meshStandardMaterial color={colors.handle} roughness={0.65} metalness={0.04} />
        </mesh>
      </group>

      {/*
        GM ラベル — 本体よりわずかに大きい円弧シェルで曲面に密着。
        theta: +Z 正面中心。半径差は z-fight 回避用の極薄オフセット。
      */}
      <mesh position={[0, 0.055, 0]}>
        <cylinderGeometry
          args={[
            0.0578,
            0.0605,
            0.082,
            28,
            1,
            true,
            LABEL_THETA_START,
            LABEL_ARC,
          ]}
        />
        <meshStandardMaterial
          map={labelTexture}
          transparent
          roughness={0.55}
          metalness={0.02}
          depthWrite={false}
          side={DoubleSide}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>
    </group>
  )
}
