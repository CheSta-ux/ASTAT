import { useState, useEffect, useCallback, useRef } from 'react';
import type { Coordinates, ExpeditionState, InventoryItem, OtherPlayerCamp, PlayerStats, TabType } from '../types/game';
import { getSearchEventForBiome } from '../constants/searchEvents';
import type { SearchEventChoice } from '../constants/searchEvents';
import type { ActiveSearchEventState } from '../components/SearchEventModal';
import type { AcquiredLootPayload } from '../components/LootAcquiredPopup';
import { calculateHaversineDistanceMeters } from '../utils/coordinates';
import { createSectorData } from '../utils/sectorGenerator';
import { detectGridWater, getCachedSectorTerrain } from '../utils/waterDetectorService';
import {
  loadSectorSearchHistory,
  getSectorSearchStatus,
  recordSectorSearch,
  formatCooldownTimer,
  type SectorSearchRecord
} from '../utils/sectorCooldownManager';
import { getRandomLoot, rollLoreClueDrop } from '../constants/lootDictionary';
import type { ForeignStashLootResult } from './useStashesAndCamps';
import type { NotifyFn } from './useNotifications';

interface UseSectorSearchProps {
  userId?: string | null;
  coords: Coordinates;
  campCoords: Coordinates | null;
  player: PlayerStats;
  setPlayer: React.Dispatch<React.SetStateAction<PlayerStats>>;
  inventory: InventoryItem[];
  setInventory: React.Dispatch<React.SetStateAction<InventoryItem[]>>;
  expedition: ExpeditionState | null;
  isUnconscious: boolean;
  setActiveTab: React.Dispatch<React.SetStateAction<TabType>>;
  onSearchCompleted?: () => void;
  onLootPopup?: (payload: AcquiredLootPayload) => void;
  getForeignCampAt: (lat: number, lng: number) => OtherPlayerCamp | null;
  tryLootForeignStashAt: (lat: number, lng: number, chance?: number) => Promise<ForeignStashLootResult | null>;
  syncGameState: (
    overridePlayer?: PlayerStats,
    overrideInventory?: InventoryItem[]
  ) => Promise<void>;
  notify: NotifyFn;
}

