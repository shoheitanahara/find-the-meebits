/** メニュー（スタート画面・ヒント・クリア・時間切れ）の配色。会場の色に合わせる */
import { isMatchHallVenue, type VenueId } from '../game/venueConfig'

const MUSEUM_PANEL = {
  backdrop: 'bg-neutral-950/80',
  panel: 'border-white/15 bg-neutral-50 text-neutral-950',
  eyebrow: 'text-neutral-500',
  lead: 'text-neutral-600',
  card: 'border-neutral-200 bg-white',
  cardLabel: 'text-neutral-500',
  modeOn: 'border-neutral-950 bg-neutral-950 text-white',
  modeOff: 'border-neutral-200 bg-neutral-50 text-neutral-700 hover:border-neutral-400',
  modeOnNote: 'text-neutral-300',
  modeOffNote: 'text-neutral-500',
  note: 'text-neutral-500',
  caution: 'text-amber-700',
  outline: 'border-neutral-300 text-neutral-700 hover:border-neutral-950 hover:text-neutral-950',
  primary: 'bg-neutral-950 text-white hover:bg-neutral-700',
  number: 'bg-neutral-950 text-white',
}

export type HuntPanelTheme = Record<keyof typeof MUSEUM_PANEL, string>

const CLUB_PANEL: HuntPanelTheme = {
  backdrop: 'bg-violet-950/85',
  panel: 'border-fuchsia-400/40 bg-neutral-950 text-white',
  eyebrow: 'text-fuchsia-300',
  lead: 'text-neutral-300',
  card: 'border-fuchsia-400/30 bg-violet-950/50',
  cardLabel: 'text-fuchsia-200',
  modeOn: 'border-fuchsia-300 bg-fuchsia-500 text-white',
  modeOff: 'border-fuchsia-400/25 bg-neutral-950 text-neutral-300 hover:border-fuchsia-300',
  modeOnNote: 'text-fuchsia-100',
  modeOffNote: 'text-neutral-400',
  note: 'text-neutral-400',
  caution: 'text-amber-200/90',
  outline: 'border-fuchsia-400/40 text-fuchsia-100 hover:border-fuchsia-300 hover:text-white',
  primary: 'bg-fuchsia-500 text-white hover:bg-fuchsia-400',
  number: 'bg-fuchsia-500 text-white',
}

/** Trait Hunt（宇宙ステーション）。床の誘導灯と同じ水色を差し色にする */
const STATION_PANEL: HuntPanelTheme = {
  backdrop: 'bg-[#050a14]/85',
  panel: 'border-[#6cc4ff]/35 bg-[#0b1522] text-[#eef8fc]',
  eyebrow: 'text-[#7fd4ff]',
  lead: 'text-[#b4c8d6]',
  card: 'border-[#6cc4ff]/20 bg-[#13243a]',
  cardLabel: 'text-[#9fd8f7]',
  modeOn: 'border-[#a5e1ff] bg-[#6cc4ff] text-[#07111d]',
  modeOff: 'border-[#6cc4ff]/20 bg-[#0b1522] text-[#c5d6e2] hover:border-[#6cc4ff]/60',
  modeOnNote: 'text-[#12304a]',
  modeOffNote: 'text-[#8fa6b6]',
  note: 'text-[#8fa6b6]',
  caution: 'text-[#ffd166]',
  outline: 'border-[#6cc4ff]/40 text-[#cfeaff] hover:border-[#6cc4ff] hover:text-white',
  primary: 'bg-[#6cc4ff] text-[#07111d] hover:bg-[#9ad8ff]',
  number: 'bg-[#6cc4ff] text-[#07111d]',
}

export function getHuntPanelTheme(venueId: VenueId): HuntPanelTheme {
  if (venueId === 'club') return CLUB_PANEL
  return isMatchHallVenue(venueId) ? STATION_PANEL : MUSEUM_PANEL
}

/** クリア画面と全制覇画面だけの差し色。ほかは getHuntPanelTheme と同じ考え方 */
const MUSEUM_CLEAR = {
  backdrop: 'bg-neutral-950/75',
  panel: 'border border-white/15 bg-white text-neutral-950',
  eyebrow: 'text-neutral-500',
  title: '',
  sub: '',
  card: 'border-neutral-200 bg-neutral-50',
  cardLabel: 'text-neutral-500',
  body: 'text-neutral-600',
  primary: 'bg-neutral-950 text-white hover:bg-neutral-700',
  note: 'text-neutral-500',
  avatarFrame: 'border-yellow-400 bg-white',
  avatarLabel: 'text-yellow-600',
}

