import { useEffect, useMemo } from 'react'
import { BufferAttribute, PlaneGeometry } from 'three'
import { SHELF_SCULPTURE_VARIANT_COUNT, ShelfSculpture } from './MuseumSculptures'
import { DISPLAY_WALL_HEIGHT, DISPLAY_WALLS, GALLERY_LOOKS } from './museumGalleries'
import { getPaintingAtlas, getPlasterTexture, PAINTING_ATLAS } from './museumTextures'
import { mergeStatic, staticBox } from './staticGeometry'
import { Text } from './WorldText'

/** 天板の厚みと張り出し */
const SLAB_HEIGHT = 0.12
const SLAB_OVERHANG = 0.2
const SHELF_Y = DISPLAY_WALL_HEIGHT + SLAB_HEIGHT
/** 足元の引っ込み（壁が床から浮いて見える影の目地） */
const KICK_HEIGHT = 0.1
const KICK_INSET = 0.1
/** 壁を割る縦目地のおおよその間隔 */
const PANEL_WIDTH = 2.4

/**
 * 絵を掛ける板。展示壁の奥行きの真ん中に立てるので、裏の通路の人は頭が見える高さに収める
 * （これより高いと、奥にいるターゲットが隠れる）。
 */
const BOARD = { width: 5.6, height: 1.3, depth: 0.16 } as const
const PAINTING = { width: 4.9, height: 0.98 } as const

const PAINTED_WALLS = DISPLAY_WALLS.filter(({ gallery }) => GALLERY_LOOKS[gallery].sign)

/** 展示壁すべて（本体・足元・縦目地・天板・絵を掛ける板と額縁）を 1 メッシュにまとめる */
function buildDisplayWalls() {
  const h = DISPLAY_WALL_HEIGHT
  return mergeStatic(
    DISPLAY_WALLS.flatMap(({ x, z, width: w, depth: d, gallery }) => {
      const { wall, sign } = GALLERY_LOOKS[gallery]
      const panels = Math.max(2, Math.round(w / PANEL_WIDTH))
      // 名前を入れる正面には目地を通さない
      const joints = sign
        ? []
        : Array.from({ length: panels - 1 }, (_, i) => x - w / 2 + (w / panels) * (i + 1))
      const parts = [
        staticBox([w - KICK_INSET * 2, KICK_HEIGHT + 0.04, d - KICK_INSET * 2], [x, KICK_HEIGHT / 2 + 0.02, z], '#2a2724'),
        staticBox([w, h - KICK_HEIGHT, d], [x, h / 2 + KICK_HEIGHT / 2, z], wall),
        // 目地は壁面から 6mm だけ出した細い線
        ...joints.map((jointX) =>
          staticBox([0.025, h - KICK_HEIGHT - 0.04, d + 0.012], [jointX, h / 2 + KICK_HEIGHT / 2, z], '#a39d94'),
        ),
        staticBox([w + SLAB_OVERHANG * 2, SLAB_HEIGHT, d + SLAB_OVERHANG * 2], [x, h + SLAB_HEIGHT / 2, z], '#34302c'),
      ]
      if (!sign) return parts
      const boardY = SHELF_Y + BOARD.height / 2 - 0.01
      return [
        ...parts,
        staticBox([BOARD.width, BOARD.height, BOARD.depth], [x, boardY, z], '#f1ede5'),
        staticBox([PAINTING.width + 0.12, PAINTING.height + 0.12, 0.05], [x, boardY, z + BOARD.depth / 2 + 0.02], '#2a2522'),
      ]
    }),
  )
}

/** 絵 8 枚を 1 メッシュに（1 枚の画像を 8 つに分けて使う） */
function buildPaintings() {
  const { columns, rows } = PAINTING_ATLAS
  return mergeStatic(
    PAINTED_WALLS.map(({ x, z, gallery }, i) => {
      const column = PAINTING_ATLAS.order.indexOf(gallery)
      const row = PAINTED_WALLS.slice(0, i).filter((other) => other.gallery === gallery).length % rows
      const plane = new PlaneGeometry(PAINTING.width, PAINTING.height)
      const uv = plane.getAttribute('uv')
      for (let v = 0; v < uv.count; v += 1) {
        uv.setXY(v, (column + uv.getX(v)) / columns, (row + uv.getY(v)) / rows)
      }
      // 額縁の面から 6mm 手前
      plane.translate(x, SHELF_Y + BOARD.height / 2 - 0.01, z + BOARD.depth / 2 + 0.051)
      plane.setAttribute('color', new BufferAttribute(new Float32Array(uv.count * 3).fill(1), 3))
      return plane
    }),
  )
}

/** 台の上の小品。絵のある壁は両端だけに置く */
function buildShelfPlacements() {
  let variant = 0
  return DISPLAY_WALLS.flatMap(({ x, z, width, gallery }) => {
    const span = width / 2 - 1.45
    const offsets = GALLERY_LOOKS[gallery].sign ? [-span, span] : [-span, 0, span]
    return offsets.map((offset) => {
      const placement = {
        position: [x + offset, SHELF_Y, z] as [number, number, number],
        variant: variant % SHELF_SCULPTURE_VARIANT_COUNT,
      }
      variant += 1
      return placement
    })
  })
}

export function Buildings() {
  const walls = useMemo(() => buildDisplayWalls(), [])
  const paintings = useMemo(() => buildPaintings(), [])
  const shelf = useMemo(() => buildShelfPlacements(), [])
  useEffect(() => () => {
    walls.dispose()
    paintings.dispose()
  }, [walls, paintings])

  return (
    <group>
      <mesh castShadow receiveShadow geometry={walls}>
        <meshStandardMaterial vertexColors map={getPlasterTexture()} roughness={0.82} />
      </mesh>
      <mesh geometry={paintings}>
        <meshStandardMaterial map={getPaintingAtlas()} roughness={0.9} />
      </mesh>
      {PAINTED_WALLS.map(({ x, z, depth, gallery }) => (
        <Text
          key={`${x}-${z}`}
          color="#fbf7ee"
          fontSize={0.6}
          letterSpacing={0.06}
          anchorX="center"
          anchorY="middle"
          position={[x, DISPLAY_WALL_HEIGHT / 2 + 0.05, z + depth / 2 + 0.006]}
        >
          {GALLERY_LOOKS[gallery].sign}
        </Text>
      ))}
      {shelf.map(({ position, variant }) => (
        <group key={position.join('-')} position={position}>
          <ShelfSculpture variant={variant} />
        </group>
      ))}
    </group>
  )
}
