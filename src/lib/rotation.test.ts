import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addDaysToDateString,
  computeWeeklyRotation,
  getCycleStartDate,
} from './rotation.ts';
import type { Roommate, Space, WeeklyOverride } from '../types/domain.ts';

function makeRoommates(count: number): Roommate[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `r-${idx + 1}`,
    householdId: 'h-1',
    name: `Persona ${idx + 1}`,
    avatarColor: '#0F766E',
    sortOrder: idx,
    isAdmin: idx === 0,
    inRotation: true,
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  }));
}

function makeSpaces(count: number): Space[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `s-${idx + 1}`,
    householdId: 'h-1',
    name: `Espacio ${idx + 1}`,
    description: '',
    iconKey: 'sparkles',
    checklist: [],
    sortOrder: idx,
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  }));
}

test('getCycleStartDate calcula el inicio semanal según el día de rotación', () => {
  // 2026-12-16 es miércoles (día ISO 3)
  assert.equal(getCycleStartDate('2026-12-16', 1), '2026-12-14'); // Lunes
  assert.equal(getCycleStartDate('2026-12-16', 3), '2026-12-16'); // Miércoles
  assert.equal(getCycleStartDate('2026-12-16', 7), '2026-12-13'); // Domingo previo
});

test('rotación cíclica 4 compañeros x 4 espacios sin colisiones durante 4 semanas', () => {
  const roommates = makeRoommates(4);
  const spaces = makeSpaces(4);
  const anchor = '2026-12-14';

  const seenPerSpace = new Map<string, Set<string>>();
  for (let week = 0; week < 4; week += 1) {
    const cycleStart = addDaysToDateString(anchor, week * 7);
    const res = computeWeeklyRotation({
      spaces,
      roommates,
      cycleStartDate: cycleStart,
      anchorDate: anchor,
      rotationDay: 1,
      rotationOffset: 0,
    });

    const assignedThisWeek = new Set(res.assignments.map((a) => a.roommate?.id));
    assert.equal(assignedThisWeek.size, 4);
    assert.equal(res.restingRoommates.length, 0);

    for (const a of res.assignments) {
      const set = seenPerSpace.get(a.space.id) ?? new Set<string>();
      set.add(a.roommate!.id);
      seenPerSpace.set(a.space.id, set);
    }
  }

  for (const space of spaces) {
    assert.equal(seenPerSpace.get(space.id)?.size, 4);
  }
});

test('más compañeros que espacios genera semana libre rotatoria', () => {
  const roommates = makeRoommates(5);
  const spaces = makeSpaces(3);
  const anchor = '2026-12-14';

  const restingOrder: string[] = [];
  for (let week = 0; week < 5; week += 1) {
    const cycleStart = addDaysToDateString(anchor, week * 7);
    const res = computeWeeklyRotation({
      spaces,
      roommates,
      cycleStartDate: cycleStart,
      anchorDate: anchor,
      rotationDay: 1,
      rotationOffset: 0,
    });
    assert.equal(res.restingRoommates.length, 2);
    restingOrder.push(res.restingRoommates.map((r) => r.id).join(','));
  }

  // En 5 semanas no deben descansar siempre los mismos
  assert.equal(new Set(restingOrder).size, 5);
});

test('más espacios que compañeros reparte todos los espacios', () => {
  const roommates = makeRoommates(2);
  const spaces = makeSpaces(4);
  const res = computeWeeklyRotation({
    spaces,
    roommates,
    cycleStartDate: '2026-12-14',
    anchorDate: '2026-12-14',
    rotationDay: 1,
    rotationOffset: 1,
  });

  assert.equal(res.assignments.length, 4);
  assert.ok(res.assignments.every((a) => a.roommate !== null));
  assert.equal(res.restingRoommates.length, 0);
});

test('compañero de viaje (inRotation=false) queda excluido de la rotación automática', () => {
  const roommates = makeRoommates(4);
  roommates[1].inRotation = false;
  const spaces = makeSpaces(3);

  const res = computeWeeklyRotation({
    spaces,
    roommates,
    cycleStartDate: '2026-12-14',
    anchorDate: '2026-12-14',
    rotationDay: 1,
    rotationOffset: 0,
  });

  assert.equal(res.pausedRoommates.length, 1);
  assert.equal(res.pausedRoommates[0].id, 'r-2');
  assert.ok(res.assignments.every((a) => a.roommate?.id !== 'r-2'));
  assert.equal(res.restingRoommates.length, 0);
});

test('override manual reasigna o deja sin asignar manteniendo automaticRoommate', () => {
  const roommates = makeRoommates(3);
  const spaces = makeSpaces(3);
  const overrides: WeeklyOverride[] = [
    {
      id: 'ov-1',
      householdId: 'h-1',
      weekKey: '2026-12-14',
      spaceId: 's-1',
      roommateId: 'r-3',
      updatedByRoommateId: 'r-1',
      updatedAt: '2026-12-14T10:00:00.000Z',
    },
    {
      id: 'ov-2',
      householdId: 'h-1',
      weekKey: '2026-12-14',
      spaceId: 's-2',
      roommateId: null,
      updatedByRoommateId: 'r-1',
      updatedAt: '2026-12-14T10:00:00.000Z',
    },
  ];

  const res = computeWeeklyRotation({
    spaces,
    roommates,
    cycleStartDate: '2026-12-14',
    anchorDate: '2026-12-14',
    rotationDay: 1,
    rotationOffset: 0,
    overrides,
  });

  assert.equal(res.assignments[0].isManualOverride, true);
  assert.equal(res.assignments[0].roommate?.id, 'r-3');
  assert.equal(res.assignments[0].automaticRoommate?.id, 'r-1');

  assert.equal(res.assignments[1].isManualOverride, true);
  assert.equal(res.assignments[1].roommate, null);
  assert.equal(res.assignments[1].automaticRoommate?.id, 'r-2');

  assert.equal(res.assignments[2].isManualOverride, false);
  assert.equal(res.assignments[2].roommate?.id, 'r-3');
});

test('el orden configurado (sortOrder) en espacios y compañeros determina la rotación', () => {
  const roommates = makeRoommates(3);
  const spaces = makeSpaces(3);

  // Invertir orden de espacios: s-3 primero, s-2 segundo, s-1 tercero
  spaces[0].sortOrder = 2;
  spaces[1].sortOrder = 1;
  spaces[2].sortOrder = 0;

  const res = computeWeeklyRotation({
    spaces,
    roommates,
    cycleStartDate: '2026-12-14',
    anchorDate: '2026-12-14',
    rotationDay: 1,
    rotationOffset: 0,
  });

  assert.equal(res.assignments[0].space.id, 's-3');
  assert.equal(res.assignments[0].roommate?.id, 'r-1');
  assert.equal(res.assignments[2].space.id, 's-1');
  assert.equal(res.assignments[2].roommate?.id, 'r-3');
});
