import type {
  Roommate,
  Space,
  WeeklyAssignment,
  WeeklyOverride,
  WeekRotationSummary,
} from '@/types/domain';

const MS_PER_DAY = 86_400_000;

export const WEEKDAY_LABELS: Record<number, string> = {
  1: 'Lunes',
  2: 'Martes',
  3: 'Miércoles',
  4: 'Jueves',
  5: 'Viernes',
  6: 'Sábado',
  7: 'Domingo',
};

export function toLocalDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateStringUTC(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
}

export function formatUTCDateString(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysToDateString(dateStr: string, days: number): string {
  const utc = parseDateStringUTC(dateStr);
  utc.setUTCDate(utc.getUTCDate() + days);
  return formatUTCDateString(utc);
}

export function diffDays(fromDateStr: string, toDateStr: string): number {
  const from = parseDateStringUTC(fromDateStr);
  const to = parseDateStringUTC(toDateStr);
  return Math.round((to.getTime() - from.getTime()) / MS_PER_DAY);
}

/**
 * Devuelve el día ISO (1 = Lunes .. 7 = Domingo) para una fecha YYYY-MM-DD.
 */
export function getIsoWeekday(dateStr: string): number {
  const utc = parseDateStringUTC(dateStr);
  const day = utc.getUTCDay();
  return day === 0 ? 7 : day;
}

/**
 * Calcula el inicio (YYYY-MM-DD) del ciclo semanal que contiene a `dateStr`,
 * comenzando en `rotationDay` (1 = Lunes .. 7 = Domingo).
 */
export function getCycleStartDate(dateStr: string, rotationDay: number): string {
  const normalizedRotation = Math.min(7, Math.max(1, Math.round(rotationDay || 1)));
  const weekday = getIsoWeekday(dateStr);
  const daysSinceStart = (weekday - normalizedRotation + 7) % 7;
  return addDaysToDateString(dateStr, -daysSinceStart);
}

export function getNextRotationInfo(todayStr: string, rotationDay: number): {
  nextRotationDate: string;
  daysRemaining: number;
} {
  const cycleStart = getCycleStartDate(todayStr, rotationDay);
  const nextRotationDate = addDaysToDateString(cycleStart, 7);
  const daysRemaining = Math.max(1, diffDays(todayStr, nextRotationDate));
  return { nextRotationDate, daysRemaining };
}

/**
 * Calcula de forma determinista las asignaciones de espacios a compañeros para un ciclo dado.
 * Si hay más compañeros que espacios, los restantes descansan esa semana y van rotando.
 * Si hay más espacios que compañeros, los compañeros se reparten los espacios de forma equilibrada.
 */
export function computeWeeklyRotation(params: {
  spaces: Space[];
  roommates: Roommate[];
  cycleStartDate: string;
  anchorDate: string;
  rotationDay: number;
  rotationOffset: number;
  overrides?: WeeklyOverride[];
}): WeekRotationSummary {
  const activeSpaces = params.spaces
    .filter((s) => s.active)
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'es'));

  const activeRoommates = params.roommates
    .filter((r) => r.active)
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'es'));

  const rotatingRoommates = activeRoommates.filter((r) => r.inRotation);
  const pausedRoommates = activeRoommates.filter((r) => !r.inRotation);
  const roommateById = new Map(activeRoommates.map((r) => [r.id, r]));
  const overrideBySpace = new Map((params.overrides ?? []).map((o) => [o.spaceId, o]));

  const anchorCycleStart = getCycleStartDate(params.anchorDate, params.rotationDay);
  const weeksDiff = Math.round(diffDays(anchorCycleStart, params.cycleStartDate) / 7);
  const totalShift = weeksDiff + (params.rotationOffset || 0);

  const assignments: WeeklyAssignment[] = [];
  const assignedIds = new Set<string>();

  const n = rotatingRoommates.length;
  for (let i = 0; i < activeSpaces.length; i += 1) {
    const space = activeSpaces[i];
    const automaticRoommate =
      n === 0 ? null : rotatingRoommates[(((i + totalShift) % n) + n) % n];

    const override = overrideBySpace.get(space.id);
    const roommate = override
      ? override.roommateId
        ? (roommateById.get(override.roommateId) ?? null)
        : null
      : automaticRoommate;

    if (roommate) {
      assignedIds.add(roommate.id);
    }

    assignments.push({
      space,
      roommate,
      automaticRoommate,
      isManualOverride: Boolean(override),
    });
  }

  const restingRoommates = rotatingRoommates.filter((r) => !assignedIds.has(r.id));

  return {
    weekKey: params.cycleStartDate,
    cycleStartDate: params.cycleStartDate,
    cycleEndDate: addDaysToDateString(params.cycleStartDate, 6),
    assignments,
    restingRoommates,
    pausedRoommates,
  };
}
