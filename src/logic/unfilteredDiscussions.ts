import type { LocalizedText, ReactionKind, SensitivityLevel } from '../types/vibe';
import { sanitizeUserText } from './vibeRules';

export type DiscussionSortMode = 'recent' | 'popular' | 'active';

export const DISCUSSIONS_PAGE_SIZE = 3;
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
  type: 'discussion_reply' | 'comment_reply';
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
  sort: DiscussionSortMode;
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
  | 'promptTooLong';

export function isValidDiscussionSort(value: unknown): value is DiscussionSortMode {
  return value === 'recent' || value === 'popular' || value === 'active';
}

export function normalizeDiscussionSort(value: unknown): DiscussionSortMode {
  return isValidDiscussionSort(value) ? value : 'recent';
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
    sensitivity?: unknown;
  },
  options?: { forceStandardSensitivity?: boolean }
):
  | {
      ok: true;
      value: {
        title: string;
        prompt: string;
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

  const requestedSensitivity: SensitivityLevel =
    input.sensitivity === 'mature_18_plus' ? 'mature_18_plus' : 'standard';

  return {
    ok: true,
    value: {
      title,
      prompt,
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

export function sortDiscussions<
  T extends Pick<
    ServerDiscussionPayload,
    'id' | 'reactions' | 'replyCount' | 'followersCount' | 'lastActivityAt' | 'createdAt'
  >,
>(items: readonly T[], sortMode: DiscussionSortMode): T[] {
  const copy = [...items];
  copy.sort((a, b) => {
    const aCreated = Date.parse(a.createdAt) || 0;
    const bCreated = Date.parse(b.createdAt) || 0;

    if (sortMode === 'popular') {
      const aScore = sumReactions(a.reactions) * 2 + a.followersCount * 2 + a.replyCount;
      const bScore = sumReactions(b.reactions) * 2 + b.followersCount * 2 + b.replyCount;
      if (bScore !== aScore) return bScore - aScore;
      return bCreated - aCreated;
    }

    if (sortMode === 'active') {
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
