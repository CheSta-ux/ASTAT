import React, { useState, useEffect } from 'react';
import {
  Compass,
  Shield,
  Wrench,
  HeartPulse,
  AlertTriangle,
  CheckCircle2,
  Skull,
  Eye,
  Archive,
  Clock,
  Loader2,
  XCircle,
  ScrollText,
  Zap,
  X
} from 'lucide-react';
import type { AnomalyProfile, AnomalyZoneTier, InventoryItem, Specialization } from '../types/game';
import type { SearchEventChoice, SearchEventScenario } from '../constants/searchEvents';
import { ANOMALY_PROFILE_META } from '../utils/anomalyEngine';
import { ItemIcon } from './ItemIcon';

export interface ActiveSearchEventState {
  scenario: SearchEventScenario;
  sectorName: string;
  sectorBiome: string;
  anomalyProfile?: AnomalyProfile;
  anomalyTier?: AnomalyZoneTier;
  effectiveResistPercent?: number;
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
      id?: string;
      name: string;
      fullText: string;
    };
    chipsFound?: number;
    damageTaken?: number;
    gotBleeding?: boolean;
    gotRadiation?: boolean;
    radDoseGained?: number;
    totalRadiationAfter?: number;
    blockedRadiation?: boolean;
    healedHp?: number;
    gearWear?: Array<{ name: string; slotLabel: string; from: number; to: number }>;
    brokenGearNames?: string[];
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
  let base = 15;
  if (riskLevel === 'high') base = 20;
  else if (riskLevel === 'class') base = 10;

  if (spec === 'scout' && riskLevel !== 'class') {
    base = Math.max(3, Number((base * 0.85).toFixed(1)));
  }
  return base;
};

