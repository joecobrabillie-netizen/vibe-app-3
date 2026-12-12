import { sanitizeUserText, getQuestXpReward } from './vibeRules.ts';
import {
  clampTargetSteps,
  isQuestExpired,
  SIDEQUEST_DIFFICULTY_META,
  SIDEQUEST_DURATION_PRESETS,
  type SidequestDurationPresetId,
} from './sidequests.ts';
import type {
  CollectiveQuestCadence,
  LocalizedText,
  QuestDifficulty,
  QuestScope,
} from '../types/vibe.ts';

export type CollectiveProofType = 'milestone_log' | 'creative_note' | 'community_post';
export type CollectiveTeamRole = 'leader' | 'member';
export type CollectiveInviteStatus = 'pending' | 'accepted' | 'declined';
export type CollectiveTeamStatus = 'active' | 'completed';

export const MAX_COLLECTIVE_TEAM_MEMBERS = 12;
export const MAX_COLLECTIVE_STEP_DELTA = 2;

export interface CollectiveCadenceMeta {
  id: CollectiveQuestCadence;
  scope: QuestScope;
  defaultDurationPreset: SidequestDurationPresetId;
  labelFr: string;
  labelEn: string;
  pillClass: string;
}

export const COLLECTIVE_CADENCE_META: Record<CollectiveQuestCadence, CollectiveCadenceMeta> = {
  daily: {
    id: 'daily',
    scope: 'daily',
    defaultDurationPreset: '24h',
    labelFr: 'Quotidienne',
    labelEn: 'Daily',
    pillClass: 'bg-[#FFF0A6] text-[#14141F] border-[#14141F]',
  },
  weekly: {
    id: 'weekly',
    scope: 'weekly',
    defaultDurationPreset: '7d',
    labelFr: 'Hebdomadaire',
    labelEn: 'Weekly',
    pillClass: 'bg-[#DCD0FF] text-[#14141F] border-[#14141F]',
  },
  event: {
    id: 'event',
    scope: 'event',
    defaultDurationPreset: '48h',
    labelFr: 'Événementielle',
    labelEn: 'Event',
    pillClass: 'bg-[#FFB4A2] text-[#14141F] border-[#14141F]',
  },
};

export interface CollectiveTeamMember {
  uid: string;
  profileId: string;
  displayName: string;
  username: string;
  avatarUrl: string;
  role: CollectiveTeamRole;
  contributionsCount: number;
  stepsContributed: number;
  joinedAt: string;
  eligibleForReward: boolean;
  rewardedAt: string | null;
}

export interface CollectiveContribution {
  id: string;
  teamId: string;
  questId: string;
  contributorUid: string;
  contributorId: string;
  contributorName: string;
  contributorUsername: string;
  proofType: CollectiveProofType;
  proofSummary: string;
  verificationCode: string;
  stepsDelta: number;
  createdAt: string;
}

export interface CollectiveTeamInvite {
  id: string;
  teamId: string;
  questId: string;
  questTitle: LocalizedText | string;
  teamName: string;
  communityId: string | null;
  inviterUid: string;
  inviterName: string;
  inviteeUid: string;
  inviteeId: string;
  inviteeName: string;
  inviteeUsername: string;
  status: CollectiveInviteStatus;
  createdAt: string;
}

export interface CollectiveQuestMessage {
  id: string;
  teamId: string;
  questId: string;
  authorUid: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatarUrl: string;
  body: string;
  createdAt: string;
}

export interface CollectiveTeamSummary {
  id: string;
  questId: string;
  teamName: string;
  communityId: string | null;
  creatorUid: string;
  status: CollectiveTeamStatus;
  rewardDistributed: boolean;
  collectiveSteps: number;
  targetSteps: number;
  completedAt: string | null;
  members: CollectiveTeamMember[];
  contributions: CollectiveContribution[];
  invites: CollectiveTeamInvite[];
  messages: CollectiveQuestMessage[];
}

export interface CommunityMemberCandidate {
  uid: string;
  profileId: string;
  displayName: string;
  username: string;
  avatarUrl: string;
  ageGroup: '15-17' | '18-30';
  communityIds: string[];
}

export interface CollectiveProgressMetrics {
  current: number;
  target: number;
  percent: number;
  isGoalReached: boolean;
  isCompleted: boolean;
}

