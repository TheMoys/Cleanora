import { NextResponse } from 'next/server';
import { jsonError, requireSession } from '@/lib/api-helpers';
import { getStore } from '@/lib/store';
import type { SupplyStatus, SupplyUrgency } from '@/types/domain';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireSession();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const body = (await request.json()) as {
      status?: SupplyStatus;
      urgency?: SupplyUrgency;
    };

    const patch: {
      status?: SupplyStatus;
      urgency?: SupplyUrgency;
      boughtByRoommateId?: string | null;
      boughtAt?: string | null;
    } = {};

    if (body.status === 'bought') {
      patch.status = 'bought';
      patch.boughtByRoommateId = auth.roommate.id;
      patch.boughtAt = new Date().toISOString();
    } else if (body.status === 'missing') {
      patch.status = 'missing';
      patch.boughtByRoommateId = null;
      patch.boughtAt = null;
    }

    if (body.urgency === 'normal' || body.urgency === 'urgent') {
      patch.urgency = body.urgency;
    }

    const store = getStore();
    const updated = await store.updateSupply(auth.household.id, id, patch);
    if (!updated) {
      return jsonError('Artículo no encontrado.', 404);
    }

    return NextResponse.json({ item: updated });
  } catch (error) {
    console.error('Error in PATCH /api/supplies/[id]:', error);
    return jsonError('No se pudo actualizar el artículo.', 500);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireSession();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const store = getStore();
    const removed = await store.deleteSupply(auth.household.id, id);
    if (!removed) {
      return jsonError('Artículo no encontrado.', 404);
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error in DELETE /api/supplies/[id]:', error);
    return jsonError('No se pudo eliminar el artículo.', 500);
  }
}
