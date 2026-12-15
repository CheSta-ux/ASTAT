import React from 'react';
import {
  Eye,
  Bed,
  Tent,
  Footprints,
  AlertCircle,
  Waves,
  Clock,
  Lock,
  CheckCircle2,
  Archive,
  ShieldAlert,
  Shield,
  Flame,
  CloudFog,
  Radiation,
  Users
} from 'lucide-react';
import type {
  Coordinates,
  ExpeditionState,
  NearbyPlayer,
  OtherPlayerCamp,
  SectorDefinition,
  SectorStash
} from '../../types/game';
import { ANOMALY_PROFILE_META } from '../../utils/anomalyEngine';
import type { LiveDosimetrySnapshot } from '../../utils/radiationEngine';
import { formatCooldownTimer } from '../../utils/sectorCooldownManager';
import { SectorTacticalIcon, formatTravelDuration, type TargetSelection } from './mapHelpers';

interface SearchStatusInfo {
  searchesLeft: number;
  cooldownRemainingMs: number;
  isDepleted: boolean;
}

interface RouteEstimatesInfo {
  seconds: number;
  meters: number;
  hungerCost: number;
}

interface TransitProgressInfo {
  destData: SectorDefinition;
  totalMeters: number;
  coveredMeters: number;
  remainingMeters: number;
  percent: number;
  remainingSec: number;
}

interface MobileQuickActionsProps {
  expedition: ExpeditionState | null;
  selectedTarget: TargetSelection | null;
  isSelectedCurrent: boolean;
  routeEstimates: RouteEstimatesInfo | null;
  selectedTargetSearchStatus: SearchStatusInfo | null;
  playerHunger?: number;
  isAtCamp: boolean;
  hasCampfire: boolean;
  hasCamp: boolean;
  relocateCampCost: number;
  currentSectorInfo?: SectorDefinition;
  dosimetry?: LiveDosimetrySnapshot;
  currentHazardResistPercent?: number;
  targetHazardResistPercent?: number;
  currentSearchStatus: SearchStatusInfo;
  currentOwnStash?: SectorStash | null;
  currentForeignCamp?: OtherPlayerCamp | null;
  nearbyPlayers?: NearbyPlayer[];
  onStartExpedition: (targetCoords: Coordinates) => void;
  onSearch: () => void;
  onRest: () => void;
  onRelocateCamp: () => void;
  onClaimOwnStash?: (stash: SectorStash) => void;
}

