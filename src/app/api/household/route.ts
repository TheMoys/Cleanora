import { NextResponse } from 'next/server';
import { jsonError, requireSession } from '@/lib/api-helpers';
import { hashPin, verifyPin } from '@/lib/auth';
import { getStore } from '@/lib/store';

export async function PATCH(request: Request) {
  try {
    const auth = await requireSession();
    if (!auth.ok) return auth.response;

    const body = (await request.json()) as {
      name?: string;
      rotationDay?: number;
      rotationOffset?: number;
      rotationDelta?: number;
      currentPin?: string;
      newPin?: string;
    };

    const patch: {
      name?: string;
      rotationDay?: number;
      rotationOffset?: number;
      pinHash?: string;
    } = {};

    if (body.name !== undefined) {
      const trimmed = body.name.trim();
      if (trimmed.length < 2 || trimmed.length > 50) {
        return jsonError('El nombre del piso debe tener entre 2 y 50 caracteres.', 400);
      }
      patch.name = trimmed;
    }

    if (body.rotationDay !== undefined) {
      const day = Math.round(Number(body.rotationDay));
      if (Number.isNaN(day) || day < 1 || day > 7) {
        return jsonError('El día de rotación debe estar entre 1 (Lunes) y 7 (Domingo).', 400);
      }
      patch.rotationDay = day;
    }

    if (body.rotationOffset !== undefined) {
      const offset = Math.round(Number(body.rotationOffset));
      if (!Number.isNaN(offset)) {
        patch.rotationOffset = offset;
      }
    } else if (body.rotationDelta !== undefined) {
      const delta = Math.round(Number(body.rotationDelta));
      if (!Number.isNaN(delta)) {
        patch.rotationOffset = auth.household.rotationOffset + delta;
      }
    }

    if (body.newPin !== undefined) {
      const newPin = body.newPin.trim();
      const currentPin = body.currentPin?.trim() ?? '';
      if (!/^\d{4,8}$/.test(newPin)) {
        return jsonError('El nuevo PIN debe tener entre 4 y 8 dígitos numéricos.', 400);
      }
      if (!verifyPin(currentPin, auth.household.pinHash)) {
        return jsonError('El PIN actual no coincide.', 401);
      }
      patch.pinHash = hashPin(newPin);
    }

    const store = getStore();
    const updated = await store.updateHousehold(auth.household.id, patch);

    return NextResponse.json({
      household: {
        id: updated.id,
        name: updated.name,
        rotationDay: updated.rotationDay,
        rotationOffset: updated.rotationOffset,
        anchorDate: updated.anchorDate,
      },
    });
  } catch (error) {
    console.error('Error in PATCH /api/household:', error);
    return jsonError('No se pudo actualizar la configuración del piso.', 500);
  }
}
