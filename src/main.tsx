import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { getLocale } from './i18n/locale'
import App from './App'
import './styles/index.css'

const rootElement = document.getElementById('root')

if (!rootElement) {
  throw new Error('Root element was not found.')
}

const root = rootElement

document.documentElement.lang = getLocale() === 'ja' ? 'ja' : 'en'

/**
 * 開発用の URL ブートストラップ（?stage= など）は開発ビルドだけ読み込む。
 * 本番では何もしない機能なので、入口のファイルに含めない
 * （静的に読むとトレイトハントのデータまで入口に入り、初回の読み込みが重くなる）。
 */
async function boot() {
  if (import.meta.env.DEV) {
    const { applyDevBootstrapSideEffects, getDevBootstrapConfig } = await import('./game/devBootstrap')
    const devBootstrap = getDevBootstrapConfig()
    if (devBootstrap) {
      applyDevBootstrapSideEffects(devBootstrap.phase)
    }
  }

  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

void boot()
