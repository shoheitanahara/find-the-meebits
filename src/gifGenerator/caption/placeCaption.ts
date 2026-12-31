import type { VRM } from '@pixiv/three-vrm'
import { VRMHumanBoneName } from '@pixiv/three-vrm'
import { Box3, MathUtils, Quaternion, Vector3, type Mesh, type PerspectiveCamera } from 'three'
import type { VoxelText } from './voxelText'

const Y = new Vector3(0, 1, 0)
const headPosition = new Vector3()
const up = new Vector3()
const axis = new Vector3()
const place = new Vector3()
const boneQuaternion = new Quaternion()
const tilt = new Quaternion()
const headBounds = new Box3()

/** 画面の高さに対する 1 行の文字の高さと、画面の幅に対する最大幅 */
const HEAD_TEXT = { height: 0.11, maxWidth: 0.86, gap: 0.065, screenMargin: 0.95, minShrink: 0.5 }
const BACKDROP = { width: 0.92, maxHeight: 0.42, maxStretch: 2.4, topMargin: 0.06, distance: 1.6 }

function headBone(vrm: VRM) {
  return vrm.humanoid.getNormalizedBoneNode(VRMHumanBoneName.Head)
}

/** 頭の骨から頭のてっぺん（髪・帽子込み）までの高さ。直立させた状態で 1 回だけ測る */
export function measureHeadTop(vrm: VRM) {
  const head = headBone(vrm)
  if (!head) return 0.45
  vrm.scene.updateWorldMatrix(true, true)
  headBounds.setFromObject(vrm.scene)
  head.getWorldPosition(headPosition)
  const height = headBounds.max.y - headPosition.y
  return Number.isFinite(height) ? MathUtils.clamp(height, 0.2, 1) : 0.45
}

/**
 * 頭の上に浮かぶ文字。頭のうしろから出てきて、頭の傾きに合わせて傾く。
 * 大きさは画面に対して決めるので、どの構図でも同じ見え方になる。
 */
export function placeHeadCaption(
  mesh: Mesh,
  text: VoxelText,
  vrm: VRM,
  camera: PerspectiveCamera,
  headTop: number,
  scale: number,
) {
  const head = headBone(vrm)
  mesh.visible = scale > 0.02 && head !== null
  if (!mesh.visible || !head) return

  camera.updateMatrixWorld()
  head.getWorldPosition(headPosition)
  head.getWorldQuaternion(boneQuaternion)
  up.copy(Y).applyQuaternion(boneQuaternion)
  // 傾きの大きさを sin にすると、宙返りで逆さまになっても向きが飛ばない
  axis.crossVectors(Y, up)
  const angle = axis.length()
  tilt.identity()
  if (angle > 1e-4) tilt.setFromAxisAngle(axis.divideScalar(angle), angle)
  up.copy(Y).applyQuaternion(tilt)

  const halfTan = Math.tan(MathUtils.degToRad(camera.fov) / 2)
  place.copy(headPosition).applyMatrix4(camera.matrixWorldInverse)
  const viewHeight = 2 * -place.z * halfTan
  const fullLine = Math.min(HEAD_TEXT.height * viewHeight, (HEAD_TEXT.maxWidth * viewHeight) / text.width)
  let line = fullLine * scale

  // 小さいうちに頭の上まで出てから、大きくなる
  const rise = Math.min(1, scale / 0.6)
  const restHeight = headTop + HEAD_TEXT.gap * viewHeight + (fullLine * text.height) / 2
  place.copy(headPosition).addScaledVector(up, MathUtils.lerp(headTop * 0.5, restHeight, rise))

  // 画面の外に出そうなときは、枠の中に収める
  place.applyMatrix4(camera.matrixWorldInverse)
  const edge = -place.z * halfTan * HEAD_TEXT.screenMargin
  // 傾いた文字が画面で占める幅と高さ（1 行の高さを 1 として）
  up.transformDirection(camera.matrixWorldInverse)
  const sin = Math.min(1, Math.abs(up.x))
  const cos = Math.sqrt(1 - sin * sin)
  const spanX = text.width * cos + text.height * sin
  const spanY = text.height * cos + text.width * sin

  // 頭の上に入りきらないときは、まず文字を縮める
  const headTopY = place.y - (rise * (restHeight - headTop * 0.5) + headTop * 0.5 - headTop)
  const room = edge - headTopY
  const needed = HEAD_TEXT.gap * viewHeight + line * spanY
  const fit = Math.min(room / needed, (2 * edge) / (line * spanX))
  const shrink = MathUtils.clamp(fit, HEAD_TEXT.minShrink, 1)
  place.y -= ((1 - shrink) * line * text.height) / 2
  line *= shrink

  const limitX = Math.max(0, edge - (line * spanX) / 2)
  const limitY = edge - (line * spanY) / 2
  const overlap = MathUtils.clamp((place.y - limitY) / fullLine, 0, 1)
  place.x = MathUtils.clamp(place.x, -limitX, limitX)
  place.y = Math.min(place.y, limitY)
  // 下げた結果、頭と重なるぶんは手前へ。視線に沿って寄せるので、見かけの位置と大きさは変わらない
  const closer = 1 - overlap * 0.3
  place.multiplyScalar(closer)
  line *= closer

  mesh.position.copy(place).applyMatrix4(camera.matrixWorld)
  // カメラのほうを向いたうえで、頭と同じだけ傾ける
  mesh.quaternion.copy(tilt).multiply(camera.quaternion)
  mesh.scale.setScalar(line)
}

