import { useSyncExternalStore } from 'react'

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(query)
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}

/**
 * The dock sits beside the map from 1024 px up, and on a phone held sideways, which has no height for a
 * sheet. Everywhere else it is a bottom sheet over the map. index.css repeats the second query.
 */
export const useIsWide = () => useMediaQuery('(min-width: 1024px), (min-width: 600px) and (max-height: 499px)')
/** Below this width the header holds only the mark and the view names. */
export const useIsRoomy = () => useMediaQuery('(min-width: 700px)')
/** A phone held sideways. */
export const useIsShort = () => useMediaQuery('(max-height: 499px)')
