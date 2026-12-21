import { CatmullRomCurve3, MathUtils, Matrix4, Quaternion, Vector3 } from 'three'
import { STARLIGHT_RUSH } from './config'
import { getTabPausedMs } from '../systems/tabPause'
import { getUtcDateKey } from '../top/dailyFeatured'
import { getDailyStarlightRoute, type DailyStarlightRoute } from './dailyStarlightRoute'
import { useStarlightRushStore } from './store'

const TMP_POS = new Vector3()
const TMP_TAN = new Vector3()
const TMP_RIGHT = new Vector3()
const TMP_UP = new Vector3()
const TMP_Z = new Vector3()
const TMP_AHEAD = new Vector3()
const TMP_A = new Vector3()
const TMP_B = new Vector3()
const WORLD_UP = new Vector3(0, 1, 0)
const ALT_UP = new Vector3(0, 0, 1)
const BASIS = new Matrix4()

/**
 * 航路は日替わり（dailyStarlightRoute）。
 * progress 0..1 が曲線本体。0 未満は出発ベイ側、1 超は到着ベイ側へ直線で延長する。
 * 出発: 出発駅のベイ（progress < 0）から発進 → 曲線へ。
 * 到着: 曲線の終端からそのまま到着駅のベイ（progress > 1）へ入って停止。
 */
type RideTrack = {
  route: DailyStarlightRoute
  curve: CatmullRomCurve3
  /** 端点付近の 1 progress あたりのワールド距離（延長区間の速度を揃える） */
  startUnitsPerProgress: number
  endUnitsPerProgress: number
  departBayProgress: number
  arrivalBayProgress: number
}

let track: RideTrack = buildTrack(getUtcDateKey())

function buildTrack(dateKey: string): RideTrack {
  const route = getDailyStarlightRoute(dateKey)
  const curve = new CatmullRomCurve3(route.points, false, 'catmullrom', 0.45)
  const eps = 0.002
  const startUnitsPerProgress = curve.getPoint(0, TMP_A).distanceTo(curve.getPoint(eps, TMP_B)) / eps
  const endUnitsPerProgress = curve.getPoint(1 - eps, TMP_A).distanceTo(curve.getPoint(1, TMP_B)) / eps
  return {
    route,
    curve,
    startUnitsPerProgress,
    endUnitsPerProgress,
    departBayProgress: -STARLIGHT_RUSH.stationBay.departDistance / startUnitsPerProgress,
    arrivalBayProgress: 1 + STARLIGHT_RUSH.stationBay.arrivalDistance / endUnitsPerProgress,
  }
}

/** 日付が変わっていれば航路を作り直す（セッション開始時に呼ぶ）。 */
export function ensureStarlightTrack(dateKey = getUtcDateKey()) {
  if (track.route.dateKey !== dateKey) track = buildTrack(dateKey)
  return track
}

export function getStarlightRoute() {
  return track.route
}

export function getDepartBayProgress() {
  return track.departBayProgress
}

export function getArrivalBayProgress() {
  return track.arrivalBayProgress
}

export type StarlightRideCue = 'launch' | 'dock' | null

export const starlightRideRuntime = {
  progress: 0,
  position: new Vector3(0, 3, 36),
  quaternion: new Quaternion(),
  bank: 0,
  speed: STARLIGHT_RUSH.railSpeed.early as number,
  warpBoost: 0,
  /** 主エンジン出力 0..~1.6（見た目・FOV 用） */
  thrust: 0.35,
  /** 逆噴射 0..1（ドック減速） */
  retro: 0,
  /** 0 = 通常の追従カメラ、1 = 船を正面から映すヒーローカメラ */
  cinematic: 1,
  /** カメラ揺れ 0..1 */
  shake: 0,
  /** 出発ベイのクランプ開度 0..1（1 = 開放） */
  departClamp: 0,
  /** 到着ベイのクランプ開度 0..1 */
  arrivalClamp: 1,
  /** ベイ誘導灯の流れ: 出発 0..1, 到着 0..1 */
  departGuide: 0,
  arrivalGuide: 0,
  /** ドック開始までの秒（負 = まだ）。帰還船の同期用。null は対象外 */
  secondsFromDocking: null as number | null,
  /** 一度だけ鳴らす演出音 */
  cue: null as StarlightRideCue,
}

