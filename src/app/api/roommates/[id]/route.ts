import { NextResponse } from 'next/server';
import { jsonError, requireSession } from '@/lib/api-helpers';
import { getStore } from '@/lib/store';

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
      avatarColor?: string;
      sortOrder?: number;
      active?: boolean;
    };

    const store = getStore();
    const existing = await store.getRoommateById(id);
    if (!existing || existing.householdId !== auth.household.id) {
      return jsonError('Compañero no encontrado.', 404);
    }

    const updated = await store.updateRoommate(id, {
      ...(body.name !== undefined ? { name: body.name.trim() } : {}),
      ...(body.avatarColor !== undefined ? { avatarColor: body.avatarColor } : {}),
      ...(body.sortOrder !== undefined ? { sortOrder: body.sortOrder } : {}),
      ...(body.active !== undefined ? { active: body.active } : {}),
    });

    return NextResponse.json({ roommate: updated });
  } catch (error) {
    console.error('Error in PATCH /api/roommates/[id]:', error);
    return jsonError('No se pudo actualizar al compañero.', 500);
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
    const activeList = await store.listRoommates(auth.household.id, false);
    if (activeList.length <= 1) {
      return jsonError('Debe quedar al menos un compañero activo en el piso.', 400);
    }

    if (id === auth.roommate.id) {
      return jsonError('Cambia de usuario antes de eliminar el perfil activo.', 400);
    }

    const updated = await store.updateRoommate(id, { active: false });
    if (!updated) {
      return jsonError('Compañero no encontrado.', 404);
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error in DELETE /api/roommates/[id]:', error);
    return jsonError('No se pudo eliminar al compañero.', 500);
  }
}
