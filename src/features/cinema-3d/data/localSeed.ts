import { calculateSeatComfort } from '@/features/cinema-3d/utils/seatComfort'
import type {
  CinemaVenue,
  SeatItem,
  SeatStatus,
  SeatType,
  ShowtimeItem,
  StudioConfig,
  StudioType,
} from '@/types/cinema'

export const CINEMA_VENUES: CinemaVenue[] = [
  // Jakarta
  {
    id: 'gi-jakarta',
    name: 'Nontonin Grand Indonesia',
    city: 'Jakarta',
    address: 'West Mall Lt. 8, Jl. M.H. Thamrin No. 1, Jakarta Pusat',
    studioIds: [1, 2, 3, 4],
    facilities: ['IMAX Laser', 'Dolby Atmos', 'Premiere Lounge', 'Akses Kursi Roda'],
  },
  {
    id: 'sency-jakarta',
    name: 'Nontonin Senayan City',
    city: 'Jakarta',
    address: 'Lt. 5, Jl. Asia Afrika Lot 19, Gelora, Jakarta Selatan',
    studioIds: [2, 3, 4],
    facilities: ['Dolby Atmos', 'Premiere Lounge', 'Akses Kursi Roda'],
  },
  {
    id: 'pim-jakarta',
    name: 'Nontonin Pondok Indah',
    city: 'Jakarta',
    address: 'PIM 2 Lt. 3, Jl. Metro Pondok Indah, Jakarta Selatan',
    studioIds: [1, 4],
    facilities: ['IMAX Laser', 'Sweetbox', 'Akses Kursi Roda'],
  },
  {
    id: 'mkg-jakarta',
    name: 'Nontonin Kelapa Gading',
    city: 'Jakarta',
    address: 'Mall Kelapa Gading 3 Lt. 3, Jl. Boulevard Kelapa Gading, Jakarta Utara',
    studioIds: [1, 2, 4],
    facilities: ['IMAX Laser', 'Dolby Atmos', 'Sweetbox', 'Akses Kursi Roda'],
  },
  {
    id: 'cp-jakarta',
    name: 'Nontonin Central Park',
    city: 'Jakarta',
    address: 'Lt. 3, Jl. Letjen S. Parman Kav. 28, Jakarta Barat',
    studioIds: [2, 3, 4],
    facilities: ['Dolby Atmos', 'Premiere Lounge', 'Akses Kursi Roda'],
  },
  // Tangerang
  {
    id: 'aeon-bsd-tangerang',
    name: 'Nontonin AEON Mall BSD',
    city: 'Tangerang',
    address: 'Lt. 3, Jl. BSD Raya Utama, Pagedangan, Kab. Tangerang',
    studioIds: [1, 2, 4],
    facilities: ['IMAX Laser', 'Dolby Atmos', 'Akses Kursi Roda'],
  },
  {
    id: 'sms-tangerang',
    name: 'Nontonin Summarecon Mall Serpong',
    city: 'Tangerang',
    address: 'Lt. 2, Jl. Boulevard Gading Serpong, Tangerang',
    studioIds: [2, 4],
    facilities: ['Dolby Atmos', 'Sweetbox', 'Akses Kursi Roda'],
  },
  // Bekasi
  {
    id: 'smb-bekasi',
    name: 'Nontonin Summarecon Mall Bekasi',
    city: 'Bekasi',
    address: 'Lt. 3, Jl. Boulevard Ahmad Yani, Marga Mulya, Bekasi',
    studioIds: [1, 4],
    facilities: ['IMAX Laser', 'Sweetbox', 'Akses Kursi Roda'],
  },
  // Bandung
  {
    id: 'pvj-bandung',
    name: 'Nontonin Paris Van Java',
    city: 'Bandung',
    address: 'Resort Level, Jl. Sukajadi No. 131-139, Bandung',
    studioIds: [2, 4],
    facilities: ['Dolby Atmos', 'Sweetbox', 'Akses Kursi Roda'],
  },
  {
    id: 'paskal-bandung',
    name: 'Nontonin 23 Paskal',
    city: 'Bandung',
    address: 'Lt. 3, Jl. Pasir Kaliki No. 25-27, Andir, Bandung',
    studioIds: [1, 3, 4],
    facilities: ['IMAX Laser', 'Premiere Lounge', 'Akses Kursi Roda'],
  },
  // Surabaya
  {
    id: 'tp-surabaya',
    name: 'Nontonin Tunjungan Plaza',
    city: 'Surabaya',
    address: 'TP 5 Lt. 5, Jl. Jenderal Basuki Rachmat No. 8-12, Surabaya',
    studioIds: [1, 2, 3, 4],
    facilities: ['IMAX Laser', 'Dolby Atmos', 'Premiere Lounge', 'Akses Kursi Roda'],
  },
  {
    id: 'pakuwon-surabaya',
    name: 'Nontonin Pakuwon Mall',
    city: 'Surabaya',
    address: 'Lt. 2, Jl. Mayjen Yono Suwoyo No. 2, Surabaya Barat',
    studioIds: [1, 2, 4],
    facilities: ['IMAX Laser', 'Dolby Atmos', 'Akses Kursi Roda'],
  },
  // Yogyakarta
  {
    id: 'pakuwon-jogja',
    name: 'Nontonin Pakuwon Mall Jogja',
    city: 'Yogyakarta',
    address: 'Lt. 2, Jl. Ring Road Utara, Depok, Sleman, Yogyakarta',
    studioIds: [2, 4],
    facilities: ['Dolby Atmos', 'Sweetbox', 'Akses Kursi Roda'],
  },
  {
    id: 'amplaz-jogja',
    name: 'Nontonin Plaza Ambarrukmo',
    city: 'Yogyakarta',
    address: 'Lt. 3, Jl. Laksda Adisucipto, Caturtunggal, Yogyakarta',
    studioIds: [3, 4],
    facilities: ['Premiere Lounge', 'Sweetbox', 'Akses Kursi Roda'],
  },
  // Semarang
  {
    id: 'paragon-semarang',
    name: 'Nontonin Paragon City',
    city: 'Semarang',
    address: 'Lt. 3, Jl. Pemuda No. 118, Sekayu, Semarang',
    studioIds: [2, 4],
    facilities: ['Dolby Atmos', 'Sweetbox', 'Akses Kursi Roda'],
  },
  {
    id: 'dp-semarang',
    name: 'Nontonin DP Mall',
    city: 'Semarang',
    address: 'Lt. 2, Jl. Pemuda No. 150, Sekayu, Semarang',
    studioIds: [1, 4],
    facilities: ['IMAX Laser', 'Akses Kursi Roda'],
  },
  // Bali
  {
    id: 'beachwalk-bali',
    name: 'Nontonin Beachwalk Kuta',
    city: 'Bali',
    address: 'Lt. 2, Jl. Pantai Kuta, Kuta, Badung, Bali',
    studioIds: [2, 3, 4],
    facilities: ['Dolby Atmos', 'Premiere Lounge', 'Akses Kursi Roda'],
  },
  {
    id: 'lw-denpasar-bali',
    name: 'Nontonin Living World Denpasar',
    city: 'Bali',
    address: 'Lt. 2, Jl. Gatot Subroto Timur, Tonja, Denpasar, Bali',
    studioIds: [1, 4],
    facilities: ['IMAX Laser', 'Sweetbox', 'Akses Kursi Roda'],
  },
  // Medan
  {
    id: 'sunplaza-medan',
    name: 'Nontonin Sun Plaza',
    city: 'Medan',
    address: 'Lt. 4, Jl. KH. Zainul Arifin No. 7, Madras Hulu, Medan',
    studioIds: [1, 2, 4],
    facilities: ['IMAX Laser', 'Dolby Atmos', 'Akses Kursi Roda'],
  },
  // Makassar
  {
    id: 'tsm-makassar',
    name: 'Nontonin Trans Studio Mall',
    city: 'Makassar',
    address: 'Lt. 2, Jl. Metro Tanjung Bunga, Tamalate, Makassar',
    studioIds: [2, 4],
    facilities: ['Dolby Atmos', 'Sweetbox', 'Akses Kursi Roda'],
  },
]