export function getRidePoint(t: number, out: Vector3) {
  const { curve } = track
  if (t < 0) {
    curve.getPoint(0, out)
    curve.getTangent(0, TMP_A).normalize()
    return out.addScaledVector(TMP_A, t * track.startUnitsPerProgress)
  }
  if (t > 1) {
    curve.getPoint(1, out)
    curve.getTangent(1, TMP_A).normalize()
    return out.addScaledVector(TMP_A, (t - 1) * track.endUnitsPerProgress)
  }
  return curve.getPoint(t, out)
}

export function getRideTangent(t: number, out: Vector3) {
  return track.curve.getTangent(MathUtils.clamp(t, 0, 1), out).normalize()
}

/** ストーリー区間（UI キャプション用） */
export function getRideStoryBeat(progress: number): 'depart' | 'cruise' | 'approach' {
  const end = STARLIGHT_RUSH.rideEndProgress
  if (progress < end * 0.14) return 'depart'
  if (progress > end * 0.82) return 'approach'
  return 'cruise'
}

function buildOrientation(tangent: Vector3, bank: number, out: Quaternion) {
  TMP_Z.copy(tangent).negate()
  const upRef = Math.abs(tangent.y) > 0.92 ? ALT_UP : WORLD_UP
  TMP_RIGHT.crossVectors(upRef, TMP_Z).normalize()
  TMP_UP.crossVectors(TMP_Z, TMP_RIGHT).normalize()
  if (Math.abs(bank) > 1e-4) {
    TMP_RIGHT.applyAxisAngle(tangent, bank)
    TMP_UP.applyAxisAngle(tangent, bank)
  }
  BASIS.makeBasis(TMP_RIGHT, TMP_UP, TMP_Z)
  out.setFromRotationMatrix(BASIS)
}

/** progress から姿勢をサンプリングして runtime に書く。 */
export function sampleStarlightRide(progress: number, bankLerp = 1, liftY = 0) {
  const t = MathUtils.clamp(progress, track.departBayProgress, track.arrivalBayProgress)
  getRidePoint(t, TMP_POS)
  getRideTangent(t, TMP_TAN)

  let targetBank = 0
  // ベイ内（曲線外）では水平を保つ
  if (t > 0 && t < 1) {
    getRideTangent(Math.min(1, t + 0.028), TMP_AHEAD)
    const sway = TMP_A.copy(TMP_TAN).cross(TMP_AHEAD).y
    const late =
      t >= STARLIGHT_RUSH.rideEndProgress * STARLIGHT_RUSH.bankLateProgressRatio
    const bankCap = late ? STARLIGHT_RUSH.bankMaxLate : STARLIGHT_RUSH.bankMax
    const swayGain = late ? 12.5 : 8
    // ドック直前は水平へ戻す
    const settle = 1 - MathUtils.smoothstep(t, 0.93, 0.99)
    targetBank = MathUtils.clamp(sway * swayGain, -bankCap, bankCap) * settle
  }
  starlightRideRuntime.bank = MathUtils.lerp(starlightRideRuntime.bank, targetBank, bankLerp)

  starlightRideRuntime.progress = t
  starlightRideRuntime.position.copy(TMP_POS)
  starlightRideRuntime.position.y += liftY
  buildOrientation(TMP_TAN, starlightRideRuntime.bank, starlightRideRuntime.quaternion)
}

/** 本編開始直後・終了直前のレール速度（progress/秒）。発着区間と速度をつなぐ。 */
const PLAY_EASE_SMOOTH = 0.28
function playEdgeSpeed() {
  return (
    ((1 - PLAY_EASE_SMOOTH) * (STARLIGHT_RUSH.rideEndProgress - STARLIGHT_RUSH.launchEndProgress)) /
    STARLIGHT_RUSH.gameDurationSec
  )
}

