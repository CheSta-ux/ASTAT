import { useState, useEffect, useMemo, useRef } from 'react';
import type {
  Coordinates,
  ExpeditionState,
  InventoryItem,
  PlayerStats,
  WorldEnvironment
} from '../types/game';
import {
  calculateHaversineDistanceMeters,
  offsetGeoBySectors,
  calculateRealisticTravelTime,
  parseSectorKey
} from '../utils/coordinates';
import { getAnomalyCycleInfo } from '../utils/anomalyEngine';
import { computeActiveLoadout } from '../utils/equipmentSystem';
import { createSectorData } from '../utils/sectorGenerator';
import {
  getSectorSearchStatus,
  type SectorSearchRecord
} from '../utils/sectorCooldownManager';
import {
  detectGridWater,
  getCachedSectorTerrain,
  type SectorTerrainData
} from '../utils/waterDetectorService';
import {
  latLngToWorldPixel,
  worldPixelToLatLng,
  type TargetSelection
} from '../components/map/mapHelpers';

const TILE_SUBDOMAINS = ['a', 'b', 'c'] as const;

interface UseMapGridAndCameraProps {
  coords: Coordinates;
  campCoords: Coordinates | null;
  player: PlayerStats;
  inventory?: InventoryItem[];
  expedition: ExpeditionState | null;
  selectedTarget: TargetSelection | null;
  sectorSearches: Record<string, SectorSearchRecord>;
  exploredSectors: string[];
  environment?: WorldEnvironment;
  zoom?: number;
}

