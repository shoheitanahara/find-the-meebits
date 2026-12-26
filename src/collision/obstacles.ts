import type { VenueId } from '../game/venueConfig'
import {
  getPlazaGlassCornerPosts,
  getPlazaGlassWallSegments,
} from '../world/plazaGlassWallConfig'
import { DISPLAY_WALLS } from '../world/museumGalleries'
import {
  BENCH_POSITIONS,
  RULE_BOARD,
  SCULPTURE_PLACEMENTS,
  SIGNBOARD_POSITION,
  STAGE,
  VRM_SCULPTURE_PLACEMENTS,
} from '../world/worldLandmarks'
import {
  CLUB_BAR_PLACEMENTS,
  CLUB_COLLISION,
  CLUB_ENTRANCE_SIGN,
  CLUB_FEATURES,
  CLUB_LOUNGE_PLACEMENTS,
  CLUB_ROOM,
  CLUB_DJ_BOOTH_POSITION,
  CLUB_SPEAKER_PLACEMENTS,
  CLUB_VRM_SCULPTURE_PLACEMENTS,
  clubWorldFootprint,
} from '../world/clubLandmarks'

export type ObstacleBox = {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

const CENTER_CORRIDOR_GAP = 6

function boxFromCenter(
  centerX: number,
  centerZ: number,
  width: number,
  depth: number,
  padding = 0,
): ObstacleBox {
  const halfWidth = width / 2 + padding
  const halfDepth = depth / 2 + padding

  return {
    minX: centerX - halfWidth,
    maxX: centerX + halfWidth,
    minZ: centerZ - halfDepth,
    maxZ: centerZ + halfDepth,
  }
}

function splitBoxesFromCenter(
  centerZ: number,
  totalWidth: number,
  depth: number,
  gap = CENTER_CORRIDOR_GAP,
  padding = 0,
): ObstacleBox[] {
  const wingWidth = (totalWidth - gap) / 2
  const offsetX = gap / 2 + wingWidth / 2

  return [
    boxFromCenter(-offsetX, centerZ, wingWidth, depth, padding),
    boxFromCenter(offsetX, centerZ, wingWidth, depth, padding),
  ]
}

function clubOrientedObstacle(
  centerX: number,
  centerZ: number,
  localWidth: number,
  localDepth: number,
  rotationY: number,
  padding = 0,
): ObstacleBox {
  const { width, depth } = clubWorldFootprint(localWidth, localDepth, rotationY)
  return boxFromCenter(centerX, centerZ, width, depth, padding)
}

function buildClubDjBoothObstacles(): ObstacleBox[] {
  const [centerX, , centerZ] = CLUB_DJ_BOOTH_POSITION
  const layout = CLUB_COLLISION.djBooth

  return [
    boxFromCenter(
      centerX,
      centerZ + layout.counter.offsetZ,
      layout.counter.width,
      layout.counter.depth,
      0.08,
    ),
    boxFromCenter(
      centerX - layout.sideCabinet.offsetX,
      centerZ + layout.sideCabinet.offsetZ,
      layout.sideCabinet.width,
      layout.sideCabinet.depth,
      0.06,
    ),
    boxFromCenter(
      centerX + layout.sideCabinet.offsetX,
      centerZ + layout.sideCabinet.offsetZ,
      layout.sideCabinet.width,
      layout.sideCabinet.depth,
      0.06,
    ),
  ]
}

/** 部屋の壁の外側をふさぐ厚み。外に人が立たないようにする */
const CLUB_WALL_THICKNESS = 20

function buildClubObstacles(): ObstacleBox[] {
  const { halfX, backZ, frontZ } = CLUB_ROOM
  const t = CLUB_WALL_THICKNESS
  const depth = frontZ - backZ + t * 2
  const midZ = (frontZ + backZ) / 2
  const sign = CLUB_ENTRANCE_SIGN
  return [
    boxFromCenter(0, backZ - t / 2, halfX * 2 + t * 2, t, 0.5),
    boxFromCenter(-halfX - t / 2, midZ, t, depth, 0.5),
    boxFromCenter(halfX + t / 2, midZ, t, depth, 0.5),
    ...splitBoxesFromCenter(sign.z, sign.gap + sign.width * 2, sign.depth, sign.gap, 0.08),
    ...[
      ...CLUB_LOUNGE_PLACEMENTS,
      ...CLUB_SPEAKER_PLACEMENTS,
      ...CLUB_BAR_PLACEMENTS,
      ...CLUB_FEATURES,
    ].map(({ position, footprint, rotationY }) =>
      clubOrientedObstacle(position[0], position[2], footprint[0], footprint[1], rotationY, 0.08),
    ),
    ...CLUB_VRM_SCULPTURE_PLACEMENTS.map(({ position }) =>
      boxFromCenter(position[0], position[2], CLUB_COLLISION.sculpture.width, CLUB_COLLISION.sculpture.depth, 0.1),
    ),
    ...buildClubDjBoothObstacles(),
  ]
}

function buildMuseumObstacles(): ObstacleBox[] {
  return [
    ...DISPLAY_WALLS.map(({ x, z, width, depth }) => boxFromCenter(x, z, width, depth, 0.1)),
    ...BENCH_POSITIONS.map((position) => boxFromCenter(position[0], position[2], 3.2, 0.8, 0.05)),
    ...SCULPTURE_PLACEMENTS.map(({ position }) => boxFromCenter(position[0], position[2], 2.8, 2.8, 0.1)),
    ...VRM_SCULPTURE_PLACEMENTS.map(({ position }) =>
      boxFromCenter(position[0], position[2], 2.8, 2.8, 0.1),
    ),
    ...splitBoxesFromCenter(STAGE.z, STAGE.totalWidth, STAGE.depth, STAGE.gap, 0.1),
    boxFromCenter(SIGNBOARD_POSITION[0], SIGNBOARD_POSITION[2], 4.2, 3.2, 0.1),
    ...splitBoxesFromCenter(RULE_BOARD.z, RULE_BOARD.gap + RULE_BOARD.panelWidth * 2, 0.5, RULE_BOARD.gap, 0.1),
    // プラザ外周ガラス壁（正面中央の入口・各辺の開口は衝突なし）
    ...getPlazaGlassWallSegments().map((segment) =>
      boxFromCenter(segment.position[0], segment.position[2], segment.size[0], segment.size[2], 0.06),
    ),
    ...getPlazaGlassCornerPosts().map((segment) =>
      boxFromCenter(segment.position[0], segment.position[2], segment.size[0], segment.size[2], 0.04),
    ),
  ]
}

const obstacleCache = new Map<VenueId, ObstacleBox[]>()

/** 配置は固定なので会場ごとに 1 回だけ組み立てる（毎フレーム・全 NPC から呼ばれる） */
export function getWorldObstacles(venueId: VenueId = 'museum'): ObstacleBox[] {
  let obstacles = obstacleCache.get(venueId)
  if (!obstacles) {
    obstacles = venueId === 'club' ? buildClubObstacles() : buildMuseumObstacles()
    obstacleCache.set(venueId, obstacles)
  }
  return obstacles
}

/** @deprecated Use getWorldObstacles(venueId) */
export const WORLD_OBSTACLES = getWorldObstacles('museum')