/**
 * 本編経過時間 0..duration → レール progress。
 * smoothstep だけだと終端付近の速度がほぼ 0 になり、ゼニス前で止まったように見える。
 * 線形寄りにして終盤（ワープ帯）も距離を稼ぎ続ける。
 */
export function progressFromElapsed(elapsedSec: number): number {
  const duration = STARLIGHT_RUSH.gameDurationSec
  const u = MathUtils.clamp(elapsedSec / duration, 0, 1)
  const smooth = u * u * (3 - 2 * u)
  const eased = MathUtils.lerp(u, smooth, PLAY_EASE_SMOOTH)
  const start = STARLIGHT_RUSH.launchEndProgress
  const end = STARLIGHT_RUSH.rideEndProgress
  return start + eased * (end - start)
}

/** 3 次エルミート補間（位置と速度の両方をつなぐ）。v は progress/秒。 */
function hermite(p0: number, v0: number, p1: number, v1: number, duration: number, u: number) {
  const u2 = u * u
  const u3 = u2 * u
  return (
    (2 * u3 - 3 * u2 + 1) * p0 +
    (u3 - 2 * u2 + u) * duration * v0 +
    (-2 * u3 + 3 * u2) * p1 +
    (u3 - u2) * duration * v1
  )
}

function hermiteSlope(p0: number, v0: number, p1: number, v1: number, duration: number, u: number) {
  const u2 = u * u
  return (
    ((6 * u2 - 6 * u) * p0 +
      (3 * u2 - 4 * u + 1) * duration * v0 +
      (-6 * u2 + 6 * u) * p1 +
      (3 * u2 - 2 * u) * duration * v1) /
    duration
  )
}

type LaunchSample = { progress: number; velocity: number; lift: number }
const LAUNCH_SAMPLE: LaunchSample = { progress: 0, velocity: 0, lift: 0 }

/**
 * 離陸 intro + カウントダウン:
 *  0..spool          ベイ内でエンジン始動・クランプ解放・わずかに浮上
 *  spool..launch     ベイから飛び出して曲線へ（速度は本編開始速度へ収束）
 *  launch..+count    巡航しながらカウントダウン → launchEndProgress で本編へ
 */
export function sampleLaunch(elapsedSec: number): LaunchSample {
  const { launchIntroSec, launchSpoolSec, countdownSec, launchEndProgress } = STARLIGHT_RUSH
  const cruiseV = playEdgeSpeed()
  const burstEnd = launchEndProgress - cruiseV * countdownSec
  const bay = track.departBayProgress
  const lift = STARLIGHT_RUSH.stationBay.hoverLift

  if (elapsedSec < launchSpoolSec) {
    const u = MathUtils.clamp(elapsedSec / launchSpoolSec, 0, 1)
    LAUNCH_SAMPLE.progress = bay
    LAUNCH_SAMPLE.velocity = 0
    LAUNCH_SAMPLE.lift = lift * MathUtils.smootherstep(u, 0, 1)
    return LAUNCH_SAMPLE
  }
  if (elapsedSec < launchIntroSec) {
    const duration = launchIntroSec - launchSpoolSec
    const u = (elapsedSec - launchSpoolSec) / duration
    LAUNCH_SAMPLE.progress = hermite(bay, 0, burstEnd, cruiseV, duration, u)
    LAUNCH_SAMPLE.velocity = hermiteSlope(bay, 0, burstEnd, cruiseV, duration, u)
    LAUNCH_SAMPLE.lift = lift * (1 - MathUtils.smoothstep(u, 0.2, 0.7))
    return LAUNCH_SAMPLE
  }
  const t = Math.min(elapsedSec - launchIntroSec, countdownSec)
  LAUNCH_SAMPLE.progress = burstEnd + cruiseV * t
  LAUNCH_SAMPLE.velocity = cruiseV
  LAUNCH_SAMPLE.lift = 0
  return LAUNCH_SAMPLE
}

