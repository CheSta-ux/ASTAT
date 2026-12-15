import { useState, useEffect, useMemo } from 'react';
import type { Coordinates, InventoryItem, Specialization, WorldEnvironment } from '../types/game';
import { buildEnvironmentFromRaw, fetchWorldEnvironment } from '../utils/weatherAndTimeService';
import { computeActiveLoadout } from '../utils/equipmentSystem';

export function useWorldEnvironment(
  coords: Coordinates,
  specialization: Specialization,
  inventory: InventoryItem[] = []
): WorldEnvironment {
  const [baseEnv, setBaseEnv] = useState<WorldEnvironment>(() =>
    buildEnvironmentFromRaw(coords.lat, coords.lng, specialization, null)
  );

  const geoCellLat = Number(coords.lat.toFixed(2));
  const geoCellLng = Number(coords.lng.toFixed(2));

  useEffect(() => {
    let isMounted = true;

    const refreshEnv = () => {
      fetchWorldEnvironment(geoCellLat, geoCellLng, specialization).then((env) => {
        if (isMounted) {
          setBaseEnv(env);
        }
      });
    };

    refreshEnv();
    const timer = setInterval(refreshEnv, 60000);

    return () => {
      isMounted = false;
      clearInterval(timer);
    };
  }, [geoCellLat, geoCellLng, specialization]);

  const loadout = useMemo(() => computeActiveLoadout(inventory), [inventory]);

  return useMemo(() => {
    let radarRadiusMeters = baseEnv.radarRadiusMeters;
    let speedMultiplier = baseEnv.speedMultiplier;
    let hungerMultiplier = baseEnv.hungerMultiplier;

    if (baseEnv.dayPhase === 'night' || baseEnv.dayPhase === 'dusk') {
      if (loadout.nightRadarBonus > 0) {
        radarRadiusMeters = Math.min(180, radarRadiusMeters + loadout.nightRadarBonus);
      }
      if (baseEnv.dayPhase === 'night' && loadout.ignoreNightSpeedPenalty && specialization !== 'scout') {
        speedMultiplier = Number(Math.min(1.0, speedMultiplier / 0.92).toFixed(2));
      }
    }

    if (baseEnv.isFreezing && loadout.coldHungerSave) {
      hungerMultiplier = Number(Math.max(1.0, hungerMultiplier - 0.2).toFixed(2));
    }

    return {
      ...baseEnv,
      radarRadiusMeters,
      speedMultiplier,
      hungerMultiplier
    };
  }, [
    baseEnv,
    specialization,
    loadout.nightRadarBonus,
    loadout.ignoreNightSpeedPenalty,
    loadout.coldHungerSave
  ]);
}