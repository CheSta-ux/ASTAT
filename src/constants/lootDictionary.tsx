import type { AnomalyProfile, AnomalyZoneTier, InventoryItem } from '../types/game';
import { supabase } from '../lib/supabase';
import { isEquipmentItem } from '../utils/equipmentSystem';

export interface LootDefinition extends InventoryItem {
  dropWeight: number;
  category?: string;
}

export interface LoreClueDefinition extends InventoryItem {
  questId: string;
  biomes: string[];
  dropChance: number;
  fullText: string;
}

export const LORE_CLUE_ITEMS: LoreClueDefinition[] = [
  {
    id: 'clue_lab_pass',
    questId: 'lore_find_lab',
    name: 'Оплавлена перепустка «Оріон-7»',
    type: 'quest',
    count: 1,
    value: 0,
    desc: 'Пластикова картка з обгорілим краєм та індексом сектору.',
    fullText:
      '«Сектор Б-4, рівень -2. Доступ лише за наявності свинцевого контейнера. У разі перевищення фону Астату-211 блокувати гермозатвор аварійним вентилем.»',
    biomes: ['factory', 'industrial', 'urban', 'ruin', 'build', 'ангар', 'підстанц', 'промзон', 'будівел', 'руїн'],
    dropChance: 0.07
  },
  {
    id: 'clue_lab_memo',
    questId: 'lore_find_lab',
    name: 'Службова записка лаборанта',
    type: 'quest',
    count: 1,
    value: 0,
    desc: 'Зіжмаканий аркуш із блокнота технічного персоналу.',
    fullText:
      '«Ми не встигли вивезти зразки ізотопу до першого поштовху. Якщо хтось це читає — спуск у шлюз сховано під старою трансформаторною будкою на околиці промзони.»',
    biomes: ['factory', 'industrial', 'urban', 'ruin', 'build', 'ангар', 'підстанц', 'промзон', 'будівел', 'руїн'],
    dropChance: 0.07
  },
  {
    id: 'clue_lab_map',
    questId: 'lore_find_lab',
    name: 'Обірваний план вентиляційних шахт',
    type: 'quest',
    count: 1,
    value: 0,
    desc: 'Фрагмент креслення підземних комунікацій зі слідами мастила.',
    fullText:
      'На шматку міліметрівки червоним олівцем обведено точку входу в центральний колектор та позначено резервний генератор лабораторії «Оріон-7».',
    biomes: ['factory', 'industrial', 'urban', 'ruin', 'build', 'ангар', 'підстанц', 'промзон', 'будівел', 'руїн'],
    dropChance: 0.07
  },
  {
    id: 'clue_chip_pricelist',
    questId: 'lore_chip_trader',
    name: 'Помʼятий прайс-лист «Пайщика»',
    type: 'quest',
    count: 1,
    value: 0,
    desc: 'Аркуш із розцінками на робочі схеми логіки та мідні шини.',
    fullText:
      '«Беру цілі кремнієві схеми, запобіжники та котушки міді. Гнилий мотлох не нести. Сигнал маяка вмикаю щовечора біля розбитих автошляхів. — Пайщик»',
    biomes: ['road', 'highway', 'дорог', 'колія', 'шлях', 'перехрест', 'узбіч'],
    dropChance: 0.08
  },
  {
    id: 'clue_chip_note',
    questId: 'lore_chip_trader',
    name: 'Записка курʼєра на обгортці сухпаю',
    type: 'quest',
    count: 1,
    value: 0,
    desc: 'Коротке повідомлення, залишене під каменем край дороги.',
    fullText:
      '«Товар здав, отримав три робочі схеми. Пайщик перебрався ближче до старого насипного шляху — каже, там менше радіаційного фону.»',
    biomes: ['road', 'highway', 'дорог', 'колія', 'шлях', 'перехрест', 'узбіч'],
    dropChance: 0.08
  },
  {
    id: 'clue_chip_map',
    questId: 'lore_chip_trader',
    name: 'Клаптик дорожньої карти з хрестиком',
    type: 'quest',
    count: 1,
    value: 0,
    desc: 'Вирваний із атласу фрагмент траси з позначкою олівцем.',
    fullText:
      'На звороті клаптика карти написано: «Орієнтир — похилений кілометровий стовп і перекинутий фургон. Постукати тричі по борту.»',
    biomes: ['road', 'highway', 'дорог', 'колія', 'шлях', 'перехрест', 'узбіч'],
    dropChance: 0.08
  },
  {
    id: 'clue_art_sketch',
    questId: 'lore_artifact_trader',
    name: 'Замальовка кристала на бересті',
    type: 'quest',
    count: 1,
    value: 0,
    desc: 'Шматок березової кори з вугільним малюнком аномального осколка.',
    fullText:
      'Під малюнком кристала виведено: «За такий уламок Старий віддасть цілий ящик антираду. Шукай його стоянку над урвищем старого карʼєру.»',
    biomes: ['mountain', 'coast', 'схил', 'пагорб', 'кар\'єр', 'берег', 'кряж', 'урвищ'],
    dropChance: 0.08
  },
  {
    id: 'clue_art_casing',
    questId: 'lore_artifact_trader',
    name: 'Записка провідника в гільзі',
    type: 'quest',
    count: 1,
    value: 0,
    desc: 'Згорнутий трубочкою папірець, захований у латунній гільзі.',
    fullText:
      '«Не світи ліхтарем із гребеня височини. Скупник виходить на берег лише тоді, коли бачить дим від сухої берести.»',
    biomes: ['mountain', 'coast', 'схил', 'пагорб', 'кар\'єр', 'берег', 'кряж', 'урвищ'],
    dropChance: 0.08
  },
  {
    id: 'clue_art_map',
    questId: 'lore_artifact_trader',
    name: 'Фрагмент топокарти височин',
    type: 'quest',
    count: 1,
    value: 0,
    desc: 'Потертий шматок військової карти з позначками ізоліній.',
    fullText:
      'Пунктирна лінія веде вздовж гранітного кряжу до невеликої печери біля води, позначеної написом «Обмін без свідків».',
    biomes: ['mountain', 'coast', 'схил', 'пагорб', 'кар\'єр', 'берег', 'кряж', 'урвищ'],
    dropChance: 0.08
  },
  {
    id: 'clue_anom_diary',
    questId: 'lore_anomaly_origin',
    name: 'Сторінка польового щоденника',
    type: 'quest',
    count: 1,
    value: 0,
    desc: 'Вологий аркуш із нотатками дослідника зони відчуження.',
    fullText:
      '«День 14. Компас у лісовому вибалку крутиться без зупинки. Камінці під ногами на секунду зависають у повітрі — тут під ґрунтом заліг розсіяний ізотоп Астату.»',
    biomes: ['forest', 'anomaly', 'ліс', 'хащ', 'вибалок', 'болот', 'бір', 'гай', 'розлом', 'воронк', 'шлейф', 'епіцентр', 'ядро'],
    dropChance: 0.09
  },
  {
    id: 'clue_anom_chart',
    questId: 'lore_anomaly_origin',
    name: 'Стрічка самописця спектрографа',
    type: 'quest',
    count: 1,
    value: 0,
    desc: 'Паперова стрічка з різкими піками гамма- та гравітаційного резонансу.',
    fullText:
      'На полях стрічки рукою дописано: «Кожні 7 годин розпад Астату-211 викликає каскадний зсув енергії. Ось чому макро-аномалії мігрують циклічно!»',
    biomes: ['forest', 'anomaly', 'ліс', 'хащ', 'вибалок', 'болот', 'бір', 'гай', 'розлом', 'воронк', 'шлейф', 'епіцентр', 'ядро'],
    dropChance: 0.09
  },
  {
    id: 'clue_anom_letter',
    questId: 'lore_anomaly_origin',
    name: 'Недописаний лист зниклого сталкера',
    type: 'quest',
    count: 1,
    value: 0,
    desc: 'Складений учетверо лист у герметичному пакеті.',
    fullText:
      '«Якщо не повернуся з хащів — передайте в штаб: аномалії не випадкові. Вони утворюють шлейф і щільне ядро навколо епіцентру викиду...»',
    biomes: ['forest', 'anomaly', 'ліс', 'хащ', 'вибалок', 'болот', 'бір', 'гай', 'розлом', 'воронк', 'шлейф', 'епіцентр', 'ядро'],
    dropChance: 0.09
  }
];