/** 下に大きな数字が入るときの、上の細い 1 行。長い文字は 2 行になる（SINGLE_LINE_LENGTH） */
const HEADLINE = { width: 0.88, maxLine: 0.085, topMargin: 0.055 }
export const SINGLE_LINE_LENGTH = 16

/** 画面の上に固定の、細い文字。scale = 0 で隠れる。文字が占める下端（画面の高さに対する割合）を返す */
export function placeHeadlineCaption(
  mesh: Mesh,
  text: VoxelText,
  camera: PerspectiveCamera,
  bodyDistance: number,
  scale: number,
) {
  camera.updateMatrixWorld()
  const distance = bodyDistance + BACKDROP.distance
  const viewHeight = 2 * distance * Math.tan(MathUtils.degToRad(camera.fov) / 2)
  const line = Math.min(HEADLINE.maxLine, HEADLINE.width / text.width)
  const height = line * text.height
  mesh.visible = scale > 0.02
  place.set(0, viewHeight * (0.5 - HEADLINE.topMargin - height / 2), -distance)
  mesh.position.copy(place).applyMatrix4(camera.matrixWorld)
  mesh.quaternion.copy(camera.quaternion)
  mesh.scale.setScalar(Math.max(0.001, line * viewHeight * scale))
  return HEADLINE.topMargin + height
}

/** Meebit のうしろに置く大きな文字。画面に固定で、動きに合わせてわずかにはずむ */
export function placeBackdropCaption(
  mesh: Mesh,
  text: VoxelText,
  camera: PerspectiveCamera,
  bodyDistance: number,
  scale: number,
) {
  mesh.visible = true
  camera.updateMatrixWorld()
  const distance = bodyDistance + BACKDROP.distance
  const viewHeight = 2 * distance * Math.tan(MathUtils.degToRad(camera.fov) / 2)
  // 隠れている間も消さず、はずみだけ拾う
  const bounce = 1 + MathUtils.clamp(scale - 1, 0, 0.2) * 0.25
  const width = ((BACKDROP.width * viewHeight) / text.width) * bounce
  // 短い文字は画面いっぱいにすると高すぎ、長い文字は低すぎるので、縦だけ伸び縮みさせる
  const height = Math.min((BACKDROP.maxHeight * viewHeight) / text.height, width * BACKDROP.maxStretch)
  place.set(0, viewHeight * (0.5 - BACKDROP.topMargin) - (height * text.height) / 2, -distance)
  mesh.position.copy(place).applyMatrix4(camera.matrixWorld)
  mesh.quaternion.copy(camera.quaternion)
  mesh.scale.set(width, height, width)
}
