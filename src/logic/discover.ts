import type { AgeGroup, SensitivityLevel } from '../types/vibe';

export type DiscoverCategory = 'all' | 'creative' | 'music' | 'tech' | 'sport' | 'culture';
export type DiscoverCategoryValue = Exclude<DiscoverCategory, 'all'>;
export type CommunityPrivacyLevel = 'public' | 'request_to_join' | 'private';
export type DiscoverRecommendationSectionId =
  | 'recommended'
  | 'popular'
  | 'new'
  | 'active'
  | 'friends';

export type DiscoverSearchEntityKind =
  | 'community'
  | 'user'
  | 'theme'
  | 'quest'
  | 'event';

export interface DiscoverCommunityItem {
  id: string;
  slug: string;
  nameFr: string;
  nameEn: string;
  descriptionFr: string;
  descriptionEn: string;
  coverUrl: string;
  accentColor: 'violet' | 'mint' | 'coral';
  category: DiscoverCategoryValue;
  interestIds: string[];
  privacyLevel: CommunityPrivacyLevel;
  isMinorSafe: boolean;
  memberCount: number;
  activeMembersRecent: number | null;
  recentPostsCount: number;
  upcomingEventsCount: number;
  createdAt: string;
  recommendationReasons?: Array<'interest_match' | 'activity_affinity' | 'friend_circle' | 'fresh_pick'>;
  friendMemberNames?: string[];
  recommendationScore?: number;
}

export interface DiscoverSearchSuggestion {
  id: string;
  kind: DiscoverSearchEntityKind;
  titleFr: string;
  titleEn: string;
  subtitleFr: string;
  subtitleEn: string;
  badgeFr?: string;
  badgeEn?: string;
  imageUrl?: string;
  communityId?: string;
  score: number;
}

export interface DiscoverCommunityHit extends DiscoverCommunityItem {
  score: number;
}

export interface DiscoverUserHit {
  uid: string;
  profileId: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  locationLabel: string;
  xp: number;
  interestTags: string[];
  score: number;
}

export interface DiscoverThemeHit {
  id: string;
  labelFr: string;
  labelEn: string;
  category: DiscoverCategoryValue;
  communitiesCount: number;
  score: number;
}

export interface DiscoverQuestHit {
  id: string;
  titleFr: string;
  titleEn: string;
  descriptionFr: string;
  descriptionEn: string;
  category: string;
  difficulty: string;
  xpReward: number;
  participantsCount: number;
  communityId: string | null;
  score: number;
}

export type DiscoverEventType =
  | 'online_event'
  | 'creative_contest'
  | 'collective_challenge'
  | 'workshop'
  | 'supervised_meetup';

export interface DiscoverEventHit {
  id: string;
  communityId: string;
  communityNameFr: string;
  communityNameEn: string;
  eventType: DiscoverEventType;
  titleFr: string;
  titleEn: string;
  descriptionFr: string;
  descriptionEn: string;
  imageUrl: string;
  locationLabel: string;
  timezone: string;
  creatorName?: string;
  supervisionLabelFr?: string;
  supervisionLabelEn?: string;
  startsAt: string;
  endsAt: string | null;
  category: string;
  isMinorSafe: boolean;
  attendeesCount: number;
  userAttending: boolean;
  reminderEnabled?: boolean;
  reminderLeadMinutes?: number;
  score: number;
}

export interface DiscoverSearchResponse {
  query: string;
  totalCount: number;
  suggestions: DiscoverSearchSuggestion[];
  communities: DiscoverCommunityHit[];
  users: DiscoverUserHit[];
  themes: DiscoverThemeHit[];
  quests: DiscoverQuestHit[];
  events: DiscoverEventHit[];
}

export interface DiscoverSearchHistoryItem {
  id: number;
  query: string;
  kind: DiscoverSearchEntityKind | 'query';
  targetId: string | null;
  createdAt: string;
}

export interface DiscoverEventItem {
  id: string;
  communityId: string;
  communityNameFr: string;
  communityNameEn: string;
  eventType: DiscoverEventType;
  titleFr: string;
  titleEn: string;
  descriptionFr: string;
  descriptionEn: string;
  imageUrl: string;
  locationLabel: string;
  timezone: string;
  creatorName?: string;
  supervisionLabelFr?: string;
  supervisionLabelEn?: string;
  startsAt: string;
  endsAt: string | null;
  category: string;
  isMinorSafe: boolean;
  attendeesCount: number;
  userAttending: boolean;
  reminderEnabled?: boolean;
  reminderLeadMinutes?: number;
}

