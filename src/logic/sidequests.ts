import {
  EXTREME_QUEST_XP,
  getQuestXpReward,
  GRAND_QUEST_XP,
  sanitizeUserText,
  SMALL_QUEST_XP,
} from './vibeRules.ts';
import type {
  CollectiveTeamInvite,
  CollectiveTeamSummary,
  CommunityMemberCandidate,
} from './collectiveQuests.ts';
import type {
  Locale,
  LocalizedText,
  Quest,
  QuestDifficulty,
  QuestScope,
  QuestStatus,
} from '../types/vibe.ts';

export type EffectiveQuestStatus = 'available' | 'in_progress' | 'completed' | 'expired';

export interface QuestDifficultyMeta {
  id: QuestDifficulty;
  labelFr: string;
  labelEn: string;
  xpReward: number;
  pillClass: string;
}

export const SIDEQUEST_DIFFICULTY_META: Record<QuestDifficulty, QuestDifficultyMeta> = {
  easy: {
    id: 'easy',
    labelFr: 'Facile',
    labelEn: 'Easy',
    xpReward: SMALL_QUEST_XP,
    pillClass: 'bg-[#57E6B1] text-[#14141F] border-[#14141F]',
  },
  medium: {
    id: 'medium',
    labelFr: 'Moyenne',
    labelEn: 'Medium',
    xpReward: GRAND_QUEST_XP,
    pillClass: 'bg-[#FFF0A6] text-[#14141F] border-[#14141F]',
  },
  hard: {
    id: 'hard',
    labelFr: 'Difficile',
    labelEn: 'Hard',
    xpReward: GRAND_QUEST_XP,
    pillClass: 'bg-[#DCD0FF] text-[#14141F] border-[#14141F]',
  },
  extreme: {
    id: 'extreme',
    labelFr: 'Extrême',
    labelEn: 'Extreme',
    xpReward: EXTREME_QUEST_XP,
    pillClass: 'bg-[#FFB4A2] text-[#14141F] border-[#14141F]',
  },
};

export interface QuestStatusMeta {
  id: EffectiveQuestStatus;
  labelFr: string;
  labelEn: string;
  pillClass: string;
}

export const SIDEQUEST_STATUS_META: Record<EffectiveQuestStatus, QuestStatusMeta> = {
  available: {
    id: 'available',
    labelFr: 'Disponible',
    labelEn: 'Available',
    pillClass:
      'bg-[#FAF7F2] dark:bg-[#19162E] text-[#14141F] dark:text-slate-100 border-[#14141F]/40 dark:border-white/25',
  },
  in_progress: {
    id: 'in_progress',
    labelFr: 'En cours',
    labelEn: 'In progress',
    pillClass: 'bg-[#DCD0FF] text-[#14141F] border-[#14141F]',
  },
  completed: {
    id: 'completed',
    labelFr: 'Terminée',
    labelEn: 'Completed',
    pillClass: 'bg-[#57E6B1] text-[#14141F] border-[#14141F]',
  },
  expired: {
    id: 'expired',
    labelFr: 'Expirée',
    labelEn: 'Expired',
    pillClass:
      'bg-[#FFE4E6] dark:bg-[#3A1624] text-[#9F1239] dark:text-[#FDA4AF] border-[#9F1239] dark:border-[#FDA4AF]',
  },
};

export const SIDEQUEST_CATEGORIES = [
  'Photo & Cinéma',
  'Musique & Prod',
  'Création',
  'Culture',
  'Bien-être & Culture',
  'Tech & Code',
  'Communauté',
] as const;

export const SIDEQUEST_DURATION_PRESETS = [
  { id: '12h', hours: 12, labelFr: '12 heures', labelEn: '12 hours' },
  { id: '24h', hours: 24, labelFr: '24 heures', labelEn: '24 hours' },
  { id: '48h', hours: 48, labelFr: '48 heures', labelEn: '48 hours' },
  { id: '7d', hours: 168, labelFr: '7 jours', labelEn: '7 days' },
] as const;

export type SidequestDurationPresetId = (typeof SIDEQUEST_DURATION_PRESETS)[number]['id'];

export function isQuestExpired(
  expiresAt: string | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!expiresAt) return false;
  const parsed = Date.parse(expiresAt);
  if (!Number.isFinite(parsed)) return false;
  return parsed <= nowMs;
}

export function resolveEffectiveQuestStatus(input: {
  userStatus?: QuestStatus | null;
  expiresAt?: string | null;
  nowMs?: number;
}): EffectiveQuestStatus {
  if (input.userStatus === 'completed') return 'completed';
  if (input.userStatus === 'expired' || isQuestExpired(input.expiresAt, input.nowMs)) {
    return 'expired';
  }
  if (input.userStatus === 'joined') return 'in_progress';
  return 'available';
}

