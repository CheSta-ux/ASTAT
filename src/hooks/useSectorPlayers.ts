import { useState, useEffect, useCallback } from 'react';
import type { Coordinates, NearbyPlayer } from '../types/game';
import { calculateHaversineDistanceMeters } from '../utils/coordinates';
import { supabase } from '../lib/supabase';

const ONLINE_WINDOW_MS = 5 * 60 * 1000;
const SECTOR_PRESENCE_RADIUS_M = 50;

export function useSectorPlayers(userId: string | null, coords: Coordinates) {
  const [nearbyPlayers, setNearbyPlayers] = useState<NearbyPlayer[]>([]);

  const fetchSectorPlayers = useCallback(async () => {
    if (!userId) {
      setNearbyPlayers([]);
      return;
    }

    try {
      const activeSince = new Date(Date.now() - ONLINE_WINDOW_MS).toISOString();
      const latDelta = 0.002;
      const lngDelta = 0.003;

      const { data, error } = await supabase
        .from('players')
        .select('id, callsign, specialization, hp, conditions, lat, lng, updated_at')
        .neq('id', userId)
        .gte('updated_at', activeSince)
        .gte('lat', coords.lat - latDelta)
        .lte('lat', coords.lat + latDelta)
        .gte('lng', coords.lng - lngDelta)
        .lte('lng', coords.lng + lngDelta)
        .limit(50);

      if (!error && Array.isArray(data)) {
        const inSameSector: NearbyPlayer[] = data
          .filter((row: any) => {
            if (typeof row.lat !== 'number' || typeof row.lng !== 'number') return false;
            return (
              calculateHaversineDistanceMeters(coords.lat, coords.lng, row.lat, row.lng) <
              SECTOR_PRESENCE_RADIUS_M
            );
          })
          .map((row: any) => {
            const spec = row.specialization || 'scout';
            return {
              id: row.id,
              callsign: row.callsign || 'Невідомий виживший',
              specialization: spec,
              hp: Number(row.hp ?? 100),
              maxHp: spec === 'soldier' ? 120 : 100,
              conditions: Array.isArray(row.conditions) ? row.conditions : [],
              lat: Number(row.lat),
              lng: Number(row.lng),
              updatedAt: row.updated_at
            };
          });

        setNearbyPlayers(inSameSector);
      }
    } catch (err) {
      console.warn('Помилка перевірки присутності гравців у секторі:', err);
    }
  }, [userId, coords.lat, coords.lng]);

  useEffect(() => {
    fetchSectorPlayers();

    const interval = setInterval(fetchSectorPlayers, 15000);

    const channel = supabase
      .channel('public:players-presence')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'players' },
        () => {
          fetchSectorPlayers();
        }
      )
      .subscribe();

    return () => {
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [fetchSectorPlayers]);

  return { nearbyPlayers };
}