export const MobileQuickActions: React.FC<MobileQuickActionsProps> = ({
  expedition,
  selectedTarget,
  isSelectedCurrent,
  routeEstimates,
  selectedTargetSearchStatus,
  playerHunger = 100,
  isAtCamp,
  hasCampfire,
  hasCamp,
  relocateCampCost,
  currentSectorInfo,
  dosimetry,
  currentHazardResistPercent = 0,
  targetHazardResistPercent = 0,
  currentSearchStatus,
  currentOwnStash,
  currentForeignCamp,
  nearbyPlayers = [],
  onStartExpedition,
  onSearch,
  onRest,
  onRelocateCamp,
  onClaimOwnStash
}) => {
  const notEnoughHunger = Boolean(routeEstimates && playerHunger < routeEstimates.hungerCost);

  if (expedition) return null;

  // Оскільки сама аномальна хмара та її червоний епіцентр видимі поверх туману, попереджаємо про входження в хмару!
  const isTargetUnderCloud = Boolean(selectedTarget?.data.anomalyProfile);
  const isTargetRedCore = Boolean(selectedTarget?.data.anomalyTier === 'core');
  const isCurrentUnderCloud = Boolean(!isAtCamp && currentSectorInfo?.anomalyProfile);
  const isCurrentRedCore = Boolean(!isAtCamp && currentSectorInfo?.anomalyTier === 'core');

  return (
    <div className="lg:hidden mt-2 z-30">
      {selectedTarget && !isSelectedCurrent && routeEstimates && (
        <div
          className={`p-2.5 bg-[#121c15] border ${
            isTargetRedCore
              ? 'border-red-500/85'
              : isTargetUnderCloud
              ? 'border-amber-400/85'
              : 'border-amber-500/80'
          } rounded-lg shadow-2xl flex items-center justify-between gap-2 animate-in fade-in slide-in-from-bottom-2`}
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 truncate">
              {isTargetUnderCloud && (
                <span
                  className={`text-[9px] font-extrabold px-1.5 py-0.2 rounded border shrink-0 ${
                    isTargetRedCore
                      ? 'bg-red-950 border-red-500 text-red-200'
                      : 'bg-amber-950 border-amber-500/80 text-amber-200'
                  }`}
                >
                  {isTargetRedCore ? 'ЕПІЦЕНТР' : 'ХМАРА'}
                </span>
              )}
              <span
                className={`font-bold text-xs truncate ${
                  isTargetRedCore ? 'text-red-200' : 'text-amber-300'
                }`}
              >
                {selectedTarget.isFog ? 'Розвідка невідомого сектора' : selectedTarget.data.name}
              </span>
              <span className="text-[10px] text-[#8ea894] font-mono shrink-0">({routeEstimates.meters}м)</span>
            </div>

            <div className="text-[10px] text-[#718d78] font-mono mt-0.5 flex flex-wrap items-center gap-x-1.5">
              <span>
                Час: <b className="text-emerald-300">{formatTravelDuration(routeEstimates.seconds)}</b>
              </span>
              <span>•</span>
              <span>
                Ситість:{' '}
                <b className={notEnoughHunger ? 'text-red-400' : 'text-amber-400'}>-{routeEstimates.hungerCost}%</b>
              </span>
              {isTargetUnderCloud && !selectedTarget.isFog && (
                <>
                  <span>•</span>
                  <span className={isTargetRedCore ? 'text-red-300' : 'text-amber-200'}>
                    Фон <b>{Math.round(selectedTarget.data.radHazard * 100)}%</b> (Зах. {targetHazardResistPercent}%)
                  </span>
                </>
              )}
              {isTargetUnderCloud && selectedTarget.isFog && (
                <>
                  <span>•</span>
                  <span className={isTargetRedCore ? 'text-red-300' : 'text-amber-200'}>
                    {isTargetRedCore ? 'Червоний епіцентр' : 'Під хмарою'}
                  </span>
                </>
              )}
            </div>
          </div>

          {selectedTarget.data.isWaterBlocked ? (
            <span className="text-[10px] text-cyan-400 font-bold px-2 py-1 bg-cyan-950 border border-cyan-700 rounded">
              Вода 🌊
            </span>
          ) : selectedTargetSearchStatus?.isDepleted ? (
            <span className="text-[10px] text-rose-400 font-bold px-2 py-1 bg-rose-950 border border-rose-800 rounded">
              Зачищено 🔒
            </span>
          ) : notEnoughHunger ? (
            <span className="text-[10px] text-red-300 font-bold px-2.5 py-1.5 bg-red-950/90 border border-red-600 rounded shrink-0">
              Мало ситості
            </span>
          ) : (
            <button
              type="button"
              onClick={() =>
                onStartExpedition({
                  x: selectedTarget.lat,
                  y: selectedTarget.lng,
                  lat: selectedTarget.lat,
                  lng: selectedTarget.lng,
                  targetSectorData: selectedTarget.data
                } as any)
              }
              className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs rounded-md shadow-lg flex items-center gap-1.5 shrink-0 active:scale-95 transition cursor-pointer"
            >
              <Footprints className="w-3.5 h-3.5 shrink-0" />
              <span>{selectedTarget.isFog ? 'Розвідка' : 'Марш'}</span>
            </button>
          )}
        </div>
      )}

      {(!selectedTarget || isSelectedCurrent) && (
        <div className="space-y-2">
          {(isCurrentUnderCloud || (dosimetry && dosimetry.dosePercent > 0.05)) && (
            <div
              className={`px-2.5 py-2 rounded-lg border space-y-1.5 text-[10.5px] font-mono ${
                dosimetry && dosimetry.dosePercent >= 100
                  ? 'bg-red-950/80 border-red-500'
                  : isCurrentRedCore
                  ? 'bg-[#1c0a0d] border-red-500/80'
                  : isCurrentUnderCloud
                  ? 'bg-[#171409] border-amber-500/70'
                  : 'bg-[#101a14] border-emerald-600/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`flex items-center gap-1.5 font-bold truncate ${
                    dosimetry && dosimetry.dosePercent >= 100
                      ? 'text-red-200'
                      : isCurrentRedCore
                      ? 'text-red-200'
                      : isCurrentUnderCloud
                      ? 'text-amber-200'
                      : 'text-emerald-200'
                  }`}
                >
                  <Radiation
                    className={`w-3.5 h-3.5 shrink-0 ${
                      dosimetry && dosimetry.dosePercent >= 100
                        ? 'text-red-400 animate-pulse'
                        : isCurrentUnderCloud
                        ? 'text-amber-400 animate-spin'
                        : 'text-emerald-400'
                    }`}
                    style={isCurrentUnderCloud ? { animationDuration: '4s' } : undefined}
                  />
                  <span className="truncate">
                    Опромінення: <b>{dosimetry ? dosimetry.formattedDose : '0%'}</b>
                    {dosimetry && dosimetry.ratePerMinute !== 0 && (
                      <span className="ml-1 opacity-90">
                        ({dosimetry.ratePerMinute > 0 ? `+${dosimetry.ratePerMinute.toFixed(0)}` : dosimetry.ratePerMinute.toFixed(0)}%/хв)
                      </span>
                    )}
                  </span>
                </span>
                <span className="font-bold shrink-0 flex items-center gap-1 text-emerald-300">
                  <Shield className="w-3 h-3 shrink-0" />
                  <span>Зах. {dosimetry ? dosimetry.effectiveResistPercent : currentHazardResistPercent}%</span>
                </span>
              </div>

              <div className="w-full h-1.5 bg-black/60 rounded-full overflow-hidden border border-white/10">
                <div
                  className={`h-full transition-all duration-300 ${
                    dosimetry && dosimetry.dosePercent >= 100
                      ? 'bg-red-500'
                      : dosimetry && dosimetry.ratePerMinute < 0
                      ? 'bg-emerald-400'
                      : 'bg-amber-400'
                  }`}
                  style={{
                    width: `${Math.max(
                      isCurrentUnderCloud ? 4 : 0,
                      Math.min(100, dosimetry ? dosimetry.dosePercent : 0)
                    )}%`
                  }}
                />
              </div>
            </div>
          )}

          {nearbyPlayers.length > 0 && (
            <div className="px-2.5 py-1.5 rounded-lg bg-[#101f15] border border-emerald-600/70 flex items-center justify-between gap-2 text-[11px]">
              <span className="flex items-center gap-1.5 text-emerald-300 font-bold shrink-0">
                <Users className="w-3.5 h-3.5 text-emerald-400" />
                <span>Поруч ({nearbyPlayers.length}):</span>
              </span>
              <span className="text-slate-200 truncate font-mono">
                {nearbyPlayers.map((p) => `${p.callsign} (${p.distanceMeters}м)`).join(', ')}
              </span>
            </div>
          )}

          {currentOwnStash && onClaimOwnStash && (
            <button
              type="button"
              onClick={() => onClaimOwnStash(currentOwnStash)}
              className="w-full py-2.5 px-3 bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs rounded-lg flex items-center justify-center gap-2 shadow-lg active:scale-95 transition animate-pulse cursor-pointer"
            >
              <Archive className="w-4 h-4 shrink-0" />
              <span>
                Забрати свій схрон ({currentOwnStash.items.reduce((s, i) => s + i.count, 0)} речей
                {currentOwnStash.coins > 0 ? ` + ${currentOwnStash.coins} схем` : ''})
              </span>
            </button>
          )}

          {isAtCamp ? (
            <button
              type="button"
              onClick={onRest}
              className="w-full py-2.5 px-3 bg-[#16271c] hover:bg-[#203828] border border-[#2a4732] text-emerald-200 font-bold text-xs rounded flex items-center justify-center gap-1.5 active:scale-95 transition shadow cursor-pointer"
            >
              <Bed className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Відпочити біля вогнища</span>
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onSearch}
                disabled={Boolean(currentForeignCamp) || currentSearchStatus.isDepleted}
                className="py-2 px-2 bg-[#1b3321] hover:bg-[#25462e] disabled:bg-[#121c15] disabled:text-[#455749] border border-[#376342] disabled:border-[#1d2a1f] text-emerald-100 font-bold text-xs rounded flex items-center justify-center gap-1.5 shadow active:scale-95 transition cursor-pointer disabled:cursor-not-allowed"
              >
                <Eye className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {currentForeignCamp
                    ? 'Чужий табір'
                    : currentSearchStatus.isDepleted
                    ? `Кулдаун ${formatCooldownTimer(currentSearchStatus.cooldownRemainingMs)}`
                    : `Огляд (${currentSearchStatus.searchesLeft}/4 • -4%)`}
                </span>
              </button>

              <button
                type="button"
                onClick={onRelocateCamp}
                disabled={!hasCampfire || Boolean(currentForeignCamp)}
                title={
                  !hasCampfire
                    ? 'Потрібне створене Багаття'
                    : hasCamp
                    ? `Перенести табір (${relocateCampCost} схем + 1 багаття)`
                    : 'Розбити табір (1 багаття)'
                }
                className="py-2 px-2 bg-[#16271c] hover:bg-[#203828] disabled:bg-[#121c15] disabled:text-[#455749] border border-[#2a4732] disabled:border-[#1d2920] text-emerald-300 font-semibold text-xs rounded flex items-center justify-center gap-1.5 active:scale-95 transition cursor-pointer disabled:cursor-not-allowed"
              >
                <Tent className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {!hasCampfire
                    ? 'Потрібно багаття'
                    : hasCamp
                    ? `Перенести (${relocateCampCost})`
                    : 'Розбити табір'}
                </span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

interface SectorDetailsSidebarProps {
  expedition: ExpeditionState | null;
  transitProgress: TransitProgressInfo | null;
  expeditionTargetCoords: { lat: number; lng: number } | null;
  effectiveSpeedKmh: string;
  playerHunger?: number;
  isAtCamp: boolean;
  hasCampfire: boolean;
  hasCamp: boolean;
  currentSectorInfo: SectorDefinition;
  dosimetry?: LiveDosimetrySnapshot;
  currentHazardResistPercent?: number;
  targetHazardResistPercent?: number;
  currentSearchStatus: SearchStatusInfo;
  currentForeignCamp?: OtherPlayerCamp | null;
  currentOwnStash?: SectorStash | null;
  nearbyPlayers?: NearbyPlayer[];
  relocateCampCost: number;
  selectedTarget: TargetSelection | null;
  isSelectedCurrent: boolean;
  routeEstimates: RouteEstimatesInfo | null;
  selectedTargetSearchStatus: SearchStatusInfo | null;
  onStartExpedition: (targetCoords: Coordinates) => void;
  onSearch: () => void;
  onRest: () => void;
  onRelocateCamp: () => void;
  onClaimOwnStash?: (stash: SectorStash) => void;
  onOpenAfkModal?: () => void;
}

export const SectorDetailsSidebar: React.FC<SectorDetailsSidebarProps> = ({
  expedition,
  transitProgress,
  expeditionTargetCoords,
  effectiveSpeedKmh,
  playerHunger = 100,
  isAtCamp,
  hasCampfire,
  hasCamp,
  currentSectorInfo,
  dosimetry,
  currentHazardResistPercent = 0,
  targetHazardResistPercent = 0,
  currentSearchStatus,
  currentForeignCamp,
  currentOwnStash,
  nearbyPlayers = [],
  relocateCampCost,
  selectedTarget,
  isSelectedCurrent,
  routeEstimates,
  selectedTargetSearchStatus,
  onStartExpedition,
  onSearch,
  onRest,
  onRelocateCamp,
  onClaimOwnStash,
  onOpenAfkModal
}) => {
  const notEnoughHunger = Boolean(routeEstimates && playerHunger < routeEstimates.hungerCost);
  const currentAnomalyMeta = currentSectorInfo.anomalyProfile
    ? ANOMALY_PROFILE_META[currentSectorInfo.anomalyProfile]
    : null;
  const targetAnomalyMeta = selectedTarget?.data.anomalyProfile
    ? ANOMALY_PROFILE_META[selectedTarget.data.anomalyProfile]
    : null;

  return (
    <div className="hidden lg:flex bg-[#101712] border border-[#233327] rounded-lg p-3.5 sm:p-4 flex-col justify-between shadow-xl">
      {expedition && transitProgress && expeditionTargetCoords ? (
        <div className="space-y-2.5 animate-in fade-in duration-200">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
              </span>
              <SectorTacticalIcon
                icon={transitProgress.destData.icon}
                className="w-4 h-4 text-amber-400 shrink-0"
              />
              <span className="text-xs font-bold text-slate-100 truncate">
                {transitProgress.destData.name}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-mono font-bold text-amber-300">
                {formatTravelDuration(transitProgress.remainingSec)}
              </span>
              {onOpenAfkModal && (
                <button
                  type="button"
                  onClick={onOpenAfkModal}
                  className="px-2.5 py-1 bg-[#1a3321] hover:bg-[#25462f] border border-[#3b6b46] rounded text-[11px] font-bold text-emerald-200 transition active:scale-95 cursor-pointer"
                >
                  Деталі
                </button>
              )}
            </div>
          </div>

          <div className="w-full bg-[#0a120c] h-2 rounded-full overflow-hidden border border-[#223d29]">
            <div
              className="bg-amber-500 h-full transition-all duration-300"
              style={{ width: `${transitProgress.percent}%` }}
            />
          </div>
        </div>
      ) : (
        <div>
          <div className="text-[10px] uppercase tracking-wider text-[#567a5f] font-bold">ПОТОЧНИЙ СЕКТОР</div>
          <h3 className="text-base md:text-lg font-bold text-slate-100 mt-1 flex items-center gap-2">
            <SectorTacticalIcon
              icon={isAtCamp ? 'camp' : currentSectorInfo.icon}
              className="w-5 h-5"
            />
            <span>{isAtCamp ? 'Укріплений базовий табір' : currentSectorInfo.name}</span>
          </h3>
          <p className="text-xs text-[#8ea393] mt-2 italic border-l-2 border-[#2b4432] pl-2.5">
            {isAtCamp ? 'Ваш безпечний притулок. Вогнище тліє, периметр під контролем.' : currentSectorInfo.desc}
          </p>

          {/* Банер атмосферної аномальної хмари поверх поточної локації */}
          {currentSectorInfo.anomalyProfile && !isAtCamp && (
            <div
              className={`mt-2.5 p-2.5 rounded-lg border text-[11px] space-y-1 ${
                currentSectorInfo.anomalyTier === 'core'
                  ? 'bg-[#1c090d] border-red-500/80 text-red-100'
                  : 'bg-[#171308] border-amber-500/70 text-amber-100'
              }`}
            >
              <div className="flex items-center justify-between gap-2 font-bold">
                <span className="flex items-center gap-1.5">
                  <CloudFog
                    className={`w-3.5 h-3.5 shrink-0 ${
                      currentSectorInfo.anomalyTier === 'core'
                        ? 'text-red-400 animate-pulse'
                        : 'text-amber-400'
                    }`}
                  />
                  <span>
                    {currentSectorInfo.anomalyTier === 'core'
                      ? 'ЧЕРВОНИЙ ЕПІЦЕНТР ХМАРИ'
                      : 'НАКРИТО АНОМАЛЬНОЮ ХМАРОЮ'}
                  </span>
                </span>
                {currentAnomalyMeta && (
                  <span className="text-[10px] opacity-90">{currentAnomalyMeta.label}</span>
                )}
              </div>
              {currentSectorInfo.anomalyCloudDesc && (
                <p className="text-[10.5px] opacity-85 leading-snug">
                  {currentSectorInfo.anomalyCloudDesc}
                </p>
              )}
            </div>
          )}

          {/* Шкала опромінення організму (0-100%) у правій панелі */}
          {dosimetry && (dosimetry.isInsideCloud || dosimetry.dosePercent > 0.05) && (
            <div
              className={`mt-2.5 p-2.5 rounded-lg border font-mono text-[11px] space-y-1.5 ${
                dosimetry.dosePercent >= 100
                  ? 'bg-red-950/70 border-red-500/85 text-red-100'
                  : dosimetry.ratePerMinute > 0
                  ? 'bg-[#171309] border-amber-500/70 text-amber-100'
                  : 'bg-[#0e1912] border-emerald-600/60 text-emerald-100'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold flex items-center gap-1.5">
                  <Radiation
                    className={`w-3.5 h-3.5 shrink-0 ${
                      dosimetry.dosePercent >= 100
                        ? 'text-red-400 animate-pulse'
                        : dosimetry.ratePerMinute > 0
                        ? 'text-amber-400 animate-spin'
                        : 'text-emerald-400'
                    }`}
                    style={
                      dosimetry.ratePerMinute > 0 && dosimetry.dosePercent < 100
                        ? { animationDuration: '4s' }
                        : undefined
                    }
                  />
                  <span>ШКАЛА ОПРОМІНЕННЯ:</span>
                </span>
                <b className="text-xs">
                  {dosimetry.formattedDose} / 100%
                </b>
              </div>

              <div className="w-full h-2 bg-black/60 rounded-full overflow-hidden border border-white/10 p-0.5">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    dosimetry.dosePercent >= 100
                      ? 'bg-red-500'
                      : dosimetry.dosePercent >= 65
                      ? 'bg-orange-500'
                      : dosimetry.ratePerMinute < 0
                      ? 'bg-emerald-400'
                      : 'bg-amber-400'
                  }`}
                  style={{
                    width: `${Math.max(
                      dosimetry.isInsideCloud ? 4 : 0,
                      Math.min(100, dosimetry.dosePercent)
                    )}%`
                  }}
                />
              </div>

              <div className="flex items-center justify-between text-[10px] opacity-95">
                <span>
                  {dosimetry.dosePercent >= 100 && dosimetry.ratePerMinute <= 0
                    ? '☢️ 100% БЛОК (-1 HP/5с • потр. антирад)'
                    : dosimetry.ratePerMinute > 0
                    ? `Набір дози: +${dosimetry.ratePerMinute.toFixed(1)}%/хв`
                    : `Очищення: ${dosimetry.ratePerMinute.toFixed(1)}%/хв`}
                </span>
                <span>Захист: {dosimetry.effectiveResistPercent}%</span>
              </div>
            </div>
          )}

          <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
            {isAtCamp ? (
              <span className="bg-emerald-950/40 px-2 py-1 rounded border border-emerald-700/60 text-emerald-300">
                <span>Безпечна зона</span>
              </span>
            ) : currentSearchStatus.isDepleted ? (
              <span className="bg-rose-950/60 px-2 py-1 rounded border border-rose-600/80 text-rose-300 flex items-center gap-1 font-mono font-bold animate-pulse">
                <Clock className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                <span>Виснажено (Кулдаун: {formatCooldownTimer(currentSearchStatus.cooldownRemainingMs)})</span>
              </span>
            ) : (
              <span className="bg-[#17231a] px-2 py-1 rounded border border-[#263b2c] text-[#a4baa8] flex items-center gap-1">
                <span>Пошуків залишилось:</span>
                <b className="text-emerald-400">{currentSearchStatus.searchesLeft}/4</b>
              </span>
            )}

            {currentSectorInfo.radHazard > 0.25 && !isAtCamp && (
              <span className="bg-amber-950/40 px-2 py-1 rounded border border-amber-800/60 text-amber-300">
                <span>Фон загрози: {Math.round(currentSectorInfo.radHazard * 100)}%</span>
              </span>
            )}

            {currentSectorInfo.radHazard > 0.25 && !isAtCamp && (
              <span
                className={`px-2 py-1 rounded border flex items-center gap-1 font-bold ${
                  currentHazardResistPercent >= 50
                    ? 'bg-emerald-950/50 border-emerald-600/70 text-emerald-300'
                    : currentHazardResistPercent > 0
                    ? 'bg-amber-950/50 border-amber-600/70 text-amber-300'
                    : 'bg-red-950/50 border-red-600/70 text-red-300'
                }`}
              >
                <Shield className="w-3.5 h-3.5 shrink-0" />
                <span>Захист: {currentHazardResistPercent}%</span>
              </span>
            )}
          </div>

          <div className="mt-4 space-y-2">
            {currentForeignCamp && !isAtCamp && (
              <div className="p-2.5 rounded bg-orange-950/60 border border-orange-600/80 text-orange-200 text-[11px] flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-orange-400 shrink-0" />
                <span>
                  Чужий Укріплений табір <b>«{currentForeignCamp.ownerCallsign}»</b>. Пошук предметів на території чужої бази заблоковано.
                </span>
              </div>
            )}

            {currentOwnStash && onClaimOwnStash && (
              <button
                type="button"
                onClick={() => onClaimOwnStash(currentOwnStash)}
                className="w-full py-2.5 px-3 bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs rounded transition flex items-center justify-center gap-2 shadow-lg animate-pulse cursor-pointer"
              >
                <Archive className="w-4 h-4 shrink-0" />
                <span>
                  Забрати свій схрон ({currentOwnStash.items.reduce((s, i) => s + i.count, 0)} речей
                  {currentOwnStash.coins > 0 ? ` + ${currentOwnStash.coins} схем` : ''})
                </span>
              </button>
            )}

            {isAtCamp ? (
              <button
                type="button"
                onClick={onRest}
                className="w-full py-2.5 px-3 bg-[#1c3624] hover:bg-[#264a31] border border-[#386b47] text-emerald-200 text-xs font-bold rounded transition flex items-center justify-center gap-2 shadow cursor-pointer"
              >
                <Bed className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Відпочити біля вогнища</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onSearch}
                  disabled={Boolean(currentForeignCamp) || currentSearchStatus.isDepleted}
                  className="w-full py-2.5 px-3 bg-[#1e3825] hover:bg-[#2b5135] disabled:bg-[#17221a] disabled:text-[#55695a] border border-[#3b6e47] disabled:border-[#223126] text-emerald-100 font-bold text-xs rounded transition flex items-center justify-center gap-2 shadow cursor-pointer disabled:cursor-not-allowed"
                >
                  <Eye className="w-4 h-4 shrink-0" />
                  <span>
                    {currentForeignCamp
                      ? 'Чужий табір (пошук заблоковано)'
                      : currentSearchStatus.isDepleted
                      ? `Виснажено (кулдаун: ${formatCooldownTimer(currentSearchStatus.cooldownRemainingMs)})`
                      : 'Оглянути місцевість (-4% ситості)'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onRelocateCamp}
                  disabled={!hasCampfire || Boolean(currentForeignCamp)}
                  className="w-full py-2 px-3 bg-[#17261d] hover:bg-[#22382b] disabled:bg-[#131c15] disabled:text-[#4d5e52] border border-[#284732] disabled:border-[#1d2920] text-xs font-semibold rounded text-emerald-300 transition flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                >
                  {!hasCampfire ? (
                    <>
                      <Flame className="w-3.5 h-3.5 text-amber-500/70 shrink-0" />
                      <span>{hasCamp ? 'Перенести табір (потрібне багаття)' : 'Розбити табір (потрібне багаття)'}</span>
                    </>
                  ) : hasCamp ? (
                    <>
                      <Tent className="w-3.5 h-3.5 shrink-0" />
                      <span>Перенести табір ({relocateCampCost} схем + 1 багаття)</span>
                    </>
                  ) : (
                    <>
                      <Tent className="w-3.5 h-3.5 shrink-0" />
                      <span>Розбити базовий табір (1 багаття)</span>
                    </>
                  )}
                </button>
              </>
            )}

            {nearbyPlayers.length > 0 && (
              <div className="mt-3 p-2.5 rounded-lg bg-[#111f16] border border-emerald-600/70 space-y-2">
                <div className="text-[10px] uppercase tracking-wider text-sky-300 font-bold flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-sky-400" />
                    <span>Вцілілі поблизу ({nearbyPlayers.length})</span>
                  </span>
                  <span className="text-[9px] text-sky-400/80">радар 3×3</span>
                </div>
                <div className="space-y-1.5">
                  {nearbyPlayers.map((np) => {
                    const isDowned = np.hp <= 0 || np.conditions.includes('unconscious');
                    const isZomb = np.conditions.includes('zombified');
                    return (
                      <div
                        key={np.id}
                        className="flex items-center justify-between gap-2 bg-[#0a130d] px-2.5 py-1.5 rounded border border-[#223b29] text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-100 truncate flex items-center gap-1.5">
                            <span>{np.callsign}</span>
                            {isZomb && <span className="text-[9px] text-red-400 font-bold">[ЗОМБІ]</span>}
                          </div>
                          <div className="text-[10px] text-[#7c9c84]">
                            {np.specialization === 'scout'
                              ? 'Розвідник'
                              : np.specialization === 'soldier'
                              ? 'Штурмовик'
                              : np.specialization === 'medic'
                              ? 'Медик'
                              : 'Технік'}
                          </div>
                        </div>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded border shrink-0 ${
                            isDowned
                              ? 'bg-red-950/90 border-red-500 text-red-200 animate-pulse'
                              : 'bg-emerald-950/80 border-emerald-600/70 text-emerald-300'
                          }`}
                        >
                          {isDowned ? 'SOS / 0 HP' : `${np.hp}/${np.maxHp} HP`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {!expedition && selectedTarget ? (
        isSelectedCurrent ? (
          <div className="mt-4 pt-3 border-t border-[#233327] bg-[#141d16] p-3 rounded border border-[#2c4232]">
            <div className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider">ОБРАНИЙ СЕКТОР</div>
            <div className="text-xs font-bold text-slate-100 mt-0.5">{selectedTarget.data.name}</div>
            <div className="text-[10px] text-[#7b9683] font-mono">
              GPS: {selectedTarget.lat.toFixed(5)}° N, {selectedTarget.lng.toFixed(5)}° E
            </div>
            <div className="mt-2.5 p-2 bg-emerald-950/40 border border-emerald-600/60 rounded text-emerald-300 text-[11px] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>
                <b>Ви вже тут.</b> Це ваш поточний сектор розташування.
              </span>
            </div>
          </div>
        ) : routeEstimates ? (
          <div className="mt-4 pt-3 border-t border-[#233327] bg-[#141d16] p-3 rounded border border-[#2c4232]">
            <div className="text-[10px] text-yellow-400 font-bold uppercase tracking-wider">
              {selectedTarget.isFog ? 'РОЗВІДКА НЕВІДОМОЇ ЗОНИ' : `ПРОРАХУНОК МАРШУ (${effectiveSpeedKmh} КМ/ГОД)`}
            </div>
            <div className="text-xs font-bold text-slate-100 mt-0.5 flex items-center justify-between gap-2">
              <span className="truncate">
                {selectedTarget.isFog ? 'Нерозвіданий сектор' : selectedTarget.data.name}
              </span>
              {selectedTarget.data.isWaterBlocked && (
                <span className="text-[10px] text-cyan-400 flex items-center gap-1 shrink-0">
                  <Waves className="w-3.5 h-3.5" /> Глибока вода
                </span>
              )}
            </div>

            <div className="text-[10px] text-[#7b9683] font-mono">
              GPS: {selectedTarget.lat.toFixed(5)}° N, {selectedTarget.lng.toFixed(5)}° E
            </div>

            {selectedTarget.data.anomalyProfile && (
              <div
                className={`mt-2 p-2 rounded border text-[10.5px] space-y-1 ${
                  selectedTarget.data.anomalyTier === 'core'
                    ? 'bg-[#1c090d] border-red-500/80'
                    : 'bg-[#171308] border-amber-500/70'
                }`}
              >
                <div className="flex items-center justify-between gap-1 font-bold">
                  <span
                    className={
                      selectedTarget.data.anomalyTier === 'core' ? 'text-red-200' : 'text-amber-200'
                    }
                  >
                    {selectedTarget.data.anomalyTier === 'core'
                      ? '🔴 ЧЕРВОНИЙ ЕПІЦЕНТР'
                      : '☁️ АНОМАЛЬНА ХМАРА'}
                    {!selectedTarget.isFog && targetAnomalyMeta ? ` (${targetAnomalyMeta.label})` : ''}
                  </span>
                  {!selectedTarget.isFog && (
                    <span className="text-amber-300">
                      Фон {Math.round(selectedTarget.data.radHazard * 100)}%
                    </span>
                  )}
                </div>
                {!selectedTarget.isFog && (
                  <div className="text-[#9cb8a4] flex items-center justify-between">
                    <span>Ваш активний захист до хмари:</span>
                    <b className={targetHazardResistPercent >= 50 ? 'text-emerald-300' : 'text-amber-300'}>
                      {targetHazardResistPercent}%
                    </b>
                  </div>
                )}
              </div>
            )}

            <div className="text-[11px] text-[#a6bdab] mt-1.5 space-y-0.5">
              <div>
                Дистанція: <b className="text-slate-200">{routeEstimates.meters} м</b>
              </div>
              <div>
                Витрата ситості:{' '}
                <b className={notEnoughHunger ? 'text-red-400' : 'text-amber-400'}>
                  ~-{routeEstimates.hungerCost}%
                </b>{' '}
                {notEnoughHunger && (
                  <span className="text-[10px] text-red-400">(у вас {playerHunger}%)</span>
                )}
              </div>
              <div>
                Час маршу: ~
                <b className="text-emerald-400 font-mono">{formatTravelDuration(routeEstimates.seconds)}</b>
              </div>
            </div>

            {selectedTargetSearchStatus?.isDepleted && (
              <div className="mt-2 p-1.5 bg-rose-950/70 border border-rose-600 rounded text-rose-200 text-[10px] flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 shrink-0 text-rose-400" />
                <span>
                  <b>Сектор зачищено!</b> Відновлення через:{' '}
                  <b className="text-rose-300 font-mono">
                    {formatCooldownTimer(selectedTargetSearchStatus.cooldownRemainingMs)}
                  </b>
                </span>
              </div>
            )}

            {selectedTarget.data.isWaterBlocked ? (
              <div className="mt-2.5 p-2 bg-cyan-950/70 border border-cyan-600 rounded text-cyan-200 text-[11px] flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-cyan-400" />
                <span>
                  <b>Перехід заблоковано!</b> Для руху відкритою водою потрібен плавзасіб.
                </span>
              </div>
            ) : notEnoughHunger ? (
              <div className="mt-2.5 p-2 bg-red-950/75 border border-red-600 rounded text-red-200 text-[11px] flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                <span>
                  <b>Недостатньо ситості!</b> Потрібно {routeEstimates.hungerCost}%, поїжте або оберіть ближчий сектор.
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() =>
                  onStartExpedition({
                    x: selectedTarget.lat,
                    y: selectedTarget.lng,
                    lat: selectedTarget.lat,
                    lng: selectedTarget.lng,
                    targetSectorData: selectedTarget.data
                  } as any)
                }
                className="w-full mt-2.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-black font-bold text-xs rounded transition flex items-center justify-center gap-2 shadow-lg active:scale-98 cursor-pointer"
              >
                <Footprints className="w-4 h-4 shrink-0" />
                <span>{selectedTarget.isFog ? 'Розпочати розвідку' : 'Почати марш'}</span>
              </button>
            )}
          </div>
        ) : null
      ) : !expedition ? (
        <div className="mt-4 pt-3 border-t border-[#233327] text-center text-xs text-[#5f7564]">
          Оберіть точку або ділянку туману на мапі для маршу
        </div>
      ) : null}
    </div>
  );
};
