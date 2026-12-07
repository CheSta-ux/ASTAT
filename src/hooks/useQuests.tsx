import { useState, useEffect, useCallback } from 'react';
import type {
  Coordinates,
  InventoryItem,
  PlayerQuestsMap,
  PlayerStats
} from '../types/game';
import { GAME_QUESTS } from '../constants/quests';
import { LORE_CLUE_ITEMS } from '../constants/lootDictionary';
import { calculateHaversineDistanceMeters } from '../utils/coordinates';
import { supabase } from '../lib/supabase';
import { RevealedLoreTarget } from '../types/game';
import type { NotifyFn } from './useNotifications';

const LOCAL_QUESTS_KEY = 'astat_player_quests_v1';

// Очищення хибного старого прогресу для tut_explore_20, якщо visitedSectorKeys ще не вівся
const sanitizeExploreQuest = (map: PlayerQuestsMap): PlayerQuestsMap => {
  const q = map['tut_explore_20'];
  if (!q) return map;

  const visited = Array.isArray(q.visitedSectorKeys) ? q.visitedSectorKeys : [];
  // Якщо нагороду ще не забрали, а реальних фізичних відвідувань менше за старий progress — скидаємо до реального числа
  if (!q.claimed && visited.length < q.progress) {
    return {
      ...map,
      tut_explore_20: {
        ...q,
        progress: visited.length,
        completed: visited.length >= 20,
        visitedSectorKeys: visited
      }
    };
  }
  return map;
};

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
    overridePlayer?: PlayerStats,
    overrideInventory?: InventoryItem[]
  ) => Promise<void>;
  notify: NotifyFn;
}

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
  notify
}: UseQuestsProps) {
  const [questsState, setQuestsState] = useState<PlayerQuestsMap>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_QUESTS_KEY);
      const parsed = raw ? (JSON.parse(raw) as PlayerQuestsMap) : {};
      return sanitizeExploreQuest(parsed);
    } catch {
      return {};
    }
  });

  const persistQuests = useCallback(
    async (nextMap: PlayerQuestsMap) => {
      try {
        localStorage.setItem(LOCAL_QUESTS_KEY, JSON.stringify(nextMap));
      } catch {}

      if (!userId) return;
      try {
        await supabase
          .from('players')
          .update({ quests: nextMap, updated_at: new Date().toISOString() })
          .eq('id', userId);
      } catch {
        // Фолбек у localStorage
      }
    },
    [userId]
  );

  // Завантаження прогресу завдань із Supabase з автоматичним виправленням старого запису
  useEffect(() => {
    if (!userId) return;

    supabase
      .from('players')
      .select('quests')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!error && data && data.quests && typeof data.quests === 'object') {
          const rawMap = data.quests as PlayerQuestsMap;
          const cleaned = sanitizeExploreQuest(rawMap);
          setQuestsState(cleaned);
          persistQuests(cleaned);
        }
      });
  }, [userId, persistQuests]);

  // 1. Відстеження унікальних секторів, у які гравець реально зайшов фізично
  useEffect(() => {
    if (!hasCompletedOnboarding || !userId) return;

    const currentKey = `${coords.lat.toFixed(5)}-${coords.lng.toFixed(5)}`;

    setQuestsState((prev) => {
      const def = GAME_QUESTS.find((q) => q.id === 'tut_explore_20');
      if (!def) return prev;

      const existing = prev['tut_explore_20'] || {
        progress: 0,
        completed: false,
        claimed: false,
        visitedSectorKeys: []
      };

      const visited = Array.isArray(existing.visitedSectorKeys) ? existing.visitedSectorKeys : [];

      const alreadyVisited = visited.some((key) => {
        if (key === currentKey) return true;
        const [vLat, vLng] = key.split('-').map(Number);
        if (isNaN(vLat) || isNaN(vLng)) return false;
        return calculateHaversineDistanceMeters(coords.lat, coords.lng, vLat, vLng) < 45;
      });

      if (alreadyVisited) return prev;

      const nextVisited = [...visited, currentKey];
      const nextProgress = Math.min(def.targetValue, nextVisited.length);
      const isNowCompleted = nextProgress >= def.targetValue;

      const next: PlayerQuestsMap = {
        ...prev,
        tut_explore_20: {
          ...existing,
          progress: nextProgress,
          completed: existing.claimed ? true : isNowCompleted,
          visitedSectorKeys: nextVisited,
          updatedAt: new Date().toISOString()
        }
      };

      persistQuests(next);

      if (isNowCompleted && !existing.completed) {
        setTimeout(() => {
          notify(`📋 Завдання виконано: «${def.title}»! Заберіть нагороду у вкладці Завдань.`, 'success');
        }, 0);
      }

      return next;
    });
  }, [hasCompletedOnboarding, userId, coords.lat, coords.lng, persistQuests, notify]);

  // 2. Автоматичне оновлення решти навчальних завдань та знайдених зачіпок у рюкзаку
  useEffect(() => {
    setQuestsState((prev) => {
      let changed = false;
      const next: PlayerQuestsMap = { ...prev };

      const updateProgress = (questId: string, currentVal: number) => {
        const def = GAME_QUESTS.find((q) => q.id === questId);
        if (!def) return;
        const existing = next[questId] || { progress: 0, completed: false, claimed: false };
        const clamped = Math.min(def.targetValue, Math.max(existing.progress, currentVal));
        const isNowCompleted = clamped >= def.targetValue;

        if (clamped !== existing.progress || isNowCompleted !== existing.completed) {
          next[questId] = {
            ...existing,
            progress: clamped,
            completed: isNowCompleted,
            updatedAt: new Date().toISOString()
          };
          changed = true;
          if (isNowCompleted && !existing.completed) {
            setTimeout(() => {
              notify(`📋 Завдання виконано: «${def.title}»! Заберіть нагороду у вкладці Завдань.`, 'success');
            }, 0);
          }
        }
      };

      const hasCampfire = inventory.some((i) => i.id === 'campfire' && i.count > 0);
      if (hasCampfire || Boolean(campCoords)) {
        updateProgress('tut_craft_campfire', 1);
      }
      if (Boolean(campCoords)) {
        updateProgress('tut_build_camp', 1);
      }
      updateProgress('tut_collect_50_chips', player.astatCoins);

      // Глобальні лор-директиви — рахуємо унікальні знайдені документи-зачіпки в інвентарі
      const ownedIds = new Set(inventory.filter((i) => i.count > 0).map((i) => i.id));
      for (const loreQuest of GAME_QUESTS.filter((q) => q.category === 'lore')) {
        const foundCluesForQuest = LORE_CLUE_ITEMS.filter(
          (clue) => clue.questId === loreQuest.id && ownedIds.has(clue.id)
        ).length;
        updateProgress(loreQuest.id, foundCluesForQuest);
      }

      if (changed) {
        persistQuests(next);
        return next;
      }
      return prev;
    });
  }, [inventory, campCoords, player.astatCoins, persistQuests, notify]);

  // Зарахування першого обшуку місцевості
  const trackSearchCompletion = useCallback(() => {
    setQuestsState((prev) => {
      const def = GAME_QUESTS.find((q) => q.id === 'tut_first_search');
      if (!def) return prev;
      const existing = prev['tut_first_search'] || { progress: 0, completed: false, claimed: false };
      if (existing.completed) return prev;

      const next: PlayerQuestsMap = {
        ...prev,
        tut_first_search: {
          ...existing,
          progress: 1,
          completed: true,
          updatedAt: new Date().toISOString()
        }
      };
      persistQuests(next);
      notify(`📋 Завдання виконано: «${def.title}»!`, 'success');
      return next;
    });
  }, [persistQuests, notify]);

  // Отримання нагороди за виконане завдання
  const claimQuestReward = useCallback(
    async (questId: string) => {
      const def = GAME_QUESTS.find((q) => q.id === questId);
      const state = questsState[questId];
      if (!def || !state || !state.completed || state.claimed) return;

      const rewardChips = def.reward.microchips || 0;
      const rewardItems = def.reward.items || [];

      const nextInventory = [...inventory];
      for (const item of rewardItems) {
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

      // Спочатку синхронізуємо інвентар у Supabase, щоб серверна функція бачила 3 зачіпки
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
          revealedTarget,
          updatedAt: new Date().toISOString()
        }
      };

      setPlayer(nextPlayer);
      setInventory(nextInventory);
      setQuestsState(nextQuests);
      await persistQuests(nextQuests);

      if (revealedTarget) {
        notify(
          `🧭 Координати розшифровано: ${revealedTarget.targetName} [${revealedTarget.lat.toFixed(4)}°, ${revealedTarget.lng.toFixed(4)}°]!`,
          'success'
        );
      } else {
        notify(
          `🎁 Нагороду за «${def.title}» отримано${rewardChips > 0 ? ` (+${rewardChips} мікросхем)` : ''}!`,
          'success'
        );
      }
    },
    [questsState, inventory, player, setPlayer, setInventory, syncGameState, persistQuests, notify]
  );

  const unclaimedCompletedCount = GAME_QUESTS.filter(
    (q) => questsState[q.id]?.completed && !questsState[q.id]?.claimed
  ).length;

  return {
    questsState,
    unclaimedCompletedCount,
    trackSearchCompletion,
    claimQuestReward
  };
}