import type { Vector3Tuple } from '../types/game'
import type { VenueId } from '../game/venueConfig'
import { isJapanese } from '../i18n/locale'
import { LANDMARK_PHRASE_JA } from '../i18n/dialogue/landmarkPhrasesJa'
import { getGalleryAt, isOutsideHall, type GalleryId } from '../world/museumGalleries'
import { getClubZone } from '../world/clubLandmarks'
import { buildHintLandmarksForVenue } from '../world/worldLandmarks'
import { getVenueHintPhrases, type MapZone } from './npcTargetHintPhrases'

/** かなり近いときだけ「すぐ近く」ヒント */
const VERY_CLOSE_DISTANCE = 14
/** ランドマーク（彫刻など）— エリア内の目印 */
const LANDMARK_RADIUS = 10
/** 別エリアかつ遠いときは、エリア名だけに留める */
const FAR_ACROSS_VENUE = 48
/** 目印の名前まで教える割合。残りは部屋の名前だけ（毎回場所が決まると簡単すぎる） */
const LANDMARK_HINT_RATE = 0.75

const GALLERY_ZONE: Record<GalleryId, MapZone> = {
  entrance: 'entrance',
  yellow: 'front',
  center: 'center',
  green: 'back',
  blue: 'west',
  red: 'east',
}

/** 床の色が変わる境目で分ける */
function getZone(venueId: VenueId, x: number, z: number): MapZone {
  return venueId === 'museum' ? GALLERY_ZONE[getGalleryAt(x, z)] : getClubZone(x, z)
}

export function buildTargetLocationHint(
  playerPosition: Vector3Tuple,
  targetPosition: Vector3Tuple,
  seed = 0,
  venueId: VenueId = 'museum',
): string {
  const landmarks = buildHintLandmarksForVenue(venueId)
  const phrases = getVenueHintPhrases(venueId)
  const targetX = targetPosition[0]
  const targetZ = targetPosition[2]
  const distance = Math.hypot(targetX - playerPosition[0], targetZ - playerPosition[2])
  const prefix = pickFrom(phrases.prefixes, seed)
  const ja = isJapanese()

  if (distance < VERY_CLOSE_DISTANCE) {
    const phrase = pickFrom(phrases.veryClose, seed + 1)
    return ja ? `${prefix}ターゲットは${phrase}。` : `${prefix} your target is ${phrase}.`
  }

  const targetZone = getZone(venueId, targetX, targetZ)
  if (venueId === 'museum' && isOutsideHall(targetX, targetZ)) {
    const phrase = pickFrom(phrases.outside[targetZone], seed + 6)
    return ja ? `${prefix}ターゲットは${phrase}。` : `${prefix} your target is ${phrase}.`
  }

  const namesLandmark = seededUnit(seed + 5) < LANDMARK_HINT_RATE
  const landmarkPhrase = namesLandmark
    ? getNearestLandmarkPhrase(targetX, targetZ, seed + 2, landmarks)
    : null
  if (landmarkPhrase) {
    return ja
      ? `${prefix}ターゲットは${landmarkPhrase}。`
      : `${prefix} your target is ${landmarkPhrase}.`
  }

  const playerZone = getZone(venueId, playerPosition[0], playerPosition[2])

  if (targetZone === playerZone) {
    const phrase = pickFrom(phrases.sameZone[targetZone], seed + 3)
    return ja ? `${prefix}ターゲットは${phrase}。` : `${prefix} your target is ${phrase}.`
  }

  if (distance >= FAR_ACROSS_VENUE) {
    const phrase = pickFrom(phrases.farZone[targetZone], seed + 4)
    return ja ? `${prefix}ターゲットは${phrase}。` : `${prefix} your target is ${phrase}.`
  }

  const phrase = pickFrom(phrases.zone[targetZone], seed + 4)
  return ja ? `${prefix}ターゲットは${phrase}。` : `${prefix} your target is ${phrase}.`
}

function getNearestLandmarkPhrase(
  x: number,
  z: number,
  seed: number,
  landmarks: ReturnType<typeof buildHintLandmarksForVenue>,
) {
  let nearest: (typeof landmarks)[number] | null = null
  let nearestDistance = LANDMARK_RADIUS

  for (const landmark of landmarks) {
    const distance = Math.hypot(x - landmark.x, z - landmark.z)
    if (distance < nearestDistance) {
      nearest = landmark
      nearestDistance = distance
    }
  }

  if (!nearest) {
    return null
  }

  return localizeLandmarkPhrase(pickFrom(nearest.phrases, seed))
}

function localizeLandmarkPhrase(phrase: string) {
  if (!isJapanese()) {
    return phrase
  }

  return LANDMARK_PHRASE_JA[phrase] ?? phrase
}

function pickFrom<T>(options: T[], seed: number) {
  const index = Math.abs(Math.floor(Math.sin(seed * 12.9898) * 43758.5453)) % options.length
  return options[index]
}

function seededUnit(seed: number) {
  const value = Math.sin(seed * 12.9898) * 43758.5453
  return value - Math.floor(value)
}
