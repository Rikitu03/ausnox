import { Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/controls'
import { Tooltip } from '@/components/ui/overlay'
import { SIM_SPEEDS, SIM_STEP_S, useSimStore } from '@/stores/simStore'
import { cn } from '@/utils/cn'

export function SimulatedTag({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex h-[18px] items-center rounded-[5px] border border-edge px-1.5 text-[11px] font-medium text-fg-2', className)}>
      SIMULATED
    </span>
  )
}

export function PlayButton({ size = 'icon' }: { size?: 'icon' | 'lg' | 'round' }) {
  const playing = useSimStore((s) => s.playing)
  const endS = useSimStore((s) => s.endS)
  const simS = useSimStore((s) => s.simS)
  const play = useSimStore((s) => s.play)
  const pause = useSimStore((s) => s.pause)
  const label = playing ? 'Pause simulation' : simS > 0 && simS < endS ? 'Resume simulation' : 'Start simulation'
  const button = (
    <Button variant="primary" size={size === 'round' ? 'icon' : size} disabled={endS <= 0} aria-label={label} onClick={playing ? pause : play} className={size === 'lg' ? 'w-28' : size === 'round' ? 'size-11 rounded-full lg:size-[50px] [&_svg]:size-5 [&_svg]:fill-current' : ''}>
      {playing ? <Pause /> : <Play />}
      {size === 'lg' && (playing ? 'Pause' : simS > 0 && simS < endS ? 'Resume' : 'Start')}
    </Button>
  )
  return size !== 'lg' ? <Tooltip label={endS <= 0 ? 'Calculate a mission to simulate it' : label}>{button}</Tooltip> : button
}

export function TransportControls() {
  const endS = useSimStore((s) => s.endS)
  const step = useSimStore((s) => s.step)
  const reset = useSimStore((s) => s.reset)
  const disabled = endS <= 0
  return (
    <div className="flex items-center gap-2" role="group" aria-label="Simulation controls">
      <Tooltip label="Reset to mission start">
        <Button size="icon" aria-label="Reset simulation" disabled={disabled} onClick={reset}>
          <RotateCcw />
        </Button>
      </Tooltip>
      <Tooltip label="Step back 5 min">
        <Button size="icon" aria-label="Step back 5 minutes" disabled={disabled} onClick={() => step(-SIM_STEP_S)}>
          <SkipBack />
        </Button>
      </Tooltip>
      <PlayButton size="lg" />
      <Tooltip label="Step forward 5 min">
        <Button size="icon" aria-label="Step forward 5 minutes" disabled={disabled} onClick={() => step(SIM_STEP_S)}>
          <SkipForward />
        </Button>
      </Tooltip>
    </div>
  )
}

export function SpeedControl({ className }: { className?: string }) {
  const speed = useSimStore((s) => s.speed)
  const setSpeed = useSimStore((s) => s.setSpeed)
  return (
    <Segmented
      label="Simulation speed, simulated minutes per second"
      size="sm"
      className={className}
      value={speed}
      onChange={setSpeed}
      options={SIM_SPEEDS.map((s) => ({ value: s, label: `${s / 60} min/s`, hint: `${s} times real time` }))}
    />
  )
}
