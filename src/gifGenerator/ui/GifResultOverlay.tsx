import { useEffect } from 'react'
import { downloadDataUrl } from '../../photoStudio/capture/captureSquare'
import { gifUi } from '../i18n'
import { useGifStore } from '../store'

function formatBytes(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

/** できあがった GIF。スマホでは画像の長押しか「共有・保存」で写真に入れられる */
export function GifResultOverlay() {
  const t = gifUi()
  const result = useGifStore((state) => state.result)
  const setResult = useGifStore((state) => state.setResult)

  useEffect(() => {
    if (!result) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setResult(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [result, setResult])

  if (!result) return null

  const file = new File([result.blob], result.filename, { type: 'image/gif' })
  const canShare =
    window.matchMedia('(pointer: coarse)').matches && Boolean(navigator.canShare?.({ files: [file] }))

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={t.done}
    >
      <section className="m-auto w-full max-w-md rounded-3xl border border-[#8eb4e8]/40 bg-[#101820] p-5 text-center text-[#f4ead2] shadow-2xl phone-land:grid phone-land:max-w-2xl phone-land:grid-cols-2 phone-land:items-center phone-land:gap-4 phone-land:p-3">
        <img
          src={result.url}
          alt={result.filename}
          className="mx-auto aspect-square w-full max-w-[min(100%,55dvh)] rounded-2xl phone-land:max-w-[75dvh]"
          style={{ background: 'repeating-conic-gradient(#fff 0 25%, #d5dae0 0 50%) 50% / 20px 20px' }}
        />
        <div>
          <h2 className="mt-4 text-lg font-black phone-land:mt-0">{t.done}</h2>
          <p className="mt-1 text-xs text-white/55">
            {result.size}×{result.size}px · {formatBytes(result.blob.size)}
          </p>
          {canShare ? (
            <button
              type="button"
              className="mt-4 w-full rounded-full bg-[#8eb4e8] px-5 py-3 text-sm font-black text-[#101820]"
              // 共有シートを閉じただけでもエラーになるので、無視する
              onClick={() => void navigator.share({ files: [file] }).catch(() => {})}
            >
              {t.share}
            </button>
          ) : null}
          <button
            type="button"
            className={`mt-2 w-full rounded-full px-5 py-3 text-sm font-black ${
              canShare ? 'border border-[#8eb4e8]/50 text-[#c5d8f2]' : 'bg-[#8eb4e8] text-[#101820]'
            }`}
            onClick={() => downloadDataUrl(result.url, result.filename)}
          >
            {t.download}
          </button>
          <button
            type="button"
            className="mt-2 w-full px-5 py-2 text-xs font-bold text-white/60 hover:text-white"
            onClick={() => setResult(null)}
          >
            {t.close}
          </button>
        </div>
      </section>
    </div>
  )
}
