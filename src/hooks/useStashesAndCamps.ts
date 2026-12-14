import { useState, useEffect, useCallback } from 'react';
import type { Coordinates, InventoryItem, OtherPlayerCamp, SectorStash } from '../types/game';
import { calculateHaversineDistanceMeters } from '../utils/coordinates';
import { supabase } from '../lib/supabase';
import type { NotifyFn } from './useNotifications';

export interface ForeignStashLootResult {
  stashOwnerCallsign: string;
  takenItem?: InventoryItem;
  takenCoins: number;
  stashDepleted: boolean;
}

const mapStashRow = (row: any): SectorStash => ({
  id: row.id,
  ownerId: row.owner_id,
  ownerCallsign: row.owner_callsign || 'Невідомий виживший',
  lat: Number(row.lat),
  lng: Number(row.lng),
  items: Array.isArray(row.items) ? row.items : [],
  coins: Number(row.microchips ?? row.coins ?? 0),
  createdAt: row.created_at,
  isLooted: Boolean(row.is_looted)
});

export function useStashesAndCamps(
  notify: NotifyFn,
  userId?: string | null,
  coords?: Coordinates
) {
  const [stashes, setStashes] = useState<SectorStash[]>([]);
  const [foreignCamps, setForeignCamps] = useState<OtherPlayerCamp[]>([]);

  const activeUserId = userId || localStorage.getItem('astat_player_id') || '';

  // Округлення до гео-комірки ~1.1 км, щоб не спамити запитами при кожному кроці, але надійно покривати радар
  const cellLat = coords ? Number(coords.lat.toFixed(2)) : null;
  const cellLng = coords ? Number(coords.lng.toFixed(2)) : null;

  // 1. Завантаження власних схронів (глобально) + чужих схронів ЛИШЕ в локальному радіусі (~1.5 км)
  const fetchActiveStashes = useCallback(async () => {
    try {
      const merged = new Map<string, SectorStash>();

      if (activeUserId) {
        const { data: ownData, error: ownErr } = await supabase
          .from('sector_stashes')
          .select('*')
          .eq('is_looted', false)
          .eq('owner_id', activeUserId)
          .order('created_at', { ascending: false })
          .limit(50);

        if (!ownErr && Array.isArray(ownData)) {
          ownData.forEach((row: any) => merged.set(row.id, mapStashRow(row)));
        }
      }

      if (cellLat !== null && cellLng !== null) {
        const latDelta = 0.015;
        const lngDelta = 0.022;

        let query = supabase
          .from('sector_stashes')
          .select('*')
          .eq('is_looted', false)
          .gte('lat', cellLat - latDelta)
          .lte('lat', cellLat + latDelta)
          .gte('lng', cellLng - lngDelta)
          .lte('lng', cellLng + lngDelta)
          .limit(60);

        if (activeUserId) {
          query = query.neq('owner_id', activeUserId);
        }

        const { data: localData, error: localErr } = await query;
        if (!localErr && Array.isArray(localData)) {
          localData.forEach((row: any) => merged.set(row.id, mapStashRow(row)));
        }
      }

      setStashes(Array.from(merged.values()));
    } catch (err) {
      console.warn('Не вдалося завантажити схрони:', err);
    }
  }, [activeUserId, cellLat, cellLng]);

  // 2. Завантаження координат чужих базових таборів ЛИШЕ поруч із гравцем (захист від витоку баз у DevTools)
  const fetchForeignCamps = useCallback(async () => {
    if (cellLat === null || cellLng === null) return;

    try {
      const latDelta = 0.012;
      const lngDelta = 0.018;

      let query = supabase
        .from('players')
        .select('id, callsign, camp_lat, camp_lng')
        .not('camp_lat', 'is', null)
        .not('camp_lng', 'is', null)
        .gte('camp_lat', cellLat - latDelta)
        .lte('camp_lat', cellLat + latDelta)
        .gte('camp_lng', cellLng - lngDelta)
        .lte('camp_lng', cellLng + lngDelta)
        .limit(60);

      if (activeUserId) {
        query = query.neq('id', activeUserId);
      }

      const { data, error } = await query;

      if (!error && Array.isArray(data)) {
        const camps: OtherPlayerCamp[] = data
          .filter(
            (p: any) =>
              p.id &&
              p.id !== activeUserId &&
              typeof p.camp_lat === 'number' &&
              typeof p.camp_lng === 'number'
          )
          .map((p: any) => ({
            ownerId: p.id,
            ownerCallsign: p.callsign || 'Виживший',
            lat: Number(p.camp_lat),
            lng: Number(p.camp_lng)
          }));
        setForeignCamps(camps);
      }
    } catch (err) {
      console.warn('Не вдалося завантажити координати таборів:', err);
    }
  }, [activeUserId, cellLat, cellLng]);

  useEffect(() => {
    fetchActiveStashes();
    fetchForeignCamps();

    const stashChannel = supabase
      .channel('public:sector_stashes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'sector_stashes' },
        () => {
          fetchActiveStashes();
        }
      )
      .subscribe();

    const campRefreshInterval = setInterval(() => {
      fetchForeignCamps();
    }, 60000);

    return () => {
      supabase.removeChannel(stashChannel);
      clearInterval(campRefreshInterval);
    };
  }, [fetchActiveStashes, fetchForeignCamps]);

  const ownStashes = stashes.filter((s) => !s.isLooted && s.ownerId === activeUserId);

  const getOwnStashAt = useCallback(
    (lat: number, lng: number): SectorStash | null => {
      const myId = activeUserId || localStorage.getItem('astat_player_id') || '';
      return (
        stashes.find(
          (s) =>
            !s.isLooted &&
            s.ownerId === myId &&
            calculateHaversineDistanceMeters(lat, lng, s.lat, s.lng) < 50
        ) || null
      );
    },
    [stashes, activeUserId]
  );

  const getForeignCampAt = useCallback(
    (lat: number, lng: number): OtherPlayerCamp | null => {
      return (
        foreignCamps.find(
          (c) => calculateHaversineDistanceMeters(lat, lng, c.lat, c.lng) < 50
        ) || null
      );
    },
    [foreignCamps]
  );

  const createDeathStash = useCallback(
    async (
      lat: number,
      lng: number,
      ownerCallsign: string,
      droppedItems: InventoryItem[],
      droppedCoins: number
    ): Promise<boolean> => {
      const validItems = droppedItems.filter((i) => i.count > 0);
      if (validItems.length === 0 && droppedCoins <= 0) {
        return false;
      }

      const myId = activeUserId || localStorage.getItem('astat_player_id');
      if (!myId) return false;

      try {
        const { data, error } = await supabase
          .from('sector_stashes')
          .insert({
            owner_id: myId,
            owner_callsign: ownerCallsign,
            lat,
            lng,
            items: validItems,
            microchips: Math.max(0, Math.floor(droppedCoins)),
            is_looted: false
          })
          .select()
          .single();

        if (error) throw error;

        if (data) {
          setStashes((prev) => [mapStashRow(data), ...prev]);
        }
        return true;
      } catch (err) {
        console.warn('Помилка створення схрону в Supabase:', err);
        notify('Не вдалося зафіксувати схрон на сервері.', 'warn');
        return false;
      }
    },
    [activeUserId, notify]
  );

  const claimOwnStash = useCallback(
    async (stash: SectorStash): Promise<{ items: InventoryItem[]; coins: number } | null> => {
      try {
        const { error } = await supabase
          .from('sector_stashes')
          .update({
            items: [],
            microchips: 0,
            is_looted: true
          })
          .eq('id', stash.id);

        if (error) throw error;

        setStashes((prev) => prev.filter((s) => s.id !== stash.id));
        return {
          items: stash.items,
          coins: stash.coins
        };
      } catch (err) {
        console.warn('Помилка повернення схрону:', err);
        notify('Помилка звʼязку при відкритті схрону.', 'danger');
        return null;
      }
    },
    [notify]
  );

  const tryLootForeignStashAt = useCallback(
    async (
      lat: number,
      lng: number,
      discoveryChance = 0.65
    ): Promise<ForeignStashLootResult | null> => {
      const myId = activeUserId || localStorage.getItem('astat_player_id') || '';
      const candidate = stashes.find(
        (s) =>
          !s.isLooted &&
          s.ownerId !== myId &&
          (s.items.length > 0 || s.coins > 0) &&
          calculateHaversineDistanceMeters(lat, lng, s.lat, s.lng) < 50
      );

      if (!candidate) return null;
      if (Math.random() > discoveryChance) return null;

      const remainingItems: InventoryItem[] = candidate.items.map((i) => ({ ...i }));
      let remainingCoins = candidate.coins;
      let takenItem: InventoryItem | undefined;
      let takenCoins = 0;

      if (remainingItems.length > 0) {
        const randIdx = Math.floor(Math.random() * remainingItems.length);
        const target = remainingItems[randIdx];
        const takeCount = target.count > 2 ? Math.min(2, Math.ceil(target.count * 0.35)) : 1;

        takenItem = { ...target, count: takeCount };
        if (target.count - takeCount <= 0) {
          remainingItems.splice(randIdx, 1);
        } else {
          remainingItems[randIdx] = { ...target, count: target.count - takeCount };
        }
      }

      if (remainingCoins > 0 && (!takenItem || Math.random() < 0.45)) {
        takenCoins = Math.max(1, Math.min(remainingCoins, Math.ceil(remainingCoins * 0.35)));
        remainingCoins -= takenCoins;
      }

      if (!takenItem && takenCoins <= 0) return null;

      const isNowEmpty = remainingItems.length === 0 && remainingCoins <= 0;

      try {
        const { error } = await supabase
          .from('sector_stashes')
          .update({
            items: remainingItems,
            microchips: remainingCoins,
            is_looted: isNowEmpty
          })
          .eq('id', candidate.id);

        if (error) throw error;

        setStashes((prev) =>
          isNowEmpty
            ? prev.filter((s) => s.id !== candidate.id)
            : prev.map((s) =>
                s.id === candidate.id
                  ? { ...s, items: remainingItems, coins: remainingCoins }
                  : s
              )
        );

        return {
          stashOwnerCallsign: candidate.ownerCallsign,
          takenItem,
          takenCoins,
          stashDepleted: isNowEmpty
        };
      } catch (err) {
        console.warn('Помилка оновлення чужого схрону:', err);
        return null;
      }
    },
    [stashes, activeUserId]
  );

  return {
    stashes,
    ownStashes,
    foreignCamps,
    getOwnStashAt,
    getForeignCampAt,
    createDeathStash,
    claimOwnStash,
    tryLootForeignStashAt
  };
}
