import type { InventoryItem } from '../types/game';

export interface CraftIngredient {
  itemId: string;
  name: string;
  count: number;
}

export interface CraftRecipe {
  id: string;
  tier: 'field' | 'workbench';
  title: string;
  desc: string;
  ingredients: CraftIngredient[];
  result: InventoryItem;
}

export const FIELD_CRAFTING_RECIPES: CraftRecipe[] = [
  {
    id: 'craft_campfire',
    tier: 'field',
    title: 'Набір для багаття',
    desc: 'Необхідний комплект для розпалювання вогнища та перенесення Базового Табору на нову позицію.',
    ingredients: [
      { itemId: 'pine_branches', name: 'Сухе соснове гілля', count: 2 },
      { itemId: 'birch_bark', name: 'Береста (Березовий дьоготь)', count: 1 },
      { itemId: 'flint_stone', name: 'Шматок кременю', count: 1 }
    ],
    result: {
      id: 'campfire',
      name: 'Набір для багаття',
      type: 'material',
      count: 1,
      value: 0,
      desc: 'Підготовлене сухе гілля, береста та кремінь. Необхідне для розбиття або перенесення базового табору.'
    }
  },
  {
    id: 'craft_antiseptic_bandage',
    tier: 'field',
    title: 'Спиртова повʼязка',
    desc: 'Знезаражена повʼязка для глибоких ран. Зупиняє кровотечу та відновлює +30 HP.',
    ingredients: [
      { itemId: 'rag', name: 'Стерильна ганчірка', count: 1 },
      { itemId: 'antiseptic', name: 'Медичний спирт 96%', count: 1 }
    ],
    result: {
      id: 'antiseptic_bandage',
      name: 'Спиртова повʼязка',
      type: 'medical_bleed',
      count: 1,
      value: 30,
      desc: 'Просочена 96% спиртом тканина. Зупиняє кровотечу та відновлює +30 HP.'
    }
  },
  {
    id: 'craft_hemostatic_tampon',
    tier: 'field',
    title: 'Сфагнумовий тампон',
    desc: 'Природний антисептик зі сфагнуму на основі бинта. Зупиняє кровотечу та відновлює +25 HP.',
    ingredients: [
      { itemId: 'bandage', name: 'Гемостатичний бинт', count: 1 },
      { itemId: 'moss_sphagnum', name: 'Болотний мох Сфагнум', count: 1 }
    ],
    result: {
      id: 'hemostatic_tampon',
      name: 'Сфагнумовий тампон',
      type: 'medical_bleed',
      count: 1,
      value: 25,
      desc: 'Щільний тампон із гемостатичного бинта та болотного моху сфагнуму (+25 HP).'
    }
  },
  {
    id: 'craft_filtered_water',
    tier: 'field',
    title: 'Очищена лісова вода',
    desc: 'Фільтрація каламутної води крізь мох сфагнум і бересту. Безпечно відновлює +20% ситості.',
    ingredients: [
      { itemId: 'dirty_water', name: 'Фляга з каламутною водою', count: 1 },
      { itemId: 'moss_sphagnum', name: 'Болотний мох Сфагнум', count: 1 },
      { itemId: 'birch_bark', name: 'Береста (Березовий дьоготь)', count: 1 }
    ],
    result: {
      id: 'spring_water',
      name: 'Джерельна лісова вода',
      type: 'food',
      count: 1,
      value: 20,
      desc: 'Профільтрована чиста вода. Відновлює сили та спрагу (+20% ситості).'
    }
  },
  {
    id: 'craft_tactical_respirator',
    tier: 'field',
    title: 'Польовий респіратор-півмаска',
    desc: 'Слот [Голова]: базовий захист дихання (+25% радіозахисту, +30% хімзахисту) для вилазок у шлейф аномалій.',
    ingredients: [
      { itemId: 'rag', name: 'Стерильна ганчірка', count: 2 },
      { itemId: 'duct_tape', name: 'Армований скотч', count: 1 },
      { itemId: 'moss_sphagnum', name: 'Болотний мох Сфагнум', count: 1 }
    ],
    result: {
      id: 'tactical_respirator',
      name: 'Тактичний респіратор',
      type: 'material',
      count: 1,
      value: 15,
      durability: 100,
      maxDurability: 100,
      desc: 'Фільтрувальна півмаска. Знижує ризик опромінення та отруєння в аномальних зонах.'
    }
  },
  {
    id: 'craft_lead_container',
    tier: 'field',
    title: 'Свинцевий контейнер ізотопів',
    desc: 'Слот [Контейнер]: екранує випромінювання до 4 аномальних артефактів у рюкзаку та дає +10% радіозахисту.',
    ingredients: [
      { itemId: 'lead_plate', name: 'Свинцева пластина', count: 2 },
      { itemId: 'duct_tape', name: 'Армований скотч', count: 1 }
    ],
    result: {
      id: 'lead_container',
      name: 'Свинцевий контейнер',
      type: 'material',
      count: 1,
      value: 30,
      durability: 100,
      maxDurability: 100,
      desc: 'Герметичний свинцевий тубус для безпечного транспортування радіоактивних осколків Астату.'
    }
  }
];