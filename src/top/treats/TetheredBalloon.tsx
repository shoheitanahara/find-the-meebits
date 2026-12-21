import { createPortal, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { BufferAttribute, BufferGeometry, Line, LineBasicMaterial, Quaternion, Vector3, type Group } from 'three'
import { BalloonMesh } from './TreatProps'
import type { BalloonColorId } from './treatConfig'
import { useTreatCarryStore } from './treatCarryStore'

/**
 * 手に結んだ風船。ひもを 1 本ずつ物理計算せず、
 *  - 風船は「手の真上（ひもの長さ）＋風」へバネで引かれ、減衰でゆっくり落ち着く
 *  - 手からひもの長さ以上は離れない（距離だけ拘束）
 *  - ひもは手 → 風船の 2 次ベジェ（たるみは余りの長さぶん）
 * 歩くと後ろへたなびき、止まるとふわっと戻る。
 * 揺れは体の外側（風船を持つ左手の側）だけ。体の中心から一定より内側には入らない。
 */
const SPRING = 11
const DAMPING = 2.6
const STRING_POINTS = 12

const UP = new Vector3(0, 1, 0)
const anchor = new Vector3()
const target = new Vector3()
const offset = new Vector3()
const dir = new Vector3()
const control = new Vector3()
const point = new Vector3()
const spin = new Quaternion()
const ORIGIN = new Vector3()
const bodyCenter = new Vector3()
const outward = new Vector3()
const along = new Vector3()

/** 風船の中心を、体の中心からこの距離（外向き）より内側に入れない */
const MIN_OUTWARD = 0.5

/** プレイヤーの風船の今の位置（手放したときに、そこから昇らせる） */
export const playerBalloonWorld = { position: new Vector3(), valid: false }

const stringMaterial = new LineBasicMaterial({ color: '#f2efe8', transparent: true, opacity: 0.85 })

/** ひも（点を毎フレーム書き換える折れ線） */
function useStringLine() {
  return useMemo(() => {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(STRING_POINTS * 3), 3))
    const line = new Line(geometry, stringMaterial)
    line.frustumCulled = false
    return line
  }, [])
}

function writeString(geometry: BufferGeometry, from: Vector3, to: Vector3, sag: number) {
  control.copy(from).lerp(to, 0.5)
  control.y -= sag
  const attr = geometry.getAttribute('position') as BufferAttribute
  for (let i = 0; i < STRING_POINTS; i += 1) {
    const t = i / (STRING_POINTS - 1)
    const a = (1 - t) * (1 - t)
    const b = 2 * (1 - t) * t
    const c = t * t
    point.set(
      from.x * a + control.x * b + to.x * c,
      from.y * a + control.y * b + to.y * c,
      from.z * a + control.z * b + to.z * c,
    )
    attr.setXYZ(i, point.x, point.y, point.z)
  }
  attr.needsUpdate = true
  geometry.computeBoundingSphere()
}

