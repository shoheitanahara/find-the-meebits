import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { BufferAttribute, BufferGeometry, Color, type InstancedMesh, Matrix4, MeshLambertMaterial, Quaternion, Euler, Vector3 } from 'three'
import { BarCounter } from '../concession/BarCounter'
import type { DrinkId } from '../top/treats/treatConfig'
import {
  CLUB_BAR_PLACEMENTS,
  CLUB_DJ_BOOTH_LAYOUT,
  CLUB_DJ_BOOTH_POSITION,
  CLUB_ENTRANCE_SIGN,
  CLUB_FEATURES,
  CLUB_LOUNGE_PLACEMENTS,
  CLUB_SPEAKER_PLACEMENTS,
  CLUB_VRM_SCULPTURE_PLACEMENTS,
  type ClubFeatureId,
} from './clubLandmarks'
import { KitModel, type ModelKit } from './modelKit'
import { VrmSculpture } from './VrmSculpture'
import { Text } from './WorldText'

const GOLD = '#c99a4a'
const BLACK = '#17131c'
const CHROME = '#aeb0bb'

/** 縦筋の入った布張り。width は筋を並べる向き */
function tuftedBack(kit: ModelKit, width: number, x: number, z: number, along: 'x' | 'z', color: string, light: string) {
  const count = Math.round(width / 0.62)
  const step = width / count
  for (let i = 0; i < count; i += 1) {
    const offset = (i - (count - 1) / 2) * step
    const size = along === 'x' ? ([step - 0.05, 0.86, 0.34] as const) : ([0.34, 0.86, step - 0.05] as const)
    kit.box(size, along === 'x' ? [x + offset, 0.87, z] : [x, 0.87, z + offset], i % 2 ? color : light)
  }
}

/** コの字のソファ席（正面 = +Z） */
function lounge(kit: ModelKit, tone: 'red' | 'blue') {
  const [velvet, light, seat, glow] =
    tone === 'red' ? ['#7d2036', '#8f2a42', '#a03a50', '#ff5f7c'] : ['#243f85', '#2e4d9b', '#3e60b0', '#5b9bff']
  kit.box([8, 0.12, 6.8], [0, 0.06, 0], '#1d1722')
  kit.box([8.04, 0.03, 6.84], [0, 0.125, 0], GOLD, 'metal')
  kit.box([7.86, 0.03, 6.66], [0, 0.14, 0], '#2a212f')
  // 足元の間接照明
  kit.box([7.7, 0.04, 0.03], [0, 0.03, 3.42], glow, 'glow')
  // 奥と左右のソファ
  kit.box([7.4, 0.34, 1.3], [0, 0.33, -2.5], velvet)
  kit.box([7.6, 0.96, 0.16], [0, 0.63, -3.2], BLACK)
  tuftedBack(kit, 7.2, 0, -2.98, 'x', velvet, light)
  for (const side of [-1, 1]) {
    kit.box([1.3, 0.34, 3.6], [side * 3.1, 0.33, -0.1], velvet)
    kit.box([0.16, 0.96, 5.2], [side * 3.82, 0.63, -0.7], BLACK)
    tuftedBack(kit, 3.5, side * 3.58, -0.1, 'z', velvet, light)
    for (const z of [-0.98, 0.8]) kit.box([1.02, 0.16, 1.7], [side * 2.9, 0.58, z], seat)
    kit.box([0.44, 0.4, 0.2], [side * 2.7, 0.84, -2.55], tone === 'red' ? '#d9b36a' : '#c7cde0', 'matte', [0.35, side * 0.4, 0])
  }
  for (const x of [-1.62, 0, 1.62]) kit.box([1.54, 0.16, 1.02], [x, 0.58, -2.32], seat)
  // 低い丸テーブルとボトル
  kit.cylinder(1.02, 1.02, 0.06, [0, 0.66, 0.3], '#3a3040', 'metal', undefined, 28)
  kit.torus(1.02, 0.03, [0, 0.66, 0.3], GOLD, 'metal', [Math.PI / 2, 0, 0])
  kit.cylinder(0.12, 0.4, 0.5, [0, 0.4, 0.3], GOLD, 'metal')
  kit.cylinder(0.24, 0.19, 0.3, [0.3, 0.84, 0.12], CHROME, 'metal')
  kit.cylinder(0.035, 0.09, 0.5, [0.32, 1.02, 0.12], '#2f6b46', 'metal', [0.1, 0, -0.25])
  for (const [x, z] of [[-0.42, 0.1], [-0.2, 0.62], [0.35, 0.72]]) {
    kit.cylinder(0.06, 0.035, 0.16, [x, 0.8, z], '#e9d6b0', 'metal')
  }
  kit.sphere(0.1, [-0.05, 0.78, 0.25], '#ffc98a', 'glow')
  kit.pool(5.4, 5, [0, 0.17, 0.3], tone === 'red' ? '#ff9a7a' : '#86aaff', 0.32)
}

