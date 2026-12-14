import { NextResponse } from 'next/server';
import { isHttpsRequest, jsonError } from '@/lib/api-helpers';
import { setSessionCookie, verifyPin } from '@/lib/auth';
import { getStore } from '@/lib/store';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { roommateId?: string; pin?: string };
    const roommateId = body.roommateId?.trim();
    const pin = body.pin?.trim();

    if (!roommateId || !pin) {
      return jsonError('Selecciona un compañero e introduce el PIN del piso.', 400);
    }

    const store = getStore();
    const household = await store.ensureInitialized();

    if (!verifyPin(pin, household.pinHash)) {
      return jsonError('El PIN del piso no es correcto.', 401);
    }

    const roommate = await store.getRoommateById(roommateId);
    if (!roommate || !roommate.active || roommate.householdId !== household.id) {
      return jsonError('Compañero no encontrado o inactivo.', 404);
    }

    await setSessionCookie(
      {
        roommateId: roommate.id,
        householdId: household.id,
        name: roommate.name,
      },
      isHttpsRequest(request),
    );

    return NextResponse.json({
      ok: true,
      user: {
        id: roommate.id,
        name: roommate.name,
        avatarColor: roommate.avatarColor,
      },
    });
  } catch (error) {
    console.error('Error in POST /api/auth/login:', error);
    return jsonError('No se pudo iniciar sesión.', 500);
  }
}
