import { Canvas } from '@react-three/fiber'
import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { APP_VERSION } from '../appVersion'
import { getEnableAntialias, getMaxCanvasDpr } from '../game/perfConfig'
import { getLocale } from '../i18n/locale'
import { usePlayerStore } from '../stores/playerStore'
import { normalizePlayerMeebitNumber } from '../systems/save/localStorage'
import { LanguageSwitcher } from '../ui/LanguageSwitcher'
import { playSfx, unlockAudioIfNeeded } from '../ui/sfx'
import { TargetPreview } from '../ui/TargetPreview'
import { TargetPreviewCapture } from '../ui/TargetPreviewCapture'
import { getDailyParkLineup, type DailyParkLineup } from './dailyFeatured'
import { TopMobileControls } from './TopControls'
import { getAttractionById } from './topConfig'
import { takeParkLocaleResume } from './parkSession'
import { SceneReadyMarker, TopScene } from './TopScene'
import { PageLoading } from '../ui/PageLoading'
import { usePopcornCarryStore } from '../world/popcorn/popcornCarryStore'
import { ParkDialogueBox } from './ParkDialogueBox'
import { ParkDialogueSystem } from './ParkDialogueSystem'
import { ParkInteractionPrompt } from './ParkInteractionPrompt'
import { ParkTreatHud } from './treats/ParkTreatHud'
import { useTreatCarryStore } from './treats/treatCarryStore'
import { ParkAmbience } from './ambience/ParkAmbience'
import { ParkTipsOverlay } from './ParkTipsOverlay'
import { ParkCreatorCredit } from './ParkCreatorCredit'
import { ParkBgmSystem } from './ParkBgmSystem'
import { AboutMeebitsBrowser } from './AboutMeebitsBrowser'
import { useTopStore, type AttractionId } from './topStore'
import { getParkChristmasCopy, isParkChristmasSeason } from './parkChristmas'
import {
  formatParkClock,
  getParkTimeOfDayFromDate,
  getParkTimeOfDayLabel,
  PARK_TIME_OF_DAY_OPTIONS,
} from './parkTimeOfDay'
import { getParkZone, getZoneForAttraction } from './parkZones'
import { setParkCollisionZone } from './topCollisions'
import { useDialogueStore } from '../dialogue/dialogueStore'
import { dialogueChromeDimClass } from '../ui/dialogueChrome'

const copy = {
  en: {
    eyebrow: 'Find the Meebits',
    title: 'Meebits Park',
    subtitle: 'Pick a Meebit you own—or any number you like. Find a favorite and explore the park.',
    meebitNote: 'You can change your Meebit anytime.',
    avatar: 'Your Meebit',
    random: 'Random',
    enterPark: 'Enter the Park',
    enter: 'Enter',
    preparing: 'Preparing today’s guests…',
    attractions: {
      find: 'Find the Meebit',
      traits: 'Trait Hunt',
      street: '8th Street',
      mountain: 'Mt. Meeb',
      neon: 'Jerry Mountain',
      runway: 'Meebits Runway',
      closet: 'Look Locker',
      sergito: 'Meet Sergito',
      opensea: 'OpenSea Market',
      fishing: 'Shore Fishing',
      shooting: 'Shooting Gallery',
      starlight: 'Starlight Rush',
      cinema: 'Meebit Cinema',
      podcast: 'Meebits Podcast',
      hiphop: 'Hip Hop Club',
      learnArt: 'Learn Art',
      jazzBar: 'Jazz Bar',
      pfp: 'Photo Booth',
    },
  },
  ja: {
    eyebrow: 'Find the Meebits',
    title: 'ミービッツ・パーク',
    subtitle: '所有している Meebit でも、好きな番号でも。お気に入りを見つけて、パークを歩こう。',
    meebitNote: 'あとからいつでも変えられます。',
    avatar: 'あなたのMeebit',
    random: 'ランダム',
    enterPark: 'パークに入る',
    enter: '入る',
    preparing: '本日の来場者を準備中…',
    attractions: {
      find: 'Find the Meebit',
      traits: 'トレイトハント',
      street: '8番ストリート',
      mountain: 'Mt. Meeb',
      neon: 'ジェリーマウンテン',
      runway: 'Meebits Runway',
      closet: 'ルックロッカー',
      sergito: 'Meet Sergito',
      opensea: 'OpenSea Market',
      fishing: 'ショアフィッシング',
      shooting: 'シューティングギャラリー',
      starlight: 'スターライト・ラッシュ',
      cinema: 'ミービット・シネマ',
      podcast: 'ミービッツ・ポッドキャスト',
      hiphop: 'ヒップホップクラブ',
      learnArt: 'Learn Art',
      jazzBar: 'Jazz Bar',
      pfp: 'フォトブース',
    },
  },
} as const

