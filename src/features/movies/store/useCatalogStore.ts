import { create } from 'zustand'
import type { StudioType } from '@/types/cinema'

export type StudioFilter = 'ALL' | StudioType

interface CatalogState {
  studioFilter: StudioFilter
  searchQuery: string
  setStudioFilter: (filter: StudioFilter) => void
  setSearchQuery: (query: string) => void
}

export const useCatalogStore = create<CatalogState>()((set) => ({
  studioFilter: 'ALL',
  searchQuery: '',
  setStudioFilter: (studioFilter) => set({ studioFilter }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
}))
