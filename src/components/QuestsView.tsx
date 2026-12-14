import React, { useState, useEffect, useMemo } from 'react';
import {
  ClipboardList,
  Compass,
  BookOpen,
  CheckCircle2,
  Gift,
  Sparkles,
  HelpCircle,
  MapPin,
  Copy,
  Check,
  Navigation,
  Lock
} from 'lucide-react';
import type { PlayerQuestsMap, QuestCategory, RevealedLoreTarget } from '../types/game';
import { GAME_QUESTS } from '../constants/quests';
import { ItemIcon } from './ItemIcon';

interface QuestsViewProps {
  questsState: PlayerQuestsMap;
  onClaimReward: (questId: string) => void;
  onLocateTarget?: (target: RevealedLoreTarget) => void;
}

const LoreQuestVisual: React.FC<{ questId: string; imageUrl?: string }> = ({ questId, imageUrl }) => {
  if (imageUrl) {
    return (
      <div className="relative h-28 w-full rounded-lg overflow-hidden border border-amber-800/60 bg-black">
        <img src={imageUrl} alt={questId} className="w-full h-full object-cover opacity-80" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#131d16] via-transparent to-transparent" />
      </div>
    );
  }

  switch (questId) {
    case 'lore_find_lab':
      return (
        <div className="relative h-28 w-full rounded-lg overflow-hidden border border-amber-800/50 bg-[#070d0a] flex items-center justify-between px-4">
          <svg className="absolute inset-0 w-full h-full opacity-35" viewBox="0 0 320 110" fill="none">
            <path d="M0 85 H95 L115 65 H210 L230 85 H320" stroke="#f59e0b" strokeWidth="1.5" />
            <rect x="122" y="24" width="76" height="40" rx="3" stroke="#34d399" strokeWidth="1.5" />
            <circle cx="160" cy="44" r="11" stroke="#f59e0b" strokeWidth="1.5" strokeDasharray="3 3" />
            <line x1="20" y1="20" x2="90" y2="20" stroke="#34d399" strokeWidth="1" opacity="0.5" />
            <line x1="230" y1="20" x2="300" y2="20" stroke="#34d399" strokeWidth="1" opacity="0.5" />
          </svg>
          <div className="relative z-10 text-[10px] font-mono text-emerald-400/90 space-y-1">
            <div className="font-bold tracking-widest">SEC_LEVEL // -2</div>
            <div className="text-amber-300/80">ISOTOPE: At-211 [UNSTABLE]</div>
          </div>
          <div className="relative z-10 px-2.5 py-1 rounded bg-amber-950/80 border border-amber-500/60 text-[10px] font-bold text-amber-200">
            ORION-7
          </div>
        </div>
      );

    case 'lore_chip_trader':
      return (
        <div className="relative h-28 w-full rounded-lg overflow-hidden border border-amber-800/50 bg-[#080e0c] flex items-center justify-between px-4">
          <svg className="absolute inset-0 w-full h-full opacity-40" viewBox="0 0 320 110" fill="none">
            <path d="M0 55 Q40 20 80 55 T160 55 T240 55 T320 55" stroke="#34d399" strokeWidth="1.8" />
            <path
              d="M0 55 Q40 85 80 55 T160 55 T240 55 T320 55"
              stroke="#f59e0b"
              strokeWidth="1.2"
              strokeDasharray="4 4"
            />
          </svg>
          <div className="relative z-10 text-[10px] font-mono text-amber-300 space-y-1">
            <div className="font-bold tracking-widest">CALLSIGN // ПАЙЩИК</div>
            <div className="text-emerald-300/80">ENCRYPTED BURST SIGNAL</div>
          </div>
          <div className="relative z-10 px-2.5 py-1 rounded bg-emerald-950/80 border border-emerald-500/60 text-[10px] font-bold text-emerald-200">
            SILICON BROKER
          </div>
        </div>
      );

    case 'lore_artifact_trader':
      return (
        <div className="relative h-28 w-full rounded-lg overflow-hidden border border-purple-800/50 bg-[#0b0912] flex items-center justify-between px-4">
          <svg className="absolute inset-0 w-full h-full opacity-45" viewBox="0 0 320 110" fill="none">
            <polygon points="160,14 192,55 160,96 128,55" stroke="#c084fc" strokeWidth="1.6" />
            <polygon points="160,28 180,55 160,82 140,55" stroke="#f59e0b" strokeWidth="1.2" />
            <circle cx="160" cy="55" r="34" stroke="#a855f7" strokeWidth="1" strokeDasharray="3 4" />
          </svg>
          <div className="relative z-10 text-[10px] font-mono text-purple-300 space-y-1">
            <div className="font-bold tracking-widest">BLACK MARKET // FRACTIONS</div>
            <div className="text-amber-300/80">BARTER: ANOMALY SHARDS</div>
          </div>
          <div className="relative z-10 px-2.5 py-1 rounded bg-purple-950/80 border border-purple-500/60 text-[10px] font-bold text-purple-200">
            COLLECTOR
          </div>
        </div>
      );

    default:
      return (
        <div className="relative h-28 w-full rounded-lg overflow-hidden border border-cyan-800/50 bg-[#070d10] flex items-center justify-between px-4">
          <svg className="absolute inset-0 w-full h-full opacity-45" viewBox="0 0 320 110" fill="none">
            <circle cx="160" cy="55" r="14" stroke="#22d3ee" strokeWidth="1.6" />
            <circle cx="160" cy="55" r="28" stroke="#f59e0b" strokeWidth="1.2" strokeDasharray="5 4" />
            <circle cx="160" cy="55" r="44" stroke="#34d399" strokeWidth="1" strokeDasharray="2 5" />
          </svg>
          <div className="relative z-10 text-[10px] font-mono text-cyan-300 space-y-1">
            <div className="font-bold tracking-widest">GRAV-RESONANCE // T½ 7.2H</div>
            <div className="text-amber-300/80">EPICENTER TRIANGULATION</div>
          </div>
          <div className="relative z-10 px-2.5 py-1 rounded bg-cyan-950/80 border border-cyan-500/60 text-[10px] font-bold text-cyan-200">
            ANOMALY CORE
          </div>
        </div>
      );
  }
};

