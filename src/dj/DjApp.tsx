import { useEffect, useState } from 'react'
import { Keyboard, ZoomIn, ZoomOut } from 'lucide-react'
import { LanguageSwitcher } from '../ui/LanguageSwitcher'
import { useDjCopy } from './i18n'
import {
  addLocalFiles,
  automixTick,
  ensureMixerSubscription,
  restoreDecks,
  hotCue,
  pressCue,
  setAutomix,
  setCrossfader,
  togglePlay,
  useDjStore,
} from './store'
import { DECK_IDS, type DeckId } from './types'
import { DeckPanel } from './ui/DeckPanel'
import { Library } from './ui/Library'
import { Mixer } from './ui/Mixer'
import { DECK_ACCENT, ZoomWaveform } from './ui/waveforms'

const ZOOM_STEPS = [0.35, 0.5, 0.75, 1, 1.5, 2, 3]

function isTypingTarget(target: EventTarget | null) {
  const el = target as HTMLElement | null
  return Boolean(el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable))
}

function useKeyboardShortcuts() {
  useEffect(() => {
    const hotKeys: Record<string, [DeckId, number]> = {
      '1': ['A', 0],
      '2': ['A', 1],
      '3': ['A', 2],
      '4': ['A', 3],
      '7': ['B', 0],
      '8': ['B', 1],
      '9': ['B', 2],
      '0': ['B', 3],
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || isTypingTarget(e.target)) return
      const key = e.key.toLowerCase()
      const deckReady = (deck: DeckId) => {
        const d = useDjStore.getState().decks[deck]
        return Boolean(d.trackId && !d.loading)
      }
      if (key === 'q' && deckReady('A')) togglePlay('A')
      else if (key === 'p' && deckReady('B')) togglePlay('B')
      else if (key === 'w' && deckReady('A')) pressCue('A')
      else if (key === 'o' && deckReady('B')) pressCue('B')
      else if (key in hotKeys) {
        const [deck, index] = hotKeys[key]
        if (deckReady(deck)) hotCue(deck, index, e.shiftKey ? 'clear' : 'trigger')
      } else if (key === 'arrowleft') setCrossfader(useDjStore.getState().crossfader - 0.05)
      else if (key === 'arrowright') setCrossfader(useDjStore.getState().crossfader + 0.05)
      else if (key === 'm') setAutomix(!useDjStore.getState().automix)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}

/** ボタンを押したとき・キューに入ったときの手応え用アニメーション */
const DJ_KEYFRAMES = `
@keyframes dj-ping { from { box-shadow: 0 0 0 0 currentColor; opacity: .9 } to { box-shadow: 0 0 0 10px currentColor; opacity: 0 } }
@keyframes dj-pop { 0% { transform: scale(1) } 35% { transform: scale(1.35) } 100% { transform: scale(1) } }
@keyframes dj-slide-in { from { transform: translateY(-6px); opacity: 0 } to { transform: none; opacity: 1 } }
`

/** ページ全体をファイルのドロップ先にする */
function useFileDrop() {
  const [dragging, setDragging] = useState(false)
  useEffect(() => {
    let depth = 0
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files')
    const onEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return
      depth += 1
      setDragging(true)
    }
    const onLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return
      depth = Math.max(0, depth - 1)
      if (depth === 0) setDragging(false)
    }
    const onOver = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault()
    }
    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      depth = 0
      setDragging(false)
      if (e.dataTransfer?.files) addLocalFiles(Array.from(e.dataTransfer.files))
    }
    window.addEventListener('dragenter', onEnter)
    window.addEventListener('dragleave', onLeave)
    window.addEventListener('dragover', onOver)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragenter', onEnter)
      window.removeEventListener('dragleave', onLeave)
      window.removeEventListener('dragover', onOver)
      window.removeEventListener('drop', onDrop)
    }
  }, [])
  return dragging
}