function getAttractionPath(id: AttractionId) {
  const localePrefix = getLocale() === 'ja' ? '/jp' : ''
  if (id === 'find') return `${localePrefix}/find-the-meebit`
  if (id === 'traits') return `${localePrefix}/v2`
  if (id === 'street') return `${localePrefix}/8th-street`
  if (id === 'neon') return `${localePrefix}/neon-stack`
  if (id === 'runway') return `${localePrefix}/runway`
  if (id === 'closet') return `${localePrefix}/look-locker`
  if (id === 'sergito') return `${localePrefix}/meet-sergito`
  if (id === 'opensea') return `${localePrefix}/opensea-market`
  if (id === 'fishing') return `${localePrefix}/shore-fishing`
  if (id === 'shooting') return `${localePrefix}/shooting-gallery`
  if (id === 'starlight') return `${localePrefix}/starlight-rush`
  if (id === 'cinema') return `${localePrefix}/meebit-cinema`
  if (id === 'podcast') return `${localePrefix}/meebits-podcast`
  if (id === 'hiphop') return `${localePrefix}/hiphop-club`
  if (id === 'learnArt') return `${localePrefix}/learn-art`
  if (id === 'jazzBar') return `${localePrefix}/jazz-bar`
  if (id === 'pfp') return `${localePrefix}/photo-booth`
  return `${localePrefix}/mountain`
}

function getReturningAttractionId(): AttractionId | null {
  if (typeof window === 'undefined') return null

  const from = new URLSearchParams(window.location.search).get('from')
  return from === 'find' ||
    from === 'traits' ||
    from === 'street' ||
    from === 'mountain' ||
    from === 'neon' ||
    from === 'runway' ||
    from === 'closet' ||
    from === 'sergito' ||
    from === 'opensea' ||
    from === 'fishing' ||
    from === 'shooting' ||
    from === 'starlight' ||
    from === 'cinema' ||
    from === 'podcast' ||
    from === 'hiphop' ||
    from === 'learnArt' ||
    from === 'jazzBar' ||
    from === 'pfp'
    ? from
    : null
}

