import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MathUtils, type Mesh, PlaneGeometry, ShaderMaterial } from 'three'
import {
  getFishKind,
  pickFishKindId,
  randomShadowSpot,
  shadowLifetimeSecFor,
  SHORE_FISHING,
  type FishKindId,
  type FishShadowSize,
} from '../config'
import { isOnIslandFootprint, pushOutsideIsland } from '../islandTiles'
import { useShoreFishingStore, type CastPhase } from '../store'

type ShadowRuntime = {
  homeX: number
  homeZ: number
  yaw: number
  wobbleAmp: number
  speedX: number
  speedZ: number
  phase: number
  fishId: FishKindId
  size: FishShadowSize
  alive: boolean
  bornAt: number
  expireAt: number
  respawnAt: number
  fade: number
}

type ShadowMesh = Mesh<PlaneGeometry, ShaderMaterial>

type HunterState = {
  index: number | null
  fromX: number
  fromZ: number
  approachStart: number
  approachEnd: number
  lastNibble: number
  tap: number
  fleeX: number
  fleeZ: number
  fleeUntil: number
  x: number
  z: number
  yaw: number
  holdOx: number
  holdOz: number
  claimed: boolean
}

const SIZE_SCALE: Record<FishShadowSize, number> = {
  tiny: 0.48,
  small: 0.7,
  medium: 1,
  large: 1.35,
  huge: 1.85,
}

const SHADOW_Y = 0.055
/** 魚影の全長（スケール 1 のとき） */
const FISH_SHADOW_LENGTH = 1.4

/** 鼻先が原点（食いつき位置）、尾が -Z へ伸びる板。しならせるため縦に割る */
const fishShadowGeometry = new PlaneGeometry(0.95, FISH_SHADOW_LENGTH, 1, 12)
  .rotateX(-Math.PI / 2)
  .translate(0, 0, -FISH_SHADOW_LENGTH / 2)

/** 水中の魚影。輪郭は水ににじませ、種類が分かる形にはしない（大きさだけが手がかり） */
function createShadowMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uFade: { value: 0 }, uPhase: { value: Math.random() * 6 }, uAmount: { value: 0.5 } },
    vertexShader: /* glsl */ `
      uniform float uPhase;
      uniform float uAmount;
      varying vec2 vBody;
      void main() {
        float s = -position.z / ${FISH_SHADOW_LENGTH.toFixed(2)};
        vBody = vec2(position.x, s);
        vec3 p = position;
        p.x += sin(uPhase - s * 3.4) * uAmount * (0.1 + s * s) * 0.24;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uFade;
      varying vec2 vBody;
      void main() {
        float s = vBody.y;
        float x = abs(vBody.x);
        // 胴 → くびれ → 尾びれ
        float body = 0.225 * pow(clamp(s / 0.3, 0.0, 1.0), 0.55) * (1.0 - smoothstep(0.28, 0.86, s) * 0.88);
        float tail = smoothstep(0.8, 0.97, s) * 0.2;
        float edge = 0.035 + s * 0.03;
        float shape = 1.0 - smoothstep(-edge, edge, x - max(body, tail));
        // 胸びれ
        float fin = 1.0 - smoothstep(0.0, 0.05, abs(s - 0.36 - (x - 0.2) * 0.75) - 0.045);
        shape = max(shape, fin * step(0.14, x) * (1.0 - smoothstep(0.33, 0.42, x)) * 0.8);
        shape *= smoothstep(0.0, 0.04, s) * (1.0 - smoothstep(0.95, 1.0, s));
        gl_FragColor = vec4(0.004, 0.035, 0.07, shape * 0.62 * uFade);
      }`,
  })
}

const HUNT_PHASES: ReadonlySet<CastPhase> = new Set([
  'approach',
  'nibble',
  'bite',
  'miss',
])

function randRange(min: number, max: number) {
  return min + Math.random() * (max - min)
}

