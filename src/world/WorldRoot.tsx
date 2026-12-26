import type { VenueId } from '../game/venueConfig'
import { isMatchHallVenue } from '../game/venueConfig'
import { ClubWorld } from './ClubWorld'
import { MuseumWorld } from './MuseumWorld'
import { StationWorld } from './StationWorld'

type WorldRootProps = {
  venueId: VenueId
}

export function WorldRoot({ venueId }: WorldRootProps) {
  if (venueId === 'club') return <ClubWorld />
  return isMatchHallVenue(venueId) ? <StationWorld /> : <MuseumWorld />
}
