import React from 'react';
import { Check } from 'lucide-react';
import type { InventoryItem } from '../types/game';
import { ItemIcon } from './ItemIcon';

export interface AcquiredLootPayload {
  title?: string;
  items: InventoryItem[];
  chips?: number;
  clueText?: string;
}

interface LootAcquiredPopupProps {
  loot: AcquiredLootPayload;
  onClose: () => void;
}

const getItemVisualMeta = (type: InventoryItem['type']) => {
  switch (type) {
    case 'food':
      return {
        label: 'Провізія',
        badgeClass: 'bg-amber-950/80 border-amber-500/70 text-amber-300',
        glowClass: 'border-amber-500/80 shadow-[0_0_28px_rgba(245,158,11,0.28)]'
      };
    case 'medical_bleed':
      return {
        label: 'Медицина',
        badgeClass: 'bg-rose-950/80 border-rose-500/70 text-rose-300',
        glowClass: 'border-rose-500/80 shadow-[0_0_28px_rgba(244,63,94,0.28)]'
      };
    case 'medical_rad':
      return {
        label: 'Радіозахист',
        badgeClass: 'bg-yellow-950/80 border-yellow-500/70 text-yellow-300',
        glowClass: 'border-yellow-500/80 shadow-[0_0_28px_rgba(234,179,8,0.28)]'
      };
    case 'clue':
    case 'quest':
      return {
        label: 'Секретна зачіпка',
        badgeClass: 'bg-cyan-950/80 border-cyan-400/80 text-cyan-200',
        glowClass: 'border-cyan-400/90 shadow-[0_0_32px_rgba(34,211,238,0.35)]'
      };
    case 'rare':
      return {
        label: 'Рідкісний артефакт',
        badgeClass: 'bg-purple-950/80 border-purple-400/80 text-purple-200',
        glowClass: 'border-purple-400/90 shadow-[0_0_34px_rgba(192,132,252,0.35)]'
      };
    case 'junk':
      return {
        label: 'Мотлох',
        badgeClass: 'bg-slate-900/80 border-slate-600/70 text-slate-300',
        glowClass: 'border-emerald-500/70 shadow-[0_0_24px_rgba(16,185,129,0.2)]'
      };
    case 'material':
      return {
        label: 'Матеріал крафту',
        badgeClass: 'bg-emerald-950/80 border-emerald-500/70 text-emerald-300',
        glowClass: 'border-emerald-500/80 shadow-[0_0_26px_rgba(16,185,129,0.25)]'
      };
    default:
      return {
        label: 'Спорядження',
        badgeClass: 'bg-emerald-950/80 border-emerald-500/70 text-emerald-300',
        glowClass: 'border-emerald-500/80 shadow-[0_0_26px_rgba(16,185,129,0.25)]'
      };
  }
};

export const LootAcquiredPopup: React.FC<LootAcquiredPopupProps> = ({ loot, onClose }) => {
  const primaryItem = loot.items[0];
  const meta = primaryItem ? getItemVisualMeta(primaryItem.type) : getItemVisualMeta('material');

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 font-mono animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`bg-[#0c140f] border-2 ${meta.glowClass} rounded-2xl max-w-sm w-full p-5 space-y-4 animate-in zoom-in-95 duration-200`}
      >
        <div className="text-center space-y-1">
          <div className="text-[10px] uppercase tracking-widest text-emerald-400 font-bold">
            {loot.title || 'ЗНАХІДКУ ПЕРЕМІЩЕНО ДО РЮКЗАКА'}
          </div>
        </div>

        {/* Вітрина знайдених предметів */}
        <div className="space-y-2.5">
          {loot.items.map((item) => {
            const itemMeta = getItemVisualMeta(item.type);
            return (
              <div
                key={item.id}
                className="p-3.5 rounded-xl bg-[#111d15] border border-[#26422e] flex items-start gap-3.5"
              >
                <ItemIcon
                  id={item.id}
                  type={item.type}
                  imageUrl={item.imageUrl}
                  alt={item.name}
                  size="lg"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className={`text-[9.5px] font-bold px-2 py-0.5 rounded border ${itemMeta.badgeClass}`}>
                      {itemMeta.label}
                    </span>
                    <span className="text-xs font-extrabold text-emerald-300 bg-emerald-950/70 px-2 py-0.5 rounded border border-emerald-600/60">
                      +{item.count || 1} шт.
                    </span>
                  </div>
                  <div className="text-sm font-bold text-slate-100 leading-snug">{item.name}</div>
                  <div className="text-[11px] text-[#92ad99] leading-snug">{item.desc}</div>
                </div>
              </div>
            );
          })}

          {loot.chips && loot.chips > 0 ? (
            <div className="p-2.5 rounded-xl bg-[#142419] border border-emerald-500/60 flex items-center justify-between text-xs">
              <span className="flex items-center gap-2.5 text-emerald-200 font-bold">
                <ItemIcon id="microchip" type="chips" size="sm" />
                <span>Робочі схеми</span>
              </span>
              <span className="font-extrabold text-emerald-300">+{loot.chips} схем</span>
            </div>
          ) : null}

          {loot.clueText && (
            <div className="p-2.5 rounded-lg bg-cyan-950/50 border border-cyan-600/60 text-[11px] text-cyan-100 italic leading-relaxed">
              {loot.clueText}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-lg active:scale-95 transition cursor-pointer"
        >
          <Check className="w-4 h-4" />
          <span>Прийняти в рюкзак</span>
        </button>
      </div>
    </div>
  );
};