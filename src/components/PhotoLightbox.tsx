'use client';

import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { formatDateTime } from '@/lib/format';
import type { CleaningCompletion, Roommate, Space } from '@/types/domain';

interface PhotoLightboxProps {
  completion: CleaningCompletion | null;
  space?: Space;
  roommate?: Roommate;
  onClose: () => void;
}

export function PhotoLightbox({ completion, space, roommate, onClose }: PhotoLightboxProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!completion) return;
    const prevFocused = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      prevFocused?.focus?.();
    };
  }, [completion, onClose]);

  if (!completion) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Prueba fotográfica de ${space?.name ?? 'limpieza'}`}
      data-dark-surface="true"
      className="fixed inset-0 z-50 bg-black/90 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] flex flex-col justify-between"
    >
      <div className="max-w-3xl mx-auto w-full flex items-center justify-between gap-3 text-white">
        <div className="min-w-0">
          <p className="font-semibold text-base truncate">{space?.name ?? 'Espacio común'}</p>
          <p className="text-xs text-white/80 truncate">
            {roommate?.name ?? 'Compañero'} · {formatDateTime(completion.completedAt)}
          </p>
        </div>
        <button
          ref={closeBtnRef}
          type="button"
          onClick={onClose}
          aria-label="Cerrar visor de foto"
          className="min-h-[44px] min-w-[44px] rounded-full bg-white/15 hover:bg-white/25 active:scale-95 text-white flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 min-h-0 flex items-center justify-center my-3 overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={completion.photoUrl}
          alt={`Limpieza de ${space?.name ?? 'espacio'} por ${roommate?.name ?? 'compañero'}`}
          className="max-h-full max-w-full rounded-xl object-contain"
        />
      </div>

      {completion.note ? (
        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3 text-white max-w-lg mx-auto w-full">
          <p className="text-sm text-white/95">{completion.note}</p>
        </div>
      ) : (
        <div />
      )}
    </div>
  );
}
