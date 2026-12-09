import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { SeatItem, SeatStatus } from '@/types/cinema'

interface BookingState {
  seatStatusMap: Record<number, SeatStatus>
  selectedSeatIds: number[]
  initStatusMap: (statusMap: Record<number, SeatStatus>) => void
  toggleSeat: (seat: SeatItem) => void
  clearSelection: () => void
}

export const useBookingStore = create<BookingState>()(
  persist(
    (set) => ({
      seatStatusMap: {},
      selectedSeatIds: [],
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
      clearSelection: () => set({ selectedSeatIds: [] }),
    }),
    {
      name: 'nontonin-booking',
      partialize: (state) => ({
        seatStatusMap: state.seatStatusMap,
        selectedSeatIds: state.selectedSeatIds,
      }),
    },
  ),
)
