import { useState, useEffect, useCallback } from 'react';
import type { Coordinates, NearbyPlayer, PlayerCondition, Specialization } from '../types/game';
import { calculateHaversineDistanceMeters } from '../utils/coordinates';
import { supabase } from '../lib/supabase';

// Радіус 8 сусідніх секторів навколо гравця (сітка 3x3 по 100м з діагоналлю ~141м)
export const RADAR_PLAYERS_RADIUS_METERS = 165;

export function useSectorPlayers(userId: string | null, coords: Coordinates, hasCompletedOnboarding: boolean) {
  const [nearbyPlayers, setNearbyPlayers] = useState<NearbyPlayer[]>([]);

  const fetchNearbyPlayers = useCallback(async () => {
    if (!userId || !hasCompletedOnboarding) return;

    // 165 м ≈ 0.0016° широти та ~0.0026° довготи — беремо із запасом ±0.003°
    const latDelta = 0.003;
    const lngDelta = 0.004;
    const activeCutoff = new Date(Date.now() - 10 * 60 * 1000).toISOString();

    const { data, error } = await supabase
      .from('players')
      .select('id, callsign, name, specialization, hp, max_hp, conditions, lat, lng, updated_at')
      .neq('id', userId)
      .gte('lat', coords.lat - latDelta)
      .lte('lat', coords.lat + latDelta)
      .gte('lng', coords.lng - lngDelta)
      .lte('lng', coords.lng + lngDelta)
      .gte('updated_at', activeCutoff);

    if (error || !data) return;

    const inRadarRange: NearbyPlayer[] = [];
    for (const row of data) {
      if (typeof row.lat !== 'number' || typeof row.lng !== 'number') continue;
      const dist = calculateHaversineDistanceMeters(coords.lat, coords.lng, row.lat, row.lng);
      if (dist <= RADAR_PLAYERS_RADIUS_METERS) {
        inRadarRange.push({
          id: row.id,
          callsign: row.callsign || row.name || 'Невідомий',
          specialization: (row.specialization as Specialization) || 'scout',
          hp: row.hp ?? 100,
          maxHp: row.max_hp ?? 100,
          conditions: Array.isArray(row.conditions) ? (row.conditions as PlayerCondition[]) : [],
          lat: row.lat,
          lng: row.lng,
          distanceMeters: Math.round(dist)
        });
      }
    }

    inRadarRange.sort((a, b) => a.distanceMeters - b.distanceMeters);
    setNearbyPlayers(inRadarRange);
  }, [userId, coords.lat, coords.lng, hasCompletedOnboarding]);

  useEffect(() => {
    fetchNearbyPlayers();
    const interval = setInterval(fetchNearbyPlayers, 15000);
    return () => clearInterval(interval);
  }, [fetchNearbyPlayers]);

  return { nearbyPlayers, refreshNearbyPlayers: fetchNearbyPlayers };
}