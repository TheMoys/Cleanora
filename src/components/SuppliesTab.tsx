'use client';

import {
  AlertCircle,
  Check,
  ChevronDown,
  Plus,
  RotateCcw,
  ShoppingBasket,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Roommate, SupplyCategory, SupplyItem, SupplyUrgency } from '@/types/domain';

interface SuppliesTabProps {
  supplies: SupplyItem[];
  roommates: Roommate[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

const QUICK_SUGGESTIONS: { name: string; category: SupplyCategory }[] = [
  { name: 'Lavavajillas', category: 'Cocina' },
  { name: 'Estropajos', category: 'Cocina' },
  { name: 'Bolsas basura', category: 'General' },
  { name: 'Lejía', category: 'Baño' },
  { name: 'Papel cocina', category: 'Cocina' },
  { name: 'Fregasuelos', category: 'General' },
  { name: 'Papel higiénico', category: 'Baño' },
];

const CATEGORIES: SupplyCategory[] = ['General', 'Cocina', 'Baño'];

export function SuppliesTab({
  supplies,
  roommates,
  onRefresh,
  onNotify,
}: SuppliesTabProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<SupplyCategory>('General');
  const [urgency, setUrgency] = useState<SupplyUrgency>('normal');
  const [showExtras, setShowExtras] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const roommateById = useMemo(
    () => new Map(roommates.map((r) => [r.id, r])),
    [roommates],
  );

  const missingItems = useMemo(
    () =>
      supplies
        .filter((s) => s.status === 'missing')
        .sort((a, b) => {
          if (a.urgency !== b.urgency) return a.urgency === 'urgent' ? -1 : 1;
          return b.createdAt.localeCompare(a.createdAt);
        }),
    [supplies],
  );

  const boughtItems = useMemo(
    () =>
      supplies
        .filter((s) => s.status === 'bought')
        .sort((a, b) => (b.boughtAt ?? '').localeCompare(a.boughtAt ?? ''))
        .slice(0, 12),
    [supplies],
  );

  const availableQuickChips = useMemo(() => {
    const missingNames = new Set(missingItems.map((i) => i.name.toLowerCase()));
    return QUICK_SUGGESTIONS.filter((s) => !missingNames.has(s.name.toLowerCase()));
  }, [missingItems]);

  async function addSupply(itemName: string, itemCategory: SupplyCategory, itemUrgency: SupplyUrgency) {
    const trimmed = itemName.trim();
    if (trimmed.length < 2) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/supplies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmed,
          category: itemCategory,
          urgency: itemUrgency,
        }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        onNotify(err.error || 'No se pudo añadir el artículo.');
        return;
      }
      setName('');
      setUrgency('normal');
      await onRefresh();
      onNotify(`Añadido a faltantes: ${trimmed}`);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    await addSupply(name, category, urgency);
  }

