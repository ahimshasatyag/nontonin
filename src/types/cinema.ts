export type StudioType = 'REGULAR' | 'PREMIERE' | 'IMAX' | 'DOLBY'

export type SeatType = 'REGULAR' | 'VIP' | 'SWEETBOX' | 'WHEELCHAIR'

export type SeatStatus = 'AVAILABLE' | 'LOCKED' | 'BOOKED'

export type CameraMode = 'OVERVIEW' | 'POV'

export type ComfortTier = 'Sweet Spot' | 'Nyaman' | 'Cukup' | 'Kurang Ideal'

export interface StudioConfig {
  id: number
  name: string
  studioType: StudioType
  screenWidth: number
  screenHeight: number
  screenPosX: number
  screenPosY: number
  screenPosZ: number
  defaultEyeOffsetY: number
  defaultFov: number
  basePrice: number
  rowsCount: number
  colsCount: number
}

export interface SeatItem {
  id: number
  studioId: number
  rowLabel: string
  seatNumber: number
  seatCode: string
  gridRow: number
  gridCol: number
  posX: number
  posY: number
  posZ: number
  rotY: number
  eyeOffsetY?: number
  seatType: SeatType
  priceModifier: number
  isUsable: boolean
}

export interface CinemaVenue {
  id: string
  name: string
  city: string
  address: string
  studioIds: number[]
  facilities: string[]
}

export interface ShowtimeItem {
  id: string
  movieId: number
  venueId: string
  venueName: string
  venueCity: string
  studioId: number
  studioName: string
  studioType: StudioType
  timeLabel: string
  basePrice: number
  availableSeatsCount: number
  totalSeatsCount: number
  bestSeatCode: string
  bestSeatScore: number
  bestSeatHfov: number
}

export interface SeatComfortResult {
  score: number
  tier: ComfortTier
  hfovDeg: number
  verticalTopDeg: number
  offAxisDeg: number
  distanceMeters: number
}

