import crypto from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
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

type Row = Record<string, unknown>;

function mapHousehold(row: Row): Household {
  const rawId = String(row.id);
  const rawCode = row.invite_code ? String(row.invite_code).trim().toUpperCase() : '';
  return {
    id: rawId,
    name: String(row.name),
    inviteCode: rawCode || rawId.replace(/-/g, '').slice(0, 6).toUpperCase(),
    pinHash: String(row.pin_hash),
    rotationDay: Number(row.rotation_day),
    rotationOffset: Number(row.rotation_offset),
    anchorDate: String(row.anchor_date),
    createdAt: String(row.created_at),
  };
}

function mapRoommate(row: Row): Roommate {
  return {
    id: String(row.id),
    householdId: String(row.household_id),
    name: String(row.name),
    avatarColor: String(row.avatar_color),
    sortOrder: Number(row.sort_order),
    isAdmin: row.is_admin === undefined ? false : Boolean(row.is_admin),
    inRotation: row.in_rotation === undefined ? true : Boolean(row.in_rotation),
    active: Boolean(row.active),
    createdAt: String(row.created_at),
  };
}

function mapWeeklyOverride(row: Row): WeeklyOverride {
  return {
    id: String(row.id),
    householdId: String(row.household_id),
    weekKey: String(row.week_key),
    spaceId: String(row.space_id),
    roommateId: row.roommate_id ? String(row.roommate_id) : null,
    updatedByRoommateId: row.updated_by_roommate_id ? String(row.updated_by_roommate_id) : null,
    updatedAt: String(row.updated_at),
  };
}

function mapSpace(row: Row): Space {
  const rawChecklist = Array.isArray(row.checklist) ? row.checklist : [];
  return {
    id: String(row.id),
    householdId: String(row.household_id),
    name: String(row.name),
    description: String(row.description ?? ''),
    iconKey: (row.icon_key as SpaceIconKey) || 'sparkles',
    checklist: rawChecklist.map((item) => String(item)),
    sortOrder: Number(row.sort_order),
    active: Boolean(row.active),
    createdAt: String(row.created_at),
  };
}

function mapCompletion(row: Row): CleaningCompletion {
  const photoPath = String(row.photo_path);
  const photoUrl = String(row.photo_url);
  const rawPaths = Array.isArray(row.photo_paths)
    ? row.photo_paths.map((item) => String(item)).filter(Boolean)
    : [];
  const rawUrls = Array.isArray(row.photo_urls)
    ? row.photo_urls.map((item) => String(item)).filter(Boolean)
    : [];

  return {
    id: String(row.id),
    householdId: String(row.household_id),
    spaceId: String(row.space_id),
    roommateId: String(row.roommate_id),
    weekKey: String(row.week_key),
    photoPath,
    photoUrl,
    photoPaths: rawPaths.length > 0 ? rawPaths : photoPath ? [photoPath] : [],
    photoUrls: rawUrls.length > 0 ? rawUrls : photoUrl ? [photoUrl] : [],
    note: String(row.note ?? ''),
    captureMethod: row.capture_method === 'admin_manual' ? 'admin_manual' : 'live_camera',
    cameraLabel: String(row.camera_label ?? 'Cámara en vivo'),
    verifiedByRoommateId: row.verified_by_roommate_id ? String(row.verified_by_roommate_id) : null,
    challengeToken: String(row.challenge_token),
    completedAt: String(row.completed_at),
  };
}

function mapSupply(row: Row): SupplyItem {
  return {
    id: String(row.id),
    householdId: String(row.household_id),
    name: String(row.name),
    category: (row.category as SupplyCategory) || 'General',
    urgency: (row.urgency as SupplyUrgency) || 'normal',
    status: (row.status as SupplyStatus) || 'missing',
    addedByRoommateId: row.added_by_roommate_id ? String(row.added_by_roommate_id) : null,
    boughtByRoommateId: row.bought_by_roommate_id ? String(row.bought_by_roommate_id) : null,
    createdAt: String(row.created_at),
    boughtAt: row.bought_at ? String(row.bought_at) : null,
  };
}

