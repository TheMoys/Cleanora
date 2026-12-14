import { NextResponse } from 'next/server';
import { jsonError, requireAdmin } from '@/lib/api-helpers';
import { getStore } from '@/lib/store';

export async function POST(request: Request) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;

    const body = (await request.json()) as { orderedIds?: string[] };
    if (!Array.isArray(body.orderedIds) || body.orderedIds.length === 0) {
      return jsonError('Debes enviar el nuevo orden de compañeros.', 400);
    }

    const store = getStore();
    const roommates = await store.reorderRoommates(
      auth.household.id,
      body.orderedIds.map((id) => String(id)),
    );

    return NextResponse.json({ roommates });
  } catch (error) {
    console.error('Error in POST /api/roommates/reorder:', error);
    return jsonError('No se pudo reordenar la lista de compañeros.', 500);
  }
}
