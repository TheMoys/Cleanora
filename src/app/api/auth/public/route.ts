import { connection, NextResponse } from 'next/server';
import { getStorageMode, getStore } from '@/lib/store';

export async function GET() {
  await connection();
  try {
    const store = getStore();
    const household = await store.ensureInitialized();
    const roommates = await store.listRoommates(household.id, false);

    return NextResponse.json({
      storageMode: getStorageMode(),
      household: {
        id: household.id,
        name: household.name,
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
