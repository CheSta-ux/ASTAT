import type {
  AnomalyProfile,
  AnomalyZoneTier,
  Coordinates,
  ExpeditionState,
  InventoryItem,
  PlayerCondition,
  PlayerStats,
  Specialization
} from '../types/game';
import { calculateHaversineDistanceMeters } from './coordinates';
import { ANOMALY_PROFILE_META, evaluateMacroAnomaly } from './anomalyEngine';
import { computeActiveLoadout } from './equipmentSystem';

export const RAD_TICK_MS = 1000;
export const RAD_HAZARD_THRESHOLD = 0.25;

const RAD_STORAGE_PREFIX = 'astat_rad_level_v1_';

export const clampRadiation = (val: number): number => {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(100, Number(val.toFixed(2))));
};

export const formatRadiationPercent = (val: number): string => {
  const c = clampRadiation(val);
  if (c < 0.05) return '0%';
  if (c >= 99.95) return '100%';
  if (c < 10) return `${c.toFixed(1)}%`;
  return `${Math.round(c)}%`;
};

export const getPlayerRadiationLevel = (
  player: Pick<PlayerStats, 'radiationLevel' | 'conditions'>
): number => {
  if (player.conditions.includes('radiation')) {
    return 100;
  }
  if (typeof player.radiationLevel === 'number') {
    return clampRadiation(player.radiationLevel);
  }
  return 0;
};

export const syncRadiationCondition = (
  conditions: PlayerCondition[],
  radiationLevel: number
): PlayerCondition[] => {
  const isCritical = radiationLevel >= 100;
  const hasCond = conditions.includes('radiation');

  if (isCritical && !hasCond) {
    return [...conditions, 'radiation'];
  }
  if (!isCritical && hasCond) {
    return conditions.filter((c) => c !== 'radiation');
  }
  return conditions;
};

export const loadSavedRadiationLevel = (
  userId?: string | null,
  conditions: PlayerCondition[] = []
): number => {
  if (conditions.includes('radiation')) return 100;
  if (!userId) return 0;
  try {
    const raw = localStorage.getItem(`${RAD_STORAGE_PREFIX}${userId}`);
    if (!raw) return 0;
    const parsed = parseFloat(raw);
    return clampRadiation(parsed);
  } catch {
    return 0;
  }
};

export const saveRadiationLevel = (userId: string | null | undefined, level: number): void => {
  if (!userId) return;
  try {
    const clamped = clampRadiation(level);
    if (clamped <= 0) {
      localStorage.removeItem(`${RAD_STORAGE_PREFIX}${userId}`);
    } else {
      localStorage.setItem(`${RAD_STORAGE_PREFIX}${userId}`, String(clamped));
    }
  } catch {
    // ігноруємо ліміт сховища
  }
};

export interface RadiationTickResult {
  nextRadiation: number;
  delta: number;
  ratePerSecond: number;
  ratePerMinute: number;
  mode: 'clean' | 'accumulating' | 'decaying' | 'locked_critical';
  isInsideCloud: boolean;
  hasUnshieldedArtifacts: boolean;
  anomalyProfile?: AnomalyProfile;
  anomalyTier?: AnomalyZoneTier;
  clusterId?: string;
  hazardPercent: number;
  effectiveResist: number;
  wearPoints: number;
}

