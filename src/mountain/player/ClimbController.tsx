import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { Group, Vector3 } from 'three'
import { applyVRMLocomotion } from '../../avatar/VRMLocomotion'
import { useKeyboardControls } from '../../avatar/useKeyboardControls'
import { useVRMModel } from '../../avatar/useVRMModel'
import { MeebitSilhouette } from '../../avatar/MeebitSilhouette'
import { VRM_WORLD_SCALE } from '../../game/gameConfig'
import { PLAYER_AVOID_ID, removeNpcPosition, reportNpcPosition } from '../../npc/npcAvoidance'
import { usePlayerStore } from '../../stores/playerStore'
import { playSfx } from '../../ui/sfx'
import { MOUNTAIN, getMountainRuntime } from '../config'
import { hasSupportBelow, isAtGoal, resolveHorizontal, resolveVertical, resetBodyToStageStart, type PlayerBody } from '../collisions'
import { useMountainControlsStore } from '../controlsStore'
import { useMountainStore } from '../store'
import { getClimbTheme } from '../climbTheme'
import { getJellyOffset, hitJelly } from '../jelly/jellyImpact'
import { getSharedTimeOfDay } from '../../park/outdoorTimeOfDay'
import { applyPopcornArmPose, placePopcornAtHand } from '../../world/popcorn/usePopcornCarry'

const cameraPos = new Vector3()
const cameraTarget = new Vector3()
/** 崖から落ちたときの演出 */
const FALL = {
  /** 最後に立っていた高さから、これだけ下で足場がなければ「奈落へ落ちた」 */
  triggerDrop: 1.2,
  /** 落ちていく姿を見せる時間 → 暗転 → スタートへ */
  blackoutAtSec: 0.95,
  respawnAtSec: 1.35,
  /** カメラは落ちた場所で止め、少し上がって真下をのぞき込む */
  camRise: 5.5,
  camPullBack: 4.5,
  tumbleSpeed: 5.5,
}

const fallCamPos = new Vector3()
const fallDir = new Vector3()

const isJelly = getClimbTheme().id === 'neon'

/** 8th Street / パークと同系統の足踏み間隔 */
const WALK_STEP_INTERVAL_SEC = 0.34
const DASH_STEP_INTERVAL_SEC = 0.25

