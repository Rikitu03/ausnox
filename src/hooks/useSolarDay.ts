import { useEffect, useState } from 'react'
import { services, type SolarDay } from '@/services'
import { useDataStore } from '@/stores/dataStore'
import { useMissionStore } from '@/stores/missionStore'

/**
 * The modelled day to draw. Calculated missions bring their own. Before that, the same model answers for
 * the chosen scenario and habitat, so the strip is a sky and not a blank. Null when daylight is unknown.
 */
export function useSolarDay(): SolarDay | null {
  const solar = useMissionStore((s) => s.solar)
  const scenario = useMissionStore((s) => s.config.assumptions.solarScenarioId)
  const habitat = useMissionStore((s) => s.config.habitat?.position ?? null)
  const revision = useDataStore((s) => s.revision)
  const [preview, setPreview] = useState<{ key: string; day: SolarDay | null } | null>(null)
  const key = habitat && !solar ? `${scenario}/${habitat.x}/${habitat.y}/${revision}` : null

  useEffect(() => {
    if (!key || !habitat) return
    let live = true
    services.solar.getSolarDay(scenario, services.terrain.toGeo(habitat)).then(
      (r) => live && setPreview({ key, day: r.status === 'ok' ? r.day : null }),
      () => live && setPreview({ key, day: null }),
    )
    return () => {
      live = false
    }
  }, [key, scenario, habitat])

  if (solar) return solar.status === 'ok' ? solar.day : null
  return preview?.key === key ? preview.day : null
}
