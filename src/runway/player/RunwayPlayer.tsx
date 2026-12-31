import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Group, MathUtils, Vector2, Vector3 } from 'three'
import { applyVRMLocomotion, applyVRMSitPose, getAudienceBreathParams } from '../../avatar/VRMLocomotion'
import { useKeyboardControls } from '../../avatar/useKeyboardControls'
import { useVRMModel } from '../../avatar/useVRMModel'
import { MeebitSilhouette } from '../../avatar/MeebitSilhouette'
import { VRM_WORLD_SCALE } from '../../game/gameConfig'
import { usePlayerStore } from '../../stores/playerStore'
import { useTouchControlsStore } from '../../stores/touchControlsStore'
import { playSfx } from '../../ui/sfx'
import { resolveRunwayMovement } from '../collisions'
import { RUNWAY } from '../config'
import { useRunwayControlsStore } from '../controlsStore'
import { setRunwayPlayerWorld } from '../playerWorld'
import {
  findNearestEmptySeat,
  getRunwaySeatSlot,
  resolveRunwayStandUpPosition,
  RUNWAY_SEAT_Y,
} from '../runwaySeats'
import { useRunwayStore } from '../store'
import { RunwayContactShadow } from '../world/RunwayContactShadow'
import { createSitStandGuard } from '../../game/sitStandGuard'
import { PopcornBucket } from '../../world/popcorn/PopcornBucket'
import { CarriedTreats } from '../../top/treats/CarriedTreats'
import { usePopcornCarry } from '../../world/popcorn/usePopcornCarry'

const movement = new Vector2()
const cameraPosition = new Vector3()
const cameraTarget = new Vector3()
const WALK_STEP_INTERVAL_SEC = 0.25
/** 歩行サイクル（applyVRMLocomotion の isRunning 時 speed=12）と揃える */
const WALK_BOB_FREQUENCY = 10.5

/**
 * パークと同系統の 3rd person 歩行。
 * カメラ距離・高さは従来どおり、マウス／タッチで左右・後ろを見回せる。
 */