export const LOCAL_STUDIOS: StudioConfig[] = [
  {
    id: 1,
    name: 'Studio 01',
    studioType: 'IMAX',
    screenWidth: 16.0,
    screenHeight: 7.4,
    screenPosX: 0,
    screenPosY: 4.5,
    screenPosZ: 0,
    defaultEyeOffsetY: 1.15,
    defaultFov: 56,
    basePrice: 85000,
    rowsCount: 8,
    colsCount: 12,
  },
  {
    id: 2,
    name: 'Studio 02',
    studioType: 'DOLBY',
    screenWidth: 14.0,
    screenHeight: 6.2,
    screenPosX: 0,
    screenPosY: 4.1,
    screenPosZ: 0,
    defaultEyeOffsetY: 1.15,
    defaultFov: 55,
    basePrice: 75000,
    rowsCount: 8,
    colsCount: 12,
  },
  {
    id: 3,
    name: 'Studio 03',
    studioType: 'PREMIERE',
    screenWidth: 11.4,
    screenHeight: 5.0,
    screenPosX: 0,
    screenPosY: 3.6,
    screenPosZ: 0,
    defaultEyeOffsetY: 1.12,
    defaultFov: 54,
    basePrice: 120000,
    rowsCount: 6,
    colsCount: 8,
  },
  {
    id: 4,
    name: 'Studio 04',
    studioType: 'REGULAR',
    screenWidth: 12.0,
    screenHeight: 5.4,
    screenPosX: 0,
    screenPosY: 3.8,
    screenPosZ: 0,
    defaultEyeOffsetY: 1.15,
    defaultFov: 55,
    basePrice: 50000,
    rowsCount: 8,
    colsCount: 12,
  },
]

