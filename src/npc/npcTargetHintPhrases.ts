import { isMatchHallVenue, type VenueId } from '../game/venueConfig'
import { isJapanese } from '../i18n/locale'
import { CLUB_HINT_PHRASES_JA, MUSEUM_HINT_PHRASES_JA, STATION_HINT_PHRASES_JA } from '../i18n/dialogue/hintPhrasesJa'

export type MapZone = 'entrance' | 'front' | 'center' | 'back' | 'west' | 'east'

type VenueHintPhrases = {
  zone: Record<MapZone, string[]>
  sameZone: Record<MapZone, string[]>
  farZone: Record<MapZone, string[]>
  /** 建物の外にいるとき（美術館 / 宇宙ステーションのみ） */
  outside: Record<MapZone, string[]>
  veryClose: string[]
  prefixes: string[]
}

/** クラブには建物の外がない */
const EMPTY_OUTSIDE: Record<MapZone, string[]> = {
  entrance: [],
  front: [],
  center: [],
  back: [],
  west: [],
  east: [],
}

const MUSEUM_HINT_PHRASES: VenueHintPhrases = {
  prefixes: [
    'Between us,',
    'Hey —',
    'I probably should not say this, but',
    'Someone told me —',
    'If it helps,',
  ],
  veryClose: ['somewhere near you. Keep looking'],
  zone: {
    entrance: ['near the entrance', 'in the entrance area'],
    front: ['in the Yellow Gallery'],
    center: ['in the Central Hall'],
    back: ['in the Green Gallery'],
    west: ['in the Blue Gallery'],
    east: ['in the Red Gallery'],
  },
  sameZone: {
    entrance: ['here in the entrance area with you. Keep looking'],
    front: ['here in the Yellow Gallery with you. Keep looking'],
    center: ['here in the Central Hall with you. Keep looking'],
    back: ['here in the Green Gallery with you. Keep looking'],
    west: ['here in the Blue Gallery with you. Keep looking'],
    east: ['here in the Red Gallery with you. Keep looking'],
  },
  farZone: {
    entrance: ['far from here, over in the entrance area'],
    front: ['far from here, over in the Yellow Gallery'],
    center: ['far from here, over in the Central Hall'],
    back: ['far from here, over in the Green Gallery'],
    west: ['far from here, over in the Blue Gallery'],
    east: ['far from here, over in the Red Gallery'],
  },
  outside: {
    entrance: ['outside the glass walls, near the front entrance'],
    front: ['outside the glass walls, past the Yellow Gallery'],
    center: ['outside the glass walls, past the Central Hall'],
    back: ['outside the glass walls, past the Green Gallery'],
    west: ['outside the glass walls, past the Blue Gallery'],
    east: ['outside the glass walls, past the Red Gallery'],
  },
}

const STATION_HINT_PHRASES: VenueHintPhrases = {
  prefixes: [
    'Between us,',
    'Hey —',
    'Crew talk:',
    'I overheard on the radio —',
    'If it helps,',
  ],
  veryClose: ['somewhere near you. Keep looking'],
  zone: {
    entrance: ['at the dock by the entrance'],
    front: ['in the Yellow Cargo Bay'],
    center: ['on the Main Deck'],
    back: ['in the Greenhouse'],
    west: ['in the Blue Lab'],
    east: ['in the Red Engine Room'],
  },
  sameZone: {
    entrance: ['here at the dock by the entrance with you. Keep looking'],
    front: ['here in the Yellow Cargo Bay with you. Keep looking'],
    center: ['here on the Main Deck with you. Keep looking'],
    back: ['here in the Greenhouse with you. Keep looking'],
    west: ['here in the Blue Lab with you. Keep looking'],
    east: ['here in the Red Engine Room with you. Keep looking'],
  },
  farZone: {
    entrance: ['far from here, over at the dock by the entrance'],
    front: ['far from here, over in the Yellow Cargo Bay'],
    center: ['far from here, over on the Main Deck'],
    back: ['far from here, over in the Greenhouse'],
    west: ['far from here, over in the Blue Lab'],
    east: ['far from here, over in the Red Engine Room'],
  },
  outside: {
    entrance: ['out on the star deck, near the front entrance'],
    front: ['out on the star deck, past the Yellow Cargo Bay'],
    center: ['out on the star deck, past the Main Deck'],
    back: ['out on the star deck, past the Greenhouse'],
    west: ['out on the star deck, past the Blue Lab'],
    east: ['out on the star deck, past the Red Engine Room'],
  },
}

const CLUB_HINT_PHRASES: VenueHintPhrases = {
  prefixes: [
    'Keep this quiet, but',
    'Hey —',
    'I overheard —',
    'Word on the floor:',
    'Between us,',
  ],
  veryClose: ['somewhere close in this crowd. Keep looking'],
  zone: {
    entrance: ['near the entrance'],
    front: ['just inside, before the dance floor'],
    center: ['on the dance floor'],
    back: ['in the back, around the DJ and the bars'],
    west: ['in the Red Lounge'],
    east: ['in the Blue Lounge'],
  },
  sameZone: {
    entrance: ['here by the entrance with you. Keep looking'],
    front: ['just before the dance floor, like you. Keep looking'],
    center: ['here on the dance floor with you. Keep looking'],
    back: ['back here with you, around the DJ and the bars. Keep looking'],
    west: ['here in the Red Lounge with you. Keep looking'],
    east: ['here in the Blue Lounge with you. Keep looking'],
  },
  outside: EMPTY_OUTSIDE,
  farZone: {
    entrance: ['far from here, back by the entrance'],
    front: ['far from here, just before the dance floor'],
    center: ['far from here, on the dance floor'],
    back: ['far from here, in the back by the DJ and the bars'],
    west: ['far from here, over in the Red Lounge'],
    east: ['far from here, over in the Blue Lounge'],
  },
}

export function getVenueHintPhrases(venueId: VenueId): VenueHintPhrases {
  const ja = isJapanese()
  if (venueId === 'club') return ja ? CLUB_HINT_PHRASES_JA : CLUB_HINT_PHRASES
  if (isMatchHallVenue(venueId)) return ja ? STATION_HINT_PHRASES_JA : STATION_HINT_PHRASES
  return ja ? MUSEUM_HINT_PHRASES_JA : MUSEUM_HINT_PHRASES
}
