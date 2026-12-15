export type SpaceIconKey =
  | 'utensils'
  | 'bath'
  | 'sofa'
  | 'trash'
  | 'door'
  | 'sparkles'
  | 'washer'
  | 'sun';

export type SupplyCategory = 'Cocina' | 'Baño' | 'General';
export type SupplyUrgency = 'normal' | 'urgent';
export type SupplyStatus = 'missing' | 'bought';

export interface Household {
  id: string;
  name: string;
  inviteCode: string;
  pinHash: string;
  rotationDay: number; // 1 = Lunes .. 7 = Domingo
  rotationOffset: number;
  anchorDate: string; // YYYY-MM-DD
  createdAt: string;
}

export interface PublicHousehold {
  id: string;
  name: string;
  inviteCode: string;
  rotationDay: number;
  rotationOffset: number;
  anchorDate: string;
}

export interface Roommate {
  id: string;
  householdId: string;
  name: string;
  avatarColor: string;
  sortOrder: number;
  isAdmin: boolean;
  inRotation: boolean;
  active: boolean;
  createdAt: string;
}

export interface PublicRoommate {
  id: string;
  name: string;
  avatarColor: string;
  sortOrder: number;
}

export interface Space {
  id: string;
  householdId: string;
  name: string;
  description: string;
  iconKey: SpaceIconKey;
  checklist: string[];
  sortOrder: number;
  active: boolean;
  createdAt: string;
}

export interface CleaningCompletion {
  id: string;
  householdId: string;
  spaceId: string;
  roommateId: string;
  weekKey: string; // YYYY-MM-DD del inicio del ciclo
  photoPath: string;
  photoUrl: string;
  photoPaths: string[];
  photoUrls: string[];
  note: string;
  captureMethod: 'live_camera' | 'admin_manual';
  cameraLabel: string;
  verifiedByRoommateId: string | null;
  challengeToken: string;
  completedAt: string;
}

export interface SupplyItem {
  id: string;
  householdId: string;
  name: string;
  category: SupplyCategory;
  urgency: SupplyUrgency;
  status: SupplyStatus;
  addedByRoommateId: string | null;
  boughtByRoommateId: string | null;
  createdAt: string;
  boughtAt: string | null;
}

export interface CameraChallenge {
  token: string;
  householdId: string;
  roommateId: string;
  spaceId: string;
  createdAt: string;
  expiresAt: string;
  usedAt: string | null;
}

export interface WeeklyOverride {
  id: string;
  householdId: string;
  weekKey: string;
  spaceId: string;
  roommateId: string | null;
  updatedByRoommateId: string | null;
  updatedAt: string;
}

export interface WeeklyAssignment {
  space: Space;
  roommate: Roommate | null;
  automaticRoommate: Roommate | null;
  isManualOverride: boolean;
}

export interface WeekRotationSummary {
  weekKey: string;
  cycleStartDate: string;
  cycleEndDate: string;
  assignments: WeeklyAssignment[];
  restingRoommates: Roommate[];
  pausedRoommates: Roommate[];
}

export interface SessionUser {
  roommateId: string;
  householdId: string;
  name: string;
}

export interface DashboardPayload {
  storageMode: 'supabase' | 'local';
  currentUser: Roommate;
  household: PublicHousehold;
  roommates: Roommate[];
  spaces: Space[];
  thisWeek: WeekRotationSummary;
  nextWeek: WeekRotationSummary;
  daysUntilNextRotation: number;
  nextRotationDate: string;
  completionsThisWeek: CleaningCompletion[];
  history: CleaningCompletion[];
  supplies: SupplyItem[];
}
