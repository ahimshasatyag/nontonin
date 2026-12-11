import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { env, hasSupabaseCredentials } from '@/config/env'

export { hasSupabaseCredentials }

let cachedClient: SupabaseClient | null = null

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
