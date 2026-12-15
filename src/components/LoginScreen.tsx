'use client';

import {
  ArrowLeft,
  Camera,
  Check,
  Home,
  KeyRound,
  Lock,
  PlusCircle,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { getInitials } from '@/lib/format';
import type { PublicRoommate } from '@/types/domain';

interface PublicHouseholdSummary {
  id: string;
  name: string;
  inviteCode: string;
}

interface LoginScreenProps {
  household: PublicHouseholdSummary | null;
  roommates: PublicRoommate[];
  demoCode: string | null;
  initialNotice?: string;
  onSelectHousehold: (code: string) => Promise<string | null>;
  onClearHousehold: () => void;
  onLoggedIn: (inviteCode: string) => void;
}

export function LoginScreen({
  household,
  roommates,
  demoCode,
  initialNotice,
  onSelectHousehold,
  onClearHousehold,
  onLoggedIn,
}: LoginScreenProps) {
  const [mode, setMode] = useState<'join' | 'create'>('join');
  const [codeInput, setCodeInput] = useState('');
  const [selectedId, setSelectedId] = useState<string>(roommates[0]?.id ?? '');
  const [pin, setPin] = useState('');

  // Crear piso nuevo
  const [newHouseholdName, setNewHouseholdName] = useState('');
  const [adminName, setAdminName] = useState('');
  const [newPin, setNewPin] = useState('');
  const [includeDefaultSpaces, setIncludeDefaultSpaces] = useState(true);

  const [error, setError] = useState(initialNotice ?? '');
  const [submitting, setSubmitting] = useState(false);

  const effectiveSelectedId =
    roommates.some((r) => r.id === selectedId) ? selectedId : (roommates[0]?.id ?? '');

  async function handleLookupCode(targetCode: string) {
    const cleaned = targetCode.trim().toUpperCase();
    if (cleaned.length < 4) {
      setError('Escribe el código de tu piso (ej. A7K9P2).');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const errMsg = await onSelectHousehold(cleaned);
      if (errMsg) {
        setError(errMsg);
      } else {
        setPin('');
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleJoinSubmit(e: React.FormEvent) {
    e.preventDefault();
    await handleLookupCode(codeInput);
  }

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (newHouseholdName.trim().length < 2) {
      setError('Escribe el nombre del piso.');
      return;
    }
    if (adminName.trim().length < 2) {
      setError('Escribe tu nombre.');
      return;
    }
    if (!/^\d{4,8}$/.test(newPin.trim())) {
      setError('El PIN debe tener entre 4 y 8 dígitos numéricos.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/households', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          householdName: newHouseholdName.trim(),
          adminName: adminName.trim(),
          pin: newPin.trim(),
          includeDefaultSpaces,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        household?: { inviteCode: string };
      };
      if (!res.ok || !data.household) {
        setError(data.error || 'No se pudo crear el piso.');
        return;
      }
      onLoggedIn(data.household.inviteCode);
    } catch {
      setError('Error de conexión con el servidor.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!household) return;
    if (!effectiveSelectedId) {
      setError('Selecciona quién eres para entrar.');
      return;
    }
    if (!pin.trim()) {
      setError('Introduce el PIN del piso.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          householdCode: household.inviteCode,
          roommateId: effectiveSelectedId,
          pin: pin.trim(),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || 'No se pudo iniciar sesión.');
        return;
      }
      onLoggedIn(household.inviteCode);
    } catch {
      setError('Error de conexión con el servidor.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-dvh bg-[var(--bg-canvas)] px-4 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] flex items-center justify-center">
      <div className="w-full max-w-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-4 sm:p-6 shadow-sm">
        {household ? (
          <>
            <div className="flex items-start justify-between gap-3 mb-5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-11 w-11 rounded-xl bg-[var(--brand-primary)] text-white flex items-center justify-center shrink-0">
                  <Camera className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)] truncate">
                    {household.name}
                  </h1>
                  <p className="text-xs font-semibold text-[var(--text-secondary)] tracking-wider">
                    Código: {household.inviteCode}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setError('');
                  setPin('');
                  onClearHousehold();
                }}
                className="min-h-[44px] px-3 rounded-xl border border-[var(--border-control)] hover:bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Otro piso
              </button>
            </div>

            <form onSubmit={handleLoginSubmit} className="space-y-5" noValidate>
              <fieldset>
                <legend className="text-sm font-semibold text-[var(--text-primary)] mb-2.5">
                  1. ¿Quién eres?
                </legend>
                <div className="grid grid-cols-1 min-[390px]:grid-cols-2 gap-2.5">
                  {roommates.map((person) => {
                    const isSelected = person.id === effectiveSelectedId;
                    return (
                      <button
                        key={person.id}
                        type="button"
                        onClick={() => setSelectedId(person.id)}
                        aria-pressed={isSelected}
                        className={`min-h-[52px] px-2.5 py-2 rounded-xl border text-left flex items-center gap-2 transition-colors active:scale-[0.98] cursor-pointer ${
                          isSelected
                            ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-primary-hover)]'
                            : 'border-[var(--border-control)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                        }`}
                      >
                        <span
                          className="h-8 w-8 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                          style={{ backgroundColor: person.avatarColor }}
                          aria-hidden="true"
                        >
                          {getInitials(person.name)}
                        </span>
                        <span className="font-medium text-sm truncate flex-1">{person.name}</span>
                        {isSelected && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div>
                <label
                  htmlFor="household-pin"
                  className="block text-sm font-semibold text-[var(--text-primary)] mb-1.5"
                >
                  2. PIN del piso
                </label>
                <div className="relative">
                  <Lock
                    className="h-4 w-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="household-pin"
                    name="pin"
                    type="password"
                    inputMode="numeric"
                    autoComplete="current-password"
                    pattern="[0-9]*"
                    maxLength={8}
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="Introduce el PIN"
                    className="w-full min-h-[48px] pl-10 pr-4 rounded-xl border border-[var(--border-control)] bg-[var(--bg-surface)] text-base text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
                  />
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl bg-[var(--danger-soft)] border border-[var(--danger)]/30 px-3.5 py-2.5 text-sm font-medium text-[var(--danger)]"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] active:scale-[0.99] text-white font-semibold text-base transition-all cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Entrando...' : 'Entrar al piso'}
              </button>
            </form>
          </>
        ) : (
          <>
            <div className="flex items-center gap-3 mb-5">
              <div className="h-11 w-11 rounded-xl bg-[var(--brand-primary)] text-white flex items-center justify-center shrink-0">
                <Camera className="h-5 w-5" aria-hidden="true" />
              </div>
              <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
                Cleanora
              </h1>
            </div>

            <div className="grid grid-cols-2 gap-2 mb-5">
              <button
                type="button"
                aria-pressed={mode === 'join'}
                onClick={() => {
                  setMode('join');
                  setError('');
                }}
                className={`min-h-[44px] rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  mode === 'join'
                    ? 'bg-[var(--brand-primary)] text-white'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--border-subtle)]'
                }`}
              >
                <Home className="h-4 w-4" aria-hidden="true" />
                Tengo código
              </button>
              <button
                type="button"
                aria-pressed={mode === 'create'}
                onClick={() => {
                  setMode('create');
                  setError('');
                }}
                className={`min-h-[44px] rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  mode === 'create'
                    ? 'bg-[var(--brand-primary)] text-white'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--border-subtle)]'
                }`}
              >
                <PlusCircle className="h-4 w-4" aria-hidden="true" />
                Crear piso
              </button>
            </div>

            {mode === 'join' ? (
              <form onSubmit={handleJoinSubmit} className="space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="invite-code-input"
                    className="block text-sm font-semibold text-[var(--text-primary)] mb-1.5"
                  >
                    Código del piso
                  </label>
                  <input
                    id="invite-code-input"
                    type="text"
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                    maxLength={12}
                    autoCapitalize="characters"
                    placeholder="Ej. A7K9P2"
                    className="w-full min-h-[48px] rounded-xl border border-[var(--border-control)] bg-[var(--bg-surface)] px-4 text-base font-semibold uppercase tracking-widest text-[var(--text-primary)] placeholder:font-normal placeholder:tracking-normal placeholder:text-[var(--text-secondary)]"
                  />
                  <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                    Pide el código o el enlace directo a quien administra tu piso.
                  </p>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl bg-[var(--danger-soft)] border border-[var(--danger)]/30 px-3.5 py-2.5 text-sm font-medium text-[var(--danger)]"
                  >
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[48px] rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] active:scale-[0.99] text-white font-semibold text-base transition-all cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Buscando...' : 'Continuar'}
                </button>

                {demoCode && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleLookupCode(demoCode)}
                    className="w-full min-h-[44px] rounded-xl border border-[var(--border-control)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] text-sm font-semibold text-[var(--text-primary)] cursor-pointer"
                  >
                    Abrir piso demo local ({demoCode})
                  </button>
                )}
              </form>
            ) : (
              <form onSubmit={handleCreateSubmit} className="space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="new-household-name"
                    className="block text-sm font-semibold text-[var(--text-primary)] mb-1.5"
                  >
                    Nombre del piso
                  </label>
                  <input
                    id="new-household-name"
                    type="text"
                    value={newHouseholdName}
                    onChange={(e) => setNewHouseholdName(e.target.value)}
                    maxLength={50}
                    placeholder="Ej. Piso 4ºB"
                    className="w-full min-h-[48px] rounded-xl border border-[var(--border-control)] bg-[var(--bg-surface)] px-3.5 text-base text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="new-admin-name"
                    className="block text-sm font-semibold text-[var(--text-primary)] mb-1.5"
                  >
                    Tu nombre (serás el admin)
                  </label>
                  <input
                    id="new-admin-name"
                    type="text"
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    maxLength={35}
                    placeholder="Ej. Carlos"
                    className="w-full min-h-[48px] rounded-xl border border-[var(--border-control)] bg-[var(--bg-surface)] px-3.5 text-base text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="new-household-pin"
                    className="block text-sm font-semibold text-[var(--text-primary)] mb-1.5"
                  >
                    PIN compartido del piso (4 a 8 dígitos)
                  </label>
                  <div className="relative">
                    <KeyRound
                      className="h-4 w-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="new-household-pin"
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={8}
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value)}
                      placeholder="Ej. 4580"
                      className="w-full min-h-[48px] pl-10 pr-4 rounded-xl border border-[var(--border-control)] bg-[var(--bg-surface)] text-base text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-3 min-h-[44px] cursor-pointer text-sm text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={includeDefaultSpaces}
                    onChange={(e) => setIncludeDefaultSpaces(e.target.checked)}
                    className="h-5 w-5 accent-[var(--brand-primary)] rounded shrink-0 cursor-pointer"
                  />
                  <span>Empezar con espacios básicos (Cocina, Baño, Salón, Pasillo)</span>
                </label>

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl bg-[var(--danger-soft)] border border-[var(--danger)]/30 px-3.5 py-2.5 text-sm font-medium text-[var(--danger)]"
                  >
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[48px] rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] active:scale-[0.99] text-white font-semibold text-base transition-all cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Creando piso...' : 'Crear piso y entrar'}
                </button>
              </form>
            )}
          </>
        )}

        <div className="mt-5 pt-4 border-t border-[var(--border-subtle)] flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
          <ShieldCheck className="h-4 w-4 text-[var(--brand-primary)] shrink-0 mt-0.5" aria-hidden="true" />
          <span>Las fotos de limpieza solo se toman con cámara en vivo.</span>
        </div>
      </div>
    </main>
  );
}
