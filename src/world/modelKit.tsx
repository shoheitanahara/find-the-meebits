/**
 * 動かない内装を、質感ごとの数メッシュへまとめるための道具。
 * 部品をいくつ置いても描画は最大 4 回（つや消し・金属・発光・光だまり）。色は頂点カラー。
 */
import { useEffect, useMemo } from 'react'
import {
  AdditiveBlending,
  BufferAttribute,
  type BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three'
import { getGlowPoolTexture } from '../top/treats/treatTextures'
import { getPlasterTexture } from './museumTextures'
import { mergeStatic, staticBox } from './staticGeometry'

type Triple = readonly [number, number, number]
export type Finish = 'matte' | 'metal' | 'glow'
type Bucket = Finish | 'light'

const color = new Color()

function paint(geometry: BufferGeometry, value: string, strength = 1) {
  color.set(value).multiplyScalar(strength)
  const colors = new Float32Array(geometry.getAttribute('position').count * 3)
  for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i)
  geometry.setAttribute('color', new BufferAttribute(colors, 3))
  return geometry
}

export class ModelKit {
  private readonly parts: Record<Bucket, BufferGeometry[]> = { matte: [], metal: [], glow: [], light: [] }
  private readonly stack: Matrix4[] = []

  private add(bucket: Bucket, geometry: BufferGeometry, position?: Triple, rotation?: Triple) {
    if (position) {
      geometry.applyMatrix4(
        new Matrix4().compose(
          new Vector3(...position),
          new Quaternion().setFromEuler(new Euler(...(rotation ?? [0, 0, 0]))),
          new Vector3(1, 1, 1),
        ),
      )
    }
    for (let i = this.stack.length - 1; i >= 0; i -= 1) geometry.applyMatrix4(this.stack[i])
    this.parts[bucket].push(geometry)
  }

  /** 中で置く部品を、まとめて (x, z) へ移し Y 回転・拡大する */
  at(x: number, z: number, rotationY: number, build: () => void, y = 0, scale = 1) {
    this.stack.push(
      new Matrix4().compose(
        new Vector3(x, y, z),
        new Quaternion().setFromEuler(new Euler(0, rotationY, 0)),
        new Vector3(scale, scale, scale),
      ),
    )
    build()
    this.stack.pop()
  }

  box(size: Triple, position: Triple, value: string, finish: Finish = 'matte', rotation?: Triple) {
    if (rotation) this.add(finish, staticBox(size, [0, 0, 0], value), position, rotation)
    else this.add(finish, staticBox(size, position, value))
  }

  cylinder(
    top: number,
    bottom: number,
    height: number,
    position: Triple,
    value: string,
    finish: Finish = 'matte',
    rotation?: Triple,
    segments = 14,
  ) {
    this.add(finish, paint(new CylinderGeometry(top, bottom, height, segments), value), position, rotation)
  }

  /** squash で縦の比率、cap で上から見えている割合（0.5 = 半球） */
  sphere(radius: number, position: Triple, value: string, finish: Finish = 'matte', squash = 1, cap = 1) {
    const geometry = new SphereGeometry(radius, 18, 12, 0, Math.PI * 2, 0, Math.PI * cap)
    geometry.scale(1, squash, 1)
    this.add(finish, paint(geometry, value), position)
  }

  torus(radius: number, tube: number, position: Triple, value: string, finish: Finish = 'matte', rotation?: Triple, arc = Math.PI * 2) {
    this.add(finish, paint(new TorusGeometry(radius, tube, 8, 30, arc), value), position, rotation)
  }

  /** 2 点を結ぶ棒 */
  rod(from: Triple, to: Triple, radius: number, value: string, finish: Finish = 'metal') {
    const a = new Vector3(...from)
    const direction = new Vector3(...to).sub(a)
    const length = direction.length()
    const geometry = paint(new CylinderGeometry(radius, radius, length, 8), value)
    geometry.translate(0, length / 2, 0)
    geometry.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), direction.normalize()))
    geometry.translate(a.x, a.y, a.z)
    this.add(finish, geometry)
  }

  /** 床に落ちる光（点光源の代わり）。strength は明るさ */
  pool(width: number, depth: number, position: Triple, value: string, strength = 0.4, rotation: Triple = [-Math.PI / 2, 0, 0]) {
    this.add('light', paint(new PlaneGeometry(width, depth), value, strength), position, rotation)
  }

  /** 上から下へ消えていく光の筋 */
  beam(radius: number, height: number, top: Triple, value: string, strength: number, rotation?: Triple) {
    const geometry = paint(new ConeGeometry(radius, height, 18, 1, true), value, strength)
    const position = geometry.getAttribute('position')
    const colors = geometry.getAttribute('color')
    const uv = geometry.getAttribute('uv')
    for (let i = 0; i < position.count; i += 1) {
      uv.setXY(i, 0.5, 0.5)
      if (position.getY(i) < 0) colors.setXYZ(i, 0, 0, 0)
    }
    geometry.translate(0, -height / 2, 0)
    this.add('light', geometry, top, rotation)
  }

  build() {
    const merge = (parts: BufferGeometry[]) => (parts.length ? mergeStatic(parts) : null)
    return {
      matte: merge(this.parts.matte),
      metal: merge(this.parts.metal),
      glow: merge(this.parts.glow),
      light: merge(this.parts.light),
    }
  }
}

/** build はコンポーネントの外で定義した関数を渡す（毎回作り直さないため） */
export function KitModel({ build, castShadow = true }: { build: (kit: ModelKit) => void; castShadow?: boolean }) {
  const { matte, metal, glow, light } = useMemo(() => {
    const kit = new ModelKit()
    build(kit)
    return kit.build()
  }, [build])
  useEffect(
    () => () => [matte, metal, glow, light].forEach((geometry) => geometry?.dispose()),
    [matte, metal, glow, light],
  )
  return (
    <group>
      {matte ? (
        <mesh geometry={matte} castShadow={castShadow} receiveShadow>
          <meshStandardMaterial vertexColors map={getPlasterTexture()} roughness={0.8} />
        </mesh>
      ) : null}
      {metal ? (
        <mesh geometry={metal} castShadow={castShadow} receiveShadow>
          <meshStandardMaterial vertexColors roughness={0.32} metalness={0.35} />
        </mesh>
      ) : null}
      {glow ? (
        <mesh geometry={glow}>
          <meshBasicMaterial vertexColors toneMapped={false} />
        </mesh>
      ) : null}
      {light ? (
        <mesh geometry={light} renderOrder={1}>
          <meshBasicMaterial
            vertexColors
            map={getGlowPoolTexture()}
            transparent
            blending={AdditiveBlending}
            depthWrite={false}
            fog={false}
          />
        </mesh>
      ) : null}
    </group>
  )
}
