import { create } from 'zustand'
import type { CameraMode, SeatItem, StudioConfig } from '@/types/cinema'

interface CinemaState {
  studio: StudioConfig | null
  seats: SeatItem[]
  cameraMode: CameraMode
  povSeat: SeatItem | null
  hoveredSeatId: number | null
  setLayout: (studio: StudioConfig, seats: SeatItem[]) => void
  focusSeatPov: (seat: SeatItem) => void
  resetOverview: () => void
  setHoveredSeat: (id: number | null) => void
}

export const useCinemaStore = create<CinemaState>()((set) => ({
  studio: null,
  seats: [],
  cameraMode: 'POV',
  povSeat: null,
  hoveredSeatId: null,
  setLayout: (studio, seats) => {
    const defaultSeat =
      seats.find((s) => s.rowLabel === 'E' && s.seatNumber === 6) ??
      seats[Math.floor(seats.length / 2)] ??
      null
    set({
      studio,
      seats,
      povSeat: defaultSeat,
      cameraMode: defaultSeat ? 'POV' : 'OVERVIEW',
      hoveredSeatId: null,
    })
  },
  focusSeatPov: (seat) => set({ povSeat: seat, cameraMode: 'POV' }),
  resetOverview: () => set({ cameraMode: 'OVERVIEW' }),
  setHoveredSeat: (id) => set({ hoveredSeatId: id }),
}))
