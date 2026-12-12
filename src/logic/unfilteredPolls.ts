import type { LocalizedText, Poll, PollOption, ReactionKind, SensitivityLevel } from '../types/vibe';
import { sanitizeUserText } from './vibeRules';

export type PollCategoryId =
  | 'society'
  | 'creative'
  | 'music'
  | 'tech'
  | 'culture'
  | 'lifestyle';

export type PollDurationHours = 6 | 24 | 72 | 168;

export interface PollCategoryDefinition {
  id: PollCategoryId;
  label: LocalizedText;
}

export interface PollDurationDefinition {
  hours: PollDurationHours;
  label: LocalizedText;
  closesLabel: LocalizedText;
}

export const POLL_CATEGORIES: readonly PollCategoryDefinition[] = [
  { id: 'society', label: { fr: 'Société & Éthique', en: 'Society & Ethics' } },
  { id: 'creative', label: { fr: 'Création & Art', en: 'Creation & Art' } },
  { id: 'music', label: { fr: 'Musique & Audio', en: 'Music & Audio' } },
  { id: 'tech', label: { fr: 'Tech & Web', en: 'Tech & Web' } },
  { id: 'culture', label: { fr: 'Culture & Sport', en: 'Culture & Sport' } },
  { id: 'lifestyle', label: { fr: 'Quotidien & Bien-être', en: 'Daily & Wellbeing' } },
] as const;

export const POLL_DURATIONS: readonly PollDurationDefinition[] = [
  {
    hours: 6,
    label: { fr: '6 heures', en: '6 hours' },
    closesLabel: { fr: 'Clôture dans 6h', en: 'Closes in 6h' },
  },
  {
    hours: 24,
    label: { fr: '24 heures', en: '24 hours' },
    closesLabel: { fr: 'Clôture dans 24h', en: 'Closes in 24h' },
  },
  {
    hours: 72,
    label: { fr: '3 jours', en: '3 days' },
    closesLabel: { fr: 'Clôture dans 3 jours', en: 'Closes in 3 days' },
  },
  {
    hours: 168,
    label: { fr: '7 jours', en: '7 days' },
    closesLabel: { fr: 'Clôture dans 7 jours', en: 'Closes in 7 days' },
  },
] as const;

export const POLL_QUESTION_MIN_LENGTH = 8;
export const POLL_QUESTION_MAX_LENGTH = 180;
export const POLL_CONTEXT_MAX_LENGTH = 200;
export const POLL_MIN_OPTIONS = 2;
export const POLL_MAX_OPTIONS = 6;
export const POLL_OPTION_MAX_LENGTH = 80;
export const POLL_CREATE_RATE_LIMIT_MAX = 3;
export const POLL_CREATE_RATE_LIMIT_WINDOW_MS = 10 * 60_000;

const ALLOWED_POLL_CATEGORIES = new Set<string>(POLL_CATEGORIES.map((c) => c.id));
const ALLOWED_POLL_DURATIONS = new Set<number>(POLL_DURATIONS.map((d) => d.hours));

const ABUSIVE_CONTENT_PATTERN =
  /\b(?:fuck|shit|bitch|asshole|bastard|putain|merde|connard|connasse|salope|fdp|nique|encul[eé]|buy followers|crypto giveaway|free money|click here)\b/i;
const REPEATED_CHAR_PATTERN = /(.)\1{5,}/u;

export interface PollOptionStat {
  id: string;
  votes: number;
  percentage: number;
  isLeading: boolean;
}

export interface ComputedPollResults {
  totalParticipants: number;
  resultsVisible: boolean;
  isClosed: boolean;
  isLocked: boolean;
  userVotedOptionId: string | null;
  leadingOptionIds: string[];
  options: PollOptionStat[];
}

export interface ServerPollOptionPayload {
  id: string;
  label: LocalizedText;
  votes: number;
}

