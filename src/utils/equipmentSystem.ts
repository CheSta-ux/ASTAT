import type {
  AnomalyProfile,
  EquipmentSlot,
  InventoryItem,
  Specialization
} from '../types/game';

export interface EquipmentSpec {
  id: string;
  slot: EquipmentSlot;
  priority: number;
  radResist?: number;
  chemResist?: number;
  thermalResist?: number;
  trapDamageReduce?: number;
  trapChanceMultiplier?: number;
  bonusChipBoost?: number;
  nightRadarBonus?: number;
  ignoreNightSpeedPenalty?: boolean;
  coldHungerSave?: boolean;
  anomalyDetectRangeBonus?: number;
  artifactFindBoost?: number;
  shieldsArtifactsCount?: number;
  repairMaterials: string[];
  shortBonusLabel: string;
}

export const SLOT_LABELS: Record<EquipmentSlot, string> = {
  head: 'Голова',
  body: 'Корпус',
  eyes: 'Оптика',
  sensor: 'Сканер',
  container: 'Контейнер',
  tool: 'Інструмент'
};

export const SLOT_ORDER: EquipmentSlot[] = [
  'head',
  'body',
  'eyes',
  'sensor',
  'container',
  'tool'
];

export const REPAIR_MATERIAL_NAMES: Record<string, string> = {
  duct_tape: 'Армований скотч',
  sewing_kit: 'Польовий швейний набір',
  batteries: 'Лужні батарейки АА',
  lead_plate: 'Свинцева пластина'
};

export const HOT_ARTIFACT_IDS = new Set<string>([
  'astat_shard',
  'isotope',
  'isotope_vein',
  'radioactive_dust',
  'anomaly_crystal',
  'quantum_capacitor',
  'vortex_loop',
  'amber_cocoon',
  'phantom_compass'
]);

