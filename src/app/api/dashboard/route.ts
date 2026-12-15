import { connection, NextResponse } from 'next/server';
import { jsonError, normalizeAdminList, requireSession } from '@/lib/api-helpers';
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

    const [rawRoommates, spaces, supplies, history] = await Promise.all([
      store.listRoommates(household.id, false),
      store.listSpaces(household.id, false),
      store.listSupplies(household.id),
      store.listCompletions(household.id, 60),
    ]);

    const roommates = normalizeAdminList(rawRoommates);
    const currentUser = roommates.find((r) => r.id === roommate.id) ?? roommate;

    const todayStr = toLocalDateString(new Date());
    const currentCycleStart = getCycleStartDate(todayStr, household.rotationDay);
    const nextCycleStart = addDaysToDateString(currentCycleStart, 7);

    const [thisWeekOverrides, nextWeekOverrides, completionsThisWeek] = await Promise.all([
      store.listWeeklyOverrides(household.id, currentCycleStart),
      store.listWeeklyOverrides(household.id, nextCycleStart),
      store.listCompletionsForWeek(household.id, currentCycleStart),
    ]);

    const thisWeek = computeWeeklyRotation({
      spaces,
      roommates,
      cycleStartDate: currentCycleStart,
      anchorDate: household.anchorDate,
      rotationDay: household.rotationDay,
      rotationOffset: household.rotationOffset,
      overrides: thisWeekOverrides,
    });

    const nextWeek = computeWeeklyRotation({
      spaces,
      roommates,
      cycleStartDate: nextCycleStart,
      anchorDate: household.anchorDate,
      rotationDay: household.rotationDay,
      rotationOffset: household.rotationOffset,
      overrides: nextWeekOverrides,
    });

    const { nextRotationDate, daysRemaining } = getNextRotationInfo(
      todayStr,
      household.rotationDay,
    );

    const payload: DashboardPayload = {
      storageMode: getStorageMode(),
      currentUser,
      household: {
        id: household.id,
        name: household.name,
        inviteCode: household.inviteCode,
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
