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

const SearchScenarioIllustration: React.FC<{ scenarioId: string; biome: string }> = ({ scenarioId, biome }) => {
  // 1. Ліс: Схрон під корінням або бурелом
  if (scenarioId === 'forest_buried_pack' || (biome === 'forest' && scenarioId !== 'forest_resin_hollow')) {
    return (
      <div className="relative h-28 w-full rounded-lg overflow-hidden border border-emerald-800/60 bg-[#07110b] flex items-end justify-between px-3.5 py-2">
        <svg className="absolute inset-0 w-full h-full opacity-65" viewBox="0 0 360 112" fill="none">
          {/* Силуети сосен */}
          <path d="M36 96 V18 M36 28 L18 46 M36 28 L54 46 M36 44 L14 66 M36 44 L58 66" stroke="#1e462c" strokeWidth="2.5" />
          <path d="M312 96 V22 M312 32 L296 50 M312 32 L328 50 M312 48 L292 68 M312 48 L332 68" stroke="#1e462c" strokeWidth="2.5" />
          {/* Коріння та підземна ніша зі схроном */}
          <path d="M90 86 Q135 66 180 78 Q225 66 270 86" stroke="#34d399" strokeWidth="2" />
          <path d="M125 76 L108 98 M152 75 L144 102 M208 75 L216 102 M235 76 L252 98" stroke="#286942" strokeWidth="2" />
          {/* Рюкзак у ямі */}
          <rect x="164" y="81" width="32" height="20" rx="4" fill="#132b1c" stroke="#f59e0b" strokeWidth="1.6" />
          <line x1="172" y1="81" x2="172" y2="101" stroke="#f59e0b" strokeWidth="1.2" />
          <line x1="188" y1="81" x2="188" y2="101" stroke="#f59e0b" strokeWidth="1.2" />
          {/* Розтяжка */}
          <line x1="142" y1="74" x2="218" y2="74" stroke="#f87171" strokeWidth="1" strokeDasharray="3 3" />
        </svg>
        <span className="relative z-10 text-[9.5px] font-bold px-2 py-0.5 rounded bg-black/75 border border-emerald-700/70 text-emerald-300">
          СХРОН // КОРІННЯ
        </span>
        <span className="relative z-10 text-[9.5px] font-bold px-2 py-0.5 rounded bg-red-950/80 border border-red-700/70 text-red-300">
          УВАГА: РОЗТЯЖКА
        </span>
      </div>
    );
  }

  // 2. Ліс: Бурелом та стара стоянка
  if (scenarioId === 'forest_resin_hollow' || biome === 'forest') {
    return (
      <div className="relative h-28 w-full rounded-lg overflow-hidden border border-emerald-800/60 bg-[#07110b] flex items-end justify-between px-3.5 py-2">
        <svg className="absolute inset-0 w-full h-full opacity-65" viewBox="0 0 360 112" fill="none">
          <line x1="40" y1="92" x2="170" y2="54" stroke="#2d6a44" strokeWidth="5" strokeLinecap="round" />
          <line x1="140" y1="88" x2="290" y2="64" stroke="#1e462c" strokeWidth="4" strokeLinecap="round" />
          {/* Згасле вогнище */}
          <circle cx="220" cy="86" r="14" stroke="#f59e0b" strokeWidth="1.5" strokeDasharray="4 3" />
          <path d="M214 86 L226 86 M220 80 L220 92" stroke="#f59e0b" strokeWidth="1.5" />
          <circle cx="95" cy="68" r="4" fill="#fbbf24" opacity="0.8" />
        </svg>
        <span className="relative z-10 text-[9.5px] font-bold px-2 py-0.5 rounded bg-black/75 border border-emerald-700/70 text-emerald-300">
          БУРЕЛОМ // СТОЯНКА
        </span>
        <span className="relative z-10 text-[9.5px] font-bold px-2 py-0.5 rounded bg-amber-950/80 border border-amber-700/70 text-amber-300">
          СЛІДИ ЖИВИЦІ
        </span>
      </div>
    );
  }

  // 3. Дороги: Перекинутий фургон
  if (scenarioId === 'road_abandoned_vehicle' || biome === 'road') {
    return (
      <div className="relative h-28 w-full rounded-lg overflow-hidden border border-amber-800/60 bg-[#0d100e] flex items-end justify-between px-3.5 py-2">
        <svg className="absolute inset-0 w-full h-full opacity-70" viewBox="0 0 360 112" fill="none">
          {/* Дорожнє полотно */}
          <line x1="0" y1="94" x2="360" y2="94" stroke="#475569" strokeWidth="2" />
          <line x1="15" y1="98" x2="345" y2="98" stroke="#64748b" strokeWidth="1" strokeDasharray="10 8" />
          {/* Нахилений кузов фургона */}
          <g transform="rotate(-12 185 65)">
            <rect x="115" y="42" width="110" height="44" rx="4" fill="#18221c" stroke="#f59e0b" strokeWidth="1.8" />
            <path d="M225 52 H252 L262 68 V86 H225 Z" fill="#131b16" stroke="#94a3b8" strokeWidth="1.6" />
            <circle cx="142" cy="88" r="9" fill="#090d0a" stroke="#cbd5e1" strokeWidth="2" />
            <circle cx="242" cy="88" r="9" fill="#090d0a" stroke="#cbd5e1" strokeWidth="2" />
          </g>
        </svg>
        <span className="relative z-10 text-[9.5px] font-bold px-2 py-0.5 rounded bg-black/75 border border-slate-600 text-slate-200">
          КЮВЕТ // ВАНТАЖНИЙ ФУРГОН
        </span>
        <span className="relative z-10 text-[9.5px] font-bold px-2 py-0.5 rounded bg-amber-950/80 border border-amber-700/70 text-amber-300">
          ЗАДНІЙ ВІДСІК ВІДКРИТО
        </span>
      </div>
    );
  }

  // 4. Забудова та руїни: Льох під уламками
  if (scenarioId === 'urban_cellar_hatch' || biome === 'urban') {
    return (
      <div className="relative h-28 w-full rounded-lg overflow-hidden border border-slate-700/80 bg-[#0b0e10] flex items-end justify-between px-3.5 py-2">
        <svg className="absolute inset-0 w-full h-full opacity-70" viewBox="0 0 360 112" fill="none">
          {/* Зруйновані стіни */}
          <path d="M45 92 V32 L72 44 L95 28 L120 52 V92" stroke="#64748b" strokeWidth="2" />
          <path d="M245 92 V42 L272 26 L300 48 L320 38 V92" stroke="#64748b" strokeWidth="2" />
          {/* Спуск у льох */}
          <rect x="142" y="64" width="76" height="34" rx="2" fill="#06090b" stroke="#34d399" strokeWidth="1.8" />
          <line x1="154" y1="72" x2="206" y2="72" stroke="#34d399" strokeWidth="1.4" />
          <line x1="154" y1="80" x2="206" y2="80" stroke="#34d399" strokeWidth="1.4" />
          <line x1="154" y1="88" x2="206" y2="88" stroke="#34d399" strokeWidth="1.4" />
          {/* Відкинута ляда */}
          <line x1="142" y1="64" x2="118" y2="42" stroke="#f59e0b" strokeWidth="2.5" />
        </svg>
        <span className="relative z-10 text-[9.5px] font-bold px-2 py-0.5 rounded bg-black/75 border border-slate-600 text-slate-200">
          РУЇНИ // ПІДЗЕМНИЙ ЛЬОХ
        </span>
        <span className="relative z-10 text-[9.5px] font-bold px-2 py-0.5 rounded bg-emerald-950/80 border border-emerald-700/70 text-emerald-300">
          ВХІД У ПІДВАЛ
        </span>
      </div>
    );
  }

  // 5. Промзона: Силова розподільча шафа
  if (scenarioId === 'industrial_power_cabinet' || biome === 'industrial') {
    return (
      <div className="relative h-28 w-full rounded-lg overflow-hidden border border-cyan-800/60 bg-[#080e12] flex items-end justify-between px-3.5 py-2">
        <svg className="absolute inset-0 w-full h-full opacity-75" viewBox="0 0 360 112" fill="none">
          {/* Корпус електрошафи */}
          <rect x="135" y="16" width="90" height="80" rx="3" fill="#0d171e" stroke="#22d3ee" strokeWidth="1.8" />
          <line x1="180" y1="16" x2="180" y2="96" stroke="#22d3ee" strokeWidth="1.2" />
          {/* Схеми та шини всередині */}
          <rect x="145" y="26" width="25" height="18" stroke="#34d399" strokeWidth="1.3" />
          <rect x="145" y="52" width="25" height="28" stroke="#f59e0b" strokeWidth="1.3" />
          {/* Блискавка високої напруги */}
          <path d="M202 32 L193 52 H204 L196 74" stroke="#fbbf24" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          {/* Кабелі */}
          <path d="M80 96 C95 72 115 72 135 72" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="4 3" />
          <path d="M225 72 C245 72 265 72 280 96" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="4 3" />
        </svg>
        <span className="relative z-10 text-[9.5px] font-bold px-2 py-0.5 rounded bg-black/75 border border-cyan-700/70 text-cyan-300">
          ЦЕХ // СИЛОВИЙ ЩИТ 380V
        </span>
        <span className="relative z-10 text-[9.5px] font-bold px-2 py-0.5 rounded bg-amber-950/80 border border-amber-700/70 text-amber-300">
          ЗАЛИШКОВИЙ ЗАРЯД
        </span>
      </div>
    );
  }

  // 6. Берег / заплави: Контейнер в очереті
  if (scenarioId === 'coast_washed_crate' || biome === 'coast') {
    return (
      <div className="relative h-28 w-full rounded-lg overflow-hidden border border-teal-800/60 bg-[#071112] flex items-end justify-between px-3.5 py-2">
        <svg className="absolute inset-0 w-full h-full opacity-70" viewBox="0 0 360 112" fill="none">
          {/* Хвилі води */}
          <path d="M0 74 Q45 66 90 74 T180 74 T270 74 T360 74" stroke="#22d3ee" strokeWidth="1.6" />
          <path d="M0 86 Q45 78 90 86 T180 86 T270 86 T360 86" stroke="#0891b2" strokeWidth="1.4" />
          {/* Герметичний контейнер */}
          <g transform="rotate(8 180 62)">
            <rect x="152" y="46" width="56" height="30" rx="4" fill="#102629" stroke="#f59e0b" strokeWidth="1.8" />
            <line x1="168" y1="46" x2="168" y2="76" stroke="#f59e0b" strokeWidth="1.2" />
            <line x1="192" y1="46" x2="192" y2="76" stroke="#f59e0b" strokeWidth="1.2" />
          </g>
          {/* Очерет */}
          <path d="M72 94 L66 44 M82 94 L86 48 M278 94 L274 42 M288 94 L294 50" stroke="#34d399" strokeWidth="1.6" />
        </svg>
        <span className="relative z-10 text-[9.5px] font-bold px-2 py-0.5 rounded bg-black/75 border border-teal-700/70 text-teal-300">
          МІЛКОВОДДЯ // КОНТЕЙНЕР
        </span>
        <span className="relative z-10 text-[9.5px] font-bold px-2 py-0.5 rounded bg-cyan-950/80 border border-cyan-700/70 text-cyan-300">
          ГЕРМЕТИЧНИЙ КОРПУС
        </span>
      </div>
    );
  }

  // 7. Поля та височини: Спостережний пост
  return (
    <div className="relative h-28 w-full rounded-lg overflow-hidden border border-emerald-800/60 bg-[#09110c] flex items-end justify-between px-3.5 py-2">
      <svg className="absolute inset-0 w-full h-full opacity-70" viewBox="0 0 360 112" fill="none">
        <path d="M0 88 Q90 72 180 84 T360 80" stroke="#2d6a44" strokeWidth="2" />
        {/* Бліндаж / укріплення */}
        <path d="M125 84 L145 54 H215 L235 84 Z" fill="#122117" stroke="#34d399" strokeWidth="1.8" />
        <rect x="164" y="62" width="32" height="14" rx="2" fill="#09120c" stroke="#f59e0b" strokeWidth="1.5" />
        {/* Колючий дріт */}
        <path d="M85 84 Q95 74 105 84 T125 84" stroke="#94a3b8" strokeWidth="1.2" />
        <path d="M235 84 Q245 74 255 84 T275 84" stroke="#94a3b8" strokeWidth="1.2" />
      </svg>
      <span className="relative z-10 text-[9.5px] font-bold px-2 py-0.5 rounded bg-black/75 border border-emerald-700/70 text-emerald-300">
        ПЕРИМЕТР // ПОЛЬОВИЙ ПОСТ
      </span>
      <span className="relative z-10 text-[9.5px] font-bold px-2 py-0.5 rounded bg-amber-950/80 border border-amber-700/70 text-amber-300">
        УКРІПЛЕНА ТОЧКА
      </span>
    </div>
  );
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
  const { scenario, sectorName, sectorBiome, inProgress, resolved } = eventState;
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

        {/* Тактична ілюстрація локації обшуку */}
        <SearchScenarioIllustration scenarioId={scenario.id} biome={sectorBiome} />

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