export interface QuestProgressMetrics {
  current: number;
  target: number;
  percent: number;
  isReadyToComplete: boolean;
}

export function computeQuestProgress(input: {
  status: EffectiveQuestStatus;
  currentStep?: number;
  targetSteps?: number;
}): QuestProgressMetrics {
  const target = clampTargetSteps(input.targetSteps);
  if (input.status === 'completed') {
    return {
      current: target,
      target,
      percent: 100,
      isReadyToComplete: false,
    };
  }
  const safeStep = Number.isFinite(input.currentStep)
    ? Math.max(0, Math.min(target, Math.floor(input.currentStep ?? 0)))
    : 0;
  const percent = Math.min(100, Math.max(0, Math.round((safeStep / target) * 100)));
  const isReadyToComplete =
    input.status === 'in_progress' && (target === 1 || safeStep >= target);

  return {
    current: safeStep,
    target,
    percent,
    isReadyToComplete,
  };
}

export function clampTargetSteps(raw?: number | null): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 1;
  return Math.max(1, Math.min(20, Math.floor(raw)));
}

export function pickLocalizedString(
  val: LocalizedText | string | undefined,
  locale: Locale,
  fallback = ''
): string {
  if (!val) return fallback;
  if (typeof val === 'string') return val;
  return val[locale] || val.fr || val.en || fallback;
}

export interface QuestConditionItem {
  id: string;
  label: string;
  satisfied: boolean;
}

export interface NormalizedQuestDetails {
  quest: Quest;
  title: string;
  description: string;
  detailedDescription: string;
  category: string;
  difficulty: QuestDifficulty;
  difficultyMeta: QuestDifficultyMeta;
  durationLabel: string;
  xpReward: number;
  objectiveLabel: string;
  progress: QuestProgressMetrics;
  effectiveStatus: EffectiveQuestStatus;
  statusMeta: QuestStatusMeta;
  conditions: QuestConditionItem[];
  isLocked: boolean;
}

export function normalizeQuestDetails(
  quest: Quest,
  options: {
    userStatus?: QuestStatus | null;
    currentStep?: number;
    locale: Locale;
    nowMs?: number;
  }
): NormalizedQuestDetails {
  const { locale, userStatus, currentStep = 0, nowMs = Date.now() } = options;
  const difficulty: QuestDifficulty =
    quest.difficulty in SIDEQUEST_DIFFICULTY_META ? quest.difficulty : 'easy';
  const difficultyMeta = SIDEQUEST_DIFFICULTY_META[difficulty];
  const effectiveStatus = resolveEffectiveQuestStatus({
    userStatus,
    expiresAt: quest.expiresAt,
    nowMs,
  });
  const statusMeta = SIDEQUEST_STATUS_META[effectiveStatus];
  const progress = computeQuestProgress({
    status: effectiveStatus,
    currentStep,
    targetSteps: quest.targetSteps,
  });

  const title = pickLocalizedString(quest.title, locale);
  const description = pickLocalizedString(quest.description, locale);
  const detailedDescription = pickLocalizedString(
    quest.detailedDescription,
    locale,
    description
  );
  const durationLabel = pickLocalizedString(
    quest.durationLabel ?? quest.deadlineLabel,
    locale,
    locale === 'fr' ? '48 heures' : '48 hours'
  );
  const defaultObjective =
    progress.target > 1
      ? locale === 'fr'
        ? `${progress.target} étapes à valider`
        : `${progress.target} milestones to complete`
      : locale === 'fr'
        ? '1 action vérifiée à accomplir'
        : '1 verified action to complete';
  const objectiveLabel = pickLocalizedString(quest.objectiveLabel, locale, defaultObjective);

  const rawConditions =
    Array.isArray(quest.conditions) && quest.conditions.length > 0
      ? quest.conditions.map((c) => pickLocalizedString(c, locale)).filter(Boolean)
      : [
          locale === 'fr'
            ? 'Rejoindre la mission pour activer le suivi de progression.'
            : 'Join the mission to activate progress tracking.',
          locale === 'fr'
            ? `Atteindre l’objectif mesurable (${progress.target} ${progress.target > 1 ? 'étapes' : 'étape'}).`
            : `Reach the measurable objective (${progress.target} ${progress.target > 1 ? 'steps' : 'step'}).`,
          locale === 'fr'
            ? 'Respecter la charte bienveillante et créative de VIBE.'
            : 'Follow the respectful and creative VIBE community guidelines.',
        ];

  const conditions: QuestConditionItem[] = rawConditions.map((label, index) => {
    let satisfied = false;
    if (effectiveStatus === 'completed') {
      satisfied = true;
    } else if (effectiveStatus === 'in_progress') {
      if (index === 0) {
        satisfied = true;
      } else if (index === rawConditions.length - 1) {
        satisfied = progress.current >= progress.target;
      } else {
        satisfied = progress.current >= Math.min(progress.target, index);
      }
    }
    return {
      id: `${quest.id}_cond_${index}`,
      label,
      satisfied,
    };
  });

  return {
    quest,
    title,
    description,
    detailedDescription,
    category: quest.category || (locale === 'fr' ? 'Communauté' : 'Community'),
    difficulty,
    difficultyMeta,
    durationLabel,
    xpReward: quest.xpReward || difficultyMeta.xpReward,
    objectiveLabel,
    progress,
    effectiveStatus,
    statusMeta,
    conditions,
    isLocked: effectiveStatus === 'completed' || effectiveStatus === 'expired',
  };
}

