import type { AnomalyProfile, AnomalyZoneTier } from '../types/game';
import { SECTOR_METERS } from './coordinates';

const EARTH_RADIUS_METERS = 6371000;
const D_LAT_STEP = (SECTOR_METERS / EARTH_RADIUS_METERS) * (180 / Math.PI);

export const ANOMALY_CYCLE_HOURS = 7;
export const ANOMALY_CYCLE_MS = ANOMALY_CYCLE_HOURS * 3600 * 1000;
export const ANOMALY_SURGE_WARN_MS = 20 * 60 * 1000;

const MACRO_SIZE = 16;
const LAT_BAND_CELLS = 256;

const hash2D = (ix: number, iy: number, salt = 0): number => {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(salt, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export const geoToStableAnomalyGrid = (lat: number, lng: number): { gx: number; gy: number } => {
  const gy = Math.round(lat / D_LAT_STEP);
  const bandGy = Math.round(gy / LAT_BAND_CELLS) * LAT_BAND_CELLS;
  const bandLat = bandGy * D_LAT_STEP;
  const cosLat = Math.max(0.15, Math.cos((bandLat * Math.PI) / 180));
  const dLngStep = D_LAT_STEP / cosLat;
  const gx = Math.round(lng / dLngStep);
  return { gx, gy };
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

const PROFILES: AnomalyProfile[] = ['radiation', 'chemical', 'thermal', 'gravi'];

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
    label: 'Ізотопний розлом',
    badgeClass: 'text-rose-300 border-rose-500/70 bg-rose-950/60',
    coreName: 'Епіцентр воронки Астату-211',
    coreDesc: 'Критичне гамма-випромінювання та флуоресцентний ґрунт. Найвища концентрація чистих осколків Астату.',
    perimeterNames: ['Шлейф ізотопного розлому', 'Зона радіоактивного попелу'],
    perimeterDescs: [
      'Підвищений радіаційний фон на підступах до воронки. Дозиметр тріщить без упину.',
      'Сірий іонізований пил осідає на спорядженні. Потрібен респіратор або протигаз.'
    ],
    basePerimeterHazard: 0.42,
    baseCoreHazard: 0.78
  },
  chemical: {
    label: 'Хімічний викид',
    badgeClass: 'text-lime-300 border-lime-500/70 bg-lime-950/60',
    coreName: 'Ядро токсичного викиду',
    coreDesc: 'Густі їдкі випари розʼїдають незахищені легені та тканину. У центрі кристалізуються рідкісні органічні кокони.',
    perimeterNames: ['Отруйний кислотний шлейф', 'Низина хімічного туману'],
    perimeterDescs: [
      'Жовтуватий їдкий серпанок стелиться над землею. Без фільтрів дихання швидко падає захист.',
      'Рослинність побіліла від кислотних опадів на межі хімічного розлому.'
    ],
    basePerimeterHazard: 0.36,
    baseCoreHazard: 0.72
  },
  thermal: {
    label: 'Термічний розлом',
    badgeClass: 'text-orange-300 border-orange-500/70 bg-orange-950/60',
    coreName: 'Жерло термічного розлому',
    coreDesc: 'Розпечені тріщини в породі викидають хвилі сухого жару та плавлять метал, формуючи ізотопні жили.',
    perimeterNames: ['Обпалений термічний шлейф', 'Поле теплового марева'],
    perimeterDescs: [
      'Повітря тремтить від високої температури, під підошвами хрумтить спечений шлак.',
      'Гарячі конвекційні потоки несуть розпечений пил із глибини розлому.'
    ],
    basePerimeterHazard: 0.35,
    baseCoreHazard: 0.68
  },
  gravi: {
    label: 'Граві-електровихор',
    badgeClass: 'text-purple-300 border-purple-500/70 bg-purple-950/60',
    coreName: 'Епіцентр граві-електровихору',
    coreDesc: 'Простір викривлений локальною гравітацією, між завислим камінням бʼють високовольтні дуги.',
    perimeterNames: ['Іонізована зона викривлення', 'Периметр гравітаційної лійки'],
    perimeterDescs: [
      'Повітря пахне озоном, дрібне каміння та пил повільно відриваються від землі.',
      'Стрілка компаса хаотично обертається, а по металу пробігають статичні іскри.'
    ],
    basePerimeterHazard: 0.38,
    baseCoreHazard: 0.75
  }
};

export const evaluateMacroAnomaly = (
  lat: number,
  lng: number,
  nowMs = Date.now()
): MacroAnomalyHit | null => {
  const { gx, gy } = geoToStableAnomalyGrid(lat, lng);
  const mx = Math.floor(gx / MACRO_SIZE);
  const my = Math.floor(gy / MACRO_SIZE);

  const cycleId = Math.floor(nowMs / ANOMALY_CYCLE_MS);
  const seed = ((cycleId % 100000) * 131 + 17) | 0;

  const cx = mx * MACRO_SIZE + 5 + hash2D(mx, my, seed + 1) * 6.0;
  const cy = my * MACRO_SIZE + 5 + hash2D(mx, my, seed + 2) * 6.0;

  // Органічна пляма площею 21..38 секторів
  const baseRadius = 2.65 + hash2D(mx, my, seed + 3) * 0.75;
  const phase1 = hash2D(mx, my, seed + 4) * Math.PI * 2;
  const phase2 = hash2D(mx, my, seed + 5) * Math.PI * 2;
  const phase3 = hash2D(mx, my, seed + 6) * Math.PI * 2;
  const stretch = 0.8 + hash2D(mx, my, seed + 7) * 0.45;
  const rot = hash2D(mx, my, seed + 8) * Math.PI;

  const dx = gx - cx;
  const dy = gy - cy;
  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);

  const rx = (dx * cosR - dy * sinR) / stretch;
  const ry = (dx * sinR + dy * cosR) * stretch;
  const dist = Math.hypot(rx, ry);

  if (dist > baseRadius * 1.56) {
    return null;
  }

  const theta = Math.atan2(ry, rx);
  const harmonicMod =
    1.0 +
    0.24 * Math.sin(2 * theta + phase1) +
    0.18 * Math.cos(3 * theta + phase2) +
    0.12 * Math.sin(5 * theta + phase3);

  const effectiveRadius = baseRadius * harmonicMod;
  if (dist > effectiveRadius) {
    return null;
  }

  const ratio = dist / Math.max(0.1, effectiveRadius);
  const isCore = ratio <= 0.38;
  const tier: AnomalyZoneTier = isCore ? 'core' : 'perimeter';
  const intensity = Number(Math.max(0.1, 1 - ratio).toFixed(2));

  const profileIdx = Math.floor(hash2D(mx, my, seed + 9) * PROFILES.length) % PROFILES.length;
  const profile = PROFILES[profileIdx];
  const meta = ANOMALY_PROFILE_META[profile];

  const variantBit = (((gx + gy) % 2) + 2) % 2;
  const radHazard = isCore
    ? Number(Math.min(0.88, meta.baseCoreHazard + (1 - ratio) * 0.08).toFixed(2))
    : Number((meta.basePerimeterHazard + (1 - ratio) * 0.1).toFixed(2));

  return {
    profile,
    tier,
    intensity,
    radHazard,
    clusterId: `${cycleId}_${mx}_${my}`,
    id: isCore ? `anomaly_${profile}_core` : `anomaly_${profile}_perimeter`,
    name: isCore ? meta.coreName : meta.perimeterNames[variantBit],
    shortName: isCore ? 'ЯДРО АНОМАЛІЇ' : 'ШЛЕЙФ АНОМАЛІЇ',
    desc: isCore ? meta.coreDesc : meta.perimeterDescs[variantBit]
  };
};