export const rollLoreClueDrop = (
  sectorBiome: string,
  sectorName: string,
  ownedItemIds: Set<string>
): LoreClueDefinition | null => {
  const ctx = `${sectorBiome} ${sectorName}`.toLowerCase();
  const isAnomaly =
    ctx.includes('anomaly') ||
    ctx.includes('розлом') ||
    ctx.includes('воронк') ||
    ctx.includes('шлейф') ||
    ctx.includes('ядро');

  const candidates = LORE_CLUE_ITEMS.filter(
    (clue) => !ownedItemIds.has(clue.id) && clue.biomes.some((b) => ctx.includes(b))
  );

  if (candidates.length === 0) return null;

  const picked = candidates[Math.floor(Math.random() * candidates.length)];
  const effectiveChance = isAnomaly ? Math.min(0.16, picked.dropChance * 1.5) : picked.dropChance;
  if (Math.random() > effectiveChance) return null;

  return picked;
};

const EMERGENCY_FALLBACK_LOOT: LootDefinition[] = [
  { id: 'pine_branches', name: 'Сухе соснове гілля', type: 'material', count: 1, value: 0, desc: 'Хмиз для вогнища.', dropWeight: 100, category: 'nature' },
  { id: 'forest_mushrooms', name: 'Дикі гриби (Лисички)', type: 'food', count: 1, value: 18, desc: 'Їстівні лісові гриби.', dropWeight: 90, category: 'nature' },
  { id: 'wild_berries', name: 'Лісові ягоди (Чорниця та Брусниця)', type: 'food', count: 1, value: 12, desc: 'Кисло-солодкі ягоди.', dropWeight: 80, category: 'nature' },
  { id: 'scrap', name: 'Електронний брухт', type: 'material', count: 1, value: 0, desc: 'Уламки заліза та дроту.', dropWeight: 70, category: 'material' },
  { id: 'duct_tape', name: 'Армований скотч', type: 'material', count: 1, value: 0, desc: 'Незамінний для польового ремонту спорядження та крафту.', dropWeight: 48, category: 'material' },
  { id: 'bandage', name: 'Гемостатичний бинт', type: 'medical_bleed', count: 1, value: 20, desc: 'Зупиняє кровотечу.', dropWeight: 40, category: 'medical_bleed' },
  { id: 'radioactive_dust', name: 'Опромінений попіл Астату', type: 'rare', count: 1, value: 15, desc: 'Флуоресцентний пил із продуктів розпаду ізотопу.', dropWeight: 14, category: 'rare' },
  { id: 'anomaly_crystal', name: 'Гравітаційний кристал "Пірит"', type: 'rare', count: 1, value: 35, desc: 'Аномальне мінеральне утворення з викривлених полів.', dropWeight: 6, category: 'rare' },
  { id: 'astat_shard', name: 'Осколок Астату-211', type: 'rare', count: 1, value: 60, desc: 'Надважка аномальна фракція з ядра розлому.', dropWeight: 3, category: 'rare' }
];

