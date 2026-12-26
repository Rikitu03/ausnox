import { TriangleAlert } from 'lucide-react'
import { TARGET_LABEL } from '@/components/map/MapChrome'
import { Button } from '@/components/ui/button'
import { useUiStore } from '@/stores/uiStore'
import { cn } from '@/utils/cn'
import { formatDegrees, formatMetres } from '@/utils/format'
import { slopeWord } from '@/utils/plain'
import { placementIssue } from '@/utils/validation'

/** A location that cannot be used, and the choice it leaves. Nothing moves until one of the buttons is pressed. */
export function PlacementNotice({ className }: { className?: string }) {
  const issue = useUiStore((s) => s.placementIssue)
  const cancel = useUiStore((s) => s.cancelPlacement)
  const confirmSnap = useUiStore((s) => s.confirmSnap)
  const startPlacement = useUiStore((s) => s.startPlacement)
  return (
    <div role="status">
      {issue && (
        <div className={cn('anim-rise rounded-[14px] bg-notice p-4', className)}>
          <h3 className="flex gap-2 text-sm font-semibold">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />
            <span className="min-w-0 break-words">
              {issue.meta?.label ?? 'That spot'} cannot be the {TARGET_LABEL[issue.target]}
            </span>
          </h3>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[13px]">
            <dt className="text-fg-2">Problem</dt>
            <dd>{placementIssue(issue.validity, issue.slopeDeg, issue.maxSlopeDeg)}</dd>
            <dt className="text-fg-2">Nearby</dt>
            <dd>
              {issue.snap
                ? `Dashed ring on the map${issue.snapSlopeDeg === null ? '' : `, ${formatDegrees(issue.snapSlopeDeg)}, ${slopeWord(issue.snapSlopeDeg)}`}`
                : 'No usable spot within 400 m'}
            </dd>
          </dl>
          <div className="notice-actions">
            {issue.snap && (
              <Button variant="primary" className="mt-3 h-auto min-h-[42px] w-full py-2 whitespace-normal" onClick={confirmSnap}>
                Use nearest usable spot, {formatMetres(issue.snapDistanceM, 0)} away
              </Button>
            )}
            <div className="mt-1.5 -mb-1.5 -ml-2.5 flex flex-wrap gap-1">
              <Button size="sm" variant="ghost" className="text-fg hover:bg-warn/15" onClick={() => startPlacement(issue.target)}>
                Pick another spot
              </Button>
              <Button size="sm" variant="ghost" className="text-fg hover:bg-warn/15" onClick={cancel}>
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