export interface DiscoverPostPreviewItem {
  id: string;
  communityId: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatarUrl: string;
  contentFr: string;
  contentEn: string;
  imageUrl: string;
  reactionsCount: number;
  commentsCount: number;
  sensitivity: SensitivityLevel;
  createdAt: string;
}

export interface DiscoverQuestPreviewItem {
  id: string;
  communityId: string | null;
  titleFr: string;
  titleEn: string;
  difficulty: string;
  xpReward: number;
  participantsCount: number;
  deadlineLabelFr: string;
  deadlineLabelEn: string;
}

export interface CommunityDetailResponse {
  community: DiscoverCommunityItem;
  isJoined: boolean;
  recentPosts: DiscoverPostPreviewItem[];
  upcomingEvents: DiscoverEventItem[];
  activeQuests: DiscoverQuestPreviewItem[];
}

export interface DiscoverRecommendationSectionPage {
  items: DiscoverCommunityItem[];
  total: number;
  offset: number;
  limit: number;
  hasMore: boolean;
}

export interface DiscoverRecommendationsResponse {
  sections: Record<DiscoverRecommendationSectionId, DiscoverRecommendationSectionPage>;
  refreshSeed: number;
  viewerAgeGroup: AgeGroup;
}

export const DISCOVER_PAGE_SIZE = 4;
export const MAX_DISCOVER_SEARCH_QUERY_LEN = 80;
export const MAX_DISCOVER_HISTORY_ITEMS = 8;

const ALLOWED_CATEGORIES = new Set<DiscoverCategory>([
  'all',
  'creative',
  'music',
  'tech',
  'sport',
  'culture',
]);

export function normalizeDiscoverCategory(raw: unknown): DiscoverCategory {
  if (typeof raw === 'string') {
    const clean = raw.trim().toLowerCase() as DiscoverCategory;
    if (ALLOWED_CATEGORIES.has(clean)) {
      return clean;
    }
  }
  return 'all';
}

export function normalizeSearchTerm(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_DISCOVER_SEARCH_QUERY_LEN);
}

