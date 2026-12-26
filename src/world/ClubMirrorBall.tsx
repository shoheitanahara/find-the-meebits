import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { BufferAttribute, Color, type Group, type Mesh, SphereGeometry } from 'three'
import { CLUB_DANCE_FLOOR } from './clubLandmarks'
import { KitModel, type ModelKit } from './modelKit'

const BALL_Y = 7.4
const BALL_RADIUS = 0.95

function random(seed: number) {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453
  return value - Math.floor(value)
}

/** 四角い鏡の並び。面ごとに明るさを変えて、回るときらめいて見せる */
function buildBall() {
  const geometry = new SphereGeometry(BALL_RADIUS, 26, 16).toNonIndexed()
  geometry.computeVertexNormals()
  const count = geometry.getAttribute('position').count
  const uv = geometry.getAttribute('uv')
  const colors = new Float32Array(count * 3)
  const color = new Color()
  for (let face = 0; face < count / 3; face += 1) {
    const u = (uv.getX(face * 3) + uv.getX(face * 3 + 1) + uv.getX(face * 3 + 2)) / 3
    const v = (uv.getY(face * 3) + uv.getY(face * 3 + 1) + uv.getY(face * 3 + 2)) / 3
    const cell = Math.floor(u * 26) + Math.floor(v * 16) * 31
    const light = random(cell)
    color.set(light > 0.86 ? '#ffffff' : light > 0.6 ? '#c9c4e2' : '#6d678a').multiplyScalar(0.5 + light * 0.7)
    for (let i = 0; i < 3; i += 1) color.toArray(colors, (face * 3 + i) * 3)
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3))
  return geometry
}

const DOT_COLORS = ['#ffd9f0', '#cfe2ff', '#fff0cc', '#e3d6ff']

/** 鏡の反射が床に落とす小さな光。全部で 1 メッシュ */
function buildDots(kit: ModelKit) {
  for (let i = 0; i < 46; i += 1) {
    const angle = i * 2.399 + random(i) * 0.6
    const radius = 3 + Math.sqrt(random(i + 50)) * 21
    const size = 0.7 + random(i + 90) * 0.9
    kit.pool(size, size * 1.5, [Math.cos(angle) * radius, 0, Math.sin(angle) * radius], DOT_COLORS[i % 4], 0.5, [
      -Math.PI / 2,
      0,
      -angle,
    ])
  }
}

function buildCable(kit: ModelKit) {
  kit.rod([0, BALL_Y + BALL_RADIUS, 0], [0, 14, 0], 0.03, '#4a4654')
  kit.cylinder(0.12, 0.2, 0.16, [0, BALL_Y + BALL_RADIUS + 0.05, 0], '#6b6676', 'metal')
}

export function ClubMirrorBall() {
  const ballRef = useRef<Mesh>(null)
  const dotsRef = useRef<Group>(null)
  const geometry = useMemo(() => buildBall(), [])

  useFrame(({ clock }) => {
    if (ballRef.current) ballRef.current.rotation.y = clock.elapsedTime * 0.35
    if (dotsRef.current) dotsRef.current.rotation.y = clock.elapsedTime * 0.09
  })

  return (
    <group position={[0, 0, CLUB_DANCE_FLOOR.z]}>
      <KitModel build={buildCable} castShadow={false} />
      <mesh ref={ballRef} geometry={geometry} position={[0, BALL_Y, 0]}>
        <meshStandardMaterial vertexColors flatShading roughness={0.25} metalness={0.2} emissive="#8d86b8" emissiveIntensity={0.25} />
      </mesh>
      <group ref={dotsRef} position={[0, 0.06, 0]}>
        <KitModel build={buildDots} />
      </group>
    </group>
  )
}
