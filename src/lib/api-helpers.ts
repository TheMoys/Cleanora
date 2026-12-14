import { NextResponse } from 'next/server';
import { getSessionFromCookies } from '@/lib/auth';
import { getStore } from '@/lib/store';
import type { Household, Roommate, SessionUser } from '@/types/domain';

export function jsonError(message: string, status = 400): NextResponse {
  return NextResponse.json({ error: message }, { status });
}

export function isHttpsRequest(request: Request): boolean {
  const proto = request.headers.get('x-forwarded-proto');
  if (proto) {
    return proto.split(',')[0].trim() === 'https';
  }
  return request.url.startsWith('https://');
}

export async function requireSession(): Promise<
  | { ok: true; session: SessionUser; roommate: Roommate; household: Household }
  | { ok: false; response: NextResponse }
> {
  const session = await getSessionFromCookies();
  if (!session) {
    return { ok: false, response: jsonError('Sesión no iniciada.', 401) };
  }

  const store = getStore();
  const household = await store.ensureInitialized();
  if (household.id !== session.householdId) {
    return { ok: false, response: jsonError('Sesión inválida para este piso.', 401) };
  }

  const roommate = await store.getRoommateById(session.roommateId);
  if (!roommate || !roommate.active || roommate.householdId !== household.id) {
    return { ok: false, response: jsonError('Usuario inactivo o no encontrado.', 401) };
  }

  return { ok: true, session, roommate, household };
}
