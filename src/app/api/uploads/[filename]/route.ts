import fs from 'node:fs/promises';
import { NextResponse } from 'next/server';
import { jsonError, requireSession } from '@/lib/api-helpers';
import { getStore } from '@/lib/store';
import { getLocalUploadPath } from '@/lib/store/local-store';

const SAFE_FILENAME_RE = /^[a-zA-Z0-9_-]+\.(jpg|jpeg|webp)$/;

export async function GET(
  _request: Request,
  context: { params: Promise<{ filename: string }> },
) {
  try {
    const auth = await requireSession();
    if (!auth.ok) return auth.response;

    const { filename } = await context.params;
    if (!SAFE_FILENAME_RE.test(filename)) {
      return jsonError('Nombre de archivo no permitido.', 400);
    }

    const store = getStore();
    const completions = await store.listCompletions(auth.household.id, 500);
    const ownsFile = completions.some(
      (c) => c.photoPath === filename || c.photoPaths.includes(filename),
    );
    if (!ownsFile) {
      return jsonError('Imagen no encontrada.', 404);
    }

    const filePath = getLocalUploadPath(filename);
    const data = await fs.readFile(filePath);
    const contentType = filename.endsWith('.webp') ? 'image/webp' : 'image/jpeg';

    return new NextResponse(data, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'private, max-age=86400',
      },
    });
  } catch {
    return jsonError('Imagen no encontrada.', 404);
  }
}
