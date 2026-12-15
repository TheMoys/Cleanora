import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { generateInviteCode, normalizeInviteCode } from '@/lib/invite-code';
import { getCycleStartDate, toLocalDateString } from '@/lib/rotation';
import { AVATAR_PALETTE, buildDefaultSeedData, buildDefaultSpaces } from '@/lib/store/seed';
import type {
  CreateCompletionInput,
  CreateManualCompletionInput,
  DataStore,
} from '@/lib/store/types';
import type {
  CameraChallenge,
  CleaningCompletion,
  Household,
  Roommate,
  Space,
  SpaceIconKey,
  SupplyCategory,
  SupplyItem,
  SupplyStatus,
  SupplyUrgency,
  WeeklyOverride,
} from '@/types/domain';

interface LocalDbSchema {
  households: Household[];
  roommates: Roommate[];
  spaces: Space[];
  completions: CleaningCompletion[];
  supplies: SupplyItem[];
  challenges: CameraChallenge[];
  weeklyOverrides: WeeklyOverride[];
}

const DATA_DIR = path.join(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'cleanora.json');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

let writeChain: Promise<unknown> = Promise.resolve();

function serializeWrite<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeChain.then(fn, fn);
  writeChain = next.catch(() => {});
  return next;
}

async function ensureDirs(): Promise<void> {
  if (process.env.VERCEL) {
    throw new Error(
      'Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en Vercel (recuerda hacer Redeploy tras guardarlas).',
    );
  }
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
}

async function readOrInitDb(): Promise<LocalDbSchema> {
  await ensureDirs();
  try {
    const raw = await fs.readFile(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LocalDbSchema> & { household?: Household };
    const rawHouseholds = Array.isArray(parsed.households)
      ? parsed.households
      : parsed.household
        ? [parsed.household]
        : [];
    const households = rawHouseholds.map((h) => ({
      ...h,
      inviteCode: h.inviteCode || 'DEMO26',
    }));

    const roommates = (parsed.roommates ?? []).map((r) => ({
      ...r,
      isAdmin: r.isAdmin ?? false,
      inRotation: r.inRotation ?? true,
    }));

    for (const h of households) {
      const hActive = roommates
        .filter((r) => r.householdId === h.id && r.active)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt));
      if (hActive.length > 0 && !hActive.some((r) => r.isAdmin)) {
        hActive[0].isAdmin = true;
      }
    }

    return {
      households,
      roommates,
      spaces: parsed.spaces ?? [],
      completions: parsed.completions ?? [],
      supplies: parsed.supplies ?? [],
      challenges: parsed.challenges ?? [],
      weeklyOverrides: parsed.weeklyOverrides ?? [],
    };
  } catch {
    const seed = buildDefaultSeedData();
    const initial: LocalDbSchema = {
      households: [seed.household],
      roommates: seed.roommates,
      spaces: seed.spaces,
      completions: [],
      supplies: seed.supplies,
      challenges: [],
      weeklyOverrides: [],
    };
    await writeDb(initial);
    return initial;
  }
}

