import type { DiscussionCategory, LocalizedText, ReactionKind, SensitivityLevel } from '../types/vibe';
import { sanitizeUserText } from './vibeRules';

export type DiscussionCategoryId = DiscussionCategory;
export type DiscussionCategoryFilter = 'all' | DiscussionCategoryId;

export type DiscussionFilterMode =
  | 'all'
  | 'trending'
  | 'recent'
  | 'most_commented'
  | 'daily_question';

export type DiscussionSortMode = DiscussionFilterMode | 'popular' | 'active';

export interface DiscussionCategoryMeta {
  id: DiscussionCategoryId;
  label: LocalizedText;
  chipActiveClass: string;
  badgeClass: string;
}

export const DISCUSSION_CATEGORIES: ReadonlyArray<DiscussionCategoryMeta> = [
  {
    id: 'gaming',
    label: { fr: 'Gaming', en: 'Gaming' },
    chipActiveClass:
      'bg-[#D6EEFF] text-[#14141F] border-[#14141F] shadow-[2px_2px_0_#14141F] dark:bg-[#1D3549] dark:text-[#CBEAFF] dark:border-[#6EC1FF]/50',
    badgeClass:
      'bg-[#D6EEFF] text-[#14141F] border-[#14141F] dark:bg-[#1D3549] dark:text-[#CBEAFF] dark:border-[#6EC1FF]/40',
  },
  {
    id: 'music',
    label: { fr: 'Musique', en: 'Music' },
    chipActiveClass:
      'bg-[#DDF7EF] text-[#14141F] border-[#14141F] shadow-[2px_2px_0_#14141F] dark:bg-[#143832] dark:text-[#B9F7E4] dark:border-[#57E6B1]/50',
    badgeClass:
      'bg-[#DDF7EF] text-[#14141F] border-[#14141F] dark:bg-[#143832] dark:text-[#B9F7E4] dark:border-[#57E6B1]/40',
  },
  {
    id: 'tech',
    label: { fr: 'Technologie', en: 'Technology' },
    chipActiveClass:
      'bg-[#E9E4FF] text-[#14141F] border-[#14141F] shadow-[2px_2px_0_#14141F] dark:bg-[#2A224F] dark:text-[#E2DAFF] dark:border-[#9A7BFF]/50',
    badgeClass:
      'bg-[#E9E4FF] text-[#14141F] border-[#14141F] dark:bg-[#2A224F] dark:text-[#E2DAFF] dark:border-[#9A7BFF]/40',
  },
  {
    id: 'creation',
    label: { fr: 'Création', en: 'Creation' },
    chipActiveClass:
      'bg-[#FFE8DA] text-[#14141F] border-[#14141F] shadow-[2px_2px_0_#14141F] dark:bg-[#42251A] dark:text-[#FFD6BF] dark:border-[#FF7A59]/50',
    badgeClass:
      'bg-[#FFE8DA] text-[#14141F] border-[#14141F] dark:bg-[#42251A] dark:text-[#FFD6BF] dark:border-[#FF7A59]/40',
  },
  {
    id: 'society',
    label: { fr: 'Société', en: 'Society' },
    chipActiveClass:
      'bg-[#FFE4EC] text-[#14141F] border-[#14141F] shadow-[2px_2px_0_#14141F] dark:bg-[#3F1C2A] dark:text-[#FFD1DF] dark:border-[#FF6688]/50',
    badgeClass:
      'bg-[#FFE4EC] text-[#14141F] border-[#14141F] dark:bg-[#3F1C2A] dark:text-[#FFD1DF] dark:border-[#FF6688]/40',
  },
  {
    id: 'lifestyle',
    label: { fr: 'Lifestyle', en: 'Lifestyle' },
    chipActiveClass:
      'bg-[#FFF2C2] text-[#14141F] border-[#14141F] shadow-[2px_2px_0_#14141F] dark:bg-[#3B3114] dark:text-[#FFEAA0] dark:border-[#FFD659]/50',
    badgeClass:
      'bg-[#FFF2C2] text-[#14141F] border-[#14141F] dark:bg-[#3B3114] dark:text-[#FFEAA0] dark:border-[#FFD659]/40',
  },
  {
    id: 'general',
    label: { fr: 'Général', en: 'General' },
    chipActiveClass:
      'bg-[#EFECE4] text-[#14141F] border-[#14141F] shadow-[2px_2px_0_#14141F] dark:bg-[#252336] dark:text-[#EAE6FA] dark:border-white/35',
    badgeClass:
      'bg-[#EFECE4] text-[#14141F] border-[#14141F] dark:bg-[#252336] dark:text-[#EAE6FA] dark:border-white/25',
  },
];