const BUILTIN_EQUIPMENT_POOL: LootDefinition[] = [
  { id: 'tactical_respirator', name: 'Тактичний респіратор', type: 'material', count: 1, value: 15, desc: 'Слот [Голова]: базовий фільтр дихання (-25% радіації, -30% хімії). Зношується в аномаліях.', dropWeight: 14, category: 'gear' },
  { id: 'gas_mask', name: 'Протигаз «ПМГ»', type: 'material', count: 1, value: 35, desc: 'Слот [Голова]: армійський протигаз (-45% радіації, -50% хімії). Надійний захист у розломах.', dropWeight: 7, category: 'gear' },
  { id: 'thermal_blanket', name: 'Термоізоляційна ковдра', type: 'material', count: 1, value: 18, desc: 'Слот [Корпус]: відбиває жар термічних розломів (-35% термо) і береже калорії в мороз.', dropWeight: 14, category: 'gear' },
  { id: 'lead_vest', name: 'Свинцевий жилет', type: 'material', count: 1, value: 45, desc: 'Слот [Корпус]: важкий протирадіаційний жилет (-40% радіації, -20% шкоди від пасток).', dropWeight: 5, category: 'gear' },
  { id: 'hazmat_suit', name: 'Термозахисний костюм ХМЗ', type: 'rare', count: 1, value: 70, desc: 'Слот [Корпус]: герметичний комбінезон (-45% радіо/хімії, -25% термо). Сумується з протигазом.', dropWeight: 3, category: 'gear' },
  { id: 'ballistic_glasses', name: 'Балістичні окуляри', type: 'material', count: 1, value: 20, desc: 'Слот [Оптика]: захищають очі від уламків, кислоти та іскор (-20% шкоди пасток).', dropWeight: 12, category: 'gear' },
  { id: 'tactical_flashlight', name: 'Тактичний ліхтар', type: 'material', count: 1, value: 18, desc: 'Слот [Сканер]: розширює нічний радар (+20м) і знижує шкоду пасток у темряві.', dropWeight: 14, category: 'gear' },
  { id: 'dosimeter', name: 'Польовий дозиметр ДП-5В', type: 'material', count: 1, value: 30, desc: 'Слот [Сканер]: пеленгує аномалії на +60м крізь туман і знижує ризик опромінення на 15%.', dropWeight: 8, category: 'gear' },
  { id: 'lead_container', name: 'Свинцевий контейнер', type: 'material', count: 1, value: 30, desc: 'Слот [Контейнер]: екранує випромінювання до 4 гарячих артефактів у рюкзаку.', dropWeight: 7, category: 'gear' },
  { id: 'dry_bag', name: 'Гермомішок сталкера', type: 'material', count: 1, value: 16, desc: 'Слот [Контейнер]: ізолює 1 аномальний зразок у рюкзаку та дає +8% хімзахисту.', dropWeight: 13, category: 'gear' },
  { id: 'tactical_knife', name: 'Тактичний ніж', type: 'material', count: 1, value: 20, desc: 'Слот [Інструмент]: дозволяє безпечніше зрізати розтяжки (-15% шансу пастки).', dropWeight: 13, category: 'gear' },
  { id: 'entrenching_shovel', name: 'Саперна лопатка МПЛ-50', type: 'material', count: 1, value: 24, desc: 'Слот [Інструмент]: знижує ризик пасток під час розкопок схронів (-20%).', dropWeight: 10, category: 'gear' },
  { id: 'multitool', name: 'Армійський мультитул', type: 'material', count: 1, value: 35, desc: 'Слот [Інструмент]: знижує ризик пасток на 28% і дає +10% до виходу робочих схем.', dropWeight: 6, category: 'gear' },
  { id: 'sewing_kit', name: 'Польовий швейний набір', type: 'material', count: 1, value: 15, desc: 'Ремонтний комплект для латання костюмів ХМЗ, протигазів та гермомішків у рейді.', dropWeight: 18, category: 'material' },
  { id: 'rad_pills', name: 'Таблетки калію йодиду', type: 'medical_rad', count: 1, value: 45, desc: 'Польовий радіопротектор: знімає -45% опромінення (розблоковує критичні 100%).', dropWeight: 16, category: 'medical_rad' },
  { id: 'antirad_pills_bottle', name: 'Радіопротектор «Б-190»', type: 'medical_rad', count: 1, value: 75, desc: 'Військовий курс дезактивації: знімає -75% накопиченої радіації.', dropWeight: 9, category: 'medical_rad' },
  { id: 'antirad', name: 'Ампула "Астат-Блок"', type: 'medical_rad', count: 1, value: 100, desc: 'Спецпрепарат екстреної дії: повністю нейтралізує 100% гострий променевий синдром.', dropWeight: 7, category: 'medical_rad' },
  { id: 'stabilizer_capsule', name: 'Стабілізаційна капсула ізотопу', type: 'medical_rad', count: 1, value: 100, desc: 'Експериментальний антидот: знімає -100% радіації та відновлює +25 HP.', dropWeight: 4, category: 'medical_rad' }
];

