import { getLocale } from '../locale'
import {
  CLUB_CREATOR_DIALOGUE_JA,
  CLUB_FIRST_MEETING_JA,
  CLUB_RETURNING_JA,
  CLUB_TARGET_FOUND_JA,
} from './clubJa'
import {
  MUSEUM_CREATOR_DIALOGUE_JA,
  MUSEUM_FIRST_MEETING_JA,
  MUSEUM_RETURNING_JA,
  MUSEUM_TARGET_FOUND_JA,
} from './museumJa'
import {
  CLUB_CREATOR_DIALOGUE_LINES,
  CLUB_FIRST_MEETING_DIALOGUE,
  CLUB_RETURNING_DIALOGUE,
  CLUB_TARGET_FOUND_LINES,
} from '../../npc/npcClubDialogue'
import {
  MUSEUM_FIRST_MEETING_DIALOGUE,
  MUSEUM_RETURNING_DIALOGUE,
  MUSEUM_TARGET_FOUND_LINES,
} from '../../npc/npcDialoguePool'
import type { DialogueLine } from '../../npc/npcTypes'
import { isMatchHallVenue, type VenueId } from '../../game/venueConfig'

/** 宇宙ステーション（Trait Hunt）では、美術館のセリフの場所の呼び名だけを言い換える */
const STATION_WORDS: ReadonlyArray<readonly [RegExp, string]> = [
  [/(museum|gallery)/g, 'station'],
  [/admiring the sculptures/g, 'watching the stars'],
  [/for the art and/g, 'for the stars and'],
  [/彫刻を眺めてた/g, '星を眺めてた'],
  [/ギャラリー|ミュージアム/g, 'ステーション'],
  [/アート/g, '星空'],
  [/館内/g, '船内'],
]

const stationLines = new Map<readonly string[], string[]>()

function forVenue(venueId: VenueId, lines: readonly string[]): string[] {
  if (!isMatchHallVenue(venueId)) return lines as string[]
  let converted = stationLines.get(lines)
  if (!converted) {
    converted = lines.map((line) => STATION_WORDS.reduce((text, [from, to]) => text.replace(from, to), line))
    stationLines.set(lines, converted)
  }
  return converted
}

export function getFirstMeetingDialogue(venueId: VenueId): string[] {
  if (getLocale() === 'ja') {
    return venueId === 'club' ? CLUB_FIRST_MEETING_JA : forVenue(venueId, MUSEUM_FIRST_MEETING_JA)
  }

  return venueId === 'club' ? CLUB_FIRST_MEETING_DIALOGUE : forVenue(venueId, MUSEUM_FIRST_MEETING_DIALOGUE)
}

export function getReturningDialogue(venueId: VenueId): string[] {
  if (getLocale() === 'ja') {
    return venueId === 'club' ? CLUB_RETURNING_JA : forVenue(venueId, MUSEUM_RETURNING_JA)
  }

  return venueId === 'club' ? CLUB_RETURNING_DIALOGUE : forVenue(venueId, MUSEUM_RETURNING_DIALOGUE)
}

export function getTargetFoundLines(venueId: VenueId): readonly string[] {
  if (getLocale() === 'ja') {
    return venueId === 'club' ? CLUB_TARGET_FOUND_JA : forVenue(venueId, MUSEUM_TARGET_FOUND_JA)
  }

  return venueId === 'club' ? CLUB_TARGET_FOUND_LINES : forVenue(venueId, MUSEUM_TARGET_FOUND_LINES)
}

export function getMuseumCreatorDialogueJa(): DialogueLine[] {
  return MUSEUM_CREATOR_DIALOGUE_JA
}

export function getClubCreatorDialogue(): DialogueLine[] {
  return getLocale() === 'ja' ? CLUB_CREATOR_DIALOGUE_JA : CLUB_CREATOR_DIALOGUE_LINES
}