export interface ServerPollPayload {
  id: string;
  creatorId?: string | null;
  creatorName?: string;
  creatorUsername?: string;
  category?: PollCategoryId;
  durationHours?: number;
  expiresAt?: string;
  question: LocalizedText;
  context: LocalizedText;
  isQuestionOfTheDay: boolean;
  sensitivity: SensitivityLevel;
  closesLabel: LocalizedText;
  hideResultsBeforeVote: boolean;
  isClosed: boolean;
  closedAt?: string;
  status: 'active' | 'hidden' | 'deleted';
  options: ServerPollOptionPayload[];
  totalParticipants: number;
  resultsVisible: boolean;
  userVotedOptionId: string | null;
  reactions: Record<ReactionKind, number>;
}

export interface PollsSnapshotResponse {
  polls: ServerPollPayload[];
  userVotes: Record<string, string>;
}

export interface PollVoteInputCheck {
  ok: boolean;
  error?: string;
  pollId?: string;
  optionId?: string;
}

export interface CreatePollInput {
  question: string;
  context?: string;
  options: string[];
  category: string;
  durationHours: number;
  hideResultsBeforeVote: boolean;
  sensitivity?: SensitivityLevel;
}

export type CreatePollValidationErrorKey =
  | 'questionRequired'
  | 'questionTooShort'
  | 'questionTooLong'
  | 'contextTooLong'
  | 'optionsCountInvalid'
  | 'optionEmpty'
  | 'optionTooLong'
  | 'duplicateOptions'
  | 'invalidCategory'
  | 'invalidDuration'
  | 'unsafeContactInfo'
  | 'abusiveContent';

export interface ValidatedCreatePollPayload {
  question: string;
  context: string;
  options: string[];
  category: PollCategoryId;
  durationHours: PollDurationHours;
  hideResultsBeforeVote: boolean;
  sensitivity: SensitivityLevel;
  normalizedQuestion: string;
}

export type CreatePollValidationResult =
  | { ok: true; value: ValidatedCreatePollPayload }
  | { ok: false; errorKey: CreatePollValidationErrorKey; error: string };

const SAFE_POLL_ID_PATTERN = /^[a-zA-Z0-9_-]{2,80}$/;

export function validatePollVoteInput(pollId: unknown, optionId: unknown): PollVoteInputCheck {
  if (typeof pollId !== 'string' || !SAFE_POLL_ID_PATTERN.test(pollId.trim())) {
    return { ok: false, error: 'Invalid poll identifier.' };
  }
  if (typeof optionId !== 'string' || !SAFE_POLL_ID_PATTERN.test(optionId.trim())) {
    return { ok: false, error: 'Invalid poll option identifier.' };
  }
  return {
    ok: true,
    pollId: pollId.trim(),
    optionId: optionId.trim(),
  };
}

export function normalizePollQuestion(question: string): string {
  return question
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[?!.]+$/g, '')
    .trim();
}

export function isPollTextCleanFromAbuse(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  if (REPEATED_CHAR_PATTERN.test(trimmed)) return false;
  if (ABUSIVE_CONTENT_PATTERN.test(trimmed)) return false;

  const letters = trimmed.match(/\p{L}/gu) ?? [];
  if (letters.length >= 14) {
    const uppercaseCount = letters.filter(
      (ch) => ch === ch.toUpperCase() && ch !== ch.toLowerCase()
    ).length;
    if (uppercaseCount / letters.length > 0.85) {
      return false;
    }
  }
  return true;
}