let dynamicLootPool: LootDefinition[] = [];

const mergeEquipmentFallbacks = (loaded: LootDefinition[]): LootDefinition[] => {
  const existingIds = new Set(loaded.map((i) => i.id));
  const merged = [...loaded];
  for (const gear of BUILTIN_EQUIPMENT_POOL) {
    if (!existingIds.has(gear.id)) {
      merged.push(gear);
    }
  }
  return merged;
};

export const loadLootFromSupabase = async (): Promise<void> => {
  try {
    const { data, error } = await supabase
      .from('loot_items')
      .select('*')
      .eq('is_active', true);

    if (error) throw error;

    if (data && data.length > 0) {
      const fromDb: LootDefinition[] = data
        .filter((item: any) => item.type !== 'quest' && Number(item.drop_weight) > 0)
        .map((item: any) => ({
          id: item.id,
          name: item.name,
          type: item.type as any,
          category: item.category,
          count: 0,
          value: item.value,
          desc: item.description,
          imageUrl: item.image_url || undefined,
          dropWeight: item.drop_weight
        }));
      dynamicLootPool = mergeEquipmentFallbacks(fromDb);
    }
  } catch (err) {
    console.warn('Supabase недоступний, активовано аварійний лут:', err);
  }
};

loadLootFromSupabase();

