import { useEffect, useRef, useCallback } from 'react';
import type {
  Coordinates,
  ExpeditionState,
  InventoryItem,
  PlayerCondition,
  PlayerStats
} from '../types/game';
import { calculateHaversineDistanceMeters } from '../utils/coordinates';
import { evaluateMacroAnomaly } from '../utils/anomalyEngine';
import { degradeEquippedSlots } from '../utils/equipmentSystem';
import {
  RAD_TICK_MS,
  computeImmediateEntryPulse,
  evaluateRadiationTick,
  getPlayerRadiationLevel,
  saveRadiationLevel,
  syncRadiationCondition
} from '../utils/radiationEngine';

interface UseGameLoopProps {
  userId?: string | null;
  coords: Coordinates;
  campCoords: Coordinates | null;
  inventory: InventoryItem[];
  setInventory: React.Dispatch<React.SetStateAction<InventoryItem[]>>;
  expedition: ExpeditionState | null;
  setExpedition: React.Dispatch<React.SetStateAction<ExpeditionState | null>>;
  onExpeditionComplete: (expedition: ExpeditionState) => void;
  player: PlayerStats;
  setPlayer: React.Dispatch<React.SetStateAction<PlayerStats>>;
  onNotify?: (msg: string, type?: 'info' | 'warn' | 'danger' | 'success') => void;
}

