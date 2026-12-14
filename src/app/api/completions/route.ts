import { NextResponse } from 'next/server';
import { jsonError, requireSession } from '@/lib/api-helpers';
import { getCycleStartDate, toLocalDateString } from '@/lib/rotation';
import { getStore } from '@/lib/store';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function detectSupportedImageMime(buf: Buffer): 'image/jpeg' | 'image/webp' | null {
  if (buf.length < 12) return null;
  // JPEG magic bytes: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  // WebP magic bytes: RIFF....WEBP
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
    const imageEntry = formData.get('image');

    if (!challengeToken || !spaceId || !(imageEntry instanceof Blob)) {
      return jsonError('Faltan datos obligatorios de la captura en vivo.', 400);
    }

    if (imageEntry.size === 0 || imageEntry.size > MAX_IMAGE_BYTES) {
      return jsonError('La imagen debe pesar entre 1 byte y 5 MB.', 400);
    }

    const arrayBuffer = await imageEntry.arrayBuffer();
    const imageBuffer = Buffer.from(arrayBuffer);
    const contentType = detectSupportedImageMime(imageBuffer);
    if (!contentType) {
      return jsonError('Formato de imagen no válido (solo JPEG o WebP de cámara).', 400);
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
      imageBuffer,
      contentType,
    });

    return NextResponse.json({ completion }, { status: 201 });
  } catch (error) {
    console.error('Error in POST /api/completions:', error);
    return jsonError('No se pudo registrar la prueba de limpieza.', 500);
  }
}
