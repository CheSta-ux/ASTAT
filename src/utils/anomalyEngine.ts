import type { AnomalyProfile, AnomalyZoneTier } from '../types/game';
import { SECTOR_METERS } from './coordinates';

const EARTH_RADIUS_METERS = 6371000;
export const D_LAT_STEP = (SECTOR_METERS / EARTH_RADIUS_METERS) * (180 / Math.PI);

export const ANOMALY_CYCLE_HOURS = 7;
export const ANOMALY_CYCLE_MS = ANOMALY_CYCLE_HOURS * 3600 * 1000;
export const ANOMALY_SURGE_WARN_MS = 20 * 60 * 1000;

export const MACRO_SIZE = 16;
const LAT_BAND_CELLS = 256;

// Єдині константи меж хмари (1:1 між візуальним рендером на мапі та зоною опромінення)
export const CLOUD_OUTER_RATIO = 1.08;
export const CLOUD_CORE_RATIO = 0.38;

const hash2D = (ix: number, iy: number, salt = 0): number => {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(salt, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const valueNoise2D = (x: number, y: number, seed: number): number => {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const n00 = hash2D(ix, iy, seed);
  const n10 = hash2D(ix + 1, iy, seed);
  const n01 = hash2D(ix, iy + 1, seed);
  const n11 = hash2D(ix + 1, iy + 1, seed);

  const nx0 = n00 + (n10 - n00) * ux;
  const nx1 = n01 + (n11 - n01) * ux;
  return nx0 + (nx1 - nx0) * uy;
};

export const fbmCloud2D = (x: number, y: number, seed: number): number => {
  return (
    0.55 * valueNoise2D(x, y, seed) +
    0.3 * valueNoise2D(x * 2.13 + 3.7, y * 2.13 - 1.9, seed + 37) +
    0.15 * valueNoise2D(x * 4.27 - 2.1, y * 4.27 + 5.3, seed + 73)
  );
};

// Неперервні координати в сітці аномалій (точна обернена функція до anomalyGridToGeo без похибки округлення ±50м)
export const geoToContinuousAnomalyGrid = (lat: number, lng: number): { fgx: number; fgy: number } => {
  const fgy = lat / D_LAT_STEP;
  const bandGy = Math.round(fgy / LAT_BAND_CELLS) * LAT_BAND_CELLS;
  const bandLat = bandGy * D_LAT_STEP;
  const cosLat = Math.max(0.15, Math.cos((bandLat * Math.PI) / 180));
  const dLngStep = D_LAT_STEP / cosLat;
  const fgx = lng / dLngStep;
  return { fgx, fgy };
};

export const geoToStableAnomalyGrid = (lat: number, lng: number): { gx: number; gy: number } => {
  const { fgx, fgy } = geoToContinuousAnomalyGrid(lat, lng);
  return { gx: Math.round(fgx), gy: Math.round(fgy) };
};

export const anomalyGridToGeo = (gx: number, gy: number): { lat: number; lng: number } => {
  const lat = gy * D_LAT_STEP;
  const bandGy = Math.round(gy / LAT_BAND_CELLS) * LAT_BAND_CELLS;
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

export interface MacroAnomalyClusterDescriptor {
  clusterId: string;
  cycleId: number;
  mx: number;
  my: number;
  cx: number;
  cy: number;
  centerLat: number;
  centerLng: number;
  baseRadius: number;
  maxReach: number;
  phase1: number;
  phase2: number;
  phase3: number;
  phase4: number;
  stretch: number;
  cosR: number;
  sinR: number;
  noiseSeed: number;
  profile: AnomalyProfile;
}

const PROFILES: AnomalyProfile[] = ['radiation', 'chemical', 'thermal', 'gravi'];

export const ANOMALY_PROFILE_META: Record<
  AnomalyProfile,
  {
    label: string;
    badgeClass: string;
    cloudMidRgb: [number, number, number];
    cloudOuterRgb: [number, number, number];
    coreName: string;
    coreDesc: string;
    perimeterNames: [string, string];
    perimeterDescs: [string, string];
    basePerimeterHazard: number;
    baseCoreHazard: number;
  }
> = {
  radiation: {
    label: 'Ізотопний смог',
    badgeClass: 'text-amber-200 border-amber-500/70 bg-amber-950/60',
    cloudMidRgb: [238, 198, 62],
    cloudOuterRgb: [198, 156, 38],
    coreName: 'Червоний епіцентр Астату-211',
    coreDesc: 'Густе червоне ядро ізотопної хмари з піковим гамма-випромінюванням та високою концентрацією осколків.',
    perimeterNames: ['Сірчано-жовтий шлейф ізотопу', 'Хмара радіоактивного пилу'],
    perimeterDescs: [
      'Напівпрозора жовтувата завіса іонізованого пилу накрила локацію. Дозиметр фіксує активний фон.',
      'Важкий радіоактивний аерозоль осідає на спорядженні. Захист дихання сповільнює опромінення.'
    ],
    basePerimeterHazard: 0.42,
    baseCoreHazard: 0.78
  },
  chemical: {
    label: 'Кислотна хмара',
    badgeClass: 'text-lime-200 border-lime-500/70 bg-lime-950/60',
    cloudMidRgb: [196, 224, 58],
    cloudOuterRgb: [148, 182, 38],
    coreName: 'Червоний епіцентр токсичного викиду',
    coreDesc: 'Концентроване багряне серце кислотної хмари. Розʼїдає фільтри, але приховує рідкісні органічні кокони.',
    perimeterNames: ['Гірчичний кислотний туман', 'Шлейф їдких випарів'],
    perimeterDescs: [
      'Жовто-зеленкуватий їдкий серпанок стелиться між обʼєктами локації.',
      'Токсична хмара повільно дрейфує над сектором, подразнюючи дихальні шляхи без протигаза.'
    ],
    basePerimeterHazard: 0.36,
    baseCoreHazard: 0.72
  },
  thermal: {
    label: 'Термічний попіл',
    badgeClass: 'text-orange-200 border-orange-500/70 bg-orange-950/60',
    cloudMidRgb: [245, 164, 54],
    cloudOuterRgb: [204, 120, 36],
    coreName: 'Червоний епіцентр термічної хмари',
    coreDesc: 'Розжарене червоне ядро пеплової хмари, де формуються живі ізотопні жили.',
    perimeterNames: ['Вохриста хмара розпеченого попелу', 'Шлейф теплового марева'],
    perimeterDescs: [
      'Сухий жовто-гарячий смог висить над місцевістю, нагріваючи метал і повітря.',
      'Густий попелястий туман несе жар і радіоактивні мікрочастинки з центру викиду.'
    ],
    basePerimeterHazard: 0.35,
    baseCoreHazard: 0.68
  },
  gravi: {
    label: 'Іонізований вихор',
    badgeClass: 'text-yellow-200 border-purple-400/70 bg-purple-950/50',
    cloudMidRgb: [224, 196, 116],
    cloudOuterRgb: [176, 150, 194],
    coreName: 'Червоний епіцентр граві-вихору',
    coreDesc: 'Багряна зона максимальної іонізації та просторового резонансу в центрі хмари.',
    perimeterNames: ['Шафрановий іонізований туман', 'Хмара статичного збурення'],
    perimeterDescs: [
      'Блідо-жовтий наелектризований серпанок тріщить статикою над усією локацією.',
      'Стрілка компаса тремтить під куполом аномальної хмари, у повітрі пахне озоном.'
    ],
    basePerimeterHazard: 0.38,
    baseCoreHazard: 0.75
  }
};

export const buildMacroClusterDescriptor = (
  mx: number,
  my: number,
  cycleId: number
): MacroAnomalyClusterDescriptor => {
  const seed = ((cycleId % 100000) * 131 + 17) | 0;

  const cx = mx * MACRO_SIZE + 5.2 + hash2D(mx, my, seed + 1) * 5.6;
  const cy = my * MACRO_SIZE + 5.2 + hash2D(mx, my, seed + 2) * 5.6;

  const baseRadius = 2.65 + hash2D(mx, my, seed + 3) * 0.72;
  const phase1 = hash2D(mx, my, seed + 4) * Math.PI * 2;
  const phase2 = hash2D(mx, my, seed + 5) * Math.PI * 2;
  const phase3 = hash2D(mx, my, seed + 6) * Math.PI * 2;
  const phase4 = hash2D(mx, my, seed + 10) * Math.PI * 2;
  const stretch = 0.78 + hash2D(mx, my, seed + 7) * 0.48;
  const rot = hash2D(mx, my, seed + 8) * Math.PI;
  const noiseSeed = Math.floor(hash2D(mx, my, seed + 11) * 100000);

  const profileIdx = Math.floor(hash2D(mx, my, seed + 9) * PROFILES.length) % PROFILES.length;
  const profile = PROFILES[profileIdx];
  const centerGeo = anomalyGridToGeo(cx, cy);

  return {
    clusterId: `${cycleId}_${mx}_${my}`,
    cycleId,
    mx,
    my,
    cx,
    cy,
    centerLat: centerGeo.lat,
    centerLng: centerGeo.lng,
    baseRadius,
    maxReach: baseRadius * 1.85,
    phase1,
    phase2,
    phase3,
    phase4,
    stretch,
    cosR: Math.cos(rot),
    sinR: Math.sin(rot),
    noiseSeed,
    profile
  };
};

export const sampleClusterCloudField = (
  gx: number,
  gy: number,
  cl: MacroAnomalyClusterDescriptor
): { ratio: number; puff: number } | null => {
  const dx = gx - cl.cx;
  const dy = gy - cl.cy;
  const rx = (dx * cl.cosR - dy * cl.sinR) / cl.stretch;
  const ry = (dx * cl.sinR + dy * cl.cosR) * cl.stretch;
  const dist = Math.hypot(rx, ry);

  if (dist > cl.maxReach) {
    return null;
  }

  const theta = Math.atan2(ry, rx);
  const harmonicMod =
    1.0 +
    0.23 * Math.sin(2 * theta + cl.phase1) +
    0.17 * Math.cos(3 * theta + cl.phase2) +
    0.12 * Math.sin(4 * theta + cl.phase3) +
    0.09 * Math.cos(5 * theta + cl.phase4);

  const noiseWarp = (fbmCloud2D(gx * 0.48, gy * 0.48, cl.noiseSeed) - 0.5) * 0.42;
  const effectiveRadius = cl.baseRadius * (harmonicMod + noiseWarp);
  const ratio = dist / Math.max(0.1, effectiveRadius);

  if (ratio > CLOUD_OUTER_RATIO) {
    return null;
  }

  const puff = fbmCloud2D(gx * 0.92 + 11.3, gy * 0.92 - 7.1, cl.noiseSeed + 199);
  return { ratio, puff };
};

export const getNearbyMacroAnomalyClusters = (
  centerLat: number,
  centerLng: number,
  nowMs = Date.now()
): MacroAnomalyClusterDescriptor[] => {
  const cycleId = Math.floor(nowMs / ANOMALY_CYCLE_MS);
  const clusters = new Map<string, MacroAnomalyClusterDescriptor>();

  const latStep = D_LAT_STEP * MACRO_SIZE;
  const cosLat = Math.max(0.15, Math.cos((centerLat * Math.PI) / 180));
  const lngStep = latStep / cosLat;

  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      const sampleLat = centerLat + oy * latStep;
      const sampleLng = centerLng + ox * lngStep;
      const { fgx, fgy } = geoToContinuousAnomalyGrid(sampleLat, sampleLng);
      const mx = Math.floor(fgx / MACRO_SIZE);
      const my = Math.floor(fgy / MACRO_SIZE);
      const key = `${cycleId}_${mx}_${my}`;
      if (!clusters.has(key)) {
        clusters.set(key, buildMacroClusterDescriptor(mx, my, cycleId));
      }
    }
  }

  return Array.from(clusters.values());
};

export const evaluateMacroAnomaly = (
  lat: number,
  lng: number,
  nowMs = Date.now()
): MacroAnomalyHit | null => {
  const { fgx, fgy } = geoToContinuousAnomalyGrid(lat, lng);
  const baseMx = Math.floor(fgx / MACRO_SIZE);
  const baseMy = Math.floor(fgy / MACRO_SIZE);
  const cycleId = Math.floor(nowMs / ANOMALY_CYCLE_MS);

  let bestCluster: MacroAnomalyClusterDescriptor | null = null;
  let bestRatio = Infinity;

  for (let dmy = -1; dmy <= 1; dmy++) {
    for (let dmx = -1; dmx <= 1; dmx++) {
      const cluster = buildMacroClusterDescriptor(baseMx + dmx, baseMy + dmy, cycleId);
      if (
        Math.abs(fgx - cluster.cx) > cluster.maxReach ||
        Math.abs(fgy - cluster.cy) > cluster.maxReach
      ) {
        continue;
      }
      const sample = sampleClusterCloudField(fgx, fgy, cluster);
      if (sample && sample.ratio <= CLOUD_OUTER_RATIO && sample.ratio < bestRatio) {
        bestRatio = sample.ratio;
        bestCluster = cluster;
      }
    }
  }

  if (!bestCluster) {
    return null;
  }

  const normalizedRatio = Math.min(1, bestRatio / CLOUD_OUTER_RATIO);
  const isCore = bestRatio <= CLOUD_CORE_RATIO;
  const tier: AnomalyZoneTier = isCore ? 'core' : 'perimeter';
  const intensity = Number(Math.max(0.1, 1 - normalizedRatio).toFixed(2));
  const meta = ANOMALY_PROFILE_META[bestCluster.profile];

  const variantBit = (((Math.round(fgx) + Math.round(fgy)) % 2) + 2) % 2;
  const radHazard = isCore
    ? Number(Math.min(0.88, meta.baseCoreHazard + (1 - normalizedRatio) * 0.08).toFixed(2))
    : Number((meta.basePerimeterHazard + (1 - normalizedRatio) * 0.1).toFixed(2));

  return {
    profile: bestCluster.profile,
    tier,
    intensity,
    radHazard,
    clusterId: bestCluster.clusterId,
    id: isCore
      ? `anomaly_${bestCluster.profile}_core`
      : `anomaly_${bestCluster.profile}_perimeter`,
    name: isCore ? meta.coreName : meta.perimeterNames[variantBit],
    shortName: isCore ? 'ЕПІЦЕНТР ХМАРИ' : 'АНОМАЛЬНА ХМАРА',
    desc: isCore ? meta.coreDesc : meta.perimeterDescs[variantBit]
  };
};