export function useGameLoop({
  userId,
  coords,
  campCoords,
  inventory,
  setInventory,
  expedition,
  setExpedition,
  onExpeditionComplete,
  player,
  setPlayer,
  onNotify
}: UseGameLoopProps) {
  const completeCallbackRef = useRef(onExpeditionComplete);
  completeCallbackRef.current = onExpeditionComplete;

  const notifyRef = useRef(onNotify);
  notifyRef.current = onNotify;

  const playerRef = useRef(player);
  playerRef.current = player;

  const coordsRef = useRef(coords);
  coordsRef.current = coords;

  const campCoordsRef = useRef(campCoords);
  campCoordsRef.current = campCoords;

  const inventoryRef = useRef(inventory);
  inventoryRef.current = inventory;

  const expeditionRef = useRef(expedition);
  expeditionRef.current = expedition;

  const userIdRef = useRef(userId);
  userIdRef.current = userId;

  const isCompletedRef = useRef(false);
  const lastRadTickAtRef = useRef<number>(Date.now());
  const radHpElapsedSecRef = useRef<number>(0);
  const wearAccumulatorRef = useRef<number>(0);
  const stationaryWatchRef = useRef<{ coordsKey: string; clusterId: string | null }>({
    coordsKey: '',
    clusterId: null
  });

  useEffect(() => {
    if (!expedition) {
      isCompletedRef.current = false;
      return;
    }

    const syncExpeditionTimer = () => {
      setExpedition((prev) => {
        if (!prev) return null;

        const nextRemaining = prev.endsAt
          ? Math.ceil((prev.endsAt - Date.now()) / 1000)
          : prev.remaining - 1;

        if (nextRemaining <= 0) {
          if (!isCompletedRef.current) {
            isCompletedRef.current = true;
            setTimeout(() => {
              completeCallbackRef.current(prev);
            }, 0);
          }
          return null;
        }

        if (nextRemaining === prev.remaining) {
          return prev;
        }

        return { ...prev, remaining: nextRemaining };
      });
    };

    const timer = setInterval(syncExpeditionTimer, 1000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        syncExpeditionTimer();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [Boolean(expedition), setExpedition]);

  const runRadiationStep = useCallback(
    (forcedDtSec?: number) => {
      const curPlayer = playerRef.current;
      if (curPlayer.hp <= 0 || curPlayer.conditions.includes('unconscious')) {
        lastRadTickAtRef.current = Date.now();
        return;
      }

      const now = Date.now();
      const dtSec =
        typeof forcedDtSec === 'number'
          ? forcedDtSec
          : Math.min(120, Math.max(0.25, (now - lastRadTickAtRef.current) / 1000));
      lastRadTickAtRef.current = now;

      const curExp = expeditionRef.current;
      const baseCoords = coordsRef.current;
      const curCamp = campCoordsRef.current;
      const curInv = inventoryRef.current;

      let liveLat = baseCoords.lat;
      let liveLng = baseCoords.lng;

      if (curExp) {
        const target = curExp.targetCoords || {
          lat: curExp.targetY / 1000,
          lng: curExp.targetX / 1000
        };
        const totalMs = Math.max(1000, (curExp.totalDuration || 1) * 1000);
        const endsAt = curExp.endsAt || now + curExp.remaining * 1000;
        const remMs = Math.max(0, endsAt - now);
        const ratio = Math.min(1, Math.max(0, 1 - remMs / totalMs));
        liveLat = baseCoords.lat + (target.lat - baseCoords.lat) * ratio;
        liveLng = baseCoords.lng + (target.lng - baseCoords.lng) * ratio;
      }

      const isAtCamp = Boolean(
        curCamp && calculateHaversineDistanceMeters(liveLat, liveLng, curCamp.lat, curCamp.lng) < 50
      );

      let spawnEntryPulse = 0;
      if (!curExp && !isAtCamp) {
        const coordsKey = `${baseCoords.lat.toFixed(5)}_${baseCoords.lng.toFixed(5)}`;
        const liveCloud = evaluateMacroAnomaly(liveLat, liveLng, now);
        const prevWatch = stationaryWatchRef.current;

        if (
          prevWatch.coordsKey === coordsKey &&
          prevWatch.clusterId === null &&
          liveCloud !== null
        ) {
          spawnEntryPulse = computeImmediateEntryPulse({
            lat: liveLat,
            lng: liveLng,
            campCoords: curCamp,
            inventory: curInv,
            nowMs: now
          });
          notifyRef.current?.(
            '☁️ Аномальна хмара накрила вашу локацію! Почалося накопичення радіації.',
            'warn'
          );
        }

        stationaryWatchRef.current = {
          coordsKey,
          clusterId: liveCloud ? liveCloud.clusterId : null
        };
      } else {
        stationaryWatchRef.current = {
          coordsKey: '',
          clusterId: null
        };
      }

      const prevRad = getPlayerRadiationLevel(curPlayer);
      const baseRadForStep = Math.min(100, prevRad + spawnEntryPulse);

      const step = evaluateRadiationTick({
        lat: liveLat,
        lng: liveLng,
        campCoords: curCamp,
        inventory: curInv,
        currentRadiation: baseRadForStep,
        dtSeconds: dtSec,
        nowMs: now
      });

      const nextRad = step.nextRadiation;

      if (step.wearPoints > 0) {
        wearAccumulatorRef.current += step.wearPoints;
        if (wearAccumulatorRef.current >= 1) {
          const pts = Math.floor(wearAccumulatorRef.current);
          wearAccumulatorRef.current -= pts;
          const wearReport = degradeEquippedSlots(curInv, { head: pts, body: pts });
          if (wearReport.wornItems.length > 0) {
            setInventory(wearReport.nextInventory);
          }
          if (wearReport.brokenNames.length > 0) {
            notifyRef.current?.(
              `⚠️ Захист вичерпано до 0%: ${wearReport.brokenNames.join(', ')}! Швидкість опромінення зросла.`,
              'warn'
            );
          }
        }
      }

      let radHpLoss = 0;
      if (nextRad >= 100) {
        radHpElapsedSecRef.current += dtSec;
        if (radHpElapsedSecRef.current >= 5) {
          radHpLoss = Math.min(12, Math.floor(radHpElapsedSecRef.current / 5));
          radHpElapsedSecRef.current = radHpElapsedSecRef.current % 5;
        }
      } else {
        radHpElapsedSecRef.current = 0;
      }

      if (prevRad < 50 && nextRad >= 50 && nextRad < 100) {
        notifyRef.current?.(
          '☣️ Опромінення досягло 50%! Вийдіть за межі хмари для очищення або вжийте радіопротектор.',
          'warn'
        );
      } else if (prevRad < 80 && nextRad >= 80 && nextRad < 100) {
        notifyRef.current?.(
          '⚠️ Критична доза (80%)! При 100% почнеться втрата здоровʼя!',
          'danger'
        );
      } else if (prevRad < 100 && nextRad >= 100) {
        notifyRef.current?.(
          '☢️ ОПРОМІНЕННЯ 100%! Здоровʼя падає, самоочищення заблоковано — прийміть спеціальний антирад-препарат!',
          'danger'
        );
      } else if (prevRad >= 5 && nextRad === 0) {
        notifyRef.current?.('✨ Організм повністю очистився від фонового опромінення (0%).', 'success');
      }

      const nextHp = Math.max(0, curPlayer.hp - radHpLoss);
      let nextConditions = syncRadiationCondition(curPlayer.conditions, nextRad);

      if (radHpLoss > 0) {
        if (nextHp <= 0 && !nextConditions.includes('unconscious')) {
          nextConditions = [...nextConditions, 'unconscious'];
          notifyRef.current?.(
            '💀 Ви знепритомніли від гострого променевого синдрому (100%)! Вжийте антирад та медикаменти.',
            'danger'
          );
        } else if (nextHp > 0 && nextHp <= 25 && curPlayer.hp > 25) {
          notifyRef.current?.(
            '☢️ Критичне виснаження від 100% опромінення! Терміново прийміть антирад-препарат!',
            'danger'
          );
        }
      }

      const conditionsChanged =
        nextConditions.length !== curPlayer.conditions.length ||
        nextConditions.some((c, idx) => c !== curPlayer.conditions[idx]);

      if (nextRad === prevRad && nextHp === curPlayer.hp && !conditionsChanged) {
        return;
      }

      saveRadiationLevel(userIdRef.current, nextRad);

      setPlayer((prev) => {
        const updatedHp = Math.max(0, prev.hp - radHpLoss);
        let updatedConds = syncRadiationCondition(prev.conditions, nextRad);
        if (updatedHp <= 0 && !updatedConds.includes('unconscious')) {
          updatedConds = [...updatedConds, 'unconscious'];
        }
        return {
          ...prev,
          hp: updatedHp,
          radiationLevel: nextRad,
          conditions: updatedConds
        };
      });
    },
    [setPlayer, setInventory]
  );

  useEffect(() => {
    lastRadTickAtRef.current = Date.now();
    const radTimer = setInterval(() => {
      runRadiationStep();
    }, RAD_TICK_MS);

    const handleVis = () => {
      if (document.visibilityState === 'visible') {
        runRadiationStep();
      }
    };
    document.addEventListener('visibilitychange', handleVis);

    return () => {
      clearInterval(radTimer);
      document.removeEventListener('visibilitychange', handleVis);
    };
  }, [runRadiationStep]);

  useEffect(() => {
    lastRadTickAtRef.current = Date.now();
    runRadiationStep(0.5);
  }, [coords.lat, coords.lng, runRadiationStep]);

  useEffect(() => {
    const statusTimer = setInterval(() => {
      setPlayer((prev) => {
        if (prev.hp <= 0 || prev.conditions.includes('unconscious')) {
          return prev;
        }

        const isAtComfort = prev.conditions.includes('comfort');
        const isBleeding = prev.conditions.includes('bleeding');
        const isStarving = prev.hunger <= 0 && !isAtComfort;

        if (!isBleeding && !isStarving) {
          return prev;
        }

        let hpLoss = 0;
        if (isBleeding) hpLoss += 2;
        if (isStarving) hpLoss += 2;

        const nextHp = Math.max(0, prev.hp - hpLoss);
        let nextConditions: PlayerCondition[] = [...prev.conditions];

        if (nextHp <= 0 && !nextConditions.includes('unconscious')) {
          nextConditions = [...nextConditions, 'unconscious'];
          setTimeout(() => {
            notifyRef.current?.(
              '💀 Ви знепритомніли від крововтрати або голоду! Вжийте медикаменти або гукайте SOS.',
              'danger'
            );
          }, 0);
        } else if (isBleeding && nextHp > 0 && nextHp <= 25 && prev.hp > 25) {
          setTimeout(() => {
            notifyRef.current?.('🩸 Критична крововтрата! Терміново накладіть бинт або турнікет.', 'danger');
          }, 0);
        }

        return {
          ...prev,
          hp: nextHp,
          conditions: nextConditions
        };
      });
    }, 15000);

    return () => clearInterval(statusTimer);
  }, [setPlayer]);
}