async function writeDb(db: LocalDbSchema): Promise<void> {
  await ensureDirs();
  const tmpFile = `${DB_FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  await fs.rename(tmpFile, DB_FILE);
}

export class LocalJsonStore implements DataStore {
  getMode(): 'local' {
    return 'local';
  }

  async ensureInitialized(): Promise<Household> {
    return serializeWrite(async () => {
      const db = await readOrInitDb();
      return db.households[0];
    });
  }

  async getHousehold(): Promise<Household> {
    const db = await readOrInitDb();
    return db.households[0];
  }

  async getHouseholdById(id: string): Promise<Household | null> {
    const db = await readOrInitDb();
    return db.households.find((h) => h.id === id) ?? null;
  }

  async getHouseholdByInviteCode(code: string): Promise<Household | null> {
    const normalized = normalizeInviteCode(code);
    if (!normalized) return null;
    const db = await readOrInitDb();
    return db.households.find((h) => h.inviteCode.toUpperCase() === normalized) ?? null;
  }

  async createHousehold(input: {
    name: string;
    adminName: string;
    pinHash: string;
    includeDefaultSpaces: boolean;
  }): Promise<{ household: Household; admin: Roommate }> {
    return serializeWrite(async () => {
      const db = await readOrInitDb();
      const existingCodes = new Set(db.households.map((h) => h.inviteCode.toUpperCase()));
      let inviteCode = generateInviteCode(6);
      while (existingCodes.has(inviteCode)) {
        inviteCode = generateInviteCode(6);
      }

      const now = new Date();
      const nowIso = now.toISOString();
      const householdId = crypto.randomUUID();

      const household: Household = {
        id: householdId,
        name: input.name,
        inviteCode,
        pinHash: input.pinHash,
        rotationDay: 1,
        rotationOffset: 0,
        anchorDate: getCycleStartDate(toLocalDateString(now), 1),
        createdAt: nowIso,
      };

      const admin: Roommate = {
        id: crypto.randomUUID(),
        householdId,
        name: input.adminName,
        avatarColor: AVATAR_PALETTE[0],
        sortOrder: 0,
        isAdmin: true,
        inRotation: true,
        active: true,
        createdAt: nowIso,
      };

      db.households.push(household);
      db.roommates.push(admin);
      if (input.includeDefaultSpaces) {
        db.spaces.push(...buildDefaultSpaces(householdId, nowIso));
      } else {
        db.spaces.push({
          id: crypto.randomUUID(),
          householdId,
          name: 'Espacio común',
          description: 'Zona general del piso',
          iconKey: 'sparkles',
          checklist: [],
          sortOrder: 0,
          active: true,
          createdAt: nowIso,
        });
      }

      await writeDb(db);
      return { household, admin };
    });
  }

  async updateHousehold(
    householdId: string,
    patch: {
      name?: string;
      rotationDay?: number;
      rotationOffset?: number;
      pinHash?: string;
    },
  ): Promise<Household> {
    return serializeWrite(async () => {
      const db = await readOrInitDb();
      const idx = db.households.findIndex((h) => h.id === householdId);
      if (idx === -1) {
        throw new Error('Piso no encontrado');
      }
      db.households[idx] = {
        ...db.households[idx],
        ...(patch.name !== undefined ? { name: patch.name } : {}),
        ...(patch.rotationDay !== undefined ? { rotationDay: patch.rotationDay } : {}),
        ...(patch.rotationOffset !== undefined ? { rotationOffset: patch.rotationOffset } : {}),
        ...(patch.pinHash !== undefined ? { pinHash: patch.pinHash } : {}),
      };
      await writeDb(db);
      return db.households[idx];
    });
  }

  async listRoommates(householdId: string, includeInactive = false): Promise<Roommate[]> {
    const db = await readOrInitDb();
    return db.roommates
      .filter((r) => r.householdId === householdId && (includeInactive || r.active))
      .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt));
  }

  async getRoommateById(id: string): Promise<Roommate | null> {
    const db = await readOrInitDb();
    return db.roommates.find((r) => r.id === id) ?? null;
  }

  async createRoommate(input: {
    householdId: string;
    name: string;
    avatarColor: string;
    isAdmin?: boolean;
    inRotation?: boolean;
  }): Promise<Roommate> {
    return serializeWrite(async () => {
      const db = await readOrInitDb();
      const maxOrder = db.roommates.reduce((acc, r) => Math.max(acc, r.sortOrder), -1);
      const created: Roommate = {
        id: crypto.randomUUID(),
        householdId: input.householdId,
        name: input.name,
        avatarColor: input.avatarColor,
        sortOrder: maxOrder + 1,
        isAdmin: input.isAdmin ?? false,
        inRotation: input.inRotation ?? true,
        active: true,
        createdAt: new Date().toISOString(),
      };
      db.roommates.push(created);
      await writeDb(db);
      return created;
    });
  }

  async updateRoommate(
    id: string,
    patch: {
      name?: string;
      avatarColor?: string;
      sortOrder?: number;
      isAdmin?: boolean;
      inRotation?: boolean;
      active?: boolean;
    },
  ): Promise<Roommate | null> {
    return serializeWrite(async () => {
      const db = await readOrInitDb();
      const idx = db.roommates.findIndex((r) => r.id === id);
      if (idx === -1) return null;
      db.roommates[idx] = { ...db.roommates[idx], ...patch };
      await writeDb(db);
      return db.roommates[idx];
    });
  }

  async reorderRoommates(householdId: string, orderedIds: string[]): Promise<Roommate[]> {
    return serializeWrite(async () => {
      const db = await readOrInitDb();
      const orderMap = new Map(orderedIds.map((id, idx) => [id, idx]));
      let tail = orderedIds.length;
      for (const r of db.roommates) {
        if (r.householdId === householdId && r.active) {
          const nextOrder = orderMap.get(r.id);
          r.sortOrder = nextOrder !== undefined ? nextOrder : tail++;
        }
      }
      await writeDb(db);
      return db.roommates
        .filter((r) => r.householdId === householdId && r.active)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt));
    });
  }

  async listSpaces(householdId: string, includeInactive = false): Promise<Space[]> {
    const db = await readOrInitDb();
    return db.spaces
      .filter((s) => s.householdId === householdId && (includeInactive || s.active))
      .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt));
  }

  async getSpaceById(id: string): Promise<Space | null> {
    const db = await readOrInitDb();
    return db.spaces.find((s) => s.id === id) ?? null;
  }

  async createSpace(input: {
    householdId: string;
    name: string;
    description: string;
    iconKey: SpaceIconKey;
    checklist: string[];
  }): Promise<Space> {
    return serializeWrite(async () => {
      const db = await readOrInitDb();
      const maxOrder = db.spaces.reduce((acc, s) => Math.max(acc, s.sortOrder), -1);
      const created: Space = {
        id: crypto.randomUUID(),
        householdId: input.householdId,
        name: input.name,
        description: input.description,
        iconKey: input.iconKey,
        checklist: input.checklist,
        sortOrder: maxOrder + 1,
        active: true,
        createdAt: new Date().toISOString(),
      };
      db.spaces.push(created);
      await writeDb(db);
      return created;
    });
  }

  async updateSpace(
    id: string,
    patch: {
      name?: string;
      description?: string;
      iconKey?: SpaceIconKey;
      checklist?: string[];
      sortOrder?: number;
      active?: boolean;
    },
  ): Promise<Space | null> {
    return serializeWrite(async () => {
      const db = await readOrInitDb();
      const idx = db.spaces.findIndex((s) => s.id === id);
      if (idx === -1) return null;
      db.spaces[idx] = { ...db.spaces[idx], ...patch };
      await writeDb(db);
      return db.spaces[idx];
    });
  }

  async reorderSpaces(householdId: string, orderedIds: string[]): Promise<Space[]> {
    return serializeWrite(async () => {
      const db = await readOrInitDb();
      const orderMap = new Map(orderedIds.map((id, idx) => [id, idx]));
      let tail = orderedIds.length;
      for (const s of db.spaces) {
        if (s.householdId === householdId && s.active) {
          const nextOrder = orderMap.get(s.id);
          s.sortOrder = nextOrder !== undefined ? nextOrder : tail++;
        }
      }
      await writeDb(db);
      return db.spaces
        .filter((s) => s.householdId === householdId && s.active)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt));
    });
  }

  async listWeeklyOverrides(householdId: string, weekKey: string): Promise<WeeklyOverride[]> {
    const db = await readOrInitDb();
    return db.weeklyOverrides.filter(
      (o) => o.householdId === householdId && o.weekKey === weekKey,
    );
  }

  async upsertWeeklyOverride(input: {
    householdId: string;
    weekKey: string;
    spaceId: string;
    roommateId: string | null;
    updatedByRoommateId: string;
  }): Promise<WeeklyOverride> {
    return serializeWrite(async () => {
      const db = await readOrInitDb();
      const nowIso = new Date().toISOString();
      const idx = db.weeklyOverrides.findIndex(
        (o) =>
          o.householdId === input.householdId &&
          o.weekKey === input.weekKey &&
          o.spaceId === input.spaceId,
      );
      if (idx >= 0) {
        db.weeklyOverrides[idx] = {
          ...db.weeklyOverrides[idx],
          roommateId: input.roommateId,
          updatedByRoommateId: input.updatedByRoommateId,
          updatedAt: nowIso,
        };
        await writeDb(db);
        return db.weeklyOverrides[idx];
      }
      const created: WeeklyOverride = {
        id: crypto.randomUUID(),
        householdId: input.householdId,
        weekKey: input.weekKey,
        spaceId: input.spaceId,
        roommateId: input.roommateId,
        updatedByRoommateId: input.updatedByRoommateId,
        updatedAt: nowIso,
      };
      db.weeklyOverrides.push(created);
      await writeDb(db);
      return created;
    });
  }

  async clearWeeklyOverride(
    householdId: string,
    weekKey: string,
    spaceId?: string,
  ): Promise<void> {
    return serializeWrite(async () => {
      const db = await readOrInitDb();
      db.weeklyOverrides = db.weeklyOverrides.filter((o) => {
        if (o.householdId !== householdId || o.weekKey !== weekKey) return true;
        if (spaceId) return o.spaceId !== spaceId;
        return false;
      });
      await writeDb(db);
    });
  }

  async createCameraChallenge(input: {
    householdId: string;
    roommateId: string;
    spaceId: string;
    ttlSeconds?: number;
  }): Promise<CameraChallenge> {
    return serializeWrite(async () => {
      const db = await readOrInitDb();
      const now = Date.now();
      const ttl = (input.ttlSeconds ?? 90) * 1000;
      const challenge: CameraChallenge = {
        token: crypto.randomBytes(24).toString('base64url'),
        householdId: input.householdId,
        roommateId: input.roommateId,
        spaceId: input.spaceId,
        createdAt: new Date(now).toISOString(),
        expiresAt: new Date(now + ttl).toISOString(),
        usedAt: null,
      };
      // Purgar retos caducados antiguos
      db.challenges = db.challenges
        .filter((c) => new Date(c.expiresAt).getTime() > now - 300_000)
        .concat(challenge);
      await writeDb(db);
      return challenge;
    });
  }

  async consumeCameraChallenge(input: {
    token: string;
    householdId: string;
    roommateId: string;
    spaceId: string;
  }): Promise<{ ok: true } | { ok: false; reason: string }> {
    return serializeWrite(async () => {
      const db = await readOrInitDb();
      const idx = db.challenges.findIndex((c) => c.token === input.token);
      if (idx === -1) {
        return { ok: false, reason: 'Token de cámara inválido o inexistente.' };
      }
      const challenge = db.challenges[idx];
      if (challenge.usedAt) {
        return { ok: false, reason: 'Esta captura ya fue utilizada.' };
      }
      if (
        challenge.householdId !== input.householdId ||
        challenge.roommateId !== input.roommateId ||
        challenge.spaceId !== input.spaceId
      ) {
        return { ok: false, reason: 'El token de cámara no corresponde a este usuario o espacio.' };
      }
      if (new Date(challenge.expiresAt).getTime() < Date.now()) {
        return { ok: false, reason: 'La sesión de cámara caducó. Haz una foto nueva.' };
      }
      db.challenges[idx] = { ...challenge, usedAt: new Date().toISOString() };
      await writeDb(db);
      return { ok: true };
    });
  }

  async createCompletion(input: CreateCompletionInput): Promise<CleaningCompletion> {
    return serializeWrite(async () => {
      const db = await readOrInitDb();
      const id = crypto.randomUUID();
      await ensureDirs();

      const photoPaths: string[] = [];
      const photoUrls: string[] = [];

      await Promise.all(
        input.images.map(async (img, idx) => {
          const ext = img.contentType === 'image/webp' ? 'webp' : 'jpg';
          const filename = `${id}-${idx + 1}.${ext}`;
          await fs.writeFile(path.join(UPLOADS_DIR, filename), img.buffer);
          photoPaths[idx] = filename;
          photoUrls[idx] = `/api/uploads/${filename}`;
        }),
      );

      const completion: CleaningCompletion = {
        id,
        householdId: input.householdId,
        spaceId: input.spaceId,
        roommateId: input.roommateId,
        weekKey: input.weekKey,
        photoPath: photoPaths[0],
        photoUrl: photoUrls[0],
        photoPaths,
        photoUrls,
        note: input.note,
        captureMethod: 'live_camera',
        cameraLabel: input.cameraLabel,
        verifiedByRoommateId: null,
        challengeToken: input.challengeToken,
        completedAt: new Date().toISOString(),
      };
      db.completions.unshift(completion);
      await writeDb(db);
      return completion;
    });
  }

  async createManualCompletion(
    input: CreateManualCompletionInput,
  ): Promise<CleaningCompletion> {
    return serializeWrite(async () => {
      const db = await readOrInitDb();
      const completion: CleaningCompletion = {
        id: crypto.randomUUID(),
        householdId: input.householdId,
        spaceId: input.spaceId,
        roommateId: input.roommateId,
        weekKey: input.weekKey,
        photoPath: '',
        photoUrl: '',
        photoPaths: [],
        photoUrls: [],
        note: input.note,
        captureMethod: 'admin_manual',
        cameraLabel: 'Validado por admin',
        verifiedByRoommateId: input.verifiedByRoommateId,
        challengeToken: `admin-manual-${crypto.randomUUID()}`,
        completedAt: new Date().toISOString(),
      };
      db.completions.unshift(completion);
      await writeDb(db);
      return completion;
    });
  }

  async listCompletions(householdId: string, limit = 50): Promise<CleaningCompletion[]> {
    const db = await readOrInitDb();
    return db.completions
      .filter((c) => c.householdId === householdId)
      .sort((a, b) => b.completedAt.localeCompare(a.completedAt))
      .slice(0, limit)
      .map((c) => ({
        ...c,
        photoPaths: c.photoPaths?.length ? c.photoPaths : c.photoPath ? [c.photoPath] : [],
        photoUrls: c.photoUrls?.length ? c.photoUrls : c.photoUrl ? [c.photoUrl] : [],
        verifiedByRoommateId: c.verifiedByRoommateId ?? null,
      }));
  }

  async listCompletionsForWeek(householdId: string, weekKey: string): Promise<CleaningCompletion[]> {
    const db = await readOrInitDb();
    return db.completions
      .filter((c) => c.householdId === householdId && c.weekKey === weekKey)
      .sort((a, b) => b.completedAt.localeCompare(a.completedAt))
      .map((c) => ({
        ...c,
        photoPaths: c.photoPaths?.length ? c.photoPaths : c.photoPath ? [c.photoPath] : [],
        photoUrls: c.photoUrls?.length ? c.photoUrls : c.photoUrl ? [c.photoUrl] : [],
        verifiedByRoommateId: c.verifiedByRoommateId ?? null,
      }));
  }

  async listSupplies(householdId: string): Promise<SupplyItem[]> {
    const db = await readOrInitDb();
    return db.supplies
      .filter((item) => item.householdId === householdId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async createSupply(input: {
    householdId: string;
    name: string;
    category: SupplyCategory;
    urgency: SupplyUrgency;
    addedByRoommateId: string;
  }): Promise<SupplyItem> {
    return serializeWrite(async () => {
      const db = await readOrInitDb();
      const item: SupplyItem = {
        id: crypto.randomUUID(),
        householdId: input.householdId,
        name: input.name,
        category: input.category,
        urgency: input.urgency,
        status: 'missing',
        addedByRoommateId: input.addedByRoommateId,
        boughtByRoommateId: null,
        createdAt: new Date().toISOString(),
        boughtAt: null,
      };
      db.supplies.unshift(item);
      await writeDb(db);
      return item;
    });
  }

  async updateSupply(
    householdId: string,
    id: string,
    patch: {
      status?: SupplyStatus;
      urgency?: SupplyUrgency;
      boughtByRoommateId?: string | null;
      boughtAt?: string | null;
    },
  ): Promise<SupplyItem | null> {
    return serializeWrite(async () => {
      const db = await readOrInitDb();
      const idx = db.supplies.findIndex((s) => s.id === id && s.householdId === householdId);
      if (idx === -1) return null;
      db.supplies[idx] = { ...db.supplies[idx], ...patch };
      await writeDb(db);
      return db.supplies[idx];
    });
  }

  async deleteSupply(householdId: string, id: string): Promise<boolean> {
    return serializeWrite(async () => {
      const db = await readOrInitDb();
      const prevLen = db.supplies.length;
      db.supplies = db.supplies.filter((s) => !(s.id === id && s.householdId === householdId));
      if (db.supplies.length === prevLen) return false;
      await writeDb(db);
      return true;
    });
  }
}

export function getLocalUploadPath(filename: string): string {
  return path.join(UPLOADS_DIR, filename);
}
