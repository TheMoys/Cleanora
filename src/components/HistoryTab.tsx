'use client';

import { Camera, Images, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatDateTime, getInitials } from '@/lib/format';
import type { CleaningCompletion, Roommate, Space } from '@/types/domain';

interface HistoryTabProps {
  history: CleaningCompletion[];
  spaces: Space[];
  roommates: Roommate[];
  onPreviewPhoto: (completion: CleaningCompletion) => void;
}

export function HistoryTab({
  history,
  spaces,
  roommates,
  onPreviewPhoto,
}: HistoryTabProps) {
  const [selectedSpaceId, setSelectedSpaceId] = useState<string>('all');

  const spaceById = useMemo(() => new Map(spaces.map((s) => [s.id, s])), [spaces]);
  const roommateById = useMemo(
    () => new Map(roommates.map((r) => [r.id, r])),
    [roommates],
  );

  const filtered = useMemo(
    () =>
      selectedSpaceId === 'all'
        ? history
        : history.filter((item) => item.spaceId === selectedSpaceId),
    [history, selectedSpaceId],
  );

  return (
    <section aria-labelledby="history-heading" className="space-y-4">
      <h2 id="history-heading" className="sr-only">
        Historial de pruebas de limpieza
      </h2>
      {/* Filtro por espacio */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSelectedSpaceId('all')}
          aria-pressed={selectedSpaceId === 'all'}
          className={`min-h-[44px] px-3.5 rounded-full text-xs font-semibold shrink-0 transition-colors active:scale-[0.98] cursor-pointer ${
            selectedSpaceId === 'all'
              ? 'bg-[var(--brand-primary)] text-white'
              : 'bg-[var(--bg-surface)] border border-[var(--border-control)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
          }`}
        >
          Todos ({history.length})
        </button>
        {spaces.map((space) => (
          <button
            key={space.id}
            type="button"
            onClick={() => setSelectedSpaceId(space.id)}
            aria-pressed={selectedSpaceId === space.id}
            className={`min-h-[44px] px-3.5 rounded-full text-xs font-semibold shrink-0 transition-colors active:scale-[0.98] cursor-pointer ${
              selectedSpaceId === space.id
                ? 'bg-[var(--brand-primary)] text-white'
                : 'bg-[var(--bg-surface)] border border-[var(--border-control)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            {space.name}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-8 text-center space-y-2">
          <Camera className="h-8 w-8 text-[var(--brand-primary)] mx-auto" aria-hidden="true" />
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            Aún no hay fotos de limpieza
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            Cuando alguien complete su turno usando la cámara en vivo, aparecerá aquí con fecha y hora.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {filtered.map((item) => {
            const space = spaceById.get(item.spaceId);
            const roommate = roommateById.get(item.roommateId);
            const verifier = item.verifiedByRoommateId
              ? roommateById.get(item.verifiedByRoommateId)
              : undefined;
            const validPhotos = (item.photoUrls ?? []).filter(Boolean);
            const isAdminManual = item.captureMethod === 'admin_manual' || validPhotos.length === 0;
            const photoCount = validPhotos.length;

            return (
              <article
                key={item.id}
                className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden"
              >
                {isAdminManual ? (
                  <div className="bg-[var(--brand-soft)] px-4 py-3 flex items-center gap-2 text-xs font-semibold text-[var(--brand-primary-hover)]">
                    <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Validado por admin{verifier ? ` (${verifier.name})` : ''} · Sin foto
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onPreviewPhoto(item)}
                    aria-label={`Ampliar ${photoCount > 1 ? `${photoCount} fotos` : 'foto'} de ${space?.name ?? 'limpieza'} hecha por ${roommate?.name ?? 'compañero'}`}
                    className="relative block w-full aspect-[4/3] bg-[var(--bg-subtle)] overflow-hidden cursor-pointer group"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={validPhotos[0]}
                      alt={`Limpieza de ${space?.name ?? 'espacio'} por ${roommate?.name ?? 'compañero'}`}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                    />
                    {photoCount > 1 && (
                      <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-1 text-xs font-semibold text-white">
                        <Images className="h-3.5 w-3.5" aria-hidden="true" />
                        {photoCount} fotos
                      </span>
                    )}
                  </button>
                )}

                <div className="p-3.5 space-y-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {roommate && (
                      <span
                        className="h-7 w-7 rounded-full text-white text-xs font-bold inline-flex items-center justify-center shrink-0"
                        style={{ backgroundColor: roommate.avatarColor }}
                        aria-hidden="true"
                      >
                        {getInitials(roommate.name)}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[var(--text-primary)] truncate">
                        {space?.name ?? 'Espacio eliminado'}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)] truncate">
                        {roommate?.name ?? 'Compañero'} · {formatDateTime(item.completedAt)}
                      </p>
                    </div>
                  </div>

                  {item.note && (
                    <p className="text-sm text-[var(--text-primary)] bg-[var(--bg-canvas)] rounded-xl px-3 py-2">
                      {item.note}
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
