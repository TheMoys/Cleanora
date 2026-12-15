'use client';

import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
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
  const [navState, setNavState] = useState<{ completionId: string | null; index: number }>({
    completionId: null,
    index: 0,
  });

  const photos = useMemo(() => {
    if (!completion) return [];
    const list = completion.photoUrls?.length ? completion.photoUrls : [completion.photoUrl];
    return list.filter(Boolean);
  }, [completion]);

  const currentCompletionId = completion?.id ?? null;
  const index = navState.completionId === currentCompletionId ? navState.index : 0;

  useEffect(() => {
    if (!completion) return;
    const prevFocused = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && photos.length > 1) {
        setNavState((prev) => {
          const base = prev.completionId === currentCompletionId ? prev.index : 0;
          return {
            completionId: currentCompletionId,
            index: (base - 1 + photos.length) % photos.length,
          };
        });
      } else if (e.key === 'ArrowRight' && photos.length > 1) {
        setNavState((prev) => {
          const base = prev.completionId === currentCompletionId ? prev.index : 0;
          return {
            completionId: currentCompletionId,
            index: (base + 1) % photos.length,
          };
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      prevFocused?.focus?.();
    };
  }, [completion, currentCompletionId, onClose, photos.length]);

  if (!completion || photos.length === 0) return null;

  const safeIndex = Math.min(index, photos.length - 1);
  const currentUrl = photos[safeIndex];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Prueba fotográfica de ${space?.name ?? 'limpieza'}`}
      data-dark-surface="true"
      className="fixed inset-0 z-50 bg-black/90 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] flex flex-col justify-between gap-3"
    >
      <div className="max-w-3xl mx-auto w-full flex items-center justify-between gap-3 text-white">
        <div className="min-w-0">
          <p className="font-semibold text-base truncate">
            {space?.name ?? 'Espacio común'}
            {photos.length > 1 ? ` · ${safeIndex + 1}/${photos.length}` : ''}
          </p>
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

      <div className="flex-1 min-h-0 relative flex items-center justify-center overflow-hidden">
        {photos.length > 1 && (
          <button
            type="button"
            onClick={() =>
              setNavState({
                completionId: currentCompletionId,
                index: (safeIndex - 1 + photos.length) % photos.length,
              })
            }
            aria-label="Foto anterior"
            className="absolute left-2 z-10 min-h-[44px] min-w-[44px] rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="h-6 w-6" aria-hidden="true" />
          </button>
        )}

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={currentUrl}
          alt={`Limpieza de ${space?.name ?? 'espacio'} por ${roommate?.name ?? 'compañero'} (${safeIndex + 1} de ${photos.length})`}
          className="max-h-full max-w-full rounded-xl object-contain"
        />

        {photos.length > 1 && (
          <button
            type="button"
            onClick={() =>
              setNavState({
                completionId: currentCompletionId,
                index: (safeIndex + 1) % photos.length,
              })
            }
            aria-label="Siguiente foto"
            className="absolute right-2 z-10 min-h-[44px] min-w-[44px] rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center cursor-pointer"
          >
            <ChevronRight className="h-6 w-6" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="max-w-lg mx-auto w-full space-y-2.5">
        {photos.length > 1 && (
          <div className="flex items-center justify-center gap-2 overflow-x-auto">
            {photos.map((url, idx) => (
              <button
                key={url}
                type="button"
                onClick={() =>
                  setNavState({ completionId: currentCompletionId, index: idx })
                }
                aria-label={`Ir a foto ${idx + 1}`}
                aria-pressed={idx === safeIndex}
                className={`h-12 w-12 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                  idx === safeIndex ? 'border-white' : 'border-white/30 opacity-70'
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}

        {completion.note && (
          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3 text-white">
            <p className="text-sm text-white/95">{completion.note}</p>
          </div>
        )}
      </div>
    </div>
  );
}
