import { NextResponse } from 'next/server';
import { jsonError, requireAdmin } from '@/lib/api-helpers';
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

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const body = (await request.json()) as {
      name?: string;
      description?: string;
      iconKey?: SpaceIconKey;
      checklist?: string[];
      sortOrder?: number;
      active?: boolean;
    };

    const store = getStore();
    const existing = await store.getSpaceById(id);
    if (!existing || existing.householdId !== auth.household.id) {
      return jsonError('Espacio no encontrado.', 404);
    }

    if (body.name !== undefined) {
      const trimmed = body.name.trim();
      if (trimmed.length < 2 || trimmed.length > 45) {
        return jsonError('El nombre del espacio debe tener entre 2 y 45 caracteres.', 400);
      }
    }

    const updated = await store.updateSpace(id, {
      ...(body.name !== undefined ? { name: body.name.trim() } : {}),
      ...(body.description !== undefined
        ? { description: body.description.trim().slice(0, 100) }
        : {}),
      ...(body.iconKey !== undefined && VALID_ICONS.includes(body.iconKey)
        ? { iconKey: body.iconKey }
        : {}),
      ...(body.checklist !== undefined && Array.isArray(body.checklist)
        ? {
            checklist: body.checklist
              .map((item) => String(item).trim())
              .filter(Boolean)
              .slice(0, 10),
          }
        : {}),
      ...(body.sortOrder !== undefined ? { sortOrder: body.sortOrder } : {}),
      ...(body.active !== undefined ? { active: body.active } : {}),
    });

    return NextResponse.json({ space: updated });
  } catch (error) {
    console.error('Error in PATCH /api/spaces/[id]:', error);
    return jsonError('No se pudo actualizar el espacio.', 500);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const store = getStore();
    const existing = await store.getSpaceById(id);
    if (!existing || existing.householdId !== auth.household.id) {
      return jsonError('Espacio no encontrado.', 404);
    }

    const activeSpaces = await store.listSpaces(auth.household.id, false);
    if (activeSpaces.length <= 1) {
      return jsonError('Debe quedar al menos un espacio común activo.', 400);
    }

    const updated = await store.updateSpace(id, { active: false });
    if (!updated) {
      return jsonError('Espacio no encontrado.', 404);
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error in DELETE /api/spaces/[id]:', error);
    return jsonError('No se pudo eliminar el espacio.', 500);
  }
}
