import type { AnomalyProfile, AnomalyZoneTier } from '../types/game';
import { SECTOR_METERS } from './coordinates';

const EARTH_RADIUS_METERS = 6371000;
export const D_LAT_STEP = (SECTOR_METERS / EARTH_RADIUS_METERS) * (180 / Math.PI);

export const ANOMALY_CYCLE_HOURS = 7;
export const ANOMALY_CYCLE_MS = ANOMALY_CYCLE_HOURS * 3600 * 1000;
export const ANOMALY_SURGE_WARN_MS = 20 * 60 * 1000;

export const MACRO_SIZE = 16;
export const LAT_BAND_CELLS = 256;

export const PERIMETER_DENSITY_THRESHOLD = 0.25;
export const CORE_DENSITY_THRESHOLD = 0.94;

const hash2D = (ix: number, iy: number, salt = 0): number => {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(salt, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const valueNoise2D = (x: number, y: number, salt: number): number => {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3.0 - 2.0 * fx);
  const uy = fy * fy * (3.0 - 2.0 * fy);

  const v00 = hash2D(ix, iy, salt);
  const v10 = hash2D(ix + 1, iy, salt);
  const v01 = hash2D(ix, iy + 1, salt);
  const v11 = hash2D(ix + 1, iy + 1, salt);

  const a = v00 + (v10 - v00) * ux;
  const b = v01 + (v11 - v01) * ux;
  return a + (b - a) * uy;
};

export const fbmCloud2D = (gx: number, gy: number, salt: number): number => {
  const n1 = valueNoise2D(gx * 0.75, gy * 0.75, salt);
  const n2 = valueNoise2D(gx * 1.65, gy * 1.65, salt + 97);
  return n1 * 0.65 + n2 * 0.35;
};

export const geoToStableAnomalyGrid = (
  lat: number,
  lng: number
): { gx: number; gy: number; bandGy: number } => {
  const gy = Math.round(lat / D_LAT_STEP);
  const bandGy = Math.round(gy / LAT_BAND_CELLS) * LAT_BAND_CELLS;
  const bandLat = bandGy * D_LAT_STEP;
  const cosLat = Math.max(0.15, Math.cos((bandLat * Math.PI) / 180));
  const dLngStep = D_LAT_STEP / cosLat;
  const gx = Math.round(lng / dLngStep);
  return { gx, gy, bandGy };
};

export const stableAnomalyGridToGeo = (
  gx: number,
  gy: number,
  refBandGy?: number
): { lat: number; lng: number } => {
  const lat = gy * D_LAT_STEP;
  const bandGy =
    typeof refBandGy === 'number'
      ? refBandGy
      : Math.round(Math.round(gy) / LAT_BAND_CELLS) * LAT_BAND_CELLS;
  const bandLat = bandGy * D_LAT_STEP;
  const cosLat = Math.max(0.15, Math.cos((bandLat * Math.PI) / 180));
  const dLngStep = D_LAT_STEP / cosLat;
  const lng = gx * dLngStep;
  return { lat, lng };
};

export interface AnomalyCycleInfo {
  cycleId: number;
  nextShiftAt: number;
  remainingMs: number;
  isPreSurgeWarning: boolean;
  formattedRemaining: string;
}

export const formatAnomalyCountdown = (ms: number): string => {
  if (ms <= 0) return 'ЗСУВ...';
  const totalSec = Math.floor(ms / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  if (hours > 0) return `${hours}г ${String(mins).padStart(2, '0')}хв`;
  return `${mins}хв ${String(secs).padStart(2, '0')}с`;
};

export const getAnomalyCycleInfo = (nowMs = Date.now()): AnomalyCycleInfo => {
  const cycleId = Math.floor(nowMs / ANOMALY_CYCLE_MS);
  const nextShiftAt = (cycleId + 1) * ANOMALY_CYCLE_MS;
  const remainingMs = Math.max(0, nextShiftAt - nowMs);
  return {
    cycleId,
    nextShiftAt,
    remainingMs,
    isPreSurgeWarning: remainingMs <= ANOMALY_SURGE_WARN_MS,
    formattedRemaining: formatAnomalyCountdown(remainingMs)
  };
};

export interface MacroCloudPuff {
  gx: number;
  gy: number;
  radius: number;
  weight: number;
  isCore: boolean;
}

export interface MacroAnomalyCluster {
  clusterId: string;
  mx: number;
  my: number;
  cycleId: number;
  seed: number;
  profile: AnomalyProfile;
  bandGy: number;
  coreCenterGx: number;
  coreCenterGy: number;
  minGx: number;
  maxGx: number;
  minGy: number;
  maxGy: number;
  puffs: MacroCloudPuff[];
}

export interface MacroAnomalyHit {
  profile: AnomalyProfile;
  tier: AnomalyZoneTier;
  intensity: number;
  radHazard: number;
  clusterId: string;
  id: string;
  name: string;
  shortName: string;
  desc: string;
}

const PROFILES: AnomalyProfile[] = ['radiation', 'chemical', 'thermal', 'gravi'];

// Варіації відтінків шлейфу хмар за типом загрози (епіцентр завжди багряно-червоний)
export const ANOMALY_CLOUD_PALETTES: Record<
  AnomalyProfile,
  {
    outerRgb: [number, number, number];
    innerRgb: [number, number, number];
  }
> = {
  radiation: {
    outerRgb: [214, 164, 22],
    innerRgb: [248, 208, 52]
  },
  chemical: {
    outerRgb: [148, 196, 26],
    innerRgb: [204, 236, 56]
  },
  thermal: {
    outerRgb: [224, 106, 20],
    innerRgb: [252, 160, 44]
  },
  gravi: {
    outerRgb: [136, 76, 238],
    innerRgb: [188, 134, 255]
  }
};

export const ANOMALY_PROFILE_META: Record<
  AnomalyProfile,
  {
    label: string;
    badgeClass: string;
    coreName: string;
    coreDesc: string;
    perimeterNames: [string, string];
    perimeterDescs: [string, string];
    basePerimeterHazard: number;
    baseCoreHazard: number;
  }
> = {
  radiation: {
    label: 'Ізотопна хмара',
    badgeClass: 'text-amber-200 border-amber-500/70 bg-amber-950/60',
    coreName: 'Червоний епіцентр ізотопної хмари',
    coreDesc: 'Густе багряне ядро радіоактивного пилу Астату-211. Критичний гамма-фон та максимальна концентрація осколків.',
    perimeterNames: ['Жовтий радіоактивний смог', 'Шлейф ізотопного пилу'],
    perimeterDescs: [
      'Жовтувата іонізована пелена висить над місцевістю. Дозиметр фіксує підвищений фон.',
      'Важкий бурштиновий пил осідає на спорядженні — без респіратора чи протигаза зростає ризик опромінення.'
    ],
    basePerimeterHazard: 0.42,
    baseCoreHazard: 0.78
  },
  chemical: {
    label: 'Кислотна хмара',
    badgeClass: 'text-lime-200 border-lime-500/70 bg-lime-950/60',
    coreName: 'Червоний епіцентр кислотного викиду',
    coreDesc: 'Багряне серце токсичної хмари розʼїдає незахищені фільтри, але саме тут кристалізуються рідкісні бурштинові кокони.',
    perimeterNames: ['Гірчично-кислотний туман', 'Шлейф отруйних випарів'],
    perimeterDescs: [
      'Жовто-зелений їдкий серпанок стелиться поміж обʼєктами локації.',
      'Сірчана хмара повільно дрейфує над сектором, вимагаючи герметичного захисту дихання.'
    ],
    basePerimeterHazard: 0.36,
    baseCoreHazard: 0.72
  },
  thermal: {
    label: 'Термічна хмара',
    badgeClass: 'text-orange-200 border-orange-500/70 bg-orange-950/60',
    coreName: 'Червоний епіцентр термічної бурі',
    coreDesc: 'Розжарене червоне ядро попелу та конвекційного жару, де формуються живі ізотопні жили.',
    perimeterNames: ['Гарячий шафрановий шлейф', 'Хмара розпеченого попелу'],
    perimeterDescs: [
      'Над локацією коливається гаряча мідно-жовта імла з частинками шлаку.',
      'Тепловий смог накрив сектор — термоковдра або костюм ХМЗ суттєво знизять навантаження.'
    ],
    basePerimeterHazard: 0.35,
    baseCoreHazard: 0.68
  },
  gravi: {
    label: 'Граві-іонна хмара',
    badgeClass: 'text-purple-200 border-purple-500/70 bg-purple-950/60',
    coreName: 'Червоний епіцентр граві-вихору',
    coreDesc: 'Багряний вузол гравітаційного стиснення посеред іонізованої хмари. Найвищий шанс знайти магнітні петлі та компаси.',
    perimeterNames: ['Іонізована озонова хмара', 'Шлейф статичного поля'],
    perimeterDescs: [
      'Фіалково-сизий електростатичний туман огортає локацію, викликаючи іскріння металу.',
      'Повітря під хмарою вібрує від низькочастотного гравітаційного резонансу.'
    ],
    basePerimeterHazard: 0.38,
    baseCoreHazard: 0.75
  }
};

const clusterDescriptorCache = new Map<string, MacroAnomalyCluster>();

export const getMacroAnomalyCluster = (
  mx: number,
  my: number,
  cycleId: number,
  hintBandGy?: number
): MacroAnomalyCluster => {
  const clusterId = `${cycleId}_${mx}_${my}`;
  const cached = clusterDescriptorCache.get(clusterId);
  if (cached) return cached;

  if (clusterDescriptorCache.size > 80) {
    const oldest = clusterDescriptorCache.keys().next().value;
    if (oldest) clusterDescriptorCache.delete(oldest);
  }

  const seed = ((cycleId % 100000) * 131 + 17) | 0;
  const cx = mx * MACRO_SIZE + 5.5 + hash2D(mx, my, seed + 1) * 5.0;
  const cy = my * MACRO_SIZE + 5.5 + hash2D(mx, my, seed + 2) * 5.0;

  const windAngle = hash2D(mx, my, seed + 3) * Math.PI * 2;
  const wx = Math.cos(windAngle);
  const wy = Math.sin(windAngle);
  const px = -wy;
  const py = wx;

  const scale = 0.96 + hash2D(mx, my, seed + 4) * 0.16;
  const puffs: MacroCloudPuff[] = [];

  // 2 центральні згустки Червоного епіцентру
  puffs.push({ gx: cx, gy: cy, radius: 2.32 * scale, weight: 1.15, isCore: true });

  const c2Off = 0.68 * scale;
  const c2Ang = hash2D(mx, my, seed + 5) * Math.PI * 2;
  const c2x = cx + Math.cos(c2Ang) * c2Off;
  const c2y = cy + Math.sin(c2Ang) * c2Off;
  puffs.push({ gx: c2x, gy: c2y, radius: 1.82 * scale, weight: 0.72, isCore: true });

  // 9 асиметричних клубів диму формують нестандартну хмару на 20-38 секторів
  for (let k = 0; k < 9; k++) {
    const sb = seed + 10 + k * 5;
    const along = (hash2D(mx, my, sb) - 0.38) * 4.1 * scale;
    const across = (hash2D(mx, my, sb + 1) - 0.5) * 3.3 * scale;
    puffs.push({
      gx: cx + wx * along + px * across,
      gy: cy + wy * along + py * across,
      radius: (1.66 + hash2D(mx, my, sb + 2) * 1.12) * scale,
      weight: 0.44 + hash2D(mx, my, sb + 3) * 0.26,
      isCore: false
    });
  }

  let minGx = Infinity;
  let maxGx = -Infinity;
  let minGy = Infinity;
  let maxGy = -Infinity;

  for (let i = 0; i < puffs.length; i++) {
    const p = puffs[i];
    const pad = p.radius + 0.45;
    if (p.gx - pad < minGx) minGx = p.gx - pad;
    if (p.gx + pad > maxGx) maxGx = p.gx + pad;
    if (p.gy - pad < minGy) minGy = p.gy - pad;
    if (p.gy + pad > maxGy) maxGy = p.gy + pad;
  }

  const profileIdx = Math.floor(hash2D(mx, my, seed + 9) * PROFILES.length) % PROFILES.length;
  const profile = PROFILES[profileIdx];
  const bandGy =
    typeof hintBandGy === 'number'
      ? hintBandGy
      : Math.round(Math.round(cy) / LAT_BAND_CELLS) * LAT_BAND_CELLS;

  const cluster: MacroAnomalyCluster = {
    clusterId,
    mx,
    my,
    cycleId,
    seed,
    profile,
    bandGy,
    coreCenterGx: (cx * 1.15 + c2x * 0.72) / 1.87,
    coreCenterGy: (cy * 1.15 + c2y * 0.72) / 1.87,
    minGx,
    maxGx,
    minGy,
    maxGy,
    puffs
  };

  clusterDescriptorCache.set(clusterId, cluster);
  return cluster;
};

export const evaluateClusterPoint = (
  cluster: MacroAnomalyCluster,
  gx: number,
  gy: number
): { totalDensity: number; coreDensity: number; turbulence: number } => {
  if (gx < cluster.minGx || gx > cluster.maxGx || gy < cluster.minGy || gy > cluster.maxGy) {
    return { totalDensity: 0, coreDensity: 0, turbulence: 1 };
  }

  let rawTotal = 0;
  let rawCore = 0;
  const puffs = cluster.puffs;

  for (let i = 0; i < puffs.length; i++) {
    const p = puffs[i];
    const dx = gx - p.gx;
    const dy = gy - p.gy;
    const d2 = dx * dx + dy * dy;
    const r2 = p.radius * p.radius;
    if (d2 < r2) {
      const t = 1.0 - d2 / r2;
      const val = p.weight * t * t;
      rawTotal += val;
      if (p.isCore) rawCore += val;
    }
  }

  if (rawTotal <= 0.02) {
    return { totalDensity: 0, coreDensity: 0, turbulence: 1 };
  }

  const turbulence = 0.74 + 0.56 * fbmCloud2D(gx, gy, cluster.seed + 333);
  return {
    totalDensity: rawTotal * turbulence,
    coreDensity: rawCore * (0.86 + 0.28 * turbulence),
    turbulence
  };
};

export const evaluateMacroAnomaly = (
  lat: number,
  lng: number,
  nowMs = Date.now()
): MacroAnomalyHit | null => {
  const { gx, gy, bandGy } = geoToStableAnomalyGrid(lat, lng);
  const mx = Math.floor(gx / MACRO_SIZE);
  const my = Math.floor(gy / MACRO_SIZE);
  const cycleId = Math.floor(nowMs / ANOMALY_CYCLE_MS);

  const cluster = getMacroAnomalyCluster(mx, my, cycleId, bandGy);
  const { totalDensity, coreDensity } = evaluateClusterPoint(cluster, gx, gy);

  if (totalDensity < PERIMETER_DENSITY_THRESHOLD && coreDensity < CORE_DENSITY_THRESHOLD) {
    return null;
  }

  const isCore = coreDensity >= CORE_DENSITY_THRESHOLD;
  const tier: AnomalyZoneTier = isCore ? 'core' : 'perimeter';
  const meta = ANOMALY_PROFILE_META[cluster.profile];
  const variantBit = (((gx + gy) % 2) + 2) % 2;

  const normIntensity = isCore
    ? Math.min(1, 0.72 + (coreDensity - CORE_DENSITY_THRESHOLD) * 0.4)
    : Math.min(0.7, (totalDensity - PERIMETER_DENSITY_THRESHOLD) * 0.75);

  const radHazard = isCore
    ? Number(Math.min(0.88, meta.baseCoreHazard + normIntensity * 0.08).toFixed(2))
    : Number(Math.min(0.54, meta.basePerimeterHazard + normIntensity * 0.12).toFixed(2));

  return {
    profile: cluster.profile,
    tier,
    intensity: Number(normIntensity.toFixed(2)),
    radHazard,
    clusterId: cluster.clusterId,
    id: isCore ? `anomaly_${cluster.profile}_core` : `anomaly_${cluster.profile}_perimeter`,
    name: isCore ? meta.coreName : meta.perimeterNames[variantBit],
    shortName: isCore ? 'ЧЕРВОНИЙ ЕПІЦЕНТР' : 'АНОМАЛЬНА ХМАРА',
    desc: isCore ? meta.coreDesc : meta.perimeterDescs[variantBit]
  };
};

export const getVisibleAnomalyClusters = (
  centerLat: number,
  centerLng: number,
  halfSpanSectorsX: number,
  halfSpanSectorsY: number,
  cycleId: number
): MacroAnomalyCluster[] => {
  const { gx, gy, bandGy } = geoToStableAnomalyGrid(centerLat, centerLng);
  const padX = Math.max(10, Math.ceil(halfSpanSectorsX) + 8);
  const padY = Math.max(10, Math.ceil(halfSpanSectorsY) + 8);

  const minMx = Math.floor((gx - padX) / MACRO_SIZE);
  const maxMx = Math.floor((gx + padX) / MACRO_SIZE);
  const minMy = Math.floor((gy - padY) / MACRO_SIZE);
  const maxMy = Math.floor((gy + padY) / MACRO_SIZE);

  const clusters: MacroAnomalyCluster[] = [];
  for (let my = minMy; my <= maxMy; my++) {
    for (let mx = minMx; mx <= maxMx; mx++) {
      clusters.push(getMacroAnomalyCluster(mx, my, cycleId, bandGy));
    }
  }
  return clusters;
};