  async function toggleStatus(item: SupplyItem) {
    setBusyId(item.id);
    setConfirmDeleteId(null);
    try {
      const nextStatus = item.status === 'missing' ? 'bought' : 'missing';
      const res = await fetch(`/api/supplies/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        await onRefresh();
        onNotify(
          nextStatus === 'bought'
            ? `${item.name} marcado como comprado`
            : `${item.name} vuelto a pedir`,
        );
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(item: SupplyItem) {
    if (confirmDeleteId !== item.id) {
      setConfirmDeleteId(item.id);
      return;
    }
    setBusyId(item.id);
    setConfirmDeleteId(null);
    try {
      const res = await fetch(`/api/supplies/${item.id}`, { method: 'DELETE' });
      if (res.ok) {
        await onRefresh();
        onNotify(`Eliminado: ${item.name}`);
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5 md:space-y-0 md:grid md:grid-cols-[340px_1fr] md:gap-5 md:items-start">
      {/* Formulario añadir faltante */}
      <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3">
        <h2 className="text-base font-bold text-[var(--text-primary)]">
          Añadir artículo faltante
        </h2>

        <form onSubmit={handleFormSubmit} className="space-y-3">
          <div className="flex gap-2">
            <label htmlFor="supply-name" className="sr-only">
              Nombre del artículo de limpieza
            </label>
            <input
              id="supply-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              placeholder="Ej. Bayetas de microfibra"
              className="flex-1 min-h-[44px] rounded-xl border border-[var(--border-control)] bg-[var(--bg-surface)] px-3.5 text-base text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
            />
            <button
              type="submit"
              disabled={submitting || name.trim().length < 2}
              aria-label="Añadir artículo faltante"
              className="min-h-[44px] px-4 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] active:scale-[0.98] text-white font-semibold text-sm inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Añadir
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowExtras((prev) => !prev)}
            aria-expanded={showExtras}
            className="min-h-[44px] w-full px-3 rounded-xl bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-primary)] flex items-center justify-between transition-colors cursor-pointer md:hidden"
          >
            <span>
              Categoría ({category}){urgency === 'urgent' ? ' · Urgente' : ''} y rápidos
            </span>
            <ChevronDown
              className={`h-4 w-4 transition-transform ${showExtras ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>

          <div className={`space-y-3 ${showExtras ? 'block' : 'hidden md:block'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    aria-pressed={category === cat}
                    className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold transition-colors active:scale-[0.98] cursor-pointer ${
                      category === cat
                        ? 'bg-[var(--brand-soft)] text-[var(--brand-primary-hover)]'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--border-subtle)]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setUrgency((u) => (u === 'urgent' ? 'normal' : 'urgent'))}
                aria-pressed={urgency === 'urgent'}
                className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors active:scale-[0.98] cursor-pointer ${
                  urgency === 'urgent'
                    ? 'bg-[var(--accent-urgent)] text-white'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--border-subtle)]'
                }`}
              >
                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Urgente
              </button>
            </div>

            {availableQuickChips.length > 0 && (
              <div className="pt-2 border-t border-[var(--border-subtle)]">
                <p className="text-xs font-medium text-[var(--text-secondary)] mb-2">
                  Añadido rápido:
                </p>
                <div className="flex flex-wrap gap-2">
                  {availableQuickChips.map((chip) => (
                    <button
                      key={chip.name}
                      type="button"
                      disabled={submitting}
                      onClick={() => addSupply(chip.name, chip.category, 'normal')}
                      className="min-h-[44px] px-3 rounded-full border border-[var(--border-control)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] active:scale-[0.98] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
                      {chip.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </form>
      </section>

      <div className="space-y-5">
        {/* Lista pendiente */}
        <section aria-labelledby="missing-list-heading" className="space-y-2.5">
          <h2 id="missing-list-heading" className="text-sm font-bold uppercase tracking-wide text-[var(--text-secondary)] px-1">
            Por comprar ({missingItems.length})
          </h2>

          {missingItems.length === 0 ? (
            <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 text-center space-y-2">
              <ShoppingBasket className="h-8 w-8 text-[var(--brand-primary)] mx-auto" aria-hidden="true" />
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                No falta ningún producto
              </p>
            </div>
          ) : (
            <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)] overflow-hidden">
              {missingItems.map((item) => {
                const author = item.addedByRoommateId
                  ? roommateById.get(item.addedByRoommateId)
                  : undefined;
                return (
                  <div key={item.id} className="p-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm text-[var(--text-primary)]">
                          {item.name}
                        </span>
                        {item.urgency === 'urgent' && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-urgent-soft)] px-2 py-0.5 text-xs font-bold text-[var(--accent-urgent-ink)]">
                            Urgente
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {item.category}
                        {author ? ` · Pidió ${author.name}` : ''}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => toggleStatus(item)}
                      className="min-h-[44px] px-3.5 rounded-xl bg-[var(--brand-soft)] hover:bg-[var(--brand-primary)] hover:text-white active:scale-[0.98] text-[var(--brand-primary-hover)] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                      Comprado
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Comprados recientemente */}
        {boughtItems.length > 0 && (
          <section aria-labelledby="bought-list-heading" className="space-y-2.5">
            <h2 id="bought-list-heading" className="text-sm font-bold uppercase tracking-wide text-[var(--text-secondary)] px-1">
              Comprados recientemente
            </h2>
            <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)] overflow-hidden">
              {boughtItems.map((item) => {
                const buyer = item.boughtByRoommateId
                  ? roommateById.get(item.boughtByRoommateId)
                  : undefined;
                const isConfirming = confirmDeleteId === item.id;
                return (
                  <div key={item.id} className="p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--text-secondary)] line-through truncate">
                        {item.name}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {buyer ? `Comprado por ${buyer.name}` : 'Comprado'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => toggleStatus(item)}
                        aria-label={`Volver a pedir ${item.name}`}
                        className="min-h-[44px] px-3 rounded-xl border border-[var(--border-control)] hover:bg-[var(--bg-subtle)] active:scale-[0.98] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Pedir
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleDelete(item)}
                        aria-label={isConfirming ? `Confirmar eliminación de ${item.name}` : `Eliminar ${item.name}`}
                        className={`min-h-[44px] px-2.5 rounded-xl border active:scale-[0.98] flex items-center justify-center gap-1 text-xs font-semibold transition-colors cursor-pointer ${
                          isConfirming
                            ? 'border-[var(--danger)] bg-[var(--danger)] text-white'
                            : 'min-w-[44px] border-[var(--border-control)] hover:bg-[var(--danger-soft)] text-[var(--text-secondary)] hover:text-[var(--danger)]'
                        }`}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        {isConfirming && <span>Borrar</span>}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