/** 三段積みのスピーカー */
function speaker(kit: ModelKit) {
  const driver = (y: number, z: number, radius: number) => {
    const flat = [Math.PI / 2, 0, 0] as const
    kit.torus(radius, radius * 0.12, [0, y, z], '#5a5663', 'metal')
    kit.cylinder(radius * 0.94, radius * 0.94, 0.02, [0, y, z], '#0d0b10', 'matte', flat, 24)
    kit.cylinder(radius * 0.3, radius * 0.42, 0.06, [0, y, z + 0.03], '#8d8896', 'metal', flat)
  }
  kit.box([1.44, 0.08, 1.1], [0, 0.04, 0], '#0b0a0d')
  kit.box([1.4, 1.36, 1.04], [0, 0.77, 0], '#211c28')
  kit.box([1.28, 1.24, 0.03], [0, 0.77, 0.52], '#15121a')
  driver(0.77, 0.54, 0.5)
  kit.box([1.4, 1.36, 1.04], [0, 2.15, 0], '#211c28')
  kit.box([1.28, 1.24, 0.03], [0, 2.15, 0.52], '#15121a')
  driver(2.15, 0.54, 0.5)
  kit.box([1.3, 0.76, 0.9], [0, 3.23, 0], '#2a2432')
  driver(3.23, 0.46, 0.22)
  for (const x of [-0.42, 0.42]) kit.box([0.22, 0.5, 0.03], [x, 3.23, 0.46], '#0d0b10')
}