export function validateCreatePollInput(
  raw: unknown,
  options?: { forceStandardSensitivity?: boolean }
): CreatePollValidationResult {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, errorKey: 'questionRequired', error: 'Invalid poll submission.' };
  }
  const input = raw as Record<string, unknown>;

  const question = typeof input.question === 'string' ? input.question.trim() : '';
  if (!question) {
    return { ok: false, errorKey: 'questionRequired', error: 'Poll question is required.' };
  }
  if (question.length < POLL_QUESTION_MIN_LENGTH) {
    return {
      ok: false,
      errorKey: 'questionTooShort',
      error: `Poll question must be at least ${POLL_QUESTION_MIN_LENGTH} characters.`,
    };
  }
  if (question.length > POLL_QUESTION_MAX_LENGTH) {
    return {
      ok: false,
      errorKey: 'questionTooLong',
      error: `Poll question must be ${POLL_QUESTION_MAX_LENGTH} characters or less.`,
    };
  }

  const context = typeof input.context === 'string' ? input.context.trim() : '';
  if (context.length > POLL_CONTEXT_MAX_LENGTH) {
    return {
      ok: false,
      errorKey: 'contextTooLong',
      error: `Poll context must be ${POLL_CONTEXT_MAX_LENGTH} characters or less.`,
    };
  }

  const rawOptions = Array.isArray(input.options) ? input.options : [];
  if (rawOptions.length < POLL_MIN_OPTIONS || rawOptions.length > POLL_MAX_OPTIONS) {
    return {
      ok: false,
      errorKey: 'optionsCountInvalid',
      error: `A poll must have between ${POLL_MIN_OPTIONS} and ${POLL_MAX_OPTIONS} answers.`,
    };
  }

  const cleanedOptions: string[] = [];
  const seenNormalized = new Set<string>();
  for (const item of rawOptions) {
    const label = typeof item === 'string' ? item.trim() : '';
    if (!label) {
      return {
        ok: false,
        errorKey: 'optionEmpty',
        error: 'Each answer choice must not be empty.',
      };
    }
    if (label.length > POLL_OPTION_MAX_LENGTH) {
      return {
        ok: false,
        errorKey: 'optionTooLong',
        error: `Each answer must be ${POLL_OPTION_MAX_LENGTH} characters or less.`,
      };
    }
    const normalized = label.toLowerCase().replace(/\s+/g, ' ');
    if (seenNormalized.has(normalized)) {
      return {
        ok: false,
        errorKey: 'duplicateOptions',
        error: 'Answer choices must be distinct.',
      };
    }
    seenNormalized.add(normalized);
    cleanedOptions.push(label);
  }

  const categoryRaw = typeof input.category === 'string' ? input.category.trim() : '';
  if (!ALLOWED_POLL_CATEGORIES.has(categoryRaw)) {
    return {
      ok: false,
      errorKey: 'invalidCategory',
      error: 'Please select a valid category.',
    };
  }

  const durationNum = Number(input.durationHours);
  if (!Number.isInteger(durationNum) || !ALLOWED_POLL_DURATIONS.has(durationNum)) {
    return {
      ok: false,
      errorKey: 'invalidDuration',
      error: 'Please select a valid duration.',
    };
  }

  const textsToCheck = [question, context, ...cleanedOptions].filter(Boolean);
  for (const txt of textsToCheck) {
    if (!sanitizeUserText(txt).safe) {
      return {
        ok: false,
        errorKey: 'unsafeContactInfo',
        error: 'External links, emails, and phone numbers are blocked for community safety.',
      };
    }
    if (!isPollTextCleanFromAbuse(txt)) {
      return {
        ok: false,
        errorKey: 'abusiveContent',
        error: 'This content violates VIBE respectful community guidelines or spam rules.',
      };
    }
  }

  const hideResultsBeforeVote =
    typeof input.hideResultsBeforeVote === 'boolean' ? input.hideResultsBeforeVote : true;
  const requestedSens = input.sensitivity === 'mature_18_plus' ? 'mature_18_plus' : 'standard';
  const sensitivity: SensitivityLevel = options?.forceStandardSensitivity
    ? 'standard'
    : requestedSens;

  return {
    ok: true,
    value: {
      question,
      context,
      options: cleanedOptions,
      category: categoryRaw as PollCategoryId,
      durationHours: durationNum as PollDurationHours,
      hideResultsBeforeVote,
      sensitivity,
      normalizedQuestion: normalizePollQuestion(question),
    },
  };
}

export function canCreatePollWithinRateLimit(
  recentTimestampsMs: number[],
  nowMs: number = Date.now(),
  maxPolls: number = POLL_CREATE_RATE_LIMIT_MAX,
  windowMs: number = POLL_CREATE_RATE_LIMIT_WINDOW_MS
): boolean {
  const recent = recentTimestampsMs.filter((ts) => ts > nowMs - windowMs);
  return recent.length < maxPolls;
}

