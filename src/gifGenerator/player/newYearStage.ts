import {
  BoxGeometry,
  Color,
  Group,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  type PerspectiveCamera,
} from 'three'
import { createVoxelText } from '../caption/voxelText'
import { TAU, wrap01 } from '../motion/curves'
import { newYearRoll, newYearSwell, newYearTime } from '../motion/newYear'

/** うしろの数字と花火の配置（画面の高さに対する割合） */
const YEAR = { width: 0.86, top: 0.06, captionGap: 0.045, distance: 1.7 }
/** 数字が転がるときの回転の半径（1 文字の高さを 1 として） */
const ROLL_RADIUS = 0.55

/** 花火。time = 開く時刻 / x, y = 画面の中心からの位置 / tone = 色（下の sparkColors） */
const BURSTS = [
  { time: 0.925, x: -0.34, y: 0.25, r: 0.21, tone: 0 },
  { time: 0.965, x: 0.35, y: 0.3, r: 0.19, tone: 1 },
  { time: 0.08, x: 0.02, y: 0.32, r: 0.23, tone: 0 },
  { time: 0.19, x: -0.32, y: 0.33, r: 0.18, tone: 2 },
  { time: 0.29, x: 0.33, y: 0.2, r: 0.21, tone: 0 },
  { time: 0.4, x: -0.16, y: 0.34, r: 0.18, tone: 1 },
]
const OUTER_RAYS = 16
const INNER_RAYS = 8
const TAIL = 4
const BURST_LIFE = 0.24
const RISE = 0.07

const dummy = new Object3D()
const color = new Color()
const HIDDEN = new Matrix4().makeScale(0, 0, 0)

function createDigit(text: string, material: MeshLambertMaterial) {
  const voxel = createVoxelText(text)
  return new Mesh(voxel?.geometry, material)
}

export type NewYearStage = ReturnType<typeof createNewYearStage>

/**
 * 「Happy New Year」のうしろの数字と花火。どちらも画面に固定。
 * 文字のフォントが届いてから作る（loadCaptionFont）。
 */
