import { NextResponse } from 'next/server';
import { jsonError, requireSession } from '@/lib/api-helpers';
import { getCycleStartDate, toLocalDateString } from '@/lib/rotation';
import { getStore } from '@/lib/store';
import type { CompletionImageInput } from '@/lib/store/types';

const MAX_PHOTOS = 4;
const MAX_TOTAL_BYTES = 4 * 1024 * 1024; // 4 MB total (bajo el límite de Vercel)

function detectSupportedImageMime(buf: Buffer): 'image/jpeg' | 'image/webp' | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export async function POST(request: Request) {
  try {
    const auth = await requireSession();
    if (!auth.ok) return auth.response;

    const formData = await request.formData();
    const captureMethod = String(formData.get('captureMethod') ?? '');
    if (captureMethod !== 'live_camera') {
      return jsonError(
        'Solo se aceptan fotos tomadas directamente con la cámara en vivo.',
        403,
      );
    }

    const challengeToken = String(formData.get('challengeToken') ?? '').trim();
    const spaceId = String(formData.get('spaceId') ?? '').trim();
    const note = String(formData.get('note') ?? '').trim().slice(0, 240);
    const cameraLabel = String(formData.get('cameraLabel') ?? 'Cámara en vivo')
      .trim()
      .slice(0, 80);

    const multiEntries = formData
      .getAll('images')
      .filter((entry): entry is File => entry instanceof Blob);
    const singleFallback = formData.get('image');
    const imageBlobs: Blob[] =
      multiEntries.length > 0
        ? multiEntries
        : singleFallback instanceof Blob
          ? [singleFallback]
          : [];

    if (!challengeToken || !spaceId || imageBlobs.length === 0) {
      return jsonError('Faltan datos obligatorios de la captura en vivo.', 400);
    }

    if (imageBlobs.length > MAX_PHOTOS) {
      return jsonError(`Puedes subir como máximo ${MAX_PHOTOS} fotos por limpieza.`, 400);
    }

    let totalBytes = 0;
    const images: CompletionImageInput[] = [];
    for (const blob of imageBlobs) {
      if (blob.size === 0) {
        return jsonError('Una de las imágenes está vacía.', 400);
      }
      totalBytes += blob.size;
      if (totalBytes > MAX_TOTAL_BYTES) {
        return jsonError('Las fotos superan el máximo conjunto de 4 MB.', 400);
      }
      const buffer = Buffer.from(await blob.arrayBuffer());
      const contentType = detectSupportedImageMime(buffer);
      if (!contentType) {
        return jsonError('Formato de imagen no válido (solo JPEG o WebP de cámara).', 400);
      }
      images.push({ buffer, contentType });
    }

    const store = getStore();
    const space = await store.getSpaceById(spaceId);
    if (!space || !space.active || space.householdId !== auth.household.id) {
      return jsonError('Espacio no encontrado.', 404);
    }

    const consumed = await store.consumeCameraChallenge({
      token: challengeToken,
      householdId: auth.household.id,
      roommateId: auth.roommate.id,
      spaceId: space.id,
    });

    if (!consumed.ok) {
      return jsonError(consumed.reason, 409);
    }

    const weekKey = getCycleStartDate(
      toLocalDateString(new Date()),
      auth.household.rotationDay,
    );

    const completion = await store.createCompletion({
      householdId: auth.household.id,
      spaceId: space.id,
      roommateId: auth.roommate.id,
      weekKey,
      note,
      cameraLabel: cameraLabel || 'Cámara en vivo',
      challengeToken,
      images,
    });

    return NextResponse.json({ completion }, { status: 201 });
  } catch (error) {
    console.error('Error in POST /api/completions:', error);
    return jsonError('No se pudo registrar la prueba de limpieza.', 500);
  }
}
