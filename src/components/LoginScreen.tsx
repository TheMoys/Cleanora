'use client';

import { Camera, Check, Lock, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { getInitials } from '@/lib/format';
import type { PublicRoommate } from '@/types/domain';

interface LoginScreenProps {
  householdName: string;
  roommates: PublicRoommate[];
  onLoggedIn: () => void;
}

export function LoginScreen({
  householdName,
  roommates,
  onLoggedIn,
}: LoginScreenProps) {
  const [selectedId, setSelectedId] = useState<string>(roommates[0]?.id ?? '');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const effectiveSelectedId =
    roommates.some((r) => r.id === selectedId) ? selectedId : (roommates[0]?.id ?? '');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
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
        body: JSON.stringify({ roommateId: effectiveSelectedId, pin: pin.trim() }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || 'No se pudo iniciar sesión.');
        return;
      }
      onLoggedIn();
    } catch {
      setError('Error de conexión con el servidor.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-dvh bg-[var(--bg-canvas)] px-4 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] flex items-center justify-center">
      <div className="w-full max-w-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-4 sm:p-6 shadow-sm">
        <div className="flex items-center gap-3 mb-5">
          <div className="h-11 w-11 rounded-xl bg-[var(--brand-primary)] text-white flex items-center justify-center shrink-0">
            <Camera className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
            {householdName}
          </h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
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
                placeholder="PIN inicial: 1234"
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

        <div className="mt-5 pt-4 border-t border-[var(--border-subtle)] flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
          <ShieldCheck className="h-4 w-4 text-[var(--brand-primary)] shrink-0 mt-0.5" aria-hidden="true" />
          <span>Las fotos de limpieza solo se toman con cámara en vivo.</span>
        </div>
      </div>
    </main>
  );
}
