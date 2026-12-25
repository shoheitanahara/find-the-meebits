import { type Camera, Frustum, type Group, Matrix4, Object3D, Sphere } from 'three'

/**
 * NPC がカメラに映っているかの判定（1 フレームに 1 回だけ視錐台を作って全 NPC で使い回す）。
 * 半径は体の大きさより広めにして、画面の外から伸びる影や一瞬の動きが途切れないようにする。
 */
const NPC_VIEW_RADIUS = 4
const NPC_CENTER_Y = 1

const frustum = new Frustum()
const viewProjection = new Matrix4()
const sphere = new Sphere()
let hasView = false

export function updateNpcView(camera: Camera) {
  viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
  frustum.setFromProjectionMatrix(viewProjection)
  hasView = true
}

export function isNpcInView(x: number, z: number) {
  if (!hasView) return true
  sphere.center.set(x, NPC_CENTER_Y, z)
  sphere.radius = NPC_VIEW_RADIUS
  return frustum.intersectsSphere(sphere)
}

function skipMatrixUpdate() {}

/**
 * 映っていない NPC は描画だけでなく、骨 50 本ぶんの行列計算も丸ごと止める。
 * 再び映ると position の更新で行列が作り直されるので、戻す処理は要らない。
 */
export function setNpcRendered(root: Group, rendered: boolean) {
  if (root.visible === rendered) return
  root.visible = rendered
  root.updateMatrixWorld = rendered ? Object3D.prototype.updateMatrixWorld : skipMatrixUpdate
}
