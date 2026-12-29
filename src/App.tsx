import { Analytics } from '@vercel/analytics/react'
import {
  Component,
  lazy,
  Suspense,
  useEffect,
  type ComponentType,
  type LazyExoticComponent,
  type ReactNode,
} from 'react'
import { getCachedAppEdition, type AppEdition } from './game/appEdition'
import { applyPageMetadata } from './game/pageMetadata'
import { getLocale } from './i18n/locale'
import { PageLoading } from './ui/PageLoading'

/**
 * アトラクション（パーク・美術館・ランウェイ…）は URL ごとに 1 つだけ表示する。
 * それぞれを遅延読み込みにして、開いたページの分だけダウンロードする
 * （まとめて 1 ファイルだと 3.9MB になり、初回の読み込みが重かった）。
 */
function named<T extends ComponentType>(load: () => Promise<Record<string, unknown>>, name: string) {
  return lazy(async () => ({ default: (await load())[name] as T }))
}

const TopApp = named(() => import('./top/TopApp'), 'TopApp')
const EightStreetApp = named(() => import('./eightStreet/EightStreetApp'), 'EightStreetApp')
const MountainApp = named(() => import('./mountain/MountainApp'), 'MountainApp')
const RunwayApp = named(() => import('./runway/RunwayApp'), 'RunwayApp')
const ClosetApp = named(() => import('./closet/ClosetApp'), 'ClosetApp')
const MeetSergitoApp = named(() => import('./meetSergito/MeetSergitoApp'), 'MeetSergitoApp')
const OpenSeaMarketApp = named(() => import('./openSeaMarket/OpenSeaMarketApp'), 'OpenSeaMarketApp')
const ShootingGalleryApp = named(() => import('./shootingGallery/ShootingGalleryApp'), 'ShootingGalleryApp')
const StarlightRushApp = named(() => import('./starlightRush/StarlightRushApp'), 'StarlightRushApp')
const CinemaApp = named(() => import('./cinema/CinemaApp'), 'CinemaApp')
const PodcastApp = named(() => import('./podcast/PodcastApp'), 'PodcastApp')
const ClubApp = named(() => import('./hiphopClub/ClubApp'), 'ClubApp')
const LearnArtApp = named(() => import('./learnArt/LearnArtApp'), 'LearnArtApp')
const JazzBarApp = named(() => import('./jazzBar/JazzBarApp'), 'JazzBarApp')
const ShoreFishingApp = named(() => import('./shoreFishing/ShoreFishingApp'), 'ShoreFishingApp')
const PhotoStudioApp = named(() => import('./photoStudio/PhotoStudioApp'), 'PhotoStudioApp')
const GifGeneratorApp = named(() => import('./gifGenerator/GifGeneratorApp'), 'GifGeneratorApp')
const DjApp = named(() => import('./dj/DjApp'), 'DjApp')
const HuntApp = named(() => import('./game/HuntApp'), 'HuntApp')

/** URL（edition）→ 表示するアプリ。ここにないものは美術館（HuntApp） */
const APPS: Partial<Record<AppEdition, LazyExoticComponent<ComponentType>>> = {
  top: TopApp,
  '8th-street': EightStreetApp,
  mountain: MountainApp,
  neon: MountainApp,
  runway: RunwayApp,
  closet: ClosetApp,
  sergito: MeetSergitoApp,
  opensea: OpenSeaMarketApp,
  shooting: ShootingGalleryApp,
  starlight: StarlightRushApp,
  cinema: CinemaApp,
  podcast: PodcastApp,
  hiphop: ClubApp,
  learnArt: LearnArtApp,
  jazzBar: JazzBarApp,
  fishing: ShoreFishingApp,
  dj: DjApp,
  pfp: PhotoStudioApp,
  gif: GifGeneratorApp,
}

/**
 * アプリのファイルが読み込めなかったとき（新しい版の公開直後に古いページから開いた、
 * 開発サーバーの再起動中だった など）。1 回だけ自動で再読み込みし、だめなら再読み込みボタンを出す。
 * これがないと Suspense のまま暗い画面で止まる。
 */
const CHUNK_RELOAD_KEY = 'meebits.chunkReloadAt'

class AppLoadBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    console.error('[App] failed to load the page', error)
    try {
      const last = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) ?? 0)
      // 30 秒以内にもう自動で再読み込みしていたら、繰り返さない
      if (Date.now() - last > 30_000) {
        sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()))
        window.location.reload()
      }
    } catch {
      // sessionStorage が使えない環境ではボタンだけ出す
    }
  }

  render() {
    if (!this.state.failed) return this.props.children
    const ja = getLocale() === 'ja'
    return (
      <div className="flex h-dvh w-dvw flex-col items-center justify-center gap-4 bg-[#080912] px-6 text-center text-[#f4ead2]">
        <p className="text-sm">
          {ja ? 'ページを読み込めませんでした。' : 'The page could not be loaded.'}
        </p>
        <button
          type="button"
          className="rounded-full border border-[#ead394]/50 bg-gradient-to-b from-[#b18a3f] to-[#7f5d22] px-6 py-2.5 text-xs font-bold uppercase tracking-[0.2em] text-[#fff9e9]"
          onClick={() => window.location.reload()}
        >
          {ja ? '再読み込み' : 'Reload'}
        </button>
      </div>
    )
  }
}

/** アプリのファイルを読み込んでいるあいだ（各アプリが自前のローディングを出すまでのつなぎ） */
function AppLoading() {
  return <PageLoading />
}

export default function App() {
  const edition = getCachedAppEdition()

  useEffect(() => {
    applyPageMetadata(edition, getLocale())
  }, [edition])

  const Selected = APPS[edition]

  return (
    <AppLoadBoundary>
      <Suspense fallback={<AppLoading />}>
        {Selected ? (
          <>
            <Selected />
            <Analytics />
          </>
        ) : (
          // 美術館は Analytics を自前で持っている
          <HuntApp />
        )}
      </Suspense>
    </AppLoadBoundary>
  )
}
