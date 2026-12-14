import { NextResponse } from 'next/server';
import { jsonError, requireSession } from '@/lib/api-helpers';
import { getStore } from '@/lib/store';
import type { SpaceIconKey } from '@/types/domain';

const VALID_ICONS: SpaceIconKey[] = [
  'utensils',
  'bath',
  'sofa',
  'trash',
  'door',
  'sparkles',
  'washer',
  'sun',
];

export async function POST(request: Request) {
  try {
    const auth = await requireSession();
    if (!auth.ok) return auth.response;

    const body = (await request.json()) as {
      name?: string;
      description?: string;
      iconKey?: SpaceIconKey;
      checklist?: string[];
    };

    const name = body.name?.trim();
    if (!name || name.length < 2 || name.length > 45) {
      return jsonError('El nombre del espacio debe tener entre 2 y 45 caracteres.', 400);
    }

    const description = (body.description ?? '').trim().slice(0, 100);
    const iconKey: SpaceIconKey = VALID_ICONS.includes(body.iconKey as SpaceIconKey)
      ? (body.iconKey as SpaceIconKey)
      : 'sparkles';

    const checklist = Array.isArray(body.checklist)
      ? body.checklist.map((item) => String(item).trim()).filter(Boolean).slice(0, 10)
      : [];

    const store = getStore();
    const space = await store.createSpace({
      householdId: auth.household.id,
      name,
      description,
      iconKey,
      checklist,
    });

    return NextResponse.json({ space }, { status: 201 });
  } catch (error) {
    console.error('Error in POST /api/spaces:', error);
    return jsonError('No se pudo crear el espacio.', 500);
  }
}
