export type Locale = 'en' | 'ja'

const JP_PATH_PREFIX = '/jp'

export function getLocaleFromPathname(pathname = typeof window !== 'undefined' ? window.location.pathname : '/'): Locale {
  if (pathname === JP_PATH_PREFIX || pathname.startsWith(`${JP_PATH_PREFIX}/`)) {
    return 'ja'
  }

  return 'en'
}

let cachedLocale: Locale | null = null

/** URL ベースのロケール（ページ読み込み時に確定） */
export function getLocale(): Locale {
  if (cachedLocale === null) {
    cachedLocale = getLocaleFromPathname()
  }

  return cachedLocale
}

export function isJapanese() {
  return getLocale() === 'ja'
}

export function getLocaleHomePath(
  locale: Locale,
  pathname = typeof window !== 'undefined' ? window.location.pathname : '/',
) {
  const segments = pathname.split('/').filter(Boolean)

  if (segments.includes('find-the-meebit')) {
    return locale === 'ja' ? '/jp/find-the-meebit' : '/find-the-meebit'
  }

  if (segments.includes('8th-street')) {
    return locale === 'ja' ? '/jp/8th-street' : '/8th-street'
  }

  if (segments.includes('mountain')) {
    return locale === 'ja' ? '/jp/mountain' : '/mountain'
  }

  if (segments.includes('neon-stack')) {
    return locale === 'ja' ? '/jp/neon-stack' : '/neon-stack'
  }

  if (segments.includes('runway')) {
    return locale === 'ja' ? '/jp/runway' : '/runway'
  }

  if (segments.includes('look-locker')) {
    return locale === 'ja' ? '/jp/look-locker' : '/look-locker'
  }

  if (segments.includes('meet-sergito')) {
    return locale === 'ja' ? '/jp/meet-sergito' : '/meet-sergito'
  }

  if (segments.includes('opensea-market')) {
    return locale === 'ja' ? '/jp/opensea-market' : '/opensea-market'
  }

  if (segments.includes('starlight-rush')) {
    return locale === 'ja' ? '/jp/starlight-rush' : '/starlight-rush'
  }

  if (segments.includes('meebit-cinema')) {
    return locale === 'ja' ? '/jp/meebit-cinema' : '/meebit-cinema'
  }

  if (segments.includes('meebits-podcast')) {
    return locale === 'ja' ? '/jp/meebits-podcast' : '/meebits-podcast'
  }
  if (segments.includes('hiphop-club')) {
    return locale === 'ja' ? '/jp/hiphop-club' : '/hiphop-club'
  }
  if (segments.includes('learn-art')) {
    return locale === 'ja' ? '/jp/learn-art' : '/learn-art'
  }
  if (segments.includes('jazz-bar')) {
    return locale === 'ja' ? '/jp/jazz-bar' : '/jazz-bar'
  }

  if (segments.includes('dj')) {
    return locale === 'ja' ? '/jp/dj' : '/dj'
  }

  if (segments.includes('shore-fishing')) {
    return locale === 'ja' ? '/jp/shore-fishing' : '/shore-fishing'
  }

  if (segments.includes('photo-booth') || segments.includes('pfp-studio')) {
    return locale === 'ja' ? '/jp/photo-booth' : '/photo-booth'
  }

  if (segments.includes('gif-generator')) {
    return locale === 'ja' ? '/jp/gif-generator' : '/gif-generator'
  }

  if (segments.includes('shooting-gallery')) {
    return locale === 'ja' ? '/jp/shooting-gallery' : '/shooting-gallery'
  }

  if (segments.includes('v2')) {
    return locale === 'ja' ? '/jp/v2' : '/v2'
  }

  // Park hub (`/` / `/jp`) and any other path.
  return locale === 'ja' ? JP_PATH_PREFIX : '/'
}

/** 開発時のホットリロード用。通常は不要 */
export function resetLocaleCache() {
  cachedLocale = null
}