export class SupabaseStore implements DataStore {
  private client: SupabaseClient;

  constructor(url: string, serviceRoleKey: string) {
    this.client = createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  getMode(): 'supabase' {
    return 'supabase';
  }

  async ensureInitialized(): Promise<Household> {
    const { data, error } = await this.client
      .from('households')
      .select('*')
      .order('created_at', { ascending: true })
      .limit(1);

    if (error) {
      throw new Error(`Error consultando Supabase households: ${error.message}`);
    }

    if (data && data.length > 0) {
      return mapHousehold(data[0] as Row);
    }

    const seed = buildDefaultSeedData();
    const { error: hErr } = await this.client.from('households').insert({
      id: seed.household.id,
      name: seed.household.name,
      invite_code: seed.household.inviteCode,
      pin_hash: seed.household.pinHash,
      rotation_day: seed.household.rotationDay,
      rotation_offset: seed.household.rotationOffset,
      anchor_date: seed.household.anchorDate,
    });
    if (hErr) throw new Error(`Error creando household inicial: ${hErr.message}`);

    const { error: rErr } = await this.client.from('roommates').insert(
      seed.roommates.map((r) => ({
        id: r.id,
        household_id: r.householdId,
        name: r.name,
        avatar_color: r.avatarColor,
        sort_order: r.sortOrder,
        is_admin: r.isAdmin,
        in_rotation: r.inRotation,
        active: r.active,
      })),
    );
    if (rErr) throw new Error(`Error creando roommates iniciales: ${rErr.message}`);

    const { error: sErr } = await this.client.from('spaces').insert(
      seed.spaces.map((s) => ({
        id: s.id,
        household_id: s.householdId,
        name: s.name,
        description: s.description,
        icon_key: s.iconKey,
        checklist: s.checklist,
        sort_order: s.sortOrder,
        active: s.active,
      })),
    );
    if (sErr) throw new Error(`Error creando spaces iniciales: ${sErr.message}`);

    const { error: supErr } = await this.client.from('supply_items').insert(
      seed.supplies.map((item) => ({
        id: item.id,
        household_id: item.householdId,
        name: item.name,
        category: item.category,
        urgency: item.urgency,
        status: item.status,
        added_by_roommate_id: item.addedByRoommateId,
      })),
    );
    if (supErr) throw new Error(`Error creando supplies iniciales: ${supErr.message}`);

    return seed.household;
  }

  async getHousehold(): Promise<Household> {
    return this.ensureInitialized();
  }

  async getHouseholdById(id: string): Promise<Household | null> {
    const { data, error } = await this.client
      .from('households')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throw new Error(`Error consultando household: ${error.message}`);
    }
    return data ? mapHousehold(data as Row) : null;
  }

  async getHouseholdByInviteCode(code: string): Promise<Household | null> {
    const normalized = normalizeInviteCode(code);
    if (!normalized) return null;

    const { data, error } = await this.client
      .from('households')
      .select('*')
      .eq('invite_code', normalized)
      .maybeSingle();

    if (error) {
      throw new Error(`Error buscando piso por código: ${error.message}`);
    }
    return data ? mapHousehold(data as Row) : null;
  }

  async createHousehold(input: {
    name: string;
    adminName: string;
    pinHash: string;
    includeDefaultSpaces: boolean;
  }): Promise<{ household: Household; admin: Roommate }> {
    const now = new Date();
    const nowIso = now.toISOString();
    const anchorDate = getCycleStartDate(toLocalDateString(now), 1);

    let createdRow: Row | null = null;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const inviteCode = generateInviteCode(6);
      const { data, error } = await this.client
        .from('households')
        .insert({
          name: input.name,
          invite_code: inviteCode,
          pin_hash: input.pinHash,
          rotation_day: 1,
          rotation_offset: 0,
          anchor_date: anchorDate,
        })
        .select('*')
        .single();

      if (!error && data) {
        createdRow = data as Row;
        break;
      }
      if (error && !error.message.toLowerCase().includes('duplicate')) {
        throw new Error(`Error creando piso: ${error.message}`);
      }
    }