export function getPollCategoryLabel(categoryId: string | undefined, locale: 'fr' | 'en'): string {
  const match = POLL_CATEGORIES.find((c) => c.id === categoryId) ?? POLL_CATEGORIES[0];
  return match.label[locale];
}

export function getPollDurationClosesLabel(durationHours: number): LocalizedText {
  const match = POLL_DURATIONS.find((d) => d.hours === durationHours) ?? POLL_DURATIONS[1];
  return match.closesLabel;
}

export function isPollExpired(
  expiresAt: string | Date | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!expiresAt) return false;
  const ms = expiresAt instanceof Date ? expiresAt.getTime() : Date.parse(expiresAt);
  if (Number.isNaN(ms)) return false;
  return ms <= nowMs;
}

export function formatDynamicPollClosesLabel(
  expiresAtIso: string | undefined,
  fallback: LocalizedText,
  isClosed: boolean,
  locale: 'fr' | 'en',
  nowMs: number = Date.now()
): string {
  if (isClosed) {
    return fallback[locale];
  }
  if (!expiresAtIso) {
    return fallback[locale];
  }
  const expiresMs = Date.parse(expiresAtIso);
  if (Number.isNaN(expiresMs)) {
    return fallback[locale];
  }
  const diffMs = expiresMs - nowMs;
  if (diffMs <= 0) {
    return locale === 'fr' ? 'Sondage terminé' : 'Poll ended';
  }
  const diffHours = Math.ceil(diffMs / 3_600_000);
  if (diffHours <= 1) {
    return locale === 'fr' ? 'Clôture dans < 1h' : 'Closes in < 1h';
  }
  if (diffHours < 24) {
    return locale === 'fr' ? `Clôture dans ${diffHours}h` : `Closes in ${diffHours}h`;
  }
  const diffDays = Math.ceil(diffHours / 24);
  return locale === 'fr'
    ? `Clôture dans ${diffDays} ${diffDays === 1 ? 'jour' : 'jours'}`
    : `Closes in ${diffDays} ${diffDays === 1 ? 'day' : 'days'}`;
}

export function shouldRevealPollResults(params: {
  isClosed?: boolean;
  hideResultsBeforeVote?: boolean;
  userVotedOptionId?: string | null;
}): boolean {
  if (params.isClosed) return true;
  if (params.userVotedOptionId) return true;
  return params.hideResultsBeforeVote === false;
}

export function canUserVoteOnPoll(params: {
  isClosed?: boolean;
  status?: Poll['status'];
  userVotedOptionId?: string | null;
  isSubmitting?: boolean;
}): boolean {
  if (params.status && params.status !== 'active') return false;
  if (params.isClosed) return false;
  if (params.userVotedOptionId) return false;
  if (params.isSubmitting) return false;
  return true;
}

export function computePollResults(
  options: Pick<PollOption, 'id' | 'votes'>[],
  params: {
    isClosed?: boolean;
    hideResultsBeforeVote?: boolean;
    userVotedOptionId?: string | null;
    totalParticipantsOverride?: number;
  } = {}
): ComputedPollResults {
  const userVotedOptionId = params.userVotedOptionId ?? null;
  const isClosed = Boolean(params.isClosed);
  const resultsVisible = shouldRevealPollResults({
    isClosed,
    hideResultsBeforeVote: params.hideResultsBeforeVote,
    userVotedOptionId,
  });

  const rawSum = options.reduce((sum, opt) => sum + Math.max(0, Math.floor(opt.votes)), 0);
  const totalParticipants =
    typeof params.totalParticipantsOverride === 'number' && params.totalParticipantsOverride >= 0
      ? Math.max(rawSum, Math.floor(params.totalParticipantsOverride))
      : rawSum;

  const maxVotes =
    resultsVisible && rawSum > 0
      ? Math.max(...options.map((opt) => Math.max(0, Math.floor(opt.votes))))
      : 0;

  const leadingOptionIds: string[] = [];
  const computedOptions: PollOptionStat[] = options.map((opt) => {
    const safeVotes = Math.max(0, Math.floor(opt.votes));
    const percentage =
      resultsVisible && rawSum > 0 ? Math.round((safeVotes / rawSum) * 100) : 0;
    const isLeading = resultsVisible && maxVotes > 0 && safeVotes === maxVotes;
    if (isLeading) {
      leadingOptionIds.push(opt.id);
    }
    return {
      id: opt.id,
      votes: resultsVisible ? safeVotes : 0,
      percentage,
      isLeading,
    };
  });

  return {
    totalParticipants,
    resultsVisible,
    isClosed,
    isLocked: isClosed || Boolean(userVotedOptionId),
    userVotedOptionId,
    leadingOptionIds,
    options: computedOptions,
  };
}