export function TopApp() {
  const locale = getLocale()
  const t = copy[locale]
  const started = useTopStore((state) => state.started)
  const aboutBrowserOpen = useTopStore((state) => state.aboutBrowserOpen)
  const activeZoneId = useTopStore((state) => state.activeZoneId)
  const zoneTransitioning = useTopStore((state) => state.zoneTransitioning)
  const timeOfDay = useTopStore((state) => state.timeOfDay)
  const setTimeOfDay = useTopStore((state) => state.setTimeOfDay)
  const isDialogueOpen = useDialogueStore((state) => state.isOpen)
  const savedMeebit = usePlayerStore((state) => state.meebitNumber)
  const [meebitInput, setMeebitInput] = useState(String(savedMeebit))
  const [returningAttractionId] = useState(getReturningAttractionId)
  const isReturningFromGame = returningAttractionId !== null
  const previewMeebitNumber = normalizePlayerMeebitNumber(meebitInput)
  const [lineup, setLineup] = useState<DailyParkLineup | null>(null)
  const [lineupError, setLineupError] = useState(false)
  const [showParkTips, setShowParkTips] = useState(false)
  const [clockText, setClockText] = useState(() => formatParkClock())
  /** 3D シーン（フォントなど）と環境光の読み込みが終わったか */
  const [sceneLoaded, setSceneLoaded] = useState(false)
  const [environmentLoaded, setEnvironmentLoaded] = useState(false)
  const [loadTimedOut, setLoadTimedOut] = useState(false)
  /** 帰還・言語切替からの位置復元は 1 回だけ（再実行されると前の建物の前に戻されてしまう） */
  const restoredRef = useRef(false)
  const isDev = import.meta.env.DEV
  const handleSceneReady = useCallback(() => setSceneLoaded(true), [])
  const handleEnvironmentReady = useCallback(() => setEnvironmentLoaded(true), [])

  // 環境光の読み込みが遅い・失敗したときでも、ずっとローディングのままにしない
  useEffect(() => {
    if (!lineup || (sceneLoaded && environmentLoaded)) return
    const id = window.setTimeout(() => setLoadTimedOut(true), 15_000)
    return () => window.clearTimeout(id)
  }, [lineup, sceneLoaded, environmentLoaded])

  // パーク内: 実時刻表示＋時間帯の自動同期（DEV の手動切替は上書きしない）
  useEffect(() => {
    if (!started) return
    const tick = () => {
      const now = new Date()
      setClockText(formatParkClock(now))
      if (!isDev) {
        setTimeOfDay(getParkTimeOfDayFromDate(now))
      }
    }
    tick()
    const id = window.setInterval(tick, 15_000)
    return () => window.clearInterval(id)
  }, [started, isDev, setTimeOfDay])

  // 日付シードのラインナップを先読み（ゲーム往復でも sessionStorage で即復帰）
  useEffect(() => {
    let cancelled = false
    void getDailyParkLineup()
      .then((next) => {
        if (!cancelled) setLineup(next)
      })
      .catch((error) => {
        console.warn('[TopApp] daily lineup failed', error)
        if (!cancelled) setLineupError(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useLayoutEffect(() => {
    if (!lineup || restoredRef.current) return
    restoredRef.current = true

    if (returningAttractionId) {
      const attraction = getAttractionById(returningAttractionId)
      if (!attraction) return

      const zoneId = getZoneForAttraction(returningAttractionId)
      setParkCollisionZone(zoneId)
      useTopStore.getState().start(usePlayerStore.getState().meebitNumber, {
        x: attraction.x,
        // 入口のすぐ北（手前側）。建物は南向き入口なので、外へ向く = +Z = 0
        z: attraction.entranceZ + 2.2,
        rotationY: 0,
        zoneId,
      })

      // 帰還判定だけをURLから消し、更新後は通常のパークURLとして扱う。
      const url = new URL(window.location.href)
      url.searchParams.delete('from')
      window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
      return
    }

    // 言語切替直後のみ保存データあり → 復帰して削除。通常リロードは選択カードへ
    const resume = takeParkLocaleResume()
    if (!resume) return

    setParkCollisionZone(resume.zoneId)
    useTopStore.getState().start(resume.meebitNumber, {
      x: resume.x,
      z: resume.z,
      rotationY: resume.rotationY,
      zoneId: resume.zoneId,
    })
    usePlayerStore.getState().setMeebitNumber(resume.meebitNumber)
  }, [returningAttractionId, lineup])

  const enterAttraction = useCallback((id: AttractionId) => {
    // 遷移先のゲームが同じアバターIDを復元できるよう、移動前に保存する。
    usePlayerStore.getState().setMeebitNumber(useTopStore.getState().meebitNumber)
    void unlockAudioIfNeeded().then(() => {
      playSfx('uiConfirm')
      window.location.assign(getAttractionPath(id))
    })
  }, [])

  const requestEnterPark = () => {
    if (!lineup) return
    const meebitNumber = normalizePlayerMeebitNumber(meebitInput)
    setMeebitInput(String(meebitNumber))
    usePlayerStore.getState().setMeebitNumber(meebitNumber)
    setShowParkTips(true)
    void unlockAudioIfNeeded().then(() => playSfx('uiClick'))
  }

  const confirmEnterPark = () => {
    if (!lineup) return
    setShowParkTips(false)
    const meebitNumber = normalizePlayerMeebitNumber(meebitInput)
    setParkCollisionZone('plaza')
    // 新しく入園したときは手ぶらから（アトラクション帰り・言語切替では持ったまま）
    usePopcornCarryStore.getState().setFlavor(null)
    useTreatCarryStore.getState().clearAll()
    useTopStore.getState().start(meebitNumber, { zoneId: 'plaza' })
    void unlockAudioIfNeeded().then(() => playSfx('timerStart'))
  }

  const randomizeMeebit = () => {
    const next = Math.floor(Math.random() * 20000) + 1
    setMeebitInput(String(next))
    void unlockAudioIfNeeded().then(() => playSfx('uiClick'))
  }

  const showSelectionCard = !started && !isReturningFromGame && !showParkTips
  /** 来場者データが揃い、3D シーンも表示できる状態になったか */
  const parkReady = lineup !== null && sceneLoaded && (environmentLoaded || loadTimedOut)
  const christmasSeason = isParkChristmasSeason()
  const christmasCopy = christmasSeason ? getParkChristmasCopy(locale) : null

  return (
    <main className="relative h-dvh w-dvw overflow-hidden bg-[#070914] text-[#f4ead2]">
      <ParkBgmSystem />
      <ParkAmbience />
      {lineup ? (
        <Canvas
          dpr={[1, Math.min(getMaxCanvasDpr(), 1.5)]}
          shadows
          gl={{ antialias: getEnableAntialias(), powerPreference: 'high-performance' }}
          className="absolute inset-0"
        >
          {/*
            シーン内の読み込み待ち（フォント・画像など）をここで受け止める。
            受け止めないと待ちがページ全体の Suspense まで伝わり、画面がいったん消えて
            ちらつく。さらに上の位置復元（useLayoutEffect）がやり直されて、
            前に入った建物の前へ戻されてしまう。
          */}
          <Suspense fallback={null}>
            <TopScene
              onEnter={enterAttraction}
              lineup={lineup}
              onEnvironmentReady={handleEnvironmentReady}
            />
            <SceneReadyMarker onReady={handleSceneReady} />
          </Suspense>
        </Canvas>
      ) : null}
      <TargetPreviewCapture />

      {parkReady ? (
        <div className="pointer-events-none absolute right-3 top-[max(1rem,env(safe-area-inset-top))] z-[60] flex flex-col items-end gap-1.5 sm:right-4 phone-land:top-[max(0.35rem,env(safe-area-inset-top))]">
          <LanguageSwitcher className="pointer-events-auto" persistParkSessionOnSwitch />
          {started ? (
            <p
              className={`rounded-md border border-[#d4b46a]/25 bg-[#080912]/75 px-2 py-0.5 text-[0.7rem] tracking-[0.12em] text-[#e2c77f] tabular-nums shadow backdrop-blur-md ${dialogueChromeDimClass(isDialogueOpen || aboutBrowserOpen)}`}
              aria-label={locale === 'ja' ? '現在時刻' : 'Current time'}
            >
              {clockText}
            </p>
          ) : null}
        </div>
      ) : null}

      {!parkReady ? (
        <PageLoading
          className="absolute inset-0 z-[70]"
          error={lineupError}
          message={lineupError ? (locale === 'ja' ? '読み込みに失敗しました' : 'Failed to load') : t.preparing}
        />
      ) : null}

      {showSelectionCard && parkReady ? (
        <div className="absolute inset-0 z-40 flex items-center justify-center overflow-y-auto bg-[radial-gradient(circle_at_50%_16%,rgba(88,64,122,0.32),transparent_42%),linear-gradient(180deg,rgba(3,5,16,0.42),rgba(3,5,16,0.84))] px-4 py-6 backdrop-blur-[4px] phone-land:px-3 phone-land:py-2">
          <section className="relative w-full max-w-3xl overflow-hidden rounded-[1.75rem] border border-[#d4b46a]/35 bg-[#0c0d18]/92 shadow-[0_28px_90px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.08)] phone-land:max-h-[calc(100dvh-0.5rem)]">
            <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-[#f1d48c] to-transparent" />
            <div className="grid md:grid-cols-[0.9fr_1.1fr] phone-land:max-h-[calc(100dvh-0.5rem)] phone-land:grid-cols-[minmax(0,10rem)_1fr]">
              <div className="relative flex min-h-72 items-center justify-center overflow-hidden border-b border-[#d4b46a]/20 bg-[radial-gradient(circle_at_50%_38%,rgba(134,86,166,0.3),transparent_45%),linear-gradient(160deg,#171225,#080a14)] p-7 md:border-b-0 md:border-r phone-land:min-h-0 phone-land:p-3">
                <div className="absolute inset-5 rounded-full border border-[#d4b46a]/10 phone-land:hidden" />
                <div className="absolute inset-10 rounded-full border border-[#d4b46a]/10 phone-land:hidden" />
                <div className="relative">
                  <div className="absolute -inset-3 rounded-[2rem] bg-[#d4b46a]/10 blur-xl phone-land:hidden" />
                  <TargetPreview
                    meebitNumber={previewMeebitNumber}
                    sizeClassName="relative h-52 w-52 rounded-[1.5rem] border border-[#d4b46a]/40 bg-[#10111d] shadow-2xl sm:h-60 sm:w-60 phone-land:h-28 phone-land:w-28"
                  />
                  <p className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full border border-white/10 bg-black/60 px-3 py-1 text-[0.62rem] font-bold tracking-[0.18em] text-[#f1d48c] backdrop-blur">
                    MEEBIT&nbsp; #{previewMeebitNumber}
                  </p>
                </div>
              </div>

              <div className="p-6 sm:p-9 phone-land:flex phone-land:min-h-0 phone-land:flex-col phone-land:overflow-y-auto phone-land:p-4 phone-land:py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[0.62rem] font-semibold uppercase tracking-[0.38em] text-[#caa75b]">
                    {t.eyebrow}
                  </p>
                  {christmasCopy ? (
                    <span className="rounded-full border border-[#e8c878]/45 bg-[#c42828]/20 px-2.5 py-0.5 text-[0.58rem] font-bold uppercase tracking-[0.16em] text-[#f0d8a0]">
                      {christmasCopy.badge}
                    </span>
                  ) : null}
                  <span className="ml-auto text-[0.62rem] tracking-[0.08em] tabular-nums text-[#8f897e]">
                    v{APP_VERSION}
                  </span>
                </div>
                <h1 className="mt-3 text-4xl leading-none text-[#f4ead2] sm:text-5xl phone-land:mt-1 phone-land:text-2xl">
                  {t.title}
                </h1>
                <div className="mt-4 h-px w-14 bg-[#caa75b] phone-land:mt-2" />
                <p className="mt-4 max-w-sm text-sm leading-6 text-[#b8b2a6] phone-land:mt-2 phone-land:text-xs phone-land:leading-5">{t.subtitle}</p>
                {christmasCopy ? (
                  <p className="mt-2 max-w-sm text-xs leading-5 text-[#d4b46a]/90 phone-land:mt-1">
                    {christmasCopy.openingNote}
                  </p>
                ) : null}
                <p className="mt-2 max-w-sm text-xs leading-5 text-[#8f897e] phone-land:mt-1">{t.meebitNote}</p>
                <ParkCreatorCredit />

                <div className="mt-7 phone-land:mt-3">
                  <div className="flex items-center justify-between gap-3">
                    <label
                      htmlFor="top-meebit-number"
                      className="text-[0.64rem] font-semibold uppercase tracking-[0.2em] text-[#d8c9aa]"
                    >
                      {t.avatar}
                    </label>
                    <button
                      type="button"
                      className="rounded-full border border-[#d4b46a]/35 bg-[#d4b46a]/10 px-3 py-1.5 text-[0.62rem] font-bold uppercase tracking-[0.14em] text-[#e9cf91] transition hover:border-[#e9cf91]/70 hover:bg-[#d4b46a]/20"
                      onClick={randomizeMeebit}
                    >
                      {t.random}
                    </button>
                  </div>
                  <input
                    id="top-meebit-number"
                    type="number"
                    min={1}
                    max={20000}
                    inputMode="numeric"
                    value={meebitInput}
                    onChange={(event) => setMeebitInput(event.target.value)}
                    className="mt-2 w-full rounded-lg border border-white/10 bg-black/25 px-4 py-3 text-2xl text-[#f4ead2] outline-none transition placeholder:text-white/20 focus:border-[#d4b46a]/70 focus:ring-2 focus:ring-[#d4b46a]/10"
                  />
                </div>

                <button
                  type="button"
                  className="mt-5 w-full rounded-lg border border-[#ead394]/50 bg-gradient-to-b from-[#b18a3f] to-[#7f5d22] px-6 py-3.5 text-xs font-bold uppercase tracking-[0.22em] text-[#fff9e9] shadow-[0_10px_30px_rgba(136,96,28,0.25),inset_0_1px_0_rgba(255,255,255,0.28)] transition hover:brightness-110 active:scale-[0.99] phone-land:mt-3 phone-land:py-2.5"
                  onClick={requestEnterPark}
                >
                  {t.enterPark}
                </button>
              </div>
            </div>
          </section>
        </div>
      ) : null}

      {showParkTips && parkReady ? <ParkTipsOverlay onConfirm={confirmEnterPark} /> : null}

      {started && parkReady ? (
        <>
          <ParkDialogueSystem />
          <ParkDialogueBox />
          <ParkInteractionPrompt />
          <ParkTreatHud />
          <AboutMeebitsBrowser />
          <div
            className={`pointer-events-none absolute left-3 top-[max(0.75rem,env(safe-area-inset-top))] z-20 rounded-lg border border-[#d4b46a]/30 bg-[#080912]/80 px-4 py-3 text-[#f4ead2] shadow-2xl backdrop-blur-md ${dialogueChromeDimClass(isDialogueOpen || aboutBrowserOpen)}`}
          >
            <p className="text-lg font-semibold tracking-[0.04em] text-[#e2c77f]">
              Meebits Park
            </p>
            <p className="mt-1 text-[0.62rem] uppercase tracking-[0.16em] text-[#caa75b]/90">
              {getParkZone(activeZoneId).title[locale]}
            </p>
            {isDev ? (
              <div
                className="pointer-events-auto mt-2.5 flex gap-1"
                role="group"
                aria-label={locale === 'ja' ? '時間帯（開発用）' : 'Time of day (dev)'}
              >
                {PARK_TIME_OF_DAY_OPTIONS.map((period) => {
                  const active = timeOfDay === period
                  return (
                    <button
                      key={period}
                      type="button"
                      className={`rounded border px-1.5 py-0.5 text-[0.52rem] font-semibold tracking-[0.08em] transition ${
 active
 ? 'border-[#e2c77f]/70 bg-[#d4b46a]/25 text-[#f4ead2]'
 : 'border-white/15 bg-black/25 text-[#b8b2a6] hover:border-[#d4b46a]/40 hover:text-[#e2c77f]'
 }`}
                      aria-pressed={active}
                      onClick={() => {
                        setTimeOfDay(period)
                        void unlockAudioIfNeeded().then(() => playSfx('uiClick'))
                      }}
                    >
                      {getParkTimeOfDayLabel(period, locale)}
                    </button>
                  )
                })}
              </div>
            ) : null}
          </div>

          {zoneTransitioning ? (
            <div className="pointer-events-none absolute inset-0 z-50 bg-[#070914]/55 transition-opacity" />
          ) : null}

          <TopMobileControls />
        </>
      ) : null}
    </main>
  )
}