export function useSectorSearch({
  userId,
  coords,
  campCoords,
  player,
  setPlayer,
  inventory,
  setInventory,
  expedition,
  isUnconscious,
  setActiveTab,
  onSearchCompleted,
  onLootPopup,
  getForeignCampAt,
  tryLootForeignStashAt,
  syncGameState,
  notify
}: UseSectorSearchProps) {
  const [sectorSearches, setSectorSearches] = useState<Record<string, SectorSearchRecord>>(() =>
    loadSectorSearchHistory(userId)
  );
  const [activeSearchEvent, setActiveSearchEvent] = useState<ActiveSearchEventState | null>(null);

  useEffect(() => {
    setSectorSearches(loadSectorSearchHistory(userId));
  }, [userId]);

  // Етап 1: Відкриття вікна розвідки (перевірка умов БЕЗ передчасного списання ситості та спроб)
  const handleSearch = useCallback(async () => {
    if (isUnconscious || player.hp <= 0) {
      setActiveSearchEvent(null);
      notify('Ви без свідомості! Пошук ресурсів неможливий.', 'danger');
      return;
    }

    if (expedition) {
      setActiveSearchEvent(null);
      notify('Неможливо обшукувати сектор під час руху!', 'warn');
      return;
    }

    const distToCamp = campCoords
      ? calculateHaversineDistanceMeters(coords.lat, coords.lng, campCoords.lat, campCoords.lng)
      : Infinity;
    if (distToCamp < 50) {
      setActiveSearchEvent(null);
      notify('Ви у безпечному таборі. Вийдіть у сусідні сектори для пошуку припасів.', 'info');
      return;
    }

    const foreignCamp = getForeignCampAt(coords.lat, coords.lng);
    if (foreignCamp) {
      setActiveSearchEvent(null);
      notify(
        `🛡️ Це табір виживанця «${foreignCamp.ownerCallsign}». Пошук предметів на території чужої бази заблоковано!`,
        'warn'
      );
      return;
    }

    const currentStatus = getSectorSearchStatus(coords.lat, coords.lng, sectorSearches);
    if (currentStatus.isDepleted) {
      setActiveSearchEvent(null);
      notify(
        `Сектор зачищено! Повторний огляд через ${formatCooldownTimer(currentStatus.cooldownRemainingMs)}`,
        'warn'
      );
      return;
    }

    if (player.hunger < 4) {
      setActiveSearchEvent(null);
      notify('Занадто низька ситість для обшуку (-4% потрібно).', 'danger');
      return;
    }

    const sectorKey = `${coords.lat.toFixed(5)}-${coords.lng.toFixed(5)}`;
    const cached = getCachedSectorTerrain(coords.lat, coords.lng);
    const terrain =
      cached ||
      (await detectGridWater([{ lat: coords.lat, lng: coords.lng, key: sectorKey }]))[sectorKey];

    const isDeepWater = Boolean(terrain?.isWater && terrain?.biome === 'water');
    const currentSector = createSectorData(
      coords.lat,
      coords.lng,
      isDeepWater,
      Boolean(terrain?.isCoast),
      false,
      terrain?.biome
    );
    const sectorBiome = terrain?.biome || currentSector.icon || currentSector.id || 'forest';
    const scenario = getSearchEventForBiome(
      sectorBiome,
      currentSector.name,
      player.specialization,
      activeSearchEvent?.scenario.id
    );

    setActiveSearchEvent({
      scenario,
      sectorName: currentSector.name,
      sectorBiome
    });
  }, [
    isUnconscious,
    expedition,
    coords,
    campCoords,
    getForeignCampAt,
    sectorSearches,
    player.hp,
    player.hunger,
    player.specialization,
    notify,
    activeSearchEvent?.scenario.id
  ]);

  const handleContinueSearch = useCallback(async () => {
    const currentStatus = getSectorSearchStatus(coords.lat, coords.lng, sectorSearches);

    if (currentStatus.isDepleted || currentStatus.searchesLeft <= 0) {
      setActiveSearchEvent(null);
      notify(
        `Сектор зачищено! Повторний огляд через ${formatCooldownTimer(currentStatus.cooldownRemainingMs)}.`,
        'warn'
      );
      return;
    }

    if (isUnconscious || player.hp <= 0 || expedition) {
      setActiveSearchEvent(null);
      return;
    }

    if (player.hunger < 4) {
      setActiveSearchEvent(null);
      notify('Занадто низька ситість для наступної спроби (-4% потрібно).', 'danger');
      return;
    }

    await handleSearch();
  }, [
    coords.lat,
    coords.lng,
    sectorSearches,
    isUnconscious,
    player.hp,
    player.hunger,
    expedition,
    handleSearch,
    notify
  ]);

  // Розрахунок підсумків обшуку після завершення таймера
  const executeSearchOutcome = useCallback(
    async (eventSnapshot: ActiveSearchEventState, choice: SearchEventChoice) => {
      const { sectorName, sectorBiome } = eventSnapshot;
      const roll = Math.random();

      const nextPlayer: PlayerStats = { ...player };
      const nextInventory: InventoryItem[] = [...inventory];
      const isZombified = nextPlayer.conditions.includes('zombified');

      // 1. Пастка
      if (choice.trapChance > 0 && roll < choice.trapChance) {
        const dmg =
          player.specialization === 'soldier'
            ? Math.max(4, Math.round(choice.trapDamage * 0.67))
            : choice.trapDamage;
        const nextHp = Math.max(0, nextPlayer.hp - dmg);
        nextPlayer.hp = nextHp;

        const hadBleeding = nextPlayer.conditions.includes('bleeding');
        if (!hadBleeding) {
          nextPlayer.conditions = [...nextPlayer.conditions, 'bleeding'];
        }

        if (nextHp <= 0 && !nextPlayer.conditions.includes('unconscious')) {
          nextPlayer.conditions = [...nextPlayer.conditions, 'unconscious'];
        }

        setPlayer(nextPlayer);
        syncGameState(nextPlayer, nextInventory);

        setActiveSearchEvent({
          ...eventSnapshot,
          inProgress: undefined,
          resolved: {
            outcome: 'trap',
            narrative: choice.trapNarrative || 'Під час обшуку спрацювала прихована пастка!',
            damageTaken: dmg,
            gotBleeding: !hadBleeding
          }
        });

        if (nextHp <= 0) {
          notify('💀 Ви впали без свідомості від отриманих ран!', 'danger');
          setActiveTab('inventory');
        } else {
          notify(`🩸 Пастка! Отримано ${dmg} шкоди та кровотечу!`, 'danger');
        }
        return;
      }

      // 2. Успішний лут
      if (Math.random() < choice.lootChance) {
        const foundItem = getRandomLoot(sectorBiome, sectorName, choice.preferredLootIds);
        let chipsFound = 0;

        if (foundItem.id === 'microchip') {
          const rawChips = foundItem.count || 1;
          if (isZombified && Math.random() >= 0.2) {
            notify('💀 Знайдено пошкоджену схему — через клеймо «Зомбований» (-80%) деталь непридатна!', 'warn');
          } else {
            chipsFound = isZombified ? Math.max(1, Math.floor(rawChips * 0.2)) : rawChips;
            nextPlayer.astatCoins += chipsFound;
          }
        } else {
          const idx = nextInventory.findIndex((i) => i.id === foundItem.id);
          if (idx >= 0) {
            nextInventory[idx] = { ...nextInventory[idx], count: nextInventory[idx].count + (foundItem.count || 1) };
          } else {
            nextInventory.push({ ...foundItem, count: foundItem.count || 1 });
          }
        }

        if (choice.bonusChipChance && Math.random() < choice.bonusChipChance) {
          if (!isZombified || Math.random() < 0.2) {
            chipsFound += 1;
            nextPlayer.astatCoins += 1;
          }
        }

        // Перевірка знаходження фізичної зачіпки
        const ownedIds = new Set(nextInventory.map((i) => i.id));
        const foundClueItem = rollLoreClueDrop(sectorBiome, sectorName, ownedIds);
        if (foundClueItem) {
          nextInventory.push({
            id: foundClueItem.id,
            name: foundClueItem.name,
            type: foundClueItem.type,
            count: 1,
            value: foundClueItem.value,
            desc: foundClueItem.desc
          });
        }

        const foreignDiscoveryChance =
          player.specialization === 'scout' || choice.riskLevel === 'high' ? 0.9 : 0.65;
        const foreignLoot = await tryLootForeignStashAt(coords.lat, coords.lng, foreignDiscoveryChance);

        if (foreignLoot) {
          if (foreignLoot.takenItem) {
            const fIdx = nextInventory.findIndex((i) => i.id === foreignLoot.takenItem!.id);
            if (fIdx >= 0) {
              nextInventory[fIdx] = {
                ...nextInventory[fIdx],
                count: nextInventory[fIdx].count + foreignLoot.takenItem.count
              };
            } else {
              nextInventory.push({ ...foreignLoot.takenItem });
            }
          }
          if (foreignLoot.takenCoins > 0) {
            nextPlayer.astatCoins += foreignLoot.takenCoins;
          }
        }

        let healedHp = 0;
        if (choice.healBonus && choice.healBonus > 0) {
          const before = nextPlayer.hp;
          nextPlayer.hp = Math.min(nextPlayer.maxHp, nextPlayer.hp + choice.healBonus);
          healedHp = nextPlayer.hp - before;
        }

        let gotRadiation = false;
        if (choice.radChance && Math.random() < choice.radChance && !nextPlayer.conditions.includes('radiation')) {
          nextPlayer.conditions = [...nextPlayer.conditions, 'radiation'];
          gotRadiation = true;
        }

        setPlayer(nextPlayer);
        setInventory(nextInventory);
        syncGameState(nextPlayer, nextInventory);

        setActiveSearchEvent({
          ...eventSnapshot,
          inProgress: undefined,
          resolved: {
            outcome: 'loot',
            narrative: choice.successNarrative,
            foundItem: foundItem.id !== 'microchip' ? foundItem : undefined,
            foundClueItem: foundClueItem
              ? { id: foundClueItem.id, name: foundClueItem.name, fullText: foundClueItem.fullText }
              : undefined,
            chipsFound: chipsFound > 0 ? chipsFound : undefined,
            healedHp: healedHp > 0 ? healedHp : undefined,
            gotRadiation,
            foreignStashLoot: foreignLoot
              ? {
                  ownerCallsign: foreignLoot.stashOwnerCallsign,
                  takenItem: foreignLoot.takenItem,
                  takenCoins: foreignLoot.takenCoins
                }
              : undefined
          }
        });

        const popupItems: InventoryItem[] = [];
        if (foundItem.id !== 'microchip') {
          popupItems.push(foundItem);
        }
        if (foundClueItem) {
          popupItems.push({
            id: foundClueItem.id,
            name: foundClueItem.name,
            type: foundClueItem.type,
            count: 1,
            value: foundClueItem.value,
            desc: foundClueItem.desc
          });
        }
        if (foreignLoot?.takenItem) {
          popupItems.push(foreignLoot.takenItem);
        }
        const totalChipsGained = chipsFound + (foreignLoot?.takenCoins || 0);

        if (popupItems.length > 0 || totalChipsGained > 0) {
          onLootPopup?.({
            items: popupItems,
            chips: totalChipsGained,
            clueText: foundClueItem?.fullText
          });
        }

        if (foundClueItem) {
          notify(`📜 Знайдено зачіпку: «${foundClueItem.name}»!`, 'success');
        } else if (foreignLoot) {
          notify(`📦 Ви виявили чужий схрон (${foreignLoot.stashOwnerCallsign}) і забрали частину припасів!`, 'warn');
        } else if (foundItem.id !== 'microchip') {
          notify(`🎒 Знайдено: ${foundItem.name} (+${foundItem.count || 1})`, 'success');
        } else if (chipsFound > 0) {
          notify(`📟 Знайдено схем: +${chipsFound} шт.!`, 'success');
        }

        onSearchCompleted?.();
        return;
      }

      // 3. Порожньо
      setActiveSearchEvent({
        ...eventSnapshot,
        inProgress: undefined,
        resolved: {
          outcome: 'empty',
          narrative: choice.emptyNarrative
        }
      });
      notify('Обшук не дав результатів.', 'info');
      onSearchCompleted?.();
    },
    [
      player,
      inventory,
      coords,
      onSearchCompleted,
      onLootPopup,
      tryLootForeignStashAt,
      setPlayer,
      setInventory,
      syncGameState,
      setActiveTab,
      notify
    ]
  );

  const executeOutcomeRef = useRef(executeSearchOutcome);
  executeOutcomeRef.current = executeSearchOutcome;
  const finalizingRef = useRef(false);

  // Таймер очікування завершення обшуку
  useEffect(() => {
    const inProgress = activeSearchEvent?.inProgress;
    if (!inProgress || !activeSearchEvent) {
      finalizingRef.current = false;
      return;
    }

    const checkCompletion = () => {
      if (Date.now() >= inProgress.endsAt && !finalizingRef.current) {
        finalizingRef.current = true;
        executeOutcomeRef.current(activeSearchEvent, inProgress.choice);
      }
    };

    checkCompletion();
    const timer = setInterval(checkCompletion, 250);
    return () => clearInterval(timer);
  }, [activeSearchEvent]);

  // Етап 2: Вибір тактики списує -4% ситості, фіксує спробу сектора та запускає таймер (15 / 20 / 10 с)
  const handleResolveSearchChoice = useCallback(
    async (choice: SearchEventChoice) => {
      if (!activeSearchEvent || activeSearchEvent.resolved || activeSearchEvent.inProgress) return;

      if (isUnconscious || player.hp <= 0 || expedition) {
        setActiveSearchEvent(null);
        return;
      }

      const currentStatus = getSectorSearchStatus(coords.lat, coords.lng, sectorSearches);
      if (currentStatus.isDepleted) {
        setActiveSearchEvent(null);
        notify(
          `Сектор зачищено! Повторний огляд через ${formatCooldownTimer(currentStatus.cooldownRemainingMs)}`,
          'warn'
        );
        return;
      }

      if (player.hunger < 4) {
        setActiveSearchEvent(null);
        notify('Занадто низька ситість для обшуку (-4% потрібно).', 'danger');
        return;
      }

      const now = Date.now();
      const { updatedMap, newStatus } = recordSectorSearch(
        coords.lat,
        coords.lng,
        sectorSearches,
        now,
        userId
      );
      setSectorSearches(updatedMap);

      const updatedPlayer: PlayerStats = {
        ...player,
        hunger: Math.max(0, player.hunger - 4),
        searchesLeft: newStatus.searchesLeft
      };
      setPlayer(updatedPlayer);
      syncGameState(updatedPlayer);

      let durationSec = 15;
      if (choice.riskLevel === 'high') durationSec = 20;
      else if (choice.riskLevel === 'class') durationSec = 10;

      if (player.specialization === 'scout' && choice.riskLevel !== 'class') {
        durationSec = Math.max(3, Number((durationSec * 0.85).toFixed(1)));
      }

      setActiveSearchEvent({
        ...activeSearchEvent,
        inProgress: {
          choice,
          startedAt: now,
          endsAt: now + durationSec * 1000,
          totalSeconds: durationSec
        }
      });
    },
    [
      activeSearchEvent,
      isUnconscious,
      expedition,
      coords.lat,
      coords.lng,
      sectorSearches,
      userId,
      player,
      setPlayer,
      syncGameState,
      notify
    ]
  );

  const handleCancelSearch = useCallback(() => {
    setActiveSearchEvent(null);
    notify('Обшук перервано.', 'info');
  }, [notify]);

  const currentSectorSearchesLeft = getSectorSearchStatus(coords.lat, coords.lng, sectorSearches).searchesLeft;

  return {
    sectorSearches,
    activeSearchEvent,
    setActiveSearchEvent,
    currentSectorSearchesLeft,
    handleSearch,
    handleResolveSearchChoice,
    handleContinueSearch,
    handleCancelSearch
  };
}