const CATEGORY_MAP = new Map<DiscussionCategoryId, DiscussionCategoryMeta>(
  DISCUSSION_CATEGORIES.map((c) => [c.id, c])
);

export const DISCUSSIONS_PAGE_SIZE = 6;
export const MAX_DISCUSSION_COMMENT_LENGTH = 500;
export const MIN_DISCUSSION_COMMENT_LENGTH = 2;
export const DISCUSSION_TITLE_MIN_LENGTH = 5;
export const DISCUSSION_TITLE_MAX_LENGTH = 160;
export const DISCUSSION_PROMPT_MIN_LENGTH = 8;
export const DISCUSSION_PROMPT_MAX_LENGTH = 600;

const ABUSIVE_PATTERN =
  /\b(?:fuck|shit|bitch|asshole|bastard|putain|merde|connard|connasse|salope|fdp|nique|encul[eé]|buy followers|crypto giveaway|free money|click here)\b/i;

export interface ServerDiscussionCommentPayload {
  id: string;
  discussionId: string;
  parentCommentId: string | null;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorXp: number;
  body: string;
  status: 'active' | 'hidden' | 'deleted';
  reactions: Record<ReactionKind, number>;
  userReaction: ReactionKind | null;
  editedAt: string | null;
  createdAt: string;
}

export interface ThreadedDiscussionComment extends ServerDiscussionCommentPayload {
  replies: ThreadedDiscussionComment[];
}

export interface ServerDiscussionPayload {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorXp: number;
  category: DiscussionCategoryId;
  isDailyQuestion: boolean;
  title: LocalizedText;
  prompt: LocalizedText;
  sensitivity: SensitivityLevel;
  isModerated: boolean;
  status: 'active' | 'hidden' | 'deleted';
  reactions: Record<ReactionKind, number>;
  userReaction: ReactionKind | null;
  isFollowed: boolean;
  followersCount: number;
  replyCount: number;
  lastActivityAt: string;
  createdAt: string;
}

export interface ServerNotificationPayload {
  id: string;
  type: 'discussion_reply' | 'comment_reply' | 'event_reminder' | 'event_published';
  discussionId: string;
  commentId: string;
  actorId: string;
  actorName: string;
  message: LocalizedText;
  read: boolean;
  createdAt: string;
}

export interface DiscussionsPageResponse {
  items: ServerDiscussionPayload[];
  commentsByDiscussion: Record<string, ServerDiscussionCommentPayload[]>;
  totalCount: number;
  hasMore: boolean;
  offset: number;
  limit: number;
  category: DiscussionCategoryFilter;
  filter: DiscussionFilterMode;
  sort: DiscussionSortMode;
  categoryCounts: Record<DiscussionCategoryFilter, number>;
  filterCounts: Record<DiscussionFilterMode, number>;
  notifications: ServerNotificationPayload[];
}

export type DiscussionValidationErrorKey =
  | 'requiredText'
  | 'minLength'
  | 'commentTooLong'
  | 'unsafeContactInfo'
  | 'abusiveContent'
  | 'titleTooShort'
  | 'titleTooLong'
  | 'promptTooShort'
  | 'promptTooLong'
  | 'invalidCategory';

export function isValidDiscussionCategory(value: unknown): value is DiscussionCategoryId {
  return typeof value === 'string' && CATEGORY_MAP.has(value as DiscussionCategoryId);
}