const ROW_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K']

export function buildStudioSeats(studio: StudioConfig): SeatItem[] {
  const seats: SeatItem[] = []
  let idCounter = studio.id * 1000
  const aisleCol = studio.colsCount === 8 ? 4 : 6
  const seatSpacingX = studio.studioType === 'PREMIERE' ? 1.3 : 0.92
  const rowSpacingZ =
    studio.studioType === 'IMAX'
      ? 1.75
      : studio.studioType === 'DOLBY'
        ? 1.55
        : studio.studioType === 'PREMIERE'
          ? 1.85
          : 1.4
  const firstRowZ =
    studio.studioType === 'IMAX'
      ? 11.2
      : studio.studioType === 'DOLBY'
        ? 9.8
        : studio.studioType === 'PREMIERE'
          ? 8.8
          : 8.6

  for (let r = 0; r < studio.rowsCount; r++) {
    const rowLabel = ROW_LABELS[r]
    const posZ = firstRowZ + r * rowSpacingZ
    const posY = r * 0.48
    let seatNum = 1

    for (let gridCol = 1; gridCol <= studio.colsCount + 1; gridCol++) {
      if (gridCol === aisleCol + 1) continue

      const centeredIndex = gridCol - (studio.colsCount + 2) / 2
      const posX = Number((centeredIndex * seatSpacingX).toFixed(3))

      let seatType: SeatType = 'REGULAR'
      let priceModifier = 0
      if (r === 0 && (seatNum === 1 || seatNum === studio.colsCount)) {
        seatType = 'WHEELCHAIR'
      } else if (studio.studioType === 'PREMIERE') {
        seatType = 'VIP'
        priceModifier = 20000
      } else if (r === studio.rowsCount - 1 && seatNum >= 3 && seatNum <= studio.colsCount - 2) {
        seatType = 'SWEETBOX'
        priceModifier = 15000
      } else if (r >= studio.rowsCount - 2) {
        seatType = 'VIP'
        priceModifier = 10000
      }

      idCounter += 1
      seats.push({
        id: idCounter,
        studioId: studio.id,
        rowLabel,
        seatNumber: seatNum,
        seatCode: `${rowLabel}${seatNum}`,
        gridRow: r + 1,
        gridCol,
        posX,
        posY: Number(posY.toFixed(3)),
        posZ: Number(posZ.toFixed(3)),
        rotY: Number(Math.atan2(-posX, posZ).toFixed(4)) * 0.35,
        seatType,
        priceModifier,
        isUsable: true,
      })

      seatNum += 1
    }
  }

  return seats
}

export function buildSimulatedStatusMap(
  seats: SeatItem[],
  seed: number,
): Record<number, SeatStatus> {
  const map: Record<number, SeatStatus> = {}
  seats.forEach((seat, idx) => {
    const hash = Math.abs((seat.id * 37 + seed * 17 + idx * 13) % 100)
    // Keep a couple of prime center seats available so "Pilihkan Kursi Terbaik" always finds a Sweet Spot
    if (seat.rowLabel === 'E' && (seat.seatNumber === 6 || seat.seatNumber === 7)) {
      map[seat.id] = 'AVAILABLE'
    } else if (hash < 22) {
      map[seat.id] = 'BOOKED'
    } else if (hash < 28) {
      map[seat.id] = 'LOCKED'
    } else {
      map[seat.id] = 'AVAILABLE'
    }
  })
  return map
}

