import { useState, useEffect, useCallback, useRef } from 'react';
import type {
  Coordinates,
  EquipmentSlot,
  ExpeditionState,
  InventoryItem,
  OtherPlayerCamp,
  PlayerStats,
  TabType
} from '../types/game';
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
import {
  addItemsToInventory,
  computeActiveLoadout,
  degradeEquippedSlots
} from '../utils/equipmentSystem';
import {
  clampRadiation,
  getPlayerRadiationLevel,
  saveRadiationLevel,
  syncRadiationCondition
} from '../utils/radiationEngine';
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
    const baseBiome = terrain?.biome || currentSector.icon || currentSector.id || 'forest';
    const hasCloud = Boolean(currentSector.anomalyProfile) || currentSector.biomeType === 'anomaly';
    const triggerAnomalyRiftScenario =
      hasCloud &&
      (currentSector.anomalyTier === 'core' ? Math.random() < 0.85 : Math.random() < 0.45);
    const sectorBiome = triggerAnomalyRiftScenario ? 'anomaly' : baseBiome;

    const scenario = getSearchEventForBiome(
      sectorBiome,
      currentSector.name,
      player.specialization,
      activeSearchEvent?.scenario.id,
      triggerAnomalyRiftScenario ? currentSector.anomalyProfile : undefined
    );

    const loadout = computeActiveLoadout(inventory);
    const effectiveResistPercent = Math.round(
      loadout.getEffectiveHazardResist(currentSector.anomalyProfile) * 100
    );

    setActiveSearchEvent({
      scenario,
      sectorName: currentSector.name,
      sectorBiome,
      anomalyProfile: currentSector.anomalyProfile,
      anomalyTier: currentSector.anomalyTier,
      effectiveResistPercent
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
    inventory,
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

  const executeSearchOutcome = useCallback(
    async (eventSnapshot: ActiveSearchEventState, choice: SearchEventChoice) => {
      const { sectorName, sectorBiome, anomalyProfile, anomalyTier } = eventSnapshot;
      const isAnomalySector = Boolean(anomalyProfile || sectorBiome === 'anomaly');
      const isCore = anomalyTier === 'core';

      const loadout = computeActiveLoadout(inventory);
      const effectiveResist = loadout.getEffectiveHazardResist(anomalyProfile);

      const nextPlayer: PlayerStats = { ...player };
      const isZombified = nextPlayer.conditions.includes('zombified');

      const buildSearchWearMap = (isTrapHit: boolean): Partial<Record<EquipmentSlot, number>> => {
        const wear: Partial<Record<EquipmentSlot, number>> = {};
        if (isAnomalySector) {
          wear.head = isCore ? 10 : 5;
          wear.body = isCore ? 10 : 5;
          if (
            loadout.slots.sensor &&
            (loadout.slots.sensor.item.id === 'dosimeter' ||
              loadout.slots.sensor.item.id === 'anomaly_detector')
          ) {
            wear.sensor = isCore ? 6 : 3;
          }
        } else if (choice.radChance && choice.radChance > 0) {
          wear.head = 4;
          wear.body = 4;
        }

        if (choice.riskLevel === 'high') {
          wear.tool = 4;
        }

        if (isTrapHit) {
          wear.body = (wear.body || 0) + 6;
          wear.eyes = (wear.eyes || 0) + 6;
        }
        return wear;
      };

      // 1. Пастка
      const effectiveTrapChance = choice.trapChance * loadout.trapChanceMultiplier;
      const trapRoll = Math.random();

      if (effectiveTrapChance > 0 && trapRoll < effectiveTrapChance) {
        let rawDmg = choice.trapDamage;
        if (player.specialization === 'soldier') {
          rawDmg = Math.round(rawDmg * 0.67);
        }
        if (loadout.totalTrapDamageReduce > 0) {
          rawDmg = Math.round(rawDmg * (1 - loadout.totalTrapDamageReduce));
        }
        const dmg = Math.max(3, rawDmg);

        const nextHp = Math.max(0, nextPlayer.hp - dmg);
        nextPlayer.hp = nextHp;

        const hadBleeding = nextPlayer.conditions.includes('bleeding');
        if (!hadBleeding) {
          nextPlayer.conditions = [...nextPlayer.conditions, 'bleeding'];
        }

        let gotRadiation = false;
        let trapRadGained = 0;
        let totalRadAfterTrap = Math.round(getPlayerRadiationLevel(nextPlayer));
        if (isAnomalySector) {
          const rawTrapDose = isCore ? 24 : 14;
          const mitigatedTrapDose = Number((rawTrapDose * (1 - effectiveResist)).toFixed(1));
          if (mitigatedTrapDose >= 0.8) {
            const prevRad = getPlayerRadiationLevel(nextPlayer);
            const nextRad = clampRadiation(prevRad + mitigatedTrapDose);
            nextPlayer.radiationLevel = nextRad;
            nextPlayer.conditions = syncRadiationCondition(nextPlayer.conditions, nextRad);
            saveRadiationLevel(userId, nextRad);
            trapRadGained = Math.max(1, Math.round(mitigatedTrapDose));
            totalRadAfterTrap = Math.round(nextRad);
            gotRadiation = prevRad < 100 && nextRad >= 100;
          }
        }

        if (nextHp <= 0 && !nextPlayer.conditions.includes('unconscious')) {
          nextPlayer.conditions = [...nextPlayer.conditions, 'unconscious'];
        }

        const wearReport = degradeEquippedSlots(inventory, buildSearchWearMap(true));

        setPlayer(nextPlayer);
        setInventory(wearReport.nextInventory);
        syncGameState(nextPlayer, wearReport.nextInventory);

        setActiveSearchEvent({
          ...eventSnapshot,
          inProgress: undefined,
          resolved: {
            outcome: 'trap',
            narrative: choice.trapNarrative || 'Під час обшуку спрацювала прихована загроза!',
            damageTaken: dmg,
            gotBleeding: !hadBleeding,
            gotRadiation,
            radDoseGained: trapRadGained > 0 ? trapRadGained : undefined,
            totalRadiationAfter: trapRadGained > 0 ? totalRadAfterTrap : undefined,
            gearWear: wearReport.wornItems,
            brokenGearNames: wearReport.brokenNames
          }
        });

        if (wearReport.brokenNames.length > 0) {
          notify(`⚠️ Захист зношено до 0%: ${wearReport.brokenNames.join(', ')}!`, 'warn');
        }

        if (nextHp <= 0) {
          notify('💀 Ви впали без свідомості від отриманих ран!', 'danger');
          setActiveTab('inventory');
        } else {
          notify(`🩸 Ураження! Отримано -${dmg} HP та кровотечу!`, 'danger');
        }
        return;
      }

      // 2. Успішний лут
      if (Math.random() < choice.lootChance) {
        const wearReport = degradeEquippedSlots(inventory, buildSearchWearMap(false));
        let workingInventory = wearReport.nextInventory;

        const foundItem = getRandomLoot(sectorBiome, sectorName, choice.preferredLootIds, {
          anomalyTier,
          anomalyProfile,
          artifactBoost: loadout.artifactFindBoost
        });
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
          workingInventory = addItemsToInventory(workingInventory, [
            { ...foundItem, count: foundItem.count || 1 }
          ]);
        }

        const totalBonusChipChance = (choice.bonusChipChance || 0) + loadout.bonusChipBoost;
        if (totalBonusChipChance > 0 && Math.random() < totalBonusChipChance) {
          if (!isZombified || Math.random() < 0.2) {
            chipsFound += 1;
            nextPlayer.astatCoins += 1;
          }
        }

        const ownedIds = new Set(workingInventory.map((i) => i.id));
        const foundClueItem = rollLoreClueDrop(sectorBiome, sectorName, ownedIds);
        if (foundClueItem) {
          workingInventory = addItemsToInventory(workingInventory, [
            {
              id: foundClueItem.id,
              name: foundClueItem.name,
              type: foundClueItem.type,
              count: 1,
              value: foundClueItem.value,
              desc: foundClueItem.desc
            }
          ]);
        }

        const foreignDiscoveryChance =
          player.specialization === 'scout' || choice.riskLevel === 'high' ? 0.9 : 0.65;
        const foreignLoot = await tryLootForeignStashAt(coords.lat, coords.lng, foreignDiscoveryChance);

        if (foreignLoot) {
          if (foreignLoot.takenItem) {
            workingInventory = addItemsToInventory(workingInventory, [foreignLoot.takenItem]);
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

        const hasRadHazard = isAnomalySector || Boolean(choice.radChance && choice.radChance > 0);
        let gotRadiation = false;
        let blockedRadiation = false;
        let radDoseGained = 0;
        let totalRadiationAfter = Math.round(getPlayerRadiationLevel(nextPlayer));

        if (hasRadHazard) {
          const baseDose = isAnomalySector ? (isCore ? 16 : 9) : 10;
          const riskMult =
            choice.riskLevel === 'high' ? 1.35 : choice.riskLevel === 'class' ? 0.6 : 1.0;
          const rawDose = baseDose * riskMult;
          const mitigatedDose = Number((rawDose * (1 - effectiveResist)).toFixed(1));

          if (mitigatedDose >= 0.8) {
            const prevRad = getPlayerRadiationLevel(nextPlayer);
            const nextRad = clampRadiation(prevRad + mitigatedDose);
            nextPlayer.radiationLevel = nextRad;
            nextPlayer.conditions = syncRadiationCondition(nextPlayer.conditions, nextRad);
            saveRadiationLevel(userId, nextRad);
            radDoseGained = Math.max(1, Math.round(mitigatedDose));
            totalRadiationAfter = Math.round(nextRad);
            gotRadiation = prevRad < 100 && nextRad >= 100;
          } else if (effectiveResist > 0) {
            blockedRadiation = true;
          }
        }

        setPlayer(nextPlayer);
        setInventory(workingInventory);
        syncGameState(nextPlayer, workingInventory);

        setActiveSearchEvent({
          ...eventSnapshot,
          effectiveResistPercent: Math.round(
            computeActiveLoadout(workingInventory).getEffectiveHazardResist(anomalyProfile) * 100
          ),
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
            radDoseGained: radDoseGained > 0 ? radDoseGained : undefined,
            totalRadiationAfter: radDoseGained > 0 ? totalRadiationAfter : undefined,
            blockedRadiation,
            gearWear: wearReport.wornItems,
            brokenGearNames: wearReport.brokenNames,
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

        if (wearReport.brokenNames.length > 0) {
          notify(`⚠️ Захист зношено до 0%: ${wearReport.brokenNames.join(', ')}!`, 'warn');
        } else if (foundClueItem) {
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
      const emptyWearReport = degradeEquippedSlots(inventory, buildSearchWearMap(false));
      if (emptyWearReport.wornItems.length > 0) {
        setInventory(emptyWearReport.nextInventory);
        syncGameState(player, emptyWearReport.nextInventory);
      }

      setActiveSearchEvent({
        ...eventSnapshot,
        inProgress: undefined,
        resolved: {
          outcome: 'empty',
          narrative: choice.emptyNarrative,
          gearWear: emptyWearReport.wornItems,
          brokenGearNames: emptyWearReport.brokenNames
        }
      });

      if (emptyWearReport.brokenNames.length > 0) {
        notify(`⚠️ Захист зношено до 0%: ${emptyWearReport.brokenNames.join(', ')}!`, 'warn');
      } else {
        notify('Обшук не дав результатів.', 'info');
      }
      onSearchCompleted?.();
    },
    [
      userId,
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
