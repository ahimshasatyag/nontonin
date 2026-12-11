import { create } from 'zustand'
import { hasSupabaseCredentials } from '@/config/env'
import type { SupabaseClient } from '@supabase/supabase-js'

const LOCAL_AUTH_STORAGE_KEY = 'nontonin:local-auth-user:v1'
const LOCAL_ACCOUNTS_STORAGE_KEY = 'nontonin:local-auth-accounts:v1'

export interface AuthUser {
  id: string
  email: string
  displayName: string
  source: 'supabase' | 'local'
}

interface LocalAccountRecord {
  id: string
  email: string
  displayName: string
  password: string
}

interface SignUpResult {
  user: AuthUser | null
  needsConfirmation: boolean
}

interface AuthState {
  user: AuthUser | null
  isHydrated: boolean
  supabaseConfigured: boolean
  hydrate: () => Promise<void>
  signIn: (email: string, password: string) => Promise<AuthUser>
  signUp: (
    displayName: string,
    email: string,
    password: string,
  ) => Promise<SignUpResult>
  updateDisplayName: (displayName: string) => Promise<void>
  signOut: () => Promise<void>
}

function deriveDisplayName(email: string, metadataName?: unknown): string {
  if (typeof metadataName === 'string' && metadataName.trim().length > 0) {
    return metadataName.trim()
  }
  const localPart = email.split('@')[0]?.trim() || 'Pengguna'
  return localPart
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function readLocalUser(): AuthUser | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(LOCAL_AUTH_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<AuthUser>
    if (!parsed.id || !parsed.email) return null
    return {
      id: parsed.id,
      email: parsed.email,
      displayName: parsed.displayName || deriveDisplayName(parsed.email),
      source: 'local',
    }
  } catch {
    return null
  }
}

function writeLocalUser(user: AuthUser | null) {
  if (typeof window === 'undefined') return
  try {
    if (!user) {
      window.localStorage.removeItem(LOCAL_AUTH_STORAGE_KEY)
    } else {
      window.localStorage.setItem(LOCAL_AUTH_STORAGE_KEY, JSON.stringify(user))
    }
  } catch {
    // Ignore storage quota errors
  }
}

function readLocalAccounts(): LocalAccountRecord[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(LOCAL_ACCOUNTS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as LocalAccountRecord[]) : []
  } catch {
    return []
  }
}

function writeLocalAccounts(accounts: LocalAccountRecord[]) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(
      LOCAL_ACCOUNTS_STORAGE_KEY,
      JSON.stringify(accounts),
    )
  } catch {
    // Ignore storage quota errors
  }
}

let authSubscriptionInitialized = false

async function loadSupabaseClient(): Promise<SupabaseClient | null> {
  if (!hasSupabaseCredentials()) return null
  const mod = await import('@/lib/supabase')
  return mod.getSupabaseClient()
}

function hasStoredSupabaseSession(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const hash = window.location.hash
    const search = window.location.search
    if (
      hash.includes('access_token=') ||
      hash.includes('refresh_token=') ||
      search.includes('code=')
    ) {
      return true
    }
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i)
      if (key && key.startsWith('sb-') && key.endsWith('-auth-token')) {
        return true
      }
    }
  } catch {
    return false
  }
  return false
}

