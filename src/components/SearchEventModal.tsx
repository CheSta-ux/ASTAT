import React, { useState, useEffect } from 'react';
import {
  Compass,
  Shield,
  Wrench,
  HeartPulse,
  AlertTriangle,
  CheckCircle2,
  Package,
  Skull,
  Sparkles,
  Eye,
  Archive,
  Clock,
  Loader2,
  XCircle,
  ScrollText
} from 'lucide-react';
import type { InventoryItem, Specialization } from '../types/game';
import type { SearchEventChoice, SearchEventScenario } from '../constants/searchEvents';

export interface ActiveSearchEventState {
  scenario: SearchEventScenario;
  sectorName: string;
  sectorBiome: string;
  inProgress?: {
    choice: SearchEventChoice;
    startedAt: number;
    endsAt: number;
    totalSeconds: number;
  };
  resolved?: {
    outcome: 'loot' | 'trap' | 'empty';
    narrative: string;
    foundItem?: InventoryItem;
    foundClueItem?: {
      name: string;
      fullText: string;
    };
    chipsFound?: number;
    damageTaken?: number;
    gotBleeding?: boolean;
    gotRadiation?: boolean;
    healedHp?: number;
    foreignStashLoot?: {
      ownerCallsign: string;
      takenItem?: InventoryItem;
      takenCoins: number;
    };
  };
}

interface SearchEventModalProps {
  eventState: ActiveSearchEventState;
  specialization: Specialization;
  searchesLeft?: number;
  onSelectChoice: (choice: SearchEventChoice) => void;
  onCancelSearch?: () => void;
  onContinue?: () => void;
  onClose: () => void;
  embedded?: boolean;
}

const SPEC_LABELS: Record<Specialization, { label: string; icon: React.ReactNode }> = {
  scout: { label: 'НАВИЧКА РОЗВІДНИКА', icon: <Compass className="w-3.5 h-3.5 text-emerald-400" /> },
  soldier: { label: 'НАВИЧКА ШТУРМОВИКА', icon: <Shield className="w-3.5 h-3.5 text-amber-400" /> },
  engineer: { label: 'НАВИЧКА ТЕХНІКА', icon: <Wrench className="w-3.5 h-3.5 text-cyan-400" /> },
  medic: { label: 'НАВИЧКА МЕДИКА', icon: <HeartPulse className="w-3.5 h-3.5 text-rose-400" /> }
};

const getSearchDurationSeconds = (riskLevel: SearchEventChoice['riskLevel'], spec: Specialization): number => {
  let base = 22;
  if (riskLevel === 'high') base = 32;
  else if (riskLevel === 'class') base = 14;
  else base = 20;

  if (spec === 'scout' && riskLevel !== 'class') {
    base = Math.max(10, Math.round(base * 0.8));
  }
  return base;
};

const getProgressStages = (riskLevel: SearchEventChoice['riskLevel']) => {
  if (riskLevel === 'high') {
    return [
      'Проникнення в глибину обʼєкта та розчищення уламків...',
      'Перевірка прихованих порожнин і завалених ніш...',
      'Огляд вцілілих ящиків та оцінка стану знахідок...'
    ];
  }
  if (riskLevel === 'class') {
    return [
      'Застосування професійних тактичних навичок огляду...',
      'Швидка нейтралізація загроз та перевірка схованок...',
      'Фіксація та пакування придатних ресурсів...'
    ];
  }
  return [
    'Обережний огляд периметра та підходів...',
    'Перевірка поверхневих укриттів і залишків спорядження...',
    'Завершення розвідки точки...'
  ];
};

