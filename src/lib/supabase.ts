import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { env } from '@/config/env'

let cachedClient: SupabaseClient | null = null

export function hasSupabaseCredentials(): boolean {
  return Boolean(
    env.supabaseUrl &&
      env.supabaseAnonKey &&
      !env.supabaseUrl.includes('your-project'),
  )
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!hasSupabaseCredentials()) return null
  if (!cachedClient) {
    cachedClient = createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
      realtime: {
        params: {
          eventsPerSecond: 5,
        },
      },
    })
  }
  return cachedClient
}