export function normalizeDiscussionCategory(value: unknown): DiscussionCategoryId {
  return isValidDiscussionCategory(value) ? value : 'general';
}

export function normalizeDiscussionCategoryFilter(value: unknown): DiscussionCategoryFilter {
  if (value === 'all') return 'all';
  return isValidDiscussionCategory(value) ? value : 'all';
}

export function getDiscussionCategoryMeta(category: unknown): DiscussionCategoryMeta {
  return CATEGORY_MAP.get(normalizeDiscussionCategory(category))!;
}

export function isValidDiscussionFilter(value: unknown): value is DiscussionFilterMode {
  return (
    value === 'all' ||
    value === 'trending' ||
    value === 'recent' ||
    value === 'most_commented' ||
    value === 'daily_question'
  );
}

export function normalizeDiscussionFilter(value: unknown): DiscussionFilterMode {
  if (isValidDiscussionFilter(value)) return value;
  if (value === 'popular') return 'trending';
  if (value === 'active') return 'most_commented';
  return 'all';
}

export function isValidDiscussionSort(value: unknown): value is DiscussionSortMode {
  return isValidDiscussionFilter(value) || value === 'popular' || value === 'active';
}

export function normalizeDiscussionSort(value: unknown): DiscussionFilterMode {
  return normalizeDiscussionFilter(value);
}

export function isValidReactionKind(value: unknown): value is ReactionKind {
  return value === 'spark' || value === 'clap' || value === 'fire';
}

export function validateDiscussionCommentInput(
  rawBody: unknown
):
  | { ok: true; body: string }
  | { ok: false; errorKey: DiscussionValidationErrorKey } {
  const body = typeof rawBody === 'string' ? rawBody.trim() : '';
  if (!body) {
    return { ok: false, errorKey: 'requiredText' };
  }
  if (body.length < MIN_DISCUSSION_COMMENT_LENGTH) {
    return { ok: false, errorKey: 'minLength' };
  }
  if (body.length > MAX_DISCUSSION_COMMENT_LENGTH) {
    return { ok: false, errorKey: 'commentTooLong' };
  }
  if (!sanitizeUserText(body).safe) {
    return { ok: false, errorKey: 'unsafeContactInfo' };
  }
  if (ABUSIVE_PATTERN.test(body)) {
    return { ok: false, errorKey: 'abusiveContent' };
  }
  return { ok: true, body };
}

export function validateCreateDiscussionInput(
  input: {
    title: unknown;
    prompt: unknown;
    category?: unknown;
    sensitivity?: unknown;
  },
  options?: { forceStandardSensitivity?: boolean }
):
  | {
      ok: true;
      value: {
        title: string;
        prompt: string;
        category: DiscussionCategoryId;
        sensitivity: SensitivityLevel;
      };
    }
  | { ok: false; errorKey: DiscussionValidationErrorKey } {
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  const prompt = typeof input.prompt === 'string' ? input.prompt.trim() : '';

  if (!title || !prompt) {
    return { ok: false, errorKey: 'requiredText' };
  }
  if (title.length < DISCUSSION_TITLE_MIN_LENGTH) {
    return { ok: false, errorKey: 'titleTooShort' };
  }
  if (title.length > DISCUSSION_TITLE_MAX_LENGTH) {
    return { ok: false, errorKey: 'titleTooLong' };
  }
  if (prompt.length < DISCUSSION_PROMPT_MIN_LENGTH) {
    return { ok: false, errorKey: 'promptTooShort' };
  }
  if (prompt.length > DISCUSSION_PROMPT_MAX_LENGTH) {
    return { ok: false, errorKey: 'promptTooLong' };
  }
  if (!sanitizeUserText(title).safe || !sanitizeUserText(prompt).safe) {
    return { ok: false, errorKey: 'unsafeContactInfo' };
  }
  if (ABUSIVE_PATTERN.test(title) || ABUSIVE_PATTERN.test(prompt)) {
    return { ok: false, errorKey: 'abusiveContent' };
  }

  let category: DiscussionCategoryId = 'general';
  if (input.category !== undefined && input.category !== null && input.category !== '') {
    if (!isValidDiscussionCategory(input.category)) {
      return { ok: false, errorKey: 'invalidCategory' };
    }
    category = input.category;
  }

  const requestedSensitivity: SensitivityLevel =
    input.sensitivity === 'mature_18_plus' ? 'mature_18_plus' : 'standard';

  return {
    ok: true,
    value: {
      title,
      prompt,
      category,
      sensitivity: options?.forceStandardSensitivity ? 'standard' : requestedSensitivity,
    },
  };
}

