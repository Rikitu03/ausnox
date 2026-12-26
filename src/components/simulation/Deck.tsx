import { useSimulationSnapshot } from '@/hooks/useSimulation'
import { useSimStore } from '@/stores/simStore'
import { cn } from '@/utils/cn'
import { formatLtst } from '@/utils/format'
import { formatElapsed } from '@/utils/plain'
import { DaylightTimeline } from './DaylightTimeline'
import { PlayButton, SimulatedTag } from './SimControls'

/** Transport and clock beside the daylight strip, across the foot of every map view. */
export function Deck({ className }: { className?: string }) {
  const snapshot = useSimulationSnapshot()
  const endS = useSimStore((s) => s.endS)
  return (
    <section aria-label="Simulated mission clock" className={cn('deck', className)}>
      <div className="flex items-center gap-3 lg:gap-3.5">
        <PlayButton size="round" />
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 max-sm:flex-col max-sm:items-start max-sm:gap-0.5">
            <span className="text-[22px] leading-6 font-light tracking-[-0.03em] lg:text-[30px] lg:leading-8" aria-label={`Simulated Mars time ${formatLtst(snapshot.ltstHours)}`}>
              {formatLtst(snapshot.ltstHours)}
            </span>
            <SimulatedTag />
          </div>
          <p className="mt-0.5 text-xs text-fg-2 max-sm:hidden">
            {endS <= 0 ? 'Mars time, no plan yet' : `Mars time, ${formatElapsed(snapshot.simS)}`}
          </p>
        </div>
      </div>
      <DaylightTimeline className="flex-1" />
    </section>
  )
}
