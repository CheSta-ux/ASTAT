import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import type {
  Coordinates,
  InventoryItem,
  PlayerQuestsMap,
  PlayerStats,
  RevealedLoreTarget
} from '../types/game';
import { GAME_QUESTS } from '../constants/quests';
import { LORE_CLUE_ITEMS } from '../constants/lootDictionary';
import { calculateHaversineDistanceMeters } from '../utils/coordinates';
import { supabase } from '../lib/supabase';
import type { NotifyFn } from './useNotifications';
import type { AcquiredLootPayload } from '../components/LootAcquiredPopup';

interface UseQuestsProps {
  userId: string | null;
  hasCompletedOnboarding: boolean;
  coords: Coordinates;
  player: PlayerStats;
  setPlayer: React.Dispatch<React.SetStateAction<PlayerStats>>;
  inventory: InventoryItem[];
  setInventory: React.Dispatch<React.SetStateAction<InventoryItem[]>>;
  campCoords: Coordinates | null;
  syncGameState: (
    nextPlayer?: PlayerStats,
    nextInv?: InventoryItem[],
    nextCoords?: Coordinates,
    nextCamp?: Coordinates | null,
    nextExplored?: string[]
  ) => Promise<void> | void;
  notify: NotifyFn;
  onLootPopup?: (payload: AcquiredLootPayload) => void;
}

const getLocalStorageKey = (uid: string) => `astat_quests_v2_${uid}`;

const createInitialQuestsMap = (): PlayerQuestsMap => {
  const map: PlayerQuestsMap = {};
  for (const q of GAME_QUESTS) {
    map[q.id] = {
      progress: 0,
      completed: false,
      claimed: false,
      phase: 1,
      targetVisited: false,
      visitedSectorKeys: []
    };
  }
  return map;
};

