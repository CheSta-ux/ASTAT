import { useState, useEffect, useCallback } from 'react';
import type {
  Coordinates,
  EquipmentSlot,
  ExpeditionState,
  InventoryItem,
  OtherPlayerCamp,
  PlayerCondition,
  PlayerStats,
  SectorStash,
  TabType,
  WorldEnvironment
} from '../types/game';
import {
  calculateRealisticTravelTime,
  calculateHaversineDistanceMeters,
  offsetGeoBySectors
} from '../utils/coordinates';
import { getCachedSectorTerrain, checkCoordinateIsWater } from '../utils/waterDetectorService';
import { createSectorData } from '../utils/sectorGenerator';
import { getSectorSearchStatus, type SectorSearchRecord } from '../utils/sectorCooldownManager';
import {
  addItemsToInventory,
  computeActiveLoadout,
  consumeItemsFromInventory,
  degradeEquippedSlots,
  getUsableItemCount,
  performFieldRepair
} from '../utils/equipmentSystem';
import {
  clampRadiation,
  computeImmediateEntryPulse,
  getAntiradDrugEffect,
  getPlayerRadiationLevel,
  saveRadiationLevel,
  syncRadiationCondition
} from '../utils/radiationEngine';
import { saveActiveExpedition, getSurroundingSectorKeys } from './usePlayerPersistence';
import { useGameLoop } from './useGameLoop';
import type { NotifyFn } from './useNotifications';
import type { CraftRecipe } from '../constants/craftingRecipes';

interface UsePlayerActionsProps {
  userId?: string | null;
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
  expedition: ExpeditionState | null;
  setExpedition: React.Dispatch<React.SetStateAction<ExpeditionState | null>>;
  setSelectedTarget: React.Dispatch<React.SetStateAction<any>>;
  setActiveTab: React.Dispatch<React.SetStateAction<TabType>>;
  sectorSearches: Record<string, SectorSearchRecord>;
  worldEnvironment: WorldEnvironment;
  getForeignCampAt: (lat: number, lng: number) => OtherPlayerCamp | null;
  createDeathStash: (
    lat: number,
    lng: number,
    ownerCallsign: string,
    droppedItems: InventoryItem[],
    droppedCoins: number
  ) => Promise<boolean>;
  claimOwnStash: (stash: SectorStash) => Promise<{ items: InventoryItem[]; coins: number } | null>;
  sendMessage: (text: string, type: 'local' | 'frequency', target: string) => Promise<void>;
  syncGameState: (
    overridePlayer?: PlayerStats,
    overrideInventory?: InventoryItem[],
    overrideCoords?: Coordinates,
    overrideCamp?: Coordinates | null,
    overrideExplored?: string[]
  ) => Promise<void>;
  notify: NotifyFn;
}

