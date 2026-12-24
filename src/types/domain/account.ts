import type { EntityId, MutationInput, Versioned } from "../common";

export interface Account extends Versioned {
  readonly id: EntityId;
  readonly email: string;
  readonly phone: string;
  fullName: string;
  avatarUrl?: string;
}

export interface UpdateAccountInput extends MutationInput {
  expectedUserId?: EntityId;
  fullName?: string;
  avatarUrl?: string | null;
}

export interface ChangePasswordInput extends UpdateAccountInput {
  currentPassword: string;
  newPassword: string;
}