export function useMapGridAndCamera({
  coords,
  campCoords,
  player,
  inventory = [],
  expedition,
  selectedTarget,
  sectorSearches,
  exploredSectors,
  environment,
  zoom = 16
}: UseMapGridAndCameraProps) {
  const [radarMap, setRadarMap] = useState<Record<string, SectorTerrainData>>({});
  const terrainCacheRef = useRef<Record<string, SectorTerrainData>>({});
  const attemptedTerrainKeysRef = useRef<Set<string>>(new Set());

  const [panPx, setPanPx] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const panPxRef = useRef(panPx);
  panPxRef.current = panPx;

  const rafPanIdRef = useRef<number | null>(null);
  const pendingPanRef = useRef<{ x: number; y: number } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const prevCoordsRef = useRef<{ lat: number; lng: number } | null>(null);
  const [arrivalPulse, setArrivalPulse] = useState(false);

  useEffect(() => {
    return () => {
      if (rafPanIdRef.current !== null) {
        cancelAnimationFrame(rafPanIdRef.current);
      }
    };
  }, []);

  // Компенсація зсуву coords після завершення маршу
  useEffect(() => {
    const prev = prevCoordsRef.current;
    prevCoordsRef.current = { lat: coords.lat, lng: coords.lng };
    if (!prev) return;

    const movedMeters = calculateHaversineDistanceMeters(prev.lat, prev.lng, coords.lat, coords.lng);
    if (movedMeters < 10) return;

    if (movedMeters > 5000) {
      setPanPx({ x: 0, y: 0 });
      return;
    }

    const prevWorld = latLngToWorldPixel(prev.lat, prev.lng, zoom);
    const nextWorld = latLngToWorldPixel(coords.lat, coords.lng, zoom);
    const curPan = panPxRef.current;

    setPanPx({
      x: Math.round(curPan.x + (nextWorld.x - prevWorld.x)),
      y: Math.round(curPan.y + (nextWorld.y - prevWorld.y))
    });
    setArrivalPulse(true);

    const pulseTimer = setTimeout(() => setArrivalPulse(false), 1200);
    return () => clearTimeout(pulseTimer);
  }, [coords.lat, coords.lng, zoom]);

  const [containerSize, setContainerSize] = useState({ width: 700, height: 600 });
  const isDraggingRef = useRef(false);
  const startPosRef = useRef({ x: 0, y: 0 });
  const startPanRef = useRef({ x: 0, y: 0 });
  const hasMovedRef = useRef(false);

  // Розумний таймер кулдаунів і 7-годинного циклу макро-аномалій
  const [currentTime, setCurrentTime] = useState(Date.now());
  const anomalyCycle = useMemo(() => getAnomalyCycleInfo(currentTime), [currentTime]);
  const loadout = useMemo(() => computeActiveLoadout(inventory), [inventory]);

  const needsFastCooldownTick = useMemo(() => {
    if (anomalyCycle.remainingMs < 3600 * 1000) return true;
    const cur = getSectorSearchStatus(coords.lat, coords.lng, sectorSearches);
    if (cur.isDepleted) return true;
    if (selectedTarget) {
      const sel = getSectorSearchStatus(selectedTarget.lat, selectedTarget.lng, sectorSearches);
      if (sel.isDepleted) return true;
    }
    return false;
  }, [coords.lat, coords.lng, selectedTarget?.lat, selectedTarget?.lng, sectorSearches, anomalyCycle.remainingMs]);

  useEffect(() => {
    const intervalMs = needsFastCooldownTick ? 1000 : 20000;
    const timer = setInterval(() => setCurrentTime(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [needsFastCooldownTick]);

  // Плавний прогрес (0..1) лише для маркера маршруту без перерахунку сітки секторів
  const [smoothTransitRatio, setSmoothTransitRatio] = useState(0);
  useEffect(() => {
    if (!expedition) {
      setSmoothTransitRatio(0);
      return;
    }

    const totalMs = Math.max(1000, (expedition.totalDuration || 1) * 1000);
    const endsAt = expedition.endsAt || Date.now() + expedition.remaining * 1000;

    const updateRatio = () => {
      const remainingMs = Math.max(0, endsAt - Date.now());
      const ratio = Math.min(1, Math.max(0, 1 - remainingMs / totalMs));
      setSmoothTransitRatio((prev) => (Math.abs(prev - ratio) > 0.004 ? ratio : prev));
    };

    updateRatio();
    const intervalId = setInterval(updateRatio, 80);
    return () => clearInterval(intervalId);
  }, [expedition?.endsAt, expedition?.totalDuration]);

  useEffect(() => {
    if (!containerRef.current) return;
    const updateSize = () => {
      if (containerRef.current) {
        const nextW = containerRef.current.clientWidth || 700;
        const nextH = containerRef.current.clientHeight || 600;
        setContainerSize((prev) =>
          prev.width === nextW && prev.height === nextH ? prev : { width: nextW, height: nextH }
        );
      }
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const expeditionTargetCoords = useMemo(() => {
    if (!expedition) return null;
    return (
      expedition.targetCoords || {
        lat: expedition.targetY / 1000,
        lng: expedition.targetX / 1000
      }
    );
  }, [expedition]);

  const startWorld = useMemo(() => latLngToWorldPixel(coords.lat, coords.lng, zoom), [coords.lat, coords.lng, zoom]);

  const destWorld = useMemo(
    () =>
      expeditionTargetCoords
        ? latLngToWorldPixel(expeditionTargetCoords.lat, expeditionTargetCoords.lng, zoom)
        : null,
    [expeditionTargetCoords?.lat, expeditionTargetCoords?.lng, zoom]
  );

  const campWorld = useMemo(
    () => (campCoords ? latLngToWorldPixel(campCoords.lat, campCoords.lng, zoom) : null),
    [campCoords?.lat, campCoords?.lng, zoom]
  );

  const cameraWorld = useMemo(
    () => ({
      x: startWorld.x - panPx.x,
      y: startWorld.y - panPx.y
    }),
    [startWorld.x, startWorld.y, panPx.x, panPx.y]
  );

  const cameraLatLng = useMemo(
    () => worldPixelToLatLng(cameraWorld.x, cameraWorld.y, zoom),
    [cameraWorld.x, cameraWorld.y, zoom]
  );

  const playerScreen = useMemo(() => {
    const halfW = containerSize.width / 2;
    const halfH = containerSize.height / 2;

    if (expedition && destWorld) {
      const interpX = startWorld.x + (destWorld.x - startWorld.x) * smoothTransitRatio;
      const interpY = startWorld.y + (destWorld.y - startWorld.y) * smoothTransitRatio;
      return {
        x: interpX - cameraWorld.x + halfW,
        y: interpY - cameraWorld.y + halfH
      };
    }

    return {
      x: startWorld.x - cameraWorld.x + halfW,
      y: startWorld.y - cameraWorld.y + halfH
    };
  }, [
    Boolean(expedition),
    destWorld,
    startWorld.x,
    startWorld.y,
    smoothTransitRatio,
    cameraWorld.x,
    cameraWorld.y,
    containerSize.width,
    containerSize.height
  ]);

  const transitRouteScreens = useMemo(() => {
    if (!expedition || !destWorld) return null;
    const halfW = containerSize.width / 2;
    const halfH = containerSize.height / 2;
    return {
      start: {
        x: startWorld.x - cameraWorld.x + halfW,
        y: startWorld.y - cameraWorld.y + halfH
      },
      current: playerScreen,
      dest: {
        x: destWorld.x - cameraWorld.x + halfW,
        y: destWorld.y - cameraWorld.y + halfH
      }
    };
  }, [
    Boolean(expedition),
    destWorld,
    startWorld.x,
    startWorld.y,
    playerScreen,
    cameraWorld.x,
    cameraWorld.y,
    containerSize.width,
    containerSize.height
  ]);

  const campScreen = useMemo(
    () =>
      campWorld
        ? {
            x: campWorld.x - cameraWorld.x + containerSize.width / 2,
            y: campWorld.y - cameraWorld.y + containerSize.height / 2
          }
        : null,
    [campWorld, cameraWorld.x, cameraWorld.y, containerSize.width, containerSize.height]
  );

  const distanceToCampMeters = useMemo(
    () =>
      campCoords
        ? Math.round(calculateHaversineDistanceMeters(coords.lat, coords.lng, campCoords.lat, campCoords.lng))
        : null,
    [coords.lat, coords.lng, campCoords]
  );

  const isAtCamp = !expedition && distanceToCampMeters !== null && distanceToCampMeters < 50;
  const liveRadarRadius = environment?.radarRadiusMeters ?? 165;
  const pelengBonusMeters = loadout.anomalyDetectRangeBonus;

  const effectiveSpeedKmh = useMemo(() => {
    let speed = 9.0;
    if (player.specialization === 'scout') speed *= 1.25;
    if (player.conditions.includes('bleeding')) speed *= 0.5;
    if (environment?.speedMultiplier) speed *= environment.speedMultiplier;
    return speed.toFixed(1);
  }, [player.specialization, player.conditions, environment?.speedMultiplier]);

  const relocateCampCost = player.specialization === 'engineer' ? 50 : 100;

  const visibleTiles = useMemo(() => {
    const halfW = containerSize.width / 2;
    const halfH = containerSize.height / 2;
    const margin = 96;

    const minTileX = Math.floor((cameraWorld.x - halfW - margin) / 256);
    const maxTileX = Math.floor((cameraWorld.x + halfW + margin) / 256);
    const minTileY = Math.floor((cameraWorld.y - halfH - margin) / 256);
    const maxTileY = Math.floor((cameraWorld.y + halfH + margin) / 256);

    const tiles = [];
    for (let ty = minTileY; ty <= maxTileY; ty++) {
      for (let tx = minTileX; tx <= maxTileX; tx++) {
        tiles.push({
          x: tx,
          y: ty,
          sub: TILE_SUBDOMAINS[Math.abs(tx + ty) % 3],
          left: Math.round(tx * 256 - cameraWorld.x + halfW),
          top: Math.round(ty * 256 - cameraWorld.y + halfH),
          key: `${zoom}-${tx}-${ty}`
        });
      }
    }
    return tiles;
  }, [cameraWorld.x, cameraWorld.y, containerSize.width, containerSize.height, zoom]);

  const gridOrigin = campCoords || coords;

  const gridStep = useMemo(() => {
    const stepN = offsetGeoBySectors(gridOrigin.lat, gridOrigin.lng, 0, 1);
    const stepE = offsetGeoBySectors(gridOrigin.lat, gridOrigin.lng, 1, 0);
    return {
      dLat: stepN.lat - gridOrigin.lat,
      dLng: stepE.lng - gridOrigin.lng
    };
  }, [gridOrigin.lat, gridOrigin.lng]);

  const cameraGridCenter = useMemo(() => {
    if (!gridStep.dLat || !gridStep.dLng) return { gx: 0, gy: 0 };
    return {
      gx: Math.round((cameraLatLng.lng - gridOrigin.lng) / gridStep.dLng),
      gy: Math.round((cameraLatLng.lat - gridOrigin.lat) / gridStep.dLat)
    };
  }, [cameraLatLng.lat, cameraLatLng.lng, gridOrigin.lat, gridOrigin.lng, gridStep]);

  const sectorList = useMemo(() => {
    const map = new Map<string, { lat: number; lng: number; key: string }>();

    const radX = 6;
    const radY = 5;
    for (let dy = cameraGridCenter.gy + radY; dy >= cameraGridCenter.gy - radY; dy--) {
      for (let dx = cameraGridCenter.gx - radX; dx <= cameraGridCenter.gx + radX; dx++) {
        const geo = offsetGeoBySectors(gridOrigin.lat, gridOrigin.lng, dx, dy);
        const sLat = Number(geo.lat.toFixed(5));
        const sLng = Number(geo.lng.toFixed(5));
        const key = `${sLat.toFixed(5)}-${sLng.toFixed(5)}`;
        map.set(key, { lat: sLat, lng: sLng, key });
      }
    }

    const centerGeo = offsetGeoBySectors(gridOrigin.lat, gridOrigin.lng, cameraGridCenter.gx, cameraGridCenter.gy);

    for (let i = 0; i < exploredSectors.length; i++) {
      const key = exploredSectors[i];
      if (map.has(key)) continue;
      const parsed = parseSectorKey(key);
      if (
        parsed &&
        Math.abs(parsed.lat - centerGeo.lat) < 0.02 &&
        Math.abs(parsed.lng - centerGeo.lng) < 0.032
      ) {
        map.set(key, { lat: parsed.lat, lng: parsed.lng, key });
      }
    }

    if (selectedTarget) {
      const stKey = `${selectedTarget.lat.toFixed(5)}-${selectedTarget.lng.toFixed(5)}`;
      if (!map.has(stKey)) {
        map.set(stKey, { lat: selectedTarget.lat, lng: selectedTarget.lng, key: stKey });
      }
    }

    if (expeditionTargetCoords) {
      const expKey = `${expeditionTargetCoords.lat.toFixed(5)}-${expeditionTargetCoords.lng.toFixed(5)}`;
      if (!map.has(expKey)) {
        map.set(expKey, { lat: expeditionTargetCoords.lat, lng: expeditionTargetCoords.lng, key: expKey });
      }
    }

    const pKey = `${coords.lat.toFixed(5)}-${coords.lng.toFixed(5)}`;
    if (!map.has(pKey)) {
      map.set(pKey, { lat: Number(coords.lat.toFixed(5)), lng: Number(coords.lng.toFixed(5)), key: pKey });
    }

    if (campCoords) {
      const cKey = `${campCoords.lat.toFixed(5)}-${campCoords.lng.toFixed(5)}`;
      if (!map.has(cKey)) {
        map.set(cKey, { lat: Number(campCoords.lat.toFixed(5)), lng: Number(campCoords.lng.toFixed(5)), key: cKey });
      }
    }

    return Array.from(map.values());
  }, [
    cameraGridCenter.gx,
    cameraGridCenter.gy,
    gridOrigin.lat,
    gridOrigin.lng,
    campCoords,
    exploredSectors,
    coords.lat,
    coords.lng,
    selectedTarget?.lat,
    selectedTarget?.lng,
    expeditionTargetCoords?.lat,
    expeditionTargetCoords?.lng
  ]);

  const exploredSet = useMemo(() => new Set(exploredSectors), [exploredSectors]);

  useEffect(() => {
    let isMounted = true;
    const missing = sectorList.filter((s) => {
      if (terrainCacheRef.current[s.key] || attemptedTerrainKeysRef.current.has(s.key)) return false;
      const cached = getCachedSectorTerrain(s.lat, s.lng);
      if (cached) {
        terrainCacheRef.current[s.key] = cached;
        return false;
      }
      const dist = calculateHaversineDistanceMeters(coords.lat, coords.lng, s.lat, s.lng);
      return dist <= 320 || exploredSet.has(s.key);
    });

    if (missing.length === 0) return;

    const timer = setTimeout(() => {
      const batchToQuery = missing.slice(0, 60);
      batchToQuery.forEach((s) => attemptedTerrainKeysRef.current.add(s.key));

      detectGridWater(batchToQuery)
        .then((results: Record<string, SectorTerrainData>) => {
          if (isMounted && results && Object.keys(results).length > 0) {
            terrainCacheRef.current = { ...terrainCacheRef.current, ...results };
            setRadarMap((prev) => ({ ...prev, ...results }));
          }
        })
        .catch(() => {});
    }, 180);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [sectorList, coords.lat, coords.lng, exploredSet]);

  // ЕТАП 1: Важка геометрія, макро-аномалії та пеленг дозиметром/детектором «Ведмідь»
  const isMarching = Boolean(expedition);
  const baseSectors = useMemo(() => {
    return sectorList.map((sec) => {
      const distFromPlayer = calculateHaversineDistanceMeters(coords.lat, coords.lng, sec.lat, sec.lng);
      const distFromCamp = campCoords
        ? calculateHaversineDistanceMeters(sec.lat, sec.lng, campCoords.lat, campCoords.lng)
        : Infinity;
      const isCampSector = distFromCamp < 45;
      const isCurrentPlayerPos = !isMarching && distFromPlayer < 45;

      const rawClass =
        terrainCacheRef.current[sec.key] || radarMap[sec.key] || getCachedSectorTerrain(sec.lat, sec.lng);
      const isActuallyDeepWater = Boolean(rawClass?.isWater && rawClass?.biome === 'water' && !rawClass?.isCoast);
      const isBlockedWater = isActuallyDeepWater && !isCurrentPlayerPos && !isCampSector && distFromPlayer > 200;

      const sectorData = createSectorData(
        sec.lat,
        sec.lng,
        isBlockedWater,
        false,
        isCampSector,
        isBlockedWater ? 'water' : rawClass?.biome,
        { nowMs: currentTime }
      );

      const isLiveRadar = distFromPlayer <= liveRadarRadius;
      const isEverExplored = exploredSet.has(sec.key) || isCurrentPlayerPos || isCampSector;
      const isPelengAnomaly =
        sectorData.biomeType === 'anomaly' &&
        pelengBonusMeters > 0 &&
        distFromPlayer <= liveRadarRadius + pelengBonusMeters;

      const isFog = !isLiveRadar && !isEverExplored && !isPelengAnomaly;
      const isPelengOnly = isPelengAnomaly && !isLiveRadar && !isEverExplored;

      const searchState = isFog
        ? { searchesLeft: 4, cooldownRemainingMs: 0, isDepleted: false }
        : getSectorSearchStatus(sec.lat, sec.lng, sectorSearches, currentTime);

      const isExpeditionDestination = Boolean(
        expeditionTargetCoords &&
          calculateHaversineDistanceMeters(sec.lat, sec.lng, expeditionTargetCoords.lat, expeditionTargetCoords.lng) < 45
      );

      const secWorld = latLngToWorldPixel(sec.lat, sec.lng, zoom);

      return {
        ...sec,
        worldX: secWorld.x,
        worldY: secWorld.y,
        data: sectorData,
        isBlockedWater,
        isScanning: !rawClass && !attemptedTerrainKeysRef.current.has(sec.key) && sectorData.biomeType !== 'anomaly',
        searchState,
        isLiveRadar,
        isEverExplored,
        isPelengOnly,
        isFog,
        isExpeditionDestination,
        isCurrent: isCurrentPlayerPos,
        isCampSector,
        distanceMeters: Math.round(distFromPlayer)
      };
    });
  }, [
    sectorList,
    coords.lat,
    coords.lng,
    isMarching,
    campCoords,
    exploredSet,
    radarMap,
    sectorSearches,
    currentTime,
    anomalyCycle.cycleId,
    expeditionTargetCoords?.lat,
    expeditionTargetCoords?.lng,
    liveRadarRadius,
    pelengBonusMeters,
    zoom
  ]);

  // ЕТАП 2: Миттєва проєкція світових пікселів на екран під час свайпу
  const visibleSectors = useMemo(() => {
    const halfW = containerSize.width / 2;
    const halfH = containerSize.height / 2;

    return baseSectors.map((sec) => ({
      ...sec,
      screenX: Math.round(sec.worldX - cameraWorld.x + halfW),
      screenY: Math.round(sec.worldY - cameraWorld.y + halfH)
    }));
  }, [baseSectors, cameraWorld.x, cameraWorld.y, containerSize.width, containerSize.height]);

  const currentSectorInfo = useMemo(() => {
    const curSec = baseSectors.find((s) => s.isCurrent);
    if (curSec && !isAtCamp) return curSec.data;
    const currentSectorKey = `${coords.lat.toFixed(5)}-${coords.lng.toFixed(5)}`;
    const curClass = terrainCacheRef.current[currentSectorKey] || radarMap[currentSectorKey];
    return createSectorData(coords.lat, coords.lng, false, false, isAtCamp, curClass?.biome, {
      nowMs: currentTime
    });
  }, [coords.lat, coords.lng, isAtCamp, baseSectors, radarMap, currentTime]);

  const currentSearchStatus = useMemo(
    () => getSectorSearchStatus(coords.lat, coords.lng, sectorSearches, currentTime),
    [coords.lat, coords.lng, sectorSearches, currentTime]
  );

  const isSelectedCurrent = useMemo(() => {
    if (!selectedTarget) return false;
    return calculateHaversineDistanceMeters(coords.lat, coords.lng, selectedTarget.lat, selectedTarget.lng) < 45;
  }, [selectedTarget, coords.lat, coords.lng]);

  const selectedTargetSearchStatus = useMemo(() => {
    if (!selectedTarget) return null;
    return getSectorSearchStatus(selectedTarget.lat, selectedTarget.lng, sectorSearches, currentTime);
  }, [selectedTarget, sectorSearches, currentTime]);

  const routeEstimates = useMemo(() => {
    if (!selectedTarget || isSelectedCurrent) return null;
    return calculateRealisticTravelTime(
      coords,
      { x: 0, y: 0, lat: selectedTarget.lat, lng: selectedTarget.lng },
      player.conditions,
      player.specialization,
      environment
    );
  }, [selectedTarget, isSelectedCurrent, coords, player.conditions, player.specialization, environment]);

  const transitProgress = useMemo(() => {
    if (!expedition || !expeditionTargetCoords) return null;

    const totalMeters = calculateHaversineDistanceMeters(
      coords.lat,
      coords.lng,
      expeditionTargetCoords.lat,
      expeditionTargetCoords.lng
    );
    const percent = Math.round(smoothTransitRatio * 100);
    const remainingMeters = Math.max(0, Math.round(totalMeters * (1 - smoothTransitRatio)));
    const coveredMeters = Math.max(0, totalMeters - remainingMeters);

    const destSectorInMap = baseSectors.find((s) => s.isExpeditionDestination);

    const destData =
      expedition.targetSectorData ||
      (destSectorInMap ? destSectorInMap.data : null) ||
      (selectedTarget &&
      calculateHaversineDistanceMeters(
        selectedTarget.lat,
        selectedTarget.lng,
        expeditionTargetCoords.lat,
        expeditionTargetCoords.lng
      ) < 45
        ? selectedTarget.data
        : null) ||
      createSectorData(expeditionTargetCoords.lat, expeditionTargetCoords.lng, false, false, false, undefined, {
        nowMs: currentTime
      });

    return {
      destData,
      totalMeters,
      coveredMeters,
      remainingMeters,
      percent,
      remainingSec: expedition.remaining
    };
  }, [expedition, expeditionTargetCoords, coords.lat, coords.lng, smoothTransitRatio, baseSectors, selectedTarget, currentTime]);

  const schedulePanUpdate = (nextX: number, nextY: number) => {
    pendingPanRef.current = { x: nextX, y: nextY };
    if (rafPanIdRef.current !== null) return;
    rafPanIdRef.current = requestAnimationFrame(() => {
      rafPanIdRef.current = null;
      if (pendingPanRef.current) {
        setPanPx(pendingPanRef.current);
      }
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    isDraggingRef.current = true;
    hasMovedRef.current = false;
    startPosRef.current = { x: e.clientX, y: e.clientY };
    startPanRef.current = { ...panPxRef.current };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;

    const deltaX = e.clientX - startPosRef.current.x;
    const deltaY = e.clientY - startPosRef.current.y;

    if (!hasMovedRef.current && Math.hypot(deltaX, deltaY) > 5) {
      hasMovedRef.current = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ігноруємо помилку захоплення поінтера
      }
    }

    if (!hasMovedRef.current) return;

    schedulePanUpdate(
      Math.round(startPanRef.current.x + deltaX),
      Math.round(startPanRef.current.y + deltaY)
    );
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ігноруємо помилку звільнення поінтера
    }

    if (hasMovedRef.current) {
      setTimeout(() => {
        hasMovedRef.current = false;
      }, 150);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const cur = pendingPanRef.current || panPxRef.current;
    schedulePanUpdate(
      Math.round(cur.x - e.deltaX * 0.8),
      Math.round(cur.y - e.deltaY * 0.8)
    );
  };

  const resolveClickTarget = (clickScreenX: number, clickScreenY: number): TargetSelection | null => {
    if (Math.hypot(playerScreen.x - clickScreenX, playerScreen.y - clickScreenY) < 32) {
      return {
        lat: coords.lat,
        lng: coords.lng,
        data: currentSectorInfo,
        dist: 0,
        isFog: false
      };
    }

    if (campCoords && campScreen && Math.hypot(campScreen.x - clickScreenX, campScreen.y - clickScreenY) < 32) {
      return {
        lat: campCoords.lat,
        lng: campCoords.lng,
        data: createSectorData(campCoords.lat, campCoords.lng, false, false, true),
        dist: distanceToCampMeters ?? 0,
        isFog: false
      };
    }

    let nearest: (typeof visibleSectors)[number] | undefined;
    let bestDist = 48;
    for (let i = 0; i < visibleSectors.length; i++) {
      const s = visibleSectors[i];
      const d = Math.hypot(s.screenX - clickScreenX, s.screenY - clickScreenY);
      if (d < bestDist) {
        bestDist = d;
        nearest = s;
      }
    }

    if (nearest) {
      return {
        lat: nearest.lat,
        lng: nearest.lng,
        data: nearest.data,
        dist: nearest.distanceMeters,
        isFog: nearest.isFog
      };
    }

    if (!gridStep.dLat || !gridStep.dLng) return null;

    const clickWorldX = cameraWorld.x - containerSize.width / 2 + clickScreenX;
    const clickWorldY = cameraWorld.y - containerSize.height / 2 + clickScreenY;
    const clickGeo = worldPixelToLatLng(clickWorldX, clickWorldY, zoom);

    const targetGy = Math.round((clickGeo.lat - gridOrigin.lat) / gridStep.dLat);
    const targetGx = Math.round((clickGeo.lng - gridOrigin.lng) / gridStep.dLng);

    const snappedGeo = offsetGeoBySectors(gridOrigin.lat, gridOrigin.lng, targetGx, targetGy);
    const sLat = Number(snappedGeo.lat.toFixed(5));
    const sLng = Number(snappedGeo.lng.toFixed(5));
    const sKey = `${sLat.toFixed(5)}-${sLng.toFixed(5)}`;

    const dist = Math.round(calculateHaversineDistanceMeters(coords.lat, coords.lng, sLat, sLng));
    const isCamp = campCoords
      ? calculateHaversineDistanceMeters(sLat, sLng, campCoords.lat, campCoords.lng) < 45
      : false;
    const rawClass = terrainCacheRef.current[sKey] || radarMap[sKey];
    const targetSectorData = createSectorData(sLat, sLng, false, false, isCamp, rawClass?.biome, {
      nowMs: currentTime
    });
    const isPelengTarget =
      targetSectorData.biomeType === 'anomaly' &&
      pelengBonusMeters > 0 &&
      dist <= liveRadarRadius + pelengBonusMeters;
    const isFog = !exploredSet.has(sKey) && dist > liveRadarRadius && !isCamp && !isPelengTarget;

    return {
      lat: sLat,
      lng: sLng,
      data: targetSectorData,
      dist,
      isFog
    };
  };

  return {
    containerRef,
    containerSize,
    arrivalPulse,
    hasMovedRef,
    cameraWorld,
    cameraLatLng,
    playerScreen,
    transitRouteScreens,
    campScreen,
    distanceToCampMeters,
    isAtCamp,
    liveRadarRadius,
    pelengBonusMeters,
    anomalyCycle,
    loadout,
    effectiveSpeedKmh,
    relocateCampCost,
    visibleTiles,
    visibleSectors,
    currentSectorInfo,
    currentSearchStatus,
    isSelectedCurrent,
    selectedTargetSearchStatus,
    routeEstimates,
    transitProgress,
    expeditionTargetCoords,
    isPanned: Math.hypot(panPx.x, panPx.y) > 20,
    centerOnPlayer: () => setPanPx({ x: 0, y: 0 }),
    centerOnCamp: () => {
      if (!campWorld) return;
      setPanPx({
        x: Math.round(startWorld.x - campWorld.x),
        y: Math.round(startWorld.y - campWorld.y)
      });
    },
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handleWheel,
    resolveClickTarget
  };
}
