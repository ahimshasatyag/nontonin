import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { EASE_EXIT, EASE_OUT_EXPO } from '@/components/motion/Reveal'

export interface DropdownOption {
  value: string
  label: string
  searchText?: string
}

export interface SearchableDropdownProps {
  id?: string
  ariaLabel?: string
  options: DropdownOption[]
  value: string
  onChange: (value: string) => void
  placeholder?: string
  searchPlaceholder?: string
  emptyText?: string
  disabled?: boolean
  size?: 'sm' | 'md' | 'lg'
  accent?: boolean
  uppercase?: boolean
  surface?: 'surface' | 'ground'
  usePortal?: boolean
  align?: 'left' | 'right'
  className?: string
}

interface MatchResult {
  matched: boolean
  score: number
  indices: number[]
}

interface PanelPosition {
  top: number
  left: number
  width: number
  openUpward: boolean
}

function matchOption(label: string, query: string, extra?: string): MatchResult {
  const trimmed = query.trim()
  if (!trimmed) {
    return { matched: true, score: 0, indices: [] }
  }

  const lowerLabel = label.toLowerCase()
  const lowerQuery = trimmed.toLowerCase()

  // 1. Exact contiguous substring match on label (highest priority)
  const exactIndex = lowerLabel.indexOf(lowerQuery)
  if (exactIndex !== -1) {
    const indices: number[] = []
    for (let i = 0; i < lowerQuery.length; i += 1) {
      indices.push(exactIndex + i)
    }
    return {
      matched: true,
      score: exactIndex === 0 ? 300 : 200 - exactIndex,
      indices,
    }
  }

  // 2. Ordered fuzzy subsequence match on label (ignoring whitespace in query)
  const compactQuery = lowerQuery.replace(/\s+/g, '')
  if (compactQuery.length > 0) {
    const indices: number[] = []
    let cursor = 0
    for (let qIdx = 0; qIdx < compactQuery.length; qIdx += 1) {
      const ch = compactQuery[qIdx]
      const found = lowerLabel.indexOf(ch, cursor)
      if (found === -1) {
        indices.length = 0
        break
      }
      indices.push(found)
      cursor = found + 1
    }

    if (indices.length === compactQuery.length) {
      const span = indices[indices.length - 1] - indices[0] + 1
      return {
        matched: true,
        score: 120 - span,
        indices,
      }
    }
  }

  // 3. Fallback match against extra searchText (if provided)
  if (extra && extra.toLowerCase().includes(lowerQuery)) {
    return { matched: true, score: 50, indices: [] }
  }

  return { matched: false, score: -1, indices: [] }
}

function renderHighlightedLabel(label: string, indices: number[]): ReactNode {
  if (indices.length === 0) return label

  const indexSet = new Set(indices)
  const segments: ReactNode[] = []
  let buffer = ''
  let bufferHighlighted = false

  for (let i = 0; i < label.length; i += 1) {
    const isHit = indexSet.has(i)
    if (i === 0) {
      buffer = label[i]
      bufferHighlighted = isHit
    } else if (isHit === bufferHighlighted) {
      buffer += label[i]
    } else {
      segments.push(
        bufferHighlighted ? (
          <strong key={`h-${i}`} className="font-bold text-[#ffc24a]">
            {buffer}
          </strong>
        ) : (
          <span key={`n-${i}`}>{buffer}</span>
        ),
      )
      buffer = label[i]
      bufferHighlighted = isHit
    }
  }

  if (buffer) {
    segments.push(
      bufferHighlighted ? (
        <strong key="h-end" className="font-bold text-[#ffc24a]">
          {buffer}
        </strong>
      ) : (
        <span key="n-end">{buffer}</span>
      ),
    )
  }

  return segments
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', { trigger: string; option: string; input: string }> = {
  sm: {
    trigger: 'min-h-8 py-1 pl-3 pr-2.5 text-[11px]',
    option: 'min-h-9 px-3 py-2 text-xs',
    input: 'min-h-8 px-2.5 text-xs',
  },
  md: {
    trigger: 'min-h-11 py-2 pl-3.5 pr-3 text-xs',
    option: 'min-h-10 px-3.5 py-2 text-[13px]',
    input: 'min-h-9 px-2.5 text-[13px]',
  },
  lg: {
    trigger: 'min-h-12 py-2.5 pl-4 pr-3.5 text-sm',
    option: 'min-h-10 px-3.5 py-2.5 text-sm',
    input: 'min-h-9 px-3 text-sm',
  },
}

