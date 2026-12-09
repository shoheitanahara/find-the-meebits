import { getLocale } from '../i18n/locale'

/**
 * ページの読み込み中に出す画面。
 * アプリのファイル読み込み（App の Suspense）とパークの準備で同じ見た目にして、
 * 切り替わりでちらつかないようにする。
 */
export function PageLoading({
  message,
  error = false,
  className = '',
}: {
  message?: string
  error?: boolean
  className?: string
}) {
  const ja = getLocale() === 'ja'
  const text = message ?? (ja ? '読み込み中…' : 'Loading…')

  return (
    <div
      className={`flex h-dvh w-dvw flex-col items-center justify-center gap-5 bg-[#070914] px-6 text-center ${className}`}
      role="status"
      aria-live="polite"
    >
      {error ? null : (
        <div
          className="size-9 animate-spin rounded-full border-2 border-[#d4b46a]/20 border-t-[#e2c77f]"
          aria-hidden="true"
        />
      )}
      <p className="text-sm tracking-[0.18em] text-[#d8c9aa]">{text}</p>
    </div>
  )
}