    if (!createdRow) {
      throw new Error('No se pudo generar un código único para el piso. Inténtalo otra vez.');
    }

    const household = mapHousehold(createdRow);

    const { data: adminRow, error: rErr } = await this.client
      .from('roommates')
      .insert({
        household_id: household.id,
        name: input.adminName,
        avatar_color: AVATAR_PALETTE[0],
        sort_order: 0,
        is_admin: true,
        in_rotation: true,
        active: true,
      })
      .select('*')
      .single();

    if (rErr || !adminRow) {
      throw new Error(`Error creando administrador del piso: ${rErr?.message ?? 'desconocido'}`);
    }

    const spacesToInsert = input.includeDefaultSpaces
      ? buildDefaultSpaces(household.id, nowIso)
      : [
          {
            id: crypto.randomUUID(),
            householdId: household.id,
            name: 'Espacio común',
            description: 'Zona general del piso',
            iconKey: 'sparkles',
            checklist: [],
            sortOrder: 0,
            active: true,
            createdAt: nowIso,
          },
        ];

    const { error: sErr } = await this.client.from('spaces').insert(
      spacesToInsert.map((s) => ({
        household_id: s.householdId,
        name: s.name,
        description: s.description,
        icon_key: s.iconKey,
        checklist: s.checklist,
        sort_order: s.sortOrder,
        active: s.active,
      })),
    );
    if (sErr) {
      throw new Error(`Error creando espacios iniciales: ${sErr.message}`);
    }

    return { household, admin: mapRoommate(adminRow as Row) };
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
    const updatePayload: Record<string, unknown> = {};
    if (patch.name !== undefined) updatePayload.name = patch.name;
    if (patch.rotationDay !== undefined) updatePayload.rotation_day = patch.rotationDay;
    if (patch.rotationOffset !== undefined) updatePayload.rotation_offset = patch.rotationOffset;
    if (patch.pinHash !== undefined) updatePayload.pin_hash = patch.pinHash;