export function createNewYearStage(year: number) {
  const root = new Group()

  // 変わる桁だけを転がす
  const digitMaterial = new MeshLambertMaterial({ emissiveIntensity: 0.45, toneMapped: false })
  const digits = new Group()
  const rollers: Group[] = []
  const next = String(year)
  const previous = String(year - 1)
  ;[...next].forEach((digit, i) => {
    const x = i - (next.length - 1) / 2
    if (digit === previous[i]) {
      const mesh = createDigit(digit, digitMaterial)
      mesh.position.x = x
      digits.add(mesh)
      return
    }
    const roller = new Group()
    roller.position.set(x, 0, -ROLL_RADIUS)
    ;[digit, previous[i], digit].forEach((value, face) => {
      const side = new Group()
      side.rotation.x = (face * Math.PI) / 2
      const mesh = createDigit(value, digitMaterial)
      mesh.position.z = ROLL_RADIUS
      side.add(mesh)
      roller.add(side)
    })
    rollers.push(roller)
    digits.add(roller)
  })

  // 花火は四角い粒。GIF は半透明を持てないので、薄くせず小さくして消す
  const raysPerBurst = (OUTER_RAYS + INNER_RAYS) * TAIL
  const sparkMaterial = new MeshBasicMaterial({ toneMapped: false })
  const sparks = new InstancedMesh(new BoxGeometry(), sparkMaterial, BURSTS.length * (raysPerBurst + 1))
  sparks.frustumCulled = false
  root.add(digits, sparks)

  const drawSparks = (time: number) => {
    let i = 0
    for (const burst of BURSTS) {
      // 開く少し前から数える（打ち上げの光）
      const age = wrap01(time - burst.time + RISE) - RISE
      const life = age / BURST_LIFE
      for (let ray = 0; ray < OUTER_RAYS + INNER_RAYS; ray += 1) {
        const inner = ray >= OUTER_RAYS
        const angle = inner ? ((ray - OUTER_RAYS + 0.5) / INNER_RAYS) * TAU : (ray / OUTER_RAYS) * TAU
        for (let k = 0; k < TAIL; k += 1) {
          const v = life - k * 0.05
          if (v <= 0 || life >= 1) {
            sparks.setMatrixAt(i, HIDDEN)
          } else {
            const reach = burst.r * (inner ? 0.52 : 1) * (1 - (1 - v) ** 3)
            const size = 0.0135 * (1 - k * 0.2) * Math.min(1, (1 - life) * 2.2, 0.25 + v * 5)
            dummy.position.set(
              burst.x + Math.cos(angle) * reach,
              burst.y + Math.sin(angle) * reach - 0.06 * v * v,
              0,
            )
            dummy.scale.setScalar(size)
            dummy.updateMatrix()
            sparks.setMatrixAt(i, dummy.matrix)
          }
          i += 1
        }
      }
      const rise = (age + RISE) / RISE
      if (rise > 0 && rise < 1) {
        dummy.position.set(burst.x, burst.y - 0.33 * (1 - rise) ** 2, 0)
        dummy.scale.set(0.01, 0.026, 0.01)
        dummy.updateMatrix()
        sparks.setMatrixAt(i, dummy.matrix)
      } else sparks.setMatrixAt(i, HIDDEN)
      i += 1
    }
    sparks.instanceMatrix.needsUpdate = true
  }

  return {
    root,
    /** 数字の色と、背景に合わせた花火の色（文字より目立たないよう、背景に少し寄せる） */
    setColors(yearColor: string, background: string) {
      // 光を足しても色が飛ばないよう、照らされるぶんは控えめにする
      digitMaterial.color.set(yearColor).multiplyScalar(0.4)
      digitMaterial.emissive.set(yearColor)
      const backgroundColor = new Color(background)
      const tones = [yearColor, '#9dbcff', '#ff8f9c'].map((tone) => new Color(tone).lerp(backgroundColor, 0.3))
      BURSTS.forEach(({ tone }, burst) => {
        for (let i = 0; i <= raysPerBurst; i += 1) sparks.setColorAt(burst * (raysPerBurst + 1) + i, tones[tone])
      })
      if (sparks.instanceColor) sparks.instanceColor.needsUpdate = true
    },
    /** captionBottom = 上に出ている文字の下端（画面の高さに対する割合。文字がなければ 0） */
    update(t: number, camera: PerspectiveCamera, bodyDistance: number, captionBottom: number) {
      const time = newYearTime(t)
      const roll = -newYearRoll(time) * (Math.PI / 2)
      for (const roller of rollers) {
        roller.rotation.x = roll
        // うしろへ回った数字は見せない
        for (const side of roller.children) side.visible = Math.cos(side.rotation.x + roll) > 0.12
      }

      camera.updateMatrixWorld()
      const distance = bodyDistance + YEAR.distance
      const viewHeight = 2 * distance * Math.tan(MathUtils.degToRad(camera.fov) / 2)
      root.position.set(0, 0, -distance).applyMatrix4(camera.matrixWorld)
      root.quaternion.copy(camera.quaternion)
      root.scale.setScalar(viewHeight)
      const line = YEAR.width / next.length
      const top = captionBottom > 0 ? captionBottom + YEAR.captionGap : YEAR.top
      digits.position.set(line / 16, 0.5 - top - line / 2, 0.06)
      digits.scale.setScalar(line * newYearSwell(time))
      drawSparks(time)
    },
    dispose() {
      root.traverse((object) => {
        if (!(object instanceof Mesh)) return
        object.geometry.dispose()
        if (object instanceof InstancedMesh) object.dispose()
      })
      digitMaterial.dispose()
      sparkMaterial.dispose()
    },
  }
}