export function ClimbController({ enabled }: { enabled: boolean }) {
  const groupRef = useRef<Group>(null)
  const lanternRef = useRef<Group>(null)
  const meebitNumber = usePlayerStore((state) => state.meebitNumber)
  const terrainVersion = useMountainStore((state) => state.terrainVersion)
  const start = getMountainRuntime().start
  const bodyRef = useRef<PlayerBody>({
    x: start.x,
    y: start.y,
    z: start.z,
    vx: 0,
    vy: 0,
    vz: 0,
    onGround: true,
  })
  const facingYRef = useRef(Math.PI)
  const keys = useKeyboardControls()
  const jumpLatchRef = useRef(false)
  const localTimeRef = useRef(0)
  const footstepTimerRef = useRef(0)
  const lastGroundYRef = useRef(start.y)
  /** 落下演出中の経過秒（null = 通常） */
  const fallTimeRef = useRef<number | null>(null)
  const fallCamRef = useRef(new Vector3())
  const { vrmRef, vrmScene, update } = useVRMModel(meebitNumber, true, 0, true, true)

  useEffect(() => {
    if (!enabled) return
    const body = bodyRef.current
    resetBodyToStageStart(body)
    facingYRef.current = Math.PI
    footstepTimerRef.current = 0
    lastGroundYRef.current = body.y
    fallTimeRef.current = null
    useMountainStore.getState().setFallBlackout(false)
    if (groupRef.current) {
      groupRef.current.position.set(body.x, body.y, body.z)
      groupRef.current.rotation.y = facingYRef.current
    }
  }, [enabled, terrainVersion])

  useEffect(() => () => removeNpcPosition(PLAYER_AVOID_ID), [])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    localTimeRef.current += dt
    useMountainStore.getState().tickElapsed(dt)

    if (!enabled) return

    const body = bodyRef.current
    // 登山道の NPC がプレイヤーをよけられるように
    reportNpcPosition(PLAYER_AVOID_ID, body.x, body.z)

    // ---- 崖から落ちた：カメラはその場に残して落ちていく姿を見せ、暗転してスタートへ ----
    if (fallTimeRef.current !== null) {
      const t = (fallTimeRef.current += dt)
      body.vx *= Math.exp(-dt * 1.5)
      body.vz *= Math.exp(-dt * 1.5)
      body.vy -= MOUNTAIN.gravity * dt
      body.x += body.vx * dt
      body.y += body.vy * dt
      body.z += body.vz * dt
      const group = groupRef.current
      if (group) {
        group.position.set(body.x, body.y, body.z)
        group.rotation.x += FALL.tumbleSpeed * dt
      }
      applyVRMLocomotion(vrmRef.current, {
        elapsedTime: localTimeRef.current,
        isMoving: false,
        isRunning: false,
        isAirborne: true,
        verticalVelocity: body.vy,
        idleOffset: 0.15,
        walkPhaseOffset: 0.2,
      })
      const lanternNow = lanternRef.current
      if (lanternNow) applyPopcornArmPose(vrmRef.current, 1)
      update(dt)
      if (lanternNow) placePopcornAtHand(vrmRef.current, group ?? null, lanternNow)

      state.camera.position.lerp(fallCamRef.current, 1 - Math.exp(-dt * 4))
      cameraTarget.set(body.x, body.y + 0.6, body.z)
      state.camera.lookAt(cameraTarget)

      if (t >= FALL.blackoutAtSec) useMountainStore.getState().setFallBlackout(true)
      if (t >= FALL.respawnAtSec) {
        fallTimeRef.current = null
        resetBodyToStageStart(body)
        lastGroundYRef.current = body.y
        facingYRef.current = Math.PI
        if (group) {
          group.rotation.set(0, Math.PI, 0)
          group.position.set(body.x, body.y, body.z)
        }
        // カメラは暗転中にいつもの位置へ戻しておく
        state.camera.position.set(
          body.x * MOUNTAIN.camXFollow,
          body.y + MOUNTAIN.camHeight,
          body.z + MOUNTAIN.camBack,
        )
        cameraTarget.set(body.x * MOUNTAIN.camXFollow, body.y + 1.25, body.z - MOUNTAIN.camLookAhead)
        state.camera.lookAt(cameraTarget)
        window.setTimeout(() => useMountainStore.getState().setFallBlackout(false), 120)
      }
      return
    }

    const controls = useMountainControlsStore.getState()
    const keyboard = keys.current
    const phase = useMountainStore.getState().phase

    let inputX = 0
    let inputZ = 0
    if (keyboard.left) inputX -= 1
    if (keyboard.right) inputX += 1
    if (keyboard.forward) inputZ -= 1
    if (keyboard.backward) inputZ += 1

    if (controls.joystickActive) {
      inputX = controls.joystickX
      inputZ = controls.joystickY
    }

    const inputLen = Math.hypot(inputX, inputZ)
    if (inputLen > 1) {
      inputX /= inputLen
      inputZ /= inputLen
    }

    const dashFromStick =
      controls.joystickActive && controls.joystickMagnitude >= MOUNTAIN.dashOuterThreshold
    const dashing = keyboard.run || controls.dashHeld || dashFromStick
    const speed = MOUNTAIN.moveSpeed * (dashing ? MOUNTAIN.dashMultiplier : 1)
    const moving = inputLen > 0.08

    body.vx = inputX * speed
    body.vz = inputZ * speed

    if (moving) {
      facingYRef.current = Math.atan2(inputX, inputZ)
    }

    const wantJump = controls.jumpPressed || controls.consumeJumpPress()
    if (wantJump && body.onGround && !jumpLatchRef.current) {
      body.vy = MOUNTAIN.jumpSpeed
      body.onGround = false
      jumpLatchRef.current = true
      useMountainControlsStore.getState().setJumpPressed(false)
      if (phase === 'playing') {
        playSfx('climbJump')
      }
    }
    if (!controls.jumpPressed) {
      jumpLatchRef.current = false
    }

    body.x += body.vx * dt
    body.z += body.vz * dt
    resolveHorizontal(body)
    const wasAirborne = !body.onGround
    const fallSpeed = -body.vy
    resolveVertical(body, dt)
    // ゼリーの揺れ（見た目だけ）
    if (isJelly && wasAirborne && body.onGround) hitJelly(body.x, body.z, fallSpeed)

    if (body.onGround) {
      lastGroundYRef.current = body.y
    } else if (
      body.vy < 0 &&
      (body.y < MOUNTAIN.fallY || (body.y < lastGroundYRef.current - FALL.triggerDrop && !hasSupportBelow(body)))
    ) {
      // 奈落へ：カメラはいまの位置から少し上・後ろへ引いて止める
      fallTimeRef.current = 0
      // 落ちていく向きの反対側・上から見下ろす（後ろ向きに落ちても画面から消えない）
      fallDir.set(body.vx, 0, body.vz)
      if (fallDir.lengthSq() < 0.01) fallDir.set(body.x - state.camera.position.x, 0, body.z - state.camera.position.z)
      fallDir.normalize()
      fallCamPos.set(body.x, lastGroundYRef.current, body.z)
      fallCamPos.addScaledVector(fallDir, -FALL.camPullBack)
      fallCamPos.y += FALL.camRise
      fallCamRef.current.copy(fallCamPos)
      if (phase === 'playing') playSfx('climbFall')
      return
    }

    useMountainStore.getState().reportHeight(body.y)

    if (isAtGoal(body) && useMountainStore.getState().phase === 'playing') {
      useMountainStore.getState().clearStage()
    }

    // 地上を歩いているときだけ歩行／ダッシュ音
    if (phase === 'playing' && moving && body.onGround) {
      const interval = dashing ? DASH_STEP_INTERVAL_SEC : WALK_STEP_INTERVAL_SEC
      footstepTimerRef.current += dt
      if (footstepTimerRef.current >= interval) {
        footstepTimerRef.current -= interval
        playSfx('footstep')
      }
    } else {
      footstepTimerRef.current = 0
    }

    const group = groupRef.current
    if (group) {
      const sink = isJelly && body.onGround ? getJellyOffset(body.x, body.z) : 0
      group.position.set(body.x, body.y + sink, body.z)
      group.rotation.y = facingYRef.current
    }

    applyVRMLocomotion(vrmRef.current, {
      elapsedTime: localTimeRef.current,
      isMoving: moving && body.onGround,
      isRunning: dashing && moving && body.onGround,
      isAirborne: !body.onGround,
      verticalVelocity: body.vy,
      idleOffset: 0.15,
      walkPhaseOffset: 0.2,
    })
    // 夜はランタンを左手に持つ（缶・ポップコーンと同じ腕の形。ジャンプ中もそのまま）
    const lantern = lanternRef.current
    if (lantern) applyPopcornArmPose(vrmRef.current, 1)
    update(dt)
    if (lantern) placePopcornAtHand(vrmRef.current, group ?? null, lantern)

    const fx = MOUNTAIN.camXFollow
    // カメラ・注視点ともプレイヤー X を同比率で追従 → 画面中央にアバター
    cameraPos.set(body.x * fx, body.y + MOUNTAIN.camHeight, body.z + MOUNTAIN.camBack)
    cameraTarget.set(body.x * fx, body.y + 1.25, body.z - MOUNTAIN.camLookAhead)
    state.camera.position.lerp(cameraPos, 1 - Math.exp(-dt * 5))
    state.camera.lookAt(cameraTarget)
  })

  const spawn = getMountainRuntime().start
  // 夜の Mt. Meeb は、手もとのランタンでまわりの足場を照らす
  const handLantern = getClimbTheme().id === 'meeb' && getSharedTimeOfDay() === 'night'

  return (
    <group ref={groupRef} position={[spawn.x, spawn.y, spawn.z]}>
      {vrmScene ? (
        <primitive object={vrmScene} scale={VRM_WORLD_SCALE} />
      ) : (
        <group position={[0, 0.05, 0]}>
          <MeebitSilhouette />
        </group>
      )}
      {handLantern ? <HandLantern ref={lanternRef} /> : null}
    </group>
  )
}