export function computeCollectiveProgress(input: {
  collectiveSteps: number;
  targetSteps: number;
  status: CollectiveTeamStatus;
  rewardDistributed: boolean;
}): CollectiveProgressMetrics {
  const target = clampTargetSteps(input.targetSteps);
  const current = Math.max(0, Math.floor(Number.isFinite(input.collectiveSteps) ? input.collectiveSteps : 0));
  const isCompleted = input.status === 'completed' || input.rewardDistributed;
  const percent = isCompleted
    ? 100
    : Math.min(100, Math.max(0, Math.round((current / target) * 100)));

  return {
    current: isCompleted ? Math.max(current, target) : current,
    target,
    percent,
    isGoalReached: current >= target,
    isCompleted,
  };
}

export function selectEligibleRewardRecipients(
  members: readonly CollectiveTeamMember[]
): CollectiveTeamMember[] {
  return members.filter((m) => m.contributionsCount >= 1 && m.stepsContributed >= 1 && !m.rewardedAt);
}

export function canValidateCollectiveTeam(input: {
  viewerUid: string | null;
  team: CollectiveTeamSummary;
  expiresAt?: string | null;
  nowMs?: number;
}): { canValidate: boolean; reason?: string } {
  if (!input.viewerUid) {
    return { canValidate: false, reason: 'auth_required' };
  }
  if (input.team.rewardDistributed || input.team.status === 'completed') {
    return { canValidate: false, reason: 'rewards_already_distributed' };
  }
  if (isQuestExpired(input.expiresAt, input.nowMs)) {
    return { canValidate: false, reason: 'quest_expired' };
  }
  const member = input.team.members.find((m) => m.uid === input.viewerUid);
  if (!member) {
    return { canValidate: false, reason: 'not_team_member' };
  }
  if (input.team.collectiveSteps < clampTargetSteps(input.team.targetSteps)) {
    return { canValidate: false, reason: 'objective_incomplete' };
  }
  const eligible = selectEligibleRewardRecipients(input.team.members);
  if (eligible.length === 0) {
    return { canValidate: false, reason: 'no_verified_contributions' };
  }
  return { canValidate: true };
}

export interface CreateCollectiveQuestInput {
  title: string;
  description: string;
  detailedDescription?: string;
  cadence: CollectiveQuestCadence;
  difficulty: QuestDifficulty;
  category: string;
  communityId: string;
  teamName: string;
  durationPreset?: SidequestDurationPresetId;
  objectiveLabel: string;
  targetSteps: number;
  conditions: string[];
  invitedProfileIds?: string[];
}

export type CreateCollectiveQuestErrorKey =
  | 'questTitleShort'
  | 'minLength'
  | 'questObjectiveRequired'
  | 'questCategoryRequired'
  | 'questConditionsRequired'
  | 'collectiveTeamNameRequired'
  | 'collectiveCommunityRequired'
  | 'unsafeContactInfo';

export function validateCreateCollectiveQuestInput(
  raw: CreateCollectiveQuestInput
):
  | {
      ok: true;
      sanitized: {
        title: string;
        description: string;
        detailedDescription: string;
        cadence: CollectiveQuestCadence;
        scope: QuestScope;
        difficulty: QuestDifficulty;
        category: string;
        communityId: string;
        teamName: string;
        durationPreset: SidequestDurationPresetId;
        durationLabel: LocalizedText;
        expiresAt: string;
        objectiveLabel: string;
        targetSteps: number;
        conditions: string[];
        invitedProfileIds: string[];
        xpReward: number;
      };
    }
  | { ok: false; errorKey: CreateCollectiveQuestErrorKey } {
  const title = raw.title.trim().slice(0, 120);
  const description = raw.description.trim().slice(0, 320);
  const detailedDescription = (raw.detailedDescription?.trim() || description).slice(0, 800);
  const category = raw.category.trim().slice(0, 60);
  const communityId = raw.communityId.trim().slice(0, 80);
  const teamName = raw.teamName.trim().slice(0, 60);
  const objectiveLabel = raw.objectiveLabel.trim().slice(0, 120);
  const conditions = raw.conditions
    .map((c) => c.trim().slice(0, 160))
    .filter((c) => c.length > 0)
    .slice(0, 6);

  if (title.length < 5) return { ok: false, errorKey: 'questTitleShort' };
  if (description.length < 8) return { ok: false, errorKey: 'minLength' };
  if (!category) return { ok: false, errorKey: 'questCategoryRequired' };
  if (!communityId) return { ok: false, errorKey: 'collectiveCommunityRequired' };
  if (teamName.length < 3) return { ok: false, errorKey: 'collectiveTeamNameRequired' };
  if (objectiveLabel.length < 3) return { ok: false, errorKey: 'questObjectiveRequired' };
  if (conditions.length === 0) return { ok: false, errorKey: 'questConditionsRequired' };

  const allText = [
    title,
    description,
    detailedDescription,
    category,
    teamName,
    objectiveLabel,
    ...conditions,
  ];
  if (allText.some((txt) => !sanitizeUserText(txt).safe)) {
    return { ok: false, errorKey: 'unsafeContactInfo' };
  }

  const cadence: CollectiveQuestCadence =
    raw.cadence in COLLECTIVE_CADENCE_META ? raw.cadence : 'weekly';
  const cadenceMeta = COLLECTIVE_CADENCE_META[cadence];
  const difficulty: QuestDifficulty =
    raw.difficulty in SIDEQUEST_DIFFICULTY_META ? raw.difficulty : 'medium';

  const preset =
    SIDEQUEST_DURATION_PRESETS.find((p) => p.id === raw.durationPreset) ??
    SIDEQUEST_DURATION_PRESETS.find((p) => p.id === cadenceMeta.defaultDurationPreset) ??
    SIDEQUEST_DURATION_PRESETS[2];

  const targetSteps = Math.max(2, Math.min(20, clampTargetSteps(raw.targetSteps)));
  const expiresAt = new Date(Date.now() + preset.hours * 3_600_000).toISOString();
  const xpReward = getQuestXpReward(cadenceMeta.scope, difficulty);
  const invitedProfileIds = Array.from(
    new Set(
      (raw.invitedProfileIds ?? [])
        .map((id) => id.trim())
        .filter((id) => id.length > 0)
    )
  ).slice(0, MAX_COLLECTIVE_TEAM_MEMBERS - 1);

  return {
    ok: true,
    sanitized: {
      title,
      description,
      detailedDescription,
      cadence,
      scope: cadenceMeta.scope,
      difficulty,
      category,
      communityId,
      teamName,
      durationPreset: preset.id,
      durationLabel: { fr: preset.labelFr, en: preset.labelEn },
      expiresAt,
      objectiveLabel,
      targetSteps,
      conditions,
      invitedProfileIds,
      xpReward,
    },
  };
}

