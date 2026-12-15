import { NextResponse } from 'next/server';
import { jsonError, requireAdmin } from '@/lib/api-helpers';
import { getCycleStartDate, toLocalDateString } from '@/lib/rotation';
import { getStore } from '@/lib/store';

export async function POST(request: Request) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;

    const body = (await request.json()) as {
      spaceId?: string;
      roommateId?: string;
      note?: string;
    };

    const spaceId = body.spaceId?.trim() ?? '';
    const roommateId = body.roommateId?.trim() ?? '';
    const note = (body.note ?? '').trim().slice(0, 240);

    if (!spaceId || !roommateId) {
      return jsonError('Debes seleccionar el espacio y quién lo limpió.', 400);
    }

    const store = getStore();
    const [space, cleaner] = await Promise.all([
      store.getSpaceById(spaceId),
      store.getRoommateById(roommateId),
    ]);

    if (!space || !space.active || space.householdId !== auth.household.id) {
      return jsonError('Espacio no encontrado.', 404);
    }

    if (!cleaner || !cleaner.active || cleaner.householdId !== auth.household.id) {
      return jsonError('Compañero no encontrado o inactivo.', 404);
    }

    const weekKey = getCycleStartDate(
      toLocalDateString(new Date()),
      auth.household.rotationDay,
    );

    const completion = await store.createManualCompletion({
      householdId: auth.household.id,
      spaceId: space.id,
      roommateId: cleaner.id,
      verifiedByRoommateId: auth.roommate.id,
      weekKey,
      note,
    });

    return NextResponse.json({ completion }, { status: 201 });
  } catch (error) {
    console.error('Error in POST /api/completions/manual:', error);
    return jsonError('No se pudo registrar la limpieza manual.', 500);
  }
}
