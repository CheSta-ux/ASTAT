import type {
  AnomalyProfile,
  AnomalyZoneTier,
  Coordinates,
  InventoryItem,
  PlayerCondition,
  PlayerStats,
  Specialization
} from '../types/game';
import { calculateHaversineDistanceMeters } from './coordinates';
import { evaluateMacroAnomaly } from './anomalyEngine';
import { computeActiveLoadout } from './equipmentSystem';

export const RAD_TICK_MS = 3000; // Оновлення дозиметрії кожні 3 секунди
export const RAD_HAZARD_THRESHOLD = 0.25; // Поріг радіоактивного сектора (> 25%)

const RAD_STORAGE_PREFIX = 'astat_rad_level_v1_';

export const clampRadiation = (val: number): number => {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(100, Number(val.toFixed(1))));
};

export const getPlayerRadiationLevel = (player: Pick<PlayerStats, 'radiationLevel' | 'conditions'>): number => {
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
  ratePerMinute: number; // +%/хв або -%/хв
  mode: 'clean' | 'accumulating' | 'decaying' | 'locked_critical';
  isInsideCloud: boolean;
  anomalyProfile?: AnomalyProfile;
  anomalyTier?: AnomalyZoneTier;
  clusterId?: string;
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
    dtSeconds = 3,
    nowMs = Date.now()
  } = params;

  const curRad = clampRadiation(currentRadiation);
  const isAtCamp = Boolean(
    campCoords && calculateHaversineDistanceMeters(lat, lng, campCoords.lat, campCoords.lng) < 50
  );

  const anomalyHit = !isAtCamp ? evaluateMacroAnomaly(lat, lng, nowMs) : null;
  const loadout = computeActiveLoadout(inventory);
  const effectiveResist = loadout.getEffectiveHazardResist(anomalyHit?.profile);

  // 1. Зовнішнє опромінення від аномальної хмари / радіоактивного сектора
  let sectorRatePerSec = 0;
  if (!isAtCamp && anomalyHit && anomalyHit.radHazard > RAD_HAZARD_THRESHOLD) {
    const tierFactor = anomalyHit.tier === 'core' ? 1.75 : 1.55;
    sectorRatePerSec = anomalyHit.radHazard * tierFactor * (1 - effectiveResist);
  }

  // 2. Внутрішнє фонове опромінення від неекранованих гарячих артефактів у рюкзаку
  let artifactRatePerSec = 0;
  if (!isAtCamp && loadout.unshieldedArtifactsCount > 0) {
    const rawArtRate = Math.min(0.48, loadout.unshieldedArtifactsCount * 0.12);
    artifactRatePerSec = rawArtRate * (1 - loadout.totalRadResist * 0.6);
  }

  const totalGainPerSec = sectorRatePerSec + artifactRatePerSec;

  // Якщо гравець перебуває під дією радіації — рівень опромінення зростає
  if (totalGainPerSec > 0) {
    const gain = totalGainPerSec * dtSeconds;
    const nextRadiation = clampRadiation(curRad + gain);
    const wearPoints =
      anomalyHit && loadout.hasAnyActiveGear
        ? (anomalyHit.tier === 'core' ? 0.085 : 0.045) * dtSeconds
        : 0;

    return {
      nextRadiation,
      delta: Number((nextRadiation - curRad).toFixed(1)),
      ratePerMinute: Number((totalGainPerSec * 60).toFixed(1)),
      mode: nextRadiation >= 100 ? 'locked_critical' : 'accumulating',
      isInsideCloud: Boolean(anomalyHit),
      anomalyProfile: anomalyHit?.profile,
      anomalyTier: anomalyHit?.tier,
      clusterId: anomalyHit?.clusterId,
      effectiveResist,
      wearPoints
    };
  }

  // За межами радіоактивного сектора: при 100% самоочищення ЗАБЛОКОВАНО (потрібні спецпрепарати)
  if (curRad >= 100) {
    return {
      nextRadiation: 100,
      delta: 0,
      ratePerMinute: 0,
      mode: 'locked_critical',
      isInsideCloud: false,
      effectiveResist,
      wearPoints: 0
    };
  }

  // При < 100% за межами радіоактивної зони опромінення поступово спадає
  if (curRad > 0) {
    const decayPerSec = isAtCamp ? 0.56 : 0.28; // -33.6%/хв у таборі, -16.8%/хв у чистому полі
    const loss = decayPerSec * dtSeconds;
    const nextRadiation = clampRadiation(curRad - loss);

    return {
      nextRadiation,
      delta: Number((nextRadiation - curRad).toFixed(1)),
      ratePerMinute: -Number((decayPerSec * 60).toFixed(1)),
      mode: nextRadiation > 0 ? 'decaying' : 'clean',
      isInsideCloud: false,
      effectiveResist,
      wearPoints: 0
    };
  }

  return {
    nextRadiation: 0,
    delta: 0,
    ratePerMinute: 0,
    mode: 'clean',
    isInsideCloud: false,
    effectiveResist,
    wearPoints: 0
  };
};

// Миттєвий початковий імпульс при фізичному вході під аномальну хмару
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
  const rawPulse = hit.tier === 'core' ? 4.2 : 2.2;
  return Number(Math.max(0.4, rawPulse * (1 - resist)).toFixed(1));
};

// Спеціальні антирад-засоби та препарати (єдиний спосіб зняти 100% гострий променевий синдром)
export interface AntiradDrugEffect {
  radReduce: number; // Скільки % опромінення знімає
  hpRestore: number; // Додаткове відновлення HP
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
