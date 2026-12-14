import { NextResponse } from 'next/server';
import { jsonError, requireSession } from '@/lib/api-helpers';
import { getStore } from '@/lib/store';
import { AVATAR_PALETTE } from '@/lib/store/seed';

export async function POST(request: Request) {
  try {
    const auth = await requireSession();
    if (!auth.ok) return auth.response;

    const body = (await request.json()) as { name?: string; avatarColor?: string };
    const name = body.name?.trim();
    if (!name || name.length < 2 || name.length > 35) {
      return jsonError('El nombre debe tener entre 2 y 35 caracteres.', 400);
    }

    const store = getStore();
    const current = await store.listRoommates(auth.household.id, true);
    const color =
      body.avatarColor && /^#[0-9A-Fa-f]{6}$/.test(body.avatarColor)
        ? body.avatarColor
        : AVATAR_PALETTE[current.length % AVATAR_PALETTE.length];

    const roommate = await store.createRoommate({
      householdId: auth.household.id,
      name,
      avatarColor: color,
    });

    return NextResponse.json({ roommate }, { status: 201 });
  } catch (error) {
    console.error('Error in POST /api/roommates:', error);
    return jsonError('No se pudo añadir al compañero.', 500);
  }
}
