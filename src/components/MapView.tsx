import React, { useMemo } from 'react';
import {
  MapPin,
  Tent,
  Footprints,
  Crosshair,
  Lock,
  Radio,
  HelpCircle,
  LocateFixed,
  Archive,
  ShieldAlert,
  Clock,
  User
} from 'lucide-react';
import type {
  Coordinates,
  ExpeditionState,
  NearbyPlayer,
  NotificationState,
  OtherPlayerCamp,
  PlayerStats,
  SectorDefinition,
  SectorStash,
  WorldEnvironment
} from '../types/game';
import { calculateHaversineDistanceMeters } from '../utils/coordinates';
import type { SectorSearchRecord } from '../utils/sectorCooldownManager';
import type { ActiveSearchEventState } from './SearchEventModal';
import type { SearchEventChoice } from '../constants/searchEvents';
import {
  SectorTacticalIcon,
  latLngToWorldPixel,
  formatTravelDuration,
  type TargetSelection
} from './map/mapHelpers';
import { MapAtmosphereAndFog } from './map/MapAtmosphereAndFog';
import { MobileQuickActions, SectorDetailsSidebar } from './map/SectorDetailsPanel';
import { useMapGridAndCamera } from '../hooks/useMapGridAndCamera';
import { soundEngine } from '../utils/soundEngine';

interface SectorMarkerItemProps {
  sectorKey: string;
  screenX: number;
  screenY: number;
  icon: SectorDefinition['icon'];
  distanceMeters: number;
  isFog: boolean;
  isSelected: boolean;
  isExpeditionDestination: boolean;
  isDepleted: boolean;
  searchesLeft: number;
  isLiveRadar: boolean;
  isEverExplored: boolean;
  isScanning: boolean;
  isBlockedWater: boolean;
}

// Мемоізований маркер сектора на GPU translate3d (не ререндериться під час плавного руху гравця по лінії маршу)
const SectorMarkerItem = React.memo<SectorMarkerItemProps>(({
  screenX,
  screenY,
  icon,
  distanceMeters,
  isFog,
  isSelected,
  isExpeditionDestination,
  isDepleted,
  searchesLeft,
  isLiveRadar,
  isEverExplored,
  isScanning,
  isBlockedWater
}) => {
  if (isFog) {
    return (
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          transform: `translate3d(${screenX}px, ${screenY}px, 0) translate(-50%, -50%)`,
          zIndex: 25
        }}
        className="pointer-events-none flex flex-col items-center justify-center"
      >
        <div
          className={`w-10 h-10 rounded-full border-2 flex items-center justify-center ${
            isExpeditionDestination
              ? 'border-amber-400 bg-amber-500/25 shadow-[0_0_14px_rgba(245,158,11,0.75)] animate-pulse'
              : 'border-yellow-400 bg-yellow-400/15 shadow-[0_0_12px_rgba(250,204,21,0.65)] animate-pulse'
          }`}
        >
          {isExpeditionDestination ? (
            <MapPin className="w-5 h-5 text-amber-300" />
          ) : (
            <HelpCircle className="w-5 h-5 text-yellow-300" />
          )}
        </div>
        <span
          className={`text-[9.5px] font-mono font-bold mt-0.5 px-1 rounded bg-black/75 leading-tight ${
            isExpeditionDestination ? 'text-amber-300' : 'text-yellow-300'
          }`}
        >
          {isExpeditionDestination ? `ЦІЛЬ • ${distanceMeters}м` : `${distanceMeters}м`}
        </span>
      </div>
    );
  }

  const isPartiallySearched = searchesLeft < 4 && !isDepleted;
  const isDimmedMemory = !isLiveRadar && isEverExplored;

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        transform: `translate3d(${screenX}px, ${screenY}px, 0) translate(-50%, -50%)`
      }}
      className={`pointer-events-none flex flex-col items-center justify-center ${
        isDimmedMemory ? 'opacity-60' : ''
      }`}
    >
      <div className="relative flex items-center justify-center">
        {isSelected && (
          <div className="absolute w-10 h-10 rounded-full border-2 border-yellow-400 bg-yellow-400/15 shadow-[0_0_12px_rgba(250,204,21,0.65)]" />
        )}
        {isExpeditionDestination && (
          <div className="absolute w-10 h-10 rounded-full border-2 border-amber-400 bg-amber-500/25 shadow-[0_0_14px_rgba(245,158,11,0.75)] animate-pulse" />
        )}

        <div className="relative z-10 flex items-center justify-center p-1.5 rounded-full bg-black/45">
          {isExpeditionDestination ? (
            <MapPin className="w-5 h-5 text-amber-300" />
          ) : isScanning ? (
            <Radio className="w-4 h-4 text-emerald-500/50" />
          ) : (
            <SectorTacticalIcon icon={icon} className="w-5 h-5" />
          )}
        </div>

        {isDepleted && (
          <span className="absolute -top-1 -right-1 text-rose-400 bg-black/90 rounded-full p-0.5">
            <Lock className="w-2.5 h-2.5" />
          </span>
        )}
        {isPartiallySearched && (
          <span className="absolute -top-1.5 -left-1 text-[7px] text-amber-300 font-mono font-bold px-1 rounded-full bg-black/90 border border-amber-600/80">
            {searchesLeft}
          </span>
        )}
        {isBlockedWater && <span className="absolute -bottom-1 -left-1 text-[8px]">🌊</span>}
      </div>

      <span
        className={`mt-0.5 text-[8px] font-mono font-bold leading-none px-1 py-0.2 rounded bg-black/70 whitespace-nowrap ${
          isExpeditionDestination
            ? 'text-amber-300'
            : isSelected
            ? 'text-yellow-300'
            : isDepleted
            ? 'text-rose-400'
            : 'text-emerald-400/85'
        }`}
      >
        {isExpeditionDestination ? `ЦІЛЬ • ${distanceMeters}м` : `${distanceMeters}м`}
      </span>
    </div>
  );
});

