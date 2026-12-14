import {
  Bath,
  DoorOpen,
  Sofa,
  Sparkles,
  Sun,
  Trash2,
  Utensils,
  WashingMachine,
} from 'lucide-react';
import type { SpaceIconKey } from '@/types/domain';

interface SpaceIconProps {
  iconKey: SpaceIconKey;
  className?: string;
}

export const SPACE_ICON_OPTIONS: { key: SpaceIconKey; label: string }[] = [
  { key: 'utensils', label: 'Cocina' },
  { key: 'bath', label: 'Baño' },
  { key: 'sofa', label: 'Salón' },
  { key: 'trash', label: 'Basura' },
  { key: 'door', label: 'Pasillo' },
  { key: 'washer', label: 'Lavandería' },
  { key: 'sun', label: 'Terraza' },
  { key: 'sparkles', label: 'General' },
];

export function SpaceIcon({ iconKey, className = 'h-5 w-5' }: SpaceIconProps) {
  switch (iconKey) {
    case 'utensils':
      return <Utensils className={className} aria-hidden="true" />;
    case 'bath':
      return <Bath className={className} aria-hidden="true" />;
    case 'sofa':
      return <Sofa className={className} aria-hidden="true" />;
    case 'trash':
      return <Trash2 className={className} aria-hidden="true" />;
    case 'door':
      return <DoorOpen className={className} aria-hidden="true" />;
    case 'washer':
      return <WashingMachine className={className} aria-hidden="true" />;
    case 'sun':
      return <Sun className={className} aria-hidden="true" />;
    case 'sparkles':
    default:
      return <Sparkles className={className} aria-hidden="true" />;
  }
}
