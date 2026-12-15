import crypto from 'node:crypto';
import { hashPin } from '@/lib/auth';
import { getCycleStartDate, toLocalDateString } from '@/lib/rotation';
import type { Household, Roommate, Space, SupplyItem } from '@/types/domain';

export const AVATAR_PALETTE = [
  '#0F766E',
  '#0369A1',
  '#B45309',
  '#7C3AED',
  '#BE185D',
  '#1D4ED8',
];

export function buildDefaultSpaces(householdId: string, nowIso: string): Space[] {
  return [
    {
      id: crypto.randomUUID(),
      householdId,
      name: 'Cocina',
      description: 'Encimera, vitro, fregadero y suelo',
      iconKey: 'utensils',
      checklist: [
        'Limpiar encimera y vitrocerámica',
        'Vaciar y limpiar el fregadero',
        'Barrer y fregar el suelo',
      ],
      sortOrder: 0,
      active: true,
      createdAt: nowIso,
    },
    {
      id: crypto.randomUUID(),
      householdId,
      name: 'Baño común',
      description: 'Lavabo, ducha, WC y espejo',
      iconKey: 'bath',
      checklist: [
        'Desinfectar WC y lavabo',
        'Limpiar espejo y grifería',
        'Fregar suelo y revisar alfombrilla',
      ],
      sortOrder: 1,
      active: true,
      createdAt: nowIso,
    },
    {
      id: crypto.randomUUID(),
      householdId,
      name: 'Salón y comedor',
      description: 'Mesa, sofá, polvo y suelo',
      iconKey: 'sofa',
      checklist: [
        'Recoger mesa y cojines del sofá',
        'Quitar polvo de muebles',
        'Barrer o aspirar y fregar',
      ],
      sortOrder: 2,
      active: true,
      createdAt: nowIso,
    },
    {
      id: crypto.randomUUID(),
      householdId,
      name: 'Pasillo y basura',
      description: 'Recibidor, cubos y reciclaje',
      iconKey: 'trash',
      checklist: [
        'Bajar orgánica, envases, vidrio y cartón',
        'Cambiar bolsas de los cubos',
        'Barrer y fregar el pasillo',
      ],
      sortOrder: 3,
      active: true,
      createdAt: nowIso,
    },
  ];
}

export function buildDefaultSeedData(): {
  household: Household;
  roommates: Roommate[];
  spaces: Space[];
  supplies: SupplyItem[];
} {
  const now = new Date();
  const nowIso = now.toISOString();
  const anchorDate = getCycleStartDate(toLocalDateString(now), 1);
  const householdId = crypto.randomUUID();

  const household: Household = {
    id: householdId,
    name: 'Nuestro Piso',
    inviteCode: 'DEMO26',
    pinHash: hashPin('1234'),
    rotationDay: 1, // Lunes
    rotationOffset: 0,
    anchorDate,
    createdAt: nowIso,
  };

  const roommates: Roommate[] = [
    {
      id: crypto.randomUUID(),
      householdId,
      name: 'Diego',
      avatarColor: '#0F766E',
      sortOrder: 0,
      isAdmin: true,
      inRotation: true,
      active: true,
      createdAt: nowIso,
    },
    {
      id: crypto.randomUUID(),
      householdId,
      name: 'Laura',
      avatarColor: '#0369A1',
      sortOrder: 1,
      isAdmin: false,
      inRotation: true,
      active: true,
      createdAt: nowIso,
    },
    {
      id: crypto.randomUUID(),
      householdId,
      name: 'Marcos',
      avatarColor: '#B45309',
      sortOrder: 2,
      isAdmin: false,
      inRotation: true,
      active: true,
      createdAt: nowIso,
    },
    {
      id: crypto.randomUUID(),
      householdId,
      name: 'Sofía',
      avatarColor: '#7C3AED',
      sortOrder: 3,
      isAdmin: false,
      inRotation: true,
      active: true,
      createdAt: nowIso,
    },
  ];

  const spaces = buildDefaultSpaces(householdId, nowIso);

  const supplies: SupplyItem[] = [
    {
      id: crypto.randomUUID(),
      householdId,
      name: 'Lavavajillas líquido',
      category: 'Cocina',
      urgency: 'urgent',
      status: 'missing',
      addedByRoommateId: roommates[1].id,
      boughtByRoommateId: null,
      createdAt: nowIso,
      boughtAt: null,
    },
    {
      id: crypto.randomUUID(),
      householdId,
      name: 'Bolsas de basura 30L',
      category: 'General',
      urgency: 'normal',
      status: 'missing',
      addedByRoommateId: roommates[2].id,
      boughtByRoommateId: null,
      createdAt: nowIso,
      boughtAt: null,
    },
    {
      id: crypto.randomUUID(),
      householdId,
      name: 'Limpiador antical baño',
      category: 'Baño',
      urgency: 'normal',
      status: 'missing',
      addedByRoommateId: roommates[0].id,
      boughtByRoommateId: null,
      createdAt: nowIso,
      boughtAt: null,
    },
  ];

  return { household, roommates, spaces, supplies };
}
