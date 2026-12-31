/**
 * 着地したときの、ゼリーのぷるんとした揺れ（見た目だけ。足場の高さや当たり判定は変えない）。
 * ブロックの頂点シェーダーと、上に立つプレイヤーの表示位置が、同じ式を使う。
 */
import { Vector4 } from 'three'

/** 同時に残せる揺れの数 */
export const JELLY_IMPACT_SLOTS = 2
const WOBBLE = { decay: 4.2, frequency: 15, spread: 0.9, maxDepth: 0.13 } as const

/** x, z, 経過秒, 深さ（シェーダーへそのまま渡す） */
export const jellyImpacts = Array.from({ length: JELLY_IMPACT_SLOTS }, () => new Vector4(0, 0, 99, 0))
let nextSlot = 0

/** 着地。fallSpeed は着地直前の落下速度（m/s, 正） */
export function hitJelly(x: number, z: number, fallSpeed: number) {
  const depth = Math.min(1, fallSpeed / 11) * WOBBLE.maxDepth
  if (depth < 0.02) return
  jellyImpacts[nextSlot].set(x, z, 0, depth)
  nextSlot = (nextSlot + 1) % JELLY_IMPACT_SLOTS
}

export function tickJellyImpacts(dt: number) {
  for (const impact of jellyImpacts) impact.z += dt
}

/** その位置のブロックの、いまの上面のずれ（負 = 沈んでいる） */
export function getJellyOffset(x: number, z: number) {
  const cellX = Math.round(x)
  const cellZ = Math.round(z)
  let offset = 0
  for (const impact of jellyImpacts) {
    if (impact.z > 2) continue
    const distSq = (cellX - impact.x) ** 2 + (cellZ - impact.y) ** 2
    offset -=
      impact.w *
      Math.exp(-distSq * WOBBLE.spread - impact.z * WOBBLE.decay) *
      Math.sin(impact.z * WOBBLE.frequency)
  }
  return offset
}

/** getJellyOffset と同じ式の GLSL */
export const JELLY_OFFSET_GLSL = /* glsl */ `
uniform vec4 uImpacts[${JELLY_IMPACT_SLOTS}];
float jellyOffset(vec2 cell) {
  float offset = 0.0;
  for (int i = 0; i < ${JELLY_IMPACT_SLOTS}; i++) {
    vec4 hit = uImpacts[i];
    vec2 d = cell - hit.xy;
    offset -= hit.w * exp(-dot(d, d) * ${WOBBLE.spread.toFixed(2)} - hit.z * ${WOBBLE.decay.toFixed(2)}) * sin(hit.z * ${WOBBLE.frequency.toFixed(1)});
  }
  return offset;
}
`