export const evaluateRadiationTick = (params: {
  lat: number;
  lng: number;
  campCoords: Coordinates | null;
  inventory: InventoryItem[];
  currentRadiation: number;
  dtSeconds?: number;
  nowMs?: number;
}): RadiationTickResult => {
  const {
    lat,
    lng,
    campCoords,
    inventory,
    currentRadiation,
    dtSeconds = 1,
    nowMs = Date.now()
  } = params;

  const curRad = clampRadiation(currentRadiation);
  const isAtCamp = Boolean(
    campCoords && calculateHaversineDistanceMeters(lat, lng, campCoords.lat, campCoords.lng) < 50
  );

  const anomalyHit = !isAtCamp ? evaluateMacroAnomaly(lat, lng, nowMs) : null;
  const loadout = computeActiveLoadout(inventory);
  const effectiveResist = loadout.getEffectiveHazardResist(anomalyHit?.profile);
  const hasUnshieldedArtifacts = !isAtCamp && loadout.unshieldedArtifactsCount > 0;

  let sectorRatePerSec = 0;
  if (!isAtCamp && anomalyHit && anomalyHit.radHazard > RAD_HAZARD_THRESHOLD) {
    const tierFactor = anomalyHit.tier === 'core' ? 2.3 : 1.95;
    sectorRatePerSec = anomalyHit.radHazard * tierFactor * (1 - effectiveResist);
  }

  let artifactRatePerSec = 0;
  if (hasUnshieldedArtifacts) {
    const rawArtRate = Math.min(0.55, loadout.unshieldedArtifactsCount * 0.14);
    artifactRatePerSec = rawArtRate * (1 - loadout.totalRadResist * 0.6);
  }

  const totalGainPerSec = sectorRatePerSec + artifactRatePerSec;
  const hazardPercent = anomalyHit ? Math.round(anomalyHit.radHazard * 100) : 0;

  if (totalGainPerSec > 0) {
    const gain = totalGainPerSec * dtSeconds;
    const nextRadiation = clampRadiation(curRad + gain);
    const wearPoints =
      anomalyHit && loadout.hasAnyActiveGear
        ? (anomalyHit.tier === 'core' ? 0.085 : 0.045) * dtSeconds
        : 0;

    return {
      nextRadiation,
      delta: Number((nextRadiation - curRad).toFixed(2)),
      ratePerSecond: Number(totalGainPerSec.toFixed(2)),
      ratePerMinute: Number((totalGainPerSec * 60).toFixed(1)),
      mode: nextRadiation >= 100 ? 'locked_critical' : 'accumulating',
      isInsideCloud: Boolean(anomalyHit),
      hasUnshieldedArtifacts,
      anomalyProfile: anomalyHit?.profile,
      anomalyTier: anomalyHit?.tier,
      clusterId: anomalyHit?.clusterId,
      hazardPercent,
      effectiveResist,
      wearPoints
    };
  }

  if (curRad >= 100) {
    return {
      nextRadiation: 100,
      delta: 0,
      ratePerSecond: 0,
      ratePerMinute: 0,
      mode: 'locked_critical',
      isInsideCloud: false,
      hasUnshieldedArtifacts: false,
      hazardPercent: 0,
      effectiveResist,
      wearPoints: 0
    };
  }

  if (curRad > 0) {
    const decayPerSec = isAtCamp ? 0.6 : 0.25;
    const loss = decayPerSec * dtSeconds;
    const nextRadiation = clampRadiation(curRad - loss);

    return {
      nextRadiation,
      delta: Number((nextRadiation - curRad).toFixed(2)),
      ratePerSecond: -Number(decayPerSec.toFixed(2)),
      ratePerMinute: -Number((decayPerSec * 60).toFixed(1)),
      mode: nextRadiation > 0 ? 'decaying' : 'clean',
      isInsideCloud: false,
      hasUnshieldedArtifacts: false,
      hazardPercent: 0,
      effectiveResist,
      wearPoints: 0
    };
  }

  return {
    nextRadiation: 0,
    delta: 0,
    ratePerSecond: 0,
    ratePerMinute: 0,
    mode: 'clean',
    isInsideCloud: false,
    hasUnshieldedArtifacts: false,
    hazardPercent: 0,
    effectiveResist,
    wearPoints: 0
  };
};

export interface LiveDosimetrySnapshot {
  dosePercent: number;
  formattedDose: string;
  ratePerSecond: number;
  ratePerMinute: number;
  mode: 'clean' | 'accumulating' | 'decaying' | 'locked_critical';
  isInsideCloud: boolean;
  hasUnshieldedArtifacts: boolean;
  anomalyProfile?: AnomalyProfile;
  anomalyTier?: AnomalyZoneTier;
  cloudLabel?: string;
  hazardPercent: number;
  effectiveResistPercent: number;
}