export const EQUIPMENT_CATALOG: Record<string, EquipmentSpec> = {
  gas_mask: {
    id: 'gas_mask',
    slot: 'head',
    priority: 2,
    radResist: 0.45,
    chemResist: 0.5,
    thermalResist: 0.1,
    trapDamageReduce: 0.05,
    repairMaterials: ['duct_tape', 'sewing_kit'],
    shortBonusLabel: 'Радіо -45% • Хім -50%'
  },
  tactical_respirator: {
    id: 'tactical_respirator',
    slot: 'head',
    priority: 1,
    radResist: 0.25,
    chemResist: 0.3,
    thermalResist: 0.05,
    repairMaterials: ['duct_tape', 'sewing_kit'],
    shortBonusLabel: 'Радіо -25% • Хім -30%'
  },
  hazmat_suit: {
    id: 'hazmat_suit',
    slot: 'body',
    priority: 3,
    radResist: 0.45,
    chemResist: 0.45,
    thermalResist: 0.25,
    trapDamageReduce: 0.1,
    repairMaterials: ['duct_tape', 'sewing_kit'],
    shortBonusLabel: 'Радіо -45% • Хім -45% • Термо -25%'
  },
  lead_vest: {
    id: 'lead_vest',
    slot: 'body',
    priority: 2,
    radResist: 0.4,
    chemResist: 0.1,
    thermalResist: 0.1,
    trapDamageReduce: 0.2,
    repairMaterials: ['duct_tape', 'sewing_kit'],
    shortBonusLabel: 'Радіо -40% • Броня -20%'
  },
  thermal_blanket: {
    id: 'thermal_blanket',
    slot: 'body',
    priority: 1,
    radResist: 0.08,
    chemResist: 0.08,
    thermalResist: 0.35,
    trapDamageReduce: 0.05,
    coldHungerSave: true,
    repairMaterials: ['duct_tape', 'sewing_kit'],
    shortBonusLabel: 'Термо -35% • Захист від морозу'
  },
  nvg: {
    id: 'nvg',
    slot: 'eyes',
    priority: 2,
    nightRadarBonus: 35,
    ignoreNightSpeedPenalty: true,
    trapDamageReduce: 0.1,
    repairMaterials: ['batteries', 'duct_tape'],
    shortBonusLabel: 'Нічний радар +35м • Без нічного штрафу'
  },
  ballistic_glasses: {
    id: 'ballistic_glasses',
    slot: 'eyes',
    priority: 1,
    thermalResist: 0.1,
    trapDamageReduce: 0.2,
    repairMaterials: ['duct_tape'],
    shortBonusLabel: 'Уламки/пастки -20% • Термо -10%'
  },
  anomaly_detector: {
    id: 'anomaly_detector',
    slot: 'sensor',
    priority: 3,
    radResist: 0.2,
    anomalyDetectRangeBonus: 135,
    artifactFindBoost: 1.5,
    repairMaterials: ['batteries', 'duct_tape'],
    shortBonusLabel: 'Пеленг аномалій +135м • Артефакти x1.5'
  },
  dosimeter: {
    id: 'dosimeter',
    slot: 'sensor',
    priority: 2,
    radResist: 0.15,
    anomalyDetectRangeBonus: 60,
    artifactFindBoost: 1.15,
    repairMaterials: ['batteries', 'duct_tape'],
    shortBonusLabel: 'Пеленг фону +60м • Радіо -15%'
  },
  tactical_flashlight: {
    id: 'tactical_flashlight',
    slot: 'sensor',
    priority: 1,
    nightRadarBonus: 20,
    trapDamageReduce: 0.08,
    repairMaterials: ['batteries', 'duct_tape'],
    shortBonusLabel: 'Нічний огляд +20м • Пастки -8%'
  },
  lead_container: {
    id: 'lead_container',
    slot: 'container',
    priority: 2,
    radResist: 0.1,
    shieldsArtifactsCount: 4,
    repairMaterials: ['duct_tape', 'lead_plate'],
    shortBonusLabel: 'Екранує 4 артефакти • Радіо -10%'
  },
  dry_bag: {
    id: 'dry_bag',
    slot: 'container',
    priority: 1,
    chemResist: 0.08,
    shieldsArtifactsCount: 1,
    repairMaterials: ['duct_tape', 'sewing_kit'],
    shortBonusLabel: 'Ізолює 1 зразок • Хім -8%'
  },
  multitool: {
    id: 'multitool',
    slot: 'tool',
    priority: 3,
    trapChanceMultiplier: 0.72,
    bonusChipBoost: 0.1,
    repairMaterials: ['duct_tape'],
    shortBonusLabel: 'Ризик пасток -28% • Схеми +10%'
  },
  entrenching_shovel: {
    id: 'entrenching_shovel',
    slot: 'tool',
    priority: 2,
    trapChanceMultiplier: 0.8,
    repairMaterials: ['duct_tape'],
    shortBonusLabel: 'Ризик пасток при розкопках -20%'
  },
  tactical_knife: {
    id: 'tactical_knife',
    slot: 'tool',
    priority: 1,
    trapChanceMultiplier: 0.85,
    repairMaterials: ['duct_tape'],
    shortBonusLabel: 'Ризик розтяжок і пасток -15%'
  }
};

export const isEquipmentItem = (itemId: string): boolean => Boolean(EQUIPMENT_CATALOG[itemId]);

export const getItemDurability = (item: InventoryItem): number => {
  if (typeof item.durability === 'number') {
    return Math.max(0, Math.min(100, Math.round(item.durability)));
  }
  return 100;
};

export interface ActiveSlotEntry {
  inventoryIndex: number;
  item: InventoryItem;
  spec: EquipmentSpec;
  durability: number;
}

