/**
 * 屋外アトラクション（Mt. Meeb・フィッシング）の時間帯ライティング。
 * パークと同じ時間帯（パークで選んだ時間帯 → なければ端末の時刻）で、昼の見た目を基準に明るさと色を変える。
 * 遊べる明るさは残す（夜でも足場や魚が見える程度）。
 */
import { getParkTimeOfDayFromDate, mixHex, type ParkTimeOfDay } from '../top/parkTimeOfDay'

const STORAGE_KEY = 'meebits.parkTimeOfDay'

/** パークで時間帯を選んだら、アトラクションでも同じにする（タブを閉じるまで） */
export function rememberParkTimeOfDay(period: ParkTimeOfDay) {
  try {
    sessionStorage.setItem(STORAGE_KEY, period)
  } catch {
    // 保存できなくても、パーク内はそのまま
  }
}

/** いまの時間帯（パークで選んだもの、なければ端末の時刻） */
export function getSharedTimeOfDay(): ParkTimeOfDay {
  try {
    const saved = sessionStorage.getItem(STORAGE_KEY)
    if (saved === 'morning' || saved === 'noon' || saved === 'evening' || saved === 'night') return saved
  } catch {
    // 読めなければ端末の時刻
  }
  return getParkTimeOfDayFromDate()
}

export type OutdoorLook = {
  background: string
  fog: string
  ambient: number
  ambientColor: string
  hemiSky: string
  hemiGround: string
  hemiIntensity: number
  sunIntensity: number
  sunColor: string
  /** 補助光・水面などの明るさにかける倍率 */
  fill: number
  showStars: boolean
}

/** 昼の見た目（base）から、時間帯の見た目を作る */
export function applyOutdoorTimeOfDay(base: OutdoorLook, period: ParkTimeOfDay): OutdoorLook {
  switch (period) {
    case 'noon':
      return base
    case 'morning':
      return {
        ...base,
        background: mixHex(base.background, '#f0c8a8', 0.3),
        fog: mixHex(base.fog, '#f0d0b8', 0.3),
        ambient: base.ambient * 0.85,
        ambientColor: mixHex(base.ambientColor, '#ffe0c8', 0.3),
        hemiSky: mixHex(base.hemiSky, '#ffd8c0', 0.3),
        hemiIntensity: base.hemiIntensity * 0.85,
        sunIntensity: base.sunIntensity * 0.85,
        sunColor: mixHex(base.sunColor, '#ffc890', 0.45),
        fill: base.fill * 0.9,
      }
    case 'evening':
      return {
        ...base,
        background: mixHex(base.background, '#b85a40', 0.55),
        fog: mixHex(base.fog, '#a85840', 0.5),
        ambient: base.ambient * 0.62,
        ambientColor: mixHex(base.ambientColor, '#ffb090', 0.4),
        hemiSky: mixHex(base.hemiSky, '#e08868', 0.45),
        hemiGround: mixHex(base.hemiGround, '#3a1c18', 0.3),
        hemiIntensity: base.hemiIntensity * 0.62,
        sunIntensity: base.sunIntensity * 0.6,
        sunColor: mixHex(base.sunColor, '#ff8048', 0.55),
        fill: base.fill * 0.7,
      }
    case 'night':
      return {
        ...base,
        background: mixHex(base.background, '#081226', 0.82),
        fog: mixHex(base.fog, '#0e1a32', 0.78),
        ambient: base.ambient * 0.55,
        ambientColor: mixHex(base.ambientColor, '#8a98d0', 0.5),
        hemiSky: mixHex(base.hemiSky, '#3a4c80', 0.6),
        hemiGround: mixHex(base.hemiGround, '#0a0a18', 0.5),
        hemiIntensity: base.hemiIntensity * 0.6,
        sunIntensity: base.sunIntensity * 0.38,
        sunColor: mixHex(base.sunColor, '#9aaee8', 0.6),
        fill: base.fill * 0.55,
        showStars: true,
      }
  }
}