const FEATURES: Record<ClubFeatureId, (kit: ModelKit) => void> = {
  // 赤いロープの列。間に赤いじゅうたん
  ropes(kit) {
    kit.box([8.8, 0.03, 1.9], [0, 0.03, 0], '#8c1f33')
    for (const z of [-1, 1]) {
      const posts = [-4.2, -2.1, 0, 2.1, 4.2]
      posts.forEach((x, i) => {
        kit.cylinder(0.2, 0.24, 0.06, [x, 0.03, z], GOLD, 'metal')
        kit.cylinder(0.035, 0.035, 0.98, [x, 0.5, z], GOLD, 'metal')
        kit.sphere(0.075, [x, 1.02, z], '#e2bb70', 'metal')
        if (i === posts.length - 1) return
        // ゆるく垂れるロープ
        const segments = 8
        const y = (t: number) => 0.9 - Math.sin(Math.PI * t) * 0.26
        for (let k = 0; k < segments; k += 1) {
          const t0 = k / segments
          const t1 = (k + 1) / segments
          kit.rod([x + t0 * 2.1, y(t0), z], [x + t1 * 2.1, y(t1), z], 0.04, '#a5203a', 'matte')
        }
      })
    }
    kit.pool(10, 5, [0, 0.05, 0], '#ff7a86', 0.22)
  },
  // ろうそくの灯る立ち飲みテーブル
  cocktails(kit) {
    for (const x of [-3.2, 0, 3.2]) {
      kit.cylinder(0.42, 0.48, 0.05, [x, 0.03, 0], '#2a2430', 'metal', undefined, 22)
      kit.cylinder(0.045, 0.045, 1.05, [x, 0.55, 0], GOLD, 'metal')
      kit.cylinder(0.74, 0.74, 0.06, [x, 1.1, 0], '#4a3630', 'matte', undefined, 26)
      kit.torus(0.74, 0.025, [x, 1.1, 0], GOLD, 'metal', [Math.PI / 2, 0, 0])
      kit.cylinder(0.1, 0.09, 0.16, [x, 1.21, 0], '#f2a65a', 'glow')
      kit.sphere(0.035, [x, 1.34, 0], '#fff0c2', 'glow', 1.8)
      kit.cylinder(0.12, 0.02, 0.12, [x - 0.34, 1.3, 0.2], '#f3b6c8', 'metal')
      kit.cylinder(0.012, 0.012, 0.16, [x - 0.34, 1.19, 0.2], CHROME, 'metal')
      kit.cylinder(0.06, 0.05, 0.2, [x + 0.36, 1.23, 0.12], '#e0a04a', 'metal')
      kit.pool(3.8, 3.8, [x, 0.04, 0], '#ffb870', 0.42)
    }
  },
  // 光る大水槽（魚とガラスは別メッシュ）
  aquarium(kit) {
    kit.box([12, 0.5, 2.3], [0, 0.25, 0], '#1b1822')
    kit.box([12.1, 0.07, 2.36], [0, 0.53, 0], GOLD, 'metal')
    kit.box([11.7, 1.5, 0.04], [0, 1.32, -1.02], '#0e5f86', 'glow')
    kit.box([11.66, 0.49, 0.05], [0, 1.82, -1.01], '#1f8fb4', 'glow')
    kit.box([11.76, 0.1, 2.1], [0, 0.6, 0], '#d8bd8c')
    kit.box([12.1, 0.1, 0.16], [0, 2.12, -1.06], '#1b1822')
    for (const x of [-5.95, 5.95]) for (const z of [-1.08, 1.08]) kit.box([0.1, 1.6, 0.1], [x, 1.34, z], GOLD, 'metal')
    // さんご・岩・水草
    const corals = ['#ff7f6b', '#ffb14d', '#e86bb0', '#8f7be0']
    for (let i = 0; i < 11; i += 1) {
      const x = -5.2 + i * 1.04
      const z = -0.5 + ((i * 7) % 5) * 0.22
      if (i % 3 === 0) {
        kit.sphere(0.34, [x, 0.66, z], '#5b5f70', 'matte', 0.7)
      } else {
        const coral = corals[i % corals.length]
        const height = 0.42 + (i % 4) * 0.13
        for (const [dx, tilt] of [[0, 0], [0.12, -0.45], [-0.12, 0.4]]) {
          kit.cylinder(0.045, 0.06, height, [x + dx, 0.62 + height / 2, z], coral, 'matte', [0, 0, tilt], 8)
        }
      }
      if (i % 2) kit.box([0.06, 0.95, 0.03], [x + 0.45, 1.1, z - 0.2], '#3f9a6a', 'matte', [0, 0.3, 0.08])
    }
    kit.pool(17, 8, [0, 0.04, 1.2], '#49c8ee', 0.42)
  },
  // ビリヤード台 2 台
  billiards(kit) {
    for (const x of [-3.2, 3.2]) {
      kit.at(x, 0, 0, () => {
        kit.box([4.4, 0.16, 2.5], [0, 0.86, 0], '#5b3422')
        kit.box([3.9, 0.02, 2], [0, 0.95, 0], '#1d7a63')
        for (const z of [-1.1, 1.1]) kit.box([4.4, 0.14, 0.24], [0, 1, z], '#6f412a')
        for (const side of [-2.08, 2.08]) kit.box([0.24, 0.14, 2.5], [side, 1, 0], '#6f412a')
        for (const px of [-1.93, 0, 1.93]) {
          for (const pz of [-0.97, 0.97]) kit.cylinder(0.11, 0.11, 0.02, [px, 0.966, pz], '#0b0a0d')
        }
        for (const px of [-1.8, 1.8]) for (const pz of [-0.9, 0.9]) kit.box([0.24, 0.8, 0.24], [px, 0.4, pz], '#432619')
        const balls = ['#f2c230', '#2b53c9', '#d23b34', '#7a3fb0', '#ef7f2c', '#2f8f4d']
        balls.forEach((ball, i) => {
          const row = i < 1 ? 0 : i < 3 ? 1 : 2
          const column = i - (row * (row + 1)) / 2
          kit.sphere(0.075, [0.8 + row * 0.14, 1.03, (column - row / 2) * 0.16], ball, 'metal')
        })
        kit.sphere(0.075, [-1, 1.03, 0.1], '#f7f2e6', 'metal')
        kit.rod([-2.6, 1.14, 0.42], [-1.12, 1.04, 0.13], 0.022, '#d9b27a', 'matte')
        kit.pool(6.4, 4.6, [0, 0.98, 0], '#d8f0c0', 0.24)
        kit.pool(7, 6, [0, 0.04, 0], '#c9e6b8', 0.2)
      })
    }
  },
  // シャンパンタワー
  champagne(kit) {
    kit.box([5.8, 0.86, 2.4], [0, 0.43, 0], '#f0e6d4')
    for (let i = 0; i < 15; i += 1) kit.box([0.05, 0.8, 0.03], [-2.7 + i * 0.386, 0.42, 1.205], '#d8c9ae')
    kit.box([5.9, 0.05, 2.5], [0, 0.88, 0], GOLD, 'metal')
    const pitch = 0.26
    for (let level = 0; level < 5; level += 1) {
      const side = 5 - level
      for (let a = 0; a < side; a += 1) {
        for (let b = 0; b < side; b += 1) {
          const x = (a - (side - 1) / 2) * pitch
          const z = (b - (side - 1) / 2) * pitch
          const y = 0.92 + level * 0.27
          kit.cylinder(0.12, 0.05, 0.13, [x, y + 0.19, z], '#ffd98c', 'glow', undefined, 8)
          kit.cylinder(0.014, 0.07, 0.13, [x, y + 0.065, z], '#d9d3c6', 'metal', undefined, 6)
        }
      }
    }
    for (const x of [-2.2, -1.75, 1.75, 2.2]) {
      kit.cylinder(0.1, 0.11, 0.46, [x, 1.13, 0.1], '#23513a', 'metal')
      kit.cylinder(0.04, 0.07, 0.24, [x, 1.46, 0.1], GOLD, 'metal')
    }
    kit.pool(10, 7, [0, 0.04, 0.6], '#ffcf82', 0.5)
  },
  // ゲーム機 6 台
  arcade(kit) {
    const colors = ['#ff6f91', '#5bc8ff', '#ffd05c', '#9d7bff', '#5fe0a8', '#ff9a56']
    colors.forEach((color, i) => {
      kit.at((i - 2.5) * 1.46, 0, 0, () => {
        kit.box([1.2, 1, 1.3], [0, 0.5, 0], '#272131')
        kit.box([1.2, 1.1, 0.8], [0, 1.52, -0.25], '#272131')
        kit.box([1.2, 0.36, 1], [0, 2.2, -0.12], '#272131')
        kit.box([1.06, 0.24, 0.03], [0, 2.2, 0.39], color, 'glow')
        kit.box([0.96, 0.74, 0.03], [0, 1.56, 0.16], '#0c1830', 'glow')
        // 画面の中の簡単な絵
        kit.box([0.62, 0.07, 0.02], [0, 1.78, 0.18], color, 'glow')
        kit.box([0.16, 0.16, 0.02], [-0.2, 1.5, 0.18], '#f4f1ff', 'glow')
        kit.box([0.12, 0.12, 0.02], [0.24, 1.42, 0.18], color, 'glow')
        // 操作盤
        kit.box([1.16, 0.08, 0.5], [0, 1.05, 0.44], '#3a3246', 'matte', [0.18, 0, 0])
        kit.cylinder(0.02, 0.02, 0.18, [-0.3, 1.16, 0.44], CHROME, 'metal')
        kit.sphere(0.055, [-0.3, 1.27, 0.44], '#e0443f', 'metal')
        for (const x of [0.12, 0.32]) kit.cylinder(0.055, 0.055, 0.05, [x, 1.11, 0.46], color, 'glow')
        for (const side of [-0.605, 0.605]) kit.box([0.02, 2.1, 0.05], [side, 1.2, 0.17], color, 'glow')
        kit.box([0.34, 0.4, 0.02], [0, 0.5, 0.66], '#15121a')
        kit.pool(2.4, 3, [0, 0.04, 1.4], color, 0.32)
      })
    })
  },
}

