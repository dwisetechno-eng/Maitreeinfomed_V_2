'use client'

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Search, X } from 'lucide-react'

import { inputClass } from '@/components/masters/utils'

export type MultiSelectOption = {
  value: string
  label: string
}

type MultiSelectFilterProps = {
  /** Singular filter name, e.g. "Client". */
  label: string
  /** Plural filter name used when several values are selected, e.g. "Clients". */
  labelPlural?: string
  /** Trigger text when nothing is selected, e.g. "All clients". */
  allLabel: string
  options: MultiSelectOption[]
  /** Empty array means "all", matching the list screens' filter convention. */
  selected: string[]
  onChange: (next: string[]) => void
  className?: string
  /** Compact variant for dense filter bars. */
  size?: 'sm' | 'md'
  /** Show the in-dropdown search once the option list reaches this length. */
  searchThreshold?: number
}

type MenuPosition = {
  top: number
  left: number
  width: number
  openUp: boolean
}

const MENU_MIN_WIDTH = 256
const MENU_GAP = 4
const VIEWPORT_MARGIN = 8
const MENU_ESTIMATED_HEIGHT = 360

/**
 * Checkbox dropdown that lets a list filter match one value, several values or
 * everything. An empty selection renders as the "all" state so existing filter
 * logic (`selected.length === 0 || selected.includes(value)`) keeps working.
 *
 * The menu is rendered in a portal with fixed positioning because the list
 * cards use `overflow-hidden` and would otherwise clip it.
 */