export interface ActiveLoadoutSummary {
  slots: Record<EquipmentSlot, ActiveSlotEntry | null>;
  activeIndices: Set<number>;
  totalRadResist: number;
  totalChemResist: number;
  totalThermalResist: number;
  totalTrapDamageReduce: number;
  trapChanceMultiplier: number;
  bonusChipBoost: number;
  nightRadarBonus: number;
  ignoreNightSpeedPenalty: boolean;
  coldHungerSave: boolean;
  anomalyDetectRangeBonus: number;
  artifactFindBoost: number;
  shieldedArtifactsCapacity: number;
  hotArtifactsCount: number;
  unshieldedArtifactsCount: number;
  hasAnyActiveGear: boolean;
  getEffectiveHazardResist: (profile?: AnomalyProfile) => number;
}

export const computeActiveLoadout = (inventory: InventoryItem[]): ActiveLoadoutSummary => {
  const slots: Record<EquipmentSlot, ActiveSlotEntry | null> = {
    head: null,
    body: null,
    eyes: null,
    sensor: null,
    container: null,
    tool: null
  };

  let hotArtifactsCount = 0;

  inventory.forEach((item, idx) => {
    if (item.count <= 0) return;

    if (HOT_ARTIFACT_IDS.has(item.id)) {
      hotArtifactsCount += item.count;
    }

    const spec = EQUIPMENT_CATALOG[item.id];
    if (!spec) return;

    const dur = getItemDurability(item);
    if (dur <= 0) return;

    const currentBest = slots[spec.slot];
    if (!currentBest) {
      slots[spec.slot] = { inventoryIndex: idx, item, spec, durability: dur };
      return;
    }

    const isHigherPriority = spec.priority > currentBest.spec.priority;
    const isSamePriorityAlreadyStarted =
      spec.priority === currentBest.spec.priority &&
      dur < 100 &&
      (currentBest.durability === 100 || dur < currentBest.durability);

    if (isHigherPriority || isSamePriorityAlreadyStarted) {
      slots[spec.slot] = { inventoryIndex: idx, item, spec, durability: dur };
    }
  });

  const activeIndices = new Set<number>();
  let radSum = 0;
  let chemSum = 0;
  let thermSum = 0;
  let trapDmgSum = 0;
  let trapChanceMult = 1.0;
  let chipBoost = 0;
  let nightRadar = 0;
  let ignoreNightSpeed = false;
  let coldSave = false;
  let anomalyRange = 0;
  let artifactBoost = 1.0;
  let shieldCap = 0;

  for (const slotKey of SLOT_ORDER) {
    const entry = slots[slotKey];
    if (!entry) continue;
    activeIndices.add(entry.inventoryIndex);
    const s = entry.spec;

    radSum += s.radResist || 0;
    chemSum += s.chemResist || 0;
    thermSum += s.thermalResist || 0;
    trapDmgSum += s.trapDamageReduce || 0;
    if (s.trapChanceMultiplier && s.trapChanceMultiplier < trapChanceMult) {
      trapChanceMult = s.trapChanceMultiplier;
    }
    chipBoost += s.bonusChipBoost || 0;
    nightRadar = Math.max(nightRadar, s.nightRadarBonus || 0);
    if (s.ignoreNightSpeedPenalty) ignoreNightSpeed = true;
    if (s.coldHungerSave) coldSave = true;
    anomalyRange = Math.max(anomalyRange, s.anomalyDetectRangeBonus || 0);
    if (s.artifactFindBoost && s.artifactFindBoost > artifactBoost) {
      artifactBoost = s.artifactFindBoost;
    }
    shieldCap += s.shieldsArtifactsCount || 0;
  }

  const totalRadResist = Math.min(0.92, Number(radSum.toFixed(2)));
  const totalChemResist = Math.min(0.92, Number(chemSum.toFixed(2)));
  const totalThermalResist = Math.min(0.88, Number(thermSum.toFixed(2)));
  const totalTrapDamageReduce = Math.min(0.65, Number(trapDmgSum.toFixed(2)));
  const unshieldedArtifactsCount = Math.max(0, hotArtifactsCount - shieldCap);

  const getEffectiveHazardResist = (profile?: AnomalyProfile): number => {
    if (profile === 'chemical') {
      return Math.min(0.92, Number((totalChemResist * 0.75 + totalRadResist * 0.25).toFixed(2)));
    }
    if (profile === 'thermal') {
      return Math.min(0.9, Number((totalThermalResist * 0.7 + totalRadResist * 0.3).toFixed(2)));
    }
    return totalRadResist;
  };

  return {
    slots,
    activeIndices,
    totalRadResist,
    totalChemResist,
    totalThermalResist,
    totalTrapDamageReduce,
    trapChanceMultiplier: trapChanceMult,
    bonusChipBoost: chipBoost,
    nightRadarBonus: nightRadar,
    ignoreNightSpeedPenalty: ignoreNightSpeed,
    coldHungerSave: coldSave,
    anomalyDetectRangeBonus: anomalyRange,
    artifactFindBoost: artifactBoost,
    shieldedArtifactsCapacity: shieldCap,
    hotArtifactsCount,
    unshieldedArtifactsCount,
    hasAnyActiveGear: activeIndices.size > 0,
    getEffectiveHazardResist
  };
};

