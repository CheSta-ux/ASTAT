export type PlayerCondition = 'comfort' | 'radiation' | 'bleeding' | 'zombified' | 'unconscious';

export type Specialization = 'scout' | 'medic' | 'engineer' | 'soldier';

export type AnomalyProfile = 'radiation' | 'chemical' | 'thermal' | 'gravi';

export type AnomalyZoneTier = 'perimeter' | 'core';

export type EquipmentSlot = 'head' | 'body' | 'eyes' | 'sensor' | 'container' | 'tool';

export interface Coordinates {
  x: number;
  y: number;
  lat: number;
  lng: number;
}

export interface AggressorDetail {
  country: string;
  status: string;
  role: string;
}

export interface PlayerStats {
  name: string;
  callsign: string;
  citizenship: string;
  specialization: Specialization;
  hp: number;
  maxHp: number;
  hunger: number;
  maxHunger: number;
  astatCoins: number;
  searchesLeft: number;
  conditions: PlayerCondition[];
  radiationLevel?: number;
  exploredCount: number;
  aggressorReason?: string;
}

export interface SectorDefinition {
  id: string;
  name: string;
  shortName?: string;
  icon: string;
  radHazard: number;
  desc: string;
  isCamp?: boolean;
  rarityScore?: number;
  biomeType?: 'city' | 'water' | 'ocean' | 'nature' | 'industrial' | 'anomaly';
  isWaterBlocked?: boolean;
  anomalyProfile?: AnomalyProfile;
  anomalyTier?: AnomalyZoneTier;
  anomalyClusterId?: string;
  anomalyCloudName?: string;
  anomalyCloudDesc?: string;
}

export interface VisibleSector {
  x: number;
  y: number;
  data: SectorDefinition;
  isCurrent: boolean;
  distance: number;
}

export interface ExpeditionState {
  targetX: number;
  targetY: number;
  targetCoords?: Coordinates;
  targetSectorData?: SectorDefinition;
  totalDuration: number;
  remaining: number;
  endsAt?: number;
  hungerCost: number;
  isMinimized: boolean;
}

export interface InventoryItem {
  id: string;
  uid?: string;
  name: string;
  type: 'food' | 'medical_bleed' | 'medical_rad' | 'material' | 'rare' | 'junk' | 'quest' | 'clue';
  count: number;
  value: number;
  desc: string;
  imageUrl?: string;
  durability?: number;
  maxDurability?: number;
}

export interface RadioMessage {
  id: number;
  sender: string;
  time: string;
  text: string;
  type: 'local' | 'frequency';
  target: string;
  createdAt?: number;
}

export interface NotificationState {
  id: number;
  msg: string;
  type: 'info' | 'warn' | 'danger' | 'success';
}

export interface SectorStash {
  id: string;
  ownerId: string;
  ownerCallsign: string;
  lat: number;
  lng: number;
  items: InventoryItem[];
  coins: number;
  createdAt?: string;
  isLooted?: boolean;
}

export interface OtherPlayerCamp {
  ownerId: string;
  ownerCallsign: string;
  lat: number;
  lng: number;
}

export type TabType = 'map' | 'inventory' | 'quests' | 'radio' | 'profile' | 'architecture';

export type DayPhase = 'dawn' | 'day' | 'dusk' | 'night';

export type WeatherCategory = 'clear' | 'cloudy' | 'fog' | 'rain' | 'snow' | 'storm';

export interface WorldEnvironment {
  temperature: number;
  windSpeed: number;
  weatherCode: number;
  weatherCategory: WeatherCategory;
  weatherLabel: string;
  isDay: boolean;
  dayPhase: DayPhase;
  dayPhaseLabel: string;
  localTimeStr: string;
  sunriseStr: string;
  sunsetStr: string;
  isFreezing: boolean;
  radarRadiusMeters: number;
  speedMultiplier: number;
  hungerMultiplier: number;
}

export interface NearbyPlayer {
  id: string;
  callsign: string;
  specialization: Specialization;
  hp: number;
  maxHp: number;
  conditions: PlayerCondition[];
  lat: number;
  lng: number;
  distanceMeters: number;
}

export type QuestCategory = 'tutorial' | 'lore';

export interface QuestReward {
  microchips?: number;
  items?: InventoryItem[];
}

export interface PlayerQuestProgress {
  progress: number;
  completed: boolean;
  claimed: boolean;
  phase?: 1 | 2;
  targetVisited?: boolean;
  visitedSectorKeys?: string[];
  revealedTarget?: RevealedLoreTarget;
  updatedAt?: string;
}

export interface QuestDefinition {
  id: string;
  category: QuestCategory;
  order: number;
  title: string;
  subtitle: string;
  description: string;
  loreNote?: string;
  imageUrl?: string;
  targetValue: number;
  unitLabel: string;
  hint: string;
  phase2Title?: string;
  phase2Description?: string;
  reward: QuestReward;
}

export type PlayerQuestsMap = Record<string, PlayerQuestProgress>;

export interface RevealedLoreTarget {
  targetName: string;
  lat: number;
  lng: number;
  secretNote?: string;
}