const TIME_SLOTS_BY_STUDIO: Record<StudioType, string[]> = {
  IMAX: ['13:15', '16:10', '19:15', '21:45'],
  DOLBY: ['14:00', '16:45', '19:40', '22:00'],
  PREMIERE: ['15:00', '18:30', '21:15'],
  REGULAR: ['12:45', '15:20', '18:00', '20:30'],
}

const studioSeatsCache = new Map<number, SeatItem[]>()

export function getStudioSeats(studioId: number): SeatItem[] {
  const cached = studioSeatsCache.get(studioId)
  if (cached) return cached
  const studio =
    LOCAL_STUDIOS.find((item) => item.id === studioId) ?? LOCAL_STUDIOS[0]
  const seats = buildStudioSeats(studio)
  studioSeatsCache.set(studio.id, seats)
  return seats
}

export function getStudioById(studioId: number): StudioConfig {
  return LOCAL_STUDIOS.find((item) => item.id === studioId) ?? LOCAL_STUDIOS[0]
}

export function getVenueById(venueId: string): CinemaVenue {
  return CINEMA_VENUES.find((v) => v.id === venueId) ?? CINEMA_VENUES[0]
}

const studioSummaryCache = new Map<
  number,
  {
    totalSeatsCount: number
    bestSeatCode: string
    bestSeatScore: number
    bestSeatHfov: number
  }
>()

function getStudioSummary(studio: StudioConfig) {
  const cached = studioSummaryCache.get(studio.id)
  if (cached) return cached

  const seats = getStudioSeats(studio.id)
  let bestSeatCode = 'E6'
  let bestSeatScore = 0
  let bestSeatHfov = 41

  for (const seat of seats) {
    const comfort = calculateSeatComfort(seat, studio)
    if (comfort.score > bestSeatScore) {
      bestSeatScore = comfort.score
      bestSeatCode = seat.seatCode
      bestSeatHfov = comfort.hfovDeg
    }
  }

  const summary = {
    totalSeatsCount: seats.length,
    bestSeatCode,
    bestSeatScore,
    bestSeatHfov,
  }
  studioSummaryCache.set(studio.id, summary)
  return summary
}

const showtimesCache = new Map<number, ShowtimeItem[]>()

export function buildShowtimesForMovie(movieId: number): ShowtimeItem[] {
  const cached = showtimesCache.get(movieId)
  if (cached) return cached

  const items: ShowtimeItem[] = []

  CINEMA_VENUES.forEach((venue, vIdx) => {
    const primaryStudioId =
      venue.studioIds[(movieId + vIdx) % venue.studioIds.length]
    const secondaryStudioId =
      venue.studioIds[(movieId + vIdx + 1) % venue.studioIds.length]
    const pickedStudioIds = Array.from(
      new Set([primaryStudioId, secondaryStudioId]),
    )

    pickedStudioIds.forEach((studioId, sIdx) => {
      const studio = getStudioById(studioId)
      const summary = getStudioSummary(studio)
      const slots = TIME_SLOTS_BY_STUDIO[studio.studioType]
      const chosenSlots = slots.slice((vIdx + sIdx) % 2, ((vIdx + sIdx) % 2) + 2)

      chosenSlots.forEach((timeLabel) => {
        items.push({
          id: `${movieId}-${venue.id}-${studio.id}-${timeLabel.replace(':', '')}`,
          movieId,
          venueId: venue.id,
          venueName: venue.name,
          venueCity: venue.city,
          studioId: studio.id,
          studioName: studio.name,
          studioType: studio.studioType,
          timeLabel,
          basePrice: studio.basePrice,
          availableSeatsCount: summary.totalSeatsCount,
          totalSeatsCount: summary.totalSeatsCount,
          bestSeatCode: summary.bestSeatCode,
          bestSeatScore: summary.bestSeatScore,
          bestSeatHfov: summary.bestSeatHfov,
        })
      })
    })
  })

  const sorted = items.sort((a, b) => a.timeLabel.localeCompare(b.timeLabel))
  showtimesCache.set(movieId, sorted)
  return sorted
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount)
}
