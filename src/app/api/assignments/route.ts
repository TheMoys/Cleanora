import { NextResponse } from 'next/server';
import { jsonError, requireAdmin } from '@/lib/api-helpers';
import { getStore } from '@/lib/store';

const WEEK_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function PUT(request: Request) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;

    const body = (await request.json()) as {
      weekKey?: string;
      spaceId?: string;
      roommateId?: string | null;
    };

    const weekKey = body.weekKey?.trim() ?? '';
    const spaceId = body.spaceId?.trim() ?? '';
    const roommateId = body.roommateId ? body.roommateId.trim() : null;

    if (!WEEK_KEY_RE.test(weekKey) || !spaceId) {
      return jsonError('Faltan datos válidos de semana o espacio.', 400);
    }

    const store = getStore();
    const space = await store.getSpaceById(spaceId);
    if (!space || !space.active || space.householdId !== auth.household.id) {
      return jsonError('Espacio no encontrado.', 404);
    }

    if (roommateId !== null) {
      const roommate = await store.getRoommateById(roommateId);
      if (!roommate || !roommate.active || roommate.householdId !== auth.household.id) {
        return jsonError('Compañero no encontrado o inactivo.', 404);
      }
    }

    const override = await store.upsertWeeklyOverride({
      householdId: auth.household.id,
      weekKey,
      spaceId,
      roommateId,
      updatedByRoommateId: auth.roommate.id,
    });

    return NextResponse.json({ override });
  } catch (error) {
    console.error('Error in PUT /api/assignments:', error);
    return jsonError('No se pudo guardar la asignación.', 500);
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;

    const body = (await request.json()) as { weekKey?: string; spaceId?: string };
    const weekKey = body.weekKey?.trim() ?? '';
    const spaceId = body.spaceId?.trim();

    if (!WEEK_KEY_RE.test(weekKey)) {
      return jsonError('Semana inválida.', 400);
    }

    const store = getStore();
    await store.clearWeeklyOverride(auth.household.id, weekKey, spaceId || undefined);

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error in DELETE /api/assignments:', error);
    return jsonError('No se pudo restaurar la rotación automática.', 500);
  }
}