function spawnShadow(
  now: number,
  opts?: {
    slotIndex?: number
    stagger?: number
    avoidFishId?: FishKindId
    avoidX?: number
    avoidZ?: number
    /** 既存影のホーム位置（重なり回避） */
    others?: readonly ShadowRuntime[]
    skipIndex?: number
  },
): ShadowRuntime {
  let fishId = pickFishKindId()
  let spot =
    opts?.slotIndex !== undefined
      ? randomShadowSpot(Math.random, {
          slotIndex: opts.slotIndex,
          slotCount: SHORE_FISHING.shadowCount,
        })
      : randomShadowSpot()

  const sizeHint = () => getFishKind(fishId).shadow

  for (let attempt = 0; attempt < 28; attempt++) {
    const sameFish = opts?.avoidFishId != null && fishId === opts.avoidFishId
    const nearAvoid =
      opts?.avoidX != null &&
      opts?.avoidZ != null &&
      Math.hypot(spot.x - opts.avoidX, spot.z - opts.avoidZ) < 4.5
    let overlapsOther = false
    if (opts?.others) {
      const myR = shadowFootprint(sizeHint())
      for (let i = 0; i < opts.others.length; i++) {
        if (i === opts.skipIndex) continue
        const o = opts.others[i]
        if (!o || (!o.alive && o.fade < 0.15)) continue
        const need =
          myR + shadowFootprint(o.size) + SHORE_FISHING.shadowMinSeparation
        if (Math.hypot(spot.x - o.homeX, spot.z - o.homeZ) < need) {
          overlapsOther = true
          break
        }
      }
    }
    if (!sameFish && !nearAvoid && !overlapsOther) break
    fishId = pickFishKindId()
    spot =
      opts?.slotIndex !== undefined
        ? randomShadowSpot(Math.random, {
            slotIndex: opts.slotIndex,
            slotCount: SHORE_FISHING.shadowCount,
          })
        : randomShadowSpot()
  }

  const fish = getFishKind(fishId)
  const life = shadowLifetimeSecFor(fishId)
  const bornAt = now + (opts?.stagger ?? 0)
  return {
    homeX: spot.x,
    homeZ: spot.z,
    yaw: spot.yaw,
    wobbleAmp: 0.22 + Math.random() * 0.18,
    speedX: 0.28 + Math.random() * 0.3,
    speedZ: 0.22 + Math.random() * 0.28,
    phase: Math.random() * Math.PI * 2,
    fishId,
    size: fish.shadow,
    alive: true,
    bornAt,
    expireAt: bornAt + life * 1000,
    respawnAt: 0,
    fade: 0,
  }
}

function shadowFootprint(size: FishShadowSize) {
  // シルエット半長くらい（親 scale 込み）
  return 0.72 * SIZE_SCALE[size]
}

function pushOutOfIsland(x: number, z: number): { x: number; z: number } {
  if (!isOnIslandFootprint(x, z)) return { x, z }
  return pushOutsideIsland(x, z, 0.4)
}

/** ホーム同士が近すぎたらゆっくり押し離す（ハンター担当は動かさない） */
function separateShadowHomes(shadows: ShadowRuntime[], skipIndex: number | null) {
  for (let i = 0; i < shadows.length; i++) {
    if (i === skipIndex) continue
    const a = shadows[i]
    if (!a?.alive || a.fade < 0.12) continue
    for (let j = i + 1; j < shadows.length; j++) {
      if (j === skipIndex) continue
      const b = shadows[j]
      if (!b?.alive || b.fade < 0.12) continue
      const dx = a.homeX - b.homeX
      const dz = a.homeZ - b.homeZ
      const dist = Math.hypot(dx, dz) || 0.001
      const need =
        shadowFootprint(a.size) +
        shadowFootprint(b.size) +
        SHORE_FISHING.shadowMinSeparation
      if (dist >= need) continue
      const push = (need - dist) * 0.08
      const nx = dx / dist
      const nz = dz / dist
      const aPos = pushOutOfIsland(a.homeX + nx * push, a.homeZ + nz * push)
      const bPos = pushOutOfIsland(b.homeX - nx * push, b.homeZ - nz * push)
      a.homeX = aPos.x
      a.homeZ = aPos.z
      b.homeX = bPos.x
      b.homeZ = bPos.z
    }
  }
}

/** 釣果／逃し後：その影を消し、別種・別地点で出し直す */
function retireHunterShadow(
  shadows: ShadowRuntime[],
  index: number,
  now: number,
): void {
  const old = shadows[index]
  if (!old) return
  shadows[index] = spawnShadow(now, {
    avoidFishId: old.fishId,
    avoidX: old.homeX,
    avoidZ: old.homeZ,
    stagger: 400,
    others: shadows,
    skipIndex: index,
  })
  shadows[index]!.fade = 0
}