export function buildServerPollPayload(
  poll: {
    id: string;
    creatorId?: string | null;
    creatorName?: string;
    creatorUsername?: string;
    category?: PollCategoryId;
    durationHours?: number;
    expiresAt?: string;
    question: LocalizedText;
    context: LocalizedText;
    isQuestionOfTheDay: boolean;
    sensitivity: SensitivityLevel;
    closesLabel: LocalizedText;
    hideResultsBeforeVote: boolean;
    isClosed: boolean;
    closedAt?: string;
    status: 'active' | 'hidden' | 'deleted';
    options: Array<{ id: string; label: LocalizedText; votes: number }>;
    reactions?: Record<ReactionKind, number>;
  },
  userVotedOptionId: string | null,
  nowMs: number = Date.now()
): ServerPollPayload {
  const effectiveIsClosed = poll.isClosed || isPollExpired(poll.expiresAt, nowMs);
  const computed = computePollResults(poll.options, {
    isClosed: effectiveIsClosed,
    hideResultsBeforeVote: poll.hideResultsBeforeVote,
    userVotedOptionId,
  });
  const statById = new Map(computed.options.map((o) => [o.id, o]));

  return {
    id: poll.id,
    ...(poll.creatorId !== undefined ? { creatorId: poll.creatorId } : {}),
    ...(poll.creatorName ? { creatorName: poll.creatorName } : {}),
    ...(poll.creatorUsername ? { creatorUsername: poll.creatorUsername } : {}),
    ...(poll.category ? { category: poll.category } : {}),
    ...(typeof poll.durationHours === 'number' ? { durationHours: poll.durationHours } : {}),
    ...(poll.expiresAt ? { expiresAt: poll.expiresAt } : {}),
    question: poll.question,
    context: poll.context,
    isQuestionOfTheDay: poll.isQuestionOfTheDay,
    sensitivity: poll.sensitivity,
    closesLabel: poll.closesLabel,
    hideResultsBeforeVote: poll.hideResultsBeforeVote,
    isClosed: effectiveIsClosed,
    ...(poll.closedAt
      ? { closedAt: poll.closedAt }
      : effectiveIsClosed && poll.expiresAt
        ? { closedAt: poll.expiresAt }
        : {}),
    status: poll.status,
    options: poll.options.map((opt) => ({
      id: opt.id,
      label: opt.label,
      // Mask per-option counts on the server until results are allowed to be revealed
      votes: computed.resultsVisible ? (statById.get(opt.id)?.votes ?? 0) : 0,
    })),
    totalParticipants: computed.totalParticipants,
    resultsVisible: computed.resultsVisible,
    userVotedOptionId,
    reactions: poll.reactions ?? { spark: 0, clap: 0, fire: 0 },
  };
}

export function formatParticipantCountLabel(
  count: number,
  locale: 'fr' | 'en'
): string {
  const safeCount = Math.max(0, Math.floor(count));
  const formatted = new Intl.NumberFormat(locale === 'fr' ? 'fr-FR' : 'en-US').format(safeCount);
  if (locale === 'fr') {
    return `${formatted} ${safeCount <= 1 ? 'participant' : 'participants'}`;
  }
  return `${formatted} ${safeCount === 1 ? 'participant' : 'participants'}`;
}