export function MultiSelectFilter({
  label,
  labelPlural,
  allLabel,
  options,
  selected,
  onChange,
  className = '',
  size = 'md',
  searchThreshold = 7,
}: MultiSelectFilterProps) {
  const [open, setOpen] = useState(false)
  const [term, setTerm] = useState('')
  const [position, setPosition] = useState<MenuPosition | null>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const searchInputId = useId()
  const listboxId = useId()

  const optionValues = useMemo(() => options.map((option) => option.value), [options])
  const selectedSet = useMemo(() => new Set(selected), [selected])
  const isAll = selected.length === 0
  const searchable = options.length >= searchThreshold

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current

    if (!trigger) {
      return
    }

    const rect = trigger.getBoundingClientRect()
    const width = Math.min(
      Math.max(rect.width, MENU_MIN_WIDTH),
      Math.max(MENU_MIN_WIDTH, window.innerWidth - VIEWPORT_MARGIN * 2)
    )
    const left = Math.min(
      Math.max(VIEWPORT_MARGIN, rect.left),
      Math.max(VIEWPORT_MARGIN, window.innerWidth - width - VIEWPORT_MARGIN)
    )
    const openUp =
      rect.bottom + MENU_ESTIMATED_HEIGHT > window.innerHeight &&
      rect.top > MENU_ESTIMATED_HEIGHT

    setPosition({
      top: openUp ? rect.top - MENU_GAP : rect.bottom + MENU_GAP,
      left,
      width,
      openUp,
    })
  }, [])

  useEffect(() => {
    if (!open) {
      setTerm('')
      setPosition(null)
      return
    }

    updatePosition()

    const handleScroll = () => updatePosition()
    const handleResize = () => updatePosition()

    window.addEventListener('scroll', handleScroll, true)
    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('scroll', handleScroll, true)
      window.removeEventListener('resize', handleResize)
    }
  }, [open, updatePosition])

  useEffect(() => {
    if (!open) {
      return
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node

      if (
        wrapperRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return
      }

      setOpen(false)
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setOpen(false)
        triggerRef.current?.focus()
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const isChecked = (value: string) => isAll || selectedSet.has(value)

  const toggleValue = (value: string) => {
    if (isAll) {
      // Everything is included right now, so unchecking one value means
      // selecting every other value explicitly.
      onChange(optionValues.filter((optionValue) => optionValue !== value))
      return
    }

    if (selectedSet.has(value)) {
      onChange(selected.filter((optionValue) => optionValue !== value))
      return
    }

    onChange([...selected, value])
  }

  const visibleOptions = useMemo(() => {
    const needle = term.trim().toLowerCase()

    if (!needle) {
      return options
    }

    return options.filter((option) => option.label.toLowerCase().includes(needle))
  }, [options, term])

  const triggerLabel = (() => {
    if (isAll) {
      return allLabel
    }

    if (selected.length === 1) {
      const [value] = selected

      return options.find((option) => option.value === value)?.label ?? value
    }

    return `${labelPlural ?? label}: ${selected.length}`
  })()

  const menu = position
    ? createPortal(
        <div
          ref={menuRef}
          style={{
            top: position.top,
            left: position.left,
            width: position.width,
          }}
          className={`fixed z-50 max-w-[calc(100vw-1rem)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg ${
            position.openUp ? '-translate-y-full' : ''
          }`}
        >
          {searchable && (
            <div className="border-b border-slate-100 p-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  id={searchInputId}
                  type="search"
                  value={term}
                  onChange={(event) => setTerm(event.target.value)}
                  placeholder={`Search ${(labelPlural ?? label).toLowerCase()}`}
                  aria-label={`Search ${(labelPlural ?? label).toLowerCase()}`}
                  className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-2 text-xs text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/10"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-between border-b border-slate-100 px-3 py-1.5">
            <button
              type="button"
              onClick={() => onChange([])}
              className="text-[11px] font-semibold text-brand-700 hover:underline"
            >
              {allLabel}
            </button>
            {!isAll && (
              <button
                type="button"
                onClick={() => onChange([])}
                className="inline-flex items-center gap-0.5 text-[11px] font-medium text-slate-500 hover:text-slate-800"
              >
                <X className="h-3 w-3" />
                Clear
              </button>
            )}
          </div>

          <div
            id={listboxId}
            role="listbox"
            aria-multiselectable="true"
            aria-label={`${label} options`}
            className="max-h-64 overflow-y-auto p-1"
          >
            {visibleOptions.length === 0 ? (
              <p className="px-2 py-3 text-center text-xs text-slate-500">No matches</p>
            ) : (
              visibleOptions.map((option) => {
                const checked = isChecked(option.value)

                return (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={checked}
                    onClick={() => toggleValue(option.value)}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm text-slate-700 transition-colors hover:bg-slate-50"
                  >
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        checked
                          ? 'border-brand-600 bg-brand-600 text-white'
                          : 'border-slate-300 bg-white'
                      }`}
                    >
                      {checked && <Check className="h-3 w-3" strokeWidth={3} />}
                    </span>
                    <span className="truncate">{option.label}</span>
                  </button>
                )
              })
            )}
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 px-3 py-1.5">
            <span className="text-[11px] text-slate-500">
              {isAll ? allLabel : `${selected.length} of ${options.length} selected`}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg px-2 py-1 text-[11px] font-semibold text-brand-700 hover:bg-brand-50"
            >
              Done
            </button>
          </div>
        </div>,
        document.body
      )
    : null

  return (
    <div ref={wrapperRef} className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={`Filter by ${label.toLowerCase()}: ${triggerLabel}`}
        onClick={() => setOpen((value) => !value)}
        className={[
          inputClass,
          'flex items-center justify-between gap-2 text-left',
          size === 'sm' ? 'py-1.5 text-xs' : '',
        ].join(' ')}
      >
        <span
          className={`truncate ${isAll ? 'text-slate-500' : 'font-medium text-slate-900'}`}
        >
          {triggerLabel}
        </span>
        <span className="flex shrink-0 items-center gap-1">
          {!isAll && (
            <span className="rounded-full bg-brand-100 px-1.5 py-0.5 text-[10px] font-semibold text-brand-700">
              {selected.length}
            </span>
          )}
          <ChevronDown
            className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
              open ? 'rotate-180' : ''
            }`}
          />
        </span>
      </button>

      {open ? menu : null}
    </div>
  )
}
