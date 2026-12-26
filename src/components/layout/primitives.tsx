import { ChevronDown, CircleCheck, CircleHelp, CircleX, Info, TriangleAlert, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Feasibility } from '@/services'
import { cn } from '@/utils/cn'

/** Ausnox mark, redrawn from the Figma logo: a disc with a wave cut through it. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn('size-5', className)} aria-hidden>
      <path
        fill="currentColor"
        d="M12 1.5a10.5 10.5 0 1 0 10.2 13c-2 1.3-4.1 1.300-5.500-.1-1.700-1.700-3.900-1.600-6.400.1 1-4.700 3.800-8.700 8.600-11.200A10.500 10.500 0 0 0 12 1.500Z"
      />
    </svg>
  )
}

type Tone = 'info' | 'warn' | 'bad' | 'ok' | 'unknown'
const TONES: Record<Tone, { icon: LucideIcon; color: string; word: string }> = {
  info: { icon: Info, color: 'text-fg-2', word: 'Note' },
  warn: { icon: TriangleAlert, color: 'text-warn', word: 'Warning' },
  bad: { icon: CircleX, color: 'text-bad', word: 'Problem' },
  ok: { icon: CircleCheck, color: 'text-ok', word: 'OK' },
  unknown: { icon: CircleHelp, color: 'text-fg-2', word: 'Unknown' },
}

export interface Point {
  icon?: LucideIcon
  /** Colour class for the icon, where it carries a status that the words also give. */
  tone?: string
  lead: string
  text?: ReactNode
}

/** Facts one at a time: a few bold words, then one short line. Used wherever a paragraph would be. */
export function Points({ items, className }: { items: Point[]; className?: string }) {
  return (
    <ul className={cn('space-y-3', className)}>
      {items.map(({ icon: Icon, tone, lead, text }) => (
        <li key={lead} className="flex gap-3 text-[13px] leading-5">
          {Icon && <Icon className={cn('mt-0.5 size-4 shrink-0', tone ?? 'text-fg-3')} aria-hidden />}
          <div className="min-w-0">
            <p className="font-medium text-fg">{lead}</p>
            {text && <p className="text-fg-2">{text}</p>}
          </div>
        </li>
      ))}
    </ul>
  )
}

/** Message with an icon and words, so status never rests on colour alone. */
export function StatusAlert({
  tone,
  title,
  children,
  action,
  className,
  live,
}: {
  tone: Tone
  title: string
  children?: ReactNode
  action?: ReactNode
  className?: string
  live?: boolean
}) {
  const { icon: Icon, color, word } = TONES[tone]
  return (
    <div
      role={live ? (tone === 'bad' ? 'alert' : 'status') : undefined}
      className={cn('flex gap-3 rounded-card p-3.5', tone === 'warn' ? 'bg-notice' : tone === 'bad' ? 'bg-bad/8' : 'bg-surface', className)}
    >
      <Icon className={cn('mt-0.5 size-4 shrink-0', color)} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium">
          <span className="sr-only">{word}: </span>
          {title}
        </p>
        {children && <div className="mt-1 text-[13px] text-fg-2">{children}</div>}
        {action && <div className="mt-2.5 flex flex-wrap gap-2">{action}</div>}
      </div>
    </div>
  )
}

export const FEASIBILITY: Record<Feasibility, { icon: LucideIcon; color: string; label: string; short: string }> = {
  feasible: { icon: CircleCheck, color: 'text-ok', label: 'Feasible under selected assumptions', short: 'Feasible' },
  infeasible: { icon: CircleX, color: 'text-bad', label: 'Infeasible under selected assumptions', short: 'Infeasible' },
  indeterminate: { icon: CircleHelp, color: 'text-fg-2', label: 'Indeterminate', short: 'Indeterminate' },
}

export function Section({
  title,
  aside,
  children,
  className,
}: {
  title?: string
  aside?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('px-5 py-3.5', className)}>
      {(title || aside) && (
        <div className="mb-2.5 flex items-center justify-between gap-3">
          {title && <h3 className="text-sm font-semibold text-fg">{title}</h3>}
          {aside}
        </div>
      )}
      {children}
    </div>
  )
}

/**
 * One open section of a full page: heading on the left, content on the right, a rule above. Used instead of
 * cards on Summary and Sources, so the page reads as one document.
 */
export function PageSection({
  id,
  title,
  intro,
  aside,
  children,
  className,
}: {
  id: string
  title: string
  intro?: ReactNode
  aside?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn('grid scroll-mt-14 gap-x-12 gap-y-5 border-t border-line-strong py-8 lg:grid-cols-[216px_minmax(0,1fr)] lg:py-10', className)}
    >
      <div>
        <h2 id={`${id}-title`} tabIndex={-1} className="text-[19px] leading-7 font-semibold tracking-[-0.01em] outline-none">
          {title}
        </h2>
        {intro && <p className="mt-1.5 max-w-[64ch] text-sm leading-[22px] text-fg-2">{intro}</p>}
        {aside && <div className="mt-2.5">{aside}</div>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  )
}

/** Label over a figure. Figures are tabular so columns of numbers line up. */
export function Stat({
  label,
  value,
  sub,
  emphasis,
}: {
  label: string
  value: ReactNode
  sub?: ReactNode
  emphasis?: boolean
}) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] leading-5 text-fg-2">{label}</dt>
      <dd
        className={cn(
          'num mt-1 break-words',
          emphasis ? 'text-[46px] leading-[52px] font-light tracking-[-0.035em] text-fg' : 'text-[19px] leading-[26px] font-medium tracking-[-0.01em] text-fg',
        )}
      >
        {value}
      </dd>
      {sub && <dd className="mt-1 text-xs leading-5 text-fg-2">{sub}</dd>}
    </div>
  )
}

export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon: LucideIcon
  title: string
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-card bg-surface p-4">
      <Icon className="size-4 text-fg-3" aria-hidden />
      <p className="text-[13px] font-medium">{title}</p>
      {children && <p className="text-[13px] text-fg-2">{children}</p>}
      {action && <div className="mt-1 flex flex-wrap gap-2">{action}</div>}
    </div>
  )
}

/**
 * Native disclosure: supporting science stays one keyboard action away. `ruled` is a full-width row under a
 * hairline, for the disclosures that close a panel.
 */
export function Details({ title, children, ruled }: { title: string; children: ReactNode; ruled?: boolean }) {
  return (
    <details className={cn('science-details group/details', ruled && 'border-t border-line')}>
      <summary
        className={cn(
          'tap flex cursor-pointer list-none items-center rounded-ctl text-[13px] text-fg-2 hover:text-fg [&::-webkit-details-marker]:hidden',
          ruled ? 'justify-between py-3 text-sm text-fg' : 'gap-1 py-2',
        )}
      >
        {title}
        <ChevronDown className="size-4 shrink-0 text-fg-3 transition-transform duration-200 ease-out group-open/details:rotate-180" aria-hidden />
      </summary>
      <div className="space-y-3 pt-1 pb-3 text-[13px] leading-5 text-fg-2">{children}</div>
    </details>
  )
}
