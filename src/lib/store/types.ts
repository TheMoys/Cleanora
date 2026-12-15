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

export interface CompletionImageInput {
  buffer: Buffer;
  contentType: 'image/jpeg' | 'image/webp';
}

export interface CreateCompletionInput {
  householdId: string;
  spaceId: string;
  roommateId: string;
  weekKey: string;
  note: string;
  cameraLabel: string;
  challengeToken: string;
  images: CompletionImageInput[];
}

export interface CreateManualCompletionInput {
  householdId: string;
  spaceId: string;
  roommateId: string;
  verifiedByRoommateId: string;
  weekKey: string;
  note: string;
}

export interface DataStore {
  getMode(): 'supabase' | 'local';
  ensureInitialized(): Promise<Household>;
  getHousehold(): Promise<Household>;
  getHouseholdById(id: string): Promise<Household | null>;
  getHouseholdByInviteCode(code: string): Promise<Household | null>;
  createHousehold(input: {
    name: string;
    adminName: string;
    pinHash: string;
    includeDefaultSpaces: boolean;
  }): Promise<{ household: Household; admin: Roommate }>;
  updateHousehold(
    householdId: string,
    patch: {
      name?: string;
      rotationDay?: number;
      rotationOffset?: number;
      pinHash?: string;
    },
  ): Promise<Household>;

  listRoommates(householdId: string, includeInactive?: boolean): Promise<Roommate[]>;
  getRoommateById(id: string): Promise<Roommate | null>;
  createRoommate(input: {
    householdId: string;
    name: string;
    avatarColor: string;
    isAdmin?: boolean;
    inRotation?: boolean;
  }): Promise<Roommate>;
  updateRoommate(
    id: string,
    patch: {
      name?: string;
      avatarColor?: string;
      sortOrder?: number;
      isAdmin?: boolean;
      inRotation?: boolean;
      active?: boolean;
    },
  ): Promise<Roommate | null>;
  reorderRoommates(householdId: string, orderedIds: string[]): Promise<Roommate[]>;

  listSpaces(householdId: string, includeInactive?: boolean): Promise<Space[]>;
  getSpaceById(id: string): Promise<Space | null>;
  createSpace(input: {
    householdId: string;
    name: string;
    description: string;
    iconKey: SpaceIconKey;
    checklist: string[];
  }): Promise<Space>;
  updateSpace(
    id: string,
    patch: {
      name?: string;
      description?: string;
      iconKey?: SpaceIconKey;
      checklist?: string[];
      sortOrder?: number;
      active?: boolean;
    },
  ): Promise<Space | null>;
  reorderSpaces(householdId: string, orderedIds: string[]): Promise<Space[]>;

  listWeeklyOverrides(householdId: string, weekKey: string): Promise<WeeklyOverride[]>;
  upsertWeeklyOverride(input: {
    householdId: string;
    weekKey: string;
    spaceId: string;
    roommateId: string | null;
    updatedByRoommateId: string;
  }): Promise<WeeklyOverride>;
  clearWeeklyOverride(householdId: string, weekKey: string, spaceId?: string): Promise<void>;

  createCameraChallenge(input: {
    householdId: string;
    roommateId: string;
    spaceId: string;
    ttlSeconds?: number;
  }): Promise<CameraChallenge>;
  consumeCameraChallenge(input: {
    token: string;
    householdId: string;
    roommateId: string;
    spaceId: string;
  }): Promise<{ ok: true } | { ok: false; reason: string }>;

  createCompletion(input: CreateCompletionInput): Promise<CleaningCompletion>;
  createManualCompletion(input: CreateManualCompletionInput): Promise<CleaningCompletion>;
  listCompletions(householdId: string, limit?: number): Promise<CleaningCompletion[]>;
  listCompletionsForWeek(householdId: string, weekKey: string): Promise<CleaningCompletion[]>;

  listSupplies(householdId: string): Promise<SupplyItem[]>;
  createSupply(input: {
    householdId: string;
    name: string;
    category: SupplyCategory;
    urgency: SupplyUrgency;
    addedByRoommateId: string;
  }): Promise<SupplyItem>;
  updateSupply(
    householdId: string,
    id: string,
    patch: {
      status?: SupplyStatus;
      urgency?: SupplyUrgency;
      boughtByRoommateId?: string | null;
      boughtAt?: string | null;
    },
  ): Promise<SupplyItem | null>;
  deleteSupply(householdId: string, id: string): Promise<boolean>;
}
