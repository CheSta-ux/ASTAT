import React, { useMemo } from 'react';
import type { Coordinates } from '../../types/game';
import { calculateHaversineDistanceMeters } from '../../utils/coordinates';
import {
  ANOMALY_PROFILE_META,
  anomalyGridToGeo,
  getNearbyMacroAnomalyClusters,
  sampleClusterCloudField,
  type MacroAnomalyClusterDescriptor
} from '../../utils/anomalyEngine';
import { latLngToWorldPixel } from './mapHelpers';

interface AnomalyCloudsOverlayProps {
  cameraLatLng: { lat: number; lng: number };
  cameraWorld: { x: number; y: number };
  containerSize: { width: number; height: number };
  playerCoords: Coordinates;
  cycleId: number;
  liveRadarRadius: number;
  pelengBonusMeters: number;
  zoom: number;
}

interface CachedCloudStamp {
  dataUrl: string;
  worldLeft: number;
  worldTop: number;
  worldWidth: number;
  worldHeight: number;
  coreRadiusPx: number;
}

const STAMP_SIZE = 180;
const cloudStampCache = new Map<string, CachedCloudStamp>();

const bakeCloudStamp = (
  cluster: MacroAnomalyClusterDescriptor,
  zoom: number
): CachedCloudStamp => {
  const cacheKey = `${cluster.clusterId}_z${zoom}`;
  const existing = cloudStampCache.get(cacheKey);
  if (existing) return existing;

  // Обмежуємо кеш текстур хмар (до 18 штампів у пам'яті)
  if (cloudStampCache.size >= 18) {
    const oldestKey = cloudStampCache.keys().next().value;
    if (oldestKey) cloudStampCache.delete(oldestKey);
  }

  const nwGeo = anomalyGridToGeo(cluster.cx - cluster.maxReach, cluster.cy + cluster.maxReach);
  const seGeo = anomalyGridToGeo(cluster.cx + cluster.maxReach, cluster.cy - cluster.maxReach);
  const nwWorld = latLngToWorldPixel(nwGeo.lat, nwGeo.lng, zoom);
  const seWorld = latLngToWorldPixel(seGeo.lat, seGeo.lng, zoom);

  const worldLeft = nwWorld.x;
  const worldTop = nwWorld.y;
  const worldWidth = Math.max(64, seWorld.x - nwWorld.x);
  const worldHeight = Math.max(64, seWorld.y - nwWorld.y);

  const canvas = document.createElement('canvas');
  canvas.width = STAMP_SIZE;
  canvas.height = STAMP_SIZE;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const imgData = ctx.createImageData(STAMP_SIZE, STAMP_SIZE);
    const data = imgData.data;

    const meta = ANOMALY_PROFILE_META[cluster.profile];
    const [midR, midG, midB] = meta.cloudMidRgb;
    const [outR, outG, outB] = meta.cloudOuterRgb;

    // Насичений червоний епіцентр у середині хмари
    const coreR = 236;
    const coreG = 34;
    const coreB = 46;
    const hotR = 255;
    const hotG = 78;
    const hotB = 68;

    const span = cluster.maxReach * 2;
    const minGx = cluster.cx - cluster.maxReach;
    const maxGy = cluster.cy + cluster.maxReach;

    for (let py = 0; py < STAMP_SIZE; py++) {
      const gy = maxGy - ((py + 0.5) / STAMP_SIZE) * span;
      const rowOffset = py * STAMP_SIZE;

      for (let px = 0; px < STAMP_SIZE; px++) {
        const gx = minGx + ((px + 0.5) / STAMP_SIZE) * span;
        const sample = sampleClusterCloudField(gx, gy, cluster);
        if (!sample) continue;

        const { ratio, puff } = sample;

        // Внутрішня фактура клубів диму/туману
        const billow = 0.66 + 0.42 * puff;
        const ridge = 1.0 - Math.abs(puff * 2.0 - 1.0) * 0.42;

        // М'яке розсіювання зовнішнього краю хмари (0.70 .. 1.14)
        let edgeFade = 1.0;
        if (ratio > 0.7) {
          const tEdge = Math.max(0, Math.min(1, (1.14 - ratio) / 0.44));
          edgeFade = tEdge * tEdge * (3 - 2 * tEdge);
        }

        let r: number;
        let g: number;
        let b: number;
        let baseAlpha: number;

        if (ratio <= 0.46) {
          // Плавний перехід із жовтуватої хмари в густий червоний епіцентр (ratio <= 0.38 — ядро)
          const tc = Math.max(0, Math.min(1, (0.46 - ratio) / 0.22));
          const tcSmooth = tc * tc * (3 - 2 * tc);
          r = midR + (coreR - midR) * tcSmooth;
          g = midG + (coreG - midG) * tcSmooth;
          b = midB + (coreB - midB) * tcSmooth;

          if (ratio < 0.2) {
            const th = (0.2 - ratio) / 0.2;
            r += (hotR - r) * th * 0.55;
            g += (hotG - g) * th * 0.55;
            b += (hotB - b) * th * 0.55;
          }

          baseAlpha = 0.34 + 0.3 * tcSmooth;
        } else {
          // Легка варіація жовтуватого відтінку шлейфу за типом аномалії
          const tp = Math.max(0, Math.min(1, (ratio - 0.46) / 0.64));
          r = midR + (outR - midR) * tp;
          g = midG + (outG - midG) * tp;
          b = midB + (outB - midB) * tp;
          baseAlpha = 0.34 * (1 - 0.3 * tp);
        }

        const alpha = Math.max(0, Math.min(0.7, baseAlpha * edgeFade * billow * ridge));
        if (alpha <= 0.004) continue;

        const idx = (rowOffset + px) * 4;
        data[idx] = Math.round(r);
        data[idx + 1] = Math.round(g);
        data[idx + 2] = Math.round(b);
        data[idx + 3] = Math.round(alpha * 255);
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }

  const coreFraction = (cluster.baseRadius * 0.42) / cluster.maxReach;
  const coreRadiusPx = Math.round((Math.min(worldWidth, worldHeight) / 2) * coreFraction);

  const built: CachedCloudStamp = {
    dataUrl: canvas.toDataURL('image/png'),
    worldLeft,
    worldTop,
    worldWidth,
    worldHeight,
    coreRadiusPx
  };

  cloudStampCache.set(cacheKey, built);
  return built;
};

export const AnomalyCloudsOverlay = React.memo<AnomalyCloudsOverlayProps>(({
  cameraLatLng,
  cameraWorld,
  containerSize,
  playerCoords,
  cycleId,
  liveRadarRadius,
  pelengBonusMeters,
  zoom
}) => {
  // Округляємо камеру до ~250м для пошуку сусідніх кластерів, щоб не перебирати список на кожен піксель свайпу
  const coarseCamLat = Math.round(cameraLatLng.lat * 400) / 400;
  const coarseCamLng = Math.round(cameraLatLng.lng * 400) / 400;

  const nearbyStamps = useMemo(() => {
    const nowForCycle = cycleId * 7 * 3600 * 1000 + 1000;
    const clusters = getNearbyMacroAnomalyClusters(coarseCamLat, coarseCamLng, nowForCycle);
    return clusters.map((cluster) => ({
      cluster,
      stamp: bakeCloudStamp(cluster, zoom)
    }));
  }, [coarseCamLat, coarseCamLng, cycleId, zoom]);

  const halfW = containerSize.width / 2;
  const halfH = containerSize.height / 2;
  const maxDetectMeters = liveRadarRadius + pelengBonusMeters;

  return (
    <div className="absolute inset-0 pointer-events-none z-[12] overflow-hidden">
      {nearbyStamps.map(({ cluster, stamp }) => {
        const left = Math.round(stamp.worldLeft - cameraWorld.x + halfW);
        const top = Math.round(stamp.worldTop - cameraWorld.y + halfH);
        const w = Math.round(stamp.worldWidth);
        const h = Math.round(stamp.worldHeight);

        // Відсікання хмар за межами видимого вікна мапи
        if (
          left + w < -80 ||
          left > containerSize.width + 80 ||
          top + h < -80 ||
          top > containerSize.height + 80
        ) {
          return null;
        }

        const centerScreenX = left + Math.round(w / 2);
        const centerScreenY = top + Math.round(h / 2);

        const distToCenterMeters = Math.round(
          calculateHaversineDistanceMeters(
            playerCoords.lat,
            playerCoords.lng,
            cluster.centerLat,
            cluster.centerLng
          )
        );
        const showSensorTag = pelengBonusMeters > 0 && distToCenterMeters <= maxDetectMeters;
        const meta = ANOMALY_PROFILE_META[cluster.profile];

        return (
          <React.Fragment key={cluster.clusterId}>
            {/* Основна текстура аномальної хмари поверх туману війни та відкритих локацій */}
            <img
              src={stamp.dataUrl}
              alt=""
              draggable={false}
              className="absolute left-0 top-0 max-w-none select-none pointer-events-none"
              style={{
                width: w,
                height: h,
                transform: `translate3d(${left}px, ${top}px, 0)`,
                willChange: 'transform'
              }}
            />

            {/* Повільне пульсуюче світіння червоного епіцентру всередині хмари */}
            <div
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                width: stamp.coreRadiusPx * 2,
                height: stamp.coreRadiusPx * 2,
                transform: `translate3d(${centerScreenX - stamp.coreRadiusPx}px, ${
                  centerScreenY - stamp.coreRadiusPx
                }px, 0)`,
                background:
                  'radial-gradient(circle, rgba(239, 36, 48, 0.32) 0%, rgba(220, 38, 38, 0.12) 52%, transparent 76%)'
              }}
              className="rounded-full animate-pulse pointer-events-none"
            />

            {/* Тактична мітка спектра хмари (лише якщо в рюкзаку працює Дозиметр або Детектор «Ведмідь») */}
            {showSensorTag && (
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  transform: `translate3d(${centerScreenX}px, ${centerScreenY}px, 0) translate(-50%, -50%)`
                }}
                className="px-1.5 py-0.5 rounded bg-[#14070a]/85 border border-rose-500/70 text-[8px] font-mono font-bold text-rose-200 whitespace-nowrap shadow pointer-events-none"
              >
                ЕПІЦЕНТР: {meta.label.toUpperCase()}
              </div>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
});