export function usePlayerActions({
  userId,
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
  expedition,
  setExpedition,
  setSelectedTarget,
  setActiveTab,
  sectorSearches,
  worldEnvironment,
  getForeignCampAt,
  createDeathStash,
  claimOwnStash,
  sendMessage,
  syncGameState,
  notify
}: UsePlayerActionsProps) {
  const isUnconscious = player.hp <= 0 || player.conditions.includes('unconscious');
  const [sosCooldown, setSosCooldown] = useState<number>(0);

  useEffect(() => {
    if (isUnconscious) {
      setActiveTab((prev) => (prev === 'map' ? 'inventory' : prev));
    }
  }, [isUnconscious, setActiveTab]);

  useEffect(() => {
    if (sosCooldown <= 0) return;
    const interval = setInterval(() => {
      setSosCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [sosCooldown]);

  const handleCallForHelp = useCallback(async () => {
    if (sosCooldown > 0) {
      notify(`Зв'язки перенапружені! Зачекайте ще ${sosCooldown} с перед наступним криком.`, 'warn');
      return;
    }

    const coordsStr = `${coords.lat.toFixed(4)}°, ${coords.lng.toFixed(4)}°`;
    const localSectorTarget = `${coords.lat.toFixed(3)}-${coords.lng.toFixed(3)}`;
    const screamText = `🚨 [КРИК ПРО ДОПОМОГУ]: "Я поранений в секторі ${coordsStr}! Допоможіть хто-небудь!"`;

    await sendMessage(screamText, 'local', localSectorTarget);
    setSosCooldown(60);
    notify('📢 Крик про допомогу рознісся сектором! (Кулдаун: 60с)', 'warn');
    setActiveTab('radio');
  }, [sosCooldown, coords, sendMessage, notify, setActiveTab]);

  const handleSurrender = useCallback(async () => {
    const deathLat = coords.lat;
    const deathLng = coords.lng;
    const droppedItems = [...inventory];
    const droppedCoins = player.astatCoins;
    const lostItemsCount = droppedItems.reduce((sum, item) => sum + item.count, 0);

    const stashCreated = await createDeathStash(
      deathLat,
      deathLng,
      player.callsign || player.name,
      droppedItems,
      droppedCoins
    );

    const hasCamp = Boolean(campCoords);
    let respawnCoords: Coordinates;

    if (campCoords) {
      respawnCoords = { ...campCoords };
    } else {
      let chosenLat = deathLat;
      let chosenLng = deathLng;

      for (let attempt = 0; attempt < 8; attempt++) {
        const angle = Math.random() * Math.PI * 2;
        const distSectors = 8 + Math.floor(Math.random() * 7);
        const dx = Math.round(Math.cos(angle) * distSectors);
        const dy = Math.round(Math.sin(angle) * distSectors);
        const candidate = offsetGeoBySectors(deathLat, deathLng, dx, dy);

        const waterCheck = await checkCoordinateIsWater(candidate.lat, candidate.lng);
        if (!waterCheck.isWater) {
          chosenLat = Number(candidate.lat.toFixed(5));
          chosenLng = Number(candidate.lng.toFixed(5));
          break;
        }
      }

      if (chosenLat === deathLat && chosenLng === deathLng) {
        const fallback = offsetGeoBySectors(deathLat, deathLng, 9, 9);
        chosenLat = Number(fallback.lat.toFixed(5));
        chosenLng = Number(fallback.lng.toFixed(5));
      }

      respawnCoords = {
        x: Math.round(chosenLng * 1000),
        y: Math.round(chosenLat * 1000),
        lat: chosenLat,
        lng: chosenLng
      };
    }

    const newRevealed = getSurroundingSectorKeys(respawnCoords.lat, respawnCoords.lng);
    const nextExplored = Array.from(new Set([...exploredSectors, ...newRevealed]));

    setCoords(respawnCoords);
    setExploredSectors(nextExplored);
    setSelectedTarget(null);
    setExpedition(null);
    saveActiveExpedition(null);
    setInventory([]);
    saveRadiationLevel(userId, 0);

    const respawnMaxHp = player.specialization === 'soldier' ? 120 : 100;
    const respawnHp = player.specialization === 'soldier' ? 72 : 60;
    const baseConds: PlayerCondition[] = hasCamp ? ['comfort'] : [];
    const preservedConditions: PlayerCondition[] = player.conditions.includes('zombified')
      ? [...baseConds, 'zombified']
      : baseConds;

    const respawnedPlayer: PlayerStats = {
      ...player,
      hp: respawnHp,
      maxHp: respawnMaxHp,
      hunger: 60,
      astatCoins: 0,
      radiationLevel: 0,
      conditions: preservedConditions,
      exploredCount: nextExplored.length
    };

    setPlayer(respawnedPlayer);
    syncGameState(respawnedPlayer, [], respawnCoords, undefined, nextExplored);

    const respawnDistMeters = calculateHaversineDistanceMeters(
      deathLat,
      deathLng,
      respawnCoords.lat,
      respawnCoords.lng
    );

    notify(
      stashCreated
        ? `💀 Ви загинули! Схрон (${lostItemsCount} речей) лишився на [${deathLat.toFixed(4)}°, ${deathLng.toFixed(4)}°]. Ви опритомніли за ${respawnDistMeters} м звідти.`
        : hasCamp
        ? `💀 Ви здалися та загинули. Повернення до базового табору.`
        : `💀 Ви загинули та опритомніли без спорядження за ${respawnDistMeters} м від місця падіння.`,
      'danger'
    );
    setActiveTab('map');
  }, [
    userId,
    coords,
    inventory,
    player,
    campCoords,
    exploredSectors,
    createDeathStash,
    setCoords,
    setExploredSectors,
    setSelectedTarget,
    setExpedition,
    setInventory,
    setPlayer,
    syncGameState,
    notify,
    setActiveTab
  ]);

  const handleClaimOwnStash = useCallback(
    async (stash: SectorStash) => {
      const recovered = await claimOwnStash(stash);
      if (!recovered) return;

      const mergedInventory = addItemsToInventory(inventory, recovered.items);

      const updatedPlayer: PlayerStats = {
        ...player,
        astatCoins: player.astatCoins + recovered.coins
      };

      setInventory(mergedInventory);
      setPlayer(updatedPlayer);
      syncGameState(updatedPlayer, mergedInventory);

      const totalRecovered = recovered.items.reduce((s, i) => s + i.count, 0);
      notify(
        `🎒 Схрон повернуто! Отримано ${totalRecovered} предметів${recovered.coins > 0 ? ` та ${recovered.coins} схем` : ''}.`,
        'success'
      );
    },
    [claimOwnStash, inventory, player, setInventory, setPlayer, syncGameState, notify]
  );

  const handleExpeditionComplete = useCallback(
    (expData: ExpeditionState) => {
      const destCoords: Coordinates = expData.targetCoords || {
        x: expData.targetX,
        y: expData.targetY,
        lat: coords.lat,
        lng: coords.lng
      };

      const distFromCamp = campCoords
        ? calculateHaversineDistanceMeters(destCoords.lat, destCoords.lng, campCoords.lat, campCoords.lng)
        : Infinity;
      const isAtCamp = distFromCamp < 50;

      const cachedDestTerrain = getCachedSectorTerrain(destCoords.lat, destCoords.lng);
      const destSector =
        expData.targetSectorData ||
        createSectorData(
          destCoords.lat,
          destCoords.lng,
          Boolean(cachedDestTerrain?.isWater && cachedDestTerrain?.biome === 'water'),
          Boolean(cachedDestTerrain?.isCoast),
          isAtCamp,
          cachedDestTerrain?.biome
        );
      const searchStatus = getSectorSearchStatus(destCoords.lat, destCoords.lng, sectorSearches);

      setCoords(destCoords);
      setSelectedTarget(null);
      setExpedition(null);
      saveActiveExpedition(null);

      const newRevealed = getSurroundingSectorKeys(destCoords.lat, destCoords.lng);
      const nextExplored = Array.from(new Set([...exploredSectors, ...newRevealed]));
      setExploredSectors(nextExplored);

      const loadout = computeActiveLoadout(inventory);
      const isAnomalyDest = Boolean(destSector.anomalyProfile) || destSector.biomeType === 'anomaly';
      const isCore = destSector.anomalyTier === 'core';
      const effectiveResist = loadout.getEffectiveHazardResist(destSector.anomalyProfile);

      let newHp = player.hp;
      const newHunger = Math.max(0, player.hunger - expData.hungerCost);
      let conditions: PlayerCondition[] = [...player.conditions];

      if (player.hunger < expData.hungerCost) {
        const penalty = (expData.hungerCost - player.hunger) * 2;
        newHp = Math.max(5, newHp - penalty);
      }

      // Миттєвий вхідний імпульс опромінення при вході під аномальну хмару (далі % росте з часом кожні 3с)
      const prevRad = getPlayerRadiationLevel(player);
      const entryPulse = computeImmediateEntryPulse({
        lat: destCoords.lat,
        lng: destCoords.lng,
        campCoords,
        inventory
      });
      const artifactPulse =
        !isAtCamp && loadout.unshieldedArtifactsCount > 0
          ? loadout.unshieldedArtifactsCount * 1.2 * (1 - loadout.totalRadResist * 0.6)
          : 0;
      const nextRadiation = clampRadiation(prevRad + entryPulse + artifactPulse);

      if (distFromCamp >= 50) {
        conditions = conditions.filter((c) => c !== 'comfort');
      } else if (!conditions.includes('comfort')) {
        conditions.push('comfort');
      }

      conditions = syncRadiationCondition(conditions, nextRadiation);
      saveRadiationLevel(userId, nextRadiation);

      // Цільовий знос спорядження під час переходу крізь активну зону
      const transitWear: Partial<Record<EquipmentSlot, number>> = {};
      if (!isAtCamp) {
        if (isAnomalyDest || destSector.radHazard > 0.25) {
          transitWear.head = isCore ? 6 : 3;
          transitWear.body = isCore ? 6 : 3;
          if (
            isAnomalyDest &&
            loadout.slots.sensor &&
            (loadout.slots.sensor.item.id === 'dosimeter' ||
              loadout.slots.sensor.item.id === 'anomaly_detector')
          ) {
            transitWear.sensor = isCore ? 3 : 2;
          }
        }

        if (worldEnvironment.dayPhase === 'night') {
          if (loadout.slots.eyes?.item.id === 'nvg') {
            transitWear.eyes = (transitWear.eyes || 0) + 3;
          }
          if (loadout.slots.sensor?.item.id === 'tactical_flashlight') {
            transitWear.sensor = (transitWear.sensor || 0) + 3;
          }
        }

        if (worldEnvironment.isFreezing && loadout.slots.body?.item.id === 'thermal_blanket') {
          transitWear.body = (transitWear.body || 0) + 3;
        }

        if (loadout.hotArtifactsCount > 0 && loadout.slots.container) {
          transitWear.container = 3;
        }
      }

      const wearReport = degradeEquippedSlots(inventory, transitWear);
      const inventoryChanged = wearReport.wornItems.length > 0;
      if (inventoryChanged) {
        setInventory(wearReport.nextInventory);
      }

      const updatedPlayer: PlayerStats = {
        ...player,
        hp: newHp,
        hunger: newHunger,
        searchesLeft: searchStatus.searchesLeft,
        conditions,
        radiationLevel: nextRadiation,
        exploredCount: nextExplored.length
      };

      setPlayer(updatedPlayer);
      syncGameState(
        updatedPlayer,
        inventoryChanged ? wearReport.nextInventory : undefined,
        destCoords,
        undefined,
        nextExplored
      );

      if (wearReport.brokenNames.length > 0) {
        notify(`⚠️ Під час маршу зношено до 0%: ${wearReport.brokenNames.join(', ')}!`, 'warn');
      } else if (prevRad < 100 && nextRadiation >= 100) {
        notify(
          '☢️ ОПРОМІНЕННЯ ДОСЯГЛО 100%! Почалася втрата здоровʼя — прийміть спеціальний антирад-препарат!',
          'danger'
        );
      } else if (isAnomalyDest) {
        notify(
          `☁️ Вхід під хмару (${destSector.name}): доза ${Math.round(nextRadiation)}%, захист ${Math.round(effectiveResist * 100)}%`,
          isCore ? 'danger' : 'warn'
        );
      } else if (searchStatus.isDepleted) {
        notify(`Сектор: ${destSector.name}. Ресурси вичерпано (24г)!`, 'warn');
      } else {
        notify(`Прибуття: ${destSector.name} (Розкрито нові сектори!)`, 'success');
      }
    },
    [
      userId,
      coords,
      campCoords,
      sectorSearches,
      exploredSectors,
      player,
      inventory,
      worldEnvironment.dayPhase,
      worldEnvironment.isFreezing,
      setCoords,
      setSelectedTarget,
      setExpedition,
      setExploredSectors,
      setInventory,
      setPlayer,
      syncGameState,
      notify
    ]
  );

  useGameLoop({
    userId,
    coords,
    campCoords,
    inventory,
    setInventory,
    expedition,
    setExpedition,
    onExpeditionComplete: handleExpeditionComplete,
    player,
    setPlayer,
    onNotify: notify
  });

  const handleStartExpedition = useCallback(
    (targetCoordObj: Coordinates) => {
      if (isUnconscious) {
        notify('Ви без свідомості! Пересування неможливе.', 'danger');
        return;
      }

      if (expedition) {
        notify('Ви вже перебуваєте в дорозі!', 'warn');
        return;
      }

      const distMeters = calculateHaversineDistanceMeters(coords.lat, coords.lng, targetCoordObj.lat, targetCoordObj.lng);
      if (distMeters < 50) {
        notify('Ви вже знаходитесь у цій точці.', 'warn');
        return;
      }

      const estimates = calculateRealisticTravelTime(
        coords,
        targetCoordObj,
        player.conditions,
        player.specialization,
        worldEnvironment
      );

      if (estimates.hungerCost > player.maxHunger) {
        notify(
          `Маршрут занадто далекий (${estimates.meters}м — потрібно ${estimates.hungerCost}% ситості, максимум ${player.maxHunger}%). Обирайте ближчий сектор!`,
          'danger'
        );
        return;
      }

      if (player.hunger < estimates.hungerCost) {
        notify(
          `Недостатньо ситості для цього маршу! Потрібно ${estimates.hungerCost}%, у вас зараз ${player.hunger}%. Поїжте або оберіть ближчу точку.`,
          'danger'
        );
        return;
      }

      const endsAt = Date.now() + estimates.seconds * 1000;
      const nextExpedition: ExpeditionState = {
        targetX: Math.round(targetCoordObj.lng * 1000),
        targetY: Math.round(targetCoordObj.lat * 1000),
        targetCoords: targetCoordObj,
        targetSectorData: (targetCoordObj as any).targetSectorData,
        totalDuration: estimates.seconds,
        remaining: estimates.seconds,
        endsAt,
        hungerCost: estimates.hungerCost,
        isMinimized: false
      };

      setExpedition(nextExpedition);
      saveActiveExpedition(nextExpedition);

      const timeLabel =
        estimates.seconds >= 60
          ? `${Math.floor(estimates.seconds / 60)} хв ${estimates.seconds % 60} с`
          : `${estimates.seconds} с`;
      notify(`Марш розпочато: ${estimates.meters}м. Час: ${timeLabel}`, 'info');
    },
    [isUnconscious, expedition, coords, player, worldEnvironment, setExpedition, notify]
  );

  const handleCancelExpedition = useCallback(() => {
    if (!expedition) return;
    setExpedition(null);
    saveActiveExpedition(null);
    notify('Марш скасовано. Ви повернулися на вихідну позицію.', 'warn');
  }, [expedition, setExpedition, notify]);

  const handleRest = useCallback(() => {
    const distToCamp = campCoords
      ? calculateHaversineDistanceMeters(coords.lat, coords.lng, campCoords.lat, campCoords.lng)
      : Infinity;
    if (distToCamp >= 50) {
      notify('Повноцінний відпочинок можливий лише в Таборі.', 'warn');
      return;
    }

    const curRad = getPlayerRadiationLevel(player);
    const isLocked100 = curRad >= 100;
    const nextRad = isLocked100 ? 100 : 0;

    let updatedConditions = player.conditions
      .filter((c) => c === 'zombified' || c === 'comfort')
      .concat(player.conditions.includes('comfort') ? [] : ['comfort']);

    updatedConditions = syncRadiationCondition(updatedConditions, nextRad);
    saveRadiationLevel(userId, nextRad);

    const updatedPlayer: PlayerStats = {
      ...player,
      hp: player.maxHp,
      hunger: Math.min(player.maxHunger, player.hunger + 20),
      radiationLevel: nextRad,
      conditions: updatedConditions
    };

    setPlayer(updatedPlayer);
    notify(
      isLocked100
        ? '☢️ Ви перепочили біля вогнища, але опромінення 100% знімається ЛИШЕ спецзасобами чи антирад-препаратами!'
        : curRad > 0
        ? 'Ви поспали біля вогнища. Здоровʼя відновлено, залишкове опромінення зійшло до 0%!'
        : 'Ви поспали біля вогнища. Здоров’я та сили відновлено!',
      isLocked100 ? 'warn' : 'success'
    );
    syncGameState(updatedPlayer);
  }, [userId, coords, campCoords, player, setPlayer, notify, syncGameState]);

  const handleRelocateCamp = useCallback(() => {
    const isFirstCamp = !campCoords;
    const distToCamp = campCoords
      ? calculateHaversineDistanceMeters(coords.lat, coords.lng, campCoords.lat, campCoords.lng)
      : Infinity;

    if (distToCamp < 50) {
      notify('Табір уже розбитий тут.', 'info');
      return;
    }

    const foreignCamp = getForeignCampAt(coords.lat, coords.lng);
    if (foreignCamp) {
      notify(
        `🛡️ Тут розташований табір виживанця «${foreignCamp.ownerCallsign}». Розбиття бази неможливе!`,
        'warn'
      );
      return;
    }

    if (getUsableItemCount(inventory, 'campfire') <= 0) {
      notify(
        isFirstCamp
          ? '🔥 Для розбиття першого табору потрібне створене Багаття (створіть у розділі Крафту)!'
          : '🔥 Для перенесення табору потрібне створене Багаття (створіть у розділі Крафту)!',
        'warn'
      );
      return;
    }

    const relocateCost = isFirstCamp ? 0 : player.specialization === 'engineer' ? 50 : 100;
    if (relocateCost > 0 && player.astatCoins < relocateCost) {
      notify(`Для перенесення табору потрібно ${relocateCost} схем!`, 'danger');
      return;
    }

    const nextInventory = consumeItemsFromInventory(inventory, [{ itemId: 'campfire', count: 1 }]);

    const nextConditions = player.conditions.includes('comfort')
      ? player.conditions
      : [...player.conditions, 'comfort' as PlayerCondition];

    const nextPlayer: PlayerStats = {
      ...player,
      astatCoins: Math.max(0, player.astatCoins - relocateCost),
      conditions: nextConditions
    };

    setPlayer(nextPlayer);
    setInventory(nextInventory);
    setCampCoords({ ...coords });

    notify(
      isFirstCamp
        ? `⛺ Перший базовий табір розбито на GPS: ${coords.lat.toFixed(5)}° N! (-1 Багаття)`
        : `🔥 Табір перенесено на нові GPS: ${coords.lat.toFixed(5)}° N! (-1 Багаття, -${relocateCost} схем)`,
      'success'
    );

    syncGameState(nextPlayer, nextInventory, undefined, coords);
  }, [coords, campCoords, getForeignCampAt, inventory, player, setPlayer, setInventory, setCampCoords, notify, syncGameState]);

  const handleUseItem = useCallback(
    (item: InventoryItem) => {
      if (item.count <= 0) return;

      const updatedPlayer: PlayerStats = { ...player };

      if (item.type === 'food') {
        const nutrition = item.value || 10;
        updatedPlayer.hunger = Math.min(player.maxHunger, player.hunger + nutrition);
        notify(`Вжито «${item.name}». Ситість +${nutrition}%`, 'success');
      } else if (item.type === 'medical_bleed') {
        const baseHeal = item.value ?? 15;
        const healAmount = player.specialization === 'medic' ? Math.round(baseHeal * 1.5) : baseHeal;
        const nextHp = Math.min(player.maxHp, player.hp + healAmount);
        const hadBleeding = player.conditions.includes('bleeding');
        updatedPlayer.hp = nextHp;

        updatedPlayer.conditions = player.conditions.filter((c) => c !== 'bleeding' && c !== 'unconscious');

        const hpText = healAmount > 0 ? `, +${healAmount} HP` : '';
        const bleedText = hadBleeding ? ' Кровотечу зупинено' : ' Рану оброблено';

        if (player.hp <= 0 && nextHp > 0) {
          notify(`✨ Застосовано «${item.name}». Ви опритомніли (${hpText.replace(', ', '')})! Карта знову доступна.`, 'success');
        } else {
          notify(`Застосовано «${item.name}».${bleedText}${hpText}.`, 'success');
        }
      } else if (item.type === 'medical_rad') {
        const prevRad = getPlayerRadiationLevel(player);
        const drug = getAntiradDrugEffect(item, player.specialization);
        const nextRad = clampRadiation(prevRad - drug.radReduce);

        updatedPlayer.radiationLevel = nextRad;
        let nextConds = syncRadiationCondition(player.conditions, nextRad);

        if (drug.hpRestore > 0) {
          const nextHp = Math.min(player.maxHp, player.hp + drug.hpRestore);
          updatedPlayer.hp = nextHp;
          if (player.hp <= 0 && nextHp > 0) {
            nextConds = nextConds.filter((c) => c !== 'unconscious');
          }
        }
        updatedPlayer.conditions = nextConds;
        saveRadiationLevel(userId, nextRad);

        const hpBonusText = drug.hpRestore > 0 ? `, +${drug.hpRestore} HP` : '';
        if (prevRad >= 100 && nextRad < 100) {
          notify(
            `🧪 Застосовано «${item.name}»: критичний синдром 100% знято (${Math.round(prevRad)}% → ${Math.round(nextRad)}%)${hpBonusText}!`,
            'success'
          );
        } else if (prevRad > 0) {
          notify(
            `🧪 Застосовано «${item.name}»: опромінення знижено (${Math.round(prevRad)}% → ${Math.round(nextRad)}%)${hpBonusText}.`,
            'success'
          );
        } else {
          notify(`Застосовано «${item.name}»: проведено профілактичну радіопротекцію${hpBonusText}.`, 'info');
        }
      }

      const nextInventory = consumeItemsFromInventory(inventory, [{ itemId: item.id, count: 1 }]);

      setPlayer(updatedPlayer);
      setInventory(nextInventory);
      syncGameState(updatedPlayer, nextInventory);
    },
    [userId, player, inventory, setPlayer, setInventory, notify, syncGameState]
  );

  const handleCraftItem = useCallback(
    (recipe: CraftRecipe) => {
      for (const ing of recipe.ingredients) {
        const owned = getUsableItemCount(inventory, ing.itemId);
        if (owned < ing.count) {
          notify(`Не вистачає ресурсу: ${ing.name} (потрібно ${ing.count} шт.)`, 'warn');
          return;
        }
      }

      const afterConsume = consumeItemsFromInventory(inventory, recipe.ingredients);
      const nextInventory = addItemsToInventory(afterConsume, [recipe.result]);

      setInventory(nextInventory);
      syncGameState(player, nextInventory);
      notify(`🛠️ Створено: ${recipe.result.name} (+${recipe.result.count})`, 'success');
    },
    [inventory, player, setInventory, syncGameState, notify]
  );

  const handleRepairItem = useCallback(
    (targetIndex: number) => {
      const result = performFieldRepair(inventory, targetIndex, player.specialization);
      if (!result) {
        notify('Немає ремкомплекту або предмет уже відновлено до польового максимуму.', 'warn');
        return;
      }

      setInventory(result.nextInventory);
      syncGameState(player, result.nextInventory);
      notify(
        `🔧 Польовий ремонт: «${result.repairedItemName}» відновлено до ${result.restoredTo}% (-1 ${result.usedMaterialName})`,
        'success'
      );
    },
    [inventory, player, setInventory, syncGameState, notify]
  );

  return {
    isUnconscious,
    sosCooldown,
    handleCallForHelp,
    handleSurrender,
    handleClaimOwnStash,
    handleStartExpedition,
    handleCancelExpedition,
    handleRest,
    handleRelocateCamp,
    handleUseItem,
    handleCraftItem,
    handleRepairItem
  };
}