function djBooth(kit: ModelKit) {
  const { counter, sideCabinet } = CLUB_DJ_BOOTH_LAYOUT
  const top = counter.height
  kit.box([counter.width, top, counter.depth], [0, top / 2, counter.offsetZ], '#1d1826')
  kit.box([counter.width + 0.06, 0.06, counter.depth + 0.06], [0, top + 0.02, counter.offsetZ], '#5a5266', 'metal')
  // 正面の縦の光。中央ほど明るい
  const front = counter.offsetZ + counter.depth / 2 + 0.012
  for (let i = 0; i < 25; i += 1) {
    const x = (i - 12) * 0.3
    const height = 0.52 - Math.abs(i - 12) * 0.022
    kit.box([0.12, height, 0.02], [x, 0.38, front], i % 2 ? '#a06bff' : '#ff6fc0', 'glow')
  }
  for (const side of [-1, 1]) {
    const x = side * sideCabinet.offsetX
    kit.box([sideCabinet.width, sideCabinet.height, sideCabinet.depth], [x, sideCabinet.height / 2, sideCabinet.offsetZ], '#231d2d')
    kit.box([sideCabinet.width + 0.03, 0.04, sideCabinet.depth + 0.03], [x, sideCabinet.height, sideCabinet.offsetZ], '#5a5266', 'metal')
    // ターンテーブル
    const deck = side * 1.45
    kit.box([1.3, 0.1, 1.05], [deck, top + 0.1, counter.offsetZ], '#3a3543', 'metal')
    kit.cylinder(0.45, 0.45, 0.04, [deck - 0.1, top + 0.17, counter.offsetZ], '#0d0b10', 'metal', undefined, 28)
    kit.cylinder(0.15, 0.15, 0.045, [deck - 0.1, top + 0.171, counter.offsetZ], '#ff8a5c', 'matte', undefined, 18)
    kit.rod([deck + 0.5, top + 0.22, counter.offsetZ - 0.36], [deck + 0.2, top + 0.2, counter.offsetZ + 0.16], 0.02, CHROME)
    // モニタースピーカー
    kit.box([0.6, 0.62, 0.5], [side * 3.2, top + 0.36, counter.offsetZ], '#17131c')
    kit.torus(0.18, 0.025, [side * 3.2, top + 0.3, counter.offsetZ + 0.26], '#8d8896', 'metal')
  }
  // ミキサー
  kit.box([0.9, 0.14, 1.05], [0, top + 0.12, counter.offsetZ], '#26212e', 'metal')
  for (const x of [-0.3, -0.1, 0.1, 0.3]) {
    kit.box([0.05, 0.05, 0.12], [x, top + 0.21, counter.offsetZ + 0.26 + x * 0.3], '#e6e2ee')
    for (const z of [-0.32, -0.14, 0.04]) kit.cylinder(0.035, 0.035, 0.05, [x, top + 0.21, counter.offsetZ + z], CHROME, 'metal', undefined, 8)
  }
  kit.box([0.6, 0.02, 0.06], [0, top + 0.195, counter.offsetZ - 0.45], '#6ff0c0', 'glow')
  kit.pool(16, 9, [0, 0.05, 3], '#b07bff', 0.4)
}

