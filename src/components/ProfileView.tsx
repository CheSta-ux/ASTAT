import React from 'react';
import type { Coordinates, PlayerStats, Specialization } from '../types/game';
import {
  formatRadiationPercent,
  getPlayerRadiationLevel,
  type LiveDosimetrySnapshot
} from '../utils/radiationEngine';

interface ProfileViewProps {
  player: PlayerStats;
  campCoords: Coordinates | null;
  dosimetry?: LiveDosimetrySnapshot;
  userEmail?: string | null;
  onSignOut?: () => void;
}

const SPEC_SKILLS: Record<
  Specialization,
  {
    primaryTitle: string;
    primaryDesc: string;
    secondaryTitle: string;
    secondaryDesc: string;
  }
> = {
  scout: {
    primaryTitle: 'Легка хода (Розвідник)',
    primaryDesc: 'Збільшує швидкість маршу на +25% (до 11.2 км/год), скорочує час обшуку на 15% та розширює нічний радар.',
    secondaryTitle: 'Орієнтування на місцевості',
    secondaryDesc: 'Швидше пересування пересіченою місцевістю Полісся.'
  },
  soldier: {
    primaryTitle: 'Загартований боєць (Штурмовик)',
    primaryDesc: 'Максимальний запас здоровʼя збільшено на +20% (120 HP).',
    secondaryTitle: 'Бойова пильність',
    secondaryDesc: 'Зменшує шкоду від пасток і засідок на 33%.'
  },
  medic: {
    primaryTitle: 'Польова хірургія (Медик)',
    primaryDesc: 'Бинти та турнікети відновлюють на +50% більше здоровʼя.',
    secondaryTitle: 'Детоксикація',
    secondaryDesc: 'Застосування «Астат-Блоку» додатково відновлює +15 HP.'
  },
  engineer: {
    primaryTitle: 'Польова фортифікація (Технік)',
    primaryDesc: 'Перенесення базового табору коштує на 50% дешевше (50 схем замість 100).',
    secondaryTitle: 'Інженерний розрахунок',
    secondaryDesc: 'Оптимізація витрат ресурсів на облаштування позицій.'
  }
};