export const useAuthStore = create<AuthState>((set) => {
  const ensureAuthSubscription = (supabase: SupabaseClient) => {
    if (authSubscriptionInitialized) return
    authSubscriptionInitialized = true
    supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user?.email) {
        set({
          user: {
            id: session.user.id,
            email: session.user.email,
            displayName: deriveDisplayName(
              session.user.email,
              session.user.user_metadata?.full_name,
            ),
            source: 'supabase',
          },
          isHydrated: true,
          supabaseConfigured: true,
        })
      } else {
        set({ user: null, isHydrated: true, supabaseConfigured: true })
      }
    })
  }

  return {
  user: hasSupabaseCredentials() ? null : readLocalUser(),
  isHydrated: !hasSupabaseCredentials(),
  supabaseConfigured: hasSupabaseCredentials(),

  hydrate: async () => {
    if (!hasSupabaseCredentials()) {
      set({
        user: readLocalUser(),
        isHydrated: true,
        supabaseConfigured: false,
      })
      return
    }

    // Avoid downloading the Supabase SDK on initial visit when no persisted session exists.
    if (!hasStoredSupabaseSession()) {
      set({
        user: null,
        isHydrated: true,
        supabaseConfigured: true,
      })
      return
    }

    const supabase = await loadSupabaseClient()
    if (!supabase) {
      set({
        user: readLocalUser(),
        isHydrated: true,
        supabaseConfigured: false,
      })
      return
    }

    ensureAuthSubscription(supabase)

    try {
      const { data } = await supabase.auth.getUser()
      if (data.user?.email) {
        set({
          user: {
            id: data.user.id,
            email: data.user.email,
            displayName: deriveDisplayName(
              data.user.email,
              data.user.user_metadata?.full_name,
            ),
            source: 'supabase',
          },
          isHydrated: true,
          supabaseConfigured: true,
        })
      } else {
        set({ user: null, isHydrated: true, supabaseConfigured: true })
      }
    } catch {
      set({ isHydrated: true, supabaseConfigured: true })
    }
  },

  signIn: async (email, password) => {
    const normalizedEmail = email.trim().toLowerCase()
    const supabase = await loadSupabaseClient()

    if (supabase) {
      ensureAuthSubscription(supabase)
      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      })
      if (error || !data.user) {
        throw new Error(
          error?.message || 'Email atau kata sandi tidak sesuai.',
        )
      }
      const nextUser: AuthUser = {
        id: data.user.id,
        email: data.user.email ?? normalizedEmail,
        displayName: deriveDisplayName(
          data.user.email ?? normalizedEmail,
          data.user.user_metadata?.full_name,
        ),
        source: 'supabase',
      }
      set({ user: nextUser, isHydrated: true })
      return nextUser
    }

    const accounts = readLocalAccounts()
    const existing = accounts.find((acc) => acc.email === normalizedEmail)
    if (existing && existing.password !== password) {
      throw new Error('Kata sandi tidak sesuai dengan akun lokal tersimpan.')
    }

    const nextUser: AuthUser = existing
      ? {
          id: existing.id,
          email: existing.email,
          displayName: existing.displayName,
          source: 'local',
        }
      : {
          id: `local-${Date.now()}`,
          email: normalizedEmail,
          displayName: deriveDisplayName(normalizedEmail),
          source: 'local',
        }

    writeLocalUser(nextUser)
    set({ user: nextUser, isHydrated: true })
    return nextUser
  },

  signUp: async (displayName, email, password) => {
    const normalizedEmail = email.trim().toLowerCase()
    const cleanName = displayName.trim() || deriveDisplayName(normalizedEmail)
    const supabase = await loadSupabaseClient()

    if (supabase) {
      ensureAuthSubscription(supabase)
      const { data, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          data: {
            full_name: cleanName,
          },
        },
      })
      if (error) {
        throw new Error(error.message || 'Pendaftaran akun gagal diproses.')
      }
      if (data.session && data.user) {
        const nextUser: AuthUser = {
          id: data.user.id,
          email: data.user.email ?? normalizedEmail,
          displayName: cleanName,
          source: 'supabase',
        }
        set({ user: nextUser, isHydrated: true })
        return { user: nextUser, needsConfirmation: false }
      }
      return { user: null, needsConfirmation: true }
    }

    const accounts = readLocalAccounts()
    if (accounts.some((acc) => acc.email === normalizedEmail)) {
      throw new Error('Email ini sudah terdaftar di sesi lokal browser. Silakan masuk.')
    }

    const created: LocalAccountRecord = {
      id: `local-${Date.now()}`,
      email: normalizedEmail,
      displayName: cleanName,
      password,
    }
    writeLocalAccounts([...accounts, created])

    const nextUser: AuthUser = {
      id: created.id,
      email: created.email,
      displayName: created.displayName,
      source: 'local',
    }
    writeLocalUser(nextUser)
    set({ user: nextUser, isHydrated: true })
    return { user: nextUser, needsConfirmation: false }
  },

  updateDisplayName: async (displayName) => {
    const cleanName = displayName.trim()
    if (!cleanName) {
      throw new Error('Nama tampilan tidak boleh kosong.')
    }
    const supabase = await loadSupabaseClient()
    if (supabase) {
      const { data, error } = await supabase.auth.updateUser({
        data: { full_name: cleanName },
      })
      if (error) {
        throw new Error(error.message || 'Gagal memperbarui nama akun.')
      }
      if (data.user?.email) {
        set({
          user: {
            id: data.user.id,
            email: data.user.email,
            displayName: cleanName,
            source: 'supabase',
          },
        })
      }
      return
    }

    set((state) => {
      if (!state.user) return state
      const updatedUser: AuthUser = {
        ...state.user,
        displayName: cleanName,
      }
      writeLocalUser(updatedUser)
      const accounts = readLocalAccounts().map((acc) =>
        acc.id === updatedUser.id ? { ...acc, displayName: cleanName } : acc,
      )
      writeLocalAccounts(accounts)
      return { user: updatedUser }
    })
  },

  signOut: async () => {
    const supabase = await loadSupabaseClient()
    if (supabase) {
      await supabase.auth.signOut()
    }
    writeLocalUser(null)
    set({ user: null })
  },
  }
})