export function useQuests({
  userId,
  hasCompletedOnboarding,
  coords,
  player,
  setPlayer,
  inventory,
  setInventory,
  campCoords,
  syncGameState,
  notify,
  onLootPopup
}: UseQuestsProps) {
  const [questsState, setQuestsState] = useState<PlayerQuestsMap>(createInitialQuestsMap);
  const [questsLoaded, setQuestsLoaded] = useState(false);
  const questsRef = useRef<PlayerQuestsMap>(questsState);
  questsRef.current = questsState;
  const lastPersistedHashRef = useRef<string>('');

  const persistQuests = useCallback(
    async (nextMap: PlayerQuestsMap) => {
      if (!userId) return;
      const serialized = JSON.stringify(nextMap);
      if (serialized === lastPersistedHashRef.current) return;
      lastPersistedHashRef.current = serialized;

      try {
        localStorage.setItem(getLocalStorageKey(userId), serialized);
      } catch {}

      try {
        await supabase
          .from('players')
          .update({ quests: nextMap, updated_at: new Date().toISOString() })
          .eq('id', userId);
      } catch {}
    },
    [userId]
  );

  // 1. Завантаження стану квестів
  useEffect(() => {
    if (!userId || !hasCompletedOnboarding) {
      setQuestsLoaded(false);
      return;
    }

    let isMounted = true;
    const load = async () => {
      const base = createInitialQuestsMap();

      try {
        const localRaw = localStorage.getItem(getLocalStorageKey(userId));
        if (localRaw) {
          const parsed = JSON.parse(localRaw) as PlayerQuestsMap;
          Object.assign(base, parsed);
        }
      } catch {}

      try {
        const { data, error } = await supabase
          .from('players')
          .select('quests')
          .eq('id', userId)
          .maybeSingle();

        if (!error && data?.quests && typeof data.quests === 'object') {
          const remote = data.quests as PlayerQuestsMap;
          for (const q of GAME_QUESTS) {
            if (remote[q.id]) {
              const loc = base[q.id];
              const rem = remote[q.id];
              base[q.id] = {
                progress: Math.max(loc?.progress || 0, rem.progress || 0),
                completed: Boolean(loc?.completed || rem.completed),
                claimed: Boolean(loc?.claimed || rem.claimed),
                phase: (rem.phase === 2 || loc?.phase === 2) ? 2 : 1,
                targetVisited: Boolean(loc?.targetVisited || rem.targetVisited),
                revealedTarget: rem.revealedTarget || loc?.revealedTarget,
                visitedSectorKeys: Array.from(
                  new Set([...(loc?.visitedSectorKeys || []), ...(rem.visitedSectorKeys || [])])
                )
              };
            }
          }
        }
      } catch {}

      if (isMounted) {
        lastPersistedHashRef.current = JSON.stringify(base);
        setQuestsState(base);
        setQuestsLoaded(true);
      }
    };

    load();
    return () => {
      isMounted = false;
    };
  }, [userId, hasCompletedOnboarding]);

  // 2. Універсальне оновлення прогресу окремого квесту
  const updateQuestProgress = useCallback(
    (questId: string, updater: (prevProgress: number) => number) => {
      const def = GAME_QUESTS.find((q) => q.id === questId);
      if (!def) return;

      setQuestsState((prev) => {
        const cur = prev[questId] || { progress: 0, completed: false, claimed: false, phase: 1 };
        if (cur.claimed) return prev;

        const nextVal = Math.min(def.targetValue, updater(cur.progress));
        const isNowCompleted = nextVal >= def.targetValue;

        if (nextVal === cur.progress && isNowCompleted === cur.completed) {
          return prev;
        }

        const nextMap: PlayerQuestsMap = {
          ...prev,
          [questId]: {
            ...cur,
            progress: nextVal,
            completed: cur.completed || isNowCompleted,
            updatedAt: new Date().toISOString()
          }
        };

        if (!cur.completed && isNowCompleted) {
          setTimeout(() => {
            notify(`✅ Директиву виконано: «${def.title}»! Відкрийте розділ «Завдання».`, 'success');
          }, 250);
        }

        persistQuests(nextMap);
        return nextMap;
      });
    },
    [notify, persistQuests]
  );

  // 3. Автоматичне відстеження базових умов та фізичних зачіпок у рюкзаку
  useEffect(() => {
    if (!questsLoaded || !hasCompletedOnboarding) return;

    if (inventory.some((i) => i.id === 'campfire' && i.count > 0)) {
      updateQuestProgress('tut_craft_campfire', () => 1);
    }

    if (campCoords) {
      updateQuestProgress('tut_build_camp', () => 1);
    }

    if (player.astatCoins > 0) {
      updateQuestProgress('tut_collect_50_chips', (prev) => Math.max(prev, player.astatCoins));
    }

    const invIds = new Set(inventory.filter((i) => i.count > 0).map((i) => i.id));
    const loreQuestIds = ['lore_find_lab', 'lore_chip_trader', 'lore_artifact_trader', 'lore_anomaly_origin'];

    for (const qId of loreQuestIds) {
      const matchingCluesCount = LORE_CLUE_ITEMS.filter(
        (c) => c.questId === qId && invIds.has(c.id)
      ).length;
      if (matchingCluesCount > 0) {
        updateQuestProgress(qId, (prev) => Math.max(prev, matchingCluesCount));
      }
    }
  }, [questsLoaded, hasCompletedOnboarding, inventory, campCoords, player.astatCoins, updateQuestProgress]);

  // 3.5 Відстеження реальних відвіданих секторів для квесту «Картограф Пустоші»
  useEffect(() => {
    if (!questsLoaded || !hasCompletedOnboarding) return;
    const currentKey = `${coords.lat.toFixed(5)}-${coords.lng.toFixed(5)}`;

    setQuestsState((prev) => {
      const def = GAME_QUESTS.find((q) => q.id === 'tut_explore_20');
      if (!def) return prev;

      const cur = prev['tut_explore_20'] || {
        progress: 0,
        completed: false,
        claimed: false,
        visitedSectorKeys: []
      };
      if (cur.claimed) return prev;

      const visited = cur.visitedSectorKeys || [];
      if (visited.includes(currentKey)) return prev;

      if (visited.length === 0) {
        const initMap: PlayerQuestsMap = {
          ...prev,
          tut_explore_20: {
            ...cur,
            visitedSectorKeys: [currentKey]
          }
        };
        persistQuests(initMap);
        return initMap;
      }

      const nextVisited = [...visited, currentKey];
      const realMovesCount = Math.min(def.targetValue, nextVisited.length - 1);
      const isNowCompleted = realMovesCount >= def.targetValue;

      const nextMap: PlayerQuestsMap = {
        ...prev,
        tut_explore_20: {
          ...cur,
          progress: Math.max(cur.progress, realMovesCount),
          completed: cur.completed || isNowCompleted,
          visitedSectorKeys: nextVisited,
          updatedAt: new Date().toISOString()
        }
      };

      if (!cur.completed && isNowCompleted) {
        setTimeout(() => {
          notify(`✅ Директиву виконано: «${def.title}»! Відкрийте розділ «Завдання».`, 'success');
        }, 250);
      }

      persistQuests(nextMap);
      return nextMap;
    });
  }, [coords.lat, coords.lng, questsLoaded, hasCompletedOnboarding, notify, persistQuests]);

  // 3.8 ПЕРЕВІРКА ПРИБУТТЯ НА РОЗСЕКРЕЧЕНІ КООРДИНАТИ ЛОР-КВЕСТУ (видача доп. нагороди + перехід у Фазу 2)
  useEffect(() => {
    if (!questsLoaded || !hasCompletedOnboarding) return;

    const currentMap = questsRef.current;
    for (const def of GAME_QUESTS) {
      if (def.category !== 'lore') continue;
      const st = currentMap[def.id];
      if (!st || !st.claimed || !st.revealedTarget || st.targetVisited || st.phase === 2) continue;

      const dist = calculateHaversineDistanceMeters(
        coords.lat,
        coords.lng,
        st.revealedTarget.lat,
        st.revealedTarget.lng
      );

      if (dist <= 55) {
        const bonusItems = def.reward.items || [];
        const nextInventory = [...inventory];
        for (const item of bonusItems) {
          const idx = nextInventory.findIndex((i) => i.id === item.id);
          if (idx >= 0) {
            nextInventory[idx] = { ...nextInventory[idx], count: nextInventory[idx].count + item.count };
          } else {
            nextInventory.push({ ...item });
          }
        }

        const nextQuests: PlayerQuestsMap = {
          ...currentMap,
          [def.id]: {
            ...st,
            phase: 2,
            targetVisited: true,
            updatedAt: new Date().toISOString()
          }
        };

        setInventory(nextInventory);
        setQuestsState(nextQuests);
        syncGameState(player, nextInventory);
        persistQuests(nextQuests);

        if (bonusItems.length > 0) {
          onLootPopup?.({
            title: `ОБ'ЄКТ ЗНАЙДЕНО: ${st.revealedTarget.targetName}`,
            items: bonusItems
          });
        }

        notify(
          `📡 Ви прибули на точку «${st.revealedTarget.targetName}»! Директиву «${def.title}» переведено на Етап 2.`,
          'success'
        );
        break;
      }
    }
  }, [
    coords.lat,
    coords.lng,
    questsLoaded,
    hasCompletedOnboarding,
    inventory,
    player,
    setInventory,
    syncGameState,
    persistQuests,
    notify,
    onLootPopup
  ]);

  // 4. Хук події завершеного обшуку сектора
  const trackSearchCompletion = useCallback(() => {
    updateQuestProgress('tut_first_search', (p) => p + 1);
  }, [updateQuestProgress]);

  // 5. Отримання нагороди за виконаний квест
  const claimQuestReward = useCallback(
    async (questId: string) => {
      const def = GAME_QUESTS.find((q) => q.id === questId);
      const state = questsState[questId];
      if (!def || !state || !state.completed || state.claimed) return;

      const rewardChips = def.reward.microchips || 0;
      // Для навчальних квестів предмети видаються одразу; для глобальних (лор) предмети видаються після прибуття на координати!
      const immediateItems = def.category === 'lore' ? [] : def.reward.items || [];

      const nextInventory = [...inventory];
      for (const item of immediateItems) {
        const idx = nextInventory.findIndex((i) => i.id === item.id);
        if (idx >= 0) {
          nextInventory[idx] = { ...nextInventory[idx], count: nextInventory[idx].count + item.count };
        } else {
          nextInventory.push({ ...item });
        }
      }

      const nextPlayer: PlayerStats = {
        ...player,
        astatCoins: player.astatCoins + rewardChips
      };

      await syncGameState(nextPlayer, nextInventory);

      let revealedTarget: RevealedLoreTarget | undefined = undefined;
      if (def.category === 'lore') {
        try {
          const { data: targetData, error: rpcError } = await supabase.rpc('claim_lore_target', {
            p_quest_id: questId
          });
          if (!rpcError && targetData && typeof targetData.lat === 'number') {
            revealedTarget = {
              targetName: targetData.targetName,
              lat: Number(targetData.lat),
              lng: Number(targetData.lng),
              secretNote: targetData.secretNote
            };
          }
        } catch (err) {
          console.warn('Не вдалося розшифрувати координати цілі:', err);
        }
      }

      const nextQuests: PlayerQuestsMap = {
        ...questsState,
        [questId]: {
          ...state,
          claimed: true,
          phase: 1,
          targetVisited: false,
          revealedTarget,
          updatedAt: new Date().toISOString()
        }
      };

      setPlayer(nextPlayer);
      setInventory(nextInventory);
      setQuestsState(nextQuests);
      await persistQuests(nextQuests);

      if (def.category === 'tutorial' && (immediateItems.length > 0 || rewardChips > 0)) {
        onLootPopup?.({
          title: `НАГОРОДА ЗА ПРОТОКОЛ «${def.title}»`,
          items: immediateItems,
          chips: rewardChips
        });
      }

      if (revealedTarget) {
        notify(
          `🧭 Координати відкрито: ${revealedTarget.targetName} [+${rewardChips} схем]! Рушайте на точку, щоб забрати спецнагороду.`,
          'success'
        );
      } else {
        notify(
          `🎁 Нагороду за «${def.title}» отримано${rewardChips > 0 ? ` (+${rewardChips} схем)` : ''}!`,
          'success'
        );
      }
    },
    [questsState, inventory, player, setPlayer, setInventory, syncGameState, persistQuests, notify, onLootPopup]
  );

  const unclaimedCompletedCount = useMemo(() => {
    return GAME_QUESTS.filter((q) => {
      const s = questsState[q.id];
      return s?.completed && !s?.claimed;
    }).length;
  }, [questsState]);

  return {
    questsState,
    unclaimedCompletedCount,
    trackSearchCompletion,
    claimQuestReward
  };
}