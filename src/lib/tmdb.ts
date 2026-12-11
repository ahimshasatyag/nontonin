import { env, hasTmdbCredentials } from '@/config/env'
import type {
  TmdbMovieDetail,
  TmdbMovieSummary,
  TmdbPaginatedResponse,
} from '@/types/tmdb'

export class TmdbError extends Error {
  readonly code: 'MISSING_CREDENTIALS' | 'HTTP_ERROR' | 'NETWORK_ERROR'
  readonly status?: number

  constructor(
    message: string,
    code: 'MISSING_CREDENTIALS' | 'HTTP_ERROR' | 'NETWORK_ERROR',
    status?: number,
  ) {
    super(message)
    this.name = 'TmdbError'
    this.code = code
    this.status = status
  }
}

const MISSING_CREDENTIALS_MESSAGE = import.meta.env.DEV
  ? 'Kredensial TMDB belum ditemukan di .env.local.'
  : 'Kredensial TMDB belum dikonfigurasi di Environment Variables Vercel (isi TMDB_READ_ACCESS_TOKEN atau VITE_TMDB_READ_ACCESS_TOKEN / TMDB_API_KEY, lalu redeploy).'

async function fetchViaServerProxy<T>(
  endpoint: string,
  params: Record<string, string>,
  signal?: AbortSignal,
): Promise<T> {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost'
  const proxyUrl = new URL('/api/tmdb', origin)
  proxyUrl.searchParams.set('endpoint', endpoint)
  for (const [k, v] of Object.entries(params)) {
    proxyUrl.searchParams.set(k, v)
  }

  let response: Response
  try {
    response = await fetch(proxyUrl.toString(), {
      headers: { Accept: 'application/json' },
      signal,
    })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err
    }
    throw new TmdbError(
      'Tidak dapat terhubung ke server TMDB. Periksa koneksi internet kamu.',
      'NETWORK_ERROR',
    )
  }

  const contentType = response.headers.get('content-type') ?? ''
  const isJson = contentType.includes('application/json')

  if (!response.ok) {
    let errorCode: string | undefined
    let errorMessage: string | undefined
    if (isJson) {
      try {
        const body = (await response.json()) as {
          code?: string
          message?: string
        }
        errorCode = body.code
        errorMessage = body.message
      } catch {
        // Ignore malformed error body
      }
    }

    if (
      errorCode === 'MISSING_CREDENTIALS' ||
      response.status === 404 ||
      !isJson
    ) {
      throw new TmdbError(MISSING_CREDENTIALS_MESSAGE, 'MISSING_CREDENTIALS')
    }

    throw new TmdbError(
      errorMessage || `Permintaan TMDB gagal dengan status ${response.status}.`,
      'HTTP_ERROR',
      response.status,
    )
  }

  if (!isJson) {
    throw new TmdbError(MISSING_CREDENTIALS_MESSAGE, 'MISSING_CREDENTIALS')
  }

  return (await response.json()) as TmdbMovieDetail & T
}

async function tmdbRequest<T>(
  endpoint: string,
  params: Record<string, string> = {},
  signal?: AbortSignal,
): Promise<T> {
  if (!hasTmdbCredentials()) {
    return fetchViaServerProxy<T>(endpoint, params, signal)
  }

  const makeUrl = (withApiKey: boolean) => {
    const url = new URL(`${env.tmdbBaseUrl}${endpoint}`)
    for (const [k, v] of Object.entries(params)) {
      url.searchParams.set(k, v)
    }
    if (withApiKey && env.tmdbApiKey) {
      url.searchParams.set('api_key', env.tmdbApiKey)
    }
    return url.toString()
  }

  const fetchWithBearer = async () => {
    const headers: HeadersInit = { Accept: 'application/json' }
    if (env.tmdbReadAccessToken) {
      headers.Authorization = `Bearer ${env.tmdbReadAccessToken}`
    }
    return fetch(makeUrl(!env.tmdbReadAccessToken), { headers, signal })
  }

  let response: Response
  try {
    response = await fetchWithBearer()
    if (response.status === 401 && env.tmdbApiKey && env.tmdbReadAccessToken) {
      response = await fetch(makeUrl(true), {
        headers: { Accept: 'application/json' },
        signal,
      })
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err
    }
    throw new TmdbError(
      'Tidak dapat terhubung ke server TMDB. Periksa koneksi internet kamu.',
      'NETWORK_ERROR',
    )
  }

  if (!response.ok) {
    throw new TmdbError(
      `Permintaan TMDB gagal dengan status ${response.status}.`,
      'HTTP_ERROR',
      response.status,
    )
  }

  return (await response.json()) as TmdbMovieDetail & T
}

