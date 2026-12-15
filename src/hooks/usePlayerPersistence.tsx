import { useEffect, useCallback, useRef } from 'react';
import type { Coordinates, ExpeditionState, InventoryItem, PlayerCondition, PlayerStats } from '../types/game';
import { calculateHaversineDistanceMeters, offsetGeoBySectors } from '../utils/coordinates';
import { createSectorData } from '../utils/sectorGenerator';
import {
  clampRadiation,
  computeImmediateEntryPulse,
  getPlayerRadiationLevel,
  loadSavedRadiationLevel,
  saveRadiationLevel,
  syncRadiationCondition
} from '../utils/radiationEngine';
import { supabase } from '../lib/supabase';
import type { NotifyFn } from './useNotifications';

const ACTIVE_EXPEDITION_KEY = 'astat_active_expedition_v1';

export const saveActiveExpedition = (exp: ExpeditionState | null) => {
  try {
    if (exp) {
      localStorage.setItem(ACTIVE_EXPEDITION_KEY, JSON.stringify(exp));
    } else {
      localStorage.removeItem(ACTIVE_EXPEDITION_KEY);
    }
  } catch {
    // ігноруємо помилки localStorage
  }
};

export const loadActiveExpedition = (): ExpeditionState | null => {
  try {
    const raw = localStorage.getItem(ACTIVE_EXPEDITION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ExpeditionState;
    return parsed && typeof parsed.endsAt === 'number' ? parsed : null;
  } catch {
    return null;
  }
};

export const getSurroundingSectorKeys = (lat: number, lng: number): string[] => {
  const keys: string[] = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const geo = offsetGeoBySectors(lat, lng, dx, dy);
      keys.push(`${geo.lat.toFixed(5)}-${geo.lng.toFixed(5)}`);
    }
  }
  return keys;
};

interface UsePlayerPersistenceProps {
  userId: string | null;
  userEmail?: string | null;
  defaultCoords: Coordinates;
  player: PlayerStats;
  setPlayer: React.Dispatch<React.SetStateAction<PlayerStats>>;
  inventory: InventoryItem[];
  setInventory: React.Dispatch<React.SetStateAction<InventoryItem[]>>;
  coords: Coordinates;
  setCoords: React.Dispatch<React.SetStateAction<Coordinates>>;
  campCoords: Coordinates | null;
  setCampCoords: React.Dispatch<React.SetStateAction<Coordinates | null>>;
  exploredSectors: string[];
  setExploredSectors: React.Dispatch<React.SetStateAction<string[]>>;
  setExpedition: React.Dispatch<React.SetStateAction<ExpeditionState | null>>;
  hasCompletedOnboarding: boolean;
  setHasCompletedOnboarding: React.Dispatch<React.SetStateAction<boolean>>;
  notify: NotifyFn;
}

