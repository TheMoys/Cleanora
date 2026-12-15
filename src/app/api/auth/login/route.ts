import { NextResponse } from 'next/server';
import { isHttpsRequest, jsonError } from '@/lib/api-helpers';
import { setSessionCookie, verifyPin } from '@/lib/auth';
import { normalizeInviteCode } from '@/lib/invite-code';
import { getStore } from '@/lib/store';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      householdCode?: string;
      roommateId?: string;
      pin?: string;
    };
    const householdCode = normalizeInviteCode(body.householdCode ?? '');
    const roommateId = body.roommateId?.trim();
    const pin = body.pin?.trim();

    if (!householdCode || !roommateId || !pin) {
      return jsonError('Falta el código del piso, tu perfil o el PIN.', 400);
    }

    const store = getStore();
    const household = await store.getHouseholdByInviteCode(householdCode);
    if (!household) {
      return jsonError('No encontramos ningún piso con ese código.', 404);
    }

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
      household: {
        id: household.id,
        name: household.name,
        inviteCode: household.inviteCode,
      },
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