    const { data, error } = await this.client
      .from('households')
      .update(updatePayload)
      .eq('id', householdId)
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message || 'No se pudo actualizar el piso');
    }
    return mapHousehold(data as Row);
  }

  async listRoommates(householdId: string, includeInactive = false): Promise<Roommate[]> {
    let query = this.client
      .from('roommates')
      .select('*')
      .eq('household_id', householdId)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (!includeInactive) {
      query = query.eq('active', true);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => mapRoommate(row as Row));
  }

  async getRoommateById(id: string): Promise<Roommate | null> {
    const { data, error } = await this.client
      .from('roommates')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapRoommate(data as Row) : null;
  }

  async createRoommate(input: {
    householdId: string;
    name: string;
    avatarColor: string;
    isAdmin?: boolean;
    inRotation?: boolean;
  }): Promise<Roommate> {
    const existing = await this.listRoommates(input.householdId, true);
    const maxOrder = existing.reduce((acc, r) => Math.max(acc, r.sortOrder), -1);

    const { data, error } = await this.client
      .from('roommates')
      .insert({
        household_id: input.householdId,
        name: input.name,
        avatar_color: input.avatarColor,
        sort_order: maxOrder + 1,
        is_admin: input.isAdmin ?? false,
        in_rotation: input.inRotation ?? true,
        active: true,
      })
      .select('*')
      .single();

    if (error || !data) throw new Error(error?.message || 'No se pudo crear el compañero');
    return mapRoommate(data as Row);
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
    const payload: Record<string, unknown> = {};
    if (patch.name !== undefined) payload.name = patch.name;
    if (patch.avatarColor !== undefined) payload.avatar_color = patch.avatarColor;
    if (patch.sortOrder !== undefined) payload.sort_order = patch.sortOrder;
    if (patch.isAdmin !== undefined) payload.is_admin = patch.isAdmin;
    if (patch.inRotation !== undefined) payload.in_rotation = patch.inRotation;
    if (patch.active !== undefined) payload.active = patch.active;

    const { data, error } = await this.client
      .from('roommates')
      .update(payload)
      .eq('id', id)
      .select('*')
      .maybeSingle();

    if (error) throw new Error(error.message);
    return data ? mapRoommate(data as Row) : null;
  }

  async reorderRoommates(householdId: string, orderedIds: string[]): Promise<Roommate[]> {
    const current = await this.listRoommates(householdId, false);
    const orderMap = new Map(orderedIds.map((id, idx) => [id, idx]));
    let tail = orderedIds.length;
    await Promise.all(
      current.map((r) => {
        const nextOrder = orderMap.get(r.id);
        const sortOrder = nextOrder !== undefined ? nextOrder : tail++;
        return this.client
          .from('roommates')
          .update({ sort_order: sortOrder })
          .eq('id', r.id)
          .eq('household_id', householdId);
      }),
    );
    return this.listRoommates(householdId, false);
  }

  async listSpaces(householdId: string, includeInactive = false): Promise<Space[]> {
    let query = this.client
      .from('spaces')
      .select('*')
      .eq('household_id', householdId)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (!includeInactive) {
      query = query.eq('active', true);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => mapSpace(row as Row));
  }

  async getSpaceById(id: string): Promise<Space | null> {
    const { data, error } = await this.client
      .from('spaces')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapSpace(data as Row) : null;
  }

  async createSpace(input: {
    householdId: string;
    name: string;
    description: string;
    iconKey: SpaceIconKey;
    checklist: string[];
  }): Promise<Space> {
    const existing = await this.listSpaces(input.householdId, true);
    const maxOrder = existing.reduce((acc, s) => Math.max(acc, s.sortOrder), -1);

    const { data, error } = await this.client
      .from('spaces')
      .insert({
        household_id: input.householdId,
        name: input.name,
        description: input.description,
        icon_key: input.iconKey,
        checklist: input.checklist,
        sort_order: maxOrder + 1,
        active: true,
      })
      .select('*')
      .single();

    if (error || !data) throw new Error(error?.message || 'No se pudo crear el espacio');
    return mapSpace(data as Row);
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
    const payload: Record<string, unknown> = {};
    if (patch.name !== undefined) payload.name = patch.name;
    if (patch.description !== undefined) payload.description = patch.description;
    if (patch.iconKey !== undefined) payload.icon_key = patch.iconKey;
    if (patch.checklist !== undefined) payload.checklist = patch.checklist;
    if (patch.sortOrder !== undefined) payload.sort_order = patch.sortOrder;
    if (patch.active !== undefined) payload.active = patch.active;

    const { data, error } = await this.client
      .from('spaces')
      .update(payload)
      .eq('id', id)
      .select('*')
      .maybeSingle();

    if (error) throw new Error(error.message);
    return data ? mapSpace(data as Row) : null;
  }

  async createCameraChallenge(input: {
    householdId: string;
    roommateId: string;
    spaceId: string;
    ttlSeconds?: number;
  }): Promise<CameraChallenge> {
    const token = crypto.randomBytes(24).toString('base64url');
    const now = Date.now();
    const expiresAt = new Date(now + (input.ttlSeconds ?? 90) * 1000).toISOString();

    const { data, error } = await this.client
      .from('camera_challenges')
      .insert({
        token,
        household_id: input.householdId,
        roommate_id: input.roommateId,
        space_id: input.spaceId,
        expires_at: expiresAt,
      })
      .select('*')
      .single();

    if (error || !data) throw new Error(error?.message || 'No se pudo crear reto de cámara');

    const row = data as Row;
    return {
      token: String(row.token),
      householdId: String(row.household_id),
      roommateId: String(row.roommate_id),
      spaceId: String(row.space_id),
      createdAt: String(row.created_at),
      expiresAt: String(row.expires_at),
      usedAt: row.used_at ? String(row.used_at) : null,
    };
  }

  async consumeCameraChallenge(input: {
    token: string;
    householdId: string;
    roommateId: string;
    spaceId: string;
  }): Promise<{ ok: true } | { ok: false; reason: string }> {
    const nowIso = new Date().toISOString();
    const { data: updated, error } = await this.client
      .from('camera_challenges')
      .update({ used_at: nowIso })
      .eq('token', input.token)
      .eq('household_id', input.householdId)
      .eq('roommate_id', input.roommateId)
      .eq('space_id', input.spaceId)
      .is('used_at', null)
      .gt('expires_at', nowIso)
      .select('token');

    if (error) {
      return { ok: false, reason: error.message };
    }
    if (updated && updated.length > 0) {
      return { ok: true };
    }

    const { data: existing } = await this.client
      .from('camera_challenges')
      .select('used_at, expires_at')
      .eq('token', input.token)
      .maybeSingle();

    if (!existing) {
      return { ok: false, reason: 'Token de cámara inválido o inexistente.' };
    }
    if ((existing as Row).used_at) {
      return { ok: false, reason: 'Esta captura ya fue utilizada.' };
    }
    return { ok: false, reason: 'La sesión de cámara caducó o no corresponde a este espacio.' };
  }

  async createCompletion(input: CreateCompletionInput): Promise<CleaningCompletion> {
    const id = crypto.randomUUID();
    const photoPaths: string[] = [];
    const photoUrls: string[] = [];

    await Promise.all(
      input.images.map(async (img, idx) => {
        const ext = img.contentType === 'image/webp' ? 'webp' : 'jpg';
        const storagePath = `${input.householdId}/${input.weekKey}/${id}-${idx + 1}.${ext}`;

        const { error: uploadError } = await this.client.storage
          .from('cleaning-proofs')
          .upload(storagePath, img.buffer, {
            contentType: img.contentType,
            upsert: false,
          });

        if (uploadError) {
          throw new Error(`Error subiendo prueba a Storage: ${uploadError.message}`);
        }

        const { data: pubData } = this.client.storage
          .from('cleaning-proofs')
          .getPublicUrl(storagePath);

        photoPaths[idx] = storagePath;
        photoUrls[idx] = pubData.publicUrl;
      }),
    );

    const { data, error } = await this.client
      .from('cleaning_completions')
      .insert({
        id,
        household_id: input.householdId,
        space_id: input.spaceId,
        roommate_id: input.roommateId,
        week_key: input.weekKey,
        photo_path: photoPaths[0],
        photo_url: photoUrls[0],
        photo_paths: photoPaths,
        photo_urls: photoUrls,
        note: input.note,
        capture_method: 'live_camera',
        camera_label: input.cameraLabel,
        challenge_token: input.challengeToken,
      })
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message || 'No se pudo guardar la limpieza');
    }
    return mapCompletion(data as Row);
  }

  async createManualCompletion(
    input: CreateManualCompletionInput,
  ): Promise<CleaningCompletion> {
    const id = crypto.randomUUID();
    const { data, error } = await this.client
      .from('cleaning_completions')
      .insert({
        id,
        household_id: input.householdId,
        space_id: input.spaceId,
        roommate_id: input.roommateId,
        week_key: input.weekKey,
        photo_path: '',
        photo_url: '',
        photo_paths: [],
        photo_urls: [],
        note: input.note,
        capture_method: 'admin_manual',
        camera_label: 'Validado por admin',
        verified_by_roommate_id: input.verifiedByRoommateId,
        challenge_token: `admin-manual-${crypto.randomUUID()}`,
      })
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message || 'No se pudo registrar la validación manual');
    }
    return mapCompletion(data as Row);
  }

  async listCompletions(householdId: string, limit = 50): Promise<CleaningCompletion[]> {
    const { data, error } = await this.client
      .from('cleaning_completions')
      .select('*')
      .eq('household_id', householdId)
      .order('completed_at', { ascending: false })
      .limit(limit);

    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => mapCompletion(row as Row));
  }

  async listCompletionsForWeek(householdId: string, weekKey: string): Promise<CleaningCompletion[]> {
    const { data, error } = await this.client
      .from('cleaning_completions')
      .select('*')
      .eq('household_id', householdId)
      .eq('week_key', weekKey)
      .order('completed_at', { ascending: false });

    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => mapCompletion(row as Row));
  }

  async listSupplies(householdId: string): Promise<SupplyItem[]> {
    const { data, error } = await this.client
      .from('supply_items')
      .select('*')
      .eq('household_id', householdId)
      .order('created_at', { ascending: false });

    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => mapSupply(row as Row));
  }

  async createSupply(input: {
    householdId: string;
    name: string;
    category: SupplyCategory;
    urgency: SupplyUrgency;
    addedByRoommateId: string;
  }): Promise<SupplyItem> {
    const { data, error } = await this.client
      .from('supply_items')
      .insert({
        household_id: input.householdId,
        name: input.name,
        category: input.category,
        urgency: input.urgency,
        status: 'missing',
        added_by_roommate_id: input.addedByRoommateId,
      })
      .select('*')
      .single();

    if (error || !data) throw new Error(error?.message || 'No se pudo añadir el artículo');
    return mapSupply(data as Row);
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
    const payload: Record<string, unknown> = {};
    if (patch.status !== undefined) payload.status = patch.status;
    if (patch.urgency !== undefined) payload.urgency = patch.urgency;
    if (patch.boughtByRoommateId !== undefined) payload.bought_by_roommate_id = patch.boughtByRoommateId;
    if (patch.boughtAt !== undefined) payload.bought_at = patch.boughtAt;

    const { data, error } = await this.client
      .from('supply_items')
      .update(payload)
      .eq('id', id)
      .eq('household_id', householdId)
      .select('*')
      .maybeSingle();

    if (error) throw new Error(error.message);
    return data ? mapSupply(data as Row) : null;
  }

  async deleteSupply(householdId: string, id: string): Promise<boolean> {
    const { error, count } = await this.client
      .from('supply_items')
      .delete({ count: 'exact' })
      .eq('id', id)
      .eq('household_id', householdId);

    if (error) throw new Error(error.message);
    return (count ?? 0) > 0;
  }

  async reorderSpaces(householdId: string, orderedIds: string[]): Promise<Space[]> {
    const current = await this.listSpaces(householdId, false);
    const orderMap = new Map(orderedIds.map((id, idx) => [id, idx]));
    let tail = orderedIds.length;
    await Promise.all(
      current.map((s) => {
        const nextOrder = orderMap.get(s.id);
        const sortOrder = nextOrder !== undefined ? nextOrder : tail++;
        return this.client
          .from('spaces')
          .update({ sort_order: sortOrder })
          .eq('id', s.id)
          .eq('household_id', householdId);
      }),
    );
    return this.listSpaces(householdId, false);
  }

  async listWeeklyOverrides(householdId: string, weekKey: string): Promise<WeeklyOverride[]> {
    const { data, error } = await this.client
      .from('weekly_overrides')
      .select('*')
      .eq('household_id', householdId)
      .eq('week_key', weekKey);

    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => mapWeeklyOverride(row as Row));
  }

  async upsertWeeklyOverride(input: {
    householdId: string;
    weekKey: string;
    spaceId: string;
    roommateId: string | null;
    updatedByRoommateId: string;
  }): Promise<WeeklyOverride> {
    const nowIso = new Date().toISOString();
    const { data, error } = await this.client
      .from('weekly_overrides')
      .upsert(
        {
          household_id: input.householdId,
          week_key: input.weekKey,
          space_id: input.spaceId,
          roommate_id: input.roommateId,
          updated_by_roommate_id: input.updatedByRoommateId,
          updated_at: nowIso,
        },
        { onConflict: 'household_id,week_key,space_id' },
      )
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message || 'No se pudo guardar la asignación manual');
    }
    return mapWeeklyOverride(data as Row);
  }

  async clearWeeklyOverride(
    householdId: string,
    weekKey: string,
    spaceId?: string,
  ): Promise<void> {
    let query = this.client
      .from('weekly_overrides')
      .delete()
      .eq('household_id', householdId)
      .eq('week_key', weekKey);

    if (spaceId) {
      query = query.eq('space_id', spaceId);
    }

    const { error } = await query;
    if (error) throw new Error(error.message);
  }
}