const CORE_ARTIFACTS = [
  'astat_shard',
  'anomaly_crystal',
  'quantum_capacitor',
  'vortex_loop',
  'amber_cocoon',
  'isotope_vein',
  'phantom_compass'
];

const getBiomeMultiplier = (itemId: string, category: string | undefined, biome: string): number => {
  const b = biome.toLowerCase();

  if (
    b.includes('crater') ||
    b.includes('anomaly') ||
    b.includes('аномал') ||
    b.includes('воронк') ||
    b.includes('розлом') ||
    b.includes('викривлен') ||
    b.includes('викид') ||
    b.includes('шлейф') ||
    b.includes('епіцентр') ||
    b.includes('ядро')
  ) {
    if ([...CORE_ARTIFACTS, 'radioactive_dust'].includes(itemId)) return 6.5;
    if (['antirad', 'rad_pills', 'antirad_pills_bottle', 'stabilizer_capsule', 'lead_plate', 'lead_container', 'dosimeter'].includes(itemId)) return 2.4;
    if (['gas_mask', 'tactical_respirator', 'hazmat_suit', 'microchip'].includes(itemId)) return 1.6;
    if (['scrap', 'broken_glass', 'broken_tube'].includes(itemId)) return 1.2;
    if (category === 'nature') return 0.0;
    return 0.08;
  }

  if (
    b.includes('road') ||
    b.includes('highway') ||
    b.includes('railway') ||
    b.includes('дорог') ||
    b.includes('колія') ||
    b.includes('узбіч') ||
    b.includes('шлях') ||
    b.includes('проїзд')
  ) {
    if (category === 'nature' || ['pine_branches', 'pine_resin', 'birch_bark', 'wild_berries', 'forest_mushrooms', 'wheat_stalks'].includes(itemId)) {
      return 0.0;
    }
    if (['empty_cans', 'broken_glass', 'rusty_nail', 'rag', 'old_newspaper', 'crushed_cigarettes', 'broken_watch'].includes(itemId)) return 2.8;
    if (['duct_tape', 'batteries', 'copper_wire', 'scrap', 'bale_wire', 'tactical_flashlight', 'thermal_blanket', 'tactical_knife'].includes(itemId)) return 1.8;
    if (['energy_bar', 'dirty_water', 'bandage', 'energy_water', 'dry_bag', 'ballistic_glasses'].includes(itemId)) return 1.4;
    if (['microchip', 'ration', 'canned_meat', 'tourniquet', 'rad_pills'].includes(itemId)) return 0.5;
    if (category === 'gear') return 0.4;
    return 0.6;
  }

  if (
    b.includes('factory') ||
    b.includes('bunker') ||
    b.includes('depot') ||
    b.includes('завод') ||
    b.includes('ангар') ||
    b.includes('майстерн') ||
    b.includes('підстанц') ||
    b.includes('промислов') ||
    b.includes('промзон')
  ) {
    if (category === 'nature') return 0.0;
    if (['microchip', 'copper_wire', 'batteries', 'fuse', 'lead_plate'].includes(itemId)) return 3.5;
    if (['gas_mask', 'tactical_respirator', 'dosimeter', 'lead_container', 'multitool', 'lead_vest', 'hazmat_suit'].includes(itemId)) return 2.6;
    if (['scrap', 'duct_tape', 'antiseptic', 'radio_station', 'encrypted_drive', 'ballistic_glasses', 'sewing_kit'].includes(itemId)) return 2.2;
    if (['ration', 'tourniquet', 'antirad', 'rad_pills', 'antirad_pills_bottle', 'stabilizer_capsule'].includes(itemId)) return 1.6;
    return 1.0;
  }

  if (
    b.includes('ruin') ||
    b.includes('build') ||
    b.includes('urban') ||
    b.includes('садиб') ||
    b.includes('споруд') ||
    b.includes('селищ') ||
    b.includes('корпус') ||
    b.includes('будівел') ||
    b.includes('розвалин')
  ) {
    if (category === 'nature' || ['pine_branches', 'pine_resin', 'birch_bark', 'wild_berries', 'forest_mushrooms', 'wheat_stalks'].includes(itemId)) {
      return 0.0;
    }
    if (['microchip', 'copper_wire', 'batteries', 'fuse', 'duct_tape', 'lead_plate', 'antiseptic', 'sewing_kit'].includes(itemId)) return 2.5;
    if (['scrap', 'broken_glass', 'rusty_nail', 'empty_cans', 'old_newspaper', 'rag', 'child_toy', 'broken_watch', 'crushed_cigarettes', 'broken_tube'].includes(itemId)) return 2.0;
    if (['tactical_respirator', 'gas_mask', 'tactical_flashlight', 'tactical_knife', 'entrenching_shovel', 'thermal_blanket', 'dosimeter'].includes(itemId)) return 1.7;
    if (['ration', 'canned_meat', 'energy_bar', 'bandage', 'tourniquet', 'rad_pills', 'antirad', 'antirad_pills_bottle'].includes(itemId)) return 1.6;
    if (['radio_station', 'encrypted_drive'].includes(itemId)) return 1.2;
    return 1.0;
  }

  if (
    b.includes('forest') ||
    b.includes('ліс') ||
    b.includes('гай') ||
    b.includes('посадк') ||
    b.includes('хащ') ||
    b.includes('бір') ||
    b.includes('просік') ||
    b.includes('вітролом') ||
    b.includes('вибалок')
  ) {
    if (['pine_branches', 'pine_resin', 'birch_bark', 'stout_stick'].includes(itemId)) return 4.0;
    if (['wild_berries', 'forest_mushrooms', 'spring_water'].includes(itemId)) return 3.5;
    if (['moss_sphagnum', 'toxic_mushroom', 'rusty_trap', 'shotgun_shell'].includes(itemId)) return 2.0;
    if (['tactical_knife', 'entrenching_shovel', 'dry_bag'].includes(itemId)) return 0.7;
    if (['rag', 'empty_cans', 'broken_glass', 'rusty_nail'].includes(itemId)) return 0.8;
    if (['old_newspaper', 'dirty_water'].includes(itemId)) return 0.3;
    if (['scrap', 'bandage'].includes(itemId)) return 0.1;
    if (['energy_bar', 'canned_meat', 'ration', 'tourniquet', 'rad_pills', 'antirad'].includes(itemId)) return 0.04;
    if (['microchip', 'batteries', 'copper_wire', 'duct_tape', 'fuse', 'lead_plate', 'antiseptic'].includes(itemId)) return 0.02;
    if (category === 'gear') return 0.05;
    if (CORE_ARTIFACTS.includes(itemId)) return 0.005;
    return 0.1;
  }

  if (
    b.includes('field') ||
    b.includes('hills') ||
    b.includes('mountain') ||
    b.includes('поле') ||
    b.includes('лук') ||
    b.includes('рілл') ||
    b.includes('пустир') ||
    b.includes('рівнин') ||
    b.includes('пасовищ') ||
    b.includes('переліг') ||
    b.includes('схил') ||
    b.includes('уступ') ||
    b.includes('пагорб') ||
    b.includes('кар\'єр') ||
    b.includes('кряж') ||
    b.includes('урвищ') ||
    b.includes('сідловин')
  ) {
    if (['wheat_stalks', 'rosehip', 'wild_garlic', 'flint_stone', 'bale_wire'].includes(itemId)) return 3.5;
    if (['stout_stick', 'wild_berries', 'entrenching_shovel'].includes(itemId)) return 1.5;
    if (['rusty_nail', 'empty_cans', 'broken_glass', 'scrap'].includes(itemId)) return 1.2;
    if (['microchip', 'batteries', 'copper_wire', 'fuse'].includes(itemId)) return 0.03;
    if (category === 'gear') return 0.15;
    return 0.3;
  }

  if (
    b.includes('swamp') ||
    b.includes('water') ||
    b.includes('coast') ||
    b.includes('берег') ||
    b.includes('низин') ||
    b.includes('мілин') ||
    b.includes('заплав') ||
    b.includes('місток') ||
    b.includes('болот')
  ) {
    if (['moss_sphagnum', 'dirty_water', 'toxic_mushroom', 'plastic_bobber'].includes(itemId)) return 3.5;
    if (['dry_bag', 'tactical_respirator'].includes(itemId)) return 1.6;
    if (['empty_cans', 'broken_glass', 'rag', 'bale_wire'].includes(itemId)) return 1.2;
    if (['microchip', 'batteries', 'pine_resin'].includes(itemId)) return 0.02;
    if (category === 'gear') return 0.12;
    return 0.4;
  }

  return 1.0;
};

