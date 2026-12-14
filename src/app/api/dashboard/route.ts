import { connection, NextResponse } from 'next/server';
import { jsonError, requireSession } from '@/lib/api-helpers';
import {
  addDaysToDateString,
  computeWeeklyRotation,
  getCycleStartDate,
  getNextRotationInfo,
  toLocalDateString,
} from '@/lib/rotation';
import { getStorageMode, getStore } from '@/lib/store';
import type { DashboardPayload } from '@/types/domain';

export async function GET() {
  await connection();
  try {
    const auth = await requireSession();
    if (!auth.ok) return auth.response;

    const store = getStore();
    const { household, roommate } = auth;

    const [roommates, spaces, supplies, history] = await Promise.all([
      store.listRoommates(household.id, false),
      store.listSpaces(household.id, false),
      store.listSupplies(household.id),
      store.listCompletions(household.id, 60),
    ]);

    const todayStr = toLocalDateString(new Date());
    const currentCycleStart = getCycleStartDate(todayStr, household.rotationDay);
    const nextCycleStart = addDaysToDateString(currentCycleStart, 7);

    const thisWeek = computeWeeklyRotation({
      spaces,
      roommates,
      cycleStartDate: currentCycleStart,
      anchorDate: household.anchorDate,
      rotationDay: household.rotationDay,
      rotationOffset: household.rotationOffset,
    });

    const nextWeek = computeWeeklyRotation({
      spaces,
      roommates,
      cycleStartDate: nextCycleStart,
      anchorDate: household.anchorDate,
      rotationDay: household.rotationDay,
      rotationOffset: household.rotationOffset,
    });

    const completionsThisWeek = await store.listCompletionsForWeek(
      household.id,
      thisWeek.weekKey,
    );

    const { nextRotationDate, daysRemaining } = getNextRotationInfo(
      todayStr,
      household.rotationDay,
    );

    const payload: DashboardPayload = {
      storageMode: getStorageMode(),
      currentUser: roommate,
      household: {
        id: household.id,
        name: household.name,
        rotationDay: household.rotationDay,
        rotationOffset: household.rotationOffset,
        anchorDate: household.anchorDate,
      },
      roommates,
      spaces,
      thisWeek,
      nextWeek,
      daysUntilNextRotation: daysRemaining,
      nextRotationDate,
      completionsThisWeek,
      history,
      supplies,
    };

    return NextResponse.json(payload);
  } catch (error) {
    console.error('Error in GET /api/dashboard:', error);
    return jsonError('No se pudo cargar el tablero del piso.', 500);
  }
}
