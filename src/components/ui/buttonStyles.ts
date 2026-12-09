/**
 * Shared Tailwind button animation presets:
 * Smooth hover ring + offset, subtle light sweep, and tactile click press,
 * tailored to Nontonin's dark obsidian & golden projection palette.
 */

const BTN_BASE =
  'relative overflow-hidden rounded transition-all duration-300 ease-out active:scale-[0.96] active:duration-100 motion-reduce:transition-none motion-reduce:active:scale-100 before:pointer-events-none before:absolute before:inset-0 before:-translate-x-full before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent before:transition-transform before:duration-500 hover:before:translate-x-full disabled:cursor-not-allowed disabled:ring-0 disabled:hover:ring-0 disabled:hover:ring-offset-0 disabled:active:scale-100 disabled:before:hidden'

/** Primary amber CTA (Pesan Kursi, Semua Segera Hadir, Lihat Detail Film, Kunci Kursi, Pilihkan Kursi Terbaik) */
export const BTN_AMBER = `${BTN_BASE} bg-[#ffc24a] text-[#0b0b0b] hover:bg-[#ffd55a] hover:ring-2 hover:ring-[#ffc24a] hover:ring-offset-2 hover:ring-offset-[#12100c] disabled:bg-[#332b1c] disabled:text-[#8c8270] disabled:hover:bg-[#332b1c]`

/** Dark obsidian outline button with gold hover ring (Detail Film, Semua Lokasi Bioskop, Buka Halaman Studio, Kembali, Kosongkan, Simpan Pengingat, Ingatkan) */
export const BTN_DARK = `${BTN_BASE} border border-[#4a3c22] bg-[#12100c] text-[#f4efe4] hover:border-[#ffc24a] hover:bg-[#241e14] hover:text-[#ffd55a] hover:ring-2 hover:ring-[#ffc24a]/75 hover:ring-offset-2 hover:ring-offset-[#12100c] disabled:border-[#332b1c] disabled:bg-[#1b1812] disabled:text-[#8c8270] disabled:hover:border-[#332b1c] disabled:hover:bg-[#1b1812] disabled:hover:text-[#8c8270]`

/** Dark button that fills golden amber on hover (Lihat Spesifikasi Lengkap, Lihat Film IMAX/Studio, Detail) */
export const BTN_DARK_FILL = `${BTN_BASE} border border-[#453821] bg-[#12100c] text-[#f4efe4] hover:border-[#ffc24a] hover:bg-[#ffc24a] hover:text-[#0b0b0b] hover:ring-2 hover:ring-[#ffc24a] hover:ring-offset-2 hover:ring-offset-[#12100c]`

/** Active/saved highlight state (Simpan Pengingat tersimpan, Ingatkan disimpan, POV Kursi / Tampak Studio aktif) */
export const BTN_ACTIVE_GOLD = `${BTN_BASE} border border-[#ffc24a] bg-[#2a2110] text-[#ffd55a] hover:bg-[#362a14] hover:ring-2 hover:ring-[#ffc24a]/80 hover:ring-offset-2 hover:ring-offset-[#12100c]`

/** Active solid toggle button (POV Kursi, Tampak Studio active mode) */
export const BTN_TOGGLE_ACTIVE = `${BTN_BASE} border border-[#ffc24a] bg-[#ffc24a] text-[#0b0b0b] hover:bg-[#ffd55a] hover:ring-2 hover:ring-[#ffc24a] hover:ring-offset-2 hover:ring-offset-[#0b0b0b]`

/** Inactive dark toggle button (POV Kursi, Tampak Studio idle mode) */
export const BTN_TOGGLE_IDLE = `${BTN_BASE} border border-[#3b311f] bg-[#0b0b0b]/90 text-[#f4efe4] hover:border-[#ffc24a] hover:bg-[#1f1a12] hover:text-[#ffd55a] hover:ring-2 hover:ring-[#ffc24a]/70 hover:ring-offset-2 hover:ring-offset-[#0b0b0b]`
