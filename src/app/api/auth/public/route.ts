import { connection, NextResponse } from 'next/server';
import { normalizeInviteCode } from '@/lib/invite-code';
import { getStorageMode, getStore } from '@/lib/store';

export async function GET(request: Request) {
  await connection();
  try {
    const url = new URL(request.url);
    const rawCode = url.searchParams.get('code') ?? '';
    const code = normalizeInviteCode(rawCode);
    const store = getStore();
    const storageMode = getStorageMode();

    if (!code) {
      let demoCode: string | null = null;
      if (storageMode === 'local') {
        const first = await store.ensureInitialized();
        demoCode = first?.inviteCode ?? null;
      }
      return NextResponse.json({
        storageMode,
        demoCode,
        household: null,
        roommates: [],
      });
    }

    const household = await store.getHouseholdByInviteCode(code);
    if (!household) {
      return NextResponse.json(
        { error: 'No encontramos ningún piso con ese código.' },
        { status: 404 },
      );
    }

    const roommates = await store.listRoommates(household.id, false);
    return NextResponse.json({
      storageMode,
      demoCode: null,
      household: {
        id: household.id,
        name: household.name,
        inviteCode: household.inviteCode,
      },
      roommates: roommates.map((r) => ({
        id: r.id,
        name: r.name,
        avatarColor: r.avatarColor,
        sortOrder: r.sortOrder,
      })),
    });
  } catch (error) {
    console.error('Error in GET /api/auth/public:', error);
    return NextResponse.json(
      {
        error: 'No se pudo cargar la información del piso.',
        detail: error instanceof Error ? error.message : 'Error desconocido',
        storageMode: getStorageMode(),
      },
      { status: 500 },
    );
  }
}
