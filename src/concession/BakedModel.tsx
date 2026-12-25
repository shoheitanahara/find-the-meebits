import { type ReactNode, useLayoutEffect, useRef } from 'react'
import {
  BufferAttribute,
  type BufferGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

function materialKey(m: MeshStandardMaterial) {
  return [
    m.roughness.toFixed(1),
    m.metalness.toFixed(1),
    m.emissiveIntensity > 0 ? m.emissive.getHexString() : '000000',
    m.emissiveIntensity,
    m.side,
    m.map?.uuid,
    m.emissiveMap?.uuid,
  ].join('|')
}

/**
 * 動かない小物（自販機・ワゴンなど、100 個前後の部品でできたもの）を、
 * 質感ごとに頂点カラー付きの数メッシュへまとめて描く。見た目は変えずに描画回数だけ減らす。
 * 半透明・文字・インスタンスはそのまま残す。中身はマウント後に変わらない前提。
 */
export function BakedModel({ children }: { children: ReactNode }) {
  const ref = useRef<Group>(null)

  useLayoutEffect(() => {
    const root = ref.current
    if (!root) return
    root.updateWorldMatrix(true, true)
    const toRoot = new Matrix4().copy(root.matrixWorld).invert()
    const buckets = new Map<string, { material: MeshStandardMaterial; parts: BufferGeometry[] }>()
    const sources: Mesh[] = []

    root.traverse((object) => {
      if (!(object instanceof Mesh) || object instanceof InstancedMesh) return
      const material = object.material
      // troika の文字は派生素材なので type で見分ける
      if (Array.isArray(material) || material.type !== 'MeshStandardMaterial' || material.transparent) return
      if (!(material instanceof MeshStandardMaterial) || 'isDerivedMaterial' in material) return
      const source = object.geometry as BufferGeometry
      if (!source.attributes.position || !source.attributes.normal || !source.attributes.uv) return

      const part = source.index ? source.toNonIndexed() : source.clone()
      for (const name of Object.keys(part.attributes)) {
        if (!['position', 'normal', 'uv'].includes(name)) part.deleteAttribute(name)
      }
      part.applyMatrix4(new Matrix4().multiplyMatrices(toRoot, object.matrixWorld))
      const colors = new Float32Array(part.attributes.position.count * 3)
      for (let i = 0; i < colors.length; i += 3) material.color.toArray(colors, i)
      part.setAttribute('color', new BufferAttribute(colors, 3))

      const key = materialKey(material)
      const bucket = buckets.get(key)
      if (bucket) bucket.parts.push(part)
      else {
        const merged = material.clone()
        merged.color.set('#ffffff')
        merged.vertexColors = true
        buckets.set(key, { material: merged, parts: [part] })
      }
      sources.push(object)
    })

    const baked = new Group()
    for (const { material, parts } of buckets.values()) {
      baked.add(new Mesh(mergeGeometries(parts), material))
      parts.forEach((part) => part.dispose())
    }
    for (const mesh of sources) {
      mesh.visible = false
      // 見えなくても当たり判定（CameraOcclusionFader のレイ）には残るので外す
      mesh.raycast = () => {}
    }
    root.add(baked)

    return () => {
      root.remove(baked)
      baked.children.forEach((child) => {
        const mesh = child as Mesh<BufferGeometry, MeshStandardMaterial>
        mesh.geometry.dispose()
        mesh.material.dispose()
      })
      for (const mesh of sources) {
        mesh.visible = true
        mesh.raycast = Mesh.prototype.raycast
      }
    }
  }, [])

  return <group ref={ref}>{children}</group>
}