function buildProps(kit: ModelKit) {
  for (const { position, rotationY, tone } of CLUB_LOUNGE_PLACEMENTS) {
    kit.at(position[0], position[2], rotationY, () => lounge(kit, tone))
  }
  for (const { position, rotationY } of CLUB_SPEAKER_PLACEMENTS) {
    kit.at(position[0], position[2], rotationY, () => speaker(kit))
  }
  for (const { id, position, rotationY } of CLUB_FEATURES) {
    kit.at(position[0], position[2], rotationY, () => FEATURES[id](kit))
  }
  kit.at(CLUB_DJ_BOOTH_POSITION[0], CLUB_DJ_BOOTH_POSITION[2], 0, () => djBooth(kit))

  // バーの上の看板と、足元の光
  for (const { position, color } of CLUB_BAR_PLACEMENTS) {
    kit.at(position[0], position[2], 0, () => {
      kit.box([9, 0.95, 0.12], [0, 2.3, -0.84], '#1b1521')
      kit.box([9.04, 0.035, 0.14], [0, 2.79, -0.84], color, 'glow')
      kit.box([9.04, 0.035, 0.14], [0, 1.82, -0.84], color, 'glow')
      for (const x of [-4.5, 4.5]) kit.box([0.06, 2.8, 0.16], [x, 1.4, -0.84], color, 'glow')
      kit.pool(15, 8, [0, 0.05, 2.4], color, 0.5)
    })
  }

  // 入口の低い壁
  const { z, gap, width, depth, height } = CLUB_ENTRANCE_SIGN
  for (const side of [-1, 1]) {
    const x = side * (gap / 2 + width / 2)
    kit.box([width, height, depth], [x, height / 2, z], '#1b1521')
    kit.box([width + 0.1, 0.07, depth + 0.1], [x, height + 0.03, z], GOLD, 'metal')
    kit.box([width - 0.3, 0.03, 0.03], [x, 0.1, z + depth / 2 + 0.01], '#ff7fc4', 'glow')
    kit.pool(12, 7, [x, 0.05, z + 3], '#ff8fd0', 0.36)
  }
  for (const { position } of CLUB_VRM_SCULPTURE_PLACEMENTS) {
    kit.pool(6.5, 6.5, [position[0], 0.05, position[2] + 0.4], '#ffd9a0', 0.42)
  }
}