const getAnomalySignatureMultiplier = (
  itemId: string,
  itemType: InventoryItem['type'],
  options?: {
    anomalyTier?: AnomalyZoneTier;
    anomalyProfile?: AnomalyProfile;
    artifactBoost?: number;
  }
): number => {
  if (!options) return 1.0;
  let mult = 1.0;

  if (options.artifactBoost && options.artifactBoost > 1 && itemType === 'rare') {
    mult *= options.artifactBoost;
  }

  if (options.anomalyProfile) {
    if ([...CORE_ARTIFACTS, 'radioactive_dust'].includes(itemId)) {
      mult *= options.anomalyTier === 'core' ? 8.0 : 3.2;
    } else if (['antirad', 'rad_pills', 'antirad_pills_bottle', 'stabilizer_capsule'].includes(itemId)) {
      mult *= 1.8;
    }
  }

  if (options.anomalyTier === 'core') {
    if (CORE_ARTIFACTS.includes(itemId)) {
      mult *= 2.2;
    } else if (itemType === 'junk') {
      mult *= 0.25;
    }
  }

  if (options.anomalyProfile === 'radiation' && ['astat_shard', 'radioactive_dust', 'quantum_capacitor'].includes(itemId)) {
    mult *= 2.0;
  } else if (options.anomalyProfile === 'chemical' && ['amber_cocoon', 'antirad', 'gas_mask'].includes(itemId)) {
    mult *= 2.2;
  } else if (options.anomalyProfile === 'thermal' && ['isotope_vein', 'lead_plate', 'thermal_blanket'].includes(itemId)) {
    mult *= 2.2;
  } else if (options.anomalyProfile === 'gravi' && ['vortex_loop', 'phantom_compass', 'anomaly_crystal'].includes(itemId)) {
    mult *= 2.2;
  }

  return mult;
};