export function sumReactions(reactions: Record<ReactionKind, number>): number {
  return (
    Math.max(0, reactions.spark || 0) +
    Math.max(0, reactions.clap || 0) +
    Math.max(0, reactions.fire || 0)
  );
}

export function computeDiscussionTrendingScore(
  item: Pick<ServerDiscussionPayload, 'reactions' | 'followersCount' | 'replyCount'>
): number {
  return sumReactions(item.reactions) * 2 + item.followersCount * 2 + item.replyCount;
}

export function filterDiscussions<
  T extends Pick<ServerDiscussionPayload, 'category' | 'isDailyQuestion'>,
>(
  items: readonly T[],
  params: { category?: DiscussionCategoryFilter; filter?: DiscussionSortMode }
): T[] {
  const category = normalizeDiscussionCategoryFilter(params.category);
  const filter = normalizeDiscussionFilter(params.filter);

  return items.filter((item) => {
    if (category !== 'all' && item.category !== category) {
      return false;
    }
    if (filter === 'daily_question' && !item.isDailyQuestion) {
      return false;
    }
    return true;
  });
}

export function sortDiscussions<
  T extends Pick<
    ServerDiscussionPayload,
    'id' | 'reactions' | 'replyCount' | 'followersCount' | 'lastActivityAt' | 'createdAt'
  >,
>(items: readonly T[], sortMode: DiscussionSortMode): T[] {
  const mode = normalizeDiscussionFilter(sortMode);
  const copy = [...items];
  copy.sort((a, b) => {
    const aCreated = Date.parse(a.createdAt) || 0;
    const bCreated = Date.parse(b.createdAt) || 0;

    if (mode === 'trending') {
      const aScore = computeDiscussionTrendingScore(a);
      const bScore = computeDiscussionTrendingScore(b);
      if (bScore !== aScore) return bScore - aScore;
      return bCreated - aCreated;
    }

    if (mode === 'most_commented') {
      if (b.replyCount !== a.replyCount) return b.replyCount - a.replyCount;
      const aAct = Date.parse(a.lastActivityAt) || aCreated;
      const bAct = Date.parse(b.lastActivityAt) || bCreated;
      if (bAct !== aAct) return bAct - aAct;
      return bCreated - aCreated;
    }

    return bCreated - aCreated;
  });
  return copy;
}

export function filterAndSortDiscussions<
  T extends Pick<
    ServerDiscussionPayload,
    | 'id'
    | 'category'
    | 'isDailyQuestion'
    | 'reactions'
    | 'replyCount'
    | 'followersCount'
    | 'lastActivityAt'
    | 'createdAt'
  >,
>(
  items: readonly T[],
  params: { category?: DiscussionCategoryFilter; filter?: DiscussionSortMode }
): T[] {
  const filtered = filterDiscussions(items, params);
  return sortDiscussions(filtered, params.filter ?? 'all');
}

export function computeDiscussionCounts<
  T extends Pick<ServerDiscussionPayload, 'category' | 'isDailyQuestion'>,
