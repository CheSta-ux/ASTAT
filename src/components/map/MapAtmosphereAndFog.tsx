import React, { useEffect, useMemo, useRef } from 'react';
import type { WorldEnvironment } from '../../types/game';
import { FOG_OVERFLOW, latLngToWorldPixel } from './mapHelpers';

interface MapAtmosphereAndFogProps {
  environment?: WorldEnvironment;
  containerSize: { width: number; height: number };
  cameraWorld: { x: number; y: number };
  campScreen: { x: number; y: number } | null;
  /** Стабільний центр радара поточного сектора (не смикає Canvas під час анімації маршу) */
  radarCenterScreen: { x: number; y: number };
  /** Жива екранна позиція маркера гравця для GPU-променя сканера */
  playerScreen: { x: number; y: number };
  exploredSectors: string[];
  liveRadarRadius: number;
  zoom: number;
}

const createRadialStamp = (
  radius: number,
  innerRadius: number,
  stops: Array<[number, string]>
): HTMLCanvasElement => {
  const size = Math.ceil(radius * 2);
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  if (octx) {
    const grad = octx.createRadialGradient(radius, radius, innerRadius, radius, radius, radius);
    for (const [offset, color] of stops) {
      grad.addColorStop(offset, color);
    }
    octx.fillStyle = grad;
    octx.beginPath();
    octx.arc(radius, radius, radius, 0, Math.PI * 2);
    octx.fill();
  }
  return off;
};

export const MapAtmosphereAndFog = React.memo<MapAtmosphereAndFogProps>(({
  environment,
  containerSize,
  cameraWorld,
  campScreen,
  radarCenterScreen,
  playerScreen,
  exploredSectors,
  liveRadarRadius,
  zoom
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const exploredWorldPoints = useMemo(() => {
    const pts: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < exploredSectors.length; i++) {
      const parts = exploredSectors[i].split('-');
      if (parts.length >= 2) {
        const sLat = parseFloat(parts[0]);
        const sLng = parseFloat(parts[1]);
        if (!Number.isNaN(sLat) && !Number.isNaN(sLng)) {
          pts.push(latLngToWorldPixel(sLat, sLng, zoom));
        }
      }
    }
    return pts;
  }, [exploredSectors, zoom]);

  const exploredStamp = useMemo(
    () =>
      createRadialStamp(75, 10, [
        [0, 'rgba(0,0,0,0.7)'],
        [1, 'rgba(0,0,0,0)']
      ]),
    []
  );

  const campStamp = useMemo(
    () =>
      createRadialStamp(100, 15, [
        [0, 'rgba(0,0,0,0.85)'],
        [1, 'rgba(0,0,0,0)']
      ]),
    []
  );

  const liveRadarStamp = useMemo(
    () =>
      createRadialStamp(liveRadarRadius, Math.round(liveRadarRadius * 0.28), [
        [0, 'rgba(0,0,0,1)'],
        [0.7, 'rgba(0,0,0,0.95)'],
        [1, 'rgba(0,0,0,0)']
      ]),
    [liveRadarRadius]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = Math.max(1, Math.round(containerSize.width + FOG_OVERFLOW * 2));
    const h = Math.max(1, Math.round(containerSize.height + FOG_OVERFLOW * 2));

    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#030704';
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'destination-out';

    const offsetX = -cameraWorld.x + containerSize.width / 2 + FOG_OVERFLOW;
    const offsetY = -cameraWorld.y + containerSize.height / 2 + FOG_OVERFLOW;

    for (let i = 0; i < exploredWorldPoints.length; i++) {
      const pt = exploredWorldPoints[i];
      const sx = pt.x + offsetX;
      const sy = pt.y + offsetY;

      if (sx > -75 && sx < w + 75 && sy > -75 && sy < h + 75) {
        ctx.drawImage(exploredStamp, Math.round(sx - 75), Math.round(sy - 75));
      }
    }

    if (campScreen) {
      const campSx = campScreen.x + FOG_OVERFLOW;
      const campSy = campScreen.y + FOG_OVERFLOW;
      if (campSx > -100 && campSx < w + 100 && campSy > -100 && campSy < h + 100) {
        ctx.drawImage(campStamp, Math.round(campSx - 100), Math.round(campSy - 100));
      }
    }

    const rSx = radarCenterScreen.x + FOG_OVERFLOW;
    const rSy = radarCenterScreen.y + FOG_OVERFLOW;
    ctx.drawImage(
      liveRadarStamp,
      Math.round(rSx - liveRadarRadius),
      Math.round(rSy - liveRadarRadius)
    );

    ctx.globalCompositeOperation = 'source-over';
  }, [
    containerSize.width,
    containerSize.height,
    cameraWorld.x,
    cameraWorld.y,
    campScreen?.x,
    campScreen?.y,
    radarCenterScreen.x,
    radarCenterScreen.y,
    exploredWorldPoints,
    exploredStamp,
    campStamp,
    liveRadarStamp,
    liveRadarRadius
  ]);

  return (
    <>
      {environment && (
        <div className="absolute inset-0 pointer-events-none z-[5] overflow-hidden">
          {environment.dayPhase === 'night' && (
            <div className="absolute inset-0 bg-[#030b14]/45" />
          )}
          {(environment.dayPhase === 'dawn' || environment.dayPhase === 'dusk') && (
            <div className="absolute inset-0 bg-amber-950/20" />
          )}
          {environment.weatherCategory === 'fog' && (
            <div className="absolute inset-0 bg-slate-300/10" />
          )}
          {(environment.weatherCategory === 'rain' || environment.weatherCategory === 'storm') && (
            <div
              className="absolute inset-0 opacity-35"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(108deg, transparent 0px, transparent 14px, rgba(125, 211, 252, 0.35) 15px, transparent 16px)'
              }}
            />
          )}
          {environment.weatherCategory === 'snow' && (
            <div
              className="absolute inset-0 opacity-40"
              style={{
                backgroundImage:
                  'radial-gradient(circle, rgba(240, 249, 255, 0.75) 1px, transparent 1.5px)',
                backgroundSize: '28px 28px'
              }}
            />
          )}
        </div>
      )}

      <canvas
        ref={canvasRef}
        style={{
          position: 'absolute',
          left: -FOG_OVERFLOW,
          top: -FOG_OVERFLOW,
          width: containerSize.width + FOG_OVERFLOW * 2,
          height: containerSize.height + FOG_OVERFLOW * 2
        }}
        className="pointer-events-none z-10 opacity-95"
      />

      {/* Обертовий промінь сканера на чистому GPU-шарі */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: liveRadarRadius * 2,
          height: liveRadarRadius * 2,
          transform: `translate3d(${Math.round(playerScreen.x - liveRadarRadius)}px, ${Math.round(
            playerScreen.y - liveRadarRadius
          )}px, 0)`,
          willChange: 'transform'
        }}
        className="pointer-events-none z-[11]"
      >
        <div
          style={{
            background:
              'conic-gradient(from 0deg, rgba(52, 211, 153, 0.15) 0deg, rgba(52, 211, 153, 0.03) 42deg, transparent 75deg)'
          }}
          className="w-full h-full rounded-full border border-emerald-500/20 animate-[spin_9s_linear_infinite]"
        />
      </div>
    </>
  );
});