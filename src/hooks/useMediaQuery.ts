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

/** The dock sits beside the map from this width up. Below it, it is a bottom sheet over the map. */
export const useIsWide = () => useMediaQuery('(min-width: 1024px)')
/** Below this width the header holds only the mark and the view names. */
export const useIsRoomy = () => useMediaQuery('(min-width: 700px)')
