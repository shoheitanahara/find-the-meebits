import { BoxGeometry, MeshStandardMaterial } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { VRM_FEET_Y_OFFSET, VRM_WORLD_SCALE } from '../game/gameConfig'

type MeebitSilhouetteProps = {
  /** VRM primitive と同じ scale を渡す（既定は VRM_WORLD_SCALE） */
  scale?: number
  tone?: 'default' | 'club'
}

/**
 * Meebit VRM の実測寸法（VRM モデル単位・正面 +Z・足裏 y=0）。
 * 12 体の VRM を骨ごとの頂点 bbox で測った代表値。腕は気をつけ（真下）姿勢。
 * [cx, cy, cz, w, h, d]
 */
const SILHOUETTE_BOXES: ReadonlyArray<readonly [number, number, number, number, number, number]> = [
  // 頭（Meebit らしい大きな箱頭）y 1.15–1.70
  [0, 1.425, -0.0125, 0.55, 0.55, 0.425],
  // 胴（spine + chest + shoulder）y 0.675–1.15
  [0, 0.9125, -0.0125, 0.35, 0.475, 0.175],
  // 腰 y 0.55–0.725
  [0, 0.6375, -0.0125, 0.38, 0.175, 0.175],
  // 脚 y 0.10–0.60
  [-0.1325, 0.35, 0, 0.115, 0.5, 0.15],
  [0.1325, 0.35, 0, 0.115, 0.5, 0.15],
  // 足 y 0–0.10。かかと（z -0.075）と左右幅は脚＝ズボンの裾に揃え、つま先だけ正面へ出す
  [-0.1325, 0.05, 0.0625, 0.115, 0.1, 0.275],
  [0.1325, 0.05, 0.0625, 0.115, 0.1, 0.275],
  // 腕（肩 y 1.175 から真下に約 0.6）
  [-0.2, 0.875, -0.025, 0.1, 0.6, 0.1],
  [0.2, 0.875, -0.025, 0.1, 0.6, 0.1],
]

// 観客など大量に並ぶので 1 メッシュにまとめ、geometry / material は全インスタンスで共有
export const SILHOUETTE_GEOMETRY = mergeGeometries(
  SILHOUETTE_BOXES.map(([x, y, z, w, h, d]) => new BoxGeometry(w, h, d).translate(x, y, z)),
)

export const SILHOUETTE_MATERIALS = {
  default: new MeshStandardMaterial({ color: '#050505', roughness: 0.72 }),
  club: new MeshStandardMaterial({
    color: '#52525b',
    roughness: 0.72,
    emissive: '#3f3f46',
    emissiveIntensity: 0.25,
  }),
} as const

export function MeebitSilhouette({ scale = VRM_WORLD_SCALE, tone = 'default' }: MeebitSilhouetteProps) {
  const material = SILHOUETTE_MATERIALS[tone]
  // VRM ロード時と同じく足元を VRM_FEET_Y_OFFSET（VRM_WORLD_SCALE 基準）だけ浮かせる
  const feetY = (VRM_FEET_Y_OFFSET / VRM_WORLD_SCALE) * scale

  return (
    <group position={[0, feetY, 0]} scale={scale} dispose={null}>
      <mesh receiveShadow geometry={SILHOUETTE_GEOMETRY} material={material} />
    </group>
  )
}
