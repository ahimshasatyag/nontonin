import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { EASE_EXIT, EASE_OUT_EXPO } from '@/components/motion/Reveal'
import type { AuthUser } from '@/stores/useAuthStore'
import type { AppRoute } from '@/stores/useNavigationStore'

interface NavbarAccountDropdownProps {
  isOpen: boolean
  authUser: AuthUser
  userInitial: string
  routeName: AppRoute['name']
  bookmarkCount: number
  isSigningOut: boolean
  onOpenAccountPage: () => void
  onOpenBookmarks: () => void
  onLogout: () => void
}

function AccountGlyph({ size = 15 }: { size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
    >
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
    </svg>
  )
}

export function NavbarAccountDropdown({
  isOpen,
  authUser,
  userInitial,
  routeName,
  bookmarkCount,
  isSigningOut,
  onOpenAccountPage,
  onOpenBookmarks,
  onLogout,
}: NavbarAccountDropdownProps) {
  const reduced = Boolean(useReducedMotion())
  const [hoveredAccountAction, setHoveredAccountAction] = useState<
    'account' | 'bookmarks' | 'logout' | null
  >(null)

  const activeLiquidKey =
    hoveredAccountAction ??
    (routeName === 'account'
      ? 'account'
      : routeName === 'bookmarks'
        ? 'bookmarks'
        : null)

  const glassSpring = reduced
    ? { duration: 0.01 }
    : {
        type: 'spring' as const,
        stiffness: 420,
        damping: 32,
        mass: 0.72,
      }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          id="navbar-account-menu"
          role="menu"
          aria-label="Menu akun Nontonin"
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={
            reduced
              ? { opacity: 0, transition: { duration: 0.08 } }
              : {
                  opacity: 0,
                  y: -6,
                  scale: 0.97,
                  transition: { duration: 0.14, ease: EASE_EXIT },
                }
          }
          transition={{
            duration: reduced ? 0.08 : 0.2,
            ease: EASE_OUT_EXPO,
          }}
          className="absolute right-0 top-full z-50 mt-2 w-60 origin-top-right overflow-hidden rounded-2xl border border-[#fff6c4]/22 bg-[#16120c]/74 text-[#f4efe4] shadow-[0_24px_60px_rgba(0,0,0,0.72),0_0_0_1px_rgba(255,194,74,0.12),inset_0_1.5px_0_rgba(255,246,196,0.32),inset_0_-1px_0_rgba(255,194,74,0.12)] backdrop-blur-2xl backdrop-saturate-150"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 80% 42% at 50% 0%, rgba(255, 226, 140, 0.16) 0%, rgba(255, 194, 74, 0.04) 48%, rgba(255, 194, 74, 0) 80%), linear-gradient(155deg, rgba(255, 246, 196, 0.1) 0%, rgba(255, 246, 196, 0.02) 38%, rgba(0, 0, 0, 0.16) 100%)',
            }}
          />

          <div className="relative z-[1] flex items-center gap-3 border-b border-[#fff6c4]/12 px-3.5 py-3">
            <span
              aria-hidden="true"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#ffc24a]/55 bg-[#1f1a11]/85 font-display text-lg font-extrabold uppercase text-[#ffd55a] shadow-[inset_0_1px_0_rgba(255,246,196,0.28)]"
            >
              {userInitial}
            </span>
            <div className="min-w-0">
              <div className="truncate font-display text-base font-extrabold uppercase leading-tight text-[#f4efe4]">
                {authUser.displayName}
              </div>
              <div className="truncate text-[11px] text-[#c2b8a3]">
                {authUser.email}
              </div>
            </div>
          </div>

          <div
            className="relative z-[1] space-y-0.5 p-1.5"
            onMouseLeave={() => setHoveredAccountAction(null)}
          >
            <motion.button
              type="button"
              role="menuitem"
              onClick={onOpenAccountPage}
              onMouseEnter={() => setHoveredAccountAction('account')}
              onFocus={() => setHoveredAccountAction('account')}
              whileTap={reduced ? undefined : { scale: 0.97 }}
              className={`relative flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold uppercase tracking-[0.07em] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#ffc24a] ${
                activeLiquidKey === 'account' ? 'text-[#ffd55a]' : 'text-[#f4efe4]'
              }`}
            >
              {activeLiquidKey === 'account' && (
                <motion.span
                  layoutId="navbar-account-liquid-pill"
                  aria-hidden="true"
                  transition={glassSpring}
                  className="pointer-events-none absolute inset-0 rounded-xl border border-[#fff2b8]/28 bg-gradient-to-b from-[#fff2b8]/18 via-[#ffc24a]/11 to-[#ffc24a]/5 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,246,196,0.42),inset_0_-1px_0_rgba(255,194,74,0.14),0_8px_20px_rgba(0,0,0,0.34)]"
                />
              )}
              <span className="relative z-[1] inline-flex items-center gap-2.5">
                <AccountGlyph size={15} />
                <span>Akun</span>
              </span>
            </motion.button>

            <motion.button
              type="button"
              role="menuitem"
              onClick={onOpenBookmarks}
              onMouseEnter={() => setHoveredAccountAction('bookmarks')}
              onFocus={() => setHoveredAccountAction('bookmarks')}
              whileTap={reduced ? undefined : { scale: 0.97 }}
              className={`relative flex min-h-11 w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold uppercase tracking-[0.07em] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#ffc24a] ${
                activeLiquidKey === 'bookmarks'
                  ? 'text-[#ffd55a]'
                  : 'text-[#f4efe4]'
              }`}
            >
              {activeLiquidKey === 'bookmarks' && (
                <motion.span
                  layoutId="navbar-account-liquid-pill"
                  aria-hidden="true"
                  transition={glassSpring}
                  className="pointer-events-none absolute inset-0 rounded-xl border border-[#fff2b8]/28 bg-gradient-to-b from-[#fff2b8]/18 via-[#ffc24a]/11 to-[#ffc24a]/5 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,246,196,0.42),inset_0_-1px_0_rgba(255,194,74,0.14),0_8px_20px_rgba(0,0,0,0.34)]"
                />
              )}
              <span className="relative z-[1] inline-flex items-center gap-2.5">
                <svg
                  aria-hidden="true"
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#ffc24a"
                  strokeWidth="2.1"
                >
                  <path d="M6 4h12v17l-6-4-6 4V4z" />
                </svg>
                <span>Bookmark</span>
              </span>
              <span
                className={`tabular relative z-[1] rounded-md border px-2 py-0.5 text-[10px] font-bold transition-colors duration-200 ${
                  activeLiquidKey === 'bookmarks'
                    ? 'border-[#ffc24a]/60 bg-[#12100c]/80 text-[#ffd55a]'
                    : 'border-[#fff6c4]/18 bg-[#12100c]/70 text-[#ffd55a]'
                }`}
              >
                {bookmarkCount}
              </span>
            </motion.button>

            <div
              role="separator"
              className="my-1.5 border-t border-[#fff6c4]/12"
            />

            <motion.button
              type="button"
              role="menuitem"
              disabled={isSigningOut}
              onClick={onLogout}
              onMouseEnter={() => setHoveredAccountAction('logout')}
              onFocus={() => setHoveredAccountAction('logout')}
              whileTap={reduced ? undefined : { scale: 0.97 }}
              className={`relative flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold uppercase tracking-[0.07em] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-red-400 disabled:opacity-50 ${
                activeLiquidKey === 'logout'
                  ? 'text-[#ffd8cf]'
                  : 'text-[#e8b4a8]'
              }`}
            >
              {activeLiquidKey === 'logout' && (
                <motion.span
                  layoutId="navbar-account-liquid-pill"
                  aria-hidden="true"
                  transition={glassSpring}
                  className="pointer-events-none absolute inset-0 rounded-xl border border-red-300/30 bg-gradient-to-b from-red-400/22 via-red-500/12 to-red-500/5 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,214,205,0.34),inset_0_-1px_0_rgba(248,113,113,0.14),0_8px_20px_rgba(0,0,0,0.34)]"
                />
              )}
              <span className="relative z-[1] inline-flex items-center gap-2.5">
                <svg
                  aria-hidden="true"
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.1"
                >
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
                <span>{isSigningOut ? 'Keluar...' : 'Logout'}</span>
              </span>
            </motion.button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