export function SearchableDropdown({
  id,
  ariaLabel,
  options,
  value,
  onChange,
  placeholder = 'Pilih opsi...',
  searchPlaceholder = 'Cari...',
  emptyText = 'Tidak ada pilihan yang cocok',
  disabled = false,
  size = 'md',
  accent = false,
  uppercase = false,
  surface = 'surface',
  usePortal = true,
  align = 'left',
  className = '',
}: SearchableDropdownProps) {
  const generatedId = useId()
  const triggerId = id ?? `dropdown-${generatedId}`
  const listboxId = `${triggerId}-listbox`

  const [isOpen, setIsOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [highlightedIndex, setHighlightedIndex] = useState(0)
  const [panelPos, setPanelPos] = useState<PanelPosition | null>(null)
  const reduced = Boolean(useReducedMotion())

  const containerRef = useRef<HTMLDivElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const panelRef = useRef<HTMLDivElement | null>(null)
  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([])

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value],
  )

  const filteredEntries = useMemo(() => {
    const entries: Array<{ option: DropdownOption; indices: number[]; score: number }> = []
    for (const option of options) {
      const res = matchOption(option.label, query, option.searchText)
      if (res.matched) {
        entries.push({ option, indices: res.indices, score: res.score })
      }
    }
    if (query.trim()) {
      entries.sort((a, b) => b.score - a.score)
    }
    return entries
  }, [options, query])

  const closeMenu = useCallback((restoreFocus = false) => {
    setIsOpen(false)
    setQuery('')
    if (restoreFocus) {
      window.requestAnimationFrame(() => {
        triggerRef.current?.focus()
      })
    }
  }, [])

  const openMenu = useCallback(() => {
    if (disabled) return
    setIsOpen(true)
    setQuery('')
    const currentIdx = options.findIndex((opt) => opt.value === value)
    setHighlightedIndex(currentIdx >= 0 ? currentIdx : 0)
  }, [disabled, options, value])

  const updatePanelPosition = useCallback(() => {
    if (!usePortal || !triggerRef.current) return
    const rect = triggerRef.current.getBoundingClientRect()
    const viewportHeight = window.innerHeight
    const viewportWidth = window.innerWidth
    const estimatedHeight = 290
    const spaceBelow = viewportHeight - rect.bottom
    const spaceAbove = rect.top
    const openUpward = spaceBelow < estimatedHeight && spaceAbove > spaceBelow

    const width = Math.max(rect.width, 180)
    const maxLeft = Math.max(8, viewportWidth - width - 8)
    const left = Math.min(Math.max(8, rect.left), maxLeft)
    const top = openUpward ? rect.top + 1 : rect.bottom - 1

    setPanelPos({ top, left, width, openUpward })
  }, [usePortal])

  // Position panel immediately when opened and keep aligned on scroll/resize.
  useLayoutEffect(() => {
    if (!isOpen) return
    updatePanelPosition()

    const handleReposition = () => updatePanelPosition()
    window.addEventListener('scroll', handleReposition, true)
    window.addEventListener('resize', handleReposition)
    return () => {
      window.removeEventListener('scroll', handleReposition, true)
      window.removeEventListener('resize', handleReposition)
    }
  }, [isOpen, updatePanelPosition])

  // Focus the search box right after opening.
  useEffect(() => {
    if (!isOpen) return
    const raf = window.requestAnimationFrame(() => {
      searchInputRef.current?.focus()
    })
    return () => window.cancelAnimationFrame(raf)
  }, [isOpen])

  // Close when disabled toggles on.
  useEffect(() => {
    if (disabled && isOpen) {
      setIsOpen(false)
      setQuery('')
    }
  }, [disabled, isOpen])

  // Keep highlightedIndex valid when filtered list changes.
  useEffect(() => {
    if (!isOpen) return
    if (filteredEntries.length === 0) {
      setHighlightedIndex(-1)
      return
    }
    if (query.trim()) {
      setHighlightedIndex(0)
    } else {
      const selectedIdx = filteredEntries.findIndex(
        (entry) => entry.option.value === value,
      )
      setHighlightedIndex(selectedIdx >= 0 ? selectedIdx : 0)
    }
  }, [isOpen, query, filteredEntries, value])

  // Scroll keyboard-highlighted option into view.
  useEffect(() => {
    if (!isOpen || highlightedIndex < 0) return
    optionRefs.current[highlightedIndex]?.scrollIntoView({ block: 'nearest' })
  }, [isOpen, highlightedIndex])

  // Intercept Escape in capture phase so parent overlays stay open.
  useEffect(() => {
    if (!isOpen) return
    const handleWindowKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        closeMenu(true)
      }
    }
    window.addEventListener('keydown', handleWindowKeyDown, true)
    return () => window.removeEventListener('keydown', handleWindowKeyDown, true)
  }, [isOpen, closeMenu])

  // Close on outside mousedown/touchstart.
  useEffect(() => {
    if (!isOpen) return
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null
      if (!target) return
      if (containerRef.current?.contains(target)) return
      if (panelRef.current?.contains(target)) return
      closeMenu(false)
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('touchstart', handleOutside)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('touchstart', handleOutside)
    }
  }, [isOpen, closeMenu])

  const handleSelect = (optionValue: string) => {
    onChange(optionValue)
    closeMenu(true)
  }

  const handleTriggerKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return
    if (
      event.key === 'ArrowDown' ||
      event.key === 'ArrowUp' ||
      event.key === 'Enter' ||
      event.key === ' '
    ) {
      event.preventDefault()
      if (isOpen) {
        closeMenu(false)
      } else {
        openMenu()
      }
    }
  }

  const handleSearchKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      closeMenu(true)
      return
    }
    if (event.key === 'Tab') {
      closeMenu(false)
      return
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (filteredEntries.length === 0) return
      setHighlightedIndex((prev) =>
        prev < filteredEntries.length - 1 ? prev + 1 : 0,
      )
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (filteredEntries.length === 0) return
      setHighlightedIndex((prev) =>
        prev > 0 ? prev - 1 : filteredEntries.length - 1,
      )
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      const active =
        highlightedIndex >= 0 ? filteredEntries[highlightedIndex] : filteredEntries[0]
      if (active) {
        handleSelect(active.option.value)
      }
    }
  }

  const sizePreset = SIZE_CLASSES[size]
  const bgClass = surface === 'ground' ? 'bg-[#12100c]' : 'bg-[#1b1812]'
  const triggerBorderClass = isOpen
    ? 'border-[#ffc24a]'
    : accent
      ? 'border-[#ffc24a] hover:bg-[#221d14]'
      : surface === 'ground'
        ? 'border-[#332b1c] hover:border-[#c88a1e]'
        : 'border-[#4a3c22] hover:border-[#ffc24a]'
  const triggerTextClass = selectedOption
    ? accent
      ? 'text-[#ffd55a]'
      : 'text-[#f4efe4]'
    : 'text-[#968d7a]'

  const openUpward = Boolean(usePortal && panelPos?.openUpward)

  const panelBody = (
    <motion.div
      ref={panelRef}
      key="dropdown-panel"
      initial={
        reduced
          ? { opacity: 0 }
          : { opacity: 0, y: openUpward ? 8 : -8, scale: 0.97 }
      }
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={
        reduced
          ? { opacity: 0, transition: { duration: 0.08 } }
          : {
              opacity: 0,
              y: openUpward ? 6 : -6,
              scale: 0.98,
              transition: { duration: 0.16, ease: EASE_EXIT },
            }
      }
      transition={{ duration: reduced ? 0.08 : 0.24, ease: EASE_OUT_EXPO }}
      className={`${
        openUpward ? 'origin-bottom' : 'origin-top'
      } rounded border border-[#4a3c22] bg-[#1b1812] text-[#f4efe4] shadow-[0_16px_36px_rgba(0,0,0,0.72)] will-change-transform`}
    >
      {/* Search Bar Box with Accent Focus Border & Clear (×) Button */}
      <div className="border-b border-[#332b1c] bg-[#16130e] p-2">
        <div className="flex items-center rounded-sm border border-[#3b311f] bg-[#12100c] transition-colors duration-200 focus-within:border-[#ffc24a] focus-within:ring-1 focus-within:ring-[#ffc24a]">
          <input
            ref={searchInputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            aria-controls={listboxId}
            aria-autocomplete="list"
            className={`search-input-clean w-full bg-transparent text-[#f4efe4] placeholder:text-[#8f8674] ${sizePreset.input}`}
          />
          <button
            type="button"
            tabIndex={-1}
            aria-label="Hapus pencarian"
            disabled={!query}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setQuery('')
              searchInputRef.current?.focus()
            }}
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center transition-all duration-150 active:scale-90 ${
              query
                ? 'text-[#c2b8a3] hover:text-[#ffc24a]'
                : 'cursor-default text-[#4a3c22] opacity-55 active:scale-100'
            }`}
          >
            <svg
              aria-hidden="true"
              width="12"
              height="12"
              viewBox="0 0 14 14"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="square"
            >
              <path d="M2.5 2.5l9 9M11.5 2.5l-9 9" />
            </svg>
          </button>
        </div>
      </div>

      {/* Scrollable Option List with Match Bold Highlighting */}
      <div
        id={listboxId}
        role="listbox"
        aria-label={ariaLabel ?? placeholder}
        data-lenis-prevent
        className="max-h-[224px] overflow-y-auto py-1"
      >
        {filteredEntries.length === 0 ? (
          <div className="px-3.5 py-4 text-center">
            <p className="text-xs text-[#c2b8a3]">{emptyText}</p>
            {query.trim() && (
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  searchInputRef.current?.focus()
                }}
                className="mt-2 rounded border border-[#4a3c22] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.06em] text-[#ffc24a] transition-all duration-200 hover:border-[#ffc24a] hover:bg-[#ffc24a] hover:text-[#0b0b0b] active:scale-[0.96]"
              >
                Reset Pencarian
              </button>
            )}
          </div>
        ) : (
          filteredEntries.map(({ option, indices }, idx) => {
            const isSelected = option.value === value
            const isHighlighted = idx === highlightedIndex
            return (
              <button
                key={option.value}
                ref={(el) => {
                  optionRefs.current[idx] = el
                }}
                type="button"
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setHighlightedIndex(idx)}
                onClick={() => handleSelect(option.value)}
                className={`flex w-full items-center justify-between gap-2 text-left transition-all duration-150 ease-out active:scale-[0.985] motion-reduce:transition-none motion-reduce:active:scale-100 ${sizePreset.option} ${
                  uppercase ? 'uppercase tracking-[0.05em]' : ''
                } ${
                  isSelected
                    ? 'border-l-2 border-[#ffc24a] bg-[#262015] text-[#ffd55a]'
                    : isHighlighted
                      ? 'border-l-2 border-transparent bg-[#282218] text-[#f4efe4]'
                      : 'border-l-2 border-transparent text-[#d7cfbf] hover:bg-[#282218] hover:text-[#f4efe4]'
                }`}
              >
                <span className="truncate font-normal">
                  {renderHighlightedLabel(option.label, indices)}
                </span>
                {isSelected && (
                  <svg
                    aria-hidden="true"
                    width="13"
                    height="13"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="#ffc24a"
                    strokeWidth="2.2"
                    className="shrink-0"
                  >
                    <path d="M3 8.5l3.2 3.2L13 4.8" />
                  </svg>
                )}
              </button>
            )
          })
        )}
      </div>
    </motion.div>
  )

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listboxId : undefined}
        onClick={() => (isOpen ? closeMenu(false) : openMenu())}
        onKeyDown={handleTriggerKeyDown}
        className={`relative flex w-full items-center justify-between gap-2 overflow-hidden rounded border font-bold transition-all duration-300 ease-out hover:ring-2 hover:ring-[#ffc24a]/60 hover:ring-offset-1 hover:ring-offset-[#12100c] focus:border-[#ffc24a] focus:outline-none active:scale-[0.98] active:duration-100 motion-reduce:transition-none motion-reduce:active:scale-100 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:ring-0 disabled:active:scale-100 ${bgClass} ${triggerBorderClass} ${triggerTextClass} ${sizePreset.trigger} ${
          uppercase ? 'uppercase tracking-[0.06em]' : ''
        }`}
      >
        <span className="relative z-[1] truncate">
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <svg
          aria-hidden="true"
          width={size === 'sm' ? 12 : 14}
          height={size === 'sm' ? 12 : 14}
          viewBox="0 0 16 16"
          fill="none"
          stroke={surface === 'ground' && !isOpen ? '#c2b8a3' : '#ffc24a'}
          strokeWidth="1.9"
          className={`relative z-[1] shrink-0 transition-transform duration-300 ease-out ${
            isOpen ? 'rotate-180' : ''
          }`}
        >
          <path d="M4 6l4 4 4-4" />
        </svg>
      </button>

      {usePortal && typeof document !== 'undefined' ? (
        createPortal(
          <AnimatePresence>
            {isOpen && panelPos && (
              <div
                key="dropdown-portal-wrapper"
                style={{
                  position: 'fixed',
                  top: panelPos.top,
                  left: panelPos.left,
                  width: panelPos.width,
                  transform: panelPos.openUpward
                    ? 'translateY(-100%)'
                    : undefined,
                }}
                className="z-[130]"
              >
                {panelBody}
              </div>
            )}
          </AnimatePresence>,
          document.body,
        )
      ) : (
        <AnimatePresence>
          {isOpen && (
            <div
              key="dropdown-inline-wrapper"
              className={`absolute top-full z-[60] -mt-px min-w-[max(100%,210px)] ${
                align === 'right' ? 'right-0' : 'left-0'
              }`}
            >
              {panelBody}
            </div>
          )}
        </AnimatePresence>
      )}
    </div>
  )
}