interface MapViewProps {
  coords: Coordinates;
  campCoords: Coordinates | null;
  player: PlayerStats;
  expedition: ExpeditionState | null;
  selectedTarget: TargetSelection | null;
  setSelectedTarget: (val: TargetSelection | null) => void;
  onStartExpedition: (targetCoords: Coordinates) => void;
  onSearch: () => void;
  onRest: () => void;
  onRelocateCamp: () => void;
  sectorSearches: Record<string, SectorSearchRecord>;
  exploredSectors: string[];
  notifications?: NotificationState[];
  onOpenAfkModal?: () => void;
  activeSearchEvent?: ActiveSearchEventState | null;
  onSelectSearchChoice?: (choice: SearchEventChoice) => void;
  onCloseSearchEvent?: () => void;
  ownStashes?: SectorStash[];
  foreignCamps?: OtherPlayerCamp[];
  currentOwnStash?: SectorStash | null;
  currentForeignCamp?: OtherPlayerCamp | null;
  onClaimOwnStash?: (stash: SectorStash) => void;
  environment?: WorldEnvironment;
  hasCampfire?: boolean;
  nearbyPlayers?: NearbyPlayer[];
}

export const MapView: React.FC<MapViewProps> = ({
  coords,
  campCoords,
  player,
  expedition,
  selectedTarget,
  setSelectedTarget,
  onStartExpedition,
  onSearch,
  onRest,
  onRelocateCamp,
  sectorSearches,
  exploredSectors = [],
  onOpenAfkModal,
  ownStashes = [],
  foreignCamps = [],
  currentOwnStash,
  currentForeignCamp,
  onClaimOwnStash,
  environment,
  hasCampfire = false,
  nearbyPlayers = []
}) => {
  const zoom = 16;

  const {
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
    isPanned,
    centerOnPlayer,
    centerOnCamp,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handleWheel,
    resolveClickTarget
  } = useMapGridAndCamera({
    coords,
    campCoords,
    player,
    expedition,
    selectedTarget,
    sectorSearches,
    exploredSectors,
    environment,
    zoom
  });

  // Стабільний центр радара поточного сектора (щоб Canvas туману війни не перемальовувався 12 разів/сек під час маршу)
  const radarCenterScreen = useMemo(() => {
    if (transitRouteScreens) return transitRouteScreens.start;
    return playerScreen;
  }, [transitRouteScreens, playerScreen]);

  // Швидкий ключ обраної цілі замість Haversine у циклі по кожному сектору
  const selectedKey = selectedTarget
    ? `${selectedTarget.lat.toFixed(5)}-${selectedTarget.lng.toFixed(5)}`
    : null;

  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (hasMovedRef.current || expedition) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const target = resolveClickTarget(e.clientX - rect.left, e.clientY - rect.top);
    if (target) {
      soundEngine.playRadarPing();
      setSelectedTarget(target);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5 sm:gap-4 flex-1">
      <div className="lg:col-span-2 bg-[#060a08] border border-[#233327] rounded-lg p-2.5 sm:p-4 flex flex-col justify-between shadow-2xl relative h-[70dvh] min-h-[430px] sm:h-[600px] lg:h-auto lg:min-h-[650px]">
        {/* Верхня панель карти */}
        <div className="flex items-center justify-between gap-1.5 mb-2 text-xs z-30">
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="flex items-center gap-1.5 text-emerald-300 font-bold bg-[#08100b]/90 px-2 py-1 rounded border border-[#203a27] shadow-md text-[10px] sm:text-xs min-w-0 truncate">
              <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">
                {coords.lat.toFixed(4)}°, {coords.lng.toFixed(4)}°
              </span>
              {isPanned && (
                <span className="hidden sm:inline text-amber-400 ml-1 text-[9px] font-mono">
                  (Огляд: {cameraLatLng.lat.toFixed(4)}°)
                </span>
              )}
            </div>

            <div
              title="Поточний радіус живого радара"
              className="hidden xs:flex sm:flex items-center gap-1 text-[#8fb098] bg-[#08100b]/90 px-2 py-1 rounded border border-[#1d3323] text-[10px] font-mono shrink-0"
            >
              <Radio className="w-3 h-3 text-emerald-400 shrink-0" />
              <span>{liveRadarRadius}м</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isPanned && (
              <button
                type="button"
                onClick={centerOnPlayer}
                className="flex items-center gap-1 bg-[#1a2e20] hover:bg-[#25462f] border border-[#376943] text-emerald-300 px-2 py-1 rounded text-[10px] font-bold transition active:scale-95 shadow-md cursor-pointer"
              >
                <LocateFixed className="w-3 h-3 text-emerald-400" />
                <span>Мене</span>
              </button>
            )}

            {campCoords ? (
              <button
                type="button"
                onClick={centerOnCamp}
                title="Перейти камерою до Табору"
                className="flex items-center gap-1 text-[#9cb8a4] hover:text-emerald-300 bg-[#08100b]/90 hover:bg-[#122216] px-2 py-1 rounded border border-[#203a27] hover:border-emerald-500/80 shadow-md text-[10px] sm:text-xs transition active:scale-95 cursor-pointer"
              >
                <Tent className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="hidden sm:inline">База: {campCoords.lat.toFixed(4)}°</span>
                <span>({distanceToCampMeters}м)</span>
              </button>
            ) : (
              <div className="flex items-center gap-1 text-amber-300/90 bg-[#17130b]/90 px-2 py-1 rounded border border-amber-700/60 text-[10px] sm:text-xs">
                <Tent className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Табір не розбито</span>
              </div>
            )}
          </div>
        </div>

        {/* Контейнер карти */}
        <div
          ref={containerRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onClick={handleMapClick}
          onWheel={handleWheel}
          style={{ contain: 'layout paint size' }}
          className="relative w-full flex-1 rounded-lg overflow-hidden border border-[#1b2b20] bg-[#030604] shadow-inner select-none touch-none cursor-grab active:cursor-grabbing"
        >
          {/* 1. Підкладка OpenTopoMap: єдиний композитний шар фільтра замість фільтра на кожному тайлі + 3 піддомени */}
          <div
            style={{ willChange: 'contents' }}
            className="absolute inset-0 pointer-events-none filter invert hue-rotate-180 brightness-85 contrast-125"
          >
            {visibleTiles.map((t) => {
              const sub = (t as { sub?: string }).sub || 'a';
              return (
                <img
                  key={t.key}
                  src={`https://${sub}.tile.opentopomap.org/${zoom}/${t.x}/${t.y}.png`}
                  alt=""
                  decoding="async"
                  draggable={false}
                  className="absolute left-0 top-0 w-[256px] h-[256px] max-w-none pointer-events-none"
                  style={{
                    transform: `translate3d(${t.left}px, ${t.top}px, 0)`
                  }}
                />
              );
            })}
          </div>

          {/* 2. Атмосферні ефекти та туман війни */}
          <MapAtmosphereAndFog
            environment={environment}
            containerSize={containerSize}
            cameraWorld={cameraWorld}
            campScreen={campScreen}
            radarCenterScreen={radarCenterScreen}
            playerScreen={playerScreen}
            exploredSectors={exploredSectors}
            liveRadarRadius={liveRadarRadius}
            zoom={zoom}
          />

          {/* 2.5 Жива лінія маршруту від точки А до точки Б під час маршу */}
          {expedition && transitRouteScreens && (
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none z-[24]"
              viewBox={`0 0 ${containerSize.width} ${containerSize.height}`}
            >
              <line
                x1={transitRouteScreens.current.x}
                y1={transitRouteScreens.current.y}
                x2={transitRouteScreens.dest.x}
                y2={transitRouteScreens.dest.y}
                stroke="#f59e0b"
                strokeWidth="2.5"
                strokeDasharray="6 6"
                strokeLinecap="round"
                opacity="0.9"
              />
              <line
                x1={transitRouteScreens.start.x}
                y1={transitRouteScreens.start.y}
                x2={transitRouteScreens.current.x}
                y2={transitRouteScreens.current.y}
                stroke="#34d399"
                strokeWidth="3"
                strokeLinecap="round"
                opacity="0.95"
              />
              <circle
                cx={transitRouteScreens.start.x}
                cy={transitRouteScreens.start.y}
                r="4.5"
                fill="#06120a"
                stroke="#34d399"
                strokeWidth="2"
              />
              <circle
                cx={transitRouteScreens.dest.x}
                cy={transitRouteScreens.dest.y}
                r="4.5"
                fill="#06120a"
                stroke="#f59e0b"
                strokeWidth="2"
              />
              <circle
                cx={transitRouteScreens.current.x}
                cy={transitRouteScreens.current.y}
                r="10"
                fill="#f59e0b"
                opacity="0.22"
              />
              <circle
                cx={transitRouteScreens.current.x}
                cy={transitRouteScreens.current.y}
                r="5.5"
                fill="#fbbf24"
                stroke="#06120a"
                strokeWidth="2"
              />
            </svg>
          )}

          {/* 3. Тактичні маркери на GPU translate3d */}
          <div className="absolute inset-0 pointer-events-none z-20">
            {/* Рухомий маркер гравця */}
            <div
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                transform: `translate3d(${Math.round(playerScreen.x)}px, ${Math.round(
                  expedition ? playerScreen.y + 15 : playerScreen.y
                )}px, 0) translate(-50%, -50%)`,
                zIndex: 35,
                willChange: 'transform'
              }}
              className="pointer-events-none flex flex-col items-center justify-center"
            >
              {expedition ? (
                transitProgress && (
                  <span className="text-[8.5px] font-mono font-bold text-amber-200 bg-[#0d120e]/95 px-1.5 py-0.5 rounded border border-amber-500/70 leading-none shadow whitespace-nowrap">
                    {transitProgress.percent}%
                  </span>
                )
              ) : (
                <>
                  <div className="relative flex items-center justify-center">
                    {arrivalPulse && (
                      <div className="absolute w-16 h-16 rounded-full border-2 border-emerald-300 bg-emerald-400/25 animate-ping" />
                    )}
                    <div className="absolute w-12 h-12 rounded-full border border-emerald-400 bg-emerald-500/20 shadow-[0_0_16px_rgba(16,185,129,0.65)] animate-pulse" />
                    <div
                      className={`relative z-10 p-2 rounded-full bg-[#08150d] border border-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.85)] transition-transform duration-300 ${
                        arrivalPulse ? 'scale-110' : 'scale-100'
                      }`}
                    >
                      {isAtCamp ? (
                        <Tent className="w-5 h-5 text-emerald-300" />
                      ) : (
                        <Crosshair className="w-5 h-5 text-emerald-300" />
                      )}
                    </div>
                  </div>
                  <span className="text-[9.5px] font-mono font-bold text-emerald-300 bg-[#06120a]/95 px-1.5 py-0.5 rounded border border-emerald-700/80 mt-1 shadow whitespace-nowrap">
                    {isAtCamp ? 'ТАБІР (ВИ ТУТ)' : 'ВИ ТУТ'}
                  </span>
                </>
              )}
            </div>

            {/* Базовий табір */}
            {campCoords && campScreen && !isAtCamp && (
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  transform: `translate3d(${Math.round(campScreen.x)}px, ${Math.round(
                    campScreen.y
                  )}px, 0) translate(-50%, -50%)`,
                  zIndex: 30
                }}
                className="pointer-events-none flex flex-col items-center justify-center"
              >
                <div className="relative flex items-center justify-center">
                  <div className="absolute w-12 h-12 rounded-full border border-emerald-400/90 bg-emerald-500/20 animate-pulse" />
                  <div className="relative z-10 p-2 rounded-full bg-[#08150d] border border-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.75)]">
                    <Tent className="w-5 h-5 text-emerald-300" />
                  </div>
                </div>
                <span className="text-[8px] font-mono font-bold text-emerald-300 bg-[#06120a]/95 px-1.5 py-0.5 rounded border border-emerald-700/80 mt-1 shadow whitespace-nowrap">
                  ТАБІР ({distanceToCampMeters}м)
                </span>
              </div>
            )}

            {/* Власні схрони на місці загибелі */}
            {ownStashes.map((stash) => {
              const sWorld = latLngToWorldPixel(stash.lat, stash.lng, zoom);
              const sx = Math.round(sWorld.x - cameraWorld.x + containerSize.width / 2);
              const sy = Math.round(sWorld.y - cameraWorld.y + containerSize.height / 2);

              if (sx < -60 || sx > containerSize.width + 60 || sy < -60 || sy > containerSize.height + 60) {
                return null;
              }

              const dist = Math.round(calculateHaversineDistanceMeters(coords.lat, coords.lng, stash.lat, stash.lng));
              const totalCount = stash.items.reduce((acc, i) => acc + i.count, 0);

              return (
                <div
                  key={stash.id}
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    transform: `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%)`,
                    zIndex: 32
                  }}
                  className="pointer-events-none flex flex-col items-center justify-center"
                >
                  <div className="relative flex items-center justify-center">
                    <div className="absolute w-11 h-11 rounded-full border-2 border-amber-400 bg-amber-500/20 animate-ping" />
                    <div className="relative z-10 p-2 rounded-full bg-[#1f1207] border-2 border-amber-400 shadow">
                      <Archive className="w-4 h-4 text-amber-300" />
                    </div>
                  </div>
                  <span className="text-[8.5px] font-mono font-bold text-amber-200 bg-[#1a1007]/95 px-1.5 py-0.5 rounded border border-amber-500/90 mt-1 shadow whitespace-nowrap">
                    СХРОН ({totalCount} шт • {dist}м)
                  </span>
                </div>
              );
            })}

            {/* Табори інших гравців у радіусі радара */}
            {foreignCamps.map((fc) => {
              const dist = Math.round(calculateHaversineDistanceMeters(coords.lat, coords.lng, fc.lat, fc.lng));
              if (dist > liveRadarRadius) return null;

              const fWorld = latLngToWorldPixel(fc.lat, fc.lng, zoom);
              const fx = Math.round(fWorld.x - cameraWorld.x + containerSize.width / 2);
              const fy = Math.round(fWorld.y - cameraWorld.y + containerSize.height / 2);

              if (fx < -60 || fx > containerSize.width + 60 || fy < -60 || fy > containerSize.height + 60) {
                return null;
              }

              return (
                <div
                  key={`camp-${fc.ownerId}`}
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    transform: `translate3d(${fx}px, ${fy}px, 0) translate(-50%, -50%)`,
                    zIndex: 28
                  }}
                  className="pointer-events-none flex flex-col items-center justify-center"
                >
                  <div className="p-2 rounded-full bg-[#1a1410]/95 border border-orange-500/80 shadow">
                    <ShieldAlert className="w-4 h-4 text-orange-400" />
                  </div>
                  <span className="text-[8px] font-mono font-bold text-orange-200 bg-[#17100a]/95 px-1.5 py-0.5 rounded border border-orange-700/80 mt-1 shadow whitespace-nowrap">
                    БАЗА: {fc.ownerCallsign}
                  </span>
                </div>
              );
            })}

            {/* Інші виживанці поблизу */}
            {nearbyPlayers.map((np) => {
              const pWorld = latLngToWorldPixel(np.lat, np.lng, zoom);
              const px = Math.round(pWorld.x - cameraWorld.x + containerSize.width / 2);
              const py = Math.round(pWorld.y - cameraWorld.y + containerSize.height / 2);

              if (px < -60 || px > containerSize.width + 60 || py < -60 || py > containerSize.height + 60) {
                return null;
              }

              const isDowned = np.hp <= 0 || np.conditions.includes('unconscious');
              const isZomb = np.conditions.includes('zombified');
              const offsetX = np.distanceMeters < 30 ? 22 : 0;
              const offsetY = np.distanceMeters < 30 ? -18 : 0;

              return (
                <div
                  key={`player-${np.id}`}
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    transform: `translate3d(${px + offsetX}px, ${py + offsetY}px, 0) translate(-50%, -50%)`,
                    zIndex: 33
                  }}
                  className="pointer-events-none flex flex-col items-center justify-center"
                >
                  <div className="relative flex items-center justify-center">
                    <div
                      className={`absolute w-9 h-9 rounded-full border ${
                        isDowned
                          ? 'border-red-500 bg-red-500/25 animate-ping'
                          : isZomb
                          ? 'border-rose-500/80 bg-rose-500/15 animate-pulse'
                          : 'border-sky-400/80 bg-sky-500/15 animate-pulse'
                      }`}
                    />
                    <div
                      className={`relative z-10 p-1.5 rounded-full bg-[#071117] border shadow ${
                        isDowned
                          ? 'border-red-400 text-red-300'
                          : isZomb
                          ? 'border-rose-500 text-rose-300'
                          : 'border-sky-400 text-sky-300'
                      }`}
                    >
                      <User className="w-3.5 h-3.5" />
                    </div>
                  </div>

                  <span
                    className={`text-[8px] font-mono font-bold px-1.5 py-0.5 rounded border mt-0.5 shadow whitespace-nowrap ${
                      isDowned
                        ? 'text-red-200 bg-[#1f0a0a]/95 border-red-500'
                        : isZomb
                        ? 'text-rose-200 bg-[#1c0b10]/95 border-rose-600'
                        : 'text-sky-200 bg-[#07131c]/95 border-sky-500/80'
                    }`}
                  >
                    {isDowned ? `SOS: ${np.callsign}` : `${np.callsign} • ${np.distanceMeters}м`}
                  </span>
                </div>
              );
            })}

            {/* Сектори світу */}
            {visibleSectors.map((sector) => {
              if (sector.isCurrent || (sector.isCampSector && !isAtCamp)) return null;

              const isOnScreen =
                sector.screenX > -48 &&
                sector.screenX < containerSize.width + 48 &&
                sector.screenY > -48 &&
                sector.screenY < containerSize.height + 48;
              if (!isOnScreen) return null;

              const isSelected = Boolean(
                selectedKey === sector.key ||
                  (selectedTarget &&
                    Math.abs(sector.lat - selectedTarget.lat) < 0.00022 &&
                    Math.abs(sector.lng - selectedTarget.lng) < 0.00035)
              );

              if (sector.isFog && !isSelected && !sector.isExpeditionDestination) {
                return null;
              }

              return (
                <SectorMarkerItem
                  key={sector.key}
                  sectorKey={sector.key}
                  screenX={sector.screenX}
                  screenY={sector.screenY}
                  icon={sector.data.icon}
                  distanceMeters={sector.distanceMeters}
                  isFog={sector.isFog}
                  isSelected={isSelected}
                  isExpeditionDestination={sector.isExpeditionDestination}
                  isDepleted={sector.searchState.isDepleted}
                  searchesLeft={sector.searchState.searchesLeft}
                  isLiveRadar={sector.isLiveRadar}
                  isEverExplored={sector.isEverExplored}
                  isScanning={sector.isScanning}
                  isBlockedWater={sector.isBlockedWater}
                />
              );
            })}
          </div>

          {/* 4. Єдиний мобільний індикатор маршу поверх карти (знизу під картою більше не дублюється) */}
          {expedition && transitProgress && (
            <div
              onClick={(e) => {
                e.stopPropagation();
                onOpenAfkModal?.();
              }}
              className="lg:hidden absolute bottom-2 left-2 right-2 z-30 bg-[#0b150e]/95 border border-amber-500/80 rounded-lg p-2.5 shadow-2xl space-y-1.5 cursor-pointer active:scale-[0.99]"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Footprints className="w-4 h-4 text-amber-400 animate-bounce shrink-0" />
                  <span className="font-bold text-slate-100 truncate">
                    {transitProgress.destData.name}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-amber-300 font-mono font-bold flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {formatTravelDuration(transitProgress.remainingSec)}
                  </span>
                  <span className="px-2 py-0.5 bg-[#1a3321] border border-[#3b6b46] rounded text-[10px] font-bold text-emerald-200">
                    Деталі
                  </span>
                </div>
              </div>

              <div className="w-full bg-[#060d08] h-1.5 rounded-full overflow-hidden border border-[#223d29]">
                <div
                  className="bg-amber-400 h-full transition-all duration-200"
                  style={{ width: `${transitProgress.percent}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[10px] text-[#8ea894] font-mono">
                <span>
                  Пройдено: <b className="text-emerald-300">{transitProgress.coveredMeters}м</b> / {transitProgress.totalMeters}м
                </span>
                <span className="text-amber-300 font-bold">{transitProgress.percent}%</span>
              </div>
            </div>
          )}
        </div>

        {/* Мобільна панель швидкої дії (єдина точка управління під картою на смартфонах) */}
        <MobileQuickActions
          expedition={expedition}
          selectedTarget={selectedTarget}
          isSelectedCurrent={isSelectedCurrent}
          routeEstimates={routeEstimates}
          selectedTargetSearchStatus={selectedTargetSearchStatus}
          playerHunger={player.hunger}
          isAtCamp={isAtCamp}
          hasCamp={Boolean(campCoords)}
          hasCampfire={hasCampfire}
          relocateCampCost={relocateCampCost}
          currentSearchStatus={currentSearchStatus}
          currentOwnStash={currentOwnStash}
          currentForeignCamp={currentForeignCamp}
          onStartExpedition={onStartExpedition}
          onSearch={onSearch}
          onRest={onRest}
          onRelocateCamp={onRelocateCamp}
          onClaimOwnStash={onClaimOwnStash}
          nearbyPlayers={nearbyPlayers}
        />
      </div>

      {/* Права панель деталей (на мобільних приховує дублі маршу, кнопок і прорахунку цілі) */}
      <SectorDetailsSidebar
        expedition={expedition}
        transitProgress={transitProgress}
        expeditionTargetCoords={expeditionTargetCoords}
        effectiveSpeedKmh={effectiveSpeedKmh}
        playerHunger={player.hunger}
        isAtCamp={isAtCamp}
        hasCamp={Boolean(campCoords)}
        hasCampfire={hasCampfire}
        currentSectorInfo={currentSectorInfo}
        currentSearchStatus={currentSearchStatus}
        currentForeignCamp={currentForeignCamp}
        currentOwnStash={currentOwnStash}
        relocateCampCost={relocateCampCost}
        selectedTarget={selectedTarget}
        isSelectedCurrent={isSelectedCurrent}
        routeEstimates={routeEstimates}
        selectedTargetSearchStatus={selectedTargetSearchStatus}
        onStartExpedition={onStartExpedition}
        onSearch={onSearch}
        onRest={onRest}
        onRelocateCamp={onRelocateCamp}
        onClaimOwnStash={onClaimOwnStash}
        onOpenAfkModal={onOpenAfkModal}
        nearbyPlayers={nearbyPlayers}
      />
    </div>
  );
};