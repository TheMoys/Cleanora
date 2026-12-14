'use client';

import {
  ChevronDown,
  FastForward,
  KeyRound,
  LogOut,
  Plus,
  Smartphone,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useState } from 'react';
import { SPACE_ICON_OPTIONS, SpaceIcon } from '@/components/SpaceIcon';
import { getInitials } from '@/lib/format';
import { WEEKDAY_LABELS } from '@/lib/rotation';
import type { DashboardPayload, SpaceIconKey } from '@/types/domain';

interface SettingsTabProps {
  data: DashboardPayload;
  onRefresh: () => Promise<void>;
  onLogout: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function SettingsTab({
  data,
  onRefresh,
  onLogout,
  onNotify,
}: SettingsTabProps) {
  const [newRoommateName, setNewRoommateName] = useState('');
  const [newSpaceName, setNewSpaceName] = useState('');
  const [newSpaceDesc, setNewSpaceDesc] = useState('');
  const [newSpaceIcon, setNewSpaceIcon] = useState<SpaceIconKey>('sparkles');
  const [newSpaceChecklist, setNewSpaceChecklist] = useState('');

  const [showAddSpace, setShowAddSpace] = useState(false);
  const [showChangePin, setShowChangePin] = useState(false);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  const [householdName, setHouseholdName] = useState(data.household.name);
  const [rotationDay, setRotationDay] = useState(data.household.rotationDay);
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleAddRoommate(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newRoommateName.trim();
    if (trimmed.length < 2) return;
    setBusy(true);
    try {
      const res = await fetch('/api/roommates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        onNotify(json.error || 'No se pudo añadir.');
        return;
      }
      setNewRoommateName('');
      await onRefresh();
      onNotify(`${trimmed} añadido al piso`);
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveRoommate(id: string, name: string) {
    const key = `r:${id}`;
    if (confirmDeleteKey !== key) {
      setConfirmDeleteKey(key);
      return;
    }
    setConfirmDeleteKey(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/roommates/${id}`, { method: 'DELETE' });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        onNotify(json.error || 'No se pudo quitar.');
        return;
      }
      await onRefresh();
      onNotify(`${name} eliminado del reparto`);
    } finally {
      setBusy(false);
    }
  }

  async function handleAddSpace(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newSpaceName.trim();
    if (trimmed.length < 2) return;
    setBusy(true);
    try {
      const checklist = newSpaceChecklist
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

      const res = await fetch('/api/spaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmed,
          description: newSpaceDesc.trim(),
          iconKey: newSpaceIcon,
          checklist,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        onNotify(json.error || 'No se pudo crear el espacio.');
        return;
      }
      setNewSpaceName('');
      setNewSpaceDesc('');
      setNewSpaceChecklist('');
      setShowAddSpace(false);
      await onRefresh();
      onNotify(`Espacio añadido: ${trimmed}`);
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveSpace(id: string, name: string) {
    const key = `s:${id}`;
    if (confirmDeleteKey !== key) {
      setConfirmDeleteKey(key);
      return;
    }
    setConfirmDeleteKey(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/spaces/${id}`, { method: 'DELETE' });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        onNotify(json.error || 'No se pudo eliminar el espacio.');
        return;
      }
      await onRefresh();
      onNotify(`Espacio eliminado: ${name}`);
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveHousehold(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/household', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: householdName.trim(),
          rotationDay,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        onNotify(json.error || 'No se pudo guardar.');
        return;
      }
      await onRefresh();
      onNotify('Ajustes del piso guardados');
    } finally {
      setBusy(false);
    }
  }

  async function handleAdvanceRotation() {
    setBusy(true);
    try {
      const res = await fetch('/api/household', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rotationDelta: 1 }),
      });
      if (res.ok) {
        await onRefresh();
        onNotify('Rotación avanzada un turno');
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleChangePin(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/household', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPin, newPin }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        onNotify(json.error || 'No se pudo cambiar el PIN.');
        return;
      }
      setCurrentPin('');
      setNewPin('');
      setShowChangePin(false);
      onNotify('PIN del piso actualizado');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5 md:space-y-0 md:grid md:grid-cols-2 md:gap-5 md:items-start">
      <div className="space-y-5">
        {/* Compañeros */}
        <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3.5">
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            Compañeros ({data.roommates.length})
          </h2>

          <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-xl overflow-hidden">
            {data.roommates.map((person) => {
              const isCurrent = person.id === data.currentUser.id;
              const isConfirming = confirmDeleteKey === `r:${person.id}`;
              return (
                <div key={person.id} className="px-3 py-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-8 w-8 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                      style={{ backgroundColor: person.avatarColor }}
                      aria-hidden="true"
                    >
                      {getInitials(person.name)}
                    </span>
                    <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
                      {person.name} {isCurrent ? '(Tú)' : ''}
                    </span>
                  </div>
                  {!isCurrent && data.roommates.length > 1 && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRemoveRoommate(person.id, person.name)}
                      aria-label={
                        isConfirming
                          ? `Confirmar eliminar a ${person.name}`
                          : `Quitar a ${person.name}`
                      }
                      className={`min-h-[44px] px-2.5 rounded-lg flex items-center justify-center gap-1 text-xs font-semibold transition-colors active:scale-[0.98] cursor-pointer ${
                        isConfirming
                          ? 'bg-[var(--danger)] text-white'
                          : 'min-w-[44px] hover:bg-[var(--danger-soft)] text-[var(--text-secondary)] hover:text-[var(--danger)]'
                      }`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      {isConfirming && <span>Quitar</span>}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <form onSubmit={handleAddRoommate} className="flex gap-2">
            <label htmlFor="new-roommate" className="sr-only">
              Nombre del nuevo compañero
            </label>
            <input
              id="new-roommate"
              type="text"
              value={newRoommateName}
              onChange={(e) => setNewRoommateName(e.target.value)}
              maxLength={35}
              placeholder="Añadir compañero..."
              className="flex-1 min-h-[44px] rounded-xl border border-[var(--border-control)] px-3.5 text-base text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
            />
            <button
              type="submit"
              disabled={busy || newRoommateName.trim().length < 2}
              className="min-h-[44px] px-4 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] active:scale-[0.98] text-white text-sm font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer disabled:opacity-50"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Añadir
            </button>
          </form>
        </section>

        {/* Espacios comunes */}
        <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3.5">
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            Espacios comunes ({data.spaces.length})
          </h2>

          <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-xl overflow-hidden">
            {data.spaces.map((space) => {
              const isConfirming = confirmDeleteKey === `s:${space.id}`;
              return (
                <div key={space.id} className="px-3 py-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="h-8 w-8 rounded-lg bg-[var(--bg-subtle)] text-[var(--brand-primary-hover)] flex items-center justify-center shrink-0">
                      <SpaceIcon iconKey={space.iconKey} className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {space.name}
                      </p>
                      {space.description && (
                        <p className="text-xs text-[var(--text-secondary)] truncate">
                          {space.description}
                        </p>
                      )}
                    </div>
                  </div>
                  {data.spaces.length > 1 && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRemoveSpace(space.id, space.name)}
                      aria-label={
                        isConfirming
                          ? `Confirmar eliminar espacio ${space.name}`
                          : `Eliminar espacio ${space.name}`
                      }
                      className={`min-h-[44px] px-2.5 rounded-lg flex items-center justify-center gap-1 text-xs font-semibold transition-colors active:scale-[0.98] cursor-pointer ${
                        isConfirming
                          ? 'bg-[var(--danger)] text-white'
                          : 'min-w-[44px] hover:bg-[var(--danger-soft)] text-[var(--text-secondary)] hover:text-[var(--danger)]'
                      }`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      {isConfirming && <span>Borrar</span>}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowAddSpace((v) => !v)}
            aria-expanded={showAddSpace}
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--border-subtle)] active:scale-[0.98] text-[var(--brand-primary-hover)] font-semibold text-sm flex items-center justify-between transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Añadir espacio común
            </span>
            <ChevronDown
              className={`h-4 w-4 transition-transform ${showAddSpace ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>

          {showAddSpace && (
            <form onSubmit={handleAddSpace} className="space-y-2.5 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label htmlFor="new-space-name" className="sr-only">
                    Nombre del espacio
                  </label>
                  <input
                    id="new-space-name"
                    type="text"
                    value={newSpaceName}
                    onChange={(e) => setNewSpaceName(e.target.value)}
                    maxLength={45}
                    placeholder="Nombre (ej. Terraza)"
                    className="w-full min-h-[44px] rounded-xl border border-[var(--border-control)] px-3.5 text-base text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
                  />
                </div>
                <div>
                  <label htmlFor="new-space-icon" className="sr-only">
                    Icono del espacio
                  </label>
                  <select
                    id="new-space-icon"
                    value={newSpaceIcon}
                    onChange={(e) => setNewSpaceIcon(e.target.value as SpaceIconKey)}
                    className="w-full min-h-[44px] rounded-xl border border-[var(--border-control)] px-3 text-base text-[var(--text-primary)] bg-[var(--bg-surface)]"
                  >
                    {SPACE_ICON_OPTIONS.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="new-space-desc" className="sr-only">
                  Descripción breve
                </label>
                <input
                  id="new-space-desc"
                  type="text"
                  value={newSpaceDesc}
                  onChange={(e) => setNewSpaceDesc(e.target.value)}
                  maxLength={100}
                  placeholder="Qué incluye (ej. Barrer hojas y limpiar mesa)"
                  className="w-full min-h-[44px] rounded-xl border border-[var(--border-control)] px-3.5 text-base text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
                />
              </div>

              <div>
                <label htmlFor="new-space-checklist" className="sr-only">
                  Tareas del espacio (una por línea)
                </label>
                <textarea
                  id="new-space-checklist"
                  rows={2}
                  value={newSpaceChecklist}
                  onChange={(e) => setNewSpaceChecklist(e.target.value)}
                  placeholder="Pasos opcionales (uno por línea)"
                  className="w-full rounded-xl border border-[var(--border-control)] px-3.5 py-2 text-base text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
                />
              </div>

              <button
                type="submit"
                disabled={busy || newSpaceName.trim().length < 2}
                className="w-full min-h-[44px] rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] active:scale-[0.98] text-white font-semibold text-sm inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Guardar espacio
              </button>
            </form>
          )}
        </section>
      </div>

      <div className="space-y-5">
        {/* Rotación y ajustes */}
        <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-4">
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            Rotación y ajustes del piso
          </h2>

          <form onSubmit={handleSaveHousehold} className="space-y-3">
            <div>
              <label
                htmlFor="household-name-input"
                className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
              >
                Nombre del piso
              </label>
              <input
                id="household-name-input"
                type="text"
                value={householdName}
                onChange={(e) => setHouseholdName(e.target.value)}
                maxLength={50}
                className="w-full min-h-[44px] rounded-xl border border-[var(--border-control)] px-3.5 text-base text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label
                htmlFor="rotation-day-select"
                className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
              >
                Día en que rotan los turnos
              </label>
              <select
                id="rotation-day-select"
                value={rotationDay}
                onChange={(e) => setRotationDay(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-[var(--border-control)] px-3 text-base text-[var(--text-primary)] bg-[var(--bg-surface)]"
              >
                {Object.entries(WEEKDAY_LABELS).map(([num, label]) => (
                  <option key={num} value={num}>
                    Cada {label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[44px] rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] active:scale-[0.98] text-white font-semibold text-sm transition-colors cursor-pointer disabled:opacity-50"
            >
              Guardar ajustes
            </button>
          </form>

          <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={handleAdvanceRotation}
              className="w-full min-h-[44px] rounded-xl border border-[var(--border-control)] hover:bg-[var(--bg-subtle)] active:scale-[0.98] text-[var(--text-primary)] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <FastForward className="h-4 w-4" aria-hidden="true" />
              Adelantar rotación 1 semana
            </button>

            <button
              type="button"
              onClick={() => setShowChangePin((v) => !v)}
              aria-expanded={showChangePin}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] active:scale-[0.98] text-[var(--text-primary)] font-semibold text-sm flex items-center justify-between transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
                Cambiar PIN del piso
              </span>
              <ChevronDown
                className={`h-4 w-4 transition-transform ${showChangePin ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {showChangePin && (
              <form onSubmit={handleChangePin} className="pt-1">
                <fieldset className="space-y-2.5">
                  <legend className="text-xs font-medium text-[var(--text-secondary)]">
                    Entre 4 y 8 dígitos numéricos
                  </legend>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="current-pin" className="sr-only">
                        PIN actual
                      </label>
                      <input
                        id="current-pin"
                        type="password"
                        inputMode="numeric"
                        value={currentPin}
                        onChange={(e) => setCurrentPin(e.target.value)}
                        placeholder="PIN actual"
                        className="w-full min-h-[44px] rounded-xl border border-[var(--border-control)] px-3 text-base placeholder:text-[var(--text-secondary)]"
                      />
                    </div>
                    <div>
                      <label htmlFor="new-pin" className="sr-only">
                        Nuevo PIN
                      </label>
                      <input
                        id="new-pin"
                        type="password"
                        inputMode="numeric"
                        value={newPin}
                        onChange={(e) => setNewPin(e.target.value)}
                        placeholder="Nuevo PIN"
                        className="w-full min-h-[44px] rounded-xl border border-[var(--border-control)] px-3 text-base placeholder:text-[var(--text-secondary)]"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={busy || !currentPin || !newPin}
                    className="w-full min-h-[44px] rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--border-subtle)] active:scale-[0.98] text-[var(--text-primary)] font-semibold text-sm transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Actualizar PIN
                  </button>
                </fieldset>
              </form>
            )}
          </div>
        </section>

        {/* Guía instalar PWA */}
        <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-2">
          <h2 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
            Instalar en iPhone y Android
          </h2>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            • <strong>iOS (Safari):</strong> Pulsa <em>Compartir</em> →{' '}
            <em>Añadir a pantalla de inicio</em>.
          </p>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            • <strong>Android (Chrome):</strong> Pulsa el menú (⋮) →{' '}
            <em>Instalar aplicación</em>.
          </p>
        </section>

        {/* Cambiar usuario */}
        <button
          type="button"
          onClick={onLogout}
          className="w-full min-h-[48px] rounded-2xl border border-[var(--border-control)] bg-[var(--bg-surface)] hover:bg-[var(--danger-soft)] active:scale-[0.98] text-[var(--danger)] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Cambiar de compañero
        </button>
      </div>
    </div>
  );
}
