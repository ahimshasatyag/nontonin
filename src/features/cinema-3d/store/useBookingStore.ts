import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { SeatItem, SeatStatus } from '@/types/cinema'

interface BookingState {
  seatStatusMap: Record<number, SeatStatus>
  selectedSeatIds: number[]
  bookedSeatCodesByShowtime: Record<string, string[]>
  initStatusMap: (statusMap: Record<number, SeatStatus>) => void
  toggleSeat: (seat: SeatItem) => void
  markSeatsStatus: (seatIds: number[], status: SeatStatus) => void
  recordBookedSeats: (showtimeKey: string, seatCodes: string[]) => void
  clearSelection: () => void
}

export const useBookingStore = create<BookingState>()(
  persist(
    (set) => ({
      seatStatusMap: {},
      selectedSeatIds: [],
      bookedSeatCodesByShowtime: {},
      initStatusMap: (statusMap) =>
        set({ seatStatusMap: statusMap, selectedSeatIds: [] }),
      toggleSeat: (seat) =>
        set((state) => {
          const status = state.seatStatusMap[seat.id] ?? 'AVAILABLE'
          if (status !== 'AVAILABLE') return state
          const exists = state.selectedSeatIds.includes(seat.id)
          if (exists) {
            return {
              selectedSeatIds: state.selectedSeatIds.filter(
                (id) => id !== seat.id,
              ),
            }
          }
          if (state.selectedSeatIds.length >= 6) return state
          return { selectedSeatIds: [...state.selectedSeatIds, seat.id] }
        }),
      markSeatsStatus: (seatIds, status) =>
        set((state) => {
          const nextMap = { ...state.seatStatusMap }
          for (const id of seatIds) {
            nextMap[id] = status
          }
          return {
            seatStatusMap: nextMap,
            selectedSeatIds:
              status === 'BOOKED' || status === 'AVAILABLE'
                ? state.selectedSeatIds.filter((id) => !seatIds.includes(id))
                : state.selectedSeatIds,
          }
        }),
      recordBookedSeats: (showtimeKey, seatCodes) =>
        set((state) => {
          const normalizedKey = showtimeKey.trim()
          const cleanedCodes = seatCodes
            .map((code) => code.trim().toUpperCase())
            .filter(Boolean)
          if (!normalizedKey || cleanedCodes.length === 0) return state
          const existing = state.bookedSeatCodesByShowtime[normalizedKey] ?? []
          const merged = Array.from(new Set([...existing, ...cleanedCodes]))
          if (merged.length === existing.length) return state
          return {
            bookedSeatCodesByShowtime: {
              ...state.bookedSeatCodesByShowtime,
              [normalizedKey]: merged,
            },
          }
        }),
      clearSelection: () => set({ selectedSeatIds: [] }),
    }),
    {
      name: 'nontonin-booking',
      partialize: (state) => ({
        seatStatusMap: state.seatStatusMap,
        selectedSeatIds: state.selectedSeatIds,
        bookedSeatCodesByShowtime: state.bookedSeatCodesByShowtime,
      }),
    },
  ),
)
