'use client';

import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  Copy,
  FastForward,
  KeyRound,
  Link2,
  LogOut,
  Pencil,
  Plane,
  Plus,
  Rewind,
  Shield,
  Smartphone,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { SPACE_ICON_OPTIONS, SpaceIcon } from '@/components/SpaceIcon';
import { getInitials } from '@/lib/format';
import { WEEKDAY_LABELS } from '@/lib/rotation';
import type { DashboardPayload, Space, SpaceIconKey } from '@/types/domain';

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

  const [editingSpaceId, setEditingSpaceId] = useState<string | null>(null);
  const [editSpaceName, setEditSpaceName] = useState('');
  const [editSpaceDesc, setEditSpaceDesc] = useState('');
  const [editSpaceIcon, setEditSpaceIcon] = useState<SpaceIconKey>('sparkles');
  const [editSpaceChecklist, setEditSpaceChecklist] = useState('');

  const [showAddSpace, setShowAddSpace] = useState(false);
  const [showChangePin, setShowChangePin] = useState(false);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  const [householdName, setHouseholdName] = useState(data.household.name);
  const [rotationDay, setRotationDay] = useState(data.household.rotationDay);
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [busy, setBusy] = useState(false);

  const isAdmin = data.currentUser.isAdmin;
  const adminNames = data.roommates.filter((r) => r.isAdmin).map((r) => r.name);

  function startEditSpace(space: Space) {
    if (editingSpaceId === space.id) {
      setEditingSpaceId(null);
      return;
    }
    setEditingSpaceId(space.id);
    setEditSpaceName(space.name);
    setEditSpaceDesc(space.description);
    setEditSpaceIcon(space.iconKey);
    setEditSpaceChecklist(space.checklist.join('\n'));
  }

  async function handleSaveSpaceEdit(e: React.FormEvent, spaceId: string) {
    e.preventDefault();
    const trimmed = editSpaceName.trim();
    if (trimmed.length < 2) return;
    setBusy(true);
    try {
      const checklist = editSpaceChecklist
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

      const res = await fetch(`/api/spaces/${spaceId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmed,
          description: editSpaceDesc.trim(),
          iconKey: editSpaceIcon,
          checklist,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        onNotify(json.error || 'No se pudo actualizar el espacio.');
        return;
      }
      setEditingSpaceId(null);
      await onRefresh();
      onNotify(`Espacio actualizado: ${trimmed}`);
    } finally {
      setBusy(false);
    }
  }

  async function handleMoveSpace(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= data.spaces.length) return;
    const ordered = data.spaces.map((s) => s.id);
    const [moved] = ordered.splice(index, 1);
    ordered.splice(target, 0, moved);

    setBusy(true);
    try {
      const res = await fetch('/api/spaces/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderedIds: ordered }),
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: string };
        onNotify(json.error || 'No se pudo cambiar el orden.');
        return;
      }
      await onRefresh();
      onNotify('Orden de espacios actualizado');
    } finally {
      setBusy(false);
    }
  }

  async function handleMoveRoommate(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= data.roommates.length) return;
    const ordered = data.roommates.map((r) => r.id);
    const [moved] = ordered.splice(index, 1);
    ordered.splice(target, 0, moved);

    setBusy(true);
    try {
      const res = await fetch('/api/roommates/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderedIds: ordered }),
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: string };
        onNotify(json.error || 'No se pudo cambiar el orden.');
        return;
      }
      await onRefresh();
      onNotify('Orden de compañeros actualizado');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleInRotation(id: string, name: string, nextValue: boolean) {
    setBusy(true);
    try {
      const res = await fetch(`/api/roommates/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inRotation: nextValue }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        onNotify(json.error || 'No se pudo actualizar.');
        return;
      }
      await onRefresh();
      onNotify(nextValue ? `${name} vuelve a la rotación` : `${name} marcado de viaje`);
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleAdmin(id: string, name: string, nextAdmin: boolean) {
    setBusy(true);
    try {
      const res = await fetch(`/api/roommates/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isAdmin: nextAdmin }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        onNotify(json.error || 'No se pudo cambiar el rol.');
        return;
      }
      await onRefresh();
      onNotify(nextAdmin ? `${name} ahora es admin` : `${name} ya no es admin`);
    } finally {
      setBusy(false);
    }
  }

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

  async function handleShiftRotation(delta: -1 | 1) {
    setBusy(true);
    try {
      const res = await fetch('/api/household', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rotationDelta: delta }),
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: string };
        onNotify(json.error || 'No se pudo ajustar la rotación.');
        return;
      }
      await onRefresh();
      onNotify(delta > 0 ? 'Rotación adelantada 1 semana' : 'Rotación retrocedida 1 semana');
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

  async function copyToClipboard(text: string, successMessage: string) {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(successMessage);
    } catch {
      onNotify('No se pudo copiar automáticamente.');
    }
  }

  const inviteCard = (
    <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-[var(--text-primary)]">
          Invitar al piso
        </h2>
        <span className="rounded-lg bg-[var(--brand-soft)] px-2.5 py-1 text-sm font-bold tracking-widest text-[var(--brand-primary-hover)] select-all">
          {data.household.inviteCode}
        </span>
      </div>
      <p className="text-xs text-[var(--text-secondary)]">
        Comparte este enlace o código con tus compañeros para que entren directo a{' '}
        <strong>{data.household.name}</strong>.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() =>
            void copyToClipboard(
              `${window.location.origin}/?piso=${data.household.inviteCode}`,
              'Enlace del piso copiado',
            )
          }
          className="min-h-[44px] rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Link2 className="h-4 w-4" aria-hidden="true" />
          Copiar enlace
        </button>
        <button
          type="button"
          onClick={() =>
            void copyToClipboard(data.household.inviteCode, 'Código del piso copiado')
          }
          className="min-h-[44px] rounded-xl border border-[var(--border-control)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Copy className="h-4 w-4" aria-hidden="true" />
          Copiar código
        </button>
      </div>
    </section>
  );

  if (!isAdmin) {
    return (
      <div className="space-y-5 max-w-lg mx-auto">
        {inviteCard}

        <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-2.5">
          <div className="flex items-center gap-2.5 text-[var(--brand-primary-hover)]">
            <Shield className="h-5 w-5" aria-hidden="true" />
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Configuración gestionada por el admin
            </h2>
          </div>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            Solo el administrador ({adminNames.join(', ') || 'del piso'}) puede editar espacios,
            cambiar el orden de rotación o reasignar turnos.
          </p>
        </section>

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

        <button
          type="button"
          onClick={onLogout}
          className="w-full min-h-[48px] rounded-2xl border border-[var(--border-control)] bg-[var(--bg-surface)] hover:bg-[var(--danger-soft)] active:scale-[0.98] text-[var(--danger)] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Cambiar de compañero
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5 md:space-y-0 md:grid md:grid-cols-2 md:gap-5 md:items-start">
      <div className="space-y-5">
        {/* Compañeros (orden, viajes y rol admin) */}
        <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Compañeros ({data.roommates.length})
            </h2>
            <span className="text-xs text-[var(--text-secondary)]">Orden de rotación</span>
          </div>

          <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-xl overflow-hidden">
            {data.roommates.map((person, index) => {
              const isCurrent = person.id === data.currentUser.id;
              const isConfirming = confirmDeleteKey === `r:${person.id}`;
              return (
                <div key={person.id} className="p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-xs font-bold text-[var(--text-secondary)] tabular-nums w-4 shrink-0">
                        {index + 1}.
                      </span>
                      <span
                        className="h-8 w-8 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                        style={{ backgroundColor: person.avatarColor }}
                        aria-hidden="true"
                      >
                        {getInitials(person.name)}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                          {person.name} {isCurrent ? '(Tú)' : ''}
                        </p>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {person.isAdmin && (
                            <span className="rounded-full bg-[var(--brand-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--brand-primary-hover)]">
                              Admin
                            </span>
                          )}
                          {!person.inRotation && (
                            <span className="rounded-full bg-[var(--accent-urgent-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--accent-urgent-ink)]">
                              De viaje
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={busy || index === 0}
                        onClick={() => handleMoveRoommate(index, -1)}
                        aria-label={`Subir a ${person.name} en el orden`}
                        className="min-h-[44px] min-w-[44px] rounded-lg hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] disabled:opacity-30 flex items-center justify-center cursor-pointer"
                      >
                        <ArrowUp className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={busy || index === data.roommates.length - 1}
                        onClick={() => handleMoveRoommate(index, 1)}
                        aria-label={`Bajar a ${person.name} en el orden`}
                        className="min-h-[44px] min-w-[44px] rounded-lg hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] disabled:opacity-30 flex items-center justify-center cursor-pointer"
                      >
                        <ArrowDown className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      disabled={busy}
                      aria-pressed={!person.inRotation}
                      onClick={() =>
                        handleToggleInRotation(person.id, person.name, !person.inRotation)
                      }
                      className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        !person.inRotation
                          ? 'bg-[var(--accent-urgent-soft)] text-[var(--accent-urgent-ink)]'
                          : 'bg-[var(--bg-canvas)] border border-[var(--border-control)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                      }`}
                    >
                      <Plane className="h-3.5 w-3.5" aria-hidden="true" />
                      {person.inRotation ? 'Marcar viaje' : 'Volver a turnos'}
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      aria-pressed={person.isAdmin}
                      onClick={() => handleToggleAdmin(person.id, person.name, !person.isAdmin)}
                      className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        person.isAdmin
                          ? 'bg-[var(--brand-soft)] text-[var(--brand-primary-hover)]'
                          : 'bg-[var(--bg-canvas)] border border-[var(--border-control)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                      }`}
                    >
                      <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                      {person.isAdmin ? 'Admin activo' : 'Hacer admin'}
                    </button>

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
                        className={`min-h-[44px] px-2.5 rounded-xl flex items-center justify-center gap-1 text-xs font-semibold transition-colors active:scale-[0.98] cursor-pointer ml-auto ${
                          isConfirming
                            ? 'bg-[var(--danger)] text-white'
                            : 'min-w-[44px] border border-[var(--border-control)] hover:bg-[var(--danger-soft)] text-[var(--text-secondary)] hover:text-[var(--danger)]'
                        }`}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        {isConfirming && <span>Quitar</span>}
                      </button>
                    )}
                  </div>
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

        {/* Espacios comunes (editar + reordenar + añadir) */}
        <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3.5">
          <div>
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Espacios comunes ({data.spaces.length})
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5 truncate">
              Orden: {data.spaces.map((s, i) => `${i + 1}. ${s.name}`).join(' → ')}
            </p>
          </div>

          <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-xl overflow-hidden">
            {data.spaces.map((space, index) => {
              const isConfirming = confirmDeleteKey === `s:${space.id}`;
              const isEditing = editingSpaceId === space.id;
              return (
                <div key={space.id} className="p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-xs font-bold text-[var(--text-secondary)] tabular-nums w-4 shrink-0">
                        {index + 1}.
                      </span>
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

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={busy || index === 0}
                        onClick={() => handleMoveSpace(index, -1)}
                        aria-label={`Subir ${space.name} en el orden`}
                        className="min-h-[44px] min-w-[44px] rounded-lg hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] disabled:opacity-30 flex items-center justify-center cursor-pointer"
                      >
                        <ArrowUp className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={busy || index === data.spaces.length - 1}
                        onClick={() => handleMoveSpace(index, 1)}
                        aria-label={`Bajar ${space.name} en el orden`}
                        className="min-h-[44px] min-w-[44px] rounded-lg hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] disabled:opacity-30 flex items-center justify-center cursor-pointer"
                      >
                        <ArrowDown className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => startEditSpace(space)}
                        aria-expanded={isEditing}
                        aria-label={`Editar ${space.name}`}
                        className={`min-h-[44px] min-w-[44px] rounded-lg flex items-center justify-center cursor-pointer ${
                          isEditing
                            ? 'bg-[var(--brand-soft)] text-[var(--brand-primary-hover)]'
                            : 'hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                        }`}
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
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
                  </div>

                  {isEditing && (
                    <form
                      onSubmit={(e) => handleSaveSpaceEdit(e, space.id)}
                      className="pt-2 border-t border-[var(--border-subtle)] space-y-2.5"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label htmlFor={`edit-space-name-${space.id}`} className="sr-only">
                            Nombre del espacio
                          </label>
                          <input
                            id={`edit-space-name-${space.id}`}
                            type="text"
                            value={editSpaceName}
                            onChange={(e) => setEditSpaceName(e.target.value)}
                            maxLength={45}
                            placeholder="Nombre del espacio"
                            className="w-full min-h-[44px] rounded-xl border border-[var(--border-control)] px-3.5 text-base text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
                          />
                        </div>
                        <div>
                          <label htmlFor={`edit-space-icon-${space.id}`} className="sr-only">
                            Icono del espacio
                          </label>
                          <select
                            id={`edit-space-icon-${space.id}`}
                            value={editSpaceIcon}
                            onChange={(e) => setEditSpaceIcon(e.target.value as SpaceIconKey)}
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
                        <label htmlFor={`edit-space-desc-${space.id}`} className="sr-only">
                          Descripción del espacio
                        </label>
                        <input
                          id={`edit-space-desc-${space.id}`}
                          type="text"
                          value={editSpaceDesc}
                          onChange={(e) => setEditSpaceDesc(e.target.value)}
                          maxLength={100}
                          placeholder="Descripción breve"
                          className="w-full min-h-[44px] rounded-xl border border-[var(--border-control)] px-3.5 text-base text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
                        />
                      </div>

                      <div>
                        <label htmlFor={`edit-space-checklist-${space.id}`} className="sr-only">
                          Pasos del checklist (uno por línea)
                        </label>
                        <textarea
                          id={`edit-space-checklist-${space.id}`}
                          rows={3}
                          value={editSpaceChecklist}
                          onChange={(e) => setEditSpaceChecklist(e.target.value)}
                          placeholder="Pasos del checklist (uno por línea)"
                          className="w-full rounded-xl border border-[var(--border-control)] px-3.5 py-2 text-base text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingSpaceId(null)}
                          className="min-h-[44px] rounded-xl border border-[var(--border-control)] hover:bg-[var(--bg-subtle)] text-sm font-semibold text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          disabled={busy || editSpaceName.trim().length < 2}
                          className="min-h-[44px] rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Check className="h-4 w-4" aria-hidden="true" />
                          Guardar
                        </button>
                      </div>
                    </form>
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
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleShiftRotation(-1)}
                className="min-h-[44px] rounded-xl border border-[var(--border-control)] hover:bg-[var(--bg-subtle)] active:scale-[0.98] text-[var(--text-primary)] font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Rewind className="h-4 w-4" aria-hidden="true" />
                Retroceder 1 sem.
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleShiftRotation(1)}
                className="min-h-[44px] rounded-xl border border-[var(--border-control)] hover:bg-[var(--bg-subtle)] active:scale-[0.98] text-[var(--text-primary)] font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <FastForward className="h-4 w-4" aria-hidden="true" />
                Adelantar 1 sem.
              </button>
            </div>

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

        {/* Invitar al piso */}
        {inviteCard}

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