/** 手に持つ小さなランタン（原点 = 握るところ） */
function HandLantern({ ref }: { ref: React.Ref<Group> }) {
  return (
    <group ref={ref}>
      {/* 持ち手（握りこぶしの中） */}
      <mesh position={[0, 0.02, 0]}>
        <boxGeometry args={[0.03, 0.08, 0.03]} />
        <meshStandardMaterial color="#2a1f18" roughness={0.8} />
      </mesh>
      {/* 屋根 */}
      <mesh position={[0, -0.03, 0]}>
        <boxGeometry args={[0.15, 0.035, 0.15]} />
        <meshStandardMaterial color="#2a1f18" roughness={0.8} />
      </mesh>
      {/* 灯り */}
      <mesh position={[0, -0.12, 0]}>
        <boxGeometry args={[0.12, 0.14, 0.12]} />
        <meshStandardMaterial color="#ffe2a8" emissive="#ffb85a" emissiveIntensity={2.4} roughness={0.5} />
      </mesh>
      {/* 底 */}
      <mesh position={[0, -0.205, 0]}>
        <boxGeometry args={[0.15, 0.03, 0.15]} />
        <meshStandardMaterial color="#2a1f18" roughness={0.8} />
      </mesh>
      <pointLight position={[0, -0.12, 0.05]} color="#ffd6a0" intensity={7} distance={8} decay={1.5} />
    </group>
  )
}

/** Space = ジャンプ（Shift ダッシュは useKeyboardControls の run） */
export function useMountainKeyboardBridge() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === 'Space') {
        event.preventDefault()
        useMountainControlsStore.getState().setJumpPressed(true)
      }
    }
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space') {
        useMountainControlsStore.getState().setJumpPressed(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [])
}