/** ゲーム開始用：全方位にばらけつつ種類も引き直す */
function createShadowPopulation(now: number): ShadowRuntime[] {
  const shadows: ShadowRuntime[] = []
  for (let i = 0; i < SHORE_FISHING.shadowCount; i++) {
    shadows.push(
      spawnShadow(now, {
        slotIndex: i,
        stagger: (i / SHORE_FISHING.shadowCount) * 1800,
        others: shadows,
      }),
    )
  }
  return shadows
}

function ambientXZ(s: ShadowRuntime, t: number): { x: number; z: number; yaw: number } {
  const x = s.homeX + Math.sin(t * s.speedX + s.phase) * s.wobbleAmp
  const z = s.homeZ + Math.cos(t * s.speedZ + s.phase * 0.8) * s.wobbleAmp * 0.85
  const yaw =
    s.yaw + Math.sin(t * 0.45 + s.phase) * 0.2 + Math.cos(t * s.speedZ + s.phase) * 0.1
  return { x, z, yaw }
}

function setShadowFade(mesh: ShadowMesh, fade: number, size: FishShadowSize) {
  mesh.scale.setScalar(SIZE_SCALE[size] * (0.7 + fade * 0.3))
  mesh.material.uniforms.uFade.value = fade
}

/** 孤島まわりの海に浮かぶ魚影。近い影が餌に反応し、寿命で入れ替わる。 */
export function SeaFishShadows() {
  const materials = useMemo(() => Array.from({ length: SHORE_FISHING.shadowCount }, createShadowMaterial), [])
  useEffect(() => () => materials.forEach((m) => m.dispose()), [materials])
  const refs = useRef<(ShadowMesh | null)[]>([])
  const shadowsRef = useRef<ShadowRuntime[] | null>(null)
  const hunterRef = useRef<HunterState>({
    index: null,
    fromX: 0,
    fromZ: 0,
    approachStart: 0,
    approachEnd: 0,
    lastNibble: 0,
    tap: 0,
    fleeX: 0,
    fleeZ: 0,
    fleeUntil: 0,
    x: 0,
    z: 0,
    yaw: 0,
    holdOx: 0.42,
    holdOz: 0.18,
    claimed: false,
  })
  const prevPhaseRef = useRef<CastPhase>('ready')
  const sessionKey = useShoreFishingStore((s) => s.sessionKey)

  // マウント時＆ゲーム開始（sessionKey）ごとに位置・種類を引き直す
  useEffect(() => {
    shadowsRef.current = createShadowPopulation(performance.now())
    hunterRef.current.index = null
    hunterRef.current.claimed = false
    prevPhaseRef.current = 'ready'
  }, [sessionKey])

  if (!shadowsRef.current) {
    shadowsRef.current = createShadowPopulation(performance.now())
  }

  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime
    const now = performance.now()
    const fadeSec = SHORE_FISHING.shadowFadeSec
    const shadows = shadowsRef.current!
    const store = useShoreFishingStore.getState()
    const { castPhase, bobberLand, pendingFishId, nibbleIndex } = store
    const hunter = hunterRef.current
    const prevPhase = prevPhaseRef.current
    const reactR = SHORE_FISHING.shadowReactRadius

    const wantHunt = Boolean(bobberLand) && HUNT_PHASES.has(castPhase)

    for (let i = 0; i < shadows.length; i++) {
      const s = shadows[i]!
      const isBusy = hunter.index === i && wantHunt

      if (s.alive) {
        if (!isBusy && now >= s.expireAt) {
          s.alive = false
          s.respawnAt =
            now +
            randRange(
              SHORE_FISHING.shadowRespawnGapSec.min,
              SHORE_FISHING.shadowRespawnGapSec.max,
            ) *
              1000
        } else if (isBusy && now >= s.expireAt - 200) {
          s.expireAt = now + 2500
        }
      } else if (now >= s.respawnAt) {
        // 位置・魚種ともランダムに再抽選（既存影と被らないよう）
        shadows[i] = spawnShadow(now, {
          others: shadows,
          skipIndex: i,
        })
      }

      const cur = shadows[i]!
      if (cur.alive) {
        const inT = MathUtils.clamp((now - cur.bornAt) / (fadeSec * 1000), 0, 1)
        const outT =
          now > cur.expireAt - fadeSec * 1000 && !isBusy
            ? MathUtils.clamp((cur.expireAt - now) / (fadeSec * 1000), 0, 1)
            : 1
        cur.fade = Math.min(inT, outT)
      } else {
        cur.fade = Math.max(0, cur.fade - delta / fadeSec)
      }
    }

    // ホームが寄りすぎていたら押し離す（食いつき中の影は固定）
    separateShadowHomes(shadows, wantHunt ? hunter.index : null)

    // 着水待機中：近くに影が現れたら反応（影なしでは終わらない）
    if (
      castPhase === 'approach' &&
      bobberLand &&
      !pendingFishId &&
      hunter.index === null
    ) {
      let best = -1
      let bestDist = Number.POSITIVE_INFINITY
      shadows.forEach((s, i) => {
        if (!s.alive || s.fade < 0.35) return
        const amb = ambientXZ(s, t)
        const dist = Math.hypot(amb.x - bobberLand.x, amb.z - bobberLand.z)
        if (dist <= reactR && dist < bestDist) {
          bestDist = dist
          best = i
        }
      })

      if (best >= 0) {
        const s = shadows[best]!
        const amb = ambientXZ(s, t)
        hunter.index = best
        hunter.fromX = amb.x
        hunter.fromZ = amb.z
        hunter.x = amb.x
        hunter.z = amb.z
        hunter.yaw = amb.yaw
        hunter.approachStart = now
        hunter.lastNibble = 0
        hunter.tap = 0
        hunter.claimed = true
        // 浮きより沖（外側）で待機し、島側（内側）へ向かってつつく
        const br = Math.hypot(bobberLand.x, bobberLand.z) || 1
        hunter.holdOx = (bobberLand.x / br) * 0.62
        hunter.holdOz = (bobberLand.z / br) * 0.62
        store.claimShadowBite(s.fishId)
        // claim 後の nextEventAt を寄せ時間に使う
        const claimed = useShoreFishingStore.getState()
        hunter.approachEnd = claimed.nextEventAt ?? now + 1500
        s.expireAt = Math.max(s.expireAt, now + 12000)
      }
    }

    if (castPhase === 'miss' && prevPhase !== 'miss' && hunter.index !== null && bobberLand) {
      const dx = hunter.x - bobberLand.x
      const dz = hunter.z - bobberLand.z
      const len = Math.hypot(dx, dz) || 1
      hunter.fleeX = dx / len
      hunter.fleeZ = dz / len
      hunter.fleeUntil = now + 700
      hunter.tap = 0
    }

    // 釣れたら担当影を消費して別場所・別種でスポーン（同じ影が残らない）
    if (castPhase === 'reeling' && prevPhase !== 'reeling' && hunter.index !== null) {
      retireHunterShadow(shadows, hunter.index, now)
      hunter.index = null
      hunter.claimed = false
    }

    // 逃したあとも逃走演出のあと入れ替え
    if (
      castPhase === 'miss' &&
      hunter.index !== null &&
      hunter.fleeUntil > 0 &&
      now >= hunter.fleeUntil
    ) {
      retireHunterShadow(shadows, hunter.index, now)
      hunter.index = null
      hunter.claimed = false
    }

    if (
      castPhase === 'caught' ||
      castPhase === 'ready' ||
      castPhase === 'casting' ||
      castPhase === 'cooldown'
    ) {
      hunter.index = null
      hunter.claimed = false
    }

    if (castPhase === 'nibble' && nibbleIndex !== hunter.lastNibble && hunter.index !== null) {
      hunter.lastNibble = nibbleIndex
      hunter.tap = 1
    }
    if (castPhase === 'bite' && prevPhase !== 'bite') {
      hunter.tap = 0
    }
    hunter.tap = Math.max(0, hunter.tap - delta * 3.2)

    prevPhaseRef.current = castPhase

    shadows.forEach((s, i) => {
      const g = refs.current[i]
      if (!g) return

      setShadowFade(g, s.fade, s.size)
      if (s.fade <= 0.02 && !(wantHunt && hunter.index === i)) {
        g.visible = false
        return
      }

      const isHunter = wantHunt && hunter.index === i && bobberLand && pendingFishId
      // 普段はゆったり、寄ってくるときと食いついた瞬間は速く尾を振る。大きい魚ほどゆっくり
      const urgency = !isHunter ? 0.35 : castPhase === 'bite' ? 1.5 : 0.75 + hunter.tap * 0.6
      g.material.uniforms.uPhase.value += (Math.min(delta, 0.05) * (3 + urgency * 11)) / Math.sqrt(SIZE_SCALE[s.size])
      g.material.uniforms.uAmount.value = MathUtils.lerp(g.material.uniforms.uAmount.value, 0.35 + urgency * 0.6, 0.12)
      if (!isHunter || !bobberLand) {
        const amb = ambientXZ(s, t)
        g.position.set(amb.x, SHADOW_Y, amb.z)
        g.rotation.y = amb.yaw
        g.visible = s.fade > 0.02
        return
      }

      const bx = bobberLand.x
      const bz = bobberLand.z

      if (castPhase === 'approach') {
        const span = Math.max(200, hunter.approachEnd - hunter.approachStart)
        const u = MathUtils.clamp((now - hunter.approachStart) / span, 0, 1)
        const ease = u * u * (3 - 2 * u)
        hunter.x = MathUtils.lerp(hunter.fromX, bx + hunter.holdOx, ease)
        hunter.z = MathUtils.lerp(hunter.fromZ, bz + hunter.holdOz, ease)
        // 内側（浮き／島）を向く
        hunter.yaw = Math.atan2(bx - hunter.x, bz - hunter.z)
      } else if (castPhase === 'nibble') {
        // 外側でゆらゆら → タップで内側（浮き）へちょんっと寄る
        const side = Math.sin(t * 2.1 + i) * 0.05
        const perpX = -hunter.holdOz
        const perpZ = hunter.holdOx
        const plen = Math.hypot(perpX, perpZ) || 1
        const baseX = bx + hunter.holdOx + (perpX / plen) * side
        const baseZ = bz + hunter.holdOz + (perpZ / plen) * side
        const tapPull = hunter.tap * hunter.tap
        hunter.x = MathUtils.lerp(baseX, bx, tapPull * 0.82)
        hunter.z = MathUtils.lerp(baseZ, bz, tapPull * 0.82)
        hunter.yaw = Math.atan2(bx - hunter.x, bz - hunter.z)
      } else if (castPhase === 'bite') {
        // 沖側に寄りつつ暴れる
        const thrash = 0.08 + Math.sin(t * 16) * 0.05
        hunter.x = bx + hunter.holdOx * 0.35 + Math.cos(t * 11) * thrash
        hunter.z = bz + hunter.holdOz * 0.35 + Math.sin(t * 13) * thrash
        hunter.yaw = Math.atan2(bx - hunter.x, bz - hunter.z)
      } else if (castPhase === 'miss') {
        const fleeT = MathUtils.clamp(1 - (hunter.fleeUntil - now) / 700, 0, 1)
        const dist = 1.2 + fleeT * 3.5
        hunter.x = bx + hunter.fleeX * dist
        hunter.z = bz + hunter.fleeZ * dist
        hunter.yaw = Math.atan2(hunter.fleeX, hunter.fleeZ)
      }

      let hx = hunter.x
      let hz = hunter.z
      if (isOnIslandFootprint(hx, hz)) {
        const pushed = pushOutsideIsland(hx, hz, 0.35)
        hx = pushed.x
        hz = pushed.z
        hunter.x = hx
        hunter.z = hz
      }

      const dipY = castPhase === 'nibble' && hunter.tap > 0.2 ? 0.03 : SHADOW_Y
      const biteY = castPhase === 'bite' ? 0.025 : dipY
      g.position.set(hx, biteY, hz)
      g.rotation.y = hunter.yaw
      g.visible = castPhase !== 'reeling' && castPhase !== 'caught'
      setShadowFade(g, Math.max(s.fade, 0.9), s.size)
    })
  })

  return (
    <group>
      {Array.from({ length: SHORE_FISHING.shadowCount }, (_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            refs.current[i] = el as ShadowMesh | null
          }}
          geometry={fishShadowGeometry}
          material={materials[i]}
          renderOrder={4}
        />
      ))}
    </group>
  )
}
