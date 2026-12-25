import { useEffect, useMemo } from 'react'
import { BufferAttribute, BufferGeometry, Mesh, MeshLambertMaterial, PerspectiveCamera, Vector3, type Camera } from 'three'

/**
 * 風船のひも。カメラのほうを向く細い帯で描く（1 本 = 1 回の描画）。
 * 1px の線と違って、近くでは太く、遠くでも途切れない。座標はワールド。
 */
const CURVE_POINTS = 14
const TAIL_POINTS = 4
const POINTS = CURVE_POINTS + TAIL_POINTS
const HALF_WIDTH = 0.0055

// 暗い会場でひもだけ光って見えないよう照明を受ける（真っ黒にはならない程度の明るさは残す）
const stringMaterial = new MeshLambertMaterial({ color: '#efebe1', emissive: '#efebe1', emissiveIntensity: 0.22 })

const points = Array.from({ length: POINTS }, () => new Vector3())
const tangent = new Vector3()
const view = new Vector3()
const side = new Vector3()

export function useBalloonString() {
  const mesh = useMemo(() => {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(POINTS * 6), 3))
    // 細いので陰影は付けず、上からの光で一様に明るくする
    const normals = new Float32Array(POINTS * 6)
    for (let i = 1; i < normals.length; i += 3) normals[i] = 1
    geometry.setAttribute('normal', new BufferAttribute(normals, 3))
    const index: number[] = []
    for (let i = 0; i < POINTS - 1; i += 1) {
      const a = i * 2
      index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
    }
    geometry.setIndex(index)
    const m = new Mesh(geometry, stringMaterial)
    m.frustumCulled = false
    return m
  }, [])
  useEffect(() => () => mesh.geometry.dispose(), [mesh])
  return mesh
}

/** 結び目 → 中ほど → 風船。tail を渡すと、結び目の下に余りのひもが垂れる */
export function writeBalloonString(
  mesh: Mesh,
  camera: Camera,
  viewportHeight: number,
  from: Vector3,
  through: Vector3,
  to: Vector3,
  tail: Vector3,
) {
  for (let i = 0; i < TAIL_POINTS; i += 1) {
    const t = 1 - i / TAIL_POINTS
    points[i]!.set(from.x + tail.x * t * t, from.y + tail.y * t, from.z + tail.z * t * t)
  }
  for (let i = 0; i < CURVE_POINTS; i += 1) {
    const t = i / (CURVE_POINTS - 1)
    // through を必ず通る 2 次曲線
    const a = (1 - t) * (1 - 2 * t)
    const b = 4 * t * (1 - t)
    const c = t * (2 * t - 1)
    points[TAIL_POINTS + i]!.set(
      from.x * a + through.x * b + to.x * c,
      from.y * a + through.y * b + to.y * c,
      from.z * a + through.z * b + to.z * c,
    )
  }
  const fov = camera instanceof PerspectiveCamera ? camera.fov : 45
  const pixel = (Math.tan((fov * Math.PI) / 360) * 2) / Math.max(1, viewportHeight)
  const attr = mesh.geometry.getAttribute('position') as BufferAttribute
  for (let i = 0; i < POINTS; i += 1) {
    const p = points[i]!
    tangent.copy(points[Math.min(POINTS - 1, i + 1)]!).sub(points[Math.max(0, i - 1)]!)
    view.copy(camera.position).sub(p)
    const half = Math.max(HALF_WIDTH, view.length() * pixel * 0.55)
    side.crossVectors(tangent, view)
    const len = side.length()
    if (len > 1e-6) side.multiplyScalar(half / len)
    attr.setXYZ(i * 2, p.x + side.x, p.y + side.y, p.z + side.z)
    attr.setXYZ(i * 2 + 1, p.x - side.x, p.y - side.y, p.z - side.z)
  }
  attr.needsUpdate = true
}
