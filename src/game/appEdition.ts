/** App edition from URL path. */

export type AppEdition =
  | 'v1'
  | 'v2'
  | '8th-street'
  | 'mountain'
  | 'neon'
  | 'runway'
  | 'closet'
  | 'sergito'
  | 'opensea'
  | 'shooting'
  | 'starlight'
  | 'cinema'
  | 'podcast'
  | 'hiphop'
  | 'learnArt'
  | 'jazzBar'
  | 'fishing'
  | 'pfp'
  | 'dj'
  | 'gif'
  | 'top'

export function getPathSegments(pathname = typeof window !== 'undefined' ? window.location.pathname : '/') {
  return pathname.split('/').filter(Boolean)
}

export function getAppEdition(pathname = typeof window !== 'undefined' ? window.location.pathname : '/'): AppEdition {
  const segments = getPathSegments(pathname)
  if (segments.includes('dj')) {
    return 'dj'
  }
  if (segments.includes('gif-generator')) {
    return 'gif'
  }
  if (segments.includes('shore-fishing')) {
    return 'fishing'
  }
  if (segments.includes('starlight-rush')) {
    return 'starlight'
  }
  if (segments.includes('meebit-cinema')) {
    return 'cinema'
  }
  if (segments.includes('meebits-podcast')) {
    return 'podcast'
  }
  if (segments.includes('hiphop-club')) {
    return 'hiphop'
  }
  if (segments.includes('learn-art')) {
    return 'learnArt'
  }
  if (segments.includes('jazz-bar')) {
    return 'jazzBar'
  }
  if (segments.includes('photo-booth') || segments.includes('pfp-studio')) {
    return 'pfp'
  }
  if (segments.includes('shooting-gallery')) {
    return 'shooting'
  }
  if (segments.includes('look-locker')) {
    return 'closet'
  }
  if (segments.includes('meet-sergito')) {
    return 'sergito'
  }
  if (segments.includes('opensea-market')) {
    return 'opensea'
  }
  if (segments.includes('runway')) {
    return 'runway'
  }
  if (segments.includes('neon-stack')) {
    return 'neon'
  }
  if (segments.includes('mountain')) {
    return 'mountain'
  }
  if (segments.includes('8th-street')) {
    return '8th-street'
  }
  if (segments.includes('v2')) {
    return 'v2'
  }
  if (segments.includes('find-the-meebit')) {
    return 'v1'
  }
  // `/` and `/jp` are the park hub.
  return 'top'
}

export function isTraitHuntEdition(pathname?: string) {
  return getAppEdition(pathname) === 'v2'
}

export function isEightStreetEdition(pathname?: string) {
  return getAppEdition(pathname) === '8th-street'
}

export function isMountainEdition(pathname?: string) {
  const edition = getAppEdition(pathname)
  return edition === 'mountain' || edition === 'neon'
}

let cachedEdition: AppEdition | null = null

export function getCachedAppEdition() {
  if (cachedEdition === null) {
    cachedEdition = getAppEdition()
  }
  return cachedEdition
}