const FISH_COUNT = 16
const FISH_COLORS = ['#ffb03a', '#ff6f61', '#ffe27a', '#8fd8ff']
const fishMatrix = new Matrix4()
const fishPosition = new Vector3()
const fishTurn = new Quaternion()
const fishEuler = new Euler()
const fishScale = new Vector3()

/** ひし形の体と三角の尾 */
function buildFishGeometry() {
  const p = [0.16, 0, 0, 0, 0.08, 0, 0, 0, 0.04, -0.12, 0, 0, 0, -0.08, 0, 0, 0, -0.04, -0.22, 0.08, 0, -0.22, -0.08, 0]
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(p), 3))
  geometry.setIndex([0, 1, 2, 1, 3, 2, 3, 4, 2, 4, 0, 2, 1, 0, 5, 3, 1, 5, 4, 3, 5, 0, 4, 5, 3, 6, 7, 3, 7, 6])
  geometry.computeVertexNormals()
  return geometry
}

function AquariumLife() {
  const ref = useRef<InstancedMesh>(null)
  const geometry = useMemo(() => buildFishGeometry(), [])
  const material = useMemo(() => new MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0.12 }), [])
  const painted = useRef(false)
  const { position } = CLUB_FEATURES.find(({ id }) => id === 'aquarium')!

  useFrame(({ clock }) => {
    const mesh = ref.current
    if (!mesh) return
    if (!painted.current) {
      const color = new Color()
      for (let i = 0; i < FISH_COUNT; i += 1) mesh.setColorAt(i, color.set(FISH_COLORS[i % FISH_COLORS.length]))
      painted.current = true
    }
    for (let i = 0; i < FISH_COUNT; i += 1) {
      // 水槽の中を行ったり来たり
      const speed = 0.16 + ((i * 13) % 7) * 0.03
      const phase = clock.elapsedTime * speed + i * 2.1
      const heading = Math.cos(phase) >= 0 ? 0 : Math.PI
      fishPosition.set(
        Math.sin(phase) * (3.2 + (i % 4) * 0.65),
        1.05 + ((i * 5) % 8) * 0.11 + Math.sin(phase * 2.3) * 0.05,
        -0.7 + ((i * 3) % 7) * 0.22,
      )
      fishTurn.setFromEuler(fishEuler.set(0, heading + Math.sin(clock.elapsedTime * 6 + i) * 0.16, 0))
      fishMatrix.compose(fishPosition, fishTurn, fishScale.setScalar(0.9 + (i % 3) * 0.35))
      mesh.setMatrixAt(i, fishMatrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <group position={[...position]}>
      <instancedMesh ref={ref} args={[geometry, material, FISH_COUNT]} frustumCulled={false} />
      <mesh position={[0, 1.34, 0]}>
        <boxGeometry args={[11.86, 1.5, 2.1]} />
        <meshStandardMaterial color="#6fd6f2" transparent opacity={0.16} roughness={0.1} depthWrite={false} />
      </mesh>
    </group>
  )
}

const BAR_MENU: readonly DrinkId[] = ['cola', 'ramune', 'peach', 'mango', 'grape', 'matcha', 'cocoa']

export function ClubProps() {
  const { z, gap, width, depth, height } = CLUB_ENTRANCE_SIGN
  return (
    <group>
      <KitModel build={buildProps} />
      <AquariumLife />
      {CLUB_BAR_PLACEMENTS.map(({ position, color, sign }) => (
        <group key={sign} position={[...position]}>
          <BarCounter menu={BAR_MENU} halfX={4.5} style="neon" accent={color} />
          <Text position={[0, 2.3, -0.774]} fontSize={0.56} color={color} letterSpacing={0.14} anchorX="center" anchorY="middle">
            {sign}
          </Text>
        </group>
      ))}
      {['AFTER', 'HOURS'].map((word, i) => (
        <Text
          key={word}
          position={[(i ? 1 : -1) * (gap / 2 + width / 2), height / 2 + 0.04, z + depth / 2 + 0.006]}
          fontSize={1.05}
          color="#ffb3dc"
          letterSpacing={0.1}
          anchorX="center"
          anchorY="middle"
        >
          {word}
        </Text>
      ))}
      {CLUB_VRM_SCULPTURE_PLACEMENTS.map((placement) => (
        <VrmSculpture
          key={`club-vrm-${placement.meebitId}`}
          meebitId={placement.meebitId}
          pedestal={placement.pedestal}
          position={[placement.position[0], placement.position[1], placement.position[2]]}
          sculptureTone="club"
        />
      ))}
    </group>
  )
}
