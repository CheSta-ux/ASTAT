import React, { useState, useEffect } from 'react';
import {
  Heart,
  Flame,
  Shield,
  Sparkles,
  Coins,
  Copy,
  Check,
  Activity,
  AlertTriangle,
  Bed,
  Utensils,
  Crosshair,
  X,
  Maximize2,
  Minimize2,
  Sun,
  Moon,
  Sunset,
  Sunrise,
  Cloud,
  CloudRain,
  CloudSnow,
  CloudFog,
  CloudLightning,
  Wind,
  Compass,
  Volume2,
  VolumeX,
  Droplets,
  Radiation,
  Skull
} from 'lucide-react';
import type { InventoryItem, PlayerStats, WorldEnvironment } from '../types/game';
import { TOKEN_CONFIG } from '../constants/token';
import { getAnomalyCycleInfo } from '../utils/anomalyEngine';
import { computeActiveLoadout } from '../utils/equipmentSystem';
import {
  formatRadiationPercent,
  getPlayerRadiationLevel,
  type LiveDosimetrySnapshot
} from '../utils/radiationEngine';
import { soundEngine } from '../utils/soundEngine';

interface HeaderHUDProps {
  player: PlayerStats;
  inventory?: InventoryItem[];
  tokenBalance?: number;
  environment?: WorldEnvironment;
  dosimetry?: LiveDosimetrySnapshot;
}

