import { getCachedAppEdition } from './appEdition'

export type VenueId = 'museum' | 'club'

export type VenueTheme = {
  backgroundColor: string
  fogColor: string
  fogNear: number
  fogFar: number
  ambientIntensity: number
  hemisphereSky: string
  hemisphereGround: string
  hemisphereIntensity: number
  directionalIntensity: number
  directionalPosition: [number, number, number]
  pointLights: Array<{
    color: string
    intensity: number
    position: [number, number, number]
    distance: number
  }>
}

/** Museum 外周〜プラザの表面色 */
export type MuseumSurfaceLook = {
  oceanColor: string
  oceanRoughness: number
  oceanMetalness: number
  groundOuterColor: string
  groundInnerColor: string
  groundJointColor: string
  plazaBaseColor: string
  plazaTileA: string
  plazaTileB: string
}

const MUSEUM_THEME: VenueTheme = {
  backgroundColor: '#e7e5e4',
  fogColor: '#e7e5e4',
  fogNear: 70,
  fogFar: 150,
  ambientIntensity: 0.82,
  hemisphereSky: '#ffffff',
  hemisphereGround: '#d6d3d1',
  hemisphereIntensity: 0.9,
  directionalIntensity: 1.45,
  directionalPosition: [18, 24, 12],
  pointLights: [],
}

/** Trait Hunt (/v2): 宇宙ステーション。設備の灯りは床の光だまりで見せ、点光源は中央の 1 つだけ */
const MATCH_HALL_THEME: VenueTheme = {
  backgroundColor: '#060a14',
  fogColor: '#0c1626',
  fogNear: 75,
  fogFar: 175,
  ambientIntensity: 0.8,
  hemisphereSky: '#d6e8f7',
  hemisphereGround: '#3f5163',
  hemisphereIntensity: 1,
  directionalIntensity: 1.5,
  directionalPosition: [14, 26, 10],
  pointLights: [{ color: '#cfeaff', intensity: 50, position: [0, 10, -8], distance: 50 }],
}

/** 点光源は 3 つだけ。場所ごとの明るさは床の光だまり（modelKit の pool）で見せる */
const CLUB_THEME: VenueTheme = {
  backgroundColor: '#0d0912',
  fogColor: '#150f1e',
  fogNear: 58,
  fogFar: 130,
  ambientIntensity: 0.75,
  hemisphereSky: '#d9c4f0',
  hemisphereGround: '#4a3350',
  hemisphereIntensity: 0.95,
  directionalIntensity: 1,
  directionalPosition: [9, 24, 14],
  pointLights: [
    { color: '#c08bff', intensity: 60, position: [0, 6, 2], distance: 34 },
    { color: '#ff7ab8', intensity: 45, position: [-28, 4.5, -33], distance: 24 },
    { color: '#6fbcff', intensity: 45, position: [28, 4.5, -33], distance: 24 },
  ],
}

const MUSEUM_SURFACE: MuseumSurfaceLook = {
  oceanColor: '#0a0a0a',
  oceanRoughness: 0.82,
  oceanMetalness: 0.05,
  groundOuterColor: '#b4ada4',
  groundInnerColor: '#a29b92',
  groundJointColor: '#817a72',
  plazaBaseColor: '#a59e94',
  plazaTileA: '#d6d0c6',
  plazaTileB: '#c6bfb4',
}

export function isMatchHallVenue(venueId: VenueId = 'museum') {
  return venueId === 'museum' && getCachedAppEdition() === 'v2'
}

export function getVenueTheme(venueId: VenueId): VenueTheme {
  if (venueId === 'club') return CLUB_THEME
  if (isMatchHallVenue(venueId)) return MATCH_HALL_THEME
  return MUSEUM_THEME
}

export function getMuseumSurfaceLook(): MuseumSurfaceLook {
  return MUSEUM_SURFACE
}

export function getVenueLabel(venueId: VenueId) {
  if (venueId === 'club') return 'After Hours'
  if (isMatchHallVenue(venueId)) return 'Space Station'
  return 'Museum'
}