export interface GearWearReport {
  nextInventory: InventoryItem[];
  wornItems: Array<{ name: string; slotLabel: string; from: number; to: number }>;
  brokenNames: string[];
}

export const degradeEquippedSlots = (
  inventory: InventoryItem[],
  slotWear: Partial<Record<EquipmentSlot, number>>
): GearWearReport => {
  const loadout = computeActiveLoadout(inventory);
  const nextInventory: InventoryItem[] = inventory.map((i) => ({ ...i }));
  const wornItems: Array<{ name: string; slotLabel: string; from: number; to: number }> = [];
  const brokenNames: string[] = [];

  const targets: Array<{ slot: EquipmentSlot; entry: ActiveSlotEntry; wear: number }> = [];
  for (const slot of SLOT_ORDER) {
    const wear = Math.round(slotWear[slot] || 0);
    const entry = loadout.slots[slot];
    if (wear > 0 && entry) {
      targets.push({ slot, entry, wear });
    }
  }

  targets.sort((a, b) => b.entry.inventoryIndex - a.entry.inventoryIndex);

  for (const { slot, entry, wear } of targets) {
    const idx = entry.inventoryIndex;
    const targetItem = nextInventory[idx];
    if (!targetItem || targetItem.count <= 0) continue;

    const fromDur = getItemDurability(targetItem);
    const toDur = Math.max(0, fromDur - wear);
    if (toDur === fromDur) continue;

    if (targetItem.count > 1) {
      nextInventory[idx] = {
        ...targetItem,
        count: targetItem.count - 1
      };
      const splitUnit: InventoryItem = {
        ...targetItem,
        uid: `${targetItem.id}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        count: 1,
        durability: toDur,
        maxDurability: 100
      };
      nextInventory.splice(idx, 0, splitUnit);
    } else {
      nextInventory[idx] = {
        ...targetItem,
        uid: targetItem.uid || `${targetItem.id}_active`,
        durability: toDur,
        maxDurability: 100
      };
    }

    wornItems.push({
      name: targetItem.name,
      slotLabel: SLOT_LABELS[slot],
      from: fromDur,
      to: toDur
    });

    if (toDur === 0) {
      brokenNames.push(targetItem.name);
    }
  }

  return { nextInventory, wornItems, brokenNames };
};

export const addItemsToInventory = (
  inventory: InventoryItem[],
  incoming: InventoryItem[]
): InventoryItem[] => {
  const next = inventory.map((i) => ({ ...i }));

  for (const rawItem of incoming) {
    const addCount = rawItem.count || 1;
    if (addCount <= 0) continue;

    const incomingDur = getItemDurability(rawItem);
    const isWornInstance = typeof rawItem.durability === 'number' && incomingDur < 100;

    if (isWornInstance) {
      next.push({
        ...rawItem,
        uid: rawItem.uid || `${rawItem.id}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        count: addCount,
        durability: incomingDur,
        maxDurability: 100
      });
    } else {
      const stackIdx = next.findIndex(
        (i) => i.id === rawItem.id && getItemDurability(i) === 100
      );
      if (stackIdx >= 0) {
        next[stackIdx] = {
          ...next[stackIdx],
          count: next[stackIdx].count + addCount
        };
      } else {
        const cleanCopy: InventoryItem = { ...rawItem, count: addCount };
        if (isEquipmentItem(cleanCopy.id)) {
          cleanCopy.durability = 100;
          cleanCopy.maxDurability = 100;
        }
        next.push(cleanCopy);
      }
    }
  }

  return next;
};