export const HeaderHUD: React.FC<HeaderHUDProps> = ({
  player,
  inventory = [],
  tokenBalance = 0,
  environment,
  dosimetry
}) => {
  const [activePopup, setActivePopup] = useState<
    'token' | 'hp' | 'hunger' | 'radiation' | 'weather' | null
  >(null);

  const renderEnvIcon = () => {
    if (!environment) return <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
    if (environment.weatherCategory === 'storm')
      return <CloudLightning className="w-3.5 h-3.5 text-purple-400 animate-pulse shrink-0" />;
    if (environment.weatherCategory === 'rain')
      return <CloudRain className="w-3.5 h-3.5 text-cyan-400 shrink-0" />;
    if (environment.weatherCategory === 'snow')
      return <CloudSnow className="w-3.5 h-3.5 text-sky-200 shrink-0" />;
    if (environment.weatherCategory === 'fog')
      return <CloudFog className="w-3.5 h-3.5 text-slate-300 shrink-0" />;
    if (environment.dayPhase === 'night')
      return <Moon className="w-3.5 h-3.5 text-indigo-300 shrink-0" />;
    if (environment.dayPhase === 'dawn')
      return <Sunrise className="w-3.5 h-3.5 text-amber-300 shrink-0" />;
    if (environment.dayPhase === 'dusk')
      return <Sunset className="w-3.5 h-3.5 text-orange-400 shrink-0" />;
    if (environment.weatherCategory === 'cloudy')
      return <Cloud className="w-3.5 h-3.5 text-slate-300 shrink-0" />;
    return <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
  };

  const [copied, setCopied] = useState(false);
  const [isAppFullscreen, setIsAppFullscreen] = useState(false);
  const [isMuted, setIsMuted] = useState<boolean>(() => soundEngine.getMuted());

  const toggleSound = () => {
    const next = !isMuted;
    soundEngine.setMuted(next);
    setIsMuted(next);
  };

  const radValue = dosimetry ? dosimetry.dosePercent : getPlayerRadiationLevel(player);
  const radFormatted = dosimetry ? dosimetry.formattedDose : formatRadiationPercent(radValue);
  const radRatePerMin = dosimetry ? dosimetry.ratePerMinute : 0;
  const isInsideCloud = Boolean(dosimetry?.isInsideCloud);
  const isAccumulatingRad = radRatePerMin > 0;
  const isDecayingRad = radRatePerMin < 0 && radValue > 0 && radValue < 100;
  const isCriticalRadiation = radValue >= 100 || player.conditions.includes('radiation');

  const isComfort = player.conditions.includes('comfort');
  const isBleeding = player.conditions.includes('bleeding');
  const isZombified = player.conditions.includes('zombified');
  const hasAnyStatus = isComfort || isBleeding || isCriticalRadiation || isZombified;

  useEffect(() => {
    const syncFullscreenState = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      setIsAppFullscreen(Boolean(doc.fullscreenElement || doc.webkitFullscreenElement));
    };

    document.addEventListener('fullscreenchange', syncFullscreenState);
    document.addEventListener('webkitfullscreenchange', syncFullscreenState);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreenState);
      document.removeEventListener('webkitfullscreenchange', syncFullscreenState);
    };
  }, []);

  const toggleAppFullscreen = () => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const rootEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };

    document.documentElement.style.backgroundColor = '#0a0d0b';
    document.body.style.backgroundColor = '#0a0d0b';

    const isCurrentlyFs = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);

    try {
      if (!isCurrentlyFs) {
        if (rootEl.requestFullscreen) {
          rootEl.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
        } else if (rootEl.webkitRequestFullscreen) {
          rootEl.webkitRequestFullscreen();
        }
      } else {
        if (doc.exitFullscreen) {
          doc.exitFullscreen().catch(() => {});
        } else if (doc.webkitExitFullscreen) {
          doc.webkitExitFullscreen();
        }
      }
    } catch {
      // Браузер не підтримує програмний Fullscreen API
    }
  };

  const handleCopyTicker = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(TOKEN_CONFIG.symbol);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const hpPercent = Math.max(0, Math.min(100, Math.round((player.hp / player.maxHp) * 100)));
  const radBarPercent = Math.max(0, Math.min(100, radValue));
  const loadout = computeActiveLoadout(inventory);
  const anomalyCycle = getAnomalyCycleInfo();

  return (
    <>
      <header className="bg-[#0b120d]/95 backdrop-blur-md border-b border-[#213627] px-2.5 sm:px-4 md:px-6 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 sticky top-0 z-40 select-none shadow-md">
        <div className="max-w-7xl mx-auto flex flex-col gap-1.5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-1.5 lg:gap-4">
            {/* Рядок 1: Бренд зліва + Метео та системні кнопки справа */}
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-2 shrink-0">
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-md bg-[#122317] border border-[#2b5436] flex items-center justify-center shrink-0">
                  <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400" />
                </div>
                <div className="leading-none">
                  <div className="hidden sm:block text-[9px] uppercase tracking-widest text-[#6da87d] font-mono mb-0.5">
                    SURVIVAL V0.1.7
                  </div>
                  <div className="text-sm font-extrabold text-slate-100 tracking-wider flex items-center gap-1.5">
                    <span>ASTAT</span>
                    <span className="text-[8.5px] font-bold px-1.5 py-0.5 rounded bg-emerald-950/90 border border-emerald-600/70 text-emerald-300">
                      TESTnet
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 font-mono text-[11px]">
                {hasAnyStatus && (
                  <div className="hidden md:flex items-center gap-1.5 mr-1">
                    {isComfort && (
                      <span className="bg-[#122417] text-emerald-300 border border-emerald-700/80 px-2 py-0.5 rounded-md flex items-center gap-1 text-[10px]">
                        <Shield className="w-3 h-3 text-emerald-400" /> Затишок
                      </span>
                    )}
                    {isBleeding && (
                      <button
                        type="button"
                        onClick={() => setActivePopup('hp')}
                        className="bg-red-950/90 text-red-200 border border-red-500/80 px-2 py-0.5 rounded-md flex items-center gap-1 text-[10px] font-bold animate-pulse cursor-pointer"
                      >
                        <Droplets className="w-3 h-3 text-red-400" /> Кровотеча
                      </button>
                    )}
                    {isCriticalRadiation && (
                      <button
                        type="button"
                        onClick={() => setActivePopup('radiation')}
                        className="bg-red-950/95 text-red-200 border border-red-500 px-2 py-0.5 rounded-md flex items-center gap-1 text-[10px] font-bold animate-pulse cursor-pointer"
                      >
                        <Radiation className="w-3 h-3 text-red-400" /> Синдром 100% (-HP)
                      </button>
                    )}
                    {isZombified && (
                      <span className="bg-rose-950/95 text-rose-200 border border-rose-500/80 px-2 py-0.5 rounded-md flex items-center gap-1 text-[10px] font-bold">
                        <Skull className="w-3 h-3 text-rose-400" /> Зомбований
                      </span>
                    )}
                  </div>
                )}

                {environment && (
                  <button
                    type="button"
                    onClick={() => setActivePopup('weather')}
                    title="Відкрити метеозведення сектора"
                    className={`h-7 px-2 rounded-md border flex items-center gap-1.5 whitespace-nowrap transition active:scale-95 cursor-pointer ${
                      environment.dayPhase === 'night'
                        ? 'bg-[#101524] text-indigo-200 border-indigo-700/70 hover:border-indigo-400'
                        : 'bg-[#122017] text-slate-200 border-[#2b4d35] hover:border-emerald-400'
                    }`}
                  >
                    {renderEnvIcon()}
                    <span className="font-bold text-[11px]">{environment.localTimeStr}</span>
                    <span className="text-[10.5px] opacity-90">
                      {environment.temperature > 0
                        ? `+${environment.temperature}°`
                        : `${environment.temperature}°`}
                    </span>
                    <span className="hidden xl:inline text-[10.5px] opacity-80">
                      • {environment.weatherLabel}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={toggleAppFullscreen}
                  title={
                    isAppFullscreen
                      ? 'Вийти з повноекранного режиму'
                      : 'Розгорнути застосунок на весь екран'
                  }
                  aria-label={
                    isAppFullscreen
                      ? 'Вийти з повноекранного режиму'
                      : 'Розгорнути застосунок на весь екран'
                  }
                  className="h-7 px-2 rounded-md bg-[#122418] hover:bg-[#1c3825] active:scale-95 text-emerald-300 border border-[#2d5739] flex items-center justify-center gap-1 transition cursor-pointer"
                >
                  {isAppFullscreen ? (
                    <>
                      <Minimize2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span className="hidden xl:inline text-[10px] font-bold">Згорнути</span>
                    </>
                  ) : (
                    <>
                      <Maximize2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span className="hidden xl:inline text-[10px] font-bold">Екран</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={toggleSound}
                  title={isMuted ? 'Увімкнути тактичний звук' : 'Вимкнути звук'}
                  aria-label={isMuted ? 'Увімкнути звук' : 'Вимкнути звук'}
                  className={`h-7 w-7 rounded-md border flex items-center justify-center transition active:scale-95 cursor-pointer ${
                    isMuted
                      ? 'bg-[#171414] hover:bg-[#241c1c] text-[#7c8c80] border-[#2e3b31]'
                      : 'bg-[#122418] hover:bg-[#1c3825] text-emerald-300 border-[#2d5739]'
                  }`}
                >
                  {isMuted ? (
                    <VolumeX className="w-3.5 h-3.5 text-rose-400/80 shrink-0" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  )}
                </button>
              </div>
            </div>

            {/* Рядок 2: 4 основні капсули зі шкалами — HP, Ситість, Опромінення (0-100%) та Токени */}
            <div className="grid grid-cols-4 sm:flex items-center gap-1.5 sm:gap-2 font-mono">
              {/* 1. ЗДОРОВ'Я */}
              <button
                type="button"
                onClick={() => setActivePopup('hp')}
                className={`relative overflow-hidden flex items-center justify-center sm:justify-start gap-1 sm:gap-1.5 bg-[#111b14] hover:bg-[#19291e] active:scale-95 border px-1.5 sm:px-3 py-1.5 rounded-md cursor-pointer transition ${
                  isBleeding ? 'border-red-500/80' : 'border-[#253b2c]'
                }`}
              >
                <Heart
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isBleeding ? 'text-red-500 animate-pulse' : 'text-red-400'
                  }`}
                />
                <span className="text-[10.5px] sm:text-xs font-bold text-slate-100 whitespace-nowrap">
                  {player.hp}
                  <span className="text-[9.5px] font-normal text-[#789480]">/{player.maxHp}</span>
                </span>
                <div
                  className="absolute bottom-0 left-0 h-[2.5px] bg-red-500/80 transition-all duration-300"
                  style={{ width: `${hpPercent}%` }}
                />
              </button>

              {/* 2. СИТІСТЬ */}
              <button
                type="button"
                onClick={() => setActivePopup('hunger')}
                className={`relative overflow-hidden flex items-center justify-center sm:justify-start gap-1 sm:gap-1.5 bg-[#111b14] hover:bg-[#19291e] active:scale-95 border px-1.5 sm:px-3 py-1.5 rounded-md cursor-pointer transition ${
                  player.hunger < 20 ? 'border-amber-500/80' : 'border-[#253b2c]'
                }`}
              >
                <Flame
                  className={`w-3.5 h-3.5 shrink-0 ${
                    player.hunger < 20 ? 'text-amber-500 animate-bounce' : 'text-amber-400'
                  }`}
                />
                <span className="text-[10.5px] sm:text-xs font-bold text-slate-100 whitespace-nowrap">
                  {player.hunger}%
                </span>
                <div
                  className="absolute bottom-0 left-0 h-[2.5px] bg-amber-400/80 transition-all duration-300"
                  style={{ width: `${Math.max(0, Math.min(100, player.hunger))}%` }}
                />
              </button>

              {/* 3. ШКАЛА ОПРОМІНЕННЯ (0-100%) */}
              <button
                type="button"
                onClick={() => setActivePopup('radiation')}
                title="Дозиметрія та рівень опромінення (0–100%)"
                className={`relative overflow-hidden flex items-center justify-center sm:justify-start gap-1 sm:gap-1.5 active:scale-95 border px-1.5 sm:px-3 py-1.5 rounded-md cursor-pointer transition ${
                  isCriticalRadiation
                    ? 'bg-red-950/85 hover:bg-red-950 border-red-500 text-red-100 shadow-[0_0_12px_rgba(239,68,68,0.35)]'
                    : isAccumulatingRad || isInsideCloud
                    ? 'bg-[#221a09] hover:bg-[#2c220c] border-amber-400/90 text-amber-200 shadow-[0_0_10px_rgba(245,158,11,0.22)]'
                    : radValue > 0
                    ? 'bg-[#171c12] hover:bg-[#1f2618] border-amber-600/60 text-amber-100'
                    : 'bg-[#111b14] hover:bg-[#19291e] border-[#253b2c] text-[#8ca894]'
                }`}
              >
                <Radiation
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isCriticalRadiation
                      ? 'text-red-400 animate-pulse'
                      : isAccumulatingRad || isInsideCloud
                      ? 'text-amber-400 animate-spin'
                      : radValue > 0
                      ? 'text-emerald-400'
                      : 'text-[#6c8c76]'
                  }`}
                  style={isAccumulatingRad && !isCriticalRadiation ? { animationDuration: '4s' } : undefined}
                />
                <span className="text-[10.5px] sm:text-xs font-bold whitespace-nowrap flex items-center gap-0.5">
                  <span>{radFormatted}</span>
                  {!isCriticalRadiation && isAccumulatingRad && (
                    <span className="text-[9px] text-amber-400 leading-none">▲</span>
                  )}
                  {isDecayingRad && (
                    <span className="text-[9px] text-emerald-400 leading-none">▼</span>
                  )}
                </span>
                <div
                  className={`absolute bottom-0 left-0 h-[2.5px] transition-all duration-300 ${
                    isCriticalRadiation
                      ? 'bg-red-500'
                      : radValue >= 65
                      ? 'bg-orange-500'
                      : isDecayingRad
                      ? 'bg-emerald-400'
                      : 'bg-amber-400'
                  }`}
                  style={{ width: `${isInsideCloud && radBarPercent < 6 ? 6 : radBarPercent}%` }}
                />
              </button>

              {/* 4. ТОКЕНИ ($AST211) */}
              <button
                type="button"
                onClick={() => setActivePopup('token')}
                className="flex items-center justify-center sm:justify-start gap-1 sm:gap-1.5 bg-[#142117] hover:bg-[#1c3021] active:scale-95 border border-[#2f573a] px-1.5 sm:px-3 py-1.5 rounded-md cursor-pointer transition min-w-0"
              >
                <Coins className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="text-[10.5px] sm:text-xs font-bold text-emerald-300 truncate">
                  {tokenBalance.toFixed(0)}
                  <span className="hidden sm:inline text-[10px] font-semibold text-[#79ab87] ml-1">
                    {TOKEN_CONFIG.symbol}
                  </span>
                </span>
              </button>
            </div>
          </div>

          {/* Мобільна смужка критичних ефектів */}
          {hasAnyStatus && (
            <div className="md:hidden flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5 font-mono text-[10px]">
              {isBleeding && (
                <button
                  type="button"
                  onClick={() => setActivePopup('hp')}
                  className="bg-red-950/90 text-red-200 border border-red-500/80 px-2 py-0.5 rounded flex items-center gap-1 font-bold animate-pulse shrink-0 cursor-pointer"
                >
                  <Droplets className="w-3 h-3 text-red-400 shrink-0" />
                  <span>Кровотеча (-HP)</span>
                </button>
              )}
              {isCriticalRadiation && (
                <button
                  type="button"
                  onClick={() => setActivePopup('radiation')}
                  className="bg-red-950/95 text-red-200 border border-red-500 px-2 py-0.5 rounded flex items-center gap-1 font-bold animate-pulse shrink-0 cursor-pointer"
                >
                  <Radiation className="w-3 h-3 text-red-400 shrink-0" />
                  <span>Радіація 100% (-1 HP/5с)</span>
                </button>
              )}
              {isComfort && (
                <span className="bg-[#122417] text-emerald-300 border border-emerald-700/80 px-2 py-0.5 rounded flex items-center gap-1 font-semibold shrink-0">
                  <Shield className="w-3 h-3 text-emerald-400 shrink-0" />
                  <span>Затишок</span>
                </span>
              )}
              {isZombified && (
                <span className="bg-rose-950/95 text-rose-200 border border-rose-500/80 px-2 py-0.5 rounded flex items-center gap-1 font-bold shrink-0">
                  <Skull className="w-3 h-3 text-rose-400 shrink-0" />
                  <span>Зомбований (-80%)</span>
                </span>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Модальне вікно підказок */}
      {activePopup && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 animate-in fade-in duration-200"
          onClick={() => setActivePopup(null)}
        >
          <div
            className="bg-[#0e1611] border border-[#2b5936] rounded-xl p-4 sm:p-5 max-w-sm w-full shadow-2xl relative font-mono text-xs animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setActivePopup(null)}
              aria-label="Закрити"
              className="absolute top-3 right-3 text-[#7a9e85] hover:text-white p-1.5 rounded hover:bg-[#16271c] transition"
            >
              <X className="w-4 h-4" />
            </button>

            {activePopup === 'radiation' && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 border-b border-[#2b2414] pb-2.5 pr-6">
                  <Radiation
                    className={`w-5 h-5 shrink-0 ${
                      isCriticalRadiation ? 'text-red-400 animate-pulse' : 'text-amber-400'
                    }`}
                  />
                  <div>
                    <h3 className="font-bold text-slate-100 text-sm">
                      Дозиметрія та Опромінення
                    </h3>
                    <div className="text-[11px] text-[#8ba893]">
                      Накопичена доза іонізації (0–100%)
                    </div>
                  </div>
                </div>

                <div className="bg-[#09100b] p-3 rounded-lg border border-[#1d2d21] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[#87a68f]">Накопичена доза:</span>
                    <b
                      className={`text-sm ${
                        isCriticalRadiation
                          ? 'text-red-400'
                          : radValue >= 50
                          ? 'text-amber-300'
                          : 'text-emerald-300'
                      }`}
                    >
                      {radFormatted} / 100%
                    </b>
                  </div>

                  <div className="w-full h-2.5 bg-[#050906] rounded-full overflow-hidden border border-[#223828] p-0.5">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isCriticalRadiation
                          ? 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]'
                          : radValue >= 65
                          ? 'bg-orange-500'
                          : isDecayingRad
                          ? 'bg-emerald-400'
                          : 'bg-amber-400'
                      }`}
                      style={{ width: `${radBarPercent}%` }}
                    />
                  </div>

                  <div className="flex justify-between gap-2 pt-1">
                    <span className="text-[#87a68f]">Динаміка фону:</span>
                    <b
                      className={
                        isCriticalRadiation && !isAccumulatingRad
                          ? 'text-red-400'
                          : isAccumulatingRad
                          ? 'text-amber-300'
                          : isDecayingRad
                          ? 'text-emerald-300'
                          : 'text-slate-300'
                      }
                    >
                      {isCriticalRadiation && !isAccumulatingRad
                        ? '100% ЗАБЛОКОВАНО (-1 HP/5с)'
                        : isAccumulatingRad
                        ? `+${radRatePerMin.toFixed(1)}% / хв`
                        : isDecayingRad
                        ? `${radRatePerMin.toFixed(1)}% / хв (очищення)`
                        : '0% / хв (чиста зона)'}
                    </b>
                  </div>

                  <div className="flex justify-between gap-2">
                    <span className="text-[#87a68f]">Активний захист слотів:</span>
                    <span className="text-emerald-300 font-bold">
                      {dosimetry
                        ? `${dosimetry.effectiveResistPercent}%`
                        : `${Math.round(loadout.totalRadResist * 100)}%`}
                    </span>
                  </div>

                  {dosimetry?.isInsideCloud && (
                    <div className="flex justify-between gap-2">
                      <span className="text-[#87a68f]">Поточна зона:</span>
                      <span
                        className={`font-bold ${
                          dosimetry.anomalyTier === 'core' ? 'text-red-300' : 'text-amber-200'
                        }`}
                      >
                        {dosimetry.anomalyTier === 'core' ? 'Червоний епіцентр' : dosimetry.cloudLabel || 'Аномальна хмара'}
                      </span>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5 text-[11px] pt-0.5 text-[#a3b8a8] leading-relaxed">
                  <div>
                    • <b>До 99%:</b> доза поступово зникає сама після виходу за межі аномальної хмари.
                  </div>
                  <div>
                    • <b>Захист:</b> протигаз, респіратор, ХМЗ, жилет і дозиметр суттєво знижують швидкість опромінення.
                  </div>
                  <div className="text-red-300">
                    • <b>При 100%:</b> починається втрата здоровʼя (-1 HP / 5с), а доза знімається <b>лише спецпрепаратами</b> («Астат-Блок», калію йодид, «Б-190», капсула).
                  </div>
                </div>
              </div>
            )}

            {activePopup === 'hp' && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 border-b border-[#1f3826] pb-2.5 pr-6">
                  <Activity className="w-5 h-5 text-red-400 shrink-0" />
                  <div>
                    <h3 className="font-bold text-slate-100 text-sm">Біометричний стан (HP)</h3>
                    <div className="text-[11px] text-[#8ba893]">Життєздатність організму</div>
                  </div>
                </div>

                <div className="space-y-2 bg-[#09100b] p-3 rounded border border-[#1d2d21] text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#87a68f]">Поточний рівень:</span>
                    <b className="text-slate-100">
                      {player.hp} з {player.maxHp} HP ({hpPercent}%)
                    </b>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#87a68f]">Опромінення:</span>
                    <span className={`font-bold ${isCriticalRadiation ? 'text-red-400' : radValue > 0 ? 'text-amber-300' : 'text-emerald-400'}`}>
                      {isCriticalRadiation ? '100% (-1 HP / 5с)' : radFormatted}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#87a68f]">Захист спорядження:</span>
                    <span className="text-emerald-300 font-bold text-right">
                      Радіо {Math.round(loadout.totalRadResist * 100)}% • Хім {Math.round(loadout.totalChemResist * 100)}%
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#87a68f]">Бонус класу:</span>
                    <span className="text-emerald-400">
                      {player.specialization === 'soldier' ? '+20% макс. HP' : 'Базовий'}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs pt-1 text-[#a3b8a8]">
                  <div className="flex items-center gap-2 text-emerald-300">
                    <Bed className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>
                      <b>Сон у таборі:</b> повне відновлення здоров'я.
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-amber-300">
                    <Crosshair className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>
                      <b>Медикаменти:</b> бинти спиняють кров, а спецпрепарати знімають критичні 100% радіації.
                    </span>
                  </div>
                </div>
              </div>
            )}

            {activePopup === 'hunger' && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 border-b border-[#2b2417] pb-2.5 pr-6">
                  <Flame className="w-5 h-5 text-amber-400 shrink-0" />
                  <div>
                    <h3 className="font-bold text-slate-100 text-sm">Метаболізм та Енергія</h3>
                    <div className="text-[11px] text-[#8ba893]">Запас калорій оператора</div>
                  </div>
                </div>

                <div className="space-y-2 bg-[#09100b] p-3 rounded border border-[#1d2d21] text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#87a68f]">Поточний рівень:</span>
                    <b className="text-amber-300">
                      {player.hunger}% з {player.maxHunger}%
                    </b>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#87a68f]">Витрата на огляд:</span>
                    <span className="text-amber-400 font-bold">-4% за кожний пошук</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#87a68f]">Витрата на марш:</span>
                    <span className="text-slate-200">~1–2% за 100 метрів шляху</span>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs pt-1 text-[#a3b8a8]">
                  <div className="flex items-center gap-2 text-amber-300">
                    <Utensils className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>
                      <b>Харчування:</b> армійський сухпай (+35%), гриби (+18%).
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-red-300">
                    <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                    <span>
                      <b>Виснаження:</b> при 0% голоду починає падати HP.
                    </span>
                  </div>
                </div>
              </div>
            )}

            {activePopup === 'token' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-[#1e3827] pb-2.5 pr-6">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-emerald-400 shrink-0" />
                    <div>
                      <h3 className="font-bold text-emerald-300 text-sm">
                        {TOKEN_CONFIG.name}{' '}
                        <span className="text-[10px] text-amber-300 font-bold">
                          [{TOKEN_CONFIG.status}]
                        </span>
                      </h3>
                      <div className="text-[11px] text-[#8ba893]">Нативний крипто-актив</div>
                    </div>
                  </div>
                  <button
                    onClick={handleCopyTicker}
                    className="text-[11px] text-[#8eb89b] hover:text-white flex items-center gap-1 bg-[#132418] px-2.5 py-1 rounded border border-[#2b5936] shrink-0"
                  >
                    {copied ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copied ? 'OK' : 'Тікер'}
                  </button>
                </div>

                <p className="text-xs text-[#a3b8a8] leading-relaxed">{TOKEN_CONFIG.desc}</p>

                <div className="space-y-2 bg-[#09100b] p-3 rounded border border-[#1d2d21] text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#87a68f]">Статус випуску:</span>
                    <span className="text-amber-400 font-bold">Очікує TGE / Airdrop</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#87a68f]">Поточний баланс:</span>
                    <b className="text-emerald-300">
                      {tokenBalance.toFixed(TOKEN_CONFIG.decimals)} {TOKEN_CONFIG.symbol}
                    </b>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#87a68f]">Мережа:</span>
                    <span className="text-slate-200">SPL / ERC-20 (Dev)</span>
                  </div>
                </div>

                <div className="text-[11px] text-[#7c9984] text-center italic pt-1">
                  * Накопичення токенів почнеться після підключення Web3-контракту.
                </div>
              </div>
            )}

            {activePopup === 'weather' && environment && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 border-b border-[#1f3826] pb-2.5 pr-6">
                  {renderEnvIcon()}
                  <div>
                    <h3 className="font-bold text-slate-100 text-sm">Метеорологія та Час доби</h3>
                    <div className="text-[11px] text-[#8ba893]">
                      {environment.dayPhaseLabel} • Локальний час {environment.localTimeStr}
                    </div>
                  </div>
                </div>

                <div className="space-y-2 bg-[#09100b] p-3 rounded border border-[#1d2d21] text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#87a68f]">Погода в секторі:</span>
                    <b className="text-slate-100">
                      {environment.weatherLabel} (
                      {environment.temperature > 0
                        ? `+${environment.temperature}°C`
                        : `${environment.temperature}°C`}
                      )
                    </b>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#87a68f] flex items-center gap-1">
                      <Wind className="w-3.5 h-3.5 text-emerald-400" /> Вітер:
                    </span>
                    <span className="text-slate-200 font-bold">{environment.windSpeed} км/год</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#87a68f]">Схід / Захід сонця:</span>
                    <span className="text-amber-300 font-bold">
                      {environment.sunriseStr} / {environment.sunsetStr}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 pt-1 border-t border-[#18261c]">
                    <span className="text-[#87a68f] flex items-center gap-1">
                      <Compass className="w-3.5 h-3.5 text-emerald-400" /> Дальність радара:
                    </span>
                    <b
                      className={
                        environment.radarRadiusMeters < 165 ? 'text-amber-300' : 'text-emerald-400'
                      }
                    >
                      {environment.radarRadiusMeters} м{' '}
                      {environment.radarRadiusMeters < 165 ? '(обмежено)' : '(повна)'}
                    </b>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#87a68f]">Швидкість маршу:</span>
                    <b
                      className={
                        environment.speedMultiplier < 1 ? 'text-amber-300' : 'text-emerald-400'
                      }
                    >
                      {Math.round(environment.speedMultiplier * 100)}%
                    </b>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#87a68f]">Витрата ситості:</span>
                    <b
                      className={
                        environment.hungerMultiplier > 1 ? 'text-amber-300' : 'text-emerald-400'
                      }
                    >
                      {Math.round(environment.hungerMultiplier * 100)}%
                    </b>
                  </div>
                  <div className="flex justify-between gap-2 pt-1 border-t border-[#18261c]">
                    <span className="text-[#87a68f]">Зсув аномальних хмар (7г):</span>
                    <b className={anomalyCycle.isPreSurgeWarning ? 'text-rose-400 animate-pulse' : 'text-amber-300'}>
                      {anomalyCycle.formattedRemaining}
                    </b>
                  </div>
                </div>

                <div className="text-[11px] text-[#9eb8a5] leading-relaxed">
                  * Уночі, в туман та опади радіус живого огляду звужується, а мороз і негода
                  збільшують витрату калорій під час переходів.
                </div>
              </div>
            )}

            <button
              onClick={() => setActivePopup(null)}
              className="w-full mt-3.5 py-2.5 bg-[#172b1d] hover:bg-[#223d2b] border border-[#2c5236] text-emerald-300 text-xs font-bold rounded transition"
            >
              Закрити
            </button>
          </div>
        </div>
      )}
    </>
  );
};
