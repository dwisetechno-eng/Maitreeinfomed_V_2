'use client'

import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
type Size = 'sm' | 'md'
type TooltipMode = 'styled' | 'native'
type Tone = 'brand' | 'sky' | 'indigo' | 'violet' | 'amber' | 'cyan' | 'slate'

type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'title'> & {
  /** Accessible name; also shown as the tooltip. */
  label: string
  icon: ReactNode
  variant?: Variant
  size?: Size
  /**
   * `styled` renders a floating tooltip on hover/focus; `native` falls back to the
   * browser `title` tooltip (safer inside horizontally scrolling tables).
   */
  tooltip?: TooltipMode
  /** Override the tooltip text, e.g. to explain why the button is disabled. */
  tooltipText?: string
  /** Optional visible text shown beside the icon from the `sm` breakpoint upward. */
  text?: string
  /** Colour used by the `ghost` variant, so row actions can be told apart. */
  tone?: Tone
}

const VARIANT_CLASSES: Record<Variant, string> = {
  primary:
    'border border-brand-200 bg-brand-50 text-brand-700 shadow-sm hover:bg-brand-100 hover:border-brand-300 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
  secondary:
    'border border-slate-200 bg-slate-50 text-slate-700 shadow-sm hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
  ghost:
    'border border-brand-100 bg-brand-50 text-brand-700 hover:border-brand-200 hover:bg-brand-100 hover:text-brand-800 focus-visible:ring-brand-500',
  danger:
    'border border-red-200 bg-red-50 text-red-700 shadow-sm hover:bg-red-100 hover:border-red-300 focus-visible:ring-red-500 focus-visible:ring-offset-2',
}

/** Tints for the `ghost` variant so each row action reads as its own control. */
const TONE_CLASSES: Record<Tone, string> = {
  brand:
    'border-brand-100 bg-brand-50 text-brand-700 hover:border-brand-200 hover:bg-brand-100 hover:text-brand-800',
  sky: 'border-sky-100 bg-sky-50 text-sky-700 hover:border-sky-200 hover:bg-sky-100 hover:text-sky-800',
  indigo:
    'border-indigo-100 bg-indigo-50 text-indigo-700 hover:border-indigo-200 hover:bg-indigo-100 hover:text-indigo-800',
  violet:
    'border-violet-100 bg-violet-50 text-violet-700 hover:border-violet-200 hover:bg-violet-100 hover:text-violet-800',
  amber:
    'border-amber-100 bg-amber-50 text-amber-700 hover:border-amber-200 hover:bg-amber-100 hover:text-amber-800',
  cyan: 'border-cyan-100 bg-cyan-50 text-cyan-700 hover:border-cyan-200 hover:bg-cyan-100 hover:text-cyan-800',
  slate:
    'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900',
}

const SIZE_CLASSES: Record<Size, string> = {
  sm: 'h-9 min-w-9 px-2.5 text-xs rounded-lg',
  md: 'h-10 min-w-10 px-3 text-sm rounded-xl',
}

export function IconButton({
  label,
  icon,
  variant = 'secondary',
  size = 'md',
  tooltip = 'styled',
  tooltipText,
  text,
  tone = 'brand',
  className = '',
  ...rest
}: IconButtonProps) {
  const tip = tooltipText ?? label
  const variantClass = variant === 'ghost' ? TONE_CLASSES[tone] : VARIANT_CLASSES[variant]

  const button = (
    <button
      type="button"
      aria-label={label}
      title={tooltip === 'native' ? tip : undefined}
      className={[
        'inline-flex items-center justify-center gap-1.5 font-medium transition-colors focus:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-60',
        variantClass,
        SIZE_CLASSES[size],
        className,
      ].join(' ')}
      {...rest}
    >
      <span className="shrink-0 [&>svg]:h-4 [&>svg]:w-4">{icon}</span>
      {text && <span className="hidden whitespace-nowrap sm:inline">{text}</span>}
    </button>
  )

  if (tooltip === 'native') {
    return button
  }

  return (
    <span className="group relative inline-flex">
      {button}
      <span
        role="tooltip"
        className="pointer-events-none absolute left-1/2 top-full z-20 mt-1.5 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
      >
        {tip}
      </span>
    </span>
  )
}