export const getUsableItemCount = (inventory: InventoryItem[], itemId: string): number => {
  return inventory.reduce((sum, item) => {
    if (item.id !== itemId || item.count <= 0) return sum;
    if (isEquipmentItem(item.id) && getItemDurability(item) <= 0) return sum;
    return sum + item.count;
  }, 0);
};

export const consumeItemsFromInventory = (
  inventory: InventoryItem[],
  costs: Array<{ itemId: string; count: number }>
): InventoryItem[] => {
  const remainingCost = new Map<string, number>();
  for (const c of costs) {
    remainingCost.set(c.itemId, (remainingCost.get(c.itemId) || 0) + c.count);
  }

  const next: InventoryItem[] = [];
  for (const item of inventory) {
    const need = remainingCost.get(item.id) || 0;
    const isBrokenGear = isEquipmentItem(item.id) && getItemDurability(item) <= 0;

    if (need <= 0 || isBrokenGear) {
      next.push({ ...item });
      continue;
    }

    if (item.count > need) {
      next.push({ ...item, count: item.count - need });
      remainingCost.set(item.id, 0);
    } else {
      remainingCost.set(item.id, need - item.count);
    }
  }

  return next;
};

export const getFieldRepairCap = (specialization: Specialization): number =>
  specialization === 'engineer' ? 65 : 50;

export const findAvailableFieldRepairMaterial = (
  inventory: InventoryItem[],
  itemId: string
): { materialId: string; materialName: string } | null => {
  const spec = EQUIPMENT_CATALOG[itemId];
  if (!spec) return null;

  for (const matId of spec.repairMaterials) {
    if (getUsableItemCount(inventory, matId) >= 1) {
      return {
        materialId: matId,
        materialName: REPAIR_MATERIAL_NAMES[matId] || matId
      };
    }
  }
  return null;
};

export const getRequiredRepairHint = (itemId: string): string => {
  const spec = EQUIPMENT_CATALOG[itemId];
  if (!spec) return 'Армований скотч';
  return spec.repairMaterials.map((m) => REPAIR_MATERIAL_NAMES[m] || m).join(' або ');
};

export const performFieldRepair = (
  inventory: InventoryItem[],
  targetIndex: number,
  specialization: Specialization
): {
  nextInventory: InventoryItem[];
  usedMaterialName: string;
  restoredTo: number;
  repairedItemName: string;
} | null => {
  const target = inventory[targetIndex];
  if (!target || !isEquipmentItem(target.id)) return null;

  const cap = getFieldRepairCap(specialization);
  const curDur = getItemDurability(target);
  if (curDur >= cap) return null;

  const mat = findAvailableFieldRepairMaterial(inventory, target.id);
  if (!mat) return null;

  const withRepairedTarget = inventory.map((item, idx) =>
    idx === targetIndex
      ? {
          ...item,
          durability: cap,
          maxDurability: 100
        }
      : { ...item }
  );

  const nextInventory = consumeItemsFromInventory(withRepairedTarget, [
    { itemId: mat.materialId, count: 1 }
  ]);

  return {
    nextInventory,
    usedMaterialName: mat.materialName,
    restoredTo: cap,
    repairedItemName: target.name
  };
};