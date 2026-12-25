/**
 * Meebit VRM は「色ごと」に 10 個前後の SkinnedMesh に分かれている（テクスチャなし・単色）。
 * そのままだと 1 体で 10 回描画＋骨テクスチャも 10 枚ぶん毎フレーム転送になるので、
 * 質感が同じメッシュを頂点カラー付きの 1 メッシュにまとめる。見た目は変わらない。
 *
 * テクスチャ・モーフ・半透明・別骨格など、まとめると見た目が変わりうるものには触らない。
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Mesh,
  MeshStandardMaterial,
  Group,
  Matrix4,
  type Object3D,
  SkinnedMesh,
  Vector3,
} from 'three'

function isMergeable(mesh: SkinnedMesh) {
  const material = mesh.material
  if (Array.isArray(material) || !(material instanceof MeshStandardMaterial)) return false
  if (material.transparent || material.alphaTest > 0 || material.vertexColors) return false
  if (
    material.map ||
    material.normalMap ||
    material.emissiveMap ||
    material.roughnessMap ||
    material.metalnessMap ||
    material.aoMap ||
    material.alphaMap
  ) {
    return false
  }
  const { attributes, morphAttributes } = mesh.geometry
  if (Object.keys(morphAttributes).length > 0 || mesh.children.length > 0) return false
  return Boolean(attributes.position && attributes.normal && attributes.skinIndex && attributes.skinWeight)
}

/** 質感・親・骨格が同じものだけを同じ組にする */
function groupKey(mesh: SkinnedMesh) {
  const m = mesh.material as MeshStandardMaterial
  return [
    mesh.parent?.uuid,
    m.roughness,
    m.metalness,
    m.side,
    m.flatShading,
    m.emissive.getHex(),
    m.emissiveIntensity,
    mesh.matrix.elements.join(),
    mesh.bindMatrix.elements.join(),
    mesh.skeleton.bones.map((bone) => bone.uuid).join(),
  ].join('|')
}

function haveSameBindPose(a: SkinnedMesh, b: SkinnedMesh) {
  return a.skeleton.boneInverses.every((inverse, i) => inverse.equals(b.skeleton.boneInverses[i]))
}

function mergeGroup(meshes: SkinnedMesh[]) {
  let vertexCount = 0
  let indexCount = 0
  for (const { geometry } of meshes) {
    const count = geometry.getAttribute('position').count
    vertexCount += count
    indexCount += geometry.index?.count ?? count
  }

  const position = new Float32Array(vertexCount * 3)
  const normal = new Float32Array(vertexCount * 3)
  const color = new Float32Array(vertexCount * 3)
  const skinIndex = new Uint16Array(vertexCount * 4)
  const skinWeight = new Float32Array(vertexCount * 4)
  const index = vertexCount > 65535 ? new Uint32Array(indexCount) : new Uint16Array(indexCount)

  let vertexOffset = 0
  let indexOffset = 0
  for (const { geometry, material } of meshes) {
    const p = geometry.getAttribute('position')
    const n = geometry.getAttribute('normal')
    const si = geometry.getAttribute('skinIndex')
    const sw = geometry.getAttribute('skinWeight')
    const { r, g, b } = (material as MeshStandardMaterial).color
    for (let i = 0; i < p.count; i += 1) {
      const v = vertexOffset + i
      position.set([p.getX(i), p.getY(i), p.getZ(i)], v * 3)
      normal.set([n.getX(i), n.getY(i), n.getZ(i)], v * 3)
      color.set([r, g, b], v * 3)
      skinIndex.set([si.getX(i), si.getY(i), si.getZ(i), si.getW(i)], v * 4)
      skinWeight.set([sw.getX(i), sw.getY(i), sw.getZ(i), sw.getW(i)], v * 4)
    }
    const count = geometry.index?.count ?? p.count
    for (let i = 0; i < count; i += 1) {
      index[indexOffset + i] = vertexOffset + (geometry.index ? geometry.index.getX(i) : i)
    }
    vertexOffset += p.count
    indexOffset += count
  }

  const merged = new BufferGeometry()
  merged.setAttribute('position', new BufferAttribute(position, 3))
  merged.setAttribute('normal', new BufferAttribute(normal, 3))
  merged.setAttribute('color', new BufferAttribute(color, 3))
  merged.setAttribute('skinIndex', new BufferAttribute(skinIndex, 4))
  merged.setAttribute('skinWeight', new BufferAttribute(skinWeight, 4))
  merged.setIndex(new BufferAttribute(index, 1))
  return merged
}