export const getRandomLoot = (
  sectorBiome: string = 'forest',
  sectorName: string = '',
  preferredIds?: string[],
  options?: {
    anomalyTier?: AnomalyZoneTier;
    anomalyProfile?: AnomalyProfile;
    artifactBoost?: number;
  }
): InventoryItem => {
  const basePool =
    dynamicLootPool.length > 0
      ? dynamicLootPool
      : mergeEquipmentFallbacks(EMERGENCY_FALLBACK_LOOT);
  const context = `${sectorBiome} ${sectorName}`.toLowerCase();

  const weightedPool = basePool
    .map((item) => {
      const mult = getBiomeMultiplier(item.id, item.category, context);
      const preferenceBoost = preferredIds?.includes(item.id) ? 3.0 : 1.0;
      const anomalyBoost = getAnomalySignatureMultiplier(item.id, item.type, options);
      return {
        item,
        effectiveWeight: Math.max(0, item.dropWeight * mult * preferenceBoost * anomalyBoost)
      };
    })
    .filter((entry) => entry.effectiveWeight > 0);

  const activePool =
    weightedPool.length > 0
      ? weightedPool
      : basePool.map((i) => ({ item: i, effectiveWeight: 1 }));
  const totalWeight = activePool.reduce((sum, entry) => sum + entry.effectiveWeight, 0);

  let randomVal = Math.random() * totalWeight;
  let picked = activePool[0].item;

  for (const entry of activePool) {
    randomVal -= entry.effectiveWeight;
    if (randomVal <= 0) {
      picked = entry.item;
      break;
    }
  }

  const result: InventoryItem = {
    id: picked.id,
    name: picked.name,
    type: picked.type,
    count: 1,
    value: picked.value,
    desc: picked.desc,
    imageUrl: picked.imageUrl
  };

  if (isEquipmentItem(result.id)) {
    result.durability = 100;
    result.maxDurability = 100;
  }
  return result;
};

export const INITIAL_AWAKENING_INVENTORY: InventoryItem[] = [
  { id: 'ration', name: 'Армійський сухпай', type: 'food', count: 3, value: 35, desc: 'Стандартний армійський пайок.' },
  { id: 'bandage', name: 'Гемостатичний бинт', type: 'medical_bleed', count: 2, value: 20, desc: 'Зупиняє кровотечу і повертає HP.' },
  { id: 'antirad', name: 'Ампула "Астат-Блок"', type: 'medical_rad', count: 1, value: 0, desc: 'Нейтралізує гострий радіаційний синдром.' }
];
