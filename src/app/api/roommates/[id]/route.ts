import { NextResponse } from 'next/server';
import { jsonError, normalizeAdminList, requireAdmin } from '@/lib/api-helpers';
import { getStore } from '@/lib/store';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const body = (await request.json()) as {
      name?: string;
      avatarColor?: string;
      sortOrder?: number;
      isAdmin?: boolean;
      inRotation?: boolean;
      active?: boolean;
    };

    const store = getStore();
    const existing = await store.getRoommateById(id);
    if (!existing || existing.householdId !== auth.household.id) {
      return jsonError('Compañero no encontrado.', 404);
    }

    if (body.name !== undefined && (body.name.trim().length < 2 || body.name.trim().length > 35)) {
      return jsonError('El nombre debe tener entre 2 y 35 caracteres.', 400);
    }

    if (body.isAdmin === false) {
      const activeList = normalizeAdminList(await store.listRoommates(auth.household.id, false));
      const otherAdmins = activeList.filter((r) => r.id !== id && r.isAdmin);
      if (otherAdmins.length === 0) {
        return jsonError('Debe quedar al menos un administrador activo en el piso.', 400);
      }
    }

    const updated = await store.updateRoommate(id, {
      ...(body.name !== undefined ? { name: body.name.trim() } : {}),
      ...(body.avatarColor !== undefined ? { avatarColor: body.avatarColor } : {}),
      ...(body.sortOrder !== undefined ? { sortOrder: body.sortOrder } : {}),
      ...(body.isAdmin !== undefined ? { isAdmin: body.isAdmin } : {}),
      ...(body.inRotation !== undefined ? { inRotation: body.inRotation } : {}),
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
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const store = getStore();
    const existing = await store.getRoommateById(id);
    if (!existing || existing.householdId !== auth.household.id) {
      return jsonError('Compañero no encontrado.', 404);
    }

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