export function mergeVrmMeshes(root: Object3D) {
  const groups = new Map<string, SkinnedMesh[]>()
  root.updateMatrixWorld(true)
  root.traverse((object) => {
    if (!(object instanceof SkinnedMesh) || !isMergeable(object)) return
    const key = groupKey(object)
    const group = groups.get(key)
    if (!group) groups.set(key, [object])
    else if (haveSameBindPose(group[0], object)) group.push(object)
  })

  for (const meshes of groups.values()) {
    if (meshes.length < 2) continue
    const [first] = meshes
    const parent = first.parent
    if (!parent) continue

    const material = (first.material as MeshStandardMaterial).clone()
    material.color = new Color(1, 1, 1)
    material.vertexColors = true

    const mesh = new SkinnedMesh(mergeGroup(meshes), material)
    mesh.name = first.name
    mesh.position.copy(first.position)
    mesh.quaternion.copy(first.quaternion)
    mesh.scale.copy(first.scale)
    mesh.layers.mask = first.layers.mask
    parent.add(mesh)
    mesh.updateMatrixWorld(true)
    mesh.bind(first.skeleton, first.bindMatrix)

    for (const source of meshes) {
      parent.remove(source)
      source.geometry.dispose()
      ;(source.material as MeshStandardMaterial).dispose()
    }
  }
}

/**
 * ポーズを固定した VRM を、骨のない 1 メッシュに焼き込む（動かない彫刻用）。
 * 骨の計算も骨テクスチャも不要になる。座標は root のローカル。
 */
export function bakePosedMesh(root: Object3D, material: MeshStandardMaterial) {
  root.updateMatrixWorld(true)
  const inverseRoot = root.matrixWorld.clone().invert()
  const positions: number[] = []
  const indices: number[] = []

  root.traverse((object) => {
    if (!(object instanceof Mesh)) return
    const geometry = object.geometry as BufferGeometry
    const source = geometry.getAttribute('position')
    const offset = positions.length / 3
    const vertex = object.position.clone()
    for (let i = 0; i < source.count; i += 1) {
      // SkinnedMesh なら骨の変形後の座標が返る
      object.getVertexPosition(i, vertex)
      vertex.applyMatrix4(object.matrixWorld).applyMatrix4(inverseRoot)
      positions.push(vertex.x, vertex.y, vertex.z)
    }
    const count = geometry.index?.count ?? source.count
    for (let i = 0; i < count; i += 1) {
      indices.push(offset + (geometry.index ? geometry.index.getX(i) : i))
    }
  })

  const indexed = new BufferGeometry()
  indexed.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  indexed.setIndex(indices)
  // ボクセルの面はどれも平ら。面ごとの法線にして角をくっきり出す
  const baked = indexed.toNonIndexed()
  indexed.dispose()
  baked.computeVertexNormals()
  baked.computeBoundingSphere()

  return new Mesh(baked, material)
}

/**
 * ポーズを固定した VRM を、骨のないメッシュだけの Group に写す（色・質感・法線はそのまま）。
 * 素材は元の VRM のものを引き継ぐ。
 * - feet: 足裏（いちばん低い頂点）が y=0 になる
 * - root: 元のシーンの位置・向きをそのまま持つ（元のシーンと差し替えられる）
 */
export function freezePosedVrm(root: Object3D, origin: 'feet' | 'root' = 'feet'): Group {
  root.updateMatrixWorld(true)
  const figure = new Group()
  const toFigure = new Matrix4()
  if (origin === 'root') {
    figure.position.copy(root.position)
    figure.quaternion.copy(root.quaternion)
    figure.scale.copy(root.scale)
    toFigure.copy(root.matrixWorld).invert()
  }
  const vertex = new Vector3()
  const tip = new Vector3()
  let minY = Infinity

  root.traverse((object) => {
    if (!(object instanceof Mesh)) return
    const source = object.geometry as BufferGeometry
    const sourcePosition = source.getAttribute('position')
    const sourceNormal = source.getAttribute('normal')
    const count = sourcePosition.count
    const position = new Float32Array(count * 3)
    const normal = new Float32Array(count * 3)

    for (let i = 0; i < count; i += 1) {
      vertex.fromBufferAttribute(sourcePosition, i)
      tip.fromBufferAttribute(sourceNormal, i).add(vertex)
      if (object instanceof SkinnedMesh) {
        object.applyBoneTransform(i, vertex)
        object.applyBoneTransform(i, tip)
      }
      vertex.applyMatrix4(object.matrixWorld).applyMatrix4(toFigure)
      tip.applyMatrix4(object.matrixWorld).applyMatrix4(toFigure).sub(vertex).normalize()
      vertex.toArray(position, i * 3)
      tip.toArray(normal, i * 3)
      minY = Math.min(minY, vertex.y)
    }

    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(position, 3))
    geometry.setAttribute('normal', new BufferAttribute(normal, 3))
    for (const name of ['color', 'uv'] as const) {
      const attribute = source.getAttribute(name)
      if (attribute) geometry.setAttribute(name, attribute)
    }
    geometry.setIndex(source.index)
    const mesh = new Mesh(geometry, object.material)
    mesh.castShadow = object.castShadow
    mesh.receiveShadow = object.receiveShadow
    figure.add(mesh)
  })

  for (const child of figure.children) {
    const { geometry } = child as Mesh
    if (origin === 'feet' && Number.isFinite(minY)) geometry.translate(0, -minY, 0)
    geometry.computeBoundingSphere()
    child.matrixAutoUpdate = false
  }
  return figure
}
