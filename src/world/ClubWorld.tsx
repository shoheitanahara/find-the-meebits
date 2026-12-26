import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { BufferAttribute, Color, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, type Texture } from 'three'
import { ClubMirrorBall } from './ClubMirrorBall'
import { ClubProps } from './ClubProps'
import { CLUB_DANCE_FLOOR, CLUB_ROOM, CLUB_ZONE_EDGES } from './clubLandmarks'
import { KitModel, type ModelKit } from './modelKit'
import { getCarpetTexture, getSlabFloorTexture } from './museumTextures'
import { mergeStatic } from './staticGeometry'
import { VrmSculpturePreloader } from './VrmSculpturePreloader'
import { Text } from './WorldText'

const time = { value: 0 }
const SLAB_REPEAT = 12

type FloorPatch = { x0: number; x1: number; z0: number; z1: number; color: string }

const { sideX, backZ, frontZ, entranceZ } = CLUB_ZONE_EDGES
const { halfX, backZ: roomBack, frontZ: roomFront } = CLUB_ROOM

/** 磨いた石の床（奥・中央・入口側） */
const STONE: FloorPatch[] = [
  { x0: -halfX, x1: halfX, z0: roomBack, z1: backZ, color: '#6b5f86' },
  { x0: -sideX, x1: sideX, z0: backZ, z1: frontZ, color: '#4c4560' },
  { x0: -sideX, x1: sideX, z0: frontZ, z1: entranceZ, color: '#756a80' },
  { x0: -sideX, x1: sideX, z0: entranceZ, z1: roomFront, color: '#94806a' },
]
/** ラウンジのじゅうたん */
const CARPET: FloorPatch[] = [
  { x0: -halfX, x1: -sideX, z0: backZ, z1: roomFront, color: '#9a3f50' },
  { x0: sideX, x1: halfX, z0: backZ, z1: roomFront, color: '#44619c' },
]

function buildFloor(patches: FloorPatch[], tile: number) {
  const color = new Color()
  return mergeStatic(
    patches.map(({ x0, x1, z0, z1, color: value }) => {
      const plane = new PlaneGeometry(x1 - x0, z1 - z0)
      plane.rotateX(-Math.PI / 2)
      plane.translate((x0 + x1) / 2, 0, (z0 + z1) / 2)
      const position = plane.getAttribute('position')
      const uv = plane.getAttribute('uv')
      const colors = new Float32Array(position.count * 3)
      color.set(value)
      for (let i = 0; i < position.count; i += 1) {
        uv.setXY(i, position.getX(i) / tile, -position.getZ(i) / tile)
        color.toArray(colors, i * 3)
      }
      plane.setAttribute('color', new BufferAttribute(colors, 3))
      return plane
    }),
  )
}

function Floor({ patches, map, tile, roughness }: { patches: FloorPatch[]; map: Texture; tile: number; roughness: number }) {
  const geometry = useMemo(() => buildFloor(patches, tile), [patches, tile])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh receiveShadow geometry={geometry}>
      <meshStandardMaterial vertexColors map={map} roughness={roughness} />
    </mesh>
  )
}

/** 1 枚ずつゆっくり明滅する床。光の計算を増やさず、床自体を光らせる */
function DanceFloor() {
  const material = useMemo(() => {
    const m = new MeshStandardMaterial({ color: '#2b2438', roughness: 0.35 })
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = time
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vTile;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvTile = uv * ${CLUB_DANCE_FLOOR.tiles.toFixed(1)};`)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vTile;\nuniform float uTime;')
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          vec2 cell = floor(vTile);
          vec2 f = fract(vTile);
          vec2 e = min(f, 1.0 - f);
          float inside = smoothstep(0.03, 0.07, min(e.x, e.y));
          float rnd = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
          float ring = length(cell - ${((CLUB_DANCE_FLOOR.tiles - 1) / 2).toFixed(1)});
          float wave = 0.5 + 0.5 * sin(uTime * 1.1 - ring * 0.75 + rnd * 1.6);
          vec3 tint = mix(vec3(0.42, 0.16, 0.95), vec3(1.0, 0.22, 0.6), 0.5 + 0.5 * sin(uTime * 0.23 + ring * 0.35));
          tint = mix(tint, vec3(0.12, 0.5, 1.0), step(0.72, rnd));
          float soft = 1.0 - 0.45 * smoothstep(0.0, 0.7, length(f - 0.5));
          totalEmissiveRadiance += tint * inside * soft * (0.05 + 0.42 * wave * wave);`,
        )
    }
    m.customProgramCacheKey = () => 'club-dance-floor'
    return m
  }, [])
  useEffect(() => () => material.dispose(), [material])
  const { size, z } = CLUB_DANCE_FLOOR
  return (
    <mesh receiveShadow material={material} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, z]}>
      <planeGeometry args={[size, size]} />
    </mesh>
  )
}

