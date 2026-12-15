'use client';

import {
  CalendarClock,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { SpaceIcon } from '@/components/SpaceIcon';
import { formatDayTime, formatShortDateRange, getInitials } from '@/lib/format';
import type {
  CleaningCompletion,
  DashboardPayload,
  Space,
} from '@/types/domain';

interface TurnsTabProps {
  data: DashboardPayload;
  onOpenCamera: (space: Space) => void;
  onPreviewPhoto: (completion: CleaningCompletion) => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function TurnsTab({
  data,
  onOpenCamera,
  onPreviewPhoto,
  onRefresh,
  onNotify,
}: TurnsTabProps) {
  const [viewMode, setViewMode] = useState<'this' | 'next'>('this');
  const [assignMode, setAssignMode] = useState(false);
  const [busySpaceId, setBusySpaceId] = useState<string | null>(null);
  const [manualSpaceId, setManualSpaceId] = useState<string | null>(null);
  const [manualCleanerId, setManualCleanerId] = useState('');
  const [manualNote, setManualNote] = useState('');
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});

  const activeWeek = viewMode === 'this' ? data.thisWeek : data.nextWeek;

  const latestCompletionBySpace = useMemo(() => {
    const map = new Map<string, CleaningCompletion>();
    for (const item of data.completionsThisWeek) {
      if (!map.has(item.spaceId)) {
        map.set(item.spaceId, item);
      }
    }
    return map;
  }, [data.completionsThisWeek]);

  const myAssignmentsThisWeek = useMemo(
    () =>
      data.thisWeek.assignments.filter(
        (a) => a.roommate?.id === data.currentUser.id,
      ),
    [data.thisWeek.assignments, data.currentUser.id],
  );

  const completedSpacesCount = useMemo(() => {
    let count = 0;
    for (const a of data.thisWeek.assignments) {
      if (latestCompletionBySpace.has(a.space.id)) count += 1;
    }
    return count;
  }, [data.thisWeek.assignments, latestCompletionBySpace]);

  const totalSpaces = data.thisWeek.assignments.length;
  const progressPct = totalSpaces > 0 ? Math.round((completedSpacesCount / totalSpaces) * 100) : 0;

  const otherAssignments = useMemo(() => {
    if (viewMode === 'next') return activeWeek.assignments;
    const mineIds = new Set(myAssignmentsThisWeek.map((a) => a.space.id));
    return activeWeek.assignments.filter((a) => !mineIds.has(a.space.id));
  }, [activeWeek.assignments, myAssignmentsThisWeek, viewMode]);

  const hasManualOverrides = useMemo(
    () => activeWeek.assignments.some((a) => a.isManualOverride),
    [activeWeek.assignments],
  );

  function toggleStep(spaceId: string, idx: number) {
    const key = `${spaceId}:${idx}`;
    setCheckedSteps((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  async function handleAssignChange(spaceId: string, roommateId: string) {
    setBusySpaceId(spaceId);
    try {
      const res = await fetch('/api/assignments', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          weekKey: activeWeek.weekKey,
          spaceId,
          roommateId: roommateId === '' ? null : roommateId,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        onNotify(json.error || 'No se pudo asignar el turno.');
        return;
      }
      await onRefresh();
      onNotify('Asignación guardada');
    } finally {
      setBusySpaceId(null);
    }
  }

  async function handleRestoreAuto(spaceId?: string) {
    setBusySpaceId(spaceId ?? 'all');
    try {
      const res = await fetch('/api/assignments', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          weekKey: activeWeek.weekKey,
          ...(spaceId ? { spaceId } : {}),
        }),
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: string };
        onNotify(json.error || 'No se pudo restaurar.');
        return;
      }
      await onRefresh();
      onNotify(spaceId ? 'Espacio vuelto a rotación automática' : 'Semana restaurada a automático');
    } finally {
      setBusySpaceId(null);
    }
  }

  async function handleManualComplete(e: React.FormEvent, spaceId: string) {
    e.preventDefault();
    if (!manualCleanerId) return;
    setBusySpaceId(spaceId);
    try {
      const res = await fetch('/api/completions/manual', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          spaceId,
          roommateId: manualCleanerId,
          note: manualNote.trim(),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        onNotify(json.error || 'No se pudo registrar la limpieza.');
        return;
      }
      setManualSpaceId(null);
      setManualNote('');
      await onRefresh();
      onNotify('Limpieza registrada manualmente');
    } finally {
      setBusySpaceId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Cabecera semanal compacta */}
      <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
              Ciclo {formatShortDateRange(activeWeek.cycleStartDate, activeWeek.cycleEndDate)}
            </p>
            <p className="text-lg font-bold text-[var(--text-primary)] mt-0.5">
              {viewMode === 'this'
                ? `${completedSpacesCount} de ${totalSpaces} espacios limpios`
                : 'Reparto previsto para la próxima semana'}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--brand-primary-hover)] shrink-0">
            <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
            Rota en {data.daysUntilNextRotation}d
          </span>
        </div>

        {viewMode === 'this' && (
          <div
            className="h-2 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden"
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progreso de limpieza semanal"
          >
            <div
              className="h-full rounded-full bg-[var(--brand-primary)] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <div className="grid grid-cols-2 gap-2 flex-1 min-w-[220px]">
            <button
              type="button"
              aria-pressed={viewMode === 'this'}
              onClick={() => setViewMode('this')}
              className={`min-h-[44px] rounded-xl text-sm font-semibold transition-colors active:scale-[0.98] cursor-pointer ${
                viewMode === 'this'
                  ? 'bg-[var(--brand-primary)] text-white'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--border-subtle)]'
              }`}
            >
              Esta semana
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'next'}
              onClick={() => setViewMode('next')}
              className={`min-h-[44px] rounded-xl text-sm font-semibold transition-colors active:scale-[0.98] cursor-pointer ${
                viewMode === 'next'
                  ? 'bg-[var(--brand-primary)] text-white'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--border-subtle)]'
              }`}
            >
              Próxima semana
            </button>
          </div>

          {data.currentUser.isAdmin && (
            <button
              type="button"
              aria-pressed={assignMode}
              onClick={() => {
                setAssignMode((v) => !v);
                setManualSpaceId(null);
              }}
              className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors active:scale-[0.98] cursor-pointer ${
                assignMode
                  ? 'bg-[var(--text-primary)] text-white'
                  : 'border border-[var(--border-control)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              {assignMode ? 'Listo' : 'Gestionar'}
            </button>
          )}
        </div>
      </section>

      {/* Modo gestión de turnos y validaciones manuales (solo Admin) */}
      {assignMode && data.currentUser.isAdmin ? (
        <section aria-labelledby="assign-heading" className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <h2 id="assign-heading" className="text-sm font-bold uppercase tracking-wide text-[var(--text-secondary)]">
              Gestionar ({viewMode === 'this' ? 'esta semana' : 'próxima semana'})
            </h2>
            {hasManualOverrides && (
              <button
                type="button"
                disabled={busySpaceId === 'all'}
                onClick={() => handleRestoreAuto()}
                className="min-h-[44px] px-3 rounded-xl text-xs font-semibold text-[var(--brand-primary-hover)] bg-[var(--brand-soft)] hover:bg-[var(--border-subtle)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Todo automático
              </button>
            )}
          </div>

          <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)] overflow-hidden">
            {activeWeek.assignments.map(({ space, roommate, automaticRoommate, isManualOverride }) => {
              const completion =
                viewMode === 'this' ? latestCompletionBySpace.get(space.id) : undefined;
              const isManualOpen = manualSpaceId === space.id;

              return (
                <div key={space.id} className="p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-9 w-9 rounded-xl bg-[var(--bg-subtle)] text-[var(--brand-primary-hover)] flex items-center justify-center shrink-0">
                        <SpaceIcon iconKey={space.iconKey} className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-[var(--text-primary)] truncate">
                          {space.name}
                        </p>
                        {isManualOverride && (
                          <p className="text-xs text-[var(--text-secondary)] truncate">
                            Rotación automática: {automaticRoommate?.name ?? 'Sin asignar'}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isManualOverride && (
                        <button
                          type="button"
                          disabled={busySpaceId === space.id}
                          onClick={() => handleRestoreAuto(space.id)}
                          className="min-h-[44px] px-3 rounded-xl border border-[var(--border-control)] hover:bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
                        >
                          Auto
                        </button>
                      )}
                      {viewMode === 'this' && (
                        <button
                          type="button"
                          disabled={busySpaceId === space.id}
                          aria-expanded={isManualOpen}
                          onClick={() => {
                            if (isManualOpen) {
                              setManualSpaceId(null);
                            } else {
                              setManualSpaceId(space.id);
                              setManualCleanerId(roommate?.id ?? data.roommates[0]?.id ?? '');
                              setManualNote('');
                            }
                          }}
                          className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                            completion
                              ? 'bg-[var(--brand-soft)] text-[var(--brand-primary-hover)]'
                              : 'bg-[var(--bg-subtle)] hover:bg-[var(--border-subtle)] text-[var(--text-primary)]'
                          }`}
                        >
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          {completion ? 'Limpio' : 'Marcar limpio'}
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <label htmlFor={`assign-${space.id}`} className="sr-only">
                      Responsable de {space.name}
                    </label>
                    <select
                      id={`assign-${space.id}`}
                      disabled={busySpaceId === space.id}
                      value={roommate?.id ?? ''}
                      onChange={(e) => handleAssignChange(space.id, e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 text-base text-[var(--text-primary)]"
                    >
                      <option value="">Sin asignar esta semana</option>
                      {data.roommates.map((person) => (
                        <option key={person.id} value={person.id}>
                          {person.name}
                          {!person.inRotation ? ' (De viaje)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  {viewMode === 'this' && isManualOpen && (
                    <form
                      onSubmit={(e) => void handleManualComplete(e, space.id)}
                      className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-3 space-y-2.5"
                    >
                      <p className="text-xs font-semibold text-[var(--text-primary)]">
                        Registrar limpieza manual (sin foto)
                      </p>
                      <div>
                        <label
                          htmlFor={`manual-cleaner-${space.id}`}
                          className="block text-xs font-medium text-[var(--text-secondary)] mb-1"
                        >
                          ¿Quién lo limpió?
                        </label>
                        <select
                          id={`manual-cleaner-${space.id}`}
                          value={manualCleanerId}
                          onChange={(e) => setManualCleanerId(e.target.value)}
                          className="w-full min-h-[44px] rounded-xl border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 text-base text-[var(--text-primary)]"
                        >
                          {data.roommates.map((person) => (
                            <option key={person.id} value={person.id}>
                              {person.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label
                          htmlFor={`manual-note-${space.id}`}
                          className="block text-xs font-medium text-[var(--text-secondary)] mb-1"
                        >
                          Motivo o nota (opcional)
                        </label>
                        <input
                          id={`manual-note-${space.id}`}
                          type="text"
                          maxLength={240}
                          value={manualNote}
                          onChange={(e) => setManualNote(e.target.value)}
                          placeholder="Ej. Lo limpió pero no pudo subir foto"
                          className="w-full min-h-[44px] rounded-xl border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 text-base text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setManualSpaceId(null)}
                          className="min-h-[44px] rounded-xl border border-[var(--border-control)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          disabled={busySpaceId === space.id || !manualCleanerId}
                          className="min-h-[44px] rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Check className="h-4 w-4" aria-hidden="true" />
                          Confirmar
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        <>
          {/* Bloque destacado: Tu turno esta semana */}
          {viewMode === 'this' && (
            <section aria-labelledby="my-turn-heading" className="space-y-3">
              <h2 id="my-turn-heading" className="text-sm font-bold uppercase tracking-wide text-[var(--text-secondary)] px-1">
                Tu turno esta semana
              </h2>

              {myAssignmentsThisWeek.length === 0 ? (
                <div className="rounded-2xl bg-[var(--brand-soft)] border border-[var(--brand-primary)]/20 p-4 flex items-center gap-3 text-[var(--brand-primary-hover)]">
                  <Sparkles className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <p className="text-sm font-medium">
                    {data.currentUser.inRotation
                      ? 'Esta semana descansas. Puedes echar una mano en cualquier espacio si hace falta.'
                      : 'Estás marcado de viaje esta semana. No tienes turnos asignados.'}
                  </p>
                </div>
              ) : (
                myAssignmentsThisWeek.map(({ space, isManualOverride }) => {
                  const completion = latestCompletionBySpace.get(space.id);
                  return (
                    <article
                      key={space.id}
                      className="rounded-2xl bg-[var(--bg-surface)] border-2 border-[var(--brand-primary)]/35 p-4 space-y-3.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="h-11 w-11 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-primary-hover)] flex items-center justify-center shrink-0">
                            <SpaceIcon iconKey={space.iconKey} className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-base font-bold text-[var(--text-primary)]">
                                {space.name}
                              </h3>
                              {isManualOverride && (
                                <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-semibold text-[var(--text-secondary)]">
                                  Manual
                                </span>
                              )}
                            </div>
                            {space.description && (
                              <p className="text-sm text-[var(--text-secondary)]">
                                {space.description}
                              </p>
                            )}
                          </div>
                        </div>

                        {completion ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--brand-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--brand-primary-hover)] shrink-0">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Limpio
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-urgent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-urgent-ink)] shrink-0">
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            Pendiente
                          </span>
                        )}
                      </div>

                      {!completion && space.checklist.length > 0 && (
                        <ul className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                          {space.checklist.map((step, idx) => {
                            const checked = Boolean(checkedSteps[`${space.id}:${idx}`]);
                            return (
                              <li key={idx}>
                                <label className="flex items-center gap-3 min-h-[44px] cursor-pointer text-sm text-[var(--text-primary)]">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleStep(space.id, idx)}
                                    className="h-5 w-5 accent-[var(--brand-primary)] rounded cursor-pointer shrink-0"
                                  />
                                  <span className={checked ? 'line-through text-[var(--text-secondary)]' : ''}>
                                    {step}
                                  </span>
                                </label>
                              </li>
                            );
                          })}
                        </ul>
                      )}

                      {completion ? (
                        <div className="flex items-center gap-3 pt-1">
                          {(completion.photoUrls?.length || 0) > 0 ? (
                            <button
                              type="button"
                              onClick={() => onPreviewPhoto(completion)}
                              className="flex-1 min-h-[44px] rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--border-subtle)] active:scale-[0.98] text-[var(--text-primary)] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                            >
                              <Eye className="h-4 w-4" aria-hidden="true" />
                              {completion.photoUrls.length > 1
                                ? `Ver ${completion.photoUrls.length} fotos`
                                : `Ver foto (${formatDayTime(completion.completedAt)})`}
                            </button>
                          ) : (
                            <span className="flex-1 min-h-[44px] px-3 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-primary-hover)] font-semibold text-sm inline-flex items-center justify-center gap-2">
                              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                              Validado por admin ({formatDayTime(completion.completedAt)})
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenCamera(space)}
                            className="min-h-[44px] px-4 rounded-xl border border-[var(--border-control)] hover:bg-[var(--bg-subtle)] active:scale-[0.98] text-[var(--text-primary)] font-semibold text-sm inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Camera className="h-4 w-4" aria-hidden="true" />
                            Subir foto
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenCamera(space)}
                          className="w-full min-h-[48px] rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] active:scale-[0.99] text-white font-semibold text-base inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
                        >
                          <Camera className="h-5 w-5" aria-hidden="true" />
                          Hacer foto con cámara
                        </button>
                      )}
                    </article>
                  );
                })
              )}
            </section>
          )}

          {/* Resto de espacios / Reparto próxima semana */}
          {otherAssignments.length > 0 && (
            <section aria-labelledby="all-spaces-heading" className="space-y-2.5">
              <h2 id="all-spaces-heading" className="text-sm font-bold uppercase tracking-wide text-[var(--text-secondary)] px-1">
                {viewMode === 'this' ? 'Resto de espacios' : 'Reparto de la próxima semana'}
              </h2>

              <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)] overflow-hidden">
                {otherAssignments.map(({ space, roommate, isManualOverride }) => {
                  const completion =
                    viewMode === 'this' ? latestCompletionBySpace.get(space.id) : undefined;
                  const isMine = roommate?.id === data.currentUser.id;

                  return (
                    <div key={space.id} className="p-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-10 w-10 rounded-xl bg-[var(--bg-subtle)] text-[var(--brand-primary-hover)] flex items-center justify-center shrink-0">
                          <SpaceIcon iconKey={space.iconKey} className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="font-semibold text-sm text-[var(--text-primary)] truncate">
                              {space.name}
                            </p>
                            {isManualOverride && (
                              <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                                Manual
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            {roommate ? (
                              <>
                                <span
                                  className="h-6 w-6 rounded-full text-white text-xs font-bold inline-flex items-center justify-center shrink-0"
                                  style={{ backgroundColor: roommate.avatarColor }}
                                  aria-hidden="true"
                                >
                                  {getInitials(roommate.name)}
                                </span>
                                <span className="text-xs text-[var(--text-secondary)] truncate">
                                  {isMine ? `${roommate.name} (Tú)` : roommate.name}
                                </span>
                              </>
                            ) : (
                              <span className="text-xs text-[var(--text-secondary)]">Sin asignar</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {viewMode === 'this' ? (
                        completion ? (
                          (completion.photoUrls?.length || 0) > 0 ? (
                            <button
                              type="button"
                              onClick={() => onPreviewPhoto(completion)}
                              className="min-h-[44px] px-3 rounded-xl bg-[var(--brand-soft)] hover:bg-[var(--brand-soft)]/80 active:scale-[0.98] text-[var(--brand-primary-hover)] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                            >
                              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                              Ver prueba
                            </button>
                          ) : (
                            <span className="min-h-[44px] px-3 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-primary-hover)] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0">
                              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                              Validado admin
                            </span>
                          )
                        ) : (
                          <button
                            type="button"
                            onClick={() => onOpenCamera(space)}
                            className="min-h-[44px] px-3 rounded-xl border border-[var(--border-control)] hover:bg-[var(--bg-subtle)] active:scale-[0.98] text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                          >
                            <Camera className="h-4 w-4" aria-hidden="true" />
                            Limpiar
                          </button>
                        )
                      ) : (
                        <span className="text-xs font-medium text-[var(--text-secondary)] shrink-0">
                          Programado
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {(activeWeek.restingRoommates.length > 0 || activeWeek.pausedRoommates.length > 0) && (
            <div className="space-y-1 px-1">
              {activeWeek.restingRoommates.length > 0 && (
                <p className="text-xs text-[var(--text-secondary)]">
                  Semana libre:{' '}
                  <span className="font-semibold text-[var(--text-primary)]">
                    {activeWeek.restingRoommates.map((r) => r.name).join(', ')}
                  </span>
                </p>
              )}
              {activeWeek.pausedRoommates.length > 0 && (
                <p className="text-xs text-[var(--text-secondary)]">
                  De viaje:{' '}
                  <span className="font-semibold text-[var(--text-primary)]">
                    {activeWeek.pausedRoommates.map((r) => r.name).join(', ')}
                  </span>
                </p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