export interface CollectiveContributionInput {
  proofType: CollectiveProofType;
  proofSummary: string;
  stepsDelta: number;
}

export type CollectiveContributionErrorKey =
  | 'contributionSummaryShort'
  | 'contributionInvalidType'
  | 'unsafeContactInfo';

const VALID_PROOF_TYPES = new Set<CollectiveProofType>([
  'milestone_log',
  'creative_note',
  'community_post',
]);

export function validateContributionInput(raw: {
  proofType: unknown;
  proofSummary: unknown;
  stepsDelta: unknown;
}):
  | { ok: true; value: CollectiveContributionInput }
  | { ok: false; errorKey: CollectiveContributionErrorKey } {
  const proofTypeRaw = typeof raw.proofType === 'string' ? raw.proofType : 'milestone_log';
  if (!VALID_PROOF_TYPES.has(proofTypeRaw as CollectiveProofType)) {
    return { ok: false, errorKey: 'contributionInvalidType' };
  }
  const proofSummary = typeof raw.proofSummary === 'string' ? raw.proofSummary.trim().slice(0, 280) : '';
  if (proofSummary.length < 8) {
    return { ok: false, errorKey: 'contributionSummaryShort' };
  }
  if (!sanitizeUserText(proofSummary).safe) {
    return { ok: false, errorKey: 'unsafeContactInfo' };
  }

  const deltaNum = typeof raw.stepsDelta === 'number' ? Math.floor(raw.stepsDelta) : 1;
  const stepsDelta = Math.max(1, Math.min(MAX_COLLECTIVE_STEP_DELTA, Number.isFinite(deltaNum) ? deltaNum : 1));

  return {
    ok: true,
    value: {
      proofType: proofTypeRaw as CollectiveProofType,
      proofSummary,
      stepsDelta,
    },
  };
}

export function validateMissionMessageInput(
  rawBody: unknown
): { ok: true; body: string } | { ok: false; errorKey: 'missionMessageShort' | 'unsafeContactInfo' } {
  const body = typeof rawBody === 'string' ? rawBody.trim().slice(0, 400) : '';
  if (body.length < 2) {
    return { ok: false, errorKey: 'missionMessageShort' };
  }
  if (!sanitizeUserText(body).safe) {
    return { ok: false, errorKey: 'unsafeContactInfo' };
  }
  return { ok: true, body };
}

export function computeVerificationTag(input: {
  teamId: string;
  questId: string;
  contributorUid: string;
  proofSummary: string;
  timestampMs: number;
}): string {
  const seed = `${input.teamId}:${input.questId}:${input.contributorUid}:${input.proofSummary}:${input.timestampMs}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).toUpperCase().padStart(8, '0');
  return `VIBE-${hex.slice(0, 6)}`;
}