export const ProfileView: React.FC<ProfileViewProps> = ({
  player,
  campCoords,
  dosimetry,
  userEmail,
  onSignOut
}) => {
  const skills = SPEC_SKILLS[player.specialization] || SPEC_SKILLS.scout;
  const radRaw = dosimetry ? dosimetry.dosePercent : getPlayerRadiationLevel(player);
  const radFormatted = dosimetry ? dosimetry.formattedDose : formatRadiationPercent(radRaw);
  const isExposedOrIrradiated = radRaw >= 0.05 || Boolean(dosimetry?.isInsideCloud);

  return (
    <div className="bg-[#101712] border border-[#233327] rounded-lg p-5 shadow-xl flex-1 flex flex-col md:flex-row gap-6">
      <div className="w-full md:w-1/3 bg-[#131c15] border border-[#233527] rounded p-4 flex flex-col items-center text-center justify-between">
        <div className="w-full">
          <div className="flex flex-col items-center text-center">
            <div className="w-20 h-20 rounded-full border-2 border-emerald-500/60 bg-[#122417] flex items-center justify-center shadow-[0_0_15px_rgba(16,185,129,0.2)] mb-3">
              <span className="text-3xl">🪖</span>
            </div>

            <h2 className="text-lg font-bold text-slate-100 tracking-wide font-mono">
              {player.callsign || player.name}
            </h2>
            <div className="text-[11px] text-[#558261] font-mono mt-0.5">
              ПОЗИВНИЙ В ЕФІРІ
            </div>

            <div className="text-xs text-emerald-400 font-bold uppercase tracking-wider mt-1.5">
              КЛАС:{' '}
              {player.specialization === 'scout'
                ? 'РОЗВІДНИК ПУСТОШІВ'
                : player.specialization === 'soldier'
                ? 'ШТУРМОВИК'
                : player.specialization === 'medic'
                ? 'ПОЛЬОВИЙ МЕДИК'
                : 'ТЕХНІК-ІНЖЕНЕР'}
            </div>
          </div>

          <div className="w-full mt-4 pt-3 border-t border-[#202f23] text-left text-xs space-y-2">
            <div className="flex justify-between">
              <span className="text-[#6d8574]">Громадянство:</span>
              <span className="font-semibold text-slate-200">{player.citizenship}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6d8574]">Макс. здоровʼя:</span>
              <span className="font-semibold text-emerald-400">{player.maxHp} HP</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6d8574]">Опромінення:</span>
              <span
                className={`font-semibold ${
                  radRaw >= 100
                    ? 'text-red-400'
                    : isExposedOrIrradiated
                    ? 'text-amber-300'
                    : 'text-emerald-400'
                }`}
              >
                {radFormatted}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6d8574]">Досліджено секторів:</span>
              <span className="font-semibold text-slate-200">{player.exploredCount}</span>
            </div>
            <div className="flex flex-col pt-1 border-t border-[#1c291f]">
              <span className="text-[#6d8574]">GPS-координати Бази:</span>
              <span className="font-mono text-emerald-300 font-semibold text-[11px]">
                {campCoords
                  ? `${campCoords.lat.toFixed(5)}° N, ${campCoords.lng.toFixed(5)}° E`
                  : 'Не розбито (польовий режим)'}
              </span>
            </div>
            {userEmail && (
              <div className="flex flex-col pt-1 border-t border-[#1c291f]">
                <span className="text-[#6d8574]">Обліковий запис:</span>
                <span className="font-mono text-slate-200 text-[11px] truncate">{userEmail}</span>
              </div>
            )}
          </div>
        </div>

        {onSignOut && (
          <button
            type="button"
            onClick={onSignOut}
            className="w-full mt-4 py-2 px-3 bg-red-950/60 hover:bg-red-900/80 border border-red-700/70 text-red-200 text-xs font-bold rounded transition"
          >
            Вийти з облікового запису
          </button>
        )}
      </div>

      <div className="flex-1 flex flex-col justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider border-b border-[#233527] pb-2">
            Пасивні навички та спеціалізація
          </h3>
          <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="bg-[#131d16] p-3 rounded border border-[#223326]">
              <div className="font-bold text-emerald-300">{skills.primaryTitle}</div>
              <div className="text-[#7d9984] mt-1">{skills.primaryDesc}</div>
            </div>
            <div className="bg-[#131d16] p-3 rounded border border-[#223326]">
              <div className="font-bold text-yellow-300">{skills.secondaryTitle}</div>
              <div className="text-[#7d9984] mt-1">{skills.secondaryDesc}</div>
            </div>
          </div>

          <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider border-b border-[#233527] pb-2 mt-6">
            Діючі стани виживання
          </h3>
          <div className="mt-3 space-y-2 text-xs">
            {player.conditions.length === 0 && !isExposedOrIrradiated && (
              <div className="text-[#657d6b] italic">Немає активних статусних ефектів. Стан стабільний.</div>
            )}
            {player.conditions.includes('comfort') && (
              <div className="bg-[#132619] border border-emerald-600/50 p-2.5 rounded text-emerald-200">
                <b>🏠 Домашній затишок:</b> Відновлення сил у Базовому Таборі. Захищає від виснаження.
              </div>
            )}
            {player.conditions.includes('bleeding') && (
              <div className="bg-[#291111] border border-red-600/50 p-2.5 rounded text-red-200">
                <b>🩸 Глибока кровотеча:</b> Кожні 15 секунд знімає 2 HP та збільшує час будь-якого переходу вдвічі. Зупиняється бинтами, турнікетом або антисептиками.
              </div>
            )}
            {radRaw >= 100 ? (
              <div className="bg-[#2b1212] border border-red-500/80 p-3 rounded text-red-200 animate-pulse space-y-1.5">
                <div className="flex items-center justify-between font-bold">
                  <span>☢️ Гострий променевий синдром (100%)</span>
                  <span>-1 HP / 5с</span>
                </div>
                <div className="w-full h-2 bg-black/50 rounded-full overflow-hidden">
                  <div className="h-full bg-red-500 w-full" />
                </div>
                <div>
                  Природне очищення за межами хмари заблоковано. Прийміть спецпрепарат у Рюкзаку («Астат-Блок», калію йодид, «Б-190» або стабілізаційну капсулу).
                </div>
              </div>
            ) : isExposedOrIrradiated ? (
              <div className="bg-[#241b0c] border border-amber-500/70 p-3 rounded text-amber-100 space-y-1.5">
                <div className="flex items-center justify-between font-bold">
                  <span>☣️ Доза опромінення: {radFormatted}</span>
                  {dosimetry && (
                    <span className={dosimetry.ratePerMinute > 0 ? 'text-amber-300' : 'text-emerald-300'}>
                      {dosimetry.ratePerMinute > 0
                        ? `+${dosimetry.ratePerMinute.toFixed(1)}%/хв`
                        : `${dosimetry.ratePerMinute.toFixed(1)}%/хв (очищення)`}
                    </span>
                  )}
                </div>
                <div className="w-full h-2 bg-black/50 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      dosimetry && dosimetry.ratePerMinute < 0 ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                    style={{ width: `${Math.max(3, Math.min(100, radRaw))}%` }}
                  />
                </div>
                <div className="text-[11px] text-amber-200/90">
                  Зростає під час перебування під аномальною хмарою (сповільнюється активним захистом) і поступово спадає до 0% за межами радіоактивної зони.
                </div>
              </div>
            ) : null}
            {player.conditions.includes('zombified') && (
              <div className="bg-[#2d0f0f] border-2 border-red-600/80 p-3 rounded text-red-200 shadow-[0_0_15px_rgba(220,38,38,0.3)] space-y-1">
                <div className="font-bold flex items-center gap-1.5 text-red-400">
                  💀 Зомбований (Країна походження: {player.citizenship})
                </div>
                <div className="text-[11px] text-red-300 leading-relaxed">
                  {player.aggressorReason || 'Держава визнана агресором або військовим пособником агресії проти України.'}
                </div>
                <div className="text-[10px] text-red-400 font-semibold pt-1 border-t border-red-900/60">
                  Незмивне клеймо. Штраф -80% до знайдених схем. Лікуванню не підлягає.
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};