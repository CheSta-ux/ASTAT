import type { Specialization, PlayerCondition, Coordinates } from '../types/game';

export const SECTOR_METERS = 100;
const EARTH_RADIUS_METERS = 6371000;

// Зсув координат на X (схід/захід) та Y (північ/південь)
export const offsetGeoBySectors = (
  originLat: number,
  originLng: number,
  dxSectors: number,
  dySectors: number
): { lat: number; lng: number } => {
  // dy > 0 — це ПІВНІЧ (збільшення lat)
  const dLat = (dySectors * SECTOR_METERS) / EARTH_RADIUS_METERS;

  // dx > 0 — це СХІД (збільшення lng з урахуванням звуження меридіанів до полюсів)
  const latRad = (originLat * Math.PI) / 180;
  const dLng = (dxSectors * SECTOR_METERS) / (EARTH_RADIUS_METERS * Math.cos(latRad));

  return {
    lat: originLat + (dLat * 180) / Math.PI,
    lng: originLng + (dLng * 180) / Math.PI
  };
};

export const calculateHaversineDistanceMeters = (
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number => {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_METERS * c);
};

export const calculateRealisticTravelTime = (
  origin: Coordinates,
  target: Coordinates,
  conditions: PlayerCondition[],
  spec: Specialization,
  envModifiers?: { speedMultiplier?: number; hungerMultiplier?: number }
): { seconds: number; meters: number; hungerCost: number } => {
  const meters = calculateHaversineDistanceMeters(origin.lat, origin.lng, target.lat, target.lng);
  let speedMps = 2.5; // Прискорений тактичний темп (9.0 км/год, у 2 рази швидше)

  if (spec === 'scout') speedMps *= 1.25;
  if (conditions.includes('bleeding')) speedMps *= 0.5;
  if (envModifiers?.speedMultiplier) {
    speedMps *= envModifiers.speedMultiplier;
  }

  const seconds = Math.max(1, Math.round(meters / speedMps));
  const hungerMult = envModifiers?.hungerMultiplier ?? 1;
  const hungerCost = Math.max(1, Math.round((meters / SECTOR_METERS) * 1.2 * hungerMult));

  return { seconds, meters, hungerCost };
};

// Надійний парсер ключів секторів "lat-lng", включно з від'ємними координатами (напр. "42.37890--83.02860")
export const parseSectorKey = (key: string): { lat: number; lng: number } | null => {
  const match = /^(-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)$/.exec(key.trim());
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (Number.isNaN(lat) || Number.isNaN(lng)) return null;
  return { lat, lng };
};
