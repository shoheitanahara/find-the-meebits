import { useEffect } from 'react'
import { isConcessionOpen } from '../../concession/concessionStore'
import { getLocale } from '../../i18n/locale'
import { playSfx, unlockAudioIfNeeded } from '../../ui/sfx'
import { useClubStore } from '../store'

const copy = {
  en: { dance: 'Dance', change: 'Next', danceLabel: 'Dance', changeLabel: 'Switch to another dance' },
  ja: { dance: '踊る', change: '別の踊り', danceLabel: '踊る', changeLabel: '別の踊りに変える' },
} as const

const HINT = 'F'

/** 踊り始める。踊っている間は別の踊りへ（やめるのは歩き出したとき） */
function requestDance() {
  if (useClubStore.getState().phase !== 'playing' || isConcessionOpen()) return
  void unlockAudioIfNeeded()
  playSfx('uiClick')
  useClubStore.getState().dance()
}

/** F キーで踊る */
export function useClubDanceKeyboard() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'KeyF' || event.repeat) return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return
      }
      if (useClubStore.getState().phase !== 'playing') return
      event.preventDefault()
      requestDance()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}

/** 音声ボタンと同じ見た目の「踊る」ボタン */
export function ClubDanceButton({ variant }: { variant: 'desktop' | 'mobile' }) {
  const dancing = useClubStore((state) => state.dancing)
  const t = copy[getLocale() === 'ja' ? 'ja' : 'en']
  const label = dancing ? t.changeLabel : t.danceLabel
  const text = dancing ? t.change : t.dance

  if (variant === 'mobile') {
    return (
      <button
        type="button"
        aria-label={label}
        className="pointer-events-auto flex h-20 w-20 flex-col items-center justify-center rounded-full border-2 border-fuchsia-200/55 bg-neutral-950/85 text-fuchsia-50 shadow-2xl backdrop-blur-md active:scale-95"
        onPointerDown={(event) => {
          event.preventDefault()
          requestDance()
        }}
      >
        <DanceIcon />
        <span className="mt-1 text-[0.55rem] font-black uppercase tracking-[0.12em]">{text}</span>
      </button>
    )
  }

  return (
    <button
      type="button"
      aria-label={label}
      className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-fuchsia-200/45 bg-black/70 px-4 py-2 text-fuchsia-50 shadow-lg backdrop-blur-md transition hover:border-fuchsia-200/70 hover:bg-black/85"
      onClick={(event) => {
        // フォーカスが残ると、Space / Enter でもう一度押されてしまう
        event.currentTarget.blur()
        requestDance()
      }}
    >
      <DanceIcon />
      <span className="text-[0.7rem] font-bold uppercase tracking-[0.16em]">{text}</span>
      <kbd className="rounded border border-white/25 bg-white/10 px-1.5 py-0.5 text-[0.58rem] font-bold tracking-[0.08em] text-white/70">
        {HINT}
      </kbd>
    </button>
  )
}

/** 片手を上げて踊る人 */
function DanceIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="11" cy="4.5" r="2.2" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M18.5 3.5 15 9.5l-4 .5-4.5 3M11 10l1 5-3.5 6M12 15l4 2 .5 4"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
