import React from 'react';
import type { PlayerStats } from '../types/game';
import { getPlayerRadiationLevel, type LiveDosimetrySnapshot } from '../utils/radiationEngine';

interface BiometricOverlayProps {
  player: PlayerStats;
  dosimetry?: LiveDosimetrySnapshot;
}

export const BiometricOverlay: React.FC<BiometricOverlayProps> = ({ player, dosimetry }) => {
  const radLevel = dosimetry ? dosimetry.dosePercent : getPlayerRadiationLevel(player);
  const isInsideCloud = Boolean(dosimetry?.isInsideCloud);
  const isCriticalRad = radLevel >= 100 || player.conditions.includes('radiation');
  const showRadVignette = isInsideCloud || radLevel >= 1 || isCriticalRad;

  const isCriticalHp = player.hp > 0 && player.hp <= 25;
  const isUnconscious = player.hp <= 0 || player.conditions.includes('unconscious');
  const isBleeding = player.conditions.includes('bleeding');
  const isComfort =
    player.conditions.includes('comfort') &&
    !isBleeding &&
    !showRadVignette &&
    !isCriticalHp &&
    !isUnconscious;

  if (!isCriticalHp && !isUnconscious && !isBleeding && !showRadVignette && !isComfort) {
    return null;
  }

  const radOpacity = isCriticalRad
    ? 0.86
    : Math.min(0.75, (isInsideCloud ? 0.24 : 0.16) + (radLevel / 100) * 0.52);

  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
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

      {showRadVignette && (
        <div
          className={`absolute inset-0 transition-opacity duration-500 ${
            isCriticalRad || dosimetry?.anomalyTier === 'core' ? 'animate-pulse' : ''
          }`}
          style={{
            opacity: radOpacity,
            background: isCriticalRad
              ? 'radial-gradient(circle at 50% 50%, transparent 55%, rgba(185, 28, 28, 0.24) 80%, rgba(217, 119, 6, 0.46) 100%)'
              : 'radial-gradient(circle at 50% 50%, transparent 62%, rgba(180, 115, 12, 0.15) 84%, rgba(217, 140, 16, 0.32) 100%)',
            boxShadow: isCriticalRad
              ? 'inset 0 0 60px rgba(239, 68, 68, 0.32)'
              : 'inset 0 0 42px rgba(245, 158, 11, 0.22)'
          }}
        />
      )}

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