export const QuestsView: React.FC<QuestsViewProps> = ({
  questsState,
  onClaimReward,
  onLocateTarget
}) => {
  const tutorialQuests = useMemo(() => GAME_QUESTS.filter((q) => q.category === 'tutorial'), []);
  const loreQuests = useMemo(() => GAME_QUESTS.filter((q) => q.category === 'lore'), []);

  // Коли всі навчальні квести виконані та нагороди забрані — вкладка «Навчальні» зникає назавжди
  const allTutorialsClaimed = useMemo(
    () => tutorialQuests.length > 0 && tutorialQuests.every((q) => Boolean(questsState[q.id]?.claimed)),
    [tutorialQuests, questsState]
  );

  const [activeCategory, setActiveCategory] = useState<QuestCategory>(() =>
    allTutorialsClaimed ? 'lore' : 'tutorial'
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (allTutorialsClaimed && activeCategory === 'tutorial') {
      setActiveCategory('lore');
    }
  }, [allTutorialsClaimed, activeCategory]);

  const tutorialReadyCount = tutorialQuests.filter(
    (q) => questsState[q.id]?.completed && !questsState[q.id]?.claimed
  ).length;
  const loreReadyCount = loreQuests.filter(
    (q) => questsState[q.id]?.completed && !questsState[q.id]?.claimed
  ).length;

  // Навчальні квести сортуємо: спочатку активні/незавершені, а всі завершені (claimed) — компактно в кінці списку
  const sortedTutorialQuests = useMemo(() => {
    return [...tutorialQuests].sort((a, b) => {
      const aClaimed = Boolean(questsState[a.id]?.claimed);
      const bClaimed = Boolean(questsState[b.id]?.claimed);
      if (aClaimed !== bClaimed) return aClaimed ? 1 : -1;
      return a.order - b.order;
    });
  }, [tutorialQuests, questsState]);

  const displayedQuests = activeCategory === 'tutorial' && !allTutorialsClaimed ? sortedTutorialQuests : loreQuests;

  const handleCopyCoords = (questId: string, lat: number, lng: number) => {
    navigator.clipboard.writeText(`${lat.toFixed(5)}, ${lng.toFixed(5)}`);
    setCopiedId(questId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="bg-[#101712] border border-[#233327] rounded-lg p-4 md:p-6 shadow-xl space-y-5 flex-1">
      {/* Шапка розділу */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#1f3024] pb-4">
        <div>
          <h2 className="text-base md:text-lg font-bold text-slate-100 flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-emerald-400" />
            <span>Журнал директив та протоколів</span>
          </h2>
          <p className="text-xs text-[#88a38f] mt-0.5">
            {allTutorialsClaimed
              ? 'Базовий вишкіл завершено • Активні глобальні директиви Астату-211'
              : 'Виконуйте базові протоколи виживання та розкривайте таємниці ізотопу Астат-211'}
          </p>
        </div>

        {/* Перемикач категорій (приховує «Навчальні», якщо всі вони виконані) */}
        {!allTutorialsClaimed ? (
          <div className="grid grid-cols-2 sm:flex bg-[#0a110c] border border-[#1f3024] p-1 rounded-lg shrink-0 gap-1">
            <button
              type="button"
              onClick={() => setActiveCategory('tutorial')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                activeCategory === 'tutorial'
                  ? 'bg-[#1b3623] text-emerald-200 border border-emerald-500/60 shadow'
                  : 'text-[#7c9984] hover:text-slate-200'
              }`}
            >
              <Compass className="w-3.5 h-3.5 text-emerald-400" />
              <span>Навчальні</span>
              {tutorialReadyCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-emerald-500 text-black text-[10px] font-extrabold">
                  {tutorialReadyCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveCategory('lore')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                activeCategory === 'lore'
                  ? 'bg-[#261d12] text-amber-200 border border-amber-500/60 shadow'
                  : 'text-[#7c9984] hover:text-slate-200'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-400" />
              <span>Глобальні (Лор)</span>
              {loreReadyCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-black text-[10px] font-extrabold">
                  {loreReadyCount}
                </span>
              )}
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#261d12] border border-amber-500/60 text-amber-200 text-xs font-bold shrink-0">
            <BookOpen className="w-3.5 h-3.5 text-amber-400" />
            <span>Глобальні директиви (Лор)</span>
          </div>
        )}
      </div>

      {/* Список карток завдань */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        {displayedQuests.map((quest) => {
          const state = questsState[quest.id] || {
            progress: 0,
            completed: false,
            claimed: false,
            phase: 1,
            targetVisited: false
          };
          const progress = Math.min(quest.targetValue, state.progress);
          const percent = Math.round((progress / quest.targetValue) * 100);
          const isLore = quest.category === 'lore';
          const target = state.revealedTarget;
          const isPhase2 = isLore && (state.phase === 2 || state.targetVisited);

          // ЗГОРНУТИЙ ВИГЛЯД для завершеного навчального квесту (лише пункт, назва та статус)
          if (!isLore && state.claimed) {
            return (
              <div
                key={quest.id}
                className="lg:col-span-2 rounded-lg px-3.5 py-2.5 bg-[#0c130e] border border-[#1a291e] flex items-center justify-between gap-3 opacity-75"
              >
                <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                  <span className="text-[9.5px] uppercase tracking-wider font-bold px-2 py-0.5 rounded bg-emerald-950/40 border border-emerald-800/50 text-emerald-400/90 shrink-0">
                    {quest.subtitle}
                  </span>
                  <span className="text-xs sm:text-sm font-bold text-slate-300 truncate">
                    {quest.title}
                  </span>
                </div>
                <span className="text-[10.5px] font-bold text-emerald-400 flex items-center gap-1 shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Завершено
                </span>
              </div>
            );
          }

          return (
            <div
              key={quest.id}
              className={`rounded-xl p-4 border flex flex-col justify-between transition shadow-lg ${
                isPhase2
                  ? 'bg-[#101c17] border-cyan-500/80 shadow-[0_0_20px_rgba(34,211,238,0.12)]'
                  : state.completed
                  ? isLore
                    ? 'bg-[#1c1710] border-amber-500/90 shadow-[0_0_20px_rgba(245,158,11,0.15)]'
                    : 'bg-[#122418] border-emerald-500/90 shadow-[0_0_20px_rgba(16,185,129,0.15)]'
                  : 'bg-[#131d16] border-[#263a2c]'
              }`}
            >
              <div className="space-y-2.5">
                {isLore && <LoreQuestVisual questId={quest.id} imageUrl={quest.imageUrl} />}

                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded border ${
                      isPhase2
                        ? 'bg-cyan-950/60 border-cyan-600/70 text-cyan-300'
                        : isLore
                        ? 'bg-amber-950/50 border-amber-700/70 text-amber-300'
                        : 'bg-emerald-950/50 border-emerald-700/70 text-emerald-300'
                    }`}
                  >
                    {isPhase2 ? 'ГЛОБАЛЬНА ДИРЕКТИВА • ЕТАП 2' : quest.subtitle}
                  </span>

                  {isPhase2 ? (
                    <span className="text-[10px] font-bold text-cyan-300 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Етап 2 активний
                    </span>
                  ) : state.claimed ? (
                    <span className="text-[10px] font-bold text-amber-300 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" /> Прибудьте на точку
                    </span>
                  ) : state.completed ? (
                    <span className="text-[10px] font-bold text-amber-300 flex items-center gap-1 animate-pulse">
                      <Sparkles className="w-3.5 h-3.5" /> Нагорода готова
                    </span>
                  ) : (
                    <span className="text-[11px] font-mono font-bold text-slate-300">
                      {progress} / {quest.targetValue} {quest.unitLabel}
                    </span>
                  )}
                </div>

                <h3 className="text-sm sm:text-base font-bold text-slate-100">
                  {isPhase2 && quest.phase2Title ? quest.phase2Title : quest.title}
                </h3>
                <p className="text-xs text-[#9cb5a2] leading-relaxed">
                  {isPhase2 && quest.phase2Description ? quest.phase2Description : quest.description}
                </p>

                {quest.loreNote && !isPhase2 && (
                  <div className="p-2.5 rounded bg-[#0b110d] border-l-2 border-amber-500/80 text-[11px] text-amber-200/90 italic leading-relaxed">
                    {quest.loreNote}
                  </div>
                )}

                {/* Розсекречені координати цілі */}
                {target && (
                  <div
                    className={`p-3 rounded-lg border space-y-2 ${
                      isPhase2
                        ? 'bg-[#091518] border-cyan-600/60'
                        : 'bg-[#091610] border-emerald-500/80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] uppercase tracking-wider font-bold text-emerald-300 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{target.targetName}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyCoords(quest.id, target.lat, target.lng)}
                        className="text-[10px] px-2 py-0.5 rounded bg-[#14291d] hover:bg-[#1e3d2b] border border-emerald-600/60 text-emerald-200 flex items-center gap-1"
                      >
                        {copiedId === quest.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedId === quest.id ? 'Скопійовано' : 'GPS'}</span>
                      </button>
                    </div>

                    <div className="text-xs font-mono font-bold text-amber-300">
                      {target.lat.toFixed(5)}° N, {target.lng.toFixed(5)}° E
                    </div>

                    {target.secretNote && (
                      <div className="text-[11px] text-[#9ec2a8] italic leading-snug">
                        {target.secretNote}
                      </div>
                    )}

                    {!isPhase2 && (
                      <div className="text-[10.5px] text-amber-300/95 bg-amber-950/40 border border-amber-600/50 rounded px-2 py-1">
                        📦 Прибудьте у цей сектор на карті, щоб забрати спецнагороду та перейти до Етапу 2.
                      </div>
                    )}

                    {onLocateTarget && (
                      <button
                        type="button"
                        onClick={() => onLocateTarget(target)}
                        className="w-full py-1.5 bg-emerald-600 hover:bg-emerald-500 text-black font-bold text-xs rounded flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        <span>Показати точку на мапі</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Прогрес-бар */}
                {!isPhase2 && (
                  <div className="pt-1">
                    <div className="w-full bg-[#090f0b] h-2 rounded-full overflow-hidden border border-[#1f3325]">
                      <div
                        className={`h-full transition-all duration-500 ${
                          state.claimed ? 'bg-emerald-600' : isLore ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Підказка */}
                {!state.claimed && (
                  <div className="text-[11px] text-[#7a9982] flex items-start gap-1.5 pt-0.5">
                    <HelpCircle className="w-3.5 h-3.5 text-emerald-400/80 shrink-0 mt-0.5" />
                    <span>{quest.hint}</span>
                  </div>
                )}
              </div>

              {/* Блок нагороди */}
              <div className="mt-4 pt-3 border-t border-[#1e2e23] flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="text-[#73917b] font-semibold">Нагорода:</span>
                  {quest.reward.microchips && quest.reward.microchips > 0 && (
                    <span
                      className={`px-2 py-0.5 rounded border font-bold flex items-center gap-1.5 ${
                        state.claimed
                          ? 'bg-[#101c14] border-emerald-800/50 text-emerald-400/70'
                          : 'bg-[#16261b] border-[#2d5238] text-emerald-300'
                      }`}
                    >
                      <ItemIcon id="microchip" type="chips" size="xs" className="w-4 h-4 rounded" />
                      <span>+{quest.reward.microchips} схем</span>
                      {state.claimed && <Check className="w-3 h-3 ml-0.5" />}
                    </span>
                  )}
                  {quest.reward.items?.map((item) => {
                    const isItemLockedAtTarget = isLore && !isPhase2;
                    return (
                      <span
                        key={item.id}
                        title={
                          isItemLockedAtTarget
                            ? 'Видається після прибуття у сектор за розшифрованими координатами'
                            : undefined
                        }
                        className={`px-2 py-0.5 rounded border font-semibold flex items-center gap-1.5 ${
                          isPhase2
                            ? 'bg-cyan-950/40 border-cyan-700/60 text-cyan-200'
                            : isItemLockedAtTarget
                            ? 'bg-amber-950/40 border-amber-600/60 text-amber-200'
                            : 'bg-[#16221a] border-[#2a4532] text-slate-200'
                        }`}
                      >
                        <ItemIcon
                          id={item.id}
                          type={item.type}
                          imageUrl={item.imageUrl}
                          alt={item.name}
                          size="xs"
                          className="w-4 h-4 rounded"
                        />
                        {isItemLockedAtTarget && <Lock className="w-3 h-3 text-amber-400 shrink-0" />}
                        <span>
                          {item.name} x{item.count}
                          {isItemLockedAtTarget ? ' (на точці)' : ''}
                        </span>
                      </span>
                    );
                  })}
                </div>

                {state.completed && !state.claimed && (
                  <button
                    type="button"
                    onClick={() => onClaimReward(quest.id)}
                    className="px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs rounded-lg flex items-center gap-1.5 shadow-lg active:scale-95 transition cursor-pointer"
                  >
                    <Gift className="w-3.5 h-3.5" />
                    <span>{isLore ? 'Розшифрувати координати' : 'Забрати нагороду'}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}; 