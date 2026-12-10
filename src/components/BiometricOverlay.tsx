import React from 'react';
import type { PlayerStats } from '../types/game';

interface BiometricOverlayProps {
  player: PlayerStats;
}

export const BiometricOverlay: React.FC<BiometricOverlayProps> = ({ player }) => {
  const isCriticalHp = player.hp > 0 && player.hp <= 25;
  const isUnconscious = player.hp <= 0 || player.conditions.includes('unconscious');
  const isBleeding = player.conditions.includes('bleeding');
  const isRadiation = player.conditions.includes('radiation');
  const isComfort =
    player.conditions.includes('comfort') && !isBleeding && !isRadiation && !isCriticalHp && !isUnconscious;

  if (!isCriticalHp && !isUnconscious && !isBleeding && !isRadiation && !isComfort) {
    return null;
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      {/* 1. Кровотеча або критичний рівень HP */}
      {(isBleeding || isCriticalHp || isUnconscious) && (
        <div
          className={`absolute inset-0 transition-opacity duration-500 ${
            isUnconscious ? 'opacity-90' : 'animate-pulse opacity-80'
          }`}
          style={{
            background:
              'radial-gradient(circle at 50% 50%, transparent 56%, rgba(153, 27, 27, 0.24) 82%, rgba(127, 29, 29, 0.52) 100%)',
            boxShadow: 'inset 0 0 65px rgba(220, 38, 38, 0.35)'
          }}
        />
      )}

      {/* 2. Радіаційне ураження */}
      {isRadiation && (
        <div
          className="absolute inset-0 animate-pulse opacity-75"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, transparent 60%, rgba(180, 83, 9, 0.16) 84%, rgba(217, 119, 6, 0.34) 100%)',
            boxShadow: 'inset 0 0 50px rgba(245, 158, 11, 0.25)'
          }}
        />
      )}

      {/* 3. Тепле свічення вогнища в базовому таборі («Затишок») */}
      {isComfort && (
        <div
          className="absolute inset-0 transition-opacity duration-700"
          style={{
            background:
              'radial-gradient(ellipse at 50% 108%, rgba(245, 158, 11, 0.16) 0%, rgba(217, 119, 6, 0.06) 38%, transparent 72%)',
            boxShadow: 'inset 0 0 45px rgba(16, 185, 129, 0.12)'
          }}
        />
      )}
    </div>
  );
};