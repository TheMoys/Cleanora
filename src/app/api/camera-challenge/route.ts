import { NextResponse } from 'next/server';
import { jsonError, requireSession } from '@/lib/api-helpers';
import { getStore } from '@/lib/store';

export async function POST(request: Request) {
  try {
    const auth = await requireSession();
    if (!auth.ok) return auth.response;

    const body = (await request.json()) as { spaceId?: string };
    const spaceId = body.spaceId?.trim();
    if (!spaceId) {
      return jsonError('Falta identificar el espacio a limpiar.', 400);
    }

    const store = getStore();
    const space = await store.getSpaceById(spaceId);
    if (!space || !space.active || space.householdId !== auth.household.id) {
      return jsonError('Espacio no encontrado.', 404);
    }

    const challenge = await store.createCameraChallenge({
      householdId: auth.household.id,
      roommateId: auth.roommate.id,
      spaceId: space.id,
      ttlSeconds: 180,
    });

    return NextResponse.json({
      token: challenge.token,
      expiresAt: challenge.expiresAt,
      serverTime: challenge.createdAt,
    });
  } catch (error) {
    console.error('Error in POST /api/camera-challenge:', error);
    return jsonError('No se pudo iniciar la sesión de cámara.', 500);
  }
}
