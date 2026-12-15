import React, { useMemo } from 'react';
import {
  ANOMALY_CLOUD_PALETTES,
  evaluateClusterPoint,
  getVisibleAnomalyClusters,
  stableAnomalyGridToGeo,
  type MacroAnomalyCluster
} from '../../utils/anomalyEngine';
import { latLngToWorldPixel } from './mapHelpers';

interface AnomalyCloudOverlayProps {
  cameraLatLng: { lat: number; lng: number };
  cameraWorld: { x: number; y: number };
  containerSize: { width: number; height: number };
  cycleId: number;
  zoom: number;
}

interface CachedCloudTexture {
  dataUrl: string;
  worldLeft: number;
  worldTop: number;
  worldWidth: number;
  worldHeight: number;
  coreWorldX: number;
  coreWorldY: number;
  coreRadiusPx: number;
}

const TEXTURE_RESOLUTION = 148;
const MAX_CACHE_ENTRIES = 24;
const cloudTextureCache = new Map<string, CachedCloudTexture>();

const smoothstep = (edge0: number, edge1: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

const getOrBuildCloudTexture = (
  cluster: MacroAnomalyCluster,
  zoom: number
): CachedCloudTexture | null => {
  const cacheKey = `${cluster.clusterId}_z${zoom}_b${cluster.bandGy}`;
  const existing = cloudTextureCache.get(cacheKey);
  if (existing) return existing;

  if (typeof document === 'undefined') return null;

  if (cloudTextureCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = cloudTextureCache.keys().next().value;
    if (firstKey) cloudTextureCache.delete(firstKey);
  }

  const topWestGeo = stableAnomalyGridToGeo(cluster.minGx, cluster.maxGy, cluster.bandGy);
  const botEastGeo = stableAnomalyGridToGeo(cluster.maxGx, cluster.minGy, cluster.bandGy);
  const coreGeo = stableAnomalyGridToGeo(cluster.coreCenterGx, cluster.coreCenterGy, cluster.bandGy);

  const topLeftWorld = latLngToWorldPixel(topWestGeo.lat, topWestGeo.lng, zoom);
  const botRightWorld = latLngToWorldPixel(botEastGeo.lat, botEastGeo.lng, zoom);
  const coreWorld = latLngToWorldPixel(coreGeo.lat, coreGeo.lng, zoom);

  const worldWidth = Math.max(32, botRightWorld.x - topLeftWorld.x);
  const worldHeight = Math.max(32, botRightWorld.y - topLeftWorld.y);
  const pxPerSector = worldWidth / Math.max(1, cluster.maxGx - cluster.minGx);

  const size = TEXTURE_RESOLUTION;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const ctx = off.getContext('2d');
  if (!ctx) return null;

  const imgData = ctx.createImageData(size, size);
  const data = imgData.data;
  const palette = ANOMALY_CLOUD_PALETTES[cluster.profile];
  const [outR, outG, outB] = palette.outerRgb;
  const [inR, inG, inB] = palette.innerRgb;

  const spanGx = cluster.maxGx - cluster.minGx;
  const spanGy = cluster.maxGy - cluster.minGy;

  for (let py = 0; py < size; py++) {
    const v = (py + 0.5) / size;
    const gy = cluster.maxGy - v * spanGy;

    for (let px = 0; px < size; px++) {
      const u = (px + 0.5) / size;
      const gx = cluster.minGx + u * spanGx;

      const { totalDensity, coreDensity, turbulence } = evaluateClusterPoint(cluster, gx, gy);
      if (totalDensity <= 0.09 && coreDensity <= 0.12) {
        continue;
      }

      const plumeT = smoothstep(0.1, 0.74, totalDensity);
      const wispT = Math.max(0, Math.min(1, (turbulence - 0.74) / 0.56));
      const mixT = Math.min(1, plumeT * 0.72 + wispT * 0.28);

      let r = outR + (inR - outR) * mixT;
      let g = outG + (inG - outG) * mixT;
      let b = outB + (inB - outB) * mixT;

      const edgeAlpha = smoothstep(0.09, 0.26, totalDensity) * 0.21;
      const bodyAlpha = smoothstep(0.25, 0.96, totalDensity) * 0.2;
      let alpha = edgeAlpha + bodyAlpha;

      // Багряно-червоний епіцентр усередині хмари
      if (coreDensity > 0.44) {
        const redBlend = smoothstep(0.44, 0.95, coreDensity);
        const hotHeart = smoothstep(0.94, 1.55, coreDensity);

        const redR = 226 + (255 - 226) * hotHeart;
        const redG = 26 + (76 - 26) * hotHeart;
        const redB = 32 + (72 - 32) * hotHeart;

        r = r + (redR - r) * redBlend;
        g = g + (redG - g) * redBlend;
        b = b + (redB - b) * redBlend;

        alpha = Math.max(alpha, 0.25 + redBlend * 0.23 + hotHeart * 0.11);
      }

      const idx = (py * size + px) * 4;
      data[idx] = Math.round(r);
      data[idx + 1] = Math.round(g);
      data[idx + 2] = Math.round(b);
      data[idx + 3] = Math.round(Math.min(1, alpha) * 255);
    }
  }

  ctx.putImageData(imgData, 0, 0);

  const built: CachedCloudTexture = {
    dataUrl: off.toDataURL('image/png'),
    worldLeft: topLeftWorld.x,
    worldTop: topLeftWorld.y,
    worldWidth,
    worldHeight,
    coreWorldX: coreWorld.x,
    coreWorldY: coreWorld.y,
    coreRadiusPx: Math.round(pxPerSector * 2.1)
  };

  cloudTextureCache.set(cacheKey, built);
  return built;
};

export const AnomalyCloudOverlay = React.memo<AnomalyCloudOverlayProps>(({
  cameraLatLng,
  cameraWorld,
  containerSize,
  cycleId,
  zoom
}) => {
  const coarseLat = Math.round(cameraLatLng.lat * 400) / 400;
  const coarseLng = Math.round(cameraLatLng.lng * 400) / 400;

  const halfSpanSectorsX = Math.ceil(containerSize.width / 90);
  const halfSpanSectorsY = Math.ceil(containerSize.height / 90);

  const visibleClusters = useMemo(
    () =>
      getVisibleAnomalyClusters(
        coarseLat,
        coarseLng,
        halfSpanSectorsX,
        halfSpanSectorsY,
        cycleId
      ),
    [coarseLat, coarseLng, halfSpanSectorsX, halfSpanSectorsY, cycleId]
  );

  const textures = useMemo(() => {
    const list: Array<{ id: string; tex: CachedCloudTexture }> = [];
    for (let i = 0; i < visibleClusters.length; i++) {
      const c = visibleClusters[i];
      const tex = getOrBuildCloudTexture(c, zoom);
      if (tex) {
        list.push({ id: c.clusterId, tex });
      }
    }
    return list;
  }, [visibleClusters, zoom]);

  const halfW = containerSize.width / 2;
  const halfH = containerSize.height / 2;

  return (
    <div className="absolute inset-0 pointer-events-none z-[14] overflow-hidden">
      {textures.map(({ id, tex }) => {
        const screenLeft = Math.round(tex.worldLeft - cameraWorld.x + halfW);
        const screenTop = Math.round(tex.worldTop - cameraWorld.y + halfH);

        if (
          screenLeft > containerSize.width + 80 ||
          screenLeft + tex.worldWidth < -80 ||
          screenTop > containerSize.height + 80 ||
          screenTop + tex.worldHeight < -80
        ) {
          return null;
        }

        const coreScreenX = Math.round(tex.coreWorldX - cameraWorld.x + halfW);
        const coreScreenY = Math.round(tex.coreWorldY - cameraWorld.y + halfH);

        return (
          <React.Fragment key={id}>
            <img
              src={tex.dataUrl}
              alt=""
              decoding="async"
              draggable={false}
              className="absolute left-0 top-0 max-w-none pointer-events-none select-none"
              style={{
                width: Math.round(tex.worldWidth),
                height: Math.round(tex.worldHeight),
                transform: `translate3d(${screenLeft}px, ${screenTop}px, 0)`,
                willChange: 'transform'
              }}
            />

            <div
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                width: tex.coreRadiusPx * 2,
                height: tex.coreRadiusPx * 2,
                transform: `translate3d(${coreScreenX - tex.coreRadiusPx}px, ${
                  coreScreenY - tex.coreRadiusPx
                }px, 0)`,
                background:
                  'radial-gradient(circle, rgba(255, 68, 68, 0.24) 0%, rgba(220, 38, 38, 0.08) 52%, transparent 76%)',
                willChange: 'transform'
              }}
              className="rounded-full animate-[pulse_4s_ease-in-out_infinite]"
            />
          </React.Fragment>
        );
      })}
    </div>
  );
});