export function getTmdbImageUrl(
  path: string | null | undefined,
  size:
    | 'w92'
    | 'w154'
    | 'w185'
    | 'w300'
    | 'w342'
    | 'w500'
    | 'w780'
    | 'w1280' = 'w500',
): string | null {
  if (!path) return null
  return `${env.tmdbImageBaseUrl}/${size}${path}`
}

declare global {
  interface Window {
    __NONTONIN_NOW_PLAYING__?: Promise<TmdbPaginatedResponse<TmdbMovieSummary> | null>
  }
}

export async function getNowPlayingMovies(
  signal?: AbortSignal,
): Promise<TmdbMovieSummary[]> {
  if (typeof window !== 'undefined' && window.__NONTONIN_NOW_PLAYING__) {
    const prefetchedPromise = window.__NONTONIN_NOW_PLAYING__
    window.__NONTONIN_NOW_PLAYING__ = undefined
    try {
      const prefetched = await prefetchedPromise
      if (prefetched && Array.isArray(prefetched.results)) {
        return prefetched.results
      }
    } catch {
      // Fall back to standard tmdbRequest below
    }
  }

  const data = await tmdbRequest<TmdbPaginatedResponse<TmdbMovieSummary>>(
    '/movie/now_playing',
    { language: 'id-ID', region: 'ID', page: '1' },
    signal,
  )
  return data.results
}

export async function getNowPlayingEnOverviews(
  signal?: AbortSignal,
): Promise<Map<number, string>> {
  const data = await tmdbRequest<TmdbPaginatedResponse<TmdbMovieSummary>>(
    '/movie/now_playing',
    { language: 'en-US', region: 'ID', page: '1' },
    signal,
  )
  const map = new Map<number, string>()
  data.results.forEach((m) => {
    if (m.overview?.trim()) map.set(m.id, m.overview)
  })
  return map
}

export async function getUpcomingMovies(
  signal?: AbortSignal,
): Promise<TmdbMovieSummary[]> {
  const data = await tmdbRequest<TmdbPaginatedResponse<TmdbMovieSummary>>(
    '/movie/upcoming',
    { language: 'id-ID', region: 'ID', page: '1' },
    signal,
  )
  return data.results
}

export async function getMovieDetail(
  movieId: number,
  signal?: AbortSignal,
): Promise<TmdbMovieDetail> {
  const [idDetail, enDetail] = await Promise.all([
    tmdbRequest<TmdbMovieDetail>(
      `/movie/${movieId}`,
      { language: 'id-ID', append_to_response: 'videos,credits' },
      signal,
    ),
    tmdbRequest<TmdbMovieDetail>(
      `/movie/${movieId}`,
      { language: 'en-US', append_to_response: 'videos' },
      signal,
    ).catch(() => null),
  ])

  const hasIdOverview = Boolean(
    idDetail.overview && idDetail.overview.trim().length > 0,
  )
  const hasIdTrailer = Boolean(
    idDetail.videos?.results?.some(
      (v) => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser'),
    ),
  )

  return {
    ...idDetail,
    overview: hasIdOverview
      ? idDetail.overview
      : enDetail?.overview || idDetail.overview,
    videos: hasIdTrailer
      ? idDetail.videos
      : enDetail?.videos ?? idDetail.videos,
  }
}
