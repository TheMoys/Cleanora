import { NextResponse } from 'next/server';
import { jsonError, requireSession } from '@/lib/api-helpers';
import { getStore } from '@/lib/store';
import type { SupplyCategory, SupplyUrgency } from '@/types/domain';

const VALID_CATEGORIES: SupplyCategory[] = ['Cocina', 'Baño', 'General'];
const VALID_URGENCIES: SupplyUrgency[] = ['normal', 'urgent'];

export async function POST(request: Request) {
  try {
    const auth = await requireSession();
    if (!auth.ok) return auth.response;

    const body = (await request.json()) as {
      name?: string;
      category?: SupplyCategory;
      urgency?: SupplyUrgency;
    };

    const name = body.name?.trim();
    if (!name || name.length < 2 || name.length > 80) {
      return jsonError('Escribe el nombre del artículo (entre 2 y 80 caracteres).', 400);
    }

    const category: SupplyCategory = VALID_CATEGORIES.includes(body.category as SupplyCategory)
      ? (body.category as SupplyCategory)
      : 'General';
    const urgency: SupplyUrgency = VALID_URGENCIES.includes(body.urgency as SupplyUrgency)
      ? (body.urgency as SupplyUrgency)
      : 'normal';

    const store = getStore();
    const item = await store.createSupply({
      householdId: auth.household.id,
      name,
      category,
      urgency,
      addedByRoommateId: auth.roommate.id,
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    console.error('Error in POST /api/supplies:', error);
    return jsonError('No se pudo añadir el artículo.', 500);
  }
}