export interface ServerQuestProgressPayload {
  questId: string;
  status: 'in_progress' | 'completed';
  currentStep: number;
  targetSteps: number;
  joinedAt: string;
  completedAt: string | null;
}

export interface SidequestsSnapshotResponse {
  quests: Quest[];
  progressByQuestId: Record<string, ServerQuestProgressPayload>;
  collectiveTeamsByQuestId?: Record<string, CollectiveTeamSummary>;
  myPendingInvites?: CollectiveTeamInvite[];
  communityDirectory?: CommunityMemberCandidate[];
}

export interface CreateSidequestInput {
  title: string;
  description: string;
  detailedDescription?: string;
  scope: QuestScope;
  difficulty: QuestDifficulty;
  category: string;
  durationPreset?: SidequestDurationPresetId;
  objectiveLabel: string;
  targetSteps: number;
  conditions: string[];
}

export type CreateSidequestErrorKey =
  | 'questTitleShort'
  | 'minLength'
  | 'questObjectiveRequired'
  | 'questCategoryRequired'
  | 'questConditionsRequired'
  | 'unsafeContactInfo';

export function validateCreateSidequestInput(
  raw: CreateSidequestInput
):
  | {
      ok: true;
      sanitized: {
        title: string;
        description: string;
        detailedDescription: string;
        scope: QuestScope;
        difficulty: QuestDifficulty;
        category: string;
        durationPreset: SidequestDurationPresetId;
        durationLabel: LocalizedText;
        expiresAt: string;
        objectiveLabel: string;
        targetSteps: number;
        conditions: string[];
        xpReward: number;
      };
    }
  | { ok: false; errorKey: CreateSidequestErrorKey } {
  const title = raw.title.trim().slice(0, 120);
  const description = raw.description.trim().slice(0, 320);
  const detailedDescription = (raw.detailedDescription?.trim() || description).slice(0, 800);
  const category = raw.category.trim().slice(0, 60);
  const objectiveLabel = raw.objectiveLabel.trim().slice(0, 120);
  const conditions = raw.conditions
    .map((c) => c.trim().slice(0, 160))
    .filter((c) => c.length > 0)
    .slice(0, 6);

  if (title.length < 5) {
    return { ok: false, errorKey: 'questTitleShort' };
  }
  if (description.length < 8) {
    return { ok: false, errorKey: 'minLength' };
  }
  if (!category) {
    return { ok: false, errorKey: 'questCategoryRequired' };
  }
  if (objectiveLabel.length < 3) {
    return { ok: false, errorKey: 'questObjectiveRequired' };
  }
  if (conditions.length === 0) {
    return { ok: false, errorKey: 'questConditionsRequired' };
  }

  const allText = [title, description, detailedDescription, category, objectiveLabel, ...conditions];
  if (allText.some((txt) => !sanitizeUserText(txt).safe)) {
    return { ok: false, errorKey: 'unsafeContactInfo' };
  }

  const validScopes = new Set<QuestScope>(['daily', 'weekly', 'global', 'friend', 'event']);
  const scope: QuestScope = validScopes.has(raw.scope) ? raw.scope : 'daily';
  const difficulty: QuestDifficulty =
    raw.difficulty in SIDEQUEST_DIFFICULTY_META ? raw.difficulty : 'easy';
  const preset =
    SIDEQUEST_DURATION_PRESETS.find((p) => p.id === raw.durationPreset) ??
    SIDEQUEST_DURATION_PRESETS[2]; // default 48h

  const expiresAt = new Date(Date.now() + preset.hours * 3_600_000).toISOString();
  const targetSteps = clampTargetSteps(raw.targetSteps);
  const xpReward = getQuestXpReward(scope, difficulty);

  return {
    ok: true,
    sanitized: {
      title,
      description,
      detailedDescription,
      scope,
      difficulty,
      category,
      durationPreset: preset.id,
      durationLabel: { fr: preset.labelFr, en: preset.labelEn },
      expiresAt,
      objectiveLabel,
      targetSteps,
      conditions,
      xpReward,
    },
  };
}
