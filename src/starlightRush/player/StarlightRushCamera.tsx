import { useFrame, useThree } from '@react-three/fiber'
import { MathUtils, Quaternion, Vector3 } from 'three'
import { STARLIGHT_RUSH } from '../config'
import { starlightRideRuntime } from '../ridePath'
import { useStarlightRushStore } from '../store'

const cameraPosition = new Vector3()
const lookTarget = new Vector3()
const lookDirection = new Vector3()
const cameraRight = new Vector3()
const worldUp = new Vector3(0, 1, 0)
const localOffset = new Vector3()
const localLook = new Vector3()
const heroLook = new Vector3()
/** カメラ用に平滑化した船の姿勢（位置は遅らせない＝高速発進でも船が画面から外れない） */
const smoothQuat = new Quaternion()
let smoothReady = false

const chase = STARLIGHT_RUSH.cameraOffset
const CHASE_ANGLE = Math.atan2(chase.x, chase.z)
const CHASE_RADIUS = Math.hypot(chase.x, chase.z)

/**
 * 船の後方三人称。レール姿勢に追従しつつ照準で視線を振る。
 * 発着時は runtime.cinematic に応じて船の周りを回り込み、正面から着席 Meebit を映す。
 */
export function StarlightRushCamera() {
  const { camera } = useThree()

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const { cameraLookAhead, cameraLookY, cameraAimYawMax, cameraAimPitchMax, heroCamera } =
      STARLIGHT_RUSH
    const { aimX, aimY } = useStarlightRushStore.getState()
    const ride = starlightRideRuntime
    const w = MathUtils.smootherstep(ride.cinematic, 0, 1)
    // 発着中は少し強めに追従（ベイの壁を抜けないように）
    const followRate = MathUtils.lerp(STARLIGHT_RUSH.cameraFollowLerp, 14, w)
    if (!smoothReady) {
      smoothQuat.copy(ride.quaternion)
      smoothReady = true
    } else {
      smoothQuat.slerp(ride.quaternion, 1 - Math.exp(-dt * followRate))
    }

    // 船の周りを円弧で回り込む（直線補間だと Meebit を突き抜ける）
    const angle = MathUtils.lerp(CHASE_ANGLE, heroCamera.angle, w)
    const radius = MathUtils.lerp(CHASE_RADIUS, heroCamera.radius, w)
    const height = MathUtils.lerp(chase.y, heroCamera.height, w)
    localOffset.set(Math.sin(angle) * radius, height, Math.cos(angle) * radius)
    localOffset.applyQuaternion(smoothQuat)
    cameraPosition.copy(ride.position).add(localOffset)

    localLook.set(0, cameraLookY, -cameraLookAhead)
    localLook.applyQuaternion(smoothQuat)
    lookTarget.copy(ride.position).add(localLook)
    heroLook.set(0, heroCamera.lookY, 0.2).applyQuaternion(smoothQuat).add(ride.position)
    // 回り込みの前半は船を画面中央に保ち、終盤で前方の視線へ移る
    lookTarget.lerp(heroLook, MathUtils.smoothstep(w, 0, 0.55))

    const aimWeight = 1 - w
    lookDirection.copy(lookTarget).sub(cameraPosition)
    const lookDistance = Math.max(0.5, lookDirection.length())
    lookDirection.divideScalar(lookDistance)
    if (aimWeight > 0.001) {
      lookDirection.applyAxisAngle(worldUp, -aimX * cameraAimYawMax * aimWeight)
      cameraRight.crossVectors(lookDirection, worldUp).normalize()
      if (cameraRight.lengthSq() > 1e-6) {
        lookDirection.applyAxisAngle(cameraRight, aimY * cameraAimPitchMax * aimWeight)
      }
    }
    lookTarget.copy(cameraPosition).addScaledVector(lookDirection, lookDistance)

    camera.position.copy(cameraPosition)

    if (ride.shake > 0.001) {
      const t = state.clock.elapsedTime
      const amp = ride.shake * 0.05
      camera.position.x += (Math.sin(t * 47.3) + Math.sin(t * 23.1)) * amp
      camera.position.y += (Math.sin(t * 53.7) + Math.cos(t * 29.9)) * amp
    }
    camera.lookAt(lookTarget)

    // 発進の噴射・終盤ワープで FOV を少し広げる
    const cam = camera as typeof camera & { fov?: number }
    if (typeof cam.fov === 'number') {
      const burst = MathUtils.clamp(ride.thrust - 0.9, 0, 0.7) * 9 * (1 - w * 0.5)
      const target = STARLIGHT_RUSH.cameraFov + ride.warpBoost * 10 + burst
      cam.fov = MathUtils.lerp(cam.fov, target, 1 - Math.exp(-dt * 6))
      cam.updateProjectionMatrix?.()
    }
  })

  return null
}
