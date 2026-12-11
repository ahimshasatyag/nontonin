export const env = {
  tmdbBaseUrl:
    import.meta.env.VITE_TMDB_BASE_URL?.trim() || 'https://api.themoviedb.org/3',
  tmdbImageBaseUrl:
    import.meta.env.VITE_TMDB_IMAGE_BASE_URL?.trim() ||
    'https://image.tmdb.org/t/p',
  tmdbReadAccessToken:
    import.meta.env.VITE_TMDB_READ_ACCESS_TOKEN?.trim() || '',
  tmdbApiKey: import.meta.env.VITE_TMDB_API_KEY?.trim() || '',
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL?.trim() || '',
  supabaseAnonKey:
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ||
    '',
} as const

export function hasTmdbCredentials(): boolean {
  return Boolean(env.tmdbReadAccessToken || env.tmdbApiKey)
}

export function hasSupabaseCredentials(): boolean {
  return Boolean(
    env.supabaseUrl &&
      env.supabaseAnonKey &&
      !env.supabaseUrl.includes('your-project'),
  )
}