export const SearchEventModal: React.FC<SearchEventModalProps> = ({
  eventState,
  specialization,
  searchesLeft,
  onSelectChoice,
  onCancelSearch,
  onContinue,
  onClose,
  embedded = false
}) => {
  const { scenario, sectorName, inProgress, resolved } = eventState;
  const specMeta = SPEC_LABELS[specialization];
  const hasMoreAttempts = typeof searchesLeft === 'number' && searchesLeft > 0;

  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!inProgress) return;
    setNow(Date.now());
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 250);
    return () => clearInterval(interval);
  }, [inProgress]);

  const progressStats = inProgress
    ? (() => {
        const totalMs = Math.max(1000, inProgress.endsAt - inProgress.startedAt);
        const elapsedMs = Math.max(0, now - inProgress.startedAt);
        const remainingSec = Math.max(0, Math.ceil((inProgress.endsAt - now) / 1000));
        const percent = Math.min(100, Math.max(0, Math.round((elapsedMs / totalMs) * 100)));
        const stages = getProgressStages(inProgress.choice.riskLevel);
        const stageIdx = percent < 35 ? 0 : percent < 75 ? 1 : 2;
        return { remainingSec, percent, activeStageText: stages[stageIdx] };
      })()
    : null;

  return (
    <div
      className={`${
        embedded ? 'absolute inset-0' : 'fixed inset-0'
      } z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 font-mono animate-in fade-in duration-200`}
    >
      <div className="bg-[#0d1510] border-2 border-[#2e5739] rounded-xl max-w-lg w-full p-4 sm:p-5 shadow-[0_0_40px_rgba(0,0,0,0.9)] space-y-4 max-h-[90dvh] overflow-y-auto">
        {/* Заголовок події */}
        <div className="border-b border-[#1f3626] pb-3">
          <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-widest text-emerald-400 font-bold">
            <span className="flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span>РОЗВІДКА СЕКТОРА // {sectorName}</span>
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-bold text-slate-100 mt-1">
            {scenario.title}
          </h3>
        </div>

        {/* Опис ситуації */}
        <div className="bg-[#121d16] border-l-2 border-emerald-500 p-3 rounded-r-lg text-xs sm:text-[13px] text-[#bfd1c3] leading-relaxed">
          {scenario.situation}
        </div>

        {/* Етап 1: Вибір тактики дій */}
        {!inProgress && !resolved ? (
          <div className="space-y-2.5">
            <div className="text-[11px] uppercase tracking-wider text-[#7fa188] font-bold">
              Оберіть тактику обшуку:
            </div>

            {scenario.choices.map((choice) => {
              const isClassChoice = choice.riskLevel === 'class';
              const isHighRisk = choice.riskLevel === 'high';
              const estSeconds = getSearchDurationSeconds(choice.riskLevel, specialization);

              return (
                <button
                  key={choice.id}
                  type="button"
                  onClick={() => onSelectChoice(choice)}
                  className={`w-full text-left p-3 rounded-lg border transition active:scale-[0.99] flex flex-col gap-1.5 shadow ${
                    isClassChoice
                      ? 'bg-[#11261b] hover:bg-[#173626] border-emerald-500/80 text-emerald-100'
                      : isHighRisk
                      ? 'bg-[#1c1611] hover:bg-[#291f17] border-amber-600/70 text-amber-100'
                      : 'bg-[#141e17] hover:bg-[#1c2b21] border-[#2b4532] text-slate-100'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-xs sm:text-sm leading-snug">
                      {choice.label}
                    </span>
                    {isClassChoice ? (
                      <span className="text-[9.5px] font-bold px-2 py-0.5 rounded bg-emerald-950 border border-emerald-500 text-emerald-300 flex items-center gap-1 shrink-0">
                        {specMeta.icon}
                        <span>{specMeta.label}</span>
                      </span>
                    ) : isHighRisk ? (
                      <span className="text-[9.5px] font-bold px-2 py-0.5 rounded bg-amber-950 border border-amber-600 text-amber-300 shrink-0">
                        РИЗИК / ЦІННИЙ ЛУТ
                      </span>
                    ) : (
                      <span className="text-[9.5px] font-bold px-2 py-0.5 rounded bg-[#18261c] border border-[#2f4d37] text-[#97b89f] shrink-0">
                        ОБЕРЕЖНО
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#92ad99]">
                    <span>{choice.sublabel}</span>
                    <span className="text-emerald-300 font-bold flex items-center gap-1 shrink-0">
                      <Clock className="w-3 h-3" /> ~{estSeconds}с
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : inProgress && progressStats ? (
          /* Етап 2: Активний процес обшуку в реальному часі */
          <div className="space-y-3.5 animate-in fade-in duration-200">
            <div className="p-4 rounded-lg bg-[#09120c] border border-emerald-600/70 space-y-3 shadow-inner">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-xs sm:text-sm font-bold text-emerald-300">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-400 shrink-0" />
                  <span>ТРИВАЄ ОБШУК ЛОКАЦІЇ...</span>
                </span>
                <span className="text-sm font-bold text-amber-300 bg-amber-950/60 border border-amber-600/60 px-2.5 py-0.5 rounded">
                  {progressStats.remainingSec} с
                </span>
              </div>

              <div className="text-xs text-[#9cb8a4]">
                Обрана тактика: <b className="text-slate-100">{inProgress.choice.label}</b>
              </div>

              {/* Прогрес-бар */}
              <div className="w-full bg-[#132117] h-2.5 rounded-full overflow-hidden border border-[#284a32] p-0.5">
                <div
                  className="bg-emerald-400 h-full rounded-full transition-all duration-200 shadow-[0_0_10px_rgba(52,211,153,0.75)]"
                  style={{ width: `${progressStats.percent}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#7ca186]">
                <span className="italic animate-pulse">{progressStats.activeStageText}</span>
                <b className="text-emerald-300 shrink-0 ml-2">{progressStats.percent}%</b>
              </div>
            </div>

            {onCancelSearch && (
              <button
                type="button"
                onClick={onCancelSearch}
                className="w-full py-2 bg-[#1a1414] hover:bg-[#291b1b] border border-red-900/70 text-red-300/90 font-semibold text-xs rounded-lg transition flex items-center justify-center gap-1.5"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Перервати обшук та повернутися на карту</span>
              </button>
            )}
          </div>
        ) : resolved ? (
          /* Етап 3: Результат обраної дії */
          <div className="space-y-3 animate-in fade-in duration-200">
            <div
              className={`p-3.5 rounded-lg border space-y-2.5 ${
                resolved.outcome === 'trap'
                  ? 'bg-[#261010] border-red-500/80 text-red-100'
                  : resolved.outcome === 'loot'
                  ? 'bg-[#112619] border-emerald-500/80 text-emerald-100'
                  : 'bg-[#151e18] border-[#2d4534] text-slate-200'
              }`}
            >
              <div className="flex items-center gap-2 font-bold text-xs sm:text-sm">
                {resolved.outcome === 'trap' ? (
                  <>
                    <Skull className="w-5 h-5 text-red-400 shrink-0" />
                    <span className="text-red-300">НЕБЕЗПЕКА // ПАСТКА СПРАЦЮВАЛА</span>
                  </>
                ) : resolved.outcome === 'loot' ? (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    <span className="text-emerald-300">ОБШУК ЗАВЕРШЕНО // ЗНАХІДКА</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
                    <span className="text-amber-200">ОБШУК ЗАВЕРШЕНО // ПОРОЖНЬО</span>
                  </>
                )}
              </div>

              <p className="text-xs leading-relaxed opacity-95">
                {resolved.narrative}
              </p>

              {/* Деталі нагороди або шкоди */}
              <div className="pt-2 border-t border-white/10 space-y-2 text-xs">
                {resolved.foundItem && (
                  <div className="flex items-center gap-2 text-emerald-300 font-bold">
                    <Package className="w-4 h-4 shrink-0" />
                    <span>
                      Отримано: {resolved.foundItem.name} (+{resolved.foundItem.count || 1})
                    </span>
                  </div>
                )}

                {resolved.foundClueItem && (
                  <div className="p-2.5 rounded bg-cyan-950/70 border border-cyan-500/80 text-cyan-100 space-y-1 shadow">
                    <div className="flex items-center gap-1.5 font-bold text-cyan-300">
                      <ScrollText className="w-4 h-4 shrink-0 text-cyan-400" />
                      <span>Знайдено зачіпку: «{resolved.foundClueItem.name}»</span>
                    </div>
                    <div className="text-[11px] text-cyan-100/90 italic leading-relaxed pl-5">
                      {resolved.foundClueItem.fullText}
                    </div>
                  </div>
                )}

                {resolved.chipsFound && resolved.chipsFound > 0 && (
                  <div className="flex items-center gap-2 text-amber-300 font-bold">
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>Додатково знайдено мікросхем: +{resolved.chipsFound} шт.</span>
                  </div>
                )}

                {resolved.foreignStashLoot && (
                  <div className="p-2 rounded bg-amber-950/60 border border-amber-500/70 text-amber-200 space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-amber-300">
                      <Archive className="w-4 h-4 shrink-0" />
                      <span>
                        Виявлено прихований схрон виживанця «{resolved.foreignStashLoot.ownerCallsign}»!
                      </span>
                    </div>
                    {resolved.foreignStashLoot.takenItem && (
                      <div className="text-[11px] pl-5">
                        • Забрано зі схрону: <b>{resolved.foreignStashLoot.takenItem.name}</b> (+
                        {resolved.foreignStashLoot.takenItem.count})
                      </div>
                    )}
                    {resolved.foreignStashLoot.takenCoins > 0 && (
                      <div className="text-[11px] pl-5">
                        • Знайдено мікросхем у підсумку: <b>+{resolved.foreignStashLoot.takenCoins} шт.</b>
                      </div>
                    )}
                  </div>
                )}

                {resolved.healedHp && resolved.healedHp > 0 && (
                  <div className="flex items-center gap-2 text-emerald-300 font-bold">
                    <HeartPulse className="w-4 h-4 shrink-0" />
                    <span>Польова обробка: +{resolved.healedHp} HP</span>
                  </div>
                )}

                {resolved.damageTaken && resolved.damageTaken > 0 && (
                  <div className="text-red-300 font-bold">
                    🩸 Отримано шкоди: -{resolved.damageTaken} HP
                    {resolved.gotBleeding ? ' та глибоку кровотечу!' : ''}
                  </div>
                )}

                {resolved.gotRadiation && (
                  <div className="text-amber-300 font-bold">
                    ☣️ Зафіксовано променеве опромінення!
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={onContinue || onClose}
                className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs sm:text-sm rounded-lg transition shadow-lg active:scale-95"
              >
                {hasMoreAttempts
                  ? `Продовжити (ще ${searchesLeft} спр.)`
                  : 'Продовжити'}
              </button>

              {hasMoreAttempts && (
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-2 bg-[#142218] hover:bg-[#1c3022] border border-[#2b4a33] text-[#9ebda6] font-semibold text-xs rounded-lg transition active:scale-95"
                >
                  Завершити огляд (на карту)
                </button>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};