export function TetheredBalloon({
  colorId,
  getAnchor,
  getBody,
  length = 1.05,
  seed = 0,
  trackPlayer = false,
}: {
  colorId: BalloonColorId
  /** 結び目（手首）のワールド位置を out に書く。書けなければ false（非表示） */
  getAnchor: (out: Vector3) => boolean
  /** 体の中心（足もと）と、外向き（持つ手の側）の水平な単位ベクトルを書く */
  getBody: (center: Vector3, outward: Vector3) => void
  length?: number
  seed?: number
  /** プレイヤーの風船なら位置を playerBalloonWorld に共有する */
  trackPlayer?: boolean
}) {
  const ballRef = useRef<Group>(null)
  const line = useStringLine()
  const geometry = line.geometry
  // ワールド座標で動かすので、どこに置かれてもシーン直下に描く
  const scene = useThree((state) => state.scene)
  const sim = useRef({ p: new Vector3(), v: new Vector3(), ready: false })

  useEffect(() => () => {
    if (trackPlayer) playerBalloonWorld.valid = false
  }, [trackPlayer])

  useFrame(({ clock }, delta) => {
    const ball = ballRef.current
    if (!ball) return
    const ok = getAnchor(anchor)
    ball.visible = ok
    line.visible = ok
    if (trackPlayer) playerBalloonWorld.valid = ok
    if (!ok) {
      sim.current.ready = false
      return
    }
    const dt = Math.min(delta, 0.05)
    const { p, v } = sim.current
    if (!sim.current.ready) {
      p.copy(anchor).add(offset.set(0.1, length, -0.1))
      v.set(0, 0, 0)
      sim.current.ready = true
    }
    const t = clock.elapsedTime + seed
    getBody(bodyCenter, outward)
    // 前後の向き（外向きに直交する水平方向）
    along.set(-outward.z, 0, outward.x)
    // 外へ 0.3〜0.55m（内側へは振れない）＋前後に少し
    const out = 0.3 + 0.25 * (0.5 + 0.5 * Math.sin(t * 0.7)) + 0.05 * (0.5 + 0.5 * Math.sin(t * 1.9))
    const fore = Math.cos(t * 0.55) * 0.12
    target.set(
      anchor.x + outward.x * out + along.x * fore,
      anchor.y + length * 0.96,
      anchor.z + outward.z * out + along.z * fore,
    )
    // バネ＋減衰（半陰的オイラー）
    v.addScaledVector(offset.copy(target).sub(p), SPRING * dt)
    v.multiplyScalar(Math.exp(-DAMPING * dt))
    p.addScaledVector(v, dt)

    // ひもの長さで拘束（外向きの速度は消す）
    offset.copy(p).sub(anchor)
    const dist = offset.length()
    if (dist > length) {
      offset.multiplyScalar(1 / dist)
      p.copy(anchor).addScaledVector(offset, length)
      const outward = v.dot(offset)
      if (outward > 0) v.addScaledVector(offset, -outward)
    }

    // 体の外側に保つ（水平方向で、体の中心から外向きに MIN_OUTWARD 以上）
    const side = (p.x - bodyCenter.x) * outward.x + (p.z - bodyCenter.z) * outward.z
    if (side < MIN_OUTWARD) {
      const push = MIN_OUTWARD - side
      p.x += outward.x * push
      p.z += outward.z * push
      const inward = v.x * outward.x + v.z * outward.z
      if (inward < 0) {
        v.x -= outward.x * inward
        v.z -= outward.z * inward
      }
    }

    // 風船はひもの向きへ傾き、ゆっくり回る
    dir.copy(p).sub(anchor).normalize()
    ball.position.copy(p)
    ball.quaternion.setFromUnitVectors(UP, dir)
    spin.setFromAxisAngle(UP, Math.sin(t * 0.4) * 0.9)
    ball.quaternion.multiply(spin)

    const slack = Math.max(0, length - Math.min(dist, length))
    writeString(geometry, anchor, p, 0.04 + slack * 0.6)
    if (trackPlayer) playerBalloonWorld.position.copy(p)
  })

  return createPortal(
    <>
      <group ref={ballRef} visible={false}>
        <BalloonMesh colorId={colorId} />
      </group>
      <primitive object={line} visible={false} />
    </>,
    scene,
  )
}

type Released = { id: number; colorId: BalloonColorId; start: Vector3; born: number }

const RELEASE_LIFE = 9

/** 手放した風船: 空へ昇りながら風に流され、遠くで小さくなって消える */
export function ReleasedBalloons() {
  const releasedCount = useTreatCarryStore((state) => state.releasedCount)
  const [items, setItems] = useState<Released[]>([])
  const clockRef = useRef(0)

  useEffect(() => {
    if (releasedCount === 0) return
    const colorId = useTreatCarryStore.getState().releasedColor
    if (!colorId || !playerBalloonWorld.valid) return
    const start = playerBalloonWorld.position.clone()
    setItems((list) => [...list.slice(-3), { id: releasedCount, colorId, start, born: clockRef.current }])
  }, [releasedCount])

  useFrame(({ clock }) => {
    clockRef.current = clock.elapsedTime
  })

  return (
    <>
      {items.map((item) => (
        <FlyingBalloon
          key={item.id}
          item={item}
          onDone={() => setItems((list) => list.filter((x) => x.id !== item.id))}
        />
      ))}
    </>
  )
}

function FlyingBalloon({ item, onDone }: { item: Released; onDone: () => void }) {
  const groupRef = useRef<Group>(null)
  const line = useStringLine()
  const geometry = line.geometry
  const doneRef = useRef(false)
  const tail = useMemo(() => new Vector3(), [])

  useFrame(({ clock }) => {
    const group = groupRef.current
    if (!group) return
    const age = clock.elapsedTime - item.born
    if (age > RELEASE_LIFE) {
      if (!doneRef.current) {
        doneRef.current = true
        onDone()
      }
      group.visible = false
      return
    }
    // 上昇はだんだん速く（0.7 → 2.2 m/s）、横は風でゆらゆら
    const rise = 0.7 * age + 0.08 * age * age
    const swayX = Math.sin(age * 1.3 + item.id) * 0.35 + age * 0.35
    const swayZ = Math.cos(age * 0.9 + item.id) * 0.25 - age * 0.25
    group.position.set(item.start.x + swayX, item.start.y + rise, item.start.z + swayZ)
    group.rotation.set(Math.sin(age * 1.6) * 0.18, age * 0.6, Math.cos(age * 1.4) * 0.18)
    const fade = age > RELEASE_LIFE - 2 ? Math.max(0.01, (RELEASE_LIFE - age) / 2) : 1
    group.scale.setScalar(fade)
    // ひもは真下へ少し揺れながら垂れる
    tail.set(Math.sin(age * 2.2) * 0.12, -0.95, Math.cos(age * 1.8) * 0.1)
    writeString(geometry, tail, ORIGIN, -0.05)
  })

  return (
    <group ref={groupRef} position={item.start}>
      <BalloonMesh colorId={item.colorId} />
      <primitive object={line} />
    </group>
  )
}
