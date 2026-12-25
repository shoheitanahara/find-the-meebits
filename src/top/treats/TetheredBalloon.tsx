import { createPortal, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { MathUtils, Quaternion, Vector3, type Group } from 'three'
import { BalloonMesh } from './TreatProps'
import { balloonQuaternion, createBalloonSim, stepBalloon } from './balloonPhysics'
import { useBalloonString, writeBalloonString } from './balloonString'
import type { BalloonColorId } from './treatConfig'
import { useTreatCarryStore } from './treatCarryStore'

const anchor = new Vector3()
const bodyCenter = new Vector3()
const outward = new Vector3()
const tail = new Vector3()

/** プレイヤーの風船の今の状態（手放したときに、その位置・勢い・傾きのまま昇らせる） */
export const playerBalloonWorld = {
  position: new Vector3(),
  velocity: new Vector3(),
  quaternion: new Quaternion(),
  /** 手の中の結び目 */
  hand: new Vector3(),
  valid: false,
}

type TetheredBalloonProps = {
  colorId: BalloonColorId
  /** 結び目（手首）のワールド位置を out に書く。書けなければ false（非表示） */
  getAnchor: (out: Vector3) => boolean
  /** 体の中心（足もと）と、外向き（持つ手の側）の水平な単位ベクトルを書く */
  getBody: (center: Vector3, outward: Vector3) => void
  length?: number
  seed?: number
  /** プレイヤーの風船なら状態を playerBalloonWorld に共有する */
  trackPlayer?: boolean
}

/**
 * 手に結んだ風船（動きは balloonPhysics、ひもは balloonString）。
 * useFrame は登録順に動くので、持ち主のポーズ更新より後に回るよう 1 回遅らせて取り付ける
 * （先に回ると、ひもの端が 1 フレーム前の手の位置に残って手から離れて見える）。
 */
export function TetheredBalloon(props: TetheredBalloonProps) {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  return mounted ? <TetheredBalloonBody {...props} /> : null
}

function TetheredBalloonBody({
  colorId,
  getAnchor,
  getBody,
  length = 1.05,
  seed = 0,
  trackPlayer = false,
}: TetheredBalloonProps) {
  const ballRef = useRef<Group>(null)
  const line = useBalloonString()
  // ワールド座標で動かすので、どこに置かれてもシーン直下に描く
  const scene = useThree((state) => state.scene)
  const sim = useMemo(createBalloonSim, [])

  useEffect(() => () => {
    if (trackPlayer) playerBalloonWorld.valid = false
  }, [trackPlayer])

  useFrame(({ clock, camera, size }, delta) => {
    const ball = ballRef.current
    if (!ball) return
    const ok = getAnchor(anchor)
    ball.visible = ok
    line.visible = ok
    if (trackPlayer) playerBalloonWorld.valid = ok
    if (!ok) {
      sim.ready = false
      return
    }
    getBody(bodyCenter, outward)
    stepBalloon(sim, anchor, bodyCenter, outward, length, clock.elapsedTime + seed * 3, delta)

    ball.position.copy(sim.p)
    balloonQuaternion(sim, ball.quaternion)
    // こぶしの下に余ったひもが、動きと逆へ少し流れる
    tail.set(
      MathUtils.clamp(-sim.v.x * 0.02, -0.08, 0.08),
      -0.15,
      MathUtils.clamp(-sim.v.z * 0.02, -0.08, 0.08),
    )
    writeBalloonString(line, camera, size.height, anchor, sim.slack, sim.p, tail)

    if (trackPlayer) {
      playerBalloonWorld.position.copy(sim.p)
      playerBalloonWorld.velocity.copy(sim.v)
      playerBalloonWorld.quaternion.copy(ball.quaternion)
      playerBalloonWorld.hand.copy(anchor)
    }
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

type Released = {
  id: number
  colorId: BalloonColorId
  start: Vector3
  velocity: Vector3
  quaternion: Quaternion
  hand: Vector3
}

const RELEASE_LIFE = 9

/** 手放した風船: 空へ昇りながら風に流され、遠くで小さくなって消える */
export function ReleasedBalloons() {
  const [items, setItems] = useState<Released[]>([])

  // store の変化をその場で受け取る（描画を待つと、手の風船が先に外れて位置が分からなくなる）
  useEffect(() => useTreatCarryStore.subscribe((state, prev) => {
    if (state.releasedCount === prev.releasedCount) return
    const colorId = state.releasedColor
    if (!colorId || !playerBalloonWorld.valid) return
    const item: Released = {
      id: state.releasedCount,
      colorId,
      start: playerBalloonWorld.position.clone(),
      velocity: playerBalloonWorld.velocity.clone(),
      quaternion: playerBalloonWorld.quaternion.clone(),
      hand: playerBalloonWorld.hand.clone(),
    }
    setItems((list) => [...list.slice(-3), item])
  }), [])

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

const sway = new Quaternion()
const swayAxis = new Vector3()
const down = new Vector3()
const stringEnd = new Vector3()
const stringMid = new Vector3()
const NO_TAIL = new Vector3()

function FlyingBalloon({ item, onDone }: { item: Released; onDone: () => void }) {
  const groupRef = useRef<Group>(null)
  const line = useBalloonString()
  const ageRef = useRef(0)
  const doneRef = useRef(false)

  useFrame(({ camera, size }, delta) => {
    const group = groupRef.current
    if (!group) return
    ageRef.current += Math.min(delta, 0.1)
    const age = ageRef.current
    if (age > RELEASE_LIFE) {
      if (!doneRef.current) {
        doneRef.current = true
        onDone()
      }
      group.visible = false
      line.visible = false
      return
    }
    // 手を離れた勢いは空気で抜け、そのあとは一定に近い速さで昇りながら風に流される
    const ease = MathUtils.smoothstep(age, 0, 1.6)
    const glide = (1 - Math.exp(-1.5 * age)) / 1.5
    const rise = 1.35 * (age - (1 - Math.exp(-1.8 * age)) / 1.8) + 0.04 * age * age
    group.position.set(
      item.start.x + item.velocity.x * glide + (Math.sin(age * 1.3 + item.id) * 0.3 + age * 0.35) * ease,
      item.start.y + item.velocity.y * glide + rise,
      item.start.z + item.velocity.z * glide + (Math.cos(age * 0.9 + item.id) * 0.22 - age * 0.25) * ease,
    )
    swayAxis.set(Math.sin(age * 1.6) * 0.16, 0, Math.cos(age * 1.4) * 0.16)
    const tilt = swayAxis.length()
    sway.setFromAxisAngle(swayAxis.multiplyScalar(1 / Math.max(tilt, 1e-4)), tilt)
    group.quaternion.copy(item.quaternion).slerp(sway, ease)
    const fade = age > RELEASE_LIFE - 2 ? Math.max(0.01, (RELEASE_LIFE - age) / 2) : 1
    group.scale.setScalar(fade)

    // ひもは手を離れた形から、真下へゆれながら垂れる形へ
    const hang = 1 - Math.exp(-3 * age)
    down.copy(item.hand).sub(item.start)
    stringEnd.set(Math.sin(age * 2.2) * 0.14, -1.05, Math.cos(age * 1.8) * 0.12)
    stringEnd.lerpVectors(down, stringEnd, hang).multiplyScalar(fade)
    stringMid.copy(stringEnd).multiplyScalar(0.5)
    stringMid.x += Math.sin(age * 2.2 + 1.4) * 0.06 * hang * fade
    stringMid.z += Math.cos(age * 1.8 + 1.4) * 0.05 * hang * fade
    stringEnd.add(group.position)
    stringMid.add(group.position)
    writeBalloonString(line, camera, size.height, stringEnd, stringMid, group.position, NO_TAIL)
  })

  return (
    <>
      <group ref={groupRef} position={item.start} quaternion={item.quaternion}>
        <BalloonMesh colorId={item.colorId} />
      </group>
      <primitive object={line} />
    </>
  )
}