const getProgressStages = (riskLevel: SearchEventChoice['riskLevel'], isAnomaly: boolean) => {
  if (isAnomaly) {
    if (riskLevel === 'high') {
      return [
        'Прохід крізь іонізований шлейф до центрального розлому...',
        'Фіксація піків випромінювання та пошук стабільної фракції...',
        'Ізоляція аномального зразка та вихід із зони ураження...'
      ];
    }
    return [
      'Замір рівня фону та перевірка векторів аномального поля...',
      'Обережний збір поверхневих фракцій на межі розлому...',
      'Контроль герметичності фільтрів та вихід на чисту ділянку...'
    ];
  }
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

const SearchScenarioIllustration: React.FC<{ scenario: SearchEventScenario }> = ({ scenario }) => {
  const key = scenario.id || scenario.biome;

  // 0. Макро-аномалії (4 профілі)
  if (key === 'anomaly_isotope_crater') {
    return (
      <div className="relative h-24 w-full rounded-lg overflow-hidden border border-rose-700/70 bg-[#12070b] flex items-end justify-between px-3.5 py-2">
        <svg className="absolute inset-0 w-full h-full opacity-80" viewBox="0 0 360 96" fill="none">
          <path d="M20 78 L115 74 L148 52 L180 82 L214 50 L248 74 L340 78" stroke="#fb7185" strokeWidth="2" />
          <circle cx="180" cy="48" r="22" stroke="#34d399" strokeWidth="1.6" strokeDasharray="4 3" />
          <polygon points="180,32 192,48 180,64 168,48" fill="#062919" stroke="#4ade80" strokeWidth="1.8" />
          <line x1="180" y1="12" x2="180" y2="26" stroke="#fda4af" strokeWidth="1.4" />
          <line x1="142" y1="26" x2="156" y2="36" stroke="#fda4af" strokeWidth="1.4" />
          <line x1="218" y1="26" x2="204" y2="36" stroke="#fda4af" strokeWidth="1.4" />
        </svg>
        <span className="relative z-10 text-[9px] font-bold px-2 py-0.5 rounded bg-black/80 border border-rose-600/80 text-rose-300">
          ІЗОТОПНИЙ РОЗЛОМ At-211
        </span>
      </div>
    );
  }

  if (key === 'anomaly_chemical_pocket') {
    return (
      <div className="relative h-24 w-full rounded-lg overflow-hidden border border-lime-700/70 bg-[#0b1207] flex items-end justify-between px-3.5 py-2">
        <svg className="absolute inset-0 w-full h-full opacity-80" viewBox="0 0 360 96" fill="none">
          <path d="M15 72 Q90 86 180 74 T345 72" stroke="#a3e635" strokeWidth="2" />
          <ellipse cx="180" cy="68" rx="68" ry="12" fill="#1a2e0a" stroke="#84cc16" strokeWidth="1.5" />
          <circle cx="152" cy="54" r="7" stroke="#bef264" strokeWidth="1.4" strokeDasharray="3 2" />
          <circle cx="186" cy="44" r="10" stroke="#f59e0b" strokeWidth="1.6" />
          <circle cx="212" cy="56" r="5" stroke="#bef264" strokeWidth="1.4" />
        </svg>
        <span className="relative z-10 text-[9px] font-bold px-2 py-0.5 rounded bg-black/80 border border-lime-600/80 text-lime-300">
          КИСЛОТНА ЛІЙКА ВИКИДУ
        </span>
      </div>
    );
  }

  if (key === 'anomaly_thermal_rift') {
    return (
      <div className="relative h-24 w-full rounded-lg overflow-hidden border border-orange-700/70 bg-[#140b06] flex items-end justify-between px-3.5 py-2">
        <svg className="absolute inset-0 w-full h-full opacity-80" viewBox="0 0 360 96" fill="none">
          <path d="M25 80 L128 76 L160 88 L184 68 L210 86 L236 76 L335 80" stroke="#fb923c" strokeWidth="2.2" />
          <path d="M156 66 Q148 44 160 24 M182 64 Q192 40 178 18 M208 66 Q216 46 204 26" stroke="#f97316" strokeWidth="1.8" strokeLinecap="round" />
          <polygon points="182,52 194,64 182,76 170,64" fill="#3b1606" stroke="#fbbf24" strokeWidth="1.6" />
        </svg>
        <span className="relative z-10 text-[9px] font-bold px-2 py-0.5 rounded bg-black/80 border border-orange-600/80 text-orange-300">
          ЖЕРЛО ТЕРМІЧНОГО РОЗЛОМУ
        </span>
      </div>
    );
  }

  if (key === 'anomaly_gravi_vortex' || scenario.biome === 'anomaly') {
    return (
      <div className="relative h-24 w-full rounded-lg overflow-hidden border border-purple-700/70 bg-[#0d0814] flex items-end justify-between px-3.5 py-2">
        <svg className="absolute inset-0 w-full h-full opacity-80" viewBox="0 0 360 96" fill="none">
          <ellipse cx="180" cy="48" rx="76" ry="26" stroke="#a855f7" strokeWidth="1.5" strokeDasharray="6 4" />
          <ellipse cx="180" cy="48" rx="44" ry="15" stroke="#38bdf8" strokeWidth="1.6" />
          <circle cx="180" cy="48" r="8" fill="#2e1065" stroke="#e879f9" strokeWidth="2" />
          <path d="M128 44 L142 36 L136 52 L152 46" stroke="#7dd3fc" strokeWidth="1.5" />
          <path d="M232 52 L218 60 L224 44 L208 50" stroke="#7dd3fc" strokeWidth="1.5" />
        </svg>
        <span className="relative z-10 text-[9px] font-bold px-2 py-0.5 rounded bg-black/80 border border-purple-600/80 text-purple-300">
          ГРАВІ-ЕЛЕКТРОВИХОР
        </span>
      </div>
    );
  }

  // 1. Ліс: Схрон під корінням
  if (key === 'forest_buried_pack') {
    return (
      <div className="relative h-24 w-full rounded-lg overflow-hidden border border-emerald-800/60 bg-[#07110b] flex items-end justify-between px-3.5 py-2">
        <svg className="absolute inset-0 w-full h-full opacity-70" viewBox="0 0 360 96" fill="none">
          <path d="M36 84 V14 M36 24 L18 40 M36 24 L54 40 M36 38 L14 58 M36 38 L58 58" stroke="#1e462c" strokeWidth="2.5" />
          <path d="M312 84 V18 M312 28 L296 44 M312 28 L328 44 M312 42 L292 60 M312 42 L332 60" stroke="#1e462c" strokeWidth="2.5" />
          <path d="M90 74 Q135 56 180 68 Q225 56 270 74" stroke="#34d399" strokeWidth="2" />
          <path d="M125 66 L108 86 M152 65 L144 90 M208 65 L216 90 M235 66 L252 86" stroke="#286942" strokeWidth="2" />
          <rect x="164" y="69" width="32" height="18" rx="4" fill="#132b1c" stroke="#f59e0b" strokeWidth="1.6" />
          <line x1="142" y1="63" x2="218" y2="63" stroke="#f87171" strokeWidth="1" strokeDasharray="3 3" />
        </svg>
        <span className="relative z-10 text-[9px] font-bold px-2 py-0.5 rounded bg-black/75 border border-emerald-700/70 text-emerald-300">
          СХРОН ПІД КОРІННЯМ
        </span>
      </div>
    );
  }

  // 2. Ліс: Бурелом та стара стоянка
  if (key === 'forest_resin_hollow' || scenario.biome === 'forest') {
    return (
      <div className="relative h-24 w-full rounded-lg overflow-hidden border border-emerald-800/60 bg-[#07110b] flex items-end justify-between px-3.5 py-2">
        <svg className="absolute inset-0 w-full h-full opacity-70" viewBox="0 0 360 96" fill="none">
          <line x1="40" y1="80" x2="170" y2="46" stroke="#2d6a44" strokeWidth="5" strokeLinecap="round" />
          <line x1="140" y1="76" x2="290" y2="54" stroke="#1e462c" strokeWidth="4" strokeLinecap="round" />
          <circle cx="220" cy="74" r="12" stroke="#f59e0b" strokeWidth="1.5" strokeDasharray="4 3" />
          <circle cx="95" cy="58" r="4" fill="#fbbf24" opacity="0.8" />
        </svg>
        <span className="relative z-10 text-[9px] font-bold px-2 py-0.5 rounded bg-black/75 border border-emerald-700/70 text-emerald-300">
          ЛІСОВИЙ БУРЕЛОМ
        </span>
      </div>
    );
  }

  // 3. Дороги: Перекинутий фургон
  if (key === 'road_abandoned_vehicle' || scenario.biome === 'road') {
    return (
      <div className="relative h-24 w-full rounded-lg overflow-hidden border border-amber-800/60 bg-[#0d100e] flex items-end justify-between px-3.5 py-2">
        <svg className="absolute inset-0 w-full h-full opacity-75" viewBox="0 0 360 96" fill="none">
          <line x1="0" y1="82" x2="360" y2="82" stroke="#475569" strokeWidth="2" />
          <line x1="15" y1="86" x2="345" y2="86" stroke="#64748b" strokeWidth="1" strokeDasharray="10 8" />
          <g transform="rotate(-12 185 55)">
            <rect x="115" y="34" width="110" height="40" rx="4" fill="#18221c" stroke="#f59e0b" strokeWidth="1.8" />
            <path d="M225 44 H252 L262 58 V74 H225 Z" fill="#131b16" stroke="#94a3b8" strokeWidth="1.6" />
            <circle cx="142" cy="76" r="8" fill="#090d0a" stroke="#cbd5e1" strokeWidth="2" />
            <circle cx="242" cy="76" r="8" fill="#090d0a" stroke="#cbd5e1" strokeWidth="2" />
          </g>
        </svg>
        <span className="relative z-10 text-[9px] font-bold px-2 py-0.5 rounded bg-black/75 border border-slate-600 text-slate-200">
          ВАНТАЖНИЙ ФУРГОН У КЮВЕТІ
        </span>
      </div>
    );
  }

  // 4. Забудова та руїни: Льох під уламками
  if (key === 'urban_cellar_hatch' || scenario.biome === 'urban') {
    return (
      <div className="relative h-24 w-full rounded-lg overflow-hidden border border-slate-700/80 bg-[#0b0e10] flex items-end justify-between px-3.5 py-2">
        <svg className="absolute inset-0 w-full h-full opacity-75" viewBox="0 0 360 96" fill="none">
          <path d="M45 82 V26 L72 36 L95 22 L120 44 V82" stroke="#64748b" strokeWidth="2" />
          <path d="M245 82 V34 L272 20 L300 40 L320 30 V82" stroke="#64748b" strokeWidth="2" />
          <rect x="142" y="54" width="76" height="30" rx="2" fill="#06090b" stroke="#34d399" strokeWidth="1.8" />
          <line x1="154" y1="62" x2="206" y2="62" stroke="#34d399" strokeWidth="1.4" />
          <line x1="154" y1="70" x2="206" y2="70" stroke="#34d399" strokeWidth="1.4" />
          <line x1="154" y1="78" x2="206" y2="78" stroke="#34d399" strokeWidth="1.4" />
          <line x1="142" y1="54" x2="118" y2="34" stroke="#f59e0b" strokeWidth="2.5" />
        </svg>
        <span className="relative z-10 text-[9px] font-bold px-2 py-0.5 rounded bg-black/75 border border-slate-600 text-slate-200">
          ЗАСИПАНИЙ ЛЬОХ
        </span>
      </div>
    );
  }

  // 5. Промзона: Силова розподільча шафа в цеху
  if (key === 'industrial_power_cabinet' || scenario.biome === 'industrial') {
    return (
      <div className="relative h-24 w-full rounded-lg overflow-hidden border border-cyan-800/60 bg-[#080e12] flex items-end justify-between px-3.5 py-2">
        <svg className="absolute inset-0 w-full h-full opacity-80" viewBox="0 0 360 96" fill="none">
          <rect x="135" y="12" width="90" height="72" rx="3" fill="#0d171e" stroke="#22d3ee" strokeWidth="1.8" />
          <line x1="180" y1="12" x2="180" y2="84" stroke="#22d3ee" strokeWidth="1.2" />
          <rect x="145" y="20" width="25" height="16" stroke="#34d399" strokeWidth="1.3" />
          <rect x="145" y="44" width="25" height="24" stroke="#f59e0b" strokeWidth="1.3" />
          <path d="M202 26 L193 44 H204 L196 64" stroke="#fbbf24" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M80 84 C95 62 115 62 135 62" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="4 3" />
          <path d="M225 62 C245 62 265 62 280 84" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="4 3" />
        </svg>
        <span className="relative z-10 text-[9px] font-bold px-2 py-0.5 rounded bg-black/75 border border-cyan-700/70 text-cyan-300">
          СИЛОВА ЕЛЕКТРОШАФА
        </span>
      </div>
    );
  }

  // 6. Берег / заплави: Герметичний контейнер в очереті
  if (key === 'coast_washed_crate' || scenario.biome === 'coast') {
    return (
      <div className="relative h-24 w-full rounded-lg overflow-hidden border border-teal-800/60 bg-[#071112] flex items-end justify-between px-3.5 py-2">
        <svg className="absolute inset-0 w-full h-full opacity-75" viewBox="0 0 360 96" fill="none">
          <path d="M0 64 Q45 56 90 64 T180 64 T270 64 T360 64" stroke="#22d3ee" strokeWidth="1.6" />
          <path d="M0 76 Q45 68 90 76 T180 76 T270 76 T360 76" stroke="#0891b2" strokeWidth="1.4" />
          <g transform="rotate(8 180 54)">
            <rect x="152" y="38" width="56" height="28" rx="4" fill="#102629" stroke="#f59e0b" strokeWidth="1.8" />
            <line x1="168" y1="38" x2="168" y2="66" stroke="#f59e0b" strokeWidth="1.2" />
            <line x1="192" y1="38" x2="192" y2="66" stroke="#f59e0b" strokeWidth="1.2" />
          </g>
          <path d="M72 84 L66 36 M82 84 L86 40 M278 84 L274 34 M288 84 L294 42" stroke="#34d399" strokeWidth="1.6" />
        </svg>
        <span className="relative z-10 text-[9px] font-bold px-2 py-0.5 rounded bg-black/75 border border-teal-700/70 text-teal-300">
          ГЕРМЕТИЧНИЙ КОНТЕЙНЕР
        </span>
      </div>
    );
  }

  // 7. Поля та височини: Спостережний пост
  return (
    <div className="relative h-24 w-full rounded-lg overflow-hidden border border-emerald-800/60 bg-[#09110c] flex items-end justify-between px-3.5 py-2">
      <svg className="absolute inset-0 w-full h-full opacity-75" viewBox="0 0 360 96" fill="none">
        <path d="M0 76 Q90 62 180 74 T360 70" stroke="#2d6a44" strokeWidth="2" />
        <path d="M125 74 L145 46 H215 L235 74 Z" fill="#122117" stroke="#34d399" strokeWidth="1.8" />
        <rect x="164" y="54" width="32" height="12" rx="2" fill="#09120c" stroke="#f59e0b" strokeWidth="1.5" />
        <path d="M85 74 Q95 64 105 74 T125 74" stroke="#94a3b8" strokeWidth="1.2" />
        <path d="M235 74 Q245 64 255 74 T275 74" stroke="#94a3b8" strokeWidth="1.2" />
      </svg>
      <span className="relative z-10 text-[9px] font-bold px-2 py-0.5 rounded bg-black/75 border border-emerald-700/70 text-emerald-300">
        СПОСТЕРЕЖНИЙ ПОСТ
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
  const {
    scenario,
    sectorName,
    anomalyProfile,
    anomalyTier,
    effectiveResistPercent = 0,
    inProgress,
    resolved
  } = eventState;
  const specMeta = SPEC_LABELS[specialization];
  const hasMoreAttempts = typeof searchesLeft === 'number' && searchesLeft > 0;
  const isAnomaly = Boolean(anomalyProfile || scenario.biome === 'anomaly');
  const profileMeta = anomalyProfile ? ANOMALY_PROFILE_META[anomalyProfile] : null;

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
        const stages = getProgressStages(inProgress.choice.riskLevel, isAnomaly);
        const stageIdx = percent < 35 ? 0 : percent < 75 ? 1 : 2;
        return { remainingSec, percent, activeStageText: stages[stageIdx] };
      })()
    : null;

  const handleDismissModal = () => {
    if (inProgress && onCancelSearch) {
      onCancelSearch();
    } else {
      onClose();
    }
  };

  return (
    <div
      onClick={handleDismissModal}
      className={`${
        embedded ? 'absolute inset-0' : 'fixed inset-0'
      } z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 font-mono animate-in fade-in duration-200`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`bg-[#0d1510] border-2 ${
          isAnomaly ? 'border-rose-500/70' : 'border-[#2e5739]'
        } rounded-xl max-w-lg w-full p-4 sm:p-5 shadow-[0_0_40px_rgba(0,0,0,0.9)] space-y-3.5 max-h-[90dvh] overflow-y-auto`}
      >
        <div className="border-b border-[#1f3626] pb-3 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-emerald-400 font-bold">
              {isAnomaly ? (
                <Zap className="w-3.5 h-3.5 text-rose-400 animate-pulse shrink-0" />
              ) : (
                <Eye className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="truncate">РОЗВІДКА СЕКТОРА // {sectorName}</span>
            </div>
            <h3 className="text-base sm:text-lg font-bold text-slate-100 mt-1">
              {scenario.title}
            </h3>
          </div>

          <button
            type="button"
            onClick={handleDismissModal}
            title={inProgress ? 'Перервати обшук' : 'Закрити'}
            aria-label="Закрити вікно розвідки"
            className="text-[#7a9e85] hover:text-white p-1.5 rounded-lg hover:bg-[#16271c] border border-transparent hover:border-[#2e5739] transition shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isAnomaly && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#140e12] border border-rose-800/60 text-[11px]">
            <div className="flex items-center gap-1.5">
              <span
                className={`text-[9.5px] font-extrabold px-2 py-0.5 rounded border uppercase ${
                  anomalyTier === 'core'
                    ? 'bg-rose-950 border-rose-500 text-rose-200 animate-pulse'
                    : profileMeta?.badgeClass || 'bg-amber-950 border-amber-600 text-amber-200'
                }`}
              >
                {anomalyTier === 'core' ? 'ЯДРО АНОМАЛІЇ (x2.5 АРТ)' : 'ШЛЕЙФ АНОМАЛІЇ'}
              </span>
              {profileMeta && (
                <span className="text-slate-300 font-semibold">{profileMeta.label}</span>
              )}
            </div>

            <span
              className={`font-bold flex items-center gap-1 ${
                effectiveResistPercent >= 50
                  ? 'text-emerald-300'
                  : effectiveResistPercent > 0
                  ? 'text-amber-300'
                  : 'text-rose-400'
              }`}
            >
              <Shield className="w-3.5 h-3.5 shrink-0" />
              <span>Захист: {effectiveResistPercent}%</span>
            </span>
          </div>
        )}

        <SearchScenarioIllustration scenario={scenario} />

        <div
          className={`bg-[#121d16] border-l-2 ${
            isAnomaly ? 'border-rose-500' : 'border-emerald-500'
          } p-3 rounded-r-lg text-xs sm:text-[13px] text-[#bfd1c3] leading-relaxed`}
        >
          {scenario.situation}
        </div>

        {!inProgress && !resolved ? (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-[#7fa188] font-bold">
              <span>Оберіть тактику обшуку (-4% ситості):</span>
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
                  className={`w-full text-left p-3 rounded-lg border transition active:scale-[0.99] flex flex-col gap-1.5 shadow cursor-pointer ${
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
                className="w-full py-2 bg-[#1a1414] hover:bg-[#291b1b] border border-red-900/70 text-red-300/90 font-semibold text-xs rounded-lg transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Перервати обшук та повернутися на карту</span>
              </button>
            )}
          </div>
        ) : resolved ? (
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
                    <span className="text-red-300">НЕБЕЗПЕКА // УРАЖЕННЯ</span>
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

              <div className="pt-2 border-t border-white/10 space-y-2 text-xs">
                {resolved.foundItem && (
                  <div className="flex items-center gap-2.5 text-emerald-300 font-bold bg-[#0b1710] p-2 rounded-lg border border-emerald-700/50">
                    <ItemIcon
                      id={resolved.foundItem.id}
                      type={resolved.foundItem.type}
                      imageUrl={resolved.foundItem.imageUrl}
                      alt={resolved.foundItem.name}
                      size="sm"
                    />
                    <span>
                      Отримано: {resolved.foundItem.name} (+{resolved.foundItem.count || 1})
                    </span>
                  </div>
                )}

                {resolved.foundClueItem && (
                  <div className="p-2.5 rounded-lg bg-cyan-950/70 border border-cyan-500/80 text-cyan-100 space-y-1.5 shadow">
                    <div className="flex items-center gap-2.5 font-bold text-cyan-300">
                      <ItemIcon
                        id={resolved.foundClueItem.id || 'secret_clue'}
                        type="quest"
                        alt={resolved.foundClueItem.name}
                        size="sm"
                      />
                      <span className="flex items-center gap-1.5">
                        <ScrollText className="w-4 h-4 shrink-0 text-cyan-400" />
                        <span>Знайдено зачіпку: «{resolved.foundClueItem.name}»</span>
                      </span>
                    </div>
                    <div className="text-[11px] text-cyan-100/90 italic leading-relaxed pl-1">
                      {resolved.foundClueItem.fullText}
                    </div>
                  </div>
                )}

                {resolved.chipsFound && resolved.chipsFound > 0 && (
                  <div className="flex items-center gap-2.5 text-amber-300 font-bold bg-[#141f16] p-2 rounded-lg border border-emerald-700/40">
                    <ItemIcon id="microchip" type="chips" size="xs" />
                    <span>Додатково знайдено схем: +{resolved.chipsFound} шт.</span>
                  </div>
                )}

                {resolved.foreignStashLoot && (
                  <div className="p-2.5 rounded-lg bg-amber-950/60 border border-amber-500/70 text-amber-200 space-y-1.5">
                    <div className="flex items-center gap-1.5 font-bold text-amber-300">
                      <Archive className="w-4 h-4 shrink-0" />
                      <span>
                        Виявлено прихований схрон виживанця «{resolved.foreignStashLoot.ownerCallsign}»!
                      </span>
                    </div>
                    {resolved.foreignStashLoot.takenItem && (
                      <div className="flex items-center gap-2 text-[11px] pl-1 pt-0.5">
                        <ItemIcon
                          id={resolved.foreignStashLoot.takenItem.id}
                          type={resolved.foreignStashLoot.takenItem.type}
                          imageUrl={resolved.foreignStashLoot.takenItem.imageUrl}
                          alt={resolved.foreignStashLoot.takenItem.name}
                          size="xs"
                        />
                        <span>
                          Забрано зі схрону: <b>{resolved.foreignStashLoot.takenItem.name}</b> (+
                          {resolved.foreignStashLoot.takenItem.count})
                        </span>
                      </div>
                    )}
                    {resolved.foreignStashLoot.takenCoins > 0 && (
                      <div className="text-[11px] pl-5">
                        • Знайдено схем у підсумку: <b>+{resolved.foreignStashLoot.takenCoins} шт.</b>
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

                {(resolved.radDoseGained && resolved.radDoseGained > 0) || resolved.gotRadiation ? (
                  <div className={`font-bold ${resolved.gotRadiation ? 'text-red-300 animate-pulse' : 'text-amber-300'}`}>
                    {resolved.gotRadiation
                      ? `☢️ ДОСЯГНУТО 100% ОПРОМІНЕННЯ (+${resolved.radDoseGained || 0}%)! Потрібен спецпрепарат!`
                      : `☣️ Отримано дозу радіації: +${resolved.radDoseGained}% (Рівень: ${resolved.totalRadiationAfter ?? resolved.radDoseGained}%)`}
                  </div>
                ) : null}

                {resolved.blockedRadiation && !resolved.gotRadiation && !resolved.radDoseGained && (
                  <div className="text-emerald-300 font-semibold flex items-center gap-1.5 text-[11px]">
                    <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Активний захист спорядження нейтралізував викид радіації!</span>
                  </div>
                )}

                {resolved.gearWear && resolved.gearWear.length > 0 && (
                  <div className="p-2 rounded bg-black/35 border border-white/10 space-y-1 text-[11px] text-[#9eb8a5]">
                    <div className="text-[10px] uppercase tracking-wider font-bold text-[#789680]">
                      Амортизація активного захисту:
                    </div>
                    {resolved.gearWear.map((gw, i) => (
                      <div key={i} className="flex items-center justify-between gap-2">
                        <span className="truncate">
                          [{gw.slotLabel}] {gw.name}
                        </span>
                        <span
                          className={`font-bold shrink-0 ${
                            gw.to === 0
                              ? 'text-red-400'
                              : gw.to < 25
                              ? 'text-amber-300'
                              : 'text-slate-200'
                          }`}
                        >
                          {gw.from}% → {gw.to}%
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {resolved.brokenGearNames && resolved.brokenGearNames.length > 0 && (
                  <div className="p-2 rounded bg-red-950/70 border border-red-500/80 text-red-200 text-[11px] font-bold">
                    ⚠️ Зношено до 0% (захист вимкнено): {resolved.brokenGearNames.join(', ')}. Підлатайте скотчем у рюкзаку!
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={onContinue || onClose}
                className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs sm:text-sm rounded-lg transition shadow-lg active:scale-95 cursor-pointer"
              >
                {hasMoreAttempts
                  ? `Продовжити (ще ${searchesLeft} спр.)`
                  : 'Продовжити'}
              </button>

              {hasMoreAttempts && (
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-2 bg-[#142218] hover:bg-[#1c3022] border border-[#2b4a33] text-[#9ebda6] font-semibold text-xs rounded-lg transition active:scale-95 cursor-pointer"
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
