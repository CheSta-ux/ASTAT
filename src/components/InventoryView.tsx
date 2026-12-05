import React, { useState } from 'react';
import {
  Backpack,
  Heart,
  Utensils,
  Cpu,
  ShieldAlert,
  Sparkles,
  Wrench,
  Hammer,
  CheckCircle2,
  XCircle,
  Lock
} from 'lucide-react';
import type { InventoryItem } from '../types/game';
import { FIELD_CRAFTING_RECIPES, type CraftRecipe } from '../constants/craftingRecipes';

interface InventoryViewProps {
  inventory: InventoryItem[];
  coins: number;
  onUseItem: (item: InventoryItem) => void;
  onCraftItem?: (recipe: CraftRecipe) => void;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  inventory,
  coins,
  onUseItem,
  onCraftItem
}) => {
  const [section, setSection] = useState<'bag' | 'craft'>('bag');
  const [filter, setFilter] = useState<'all' | 'food' | 'medical' | 'material'>('all');

  const filteredItems = inventory.filter((item) => {
    if (filter === 'all') return true;
    if (filter === 'food') return item.type === 'food';
    if (filter === 'medical') return item.type.startsWith('medical');
    if (filter === 'material') return item.type === 'material' || item.type === 'rare' || item.type === 'junk';
    return true;
  });

  const getItemBadge = (type: string) => {
    switch (type) {
      case 'food':
        return { label: 'Провізія', color: 'text-amber-300 border-amber-700/70 bg-amber-950/40' };
      case 'medical_bleed':
        return { label: 'Медицина', color: 'text-red-300 border-red-700/70 bg-red-950/40' };
      case 'medical_rad':
        return { label: 'Антирад', color: 'text-emerald-300 border-emerald-700/70 bg-emerald-950/40' };
      case 'rare':
        return { label: 'Артефакт', color: 'text-purple-300 border-purple-700/70 bg-purple-950/40' };
      default:
        return { label: 'Ресурс', color: 'text-[#8ea894] border-[#2e4735] bg-[#131d16]' };
    }
  };

  const getOwnedCount = (itemId: string) => inventory.find((i) => i.id === itemId)?.count || 0;

  const craftableCount = FIELD_CRAFTING_RECIPES.filter((r) =>
    r.ingredients.every((ing) => getOwnedCount(ing.itemId) >= ing.count)
  ).length;

  return (
    <div className="bg-[#101712] border border-[#233327] rounded-lg p-4 md:p-6 shadow-xl space-y-5 flex-1">
      {/* Шапка: Рюкзак / Крафт + Валюта */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#1f3024] pb-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSection('bag')}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center gap-2 border transition cursor-pointer ${
              section === 'bag'
                ? 'bg-[#1b3623] border-emerald-500 text-emerald-200 shadow'
                : 'bg-[#131c15] border-[#263a2b] text-[#7c9984] hover:text-slate-200'
            }`}
          >
            <Backpack className="w-4 h-4 text-emerald-400" />
            <span>Рюкзак ({inventory.reduce((s, i) => s + i.count, 0)})</span>
          </button>

          <button
            type="button"
            onClick={() => setSection('craft')}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center gap-2 border transition cursor-pointer ${
              section === 'craft'
                ? 'bg-[#1b3623] border-emerald-500 text-emerald-200 shadow'
                : 'bg-[#131c15] border-[#263a2b] text-[#7c9984] hover:text-slate-200'
            }`}
          >
            <Hammer className="w-4 h-4 text-amber-400" />
            <span>Польовий крафт</span>
            {craftableCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-emerald-500 text-black text-[10px] font-extrabold">
                {craftableCount}
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-2 bg-[#162219] border border-[#2d4d36] px-3 py-1.5 rounded-lg self-start sm:self-auto">
          <Cpu className="w-4 h-4 text-emerald-400" />
          <span className="text-xs text-[#9cb8a4]">Мікросхеми:</span>
          <b className="text-sm text-emerald-300 font-bold">{coins} шт.</b>
        </div>
      </div>

      {section === 'bag' ? (
        <>
          {/* Фільтри рюкзака */}
          <div className="flex flex-wrap gap-2 text-xs">
            {[
              { id: 'all', label: 'Усі предмети' },
              { id: 'food', label: 'Їжа та Вода' },
              { id: 'medical', label: 'Медицина' },
              { id: 'material', label: 'Матеріали' }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id as any)}
                className={`px-3 py-1.5 rounded border transition ${
                  filter === tab.id
                    ? 'bg-[#21402a] border-emerald-500 text-emerald-200 font-bold'
                    : 'bg-[#141d16] border-[#263a2b] text-[#7c9984] hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Сітка предметів */}
          {filteredItems.length === 0 ? (
            <div className="text-center py-12 text-xs text-[#5d7564] border border-dashed border-[#243628] rounded-lg">
              У цій категорії поки немає предметів. Досліджуйте сектори на мапі!
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredItems.map((item) => {
                const badge = getItemBadge(item.type);
                const isUsable = item.type === 'food' || item.type.startsWith('medical');

                return (
                  <div
                    key={item.id}
                    className="bg-[#141d17] border border-[#283b2d] hover:border-[#3d5e46] rounded-lg p-3.5 flex flex-col justify-between transition shadow"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className={`text-[10px] px-2 py-0.5 rounded border font-semibold ${badge.color}`}>
                          {badge.label}
                        </span>
                        <span className="text-xs font-bold text-slate-200 bg-[#0d140f] px-2 py-0.5 rounded border border-[#223326]">
                          x{item.count}
                        </span>
                      </div>

                      <h4 className="text-sm font-bold text-slate-100 mt-2">{item.name}</h4>
                      <p className="text-[11px] text-[#839c89] mt-1 leading-relaxed">{item.desc}</p>
                    </div>

                    <div className="mt-4 pt-2.5 border-t border-[#1e2e23] flex items-center justify-between">
                      <div className="text-[11px] font-semibold">
                        {item.type === 'food' && (
                          <span className="text-amber-400 flex items-center gap-1">
                            <Utensils className="w-3.5 h-3.5" /> +{item.value}% ситості
                          </span>
                        )}
                        {item.type === 'medical_bleed' && (
                          <span className="text-red-400 flex items-center gap-1">
                            <Heart className="w-3.5 h-3.5" /> +{item.value} HP / Кров
                          </span>
                        )}
                        {item.type === 'medical_rad' && (
                          <span className="text-emerald-400 flex items-center gap-1">
                            <ShieldAlert className="w-3.5 h-3.5" /> Знімає радіацію
                          </span>
                        )}
                        {(item.type === 'material' || item.type === 'rare' || item.type === 'junk') && (
                          <span className="text-[#698270] flex items-center gap-1">
                            <Sparkles className="w-3.5 h-3.5" /> Для крафту / обміну
                          </span>
                        )}
                      </div>

                      {isUsable && (
                        <button
                          type="button"
                          onClick={() => onUseItem(item)}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-black font-bold text-xs rounded transition shadow"
                        >
                          Вжити
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* Розділ Польового Крафту */
        <div className="space-y-4">
          <div className="p-3 rounded-lg bg-[#0c140e] border border-[#223828] text-xs text-[#9cb8a4] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="text-emerald-300 font-bold">Польовий крафт (Рівень 0):</span> базове спорядження, яке можна зібрати власноруч у будь-якому секторі без верстака.
            </div>
            <span className="text-[10px] text-[#6d8c76] flex items-center gap-1 shrink-0">
              <Lock className="w-3 h-3" /> Майстерня Табору: в розробці
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {FIELD_CRAFTING_RECIPES.map((recipe) => {
              const canCraft = recipe.ingredients.every((ing) => getOwnedCount(ing.itemId) >= ing.count);

              return (
                <div
                  key={recipe.id}
                  className={`rounded-lg p-4 border flex flex-col justify-between transition shadow ${
                    canCraft
                      ? 'bg-[#132117] border-emerald-600/80'
                      : 'bg-[#121914] border-[#243629] opacity-90'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded bg-[#182b1e] border border-[#2f5239] text-emerald-300 flex items-center gap-1">
                        <Wrench className="w-3 h-3" /> Польовий рецепт
                      </span>
                      {canCraft && (
                        <span className="text-[10px] font-bold text-emerald-400">Готово до збірки</span>
                      )}
                    </div>

                    <h4 className="text-sm sm:text-base font-bold text-slate-100 mt-2">{recipe.title}</h4>
                    <p className="text-[11px] text-[#8ba692] mt-1 leading-relaxed">{recipe.desc}</p>

                    {/* Список інгредієнтів */}
                    <div className="mt-3 pt-2.5 border-t border-[#1e2f23] space-y-1.5">
                      <div className="text-[10px] uppercase tracking-wider text-[#6d8a75] font-bold">
                        Необхідні компоненти:
                      </div>
                      {recipe.ingredients.map((ing) => {
                        const owned = getOwnedCount(ing.itemId);
                        const enough = owned >= ing.count;
                        return (
                          <div
                            key={ing.itemId}
                            className="flex items-center justify-between text-xs bg-[#0c130e] px-2.5 py-1.5 rounded border border-[#1c2b20]"
                          >
                            <span className="flex items-center gap-1.5 text-slate-200 truncate pr-2">
                              {enough ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                              ) : (
                                <XCircle className="w-3.5 h-3.5 text-rose-400/80 shrink-0" />
                              )}
                              <span className="truncate">{ing.name}</span>
                            </span>
                            <span
                              className={`font-bold shrink-0 ${
                                enough ? 'text-emerald-300' : 'text-rose-300'
                              }`}
                            >
                              {owned} / {ing.count}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!canCraft || !onCraftItem}
                    onClick={() => onCraftItem && onCraftItem(recipe)}
                    className="w-full mt-4 py-2.5 px-3 bg-emerald-500 hover:bg-emerald-400 disabled:bg-[#18221b] disabled:text-[#506656] border border-emerald-400 disabled:border-[#223126] text-black font-bold text-xs rounded-lg transition flex items-center justify-center gap-1.5 shadow active:scale-98 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Hammer className="w-3.5 h-3.5 shrink-0" />
                    <span>{canCraft ? `Створити: ${recipe.result.name}` : 'Не вистачає ресурсів'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};