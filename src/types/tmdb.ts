export interface TmdbMovieSummary {
  id: number
  title: string
  original_title: string
  overview: string
  poster_path: string | null
  backdrop_path: string | null
  release_date: string
  vote_average: number
  vote_count: number
  genre_ids: number[]
  popularity: number
  adult: boolean
  original_language?: string
}

export interface TmdbPaginatedResponse<T> {
  page: number
  results: T[]
  total_pages: number
  total_results: number
}

export interface TmdbGenre {
  id: number
  name: string
}

export interface TmdbVideo {
  id: string
  key: string
  name: string
  site: string
  type: string
  official: boolean
}

export interface TmdbCastMember {
  id: number
  name: string
  character: string
  profile_path: string | null
}

export interface TmdbCrewMember {
  id: number
  name: string
  job: string
  department: string
}

export interface TmdbProductionCountry {
  iso_3166_1: string
  name: string
}

export interface TmdbMovieDetail extends Omit<TmdbMovieSummary, 'genre_ids'> {
  genres: TmdbGenre[]
  runtime: number | null
  tagline: string
  production_countries?: TmdbProductionCountry[]
  videos?: {
    results: TmdbVideo[]
  }
  credits?: {
    cast: TmdbCastMember[]
    crew?: TmdbCrewMember[]
  }
}

export const TMDB_GENRE_ID_MAP: Record<number, string> = {
  28: 'Aksi',
  12: 'Petualangan',
  16: 'Animasi',
  35: 'Komedi',
  80: 'Kriminal',
  99: 'Dokumenter',
  18: 'Drama',
  10751: 'Keluarga',
  14: 'Fantasi',
  36: 'Sejarah',
  27: 'Horor',
  10402: 'Musik',
  9648: 'Misteri',
  10749: 'Romansa',
  878: 'Fiksi Ilmiah',
  53: 'Thriller',
  10752: 'Perang',
  37: 'Barat',
}