export function usePlayerPersistence({
  userId,
  userEmail,
  defaultCoords,
  player,
  setPlayer,
  inventory,
  setInventory,
  coords,
  setCoords,
  campCoords,
  setCampCoords,
  exploredSectors,
  setExploredSectors,
  setExpedition,
  hasCompletedOnboarding,
  setHasCompletedOnboarding,
  notify
}: UsePlayerPersistenceProps) {
  const lastLocalSyncAtRef = useRef<number>(0);

  const syncGameState = useCallback(
    async (
      overridePlayer?: PlayerStats,
      overrideInventory?: InventoryItem[],
      overrideCoords?: Coordinates,
      overrideCamp?: Coordinates | null,
      overrideExplored?: string[]
    ) => {
      if (!userId) return;

      const curPlayer = overridePlayer || player;
      const curInv = overrideInventory || inventory;
      const curCoords = overrideCoords || coords;
      const curCamp = overrideCamp !== undefined ? overrideCamp : campCoords;
      const curExplored = overrideExplored || exploredSectors;

      const curRad = getPlayerRadiationLevel(curPlayer);
      const syncedConditions = syncRadiationCondition(curPlayer.conditions, curRad);
      saveRadiationLevel(userId, curRad);
      lastLocalSyncAtRef.current = Date.now();

      const payload: any = {
        id: userId,
        email: userEmail || undefined,
        callsign: curPlayer.callsign || curPlayer.name,
        citizenship: curPlayer.citizenship,
        specialization: curPlayer.specialization,
        hp: curPlayer.hp,
        hunger: curPlayer.hunger,
        microchips: curPlayer.astatCoins,
        lat: curCoords.lat,
        lng: curCoords.lng,
        camp_lat: curCamp ? curCamp.lat : null,
        camp_lng: curCamp ? curCamp.lng : null,
        conditions: syncedConditions,
        inventory: curInv,
        explored_sectors: curExplored,
        updated_at: new Date().toISOString()
      };

      try {
        const { error } = await supabase.from('players').upsert(payload);
        if (error) {
          if (error.message?.includes('explored_sectors')) {
            delete payload.explored_sectors;
            await supabase.from('players').upsert(payload);
          } else {
            console.warn('Supabase sync warning:', error.message);
          }
        }
      } catch (err) {
        console.warn('Network sync error:', err);
      }
    },
    [userId, userEmail, player, inventory, coords, campCoords, exploredSectors]
  );

  // Початкове завантаження профілю та відновлення/завершення AFK-маршу
  useEffect(() => {
    if (!userId) {
      setHasCompletedOnboarding(false);
      setExpedition(null);
      return;
    }

    supabase
      .from('players')
      .select('*')
      .eq('id', userId)
      .maybeSingle()
      .then(async ({ data, error }) => {
        if (!error && data) {
          const loadedSpec = data.specialization || 'scout';
          const computedMaxHp = loadedSpec === 'soldier' ? 120 : 100;
          const loadedInventory: InventoryItem[] = Array.isArray(data.inventory) ? data.inventory : [];

          if (loadedInventory.length > 0 || Array.isArray(data.inventory)) {
            setInventory(loadedInventory);
          }

          const baseCoords: Coordinates =
            data.lat && data.lng ? { x: 0, y: 0, lat: data.lat, lng: data.lng } : defaultCoords;
          const baseCamp: Coordinates | null =
            typeof data.camp_lat === 'number' && typeof data.camp_lng === 'number'
              ? { x: 0, y: 0, lat: data.camp_lat, lng: data.camp_lng }
              : null;
          let baseExplored: string[] =
            Array.isArray(data.explored_sectors) && data.explored_sectors.length > 0
              ? data.explored_sectors
              : getSurroundingSectorKeys(baseCoords.lat, baseCoords.lng);

          setCampCoords(baseCamp);

          let finalCoords = baseCoords;
          let finalHp = Math.min(computedMaxHp, data.hp ?? computedMaxHp);
          let finalHunger = data.hunger ?? 100;
          let finalConditions: PlayerCondition[] = Array.isArray(data.conditions)
            ? data.conditions
            : baseCamp
            ? ['comfort']
            : [];
          let finalRadiation = loadSavedRadiationLevel(userId, finalConditions);

          const savedExp = loadActiveExpedition();
          if (savedExp && savedExp.endsAt) {
            const remainingSec = Math.ceil((savedExp.endsAt - Date.now()) / 1000);

            if (remainingSec > 0) {
              setExpedition({ ...savedExp, remaining: remainingSec });
            } else {
              saveActiveExpedition(null);
              const destCoords: Coordinates = savedExp.targetCoords || {
                x: savedExp.targetX,
                y: savedExp.targetY,
                lat: baseCoords.lat,
                lng: baseCoords.lng
              };
              const distFromCamp = baseCamp
                ? calculateHaversineDistanceMeters(destCoords.lat, destCoords.lng, baseCamp.lat, baseCamp.lng)
                : Infinity;
              const isAtCamp = distFromCamp < 50;
              const destSector =
                savedExp.targetSectorData ||
                createSectorData(destCoords.lat, destCoords.lng, false, false, isAtCamp);

              const newlyRevealed = getSurroundingSectorKeys(destCoords.lat, destCoords.lng);
              baseExplored = Array.from(new Set([...baseExplored, ...newlyRevealed]));
              finalCoords = destCoords;

              finalHunger = Math.max(0, finalHunger - savedExp.hungerCost);
              if ((data.hunger ?? 100) < savedExp.hungerCost) {
                finalHp = Math.max(5, finalHp - (savedExp.hungerCost - (data.hunger ?? 100)) * 2);
              }
              if (distFromCamp >= 50) {
                finalConditions = finalConditions.filter((c) => c !== 'comfort');
              }

              if (!isAtCamp && destSector.radHazard > 0.25) {
                const afkPulse = computeImmediateEntryPulse({
                  lat: finalCoords.lat,
                  lng: finalCoords.lng,
                  campCoords: baseCamp,
                  inventory: loadedInventory
                });
                finalRadiation = clampRadiation(finalRadiation + afkPulse * 2.5);
              }

              finalConditions = syncRadiationCondition(finalConditions, finalRadiation);
              saveRadiationLevel(userId, finalRadiation);

              setExpedition(null);
              notify(`🏁 Марш завершено під час вашої відсутності! Прибуття: ${destSector.name}`, 'success');

              lastLocalSyncAtRef.current = Date.now();
              supabase
                .from('players')
                .update({
                  lat: finalCoords.lat,
                  lng: finalCoords.lng,
                  hp: finalHp,
                  hunger: finalHunger,
                  conditions: finalConditions,
                  explored_sectors: baseExplored,
                  updated_at: new Date().toISOString()
                })
                .eq('id', userId)
                .then(() => {});
            }
          }

          finalConditions = syncRadiationCondition(finalConditions, finalRadiation);

          setCoords(finalCoords);
          setExploredSectors(baseExplored);
          setPlayer((prev) => ({
            ...prev,
            name: data.callsign || 'Виживший',
            callsign: data.callsign || 'Виживший',
            citizenship: data.citizenship || 'Україна 🇺🇦',
            specialization: loadedSpec,
            hp: finalHp,
            maxHp: computedMaxHp,
            hunger: finalHunger,
            maxHunger: 100,
            astatCoins: data.microchips ?? 0,
            searchesLeft: 4,
            conditions: finalConditions,
            radiationLevel: finalRadiation,
            exploredCount: baseExplored.length
          }));

          setHasCompletedOnboarding(true);
        } else {
          setHasCompletedOnboarding(false);
        }
      });
  }, [userId]);

  const syncFnRef = useRef(syncGameState);
  syncFnRef.current = syncGameState;

  // Стабільна автосинхронізація кожні 20 секунд (не скидається від секундних тіків дозиметра)
  useEffect(() => {
    if (!hasCompletedOnboarding || !userId) return;
    const interval = setInterval(() => {
      syncFnRef.current();
    }, 20000);
    return () => clearInterval(interval);
  }, [hasCompletedOnboarding, userId]);

  // Жива синхронізація гравця з Supabase (із захистом від перезапису локальних 3-секундних тіків власним ехо)
  useEffect(() => {
    if (!userId) return;

    const channel = supabase
      .channel(`player-realtime-${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'players',
          filter: `id=eq.${userId}`
        },
        (payload) => {
          if (Date.now() - lastLocalSyncAtRef.current < 3500) {
            return;
          }

          const data = payload.new;
          if (!data) return;

          setPlayer((prev) => {
            const incomingConds: PlayerCondition[] = Array.isArray(data.conditions)
              ? data.conditions
              : prev.conditions;
            const nextRad = incomingConds.includes('radiation')
              ? 100
              : getPlayerRadiationLevel(prev) >= 100
              ? 0
              : getPlayerRadiationLevel(prev);

            return {
              ...prev,
              hp: data.hp ?? prev.hp,
              hunger: data.hunger ?? prev.hunger,
              astatCoins: data.microchips ?? prev.astatCoins,
              conditions: syncRadiationCondition(incomingConds, nextRad),
              radiationLevel: nextRad,
              specialization: data.specialization || prev.specialization,
              callsign: data.callsign || prev.callsign
            };
          });

          if (data.inventory && Array.isArray(data.inventory)) {
            setInventory(data.inventory);
          }
          if (data.explored_sectors && Array.isArray(data.explored_sectors)) {
            setExploredSectors(data.explored_sectors);
          }
          if (typeof data.camp_lat === 'number' && typeof data.camp_lng === 'number') {
            setCampCoords({ x: 0, y: 0, lat: data.camp_lat, lng: data.camp_lng });
          } else if (data.camp_lat === null) {
            setCampCoords(null);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  return { syncGameState };
}
