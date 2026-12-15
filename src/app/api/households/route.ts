import { NextResponse } from 'next/server';
import { isHttpsRequest, jsonError } from '@/lib/api-helpers';
import { hashPin, setSessionCookie } from '@/lib/auth';
import { getStore } from '@/lib/store';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      householdName?: string;
      adminName?: string;
      pin?: string;
      includeDefaultSpaces?: boolean;
    };

    const householdName = body.householdName?.trim() ?? '';
    const adminName = body.adminName?.trim() ?? '';
    const pin = body.pin?.trim() ?? '';
    const includeDefaultSpaces = body.includeDefaultSpaces !== false;

    if (householdName.length < 2 || householdName.length > 50) {
      return jsonError('El nombre del piso debe tener entre 2 y 50 caracteres.', 400);
    }
    if (adminName.length < 2 || adminName.length > 35) {
      return jsonError('Tu nombre debe tener entre 2 y 35 caracteres.', 400);
    }
    if (!/^\d{4,8}$/.test(pin)) {
      return jsonError('El PIN debe tener entre 4 y 8 dígitos numéricos.', 400);
    }

    const store = getStore();
    const { household, admin } = await store.createHousehold({
      name: householdName,
      adminName,
      pinHash: hashPin(pin),
      includeDefaultSpaces,
    });

    await setSessionCookie(
      {
        roommateId: admin.id,
        householdId: household.id,
        name: admin.name,
      },
      isHttpsRequest(request),
    );

    return NextResponse.json(
      {
        household: {
          id: household.id,
          name: household.name,
          inviteCode: household.inviteCode,
        },
        user: {
          id: admin.id,
          name: admin.name,
          avatarColor: admin.avatarColor,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    console.error('Error in POST /api/households:', error);
    return jsonError('No se pudo crear el piso.', 500);
  }
}