export function RunwayPlayer({ enabled }: { enabled: boolean }) {
  const { gl } = useThree()
  const groupRef = useRef<Group>(null)
  const xRef = useRef<number>(RUNWAY.playerStart.x)
  const zRef = useRef<number>(RUNWAY.playerStart.z)
  const rotationYRef = useRef<number>(RUNWAY.playerStart.rotationY)
  const lookYawRef = useRef(0)
  const lookPitchRef = useRef(0)
  const lockedRef = useRef(false)
  const localTimeRef = useRef(0)
  const footstepTimerRef = useRef(0)
  const keys = useKeyboardControls()
  const meebitNumber = usePlayerStore((state) => state.meebitNumber)
  const playerSeatIndex = useRunwayStore((state) => state.playerSeatIndex)
  const emptySeatIndices = useRunwayStore((state) => state.emptySeatIndices)
  const setNearestEmptySeatIndex = useRunwayStore((state) => state.setNearestEmptySeatIndex)
  const { vrmRef, vrmScene, update } = useVRMModel(meebitNumber, true, 0, true, true)
  const popcorn = usePopcornCarry()
  const prevSeatRef = useRef<number | null>(null)
  /** 座った直後の残り入力で立ち上がらないためのガード */
  const sitGuardRef = useRef(createSitStandGuard())
  const wasSittingRef = useRef(false)
  const breathParams = useMemo(() => getAudienceBreathParams(meebitNumber), [meebitNumber])

  useEffect(() => {
    if (prevSeatRef.current !== null && playerSeatIndex === null) {
      const stand = resolveRunwayStandUpPosition(prevSeatRef.current)
      if (stand) {
        xRef.current = stand.x
        zRef.current = stand.z
        rotationYRef.current = stand.rotationY
      }
    }
    prevSeatRef.current = playerSeatIndex
  }, [playerSeatIndex])

  useEffect(() => {
    if (!enabled && playerSeatIndex !== null) {
      useRunwayStore.getState().standUp()
    }
  }, [enabled, playerSeatIndex])

  useEffect(() => {
    if (!enabled) {
      lookYawRef.current = 0
      lookPitchRef.current = 0
      return
    }

    const onMouseMove = (event: MouseEvent) => {
      if (!lockedRef.current) return
      lookYawRef.current -= event.movementX * RUNWAY.mouseLookSensitivity
      lookPitchRef.current = MathUtils.clamp(
        lookPitchRef.current + event.movementY * RUNWAY.mouseLookSensitivity,
        -RUNWAY.orbitPitchMaxDown,
        RUNWAY.orbitPitchMaxUp,
      )
    }
    const onClick = () => {
      if (document.pointerLockElement !== gl.domElement) {
        void gl.domElement.requestPointerLock()
      }
    }
    const onPointerLockChange = () => {
      lockedRef.current = document.pointerLockElement === gl.domElement
    }

    window.addEventListener('mousemove', onMouseMove)
    gl.domElement.addEventListener('click', onClick)
    document.addEventListener('pointerlockchange', onPointerLockChange)

    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      gl.domElement.removeEventListener('click', onClick)
      document.removeEventListener('pointerlockchange', onPointerLockChange)
      if (document.pointerLockElement === gl.domElement) document.exitPointerLock()
      lockedRef.current = false
    }
  }, [enabled, gl])

  useFrame((state, delta) => {
    if (!enabled) return

    const dt = Math.min(delta, 0.05)
    localTimeRef.current += dt

    const isSitting = playerSeatIndex !== null
    const nowMs = performance.now()
    if (isSitting && !wasSittingRef.current) sitGuardRef.current.onSit(nowMs)
    wasSittingRef.current = isSitting

    const look = useRunwayControlsStore.getState().consumeLookDelta()
    if (look.lookDeltaX !== 0 || look.lookDeltaY !== 0) {
      const sens = RUNWAY.touchLookSensitivity
      lookYawRef.current -= look.lookDeltaX * sens
      lookPitchRef.current = MathUtils.clamp(
        lookPitchRef.current + look.lookDeltaY * sens,
        -RUNWAY.orbitPitchMaxDown,
        RUNWAY.orbitPitchMaxUp,
      )
    }

    const keyboard = keys.current
    const touch = useTouchControlsStore.getState()

    const wantsMove =
      keyboard.forward ||
      keyboard.backward ||
      keyboard.left ||
      keyboard.right ||
      touch.joystickActive

    // 座った直後（0.7秒以内）や、座ってから入力を一度も離していないときは立ち上がらない
    const canStandFromMove = isSitting && sitGuardRef.current.canStandFromMove(nowMs, wantsMove)
    if (canStandFromMove) {
      useRunwayStore.getState().standUp()
    }

    movement.set(0, 0)
    if (!isSitting || canStandFromMove) {
      if (keyboard.forward) movement.y -= 1
      if (keyboard.backward) movement.y += 1
      if (keyboard.left) movement.x -= 1
      if (keyboard.right) movement.x += 1
      if (touch.joystickActive) {
        movement.x = touch.joystickX
        movement.y = touch.joystickY
      }
      if (movement.lengthSq() > 1) movement.normalize()
    } else {
      useTouchControlsStore.getState().resetJoystick()
    }

    // 今フレームで立ち上がった場合も移動を許可
    const effectivelySitting = isSitting && !wantsMove
    const moving = !effectivelySitting && movement.lengthSq() > 0.01
    const lookYaw = lookYawRef.current
    // カメラが向いている水平方向に合わせて移動（W = 画面奥）
    const forwardX = -Math.sin(lookYaw)
    const forwardZ = -Math.cos(lookYaw)
    const rightX = Math.cos(lookYaw)
    const rightZ = -Math.sin(lookYaw)

    if (effectivelySitting) {
      const seat = getRunwaySeatSlot(playerSeatIndex)
      if (seat) {
        xRef.current = seat.x
        zRef.current = seat.z
        rotationYRef.current = seat.rotationY
      }
      setNearestEmptySeatIndex(null)
    } else if (moving) {
      const worldX = rightX * movement.x + forwardX * -movement.y
      const worldZ = rightZ * movement.x + forwardZ * -movement.y
      const nextX = xRef.current + worldX * RUNWAY.moveSpeed * dt
      const nextZ = zRef.current + worldZ * RUNWAY.moveSpeed * dt
      const resolved = resolveRunwayMovement(xRef.current, zRef.current, nextX, nextZ)
      xRef.current = resolved.x
      zRef.current = resolved.z
      rotationYRef.current = Math.atan2(worldX, worldZ)

      footstepTimerRef.current += dt
      if (footstepTimerRef.current >= WALK_STEP_INTERVAL_SEC) {
        footstepTimerRef.current -= WALK_STEP_INTERVAL_SEC
        playSfx('footstep')
      }

      const nearest = findNearestEmptySeat(xRef.current, zRef.current, emptySeatIndices)
      setNearestEmptySeatIndex(nearest)
    } else {
      footstepTimerRef.current = 0
      const nearest = findNearestEmptySeat(xRef.current, zRef.current, emptySeatIndices)
      setNearestEmptySeatIndex(nearest)
    }

    setRunwayPlayerWorld(xRef.current, zRef.current)

    const group = groupRef.current
    if (group) {
      const groundY = RUNWAY.playerGroundY
      group.position.set(xRef.current, effectivelySitting ? RUNWAY_SEAT_Y : groundY, zRef.current)
      group.rotation.y = rotationYRef.current
      if (!effectivelySitting) {
        group.position.y =
          groundY +
          (moving ? Math.abs(Math.sin(localTimeRef.current * WALK_BOB_FREQUENCY)) * 0.022 : 0)
      }
    }

    if (effectivelySitting) {
      applyVRMSitPose(vrmRef.current, {
        elapsedTime: localTimeRef.current,
        ...breathParams,
      })
    } else {
      applyVRMLocomotion(vrmRef.current, {
        elapsedTime: localTimeRef.current,
        isMoving: moving,
        isRunning: moving,
        idleOffset: 0.2,
        walkPhaseOffset: 0.15,
      })
    }
    popcorn.applyArm(vrmRef.current, dt)
    update(dt)
    popcorn.follow(vrmRef.current, groupRef.current)

    const pitch = lookPitchRef.current
    const flatDist = Math.hypot(RUNWAY.cameraFollow.x, RUNWAY.cameraFollow.z)
    const orbitDist = flatDist * Math.cos(pitch)
    const offsetX = Math.sin(lookYaw) * orbitDist
    const offsetZ = Math.cos(lookYaw) * orbitDist
    const offsetY = RUNWAY.cameraFollow.y + Math.sin(pitch) * flatDist

    // カメラを部屋に押し込めない。壁の裏まで回り込み、
    // 間に入った壁は CameraOcclusionFader が透かす（押し込めると向きが不自然になる）。
    const camX = xRef.current + offsetX
    const camZ = zRef.current + offsetZ
    cameraPosition.set(camX, offsetY, camZ)
    cameraTarget.set(xRef.current, RUNWAY.cameraLookY, zRef.current)
    state.camera.position.lerp(cameraPosition, 1 - Math.exp(-dt * 8))
    state.camera.lookAt(cameraTarget)
  })

  return (
    <group
      ref={groupRef}
      position={[RUNWAY.playerStart.x, RUNWAY.playerGroundY, RUNWAY.playerStart.z]}
      rotation={[0, RUNWAY.playerStart.rotationY, 0]}
    >
      {vrmScene ? (
        <primitive object={vrmScene} scale={VRM_WORLD_SCALE} />
      ) : (
        <group position={[0, 0.05, 0]}>
          <MeebitSilhouette />
        </group>
      )}
      {playerSeatIndex === null ? (
        <RunwayContactShadow
          width={1.3}
          depth={1.1}
          y={RUNWAY.contactShadow.y - RUNWAY.playerGroundY}
        />
      ) : null}
      <group ref={popcorn.propRef} visible={popcorn.holding}>
        <PopcornBucket flavor={popcorn.flavor} />
      </group>
      <CarriedTreats carry={popcorn} />
    </group>
  )
}