export type HuntClearTheme = Record<keyof typeof MUSEUM_CLEAR, string>

const MUSEUM_CONQUERED: HuntClearTheme = {
  ...MUSEUM_CLEAR,
  panel: 'border-2 border-yellow-400 bg-yellow-50 text-neutral-950',
  eyebrow: 'text-yellow-600',
  title: 'text-yellow-500',
  sub: 'text-neutral-600',
  card: 'border-yellow-300 bg-white',
  cardLabel: 'text-yellow-600',
  body: 'text-neutral-700',
  primary: 'bg-yellow-400 text-neutral-950 hover:bg-yellow-300',
}

const CLUB_CLEAR: HuntClearTheme = {
  backdrop: 'bg-violet-950/85',
  panel: 'border border-fuchsia-400/40 bg-neutral-950 text-white shadow-fuchsia-950/20',
  eyebrow: 'text-fuchsia-300',
  title: '',
  sub: 'text-fuchsia-100',
  card: 'border-fuchsia-400/30 bg-violet-950/50',
  cardLabel: 'text-fuchsia-200',
  body: 'text-neutral-300',
  primary: 'bg-fuchsia-500 text-white hover:bg-fuchsia-400',
  note: 'text-fuchsia-200/70',
  avatarFrame: 'border-fuchsia-400 bg-violet-950',
  avatarLabel: 'text-fuchsia-300',
}

const CLUB_CONQUERED: HuntClearTheme = {
  ...CLUB_CLEAR,
  panel: 'border-2 border-fuchsia-400/70 bg-neutral-950 text-white shadow-fuchsia-950/30',
  title: 'text-fuchsia-300',
  sub: 'text-neutral-300',
  card: 'border-fuchsia-400/35 bg-violet-950/60',
  cardLabel: 'text-fuchsia-300',
}

const STATION_CLEAR: HuntClearTheme = {
  backdrop: STATION_PANEL.backdrop,
  panel: `border ${STATION_PANEL.panel}`,
  eyebrow: STATION_PANEL.eyebrow,
  title: '',
  sub: 'text-[#cfeaff]',
  card: STATION_PANEL.card,
  cardLabel: STATION_PANEL.cardLabel,
  body: STATION_PANEL.lead,
  primary: STATION_PANEL.primary,
  note: STATION_PANEL.note,
  avatarFrame: 'border-[#6cc4ff] bg-[#13243a]',
  avatarLabel: STATION_PANEL.eyebrow,
}

/** 全制覇は、入口ドックの誘導灯と同じ黄色を見出しに足す */
const STATION_CONQUERED: HuntClearTheme = {
  ...STATION_CLEAR,
  panel: 'border-2 border-[#6cc4ff]/75 bg-[#0b1522] text-[#eef8fc]',
  title: 'text-[#ffd166]',
  sub: STATION_PANEL.lead,
}

export function getHuntClearTheme(venueId: VenueId, isConquered: boolean): HuntClearTheme {
  if (venueId === 'club') return isConquered ? CLUB_CONQUERED : CLUB_CLEAR
  if (isMatchHallVenue(venueId)) return isConquered ? STATION_CONQUERED : STATION_CLEAR
  return isConquered ? MUSEUM_CONQUERED : MUSEUM_CLEAR
}

const DEFAULT_TIME_UP = {
  panel: 'border-amber-300/35 bg-neutral-950/92 text-white',
  body: 'text-neutral-300',
  primary: 'bg-amber-400 text-neutral-950 hover:bg-amber-300 active:bg-amber-300',
  outline: 'border-white/25 text-white hover:border-white hover:bg-white/10 active:bg-white/10',
}

/** 時間切れの画面。答えの印が金色に光るので、番号と見出しの琥珀色はどの会場でも残す */
export function getHuntTimeUpTheme(venueId: VenueId): typeof DEFAULT_TIME_UP {
  if (!isMatchHallVenue(venueId)) return DEFAULT_TIME_UP
  return {
    panel: 'border-[#6cc4ff]/35 bg-[#0b1522]/95 text-[#eef8fc]',
    body: STATION_PANEL.lead,
    primary: `${STATION_PANEL.primary} active:bg-[#9ad8ff]`,
    outline: `${STATION_PANEL.outline} active:bg-[#6cc4ff]/10`,
  }
}
