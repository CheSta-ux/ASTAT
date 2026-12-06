import { useState, useEffect, useCallback } from 'react';
import type {
  Coordinates,
  InventoryItem,
  PlayerQuestsMap,
  PlayerStats
} from '../types/game';
import { GAME_QUESTS } from '../constants/quests';
import { supabase } from '../lib/supabase';
import type { NotifyFn } from './useNotifications';

const LOCAL_QUESTS_KEY = 'astat_player_quests_v1';

interface UseQuestsProps {
  userId: string | null;
  player: PlayerStats;
  setPlayer: React.Dispatch<React.SetStateAction<PlayerStats>>;
  inventory: InventoryItem[];
  setInventory: React.Dispatch<React.SetStateAction<InventoryItem[]>>;
  campCoords: Coordinates | null;
  exploredSectors: string[];
  syncGameState: (
    overridePlayer?: PlayerStats,
    overrideInventory?: InventoryItem[]
  ) => Promise<void>;
  notify: NotifyFn;
}

export function useQuests({
  userId,
  player,
  setPlayer,
  inventory,
  setInventory,
  campCoords,
  exploredSectors,
  syncGameState,
  notify
}: UseQuestsProps) {
  const [questsState, setQuestsState] = useState<PlayerQuestsMap>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_QUESTS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  // Завантаження прогресу завдань із Supabase
  useEffect(() => {
    if (!userId) return;

    supabase
      .from('players')
      .select('quests')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!error && data && data.quests && typeof data.quests === 'object') {
          setQuestsState(data.quests as PlayerQuestsMap);
          try {
            localStorage.setItem(LOCAL_QUESTS_KEY, JSON.stringify(data.quests));
          } catch {}
        }
      });
  }, [userId]);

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
        // Якщо колонки quests ще немає в БД, прогрес збережено локально
      }
    },
    [userId]
  );

  // Автоматичне оновлення прогресу навчальних завдань за станом гравця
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
      updateProgress('tut_explore_20', exploredSectors.length);
      updateProgress('tut_collect_50_chips', player.astatCoins);

      if (changed) {
        persistQuests(next);
        return next;
      }
      return prev;
    });
  }, [inventory, campCoords, exploredSectors.length, player.astatCoins, persistQuests, notify]);

  // Подія обшуку сектора (оновлює перший обшук та прогрес глобальних лор-зачіпок за біомом)
  const trackSearchCompletion = useCallback(
    (sectorBiome: string, sectorName: string) => {
      const ctx = `${sectorBiome} ${sectorName}`.toLowerCase();

      setQuestsState((prev) => {
        const next: PlayerQuestsMap = { ...prev };
        let changed = false;

        const bump = (questId: string, amount = 1, clueMsg?: string) => {
          const def = GAME_QUESTS.find((q) => q.id === questId);
          if (!def) return;
          const existing = next[questId] || { progress: 0, completed: false, claimed: false };
          if (existing.completed) return;

          const nextVal = Math.min(def.targetValue, existing.progress + amount);
          const done = nextVal >= def.targetValue;
          next[questId] = {
            ...existing,
            progress: nextVal,
            completed: done,
            updatedAt: new Date().toISOString()
          };
          changed = true;

          if (done) {
            notify(`🏆 Директиву виконано: «${def.title}»! Заберіть нагороду у вкладці Завдань.`, 'success');
          } else if (clueMsg) {
            notify(`${clueMsg} (${nextVal}/${def.targetValue})`, 'info');
          }
        };

        // 1. Перший обшук
        bump('tut_first_search', 1);

        // 2. Зачіпка для Лабораторії «Оріон-7» (промзони, руїни, будівлі)
        if (
          (ctx.includes('factory') ||
            ctx.includes('industrial') ||
            ctx.includes('urban') ||
            ctx.includes('ruin') ||
            ctx.includes('build') ||
            ctx.includes('ангар') ||
            ctx.includes('підстанц') ||
            ctx.includes('промзон') ||
            ctx.includes('будівел') ||
            ctx.includes('руїн')) &&
          Math.random() < 0.65
        ) {
          bump('lore_find_lab', 1, '🔍 Знайдено архівний фрагмент координат лабораторії «Оріон-7»');
        }

        // 3. Зачіпка для Торговця мікросхемами (дороги, колії, перехрестя)
        if (
          (ctx.includes('road') ||
            ctx.includes('highway') ||
            ctx.includes('дорог') ||
            ctx.includes('колія') ||
            ctx.includes('шлях') ||
            ctx.includes('перехрест')) &&
          Math.random() < 0.7
        ) {
          bump('lore_chip_trader', 1, '📡 Перехоплено кодований маяк торговця мікросхемами');
        }

        // 4. Зачіпка для Торговця артефактами (височини, кар'єри, берег)
        if (
          (ctx.includes('mountain') ||
            ctx.includes('coast') ||
            ctx.includes('схил') ||
            ctx.includes('пагорб') ||
            ctx.includes('кар\'єр') ||
            ctx.includes('берег') ||
            ctx.includes('кряж')) &&
          Math.random() < 0.7
        ) {
          bump('lore_artifact_trader', 1, '🧭 Виявлено таємну мітку скупника аномальних артефактів');
        }

        // 5. Дослідження природи аномалій (лісові хащі або підвищений фон)
        if (
          (ctx.includes('forest') ||
            ctx.includes('anomaly') ||
            ctx.includes('ліс') ||
            ctx.includes('хащ') ||
            ctx.includes('вибалок') ||
            ctx.includes('болот')) &&
          Math.random() < 0.6
        ) {
          bump('lore_anomaly_origin', 1, '☢️ Зафіксовано залишкову резонансну хвилю Астату-211');
        }

        if (changed) {
          persistQuests(next);
          return next;
        }
        return prev;
      });
    },
    [persistQuests, notify]
  );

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

      const nextQuests: PlayerQuestsMap = {
        ...questsState,
        [questId]: {
          ...state,
          claimed: true,
          updatedAt: new Date().toISOString()
        }
      };

      setPlayer(nextPlayer);
      setInventory(nextInventory);
      setQuestsState(nextQuests);

      await Promise.all([
        syncGameState(nextPlayer, nextInventory),
        persistQuests(nextQuests)
      ]);

      notify(
        `🎁 Нагороду за «${def.title}» отримано${rewardChips > 0 ? ` (+${rewardChips} мікросхем)` : ''}!`,
        'success'
      );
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