/** ドック outro: rideEnd → 到着ベイ。本編終了速度から減速して停止。 */
export function sampleDocking(elapsedSec: number) {
  const duration = Math.max(0.01, STARLIGHT_RUSH.dockingSec)
  const u = MathUtils.clamp(elapsedSec / duration, 0, 1)
  const v0 = playEdgeSpeed()
  const p0 = STARLIGHT_RUSH.rideEndProgress
  const p1 = track.arrivalBayProgress
  return {
    u,
    progress: hermite(p0, v0, p1, 0, duration, u),
    velocity: u >= 1 ? 0 : hermiteSlope(p0, v0, p1, 0, duration, u),
  }
}

export function resetStarlightRide() {
  ensureStarlightTrack()
  const r = starlightRideRuntime
  r.bank = 0
  r.warpBoost = 0
  r.speed = 0
  r.thrust = 0.25
  r.retro = 0
  r.cinematic = 1
  r.shake = 0
  r.departClamp = 0
  r.arrivalClamp = 1
  r.departGuide = 0
  r.arrivalGuide = 0
  r.secondsFromDocking = null
  r.cue = null
  sampleStarlightRide(track.departBayProgress, 1)
}

let dockCuePlayed = false
let launchCuePlayed = false

/** フェーズに応じてレール進行。 */
export function advanceStarlightRide(delta: number) {
  const store = useStarlightRushStore.getState()
  const r = starlightRideRuntime
  const dt = Math.min(delta, 0.05)
  const ease = (rate: number) => 1 - Math.exp(-dt * rate)
  const now = performance.now()
  const bob = Math.sin(now * 0.0011) * 0.04

  if (store.phase === 'idle') {
    launchCuePlayed = false
    dockCuePlayed = false
    sampleStarlightRide(track.departBayProgress, ease(2), STARLIGHT_RUSH.stationBay.hoverLift * 0.35 + bob)
    r.speed = 0
    r.warpBoost = 0
    r.thrust = MathUtils.lerp(r.thrust, 0.22, ease(3))
    r.retro = MathUtils.lerp(r.retro, 0, ease(4))
    r.cinematic = MathUtils.lerp(r.cinematic, 1, ease(3))
    r.shake = 0
    r.departClamp = MathUtils.lerp(r.departClamp, 0, ease(3))
    r.departGuide = (r.departGuide + dt * 0.25) % 1
    r.arrivalGuide = (r.arrivalGuide + dt * 0.25) % 1
    r.secondsFromDocking = null
    return
  }

  if (store.phase === 'result') {
    // 到着ベイに係留したまま（出発駅へ戻さない）
    sampleStarlightRide(track.arrivalBayProgress, ease(2), bob * 0.5)
    r.speed = 0
    r.warpBoost = 0
    r.thrust = MathUtils.lerp(r.thrust, 0.12, ease(2))
    r.retro = MathUtils.lerp(r.retro, 0, ease(3))
    r.cinematic = MathUtils.lerp(r.cinematic, 1, ease(2))
    r.shake = MathUtils.lerp(r.shake, 0, ease(6))
    r.arrivalClamp = MathUtils.lerp(r.arrivalClamp, 0, ease(4))
    r.arrivalGuide = (r.arrivalGuide + dt * 0.2) % 1
    r.secondsFromDocking = null
    return
  }

  if (store.startedAt === null) return
  const elapsed = (now - store.startedAt - getTabPausedMs()) / 1000

  if (store.phase === 'countdown') {
    const { launchSpoolSec, launchIntroSec } = STARLIGHT_RUSH
    const sample = sampleLaunch(elapsed)
    const prevSpeed = r.speed
    r.speed = sample.velocity
    const accel = (sample.velocity - prevSpeed) / Math.max(dt, 1e-4)
    r.warpBoost = 0
    r.retro = 0
    r.arrivalClamp = 1
    r.secondsFromDocking = null

    if (elapsed < launchSpoolSec) {
      const u = elapsed / launchSpoolSec
      r.thrust = MathUtils.lerp(0.25, 0.7, u)
      r.shake = 0.12 * u
      r.departClamp = MathUtils.smoothstep(u, 0.15, 0.75)
      r.departGuide = (r.departGuide + dt * 1.6) % 1
      r.cinematic = 1
      if (u > 0.55 && !launchCuePlayed) {
        launchCuePlayed = true
        r.cue = 'launch'
      }
    } else if (elapsed < launchIntroSec) {
      const u = (elapsed - launchSpoolSec) / (launchIntroSec - launchSpoolSec)
      // 加速中は全開、減速に入ると巡航出力へ
      const burst = accel > 0 ? 1.55 : MathUtils.lerp(1.2, 0.75, u)
      r.thrust = MathUtils.lerp(r.thrust, burst, ease(10))
      r.shake = Math.max(0, 0.55 * (1 - u * 1.6))
      r.departClamp = 1
      r.departGuide = (r.departGuide + dt * 2.6) % 1
      // 船が飛び出すのを正面から見送り → 後方の追従視点へ回り込む
      r.cinematic = 1 - MathUtils.smoothstep(u, 0.18, 0.92)
    } else {
      r.thrust = MathUtils.lerp(r.thrust, 0.75, ease(4))
      r.shake = MathUtils.lerp(r.shake, 0, ease(6))
      r.cinematic = MathUtils.lerp(r.cinematic, 0, ease(6))
      r.departClamp = 1
    }

    sampleStarlightRide(sample.progress, ease(3.5), sample.lift)
    return
  }

  if (store.phase === 'docking') {
    const sample = sampleDocking(elapsed)
    const prevSpeed = r.speed
    r.speed = sample.velocity
    const decel = (prevSpeed - sample.velocity) / Math.max(dt, 1e-4)
    r.warpBoost = MathUtils.lerp(r.warpBoost, 0, ease(4))
    const braking = sample.u > 0.42 && decel > 0
    r.retro = MathUtils.lerp(r.retro, braking ? 1 - MathUtils.smoothstep(sample.u, 0.85, 1) : 0, ease(8))
    r.thrust = MathUtils.lerp(r.thrust, braking ? 0.18 : 0.9, ease(5))
    r.cinematic = MathUtils.smoothstep(sample.u, 0.45, 0.97)
    r.arrivalClamp = 1 - MathUtils.smoothstep(sample.u, 0.9, 1)
    r.arrivalGuide = (r.arrivalGuide - dt * 2.2 + 1) % 1
    r.secondsFromDocking = elapsed
    if (sample.u >= 0.93 && !dockCuePlayed) {
      dockCuePlayed = true
      r.cue = 'dock'
      r.shake = 0.35
    } else {
      r.shake = MathUtils.lerp(r.shake, 0, ease(5))
    }
    const settle = MathUtils.smoothstep(sample.u, 0.85, 1)
    sampleStarlightRide(sample.progress, ease(2.5), bob * 0.5 * settle)
    return
  }

  if (store.phase !== 'playing') return

  const next = progressFromElapsed(elapsed)
  r.speed = Math.max(0.0001, (next - r.progress) / Math.max(dt, 1e-4))
  r.thrust = MathUtils.lerp(r.thrust, 0.75 + r.warpBoost * 0.6, ease(4))
  r.retro = 0
  r.shake = MathUtils.lerp(r.shake, r.warpBoost * 0.08, ease(4))
  r.cinematic = MathUtils.lerp(r.cinematic, 0, ease(6))
  r.departClamp = 1
  r.arrivalClamp = 1
  r.arrivalGuide = (r.arrivalGuide - dt * 0.6 + 1) % 1
  r.secondsFromDocking = elapsed - STARLIGHT_RUSH.gameDurationSec

  if (store.remainingSec <= STARLIGHT_RUSH.warpRemainingSec) {
    r.warpBoost = MathUtils.clamp(1 - store.remainingSec / STARLIGHT_RUSH.warpRemainingSec, 0, 1)
  } else {
    r.warpBoost = 0
  }

  sampleStarlightRide(next, ease(3.5))
}