export const getLiveDosimetrySnapshot = (params: {
  coords: Coordinates;
  expedition: ExpeditionState | null;
  campCoords: Coordinates | null;
  inventory: InventoryItem[];
  player: Pick<PlayerStats, 'radiationLevel' | 'conditions'>;
  nowMs?: number;
}): LiveDosimetrySnapshot => {
  const { coords, expedition, campCoords, inventory, player, nowMs = Date.now() } = params;

  let liveLat = coords.lat;
  let liveLng = coords.lng;

  if (expedition) {
    const target = expedition.targetCoords || {
      lat: expedition.targetY / 1000,
      lng: expedition.targetX / 1000
    };
    const totalMs = Math.max(1000, (expedition.totalDuration || 1) * 1000);
    const endsAt = expedition.endsAt || nowMs + expedition.remaining * 1000;
    const remMs = Math.max(0, endsAt - nowMs);
    const ratio = Math.min(1, Math.max(0, 1 - remMs / totalMs));
    liveLat = coords.lat + (target.lat - coords.lat) * ratio;
    liveLng = coords.lng + (target.lng - coords.lng) * ratio;
  }

  const dosePercent = getPlayerRadiationLevel(player);
  const tick = evaluateRadiationTick({
    lat: liveLat,
    lng: liveLng,
    campCoords,
    inventory,
    currentRadiation: dosePercent,
    dtSeconds: 1,
    nowMs
  });

  const cloudLabel = tick.anomalyProfile
    ? ANOMALY_PROFILE_META[tick.anomalyProfile].label
    : undefined;

  return {
    dosePercent,
    formattedDose: formatRadiationPercent(dosePercent),
    ratePerSecond: tick.ratePerSecond,
    ratePerMinute: tick.ratePerMinute,
    mode: tick.mode,
    isInsideCloud: tick.isInsideCloud,
    hasUnshieldedArtifacts: tick.hasUnshieldedArtifacts,
    anomalyProfile: tick.anomalyProfile,
    anomalyTier: tick.anomalyTier,
    cloudLabel,
    hazardPercent: tick.hazardPercent,
    effectiveResistPercent: Math.round(tick.effectiveResist * 100)
  };
};

export const computeImmediateEntryPulse = (params: {
  lat: number;
  lng: number;
  campCoords: Coordinates | null;
  inventory: InventoryItem[];
  nowMs?: number;
}): number => {
  const { lat, lng, campCoords, inventory, nowMs = Date.now() } = params;
  const isAtCamp = Boolean(
    campCoords && calculateHaversineDistanceMeters(lat, lng, campCoords.lat, campCoords.lng) < 50
  );
  if (isAtCamp) return 0;

  const hit = evaluateMacroAnomaly(lat, lng, nowMs);
  if (!hit || hit.radHazard <= RAD_HAZARD_THRESHOLD) return 0;

  const loadout = computeActiveLoadout(inventory);
  const resist = loadout.getEffectiveHazardResist(hit.profile);
  const rawPulse = hit.tier === 'core' ? 4.5 : 2.5;
  return Number(Math.max(0.4, rawPulse * (1 - resist)).toFixed(2));
};

export interface AntiradDrugEffect {
  radReduce: number;
  hpRestore: number;
  shortLabel: string;
}

export const getAntiradDrugEffect = (
  item: Pick<InventoryItem, 'id' | 'value'>,
  specialization: Specialization = 'scout'
): AntiradDrugEffect => {
  const isMedic = specialization === 'medic';

  switch (item.id) {
    case 'antirad':
      return {
        radReduce: 100,
        hpRestore: isMedic ? 15 : 0,
        shortLabel: isMedic ? '-100% рад. • +15 HP' : 'Знімає -100% радіації'
      };
    case 'stabilizer_capsule':
      return {
        radReduce: 100,
        hpRestore: isMedic ? 35 : 25,
        shortLabel: isMedic ? '-100% рад. • +35 HP' : '-100% рад. • +25 HP'
      };
    case 'autoinjector':
      return {
        radReduce: 100,
        hpRestore: isMedic ? 30 : 20,
        shortLabel: isMedic ? '-100% рад. • +30 HP' : '-100% рад. • +20 HP'
      };
    case 'antirad_pills_bottle':
      return {
        radReduce: isMedic ? 100 : 75,
        hpRestore: isMedic ? 15 : 0,
        shortLabel: isMedic ? '-100% рад. • +15 HP' : 'Знімає -75% радіації'
      };
    case 'rad_pills':
      return {
        radReduce: isMedic ? 65 : 45,
        hpRestore: isMedic ? 10 : 0,
        shortLabel: isMedic ? '-65% рад. • +10 HP' : 'Знімає -45% радіації'
      };
    default: {
      const baseReduce = item.value && item.value > 0 ? Math.min(100, item.value) : 100;
      const finalReduce = isMedic ? Math.min(100, Math.round(baseReduce * 1.35)) : baseReduce;
      return {
        radReduce: finalReduce,
        hpRestore: isMedic ? 15 : 0,
        shortLabel: `Знімає -${finalReduce}% радіації`
      };
    }
  }
};
