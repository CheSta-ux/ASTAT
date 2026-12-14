import React, { useState, useEffect } from 'react';
import {
  Package,
  Utensils,
  HeartPulse,
  ShieldAlert,
  Sparkles,
  ScrollText,
  Wrench,
  Cpu
} from 'lucide-react';
import type { InventoryItem } from '../types/game';

export const getItemImageSrc = (id: string, customUrl?: string): string => {
  if (customUrl) return customUrl;
  if (id === 'isotope') return '/items/astat_shard.webp';
  if (id === 'clue_lab_pass') return '/items/access_keycard.webp';
  if (id === 'clue_anom_diary') return '/items/field_diary.webp';
  if (id === 'clue_art_map' || id === 'clue_chip_map' || id === 'clue_lab_map') {
    return '/items/sector_map_compass.webp';
  }
  if (id.startsWith('clue_')) return '/items/secret_clue.webp';
  return `/items/${id}.webp`;
};

interface ItemIconProps {
  id: string;
  type?: InventoryItem['type'] | 'chips';
  imageUrl?: string;
  alt?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

export const ItemIcon: React.FC<ItemIconProps> = ({
  id,
  type = 'material',
  imageUrl,
  alt = '',
  size = 'md',
  className = ''
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [id, imageUrl]);

  const sizeClasses =
    size === 'xs'
      ? 'w-7 h-7 rounded-md'
      : size === 'sm'
      ? 'w-9 h-9 rounded-lg'
      : size === 'lg'
      ? 'w-16 h-16 rounded-xl'
      : 'w-12 h-12 rounded-lg';

  const iconSize =
    size === 'xs'
      ? 'w-3.5 h-3.5'
      : size === 'sm'
      ? 'w-4 h-4'
      : size === 'lg'
      ? 'w-7 h-7'
      : 'w-5 h-5';

  const renderFallback = () => {
    switch (type) {
      case 'chips':
        return <Cpu className={`${iconSize} text-emerald-400`} />;
      case 'food':
        return <Utensils className={`${iconSize} text-amber-300`} />;
      case 'medical_bleed':
        return <HeartPulse className={`${iconSize} text-rose-300`} />;
      case 'medical_rad':
        return <ShieldAlert className={`${iconSize} text-emerald-300`} />;
      case 'quest':
      case 'clue':
        return <ScrollText className={`${iconSize} text-cyan-300`} />;
      case 'rare':
        return <Sparkles className={`${iconSize} text-purple-300`} />;
      case 'material':
        return <Wrench className={`${iconSize} text-emerald-300`} />;
      default:
        return <Package className={`${iconSize} text-[#7fa188]`} />;
    }
  };

  return (
    <div
      className={`${sizeClasses} bg-[#09110c] border border-[#284230] flex items-center justify-center shrink-0 overflow-hidden shadow-inner relative ${className}`}
    >
      {!imgFailed ? (
        <img
          src={getItemImageSrc(id, imageUrl)}
          alt={alt || id}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        renderFallback()
      )}
    </div>
  );
};