function ShortcutHelp() {
  const t = useDjCopy()
  const [open, setOpen] = useState(false)
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={t.shortcuts}
        className="flex h-8 w-8 items-center justify-center rounded-md bg-white/5 text-white/60 hover:bg-white/10"
      >
        <Keyboard size={15} />
      </button>
      {open ? (
        <div className="absolute right-0 top-10 z-50 w-60 rounded-lg border border-white/10 bg-[#1b1f28] p-3 shadow-2xl">
          <div className="mb-2 text-[10px] font-black tracking-[0.14em] text-white/40">{t.shortcuts}</div>
          <dl className="space-y-1.5">
            {t.shortcutList.map(([keys, label]) => (
              <div key={keys} className="flex justify-between gap-3 text-xs">
                <dt className="font-mono text-white/80">{keys}</dt>
                <dd className="text-right text-white/50">{label}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}
    </div>
  )
}

export function DjApp() {
  const t = useDjCopy()
  const [zoomIndex, setZoomIndex] = useState(3)
  const dragging = useFileDrop()
  useKeyboardShortcuts()

  useEffect(() => {
    ensureMixerSubscription()
    // リロード前にデッキにセットされていた曲を読み込み直す
    restoreDecks()
    const id = window.setInterval(automixTick, 250)
    return () => window.clearInterval(id)
  }, [])

  // ページを離れる前に確認（再生中のみ）
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      const { decks } = useDjStore.getState()
      if (DECK_IDS.some((d) => decks[d].playing)) e.preventDefault()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [])

  const zoom = ZOOM_STEPS[zoomIndex]

  return (
    <main className="fixed inset-0 overflow-y-auto bg-[#0b0d12] text-white [color-scheme:dark]">
      <style>{DJ_KEYFRAMES}</style>
      <div className="mx-auto flex min-h-full max-w-[1680px] flex-col gap-3 p-3">
        <header className="flex items-center gap-3">
          {/* 他の UI と同じ書体（字間は詰めずに標準）。Meebits はデッキ A、DJ はデッキ B の色 */}
          <h1 className="flex items-baseline gap-1.5 text-base font-black tracking-normal">
            <span style={{ color: DECK_ACCENT.A }}>Meebits</span>
            <span style={{ color: DECK_ACCENT.B }}>DJ</span>
          </h1>
          <p className="hidden truncate text-xs text-white/35 md:block">{t.dropHint}</p>
          <div className="ml-auto flex items-center gap-2">
            <div className="flex items-center rounded-md bg-white/5">
              <button
                type="button"
                aria-label="Zoom out"
                disabled={zoomIndex === 0}
                onClick={() => setZoomIndex((i) => Math.max(0, i - 1))}
                className="flex h-8 w-8 items-center justify-center text-white/60 hover:text-white disabled:opacity-30"
              >
                <ZoomOut size={15} />
              </button>
              <button
                type="button"
                aria-label="Zoom in"
                disabled={zoomIndex === ZOOM_STEPS.length - 1}
                onClick={() => setZoomIndex((i) => Math.min(ZOOM_STEPS.length - 1, i + 1))}
                className="flex h-8 w-8 items-center justify-center text-white/60 hover:text-white disabled:opacity-30"
              >
                <ZoomIn size={15} />
              </button>
            </div>
            <ShortcutHelp />
            <LanguageSwitcher />
          </div>
        </header>

        {/* 拡大波形（A / B を上下に並べて拍を目で合わせる） */}
        <div className="overflow-hidden rounded-xl border border-white/5">
          {DECK_IDS.map((deck) => (
            <div key={deck} className="relative h-16 border-b border-white/5 last:border-b-0 sm:h-20">
              <span
                className="pointer-events-none absolute left-2 top-1.5 z-10 text-[10px] font-black"
                style={{ color: DECK_ACCENT[deck] }}
              >
                {deck}
              </span>
              <ZoomWaveform deck={deck} zoom={zoom} />
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-3 xl:flex-row">
          <DeckPanel deck="A" />
          <div className="flex justify-center">
            <Mixer />
          </div>
          <DeckPanel deck="B" />
        </div>

        <div className="flex min-h-[320px] flex-1 flex-col">
          <Library />
        </div>
      </div>

      {dragging ? (
        // デッキの上にドロップ先の枠が見えるよう、全面は覆わずに案内だけ出す
        <div className="pointer-events-none fixed inset-0 z-[100] rounded-xl border-2 border-dashed border-white/30">
          <div className="absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-[#0b0d12]/90 px-5 py-2 text-sm font-bold text-white shadow-lg">
            {t.dropFilesHint}
          </div>
        </div>
      ) : null}
    </main>
  )
}
