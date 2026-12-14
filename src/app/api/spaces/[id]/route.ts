import { NextResponse } from 'next/server';
import { jsonError, requireSession } from '@/lib/api-helpers';
import { getStore } from '@/lib/store';
import type { SpaceIconKey } from '@/types/domain';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireSession();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const body = (await request.json()) as {
      name?: string;
      description?: string;
      iconKey?: SpaceIconKey;
      checklist?: string[];
      sortOrder?: number;
      active?: boolean;
    };

    const store = getStore();
    const existing = await store.getSpaceById(id);
    if (!existing || existing.householdId !== auth.household.id) {
      return jsonError('Espacio no encontrado.', 404);
    }

    const updated = await store.updateSpace(id, {
      ...(body.name !== undefined ? { name: body.name.trim() } : {}),
      ...(body.description !== undefined ? { description: body.description.trim() } : {}),
      ...(body.iconKey !== undefined ? { iconKey: body.iconKey } : {}),
      ...(body.checklist !== undefined ? { checklist: body.checklist } : {}),
      ...(body.sortOrder !== undefined ? { sortOrder: body.sortOrder } : {}),
      ...(body.active !== undefined ? { active: body.active } : {}),
    });

    return NextResponse.json({ space: updated });
  } catch (error) {
    console.error('Error in PATCH /api/spaces/[id]:', error);
    return jsonError('No se pudo actualizar el espacio.', 500);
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
    const activeSpaces = await store.listSpaces(auth.household.id, false);
    if (activeSpaces.length <= 1) {
      return jsonError('Debe quedar al menos un espacio común activo.', 400);
    }

    const updated = await store.updateSpace(id, { active: false });
    if (!updated) {
      return jsonError('Espacio no encontrado.', 404);
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error in DELETE /api/spaces/[id]:', error);
    return jsonError('No se pudo eliminar el espacio.', 500);
  }
}
