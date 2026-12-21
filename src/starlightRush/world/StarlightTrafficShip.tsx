import { AdditiveBlending } from 'three'

export type TrafficShipLook = {
  body: string
  accent: string
}

/**
 * 駅に出入りする無人の連絡船（帰還船・出港船）。
 * 遠景用に軽量（ライトなし・少ないメッシュ）。ノーズは -Z。
 */
export function StarlightTrafficShip({ look }: { look: TrafficShipLook }) {
  const trim = '#7d8aa0'
  return (
    <group scale={1.15}>
      {/* 胴体 */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <capsuleGeometry args={[0.3, 1.1, 6, 14]} />
        <meshStandardMaterial color={look.body} metalness={0.45} roughness={0.34} />
      </mesh>
      {/* キャノピー */}
      <mesh position={[0, 0.2, -0.45]} scale={[0.8, 0.6, 1.3]}>
        <sphereGeometry args={[0.22, 12, 10]} />
        <meshStandardMaterial
          color="#9ad8ff"
          emissive={look.accent}
          emissiveIntensity={0.35}
          metalness={0.1}
          roughness={0.15}
        />
      </mesh>
      {/* 主翼 */}
      <mesh position={[0, -0.02, 0.18]}>
        <boxGeometry args={[2.3, 0.05, 0.62]} />
        <meshStandardMaterial color={trim} metalness={0.5} roughness={0.38} />
      </mesh>
      <mesh position={[0, 0.02, 0.02]}>
        <boxGeometry args={[1.5, 0.03, 0.12]} />
        <meshStandardMaterial color={look.accent} emissive={look.accent} emissiveIntensity={0.6} />
      </mesh>
      {/* 翼端灯 */}
      {([-1, 1] as const).map((side) => (
        <mesh key={side} position={[side * 1.16, -0.02, 0.18]}>
          <sphereGeometry args={[0.06, 8, 8]} />
          <meshBasicMaterial color={side > 0 ? '#7cffb2' : '#ff5a5a'} toneMapped={false} />
        </mesh>
      ))}
      {/* 尾翼 */}
      <mesh position={[0, 0.34, 0.6]} rotation={[0.2, 0, 0]}>
        <boxGeometry args={[0.04, 0.42, 0.34]} />
        <meshStandardMaterial color={trim} metalness={0.5} roughness={0.38} />
      </mesh>
      {/* エンジン */}
      <mesh position={[0, 0, 0.86]}>
        <sphereGeometry args={[0.17, 10, 10]} />
        <meshStandardMaterial color="#ffb060" emissive="#ff6a20" emissiveIntensity={1.6} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, 1.2]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.15, 0.7, 10, 1, true]} />
        <meshBasicMaterial
          color="#ffb070"
          transparent
          opacity={0.5}
          depthWrite={false}
          blending={AdditiveBlending}
          toneMapped={false}
        />
      </mesh>
    </group>
  )
}
