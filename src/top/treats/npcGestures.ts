/** 来場者の小さな反応 */
import { MathUtils } from 'three'

/** 眺めている人のきょろきょろ（顔の左右の向き、rad） */
export function lookAroundYaw(t: number, seed: number): number {
  const a = Math.sin(t * 0.23 + seed) * 0.9 + Math.sin(t * 0.61 + seed * 2.1) * 0.35
  // ほとんどは正面、ときどき大きく横を見る
  return MathUtils.clamp(a, -1, 1) * 0.45
}