export interface WeightedSearchField {
  value: string;
  weight: number;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function scoreSearchMatch(
  rawQuery: string,
  fields: WeightedSearchField[]
): number {
  const normQuery = normalizeSearchTerm(rawQuery);
  if (!normQuery) return 0;

  const tokens = normQuery.split(' ').filter(Boolean);
  let bestScore = 0;

  for (const field of fields) {
    const normField = normalizeSearchTerm(field.value);
    if (!normField) continue;

    let matchScore = 0;
    if (normField === normQuery) {
      matchScore = 120;
    } else if (normField.startsWith(normQuery)) {
      matchScore = 88;
    } else if (new RegExp(`(^|[^a-z0-9])${escapeRegExp(normQuery)}`).test(normField)) {
      matchScore = 64;
    } else if (normField.includes(normQuery)) {
      matchScore = 38;
    }

    if (matchScore > 0) {
      bestScore += matchScore * field.weight;
    }
  }

  // Multi-word query bonus when all tokens appear somewhere across combined fields
  if (tokens.length >= 2) {
    const combined = normalizeSearchTerm(fields.map((f) => f.value).join(' '));
    const matchedTokens = tokens.filter((tok) => combined.includes(tok));
    if (matchedTokens.length === tokens.length) {
      bestScore += 28;
    } else if (bestScore === 0 && matchedTokens.length > 0) {
      bestScore += matchedTokens.length * 10;
    }
  }

  return Math.round(bestScore * 10) / 10;
}

export function filterCommunityForAge<T extends { isMinorSafe: boolean }>(
  community: T,
  viewerAgeGroup: AgeGroup
): boolean {
  if (viewerAgeGroup === '15-17' && !community.isMinorSafe) {
    return false;
  }
  return true;
}

export function paginateItems<T>(
  items: readonly T[],
  offset: number = 0,
  limit: number = DISCOVER_PAGE_SIZE
): {
  items: T[];
  total: number;
  offset: number;
  limit: number;
  hasMore: boolean;
} {
  const safeOffset = Number.isFinite(offset) ? Math.max(0, Math.floor(offset)) : 0;
  const safeLimit = Number.isFinite(limit) ? Math.max(1, Math.min(24, Math.floor(limit))) : DISCOVER_PAGE_SIZE;
  const sliced = items.slice(safeOffset, safeOffset + safeLimit);
  return {
    items: sliced,
    total: items.length,
    offset: safeOffset,
    limit: safeLimit,
    hasMore: safeOffset + sliced.length < items.length,
  };
}

function hashRotationJitter(communityId: string, refreshSeed: number): number {
  let hash = Math.abs(Math.floor(refreshSeed)) + 2166136261;
  for (let i = 0; i < communityId.length; i += 1) {
    hash ^= communityId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  // Bounded jitter between 0 and 14 so relevance stays dominant while allowing gentle rotation
  return (Math.abs(hash) % 15);
}

export interface ScoreRecommendationParams {
  community: DiscoverCommunityItem;
  viewerInterestIds: readonly string[];
  viewerInterestCategories: readonly DiscoverCategoryValue[];
  viewerInteractedCategories: Record<string, number>;
  friendNamesInCommunity: readonly string[];
  refreshSeed: number;
}

export function scoreCommunityRecommendation(params: ScoreRecommendationParams): {
  score: number;
  reasons: Array<'interest_match' | 'activity_affinity' | 'friend_circle' | 'fresh_pick'>;
} {
  const {
    community,
    viewerInterestIds,
    viewerInterestCategories,
    viewerInteractedCategories,
    friendNamesInCommunity,
    refreshSeed,
  } = params;

  let score = 0;
  const reasons: Array<'interest_match' | 'activity_affinity' | 'friend_circle' | 'fresh_pick'> = [];

  const matchedInterests = community.interestIds.filter((id) =>
    viewerInterestIds.includes(id)
  );
  if (matchedInterests.length > 0) {
    score += matchedInterests.length * 36;
    reasons.push('interest_match');
  }

  if (viewerInterestCategories.includes(community.category)) {
    score += 22;
    if (!reasons.includes('interest_match')) {
      reasons.push('interest_match');
    }
  }

  const categoryInteractions = Math.max(
    0,
    viewerInteractedCategories[community.category] ?? 0
  );
  if (categoryInteractions > 0) {
    score += Math.min(48, categoryInteractions * 14);
    reasons.push('activity_affinity');
  }

  if (friendNamesInCommunity.length > 0) {
    score += Math.min(45, friendNamesInCommunity.length * 16);
    reasons.push('friend_circle');
  }

  const activeRecent = community.activeMembersRecent ?? 0;
  score += Math.min(20, Math.round(activeRecent / 20));
  score += Math.min(12, community.upcomingEventsCount * 5);

  const jitter = hashRotationJitter(community.id, refreshSeed);
  score += jitter;
  if (reasons.length === 0) {
    reasons.push('fresh_pick');
  }

  return {
    score,
    reasons,
  };
}

export interface BuildRecommendationsParams {
  communities: readonly DiscoverCommunityItem[];
  viewerAgeGroup: AgeGroup;
  viewerJoinedCommunityIds: readonly string[];
  viewerInterestIds: readonly string[];
  viewerInterestCategories: readonly DiscoverCategoryValue[];
  viewerInteractedCategories: Record<string, number>;
  friendsByCommunityId: Record<string, string[]>;
  category?: DiscoverCategory;
  refreshSeed?: number;
  sectionOffsets?: Partial<Record<DiscoverRecommendationSectionId, number>>;
  limit?: number;
}

export function buildRecommendationSections(
  params: BuildRecommendationsParams
): DiscoverRecommendationsResponse {
  const category = params.category ?? 'all';
  const refreshSeed = Number.isFinite(params.refreshSeed)
    ? Math.floor(params.refreshSeed!)
    : 1;
  const limit = params.limit ?? DISCOVER_PAGE_SIZE;
  const joinedSet = new Set(params.viewerJoinedCommunityIds);

  const ageAndCatFiltered = params.communities
    .filter((c) => filterCommunityForAge(c, params.viewerAgeGroup))
    .filter((c) => (category === 'all' ? true : c.category === category))
    .map((c) => ({
      ...c,
      friendMemberNames: params.friendsByCommunityId[c.id] ?? c.friendMemberNames ?? [],
    }));

  // 1. Recommandé pour toi — NEVER includes already-joined communities
  const recommendedPool = ageAndCatFiltered
    .filter((c) => !joinedSet.has(c.id))
    .map((c) => {
      const friendNames = c.friendMemberNames ?? [];
      const scored = scoreCommunityRecommendation({
        community: c,
        viewerInterestIds: params.viewerInterestIds,
        viewerInterestCategories: params.viewerInterestCategories,
        viewerInteractedCategories: params.viewerInteractedCategories,
        friendNamesInCommunity: friendNames,
        refreshSeed,
      });
      return {
        ...c,
        recommendationReasons: scored.reasons,
        recommendationScore: scored.score,
      };
    })
    .sort((a, b) => {
      const diff = (b.recommendationScore ?? 0) - (a.recommendationScore ?? 0);
      if (diff !== 0) return diff;
      return (b.activeMembersRecent ?? 0) - (a.activeMembersRecent ?? 0);
    });

  // 2. Communautés populaires
  const popularPool = [...ageAndCatFiltered].sort((a, b) => {
    const diff = b.memberCount - a.memberCount;
    if (diff !== 0) return diff;
    return (b.activeMembersRecent ?? 0) - (a.activeMembersRecent ?? 0);
  });

  // 3. Nouvelles communautés
  const newPool = [...ageAndCatFiltered].sort((a, b) => {
    const ta = Date.parse(a.createdAt) || 0;
    const tb = Date.parse(b.createdAt) || 0;
    if (tb !== ta) return tb - ta;
    return b.memberCount - a.memberCount;
  });

  // 4. Communautés actives
  const activePool = [...ageAndCatFiltered].sort((a, b) => {
    const scoreA =
      (a.activeMembersRecent ?? 0) * 3 +
      a.recentPostsCount * 10 +
      a.upcomingEventsCount * 15;
    const scoreB =
      (b.activeMembersRecent ?? 0) * 3 +
      b.recentPostsCount * 10 +
      b.upcomingEventsCount * 15;
    if (scoreB !== scoreA) return scoreB - scoreA;
    return b.memberCount - a.memberCount;
  });

  // 5. Communautés de tes amis
  const friendsPool = ageAndCatFiltered
    .filter((c) => (c.friendMemberNames?.length ?? 0) > 0)
    .sort((a, b) => {
      const countDiff =
        (b.friendMemberNames?.length ?? 0) - (a.friendMemberNames?.length ?? 0);
      if (countDiff !== 0) return countDiff;
      return (b.activeMembersRecent ?? 0) - (a.activeMembersRecent ?? 0);
    });

  return {
    sections: {
      recommended: paginateItems(
        recommendedPool,
        params.sectionOffsets?.recommended ?? 0,
        limit
      ),
      popular: paginateItems(popularPool, params.sectionOffsets?.popular ?? 0, limit),
      new: paginateItems(newPool, params.sectionOffsets?.new ?? 0, limit),
      active: paginateItems(activePool, params.sectionOffsets?.active ?? 0, limit),
      friends: paginateItems(friendsPool, params.sectionOffsets?.friends ?? 0, limit),
    },
    refreshSeed,
    viewerAgeGroup: params.viewerAgeGroup,
  };
}

const THEME_DISPLAY_LABELS: Record<string, { fr: string; en: string }> = {
  int_music: { fr: 'Musique & Prod', en: 'Music & Prod' },
  int_design: { fr: 'Design & Art', en: 'Design & Art' },
  int_photo: { fr: 'Photo & Cinéma', en: 'Photo & Film' },
  int_tech: { fr: 'Code & IA Créative', en: 'Creative Tech' },
  int_sport: { fr: 'Sports Urbains', en: 'Street Sports' },
  int_culture: { fr: 'Débats & Société', en: 'Culture & Ideas' },
};

export function getDiscoverThemeDisplay(interestId: string, locale: 'fr' | 'en'): string {
  const entry = THEME_DISPLAY_LABELS[interestId];
  if (entry) return locale === 'fr' ? entry.fr : entry.en;
  return interestId.replace(/^int_/, '');
}