const SCREEN = { width: 34, height: 5.4, y: 4.1 } as const

/** DJ の後ろの大画面。粒の並んだ LED に、ゆっくり上下する棒を映す */
function LedScreen() {
  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: { uTime: time },
        vertexShader: 'varying vec2 vUv;\nvoid main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `
          varying vec2 vUv;
          uniform float uTime;
          void main() {
            vec2 grid = vec2(68.0, 22.0);
            vec2 cell = floor(vUv * grid);
            vec2 f = fract(vUv * grid) - 0.5;
            float dotMask = smoothstep(0.48, 0.3, max(abs(f.x), abs(f.y)));
            vec2 u = (cell + 0.5) / grid;
            float bar = floor(cell.x / 2.0);
            float level = 0.2 + 0.24 * abs(sin(uTime * 1.3 + bar * 0.55)) + 0.2 * abs(sin(uTime * 2.1 + bar * 1.7));
            level *= 0.55 + 0.45 * abs(u.x - 0.5) * 2.0;
            float lit = step(u.y, level);
            vec3 base = mix(vec3(0.05, 0.02, 0.13), vec3(0.16, 0.03, 0.2), 0.5 + 0.5 * sin(u.x * 5.0 + uTime * 0.4));
            vec3 barColor = mix(vec3(0.3, 0.14, 0.85), vec3(1.0, 0.25, 0.62), u.y / 0.62);
            gl_FragColor = vec4(mix(base, barColor, lit) * dotMask, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    [],
  )
  useEffect(() => () => material.dispose(), [material])
  return (
    <group position={[0, SCREEN.y, roomBack + 0.35]}>
      <mesh material={material}>
        <planeGeometry args={[SCREEN.width, SCREEN.height]} />
      </mesh>
      <Text position={[0, 0.85, 0.02]} fontSize={2} color="#ffe9f6" letterSpacing={0.08} anchorX="center" anchorY="middle">
        AFTER HOURS
      </Text>
    </group>
  )
}

function buildRoom(kit: ModelKit) {
  const { wallHeight: h } = CLUB_ROOM
  const depth = roomFront - roomBack
  const midZ = (roomFront + roomBack) / 2

  // 奥の壁
  kit.box([halfX * 2, h, 0.4], [0, h / 2, roomBack], '#241c30')
  for (let x = -56; x <= 56; x += 4) {
    if (Math.abs(x) < SCREEN.width / 2 + 1) continue
    kit.box([0.3, h, 0.2], [x, h / 2, roomBack + 0.3], '#33283f')
  }
  kit.box([SCREEN.width + 0.5, SCREEN.height + 0.5, 0.12], [0, SCREEN.y, roomBack + 0.24], '#0c0910', 'metal')
  for (const x of [-38, 38]) kit.pool(30, 9, [x, 3, roomBack + 0.45], x < 0 ? '#ff5fa8' : '#4fb4ff', 0.2, [0, 0, 0])

  // 左右の壁（左 = 赤いラウンジ、右 = 青いラウンジ）
  for (const side of [-1, 1]) {
    const x = side * halfX
    const [wall, rib, glow] = side < 0 ? ['#3a1a26', '#4c2331', '#ff5f7c'] : ['#18264a', '#22345f', '#5b9bff']
    kit.box([0.4, h, depth], [x, h / 2, midZ], wall)
    for (let z = roomBack + 4; z < roomFront; z += 4) kit.box([0.2, h, 0.3], [x - side * 0.3, h / 2, z], rib)
    kit.box([0.06, 0.06, depth], [x - side * 0.43, 2.9, midZ], glow, 'glow')
    kit.box([0.1, 0.3, depth], [x - side * 0.25, 0.15, midZ], '#120e17')
    kit.box([0.05, 0.05, depth], [x - side * 0.34, 0.34, midZ], glow, 'glow')
    for (let z = roomBack + 10; z < roomFront - 6; z += 12) {
      kit.pool(9, 9, [x - side * 3.4, 0.045, z], glow, 0.2)
    }
  }

  // 床の境目の金の見切りと、光る床の縁
  const line = (x: number, z: number, w: number, d: number) => kit.box([w, 0.02, d], [x, 0.012, z], '#b98d48', 'metal')
  for (const x of [-sideX, sideX]) line(x, (backZ + roomFront) / 2, 0.16, roomFront - backZ)
  line(0, backZ, halfX * 2, 0.16)
  line(0, frontZ, sideX * 2, 0.16)
  line(0, entranceZ, sideX * 2, 0.16)
  const { size, z: danceZ } = CLUB_DANCE_FLOOR
  for (const side of [-1, 1]) {
    const edge = (size / 2 + 0.12) * side
    kit.box([0.24, 0.06, size + 0.48], [edge, 0.03, danceZ], '#8f8a9c', 'metal')
    kit.box([size + 0.48, 0.06, 0.24], [0, 0.03, danceZ + edge], '#8f8a9c', 'metal')
  }

  // DJ の上の照明。壁の手前に、細い光の筋を落とす
  kit.box([26, 0.16, 0.16], [0, 7.7, -50], '#6b6676', 'metal')
  kit.box([26, 0.16, 0.16], [0, 7.2, -50], '#6b6676', 'metal')
  for (let x = -12.5; x < 12.5; x += 1) kit.rod([x, 7.2, -50], [x + 1, 7.7, -50], 0.03, '#6b6676')
  for (const x of [-13, 13]) kit.rod([x, 7.2, -50], [x, 12, -50], 0.05, '#4a4654')
  ;['#ff6fc0', '#a06bff', '#5bb8ff', '#a06bff', '#ff6fc0'].forEach((value, i) => {
    const x = (i - 2) * 5.2
    kit.cylinder(0.2, 0.3, 0.44, [x, 6.95, -50], '#1a161f', 'metal')
    kit.cylinder(0.26, 0.26, 0.03, [x, 6.72, -50], value, 'glow')
    kit.beam(1.7, 6.6, [x, 6.7, -50], value, 0.2, [0, 0, (i - 2) * 0.12])
  })
}

const LOUNGE_LABELS = [
  { text: 'RED LOUNGE', x: -40, z: 34 },
  { text: 'RED LOUNGE', x: -33, z: 0 },
  { text: 'BLUE LOUNGE', x: 40, z: 34 },
  { text: 'BLUE LOUNGE', x: 33, z: 0 },
] as const

export function ClubWorld() {
  const stone = useMemo(() => getSlabFloorTexture('#4a4650', '#d8d4de', '#b9b4c2'), [])
  useFrame(({ clock }) => {
    time.value = clock.elapsedTime
  })

  return (
    <group>
      <VrmSculpturePreloader venueId="club" />
      <Floor patches={STONE} map={stone} tile={SLAB_REPEAT} roughness={0.42} />
      <Floor patches={CARPET} map={getCarpetTexture()} tile={3.2} roughness={1} />
      <DanceFloor />
      <KitModel build={buildRoom} castShadow={false} />
      <LedScreen />
      {LOUNGE_LABELS.map(({ text, x, z }) => (
        <Text
          key={`${text}-${z}`}
          position={[x, 0.012, z]}
          rotation={[-Math.PI / 2, 0, 0]}
          fontSize={1.5}
          letterSpacing={0.12}
          color="#d9b36a"
          anchorX="center"
          anchorY="middle"
        >
          {text}
        </Text>
      ))}
      <ClubMirrorBall />
      <ClubProps />
    </group>
  )
}