>(
  items: readonly T[],
  params: { category: DiscussionCategoryFilter; filter: DiscussionFilterMode }
): {
  categoryCounts: Record<DiscussionCategoryFilter, number>;
  filterCounts: Record<DiscussionFilterMode, number>;
} {
  const categoryPool =
    params.filter === 'daily_question' ? items.filter((d) => d.isDailyQuestion) : items;

  const categoryCounts: Record<DiscussionCategoryFilter, number> = {
    all: categoryPool.length,
    gaming: 0,
    music: 0,
    tech: 0,
    creation: 0,
    society: 0,
    lifestyle: 0,
    general: 0,
  };
  for (const item of categoryPool) {
    const cat = normalizeDiscussionCategory(item.category);
    categoryCounts[cat] += 1;
  }

  const filterPool =
    params.category === 'all' ? items : items.filter((d) => d.category === params.category);

  let dailyCount = 0;
  for (const item of filterPool) {
    if (item.isDailyQuestion) dailyCount += 1;
  }

  const filterCounts: Record<DiscussionFilterMode, number> = {
    all: filterPool.length,
    trending: filterPool.length,
    recent: filterPool.length,
    most_commented: filterPool.length,
    daily_question: dailyCount,
  };

  return { categoryCounts, filterCounts };
}

export function paginateDiscussions<T>(
  sortedItems: readonly T[],
  offset: number,
  limit: number = DISCUSSIONS_PAGE_SIZE
): {
  items: T[];
  totalCount: number;
  hasMore: boolean;
  offset: number;
  limit: number;
} {
  const safeLimit = Math.max(1, Math.min(20, Math.floor(limit) || DISCUSSIONS_PAGE_SIZE));
  const safeOffset = Math.max(0, Math.floor(offset) || 0);
  const items = sortedItems.slice(safeOffset, safeOffset + safeLimit);
  return {
    items,
    totalCount: sortedItems.length,
    hasMore: safeOffset + items.length < sortedItems.length,
    offset: safeOffset,
    limit: safeLimit,
  };
}

export function buildThreadedComments(
  flatComments: readonly ServerDiscussionCommentPayload[]
): ThreadedDiscussionComment[] {
  const active = flatComments
    .filter((c) => c.status === 'active')
    .sort((a, b) => (Date.parse(a.createdAt) || 0) - (Date.parse(b.createdAt) || 0));

  const nodeById = new Map<string, ThreadedDiscussionComment>();
  for (const comment of active) {
    nodeById.set(comment.id, { ...comment, replies: [] });
  }

  const roots: ThreadedDiscussionComment[] = [];
  for (const comment of active) {
    const node = nodeById.get(comment.id)!;
    if (comment.parentCommentId && nodeById.has(comment.parentCommentId)) {
      nodeById.get(comment.parentCommentId)!.replies.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}

export function countActiveComments(
  flatComments: readonly Pick<ServerDiscussionCommentPayload, 'status'>[]
): number {
  let count = 0;
  for (const item of flatComments) {
    if (item.status === 'active') count += 1;
  }
  return count;
}

export function buildReplyNotificationMessage(params: {
  actorName: string;
  discussionTitleFr: string;
  discussionTitleEn: string;
  isDirectReplyToComment: boolean;
}): LocalizedText {
  const actor = params.actorName.trim() || 'Viber';
  const titleFr = params.discussionTitleFr.trim().slice(0, 64);
  const titleEn = params.discussionTitleEn.trim().slice(0, 64);

  if (params.isDirectReplyToComment) {
    return {
      fr: `${actor} a répondu à ton commentaire dans « ${titleFr} ».`,
      en: `${actor} replied to your comment in "${titleEn}".`,
    };
  }
  return {
    fr: `${actor} a réagi dans la discussion « ${titleFr} ».`,
    en: `${actor} replied in discussion "${titleEn}".`,
  };
}

export function formatReplyCountLabel(count: number, locale: 'fr' | 'en'): string {
  const safe = Math.max(0, Math.floor(count));
  if (locale === 'fr') {
    return safe <= 1 ? `${safe} réponse` : `${safe} réponses`;
  }
  return safe === 1 ? '1 reply' : `${safe} replies`;
}

export function formatFollowerCountLabel(count: number, locale: 'fr' | 'en'): string {
  const safe = Math.max(0, Math.floor(count));
  if (locale === 'fr') {
    return safe <= 1 ? `${safe} suivi` : `${safe} suivis`;
  }
  return safe === 1 ? '1 follower' : `${safe} followers`;
}
