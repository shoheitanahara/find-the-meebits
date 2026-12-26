/** Target hint phrase fragments — Japanese (array lengths must match English). */

export type MapZone = 'entrance' | 'front' | 'center' | 'back' | 'west' | 'east'

export type VenueHintPhrases = {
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

export const MUSEUM_HINT_PHRASES_JA: VenueHintPhrases = {
  prefixes: [
    'ここだけの話、',
    'ねえ、',
    'こっそり教えるけど、',
    '小耳に挟んだんだけど、',
    'ヒントを言うと、',
  ],
  veryClose: ['すぐ近くにいるよ。探してみて'],
  zone: {
    entrance: ['入口エリアにいるよ'],
    front: ['黄色の展示室にいるよ'],
    center: ['中央ホールにいるよ'],
    back: ['緑の展示室にいるよ'],
    west: ['青の展示室にいるよ'],
    east: ['赤の展示室にいるよ'],
  },
  sameZone: {
    entrance: ['あなたと同じ入口エリアにいるよ。探してみて'],
    front: ['あなたと同じ黄色の展示室にいるよ。探してみて'],
    center: ['あなたと同じ中央ホールにいるよ。探してみて'],
    back: ['あなたと同じ緑の展示室にいるよ。探してみて'],
    west: ['あなたと同じ青の展示室にいるよ。探してみて'],
    east: ['あなたと同じ赤の展示室にいるよ。探してみて'],
  },
  farZone: {
    entrance: ['ここから遠い、入口エリアにいるよ'],
    front: ['ここから遠い、黄色の展示室にいるよ'],
    center: ['ここから遠い、中央ホールにいるよ'],
    back: ['ここから遠い、緑の展示室にいるよ'],
    west: ['ここから遠い、青の展示室にいるよ'],
    east: ['ここから遠い、赤の展示室にいるよ'],
  },
  outside: {
    entrance: ['ガラス壁の外、正面入口のあたりにいるよ'],
    front: ['ガラス壁の外、黄色の展示室の向こうにいるよ'],
    center: ['ガラス壁の外、中央ホールの向こうにいるよ'],
    back: ['ガラス壁の外、緑の展示室の向こうにいるよ'],
    west: ['ガラス壁の外、青の展示室の向こうにいるよ'],
    east: ['ガラス壁の外、赤の展示室の向こうにいるよ'],
  },
}

export const STATION_HINT_PHRASES_JA: VenueHintPhrases = {
  prefixes: [
    'ここだけの話、',
    'ねえ、',
    '乗組員のうわさだと、',
    '無線で聞いたんだけど、',
    'ヒントを言うと、',
  ],
  veryClose: ['すぐ近くにいるよ。探してみて'],
  zone: {
    entrance: ['入口のドックにいるよ'],
    front: ['黄色い貨物室にいるよ'],
    center: ['中央デッキにいるよ'],
    back: ['緑の温室にいるよ'],
    west: ['青い研究室にいるよ'],
    east: ['赤い機関室にいるよ'],
  },
  sameZone: {
    entrance: ['あなたと同じ入口のドックにいるよ。探してみて'],
    front: ['あなたと同じ黄色い貨物室にいるよ。探してみて'],
    center: ['あなたと同じ中央デッキにいるよ。探してみて'],
    back: ['あなたと同じ緑の温室にいるよ。探してみて'],
    west: ['あなたと同じ青い研究室にいるよ。探してみて'],
    east: ['あなたと同じ赤い機関室にいるよ。探してみて'],
  },
  farZone: {
    entrance: ['ここから遠い、入口のドックにいるよ'],
    front: ['ここから遠い、黄色い貨物室にいるよ'],
    center: ['ここから遠い、中央デッキにいるよ'],
    back: ['ここから遠い、緑の温室にいるよ'],
    west: ['ここから遠い、青い研究室にいるよ'],
    east: ['ここから遠い、赤い機関室にいるよ'],
  },
  outside: {
    entrance: ['ガラス壁の外の星空デッキ、正面入口のあたりにいるよ'],
    front: ['ガラス壁の外の星空デッキ、黄色い貨物室の向こうにいるよ'],
    center: ['ガラス壁の外の星空デッキ、中央デッキの向こうにいるよ'],
    back: ['ガラス壁の外の星空デッキ、緑の温室の向こうにいるよ'],
    west: ['ガラス壁の外の星空デッキ、青い研究室の向こうにいるよ'],
    east: ['ガラス壁の外の星空デッキ、赤い機関室の向こうにいるよ'],
  },
}

export const CLUB_HINT_PHRASES_JA: VenueHintPhrases = {
  prefixes: [
    'ここだけの話、',
    'ねえ、',
    '小耳に挟んだんだけど、',
    'フロアの噂だと、',
    'こっそり教えるけど、',
  ],
  veryClose: ['この人混みのすぐ近くにいるよ。探してみて'],
  zone: {
    entrance: ['入口の近くにいるよ'],
    front: ['ダンスフロアの手前にいるよ'],
    center: ['ダンスフロアにいるよ'],
    back: ['奥のDJとバーのあたりにいるよ'],
    west: ['赤いラウンジにいるよ'],
    east: ['青いラウンジにいるよ'],
  },
  sameZone: {
    entrance: ['あなたと同じ入口の近くにいるよ。探してみて'],
    front: ['あなたと同じダンスフロアの手前にいるよ。探してみて'],
    center: ['あなたと同じダンスフロアにいるよ。探してみて'],
    back: ['あなたと同じ奥のDJとバーのあたりにいるよ。探してみて'],
    west: ['あなたと同じ赤いラウンジにいるよ。探してみて'],
    east: ['あなたと同じ青いラウンジにいるよ。探してみて'],
  },
  outside: EMPTY_OUTSIDE,
  farZone: {
    entrance: ['ここから遠い、入口の近くにいるよ'],
    front: ['ここから遠い、ダンスフロアの手前にいるよ'],
    center: ['ここから遠い、ダンスフロアにいるよ'],
    back: ['ここから遠い、奥のDJとバーのあたりにいるよ'],
    west: ['ここから遠い、赤いラウンジにいるよ'],
    east: ['ここから遠い、青いラウンジにいるよ'],
  },
}
