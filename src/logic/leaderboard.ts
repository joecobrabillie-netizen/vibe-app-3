import { getRankFromXP, type RankThresholdsMap, type RankTier } from './vibeRules.ts';

export type LeaderboardScope = 'friends' | 'community' | 'global';
export type LeaderboardPeriod = 'today' | 'week' | 'month' | 'all';

export const LEADERBOARD_SCOPES: readonly LeaderboardScope[] = [
  'friends',
  'community',
  'global',
];

export const LEADERBOARD_PERIODS: readonly LeaderboardPeriod[] = [
  'today',
  'week',
  'month',
  'all',
];

export interface LeaderboardUserRecord {
  uid: string;
  profileId: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  communityIds: string[];
  isSuspended?: boolean;
}

export interface LeaderboardXpEventRecord {
  uid: string;
  xpAmount: number;
  createdAt: Date | string;
}

export interface LeaderboardRankInfo {
  index: number;
  tier: RankTier;
  name: string;
  labelFr: string;
  labelEn: string;
  isCertified: boolean;
}

export interface LeaderboardEntry {
  rank: number;
  podiumPosition: 1 | 2 | 3 | null;
  uid: string;
  profileId: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  totalXp: number;
  periodXp: number;
  rankInfo: LeaderboardRankInfo;
  isCurrentUser: boolean;
  isFriend: boolean;
  sharedCommunityIds: string[];
}

export interface LeaderboardCommunityOption {
  id: string;
  nameFr: string;
  nameEn: string;
  memberCount: number;
}

export interface LeaderboardSnapshot {
  scope: LeaderboardScope;
  period: LeaderboardPeriod;
  selectedCommunityId: string | null;
  availableCommunities: LeaderboardCommunityOption[];
  periodWindowStart: string | null;
  generatedAt: string;
  entries: LeaderboardEntry[];
  currentUserEntry: LeaderboardEntry | null;
  totalParticipants: number;
}

export function normalizeLeaderboardScope(raw: unknown): LeaderboardScope {
  if (raw === 'friends' || raw === 'community' || raw === 'global') {
    return raw;
  }
  return 'global';
}

export function normalizeLeaderboardPeriod(raw: unknown): LeaderboardPeriod {
  if (raw === 'today' || raw === 'week' || raw === 'month' || raw === 'all') {
    return raw;
  }
  return 'week';
}

export function getPeriodStartDate(
  period: LeaderboardPeriod,
  now: Date = new Date()
): Date | null {
  if (period === 'all') {
    return null;
  }

  const startOfUtcDayMs = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
    0,
    0,
    0,
    0
  );

  if (period === 'today') {
    return new Date(startOfUtcDayMs);
  }
  if (period === 'week') {
    // 7-day rolling window aligned to UTC midnight (today + previous 6 days)
    return new Date(startOfUtcDayMs - 6 * 86_400_000);
  }
  // 30-day rolling window aligned to UTC midnight (today + previous 29 days)
  return new Date(startOfUtcDayMs - 29 * 86_400_000);
}

function toTimestampMs(value: Date | string): number | null {
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

export interface ComputeLeaderboardParams {
  users: LeaderboardUserRecord[];
  xpEvents: LeaderboardXpEventRecord[];
  viewerUid: string | null;
  viewerFriendUids: string[];
  viewerCommunityIds: string[];
  blockedUids: string[];
  scope: LeaderboardScope;
  period: LeaderboardPeriod;
  selectedCommunityId?: string | null;
  rankThresholds?: Partial<RankThresholdsMap> | null;
  now?: Date;
}

export function computeLeaderboardEntries(params: ComputeLeaderboardParams): {
  entries: LeaderboardEntry[];
  currentUserEntry: LeaderboardEntry | null;
  periodWindowStart: string | null;
} {
  const now = params.now ?? new Date();
  const nowMs = now.getTime();
  const windowStart = getPeriodStartDate(params.period, now);
  const windowStartMs = windowStart ? windowStart.getTime() : null;

  const blockedSet = new Set(params.blockedUids);
  const friendSet = new Set(params.viewerFriendUids);
  const viewerCommSet = new Set(params.viewerCommunityIds);

  const requestedCommunity =
    params.selectedCommunityId && params.selectedCommunityId !== 'all'
      ? params.selectedCommunityId
      : null;

  const eligibleUsers = params.users.filter((user) => {
    if (user.isSuspended) return false;
    const isSelf = params.viewerUid !== null && user.uid === params.viewerUid;
    if (!isSelf && (blockedSet.has(user.uid) || blockedSet.has(user.profileId))) {
      return false;
    }

    if (params.scope === 'friends') {
      if (!params.viewerUid) return false;
      return isSelf || friendSet.has(user.uid) || friendSet.has(user.profileId);
    }

    if (params.scope === 'community') {
      if (!params.viewerUid || viewerCommSet.size === 0) return false;
      if (requestedCommunity) {
        if (!viewerCommSet.has(requestedCommunity)) return false;
        return user.communityIds.includes(requestedCommunity);
      }
      return isSelf || user.communityIds.some((cid) => viewerCommSet.has(cid));
    }

    return true;
  });

  const eligibleUidSet = new Set(eligibleUsers.map((u) => u.uid));
  const totalsByUid = new Map<string, { totalXp: number; periodXp: number }>();

  for (const uid of eligibleUidSet) {
    totalsByUid.set(uid, { totalXp: 0, periodXp: 0 });
  }

  for (const evt of params.xpEvents) {
    const bucket = totalsByUid.get(evt.uid);
    if (!bucket) continue;
    const amount = Number.isFinite(evt.xpAmount) ? Math.max(0, Math.floor(evt.xpAmount)) : 0;
    if (amount === 0) continue;

    const eventMs = toTimestampMs(evt.createdAt);
    if (eventMs === null || eventMs > nowMs) continue;

    bucket.totalXp += amount;
    if (windowStartMs === null || eventMs >= windowStartMs) {
      bucket.periodXp += amount;
    }
  }

  const unsortedEntries: Omit<LeaderboardEntry, 'rank' | 'podiumPosition'>[] = eligibleUsers.map(
    (user) => {
      const stats = totalsByUid.get(user.uid) ?? { totalXp: 0, periodXp: 0 };
      const rankStatus = getRankFromXP(stats.totalXp, params.rankThresholds);
      const isSelf = params.viewerUid !== null && user.uid === params.viewerUid;
      const sharedCommunityIds = user.communityIds.filter((cid) => viewerCommSet.has(cid));

      return {
        uid: user.uid,
        profileId: user.profileId,
        username: user.username,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
        totalXp: stats.totalXp,
        periodXp: params.period === 'all' ? stats.totalXp : stats.periodXp,
        rankInfo: {
          index: rankStatus.currentRank.index,
          tier: rankStatus.currentRank.tier,
          name: rankStatus.currentRank.name,
          labelFr: rankStatus.currentRank.label.fr,
          labelEn: rankStatus.currentRank.label.en,
          isCertified: rankStatus.isCertified,
        },
        isCurrentUser: isSelf,
        isFriend: !isSelf && (friendSet.has(user.uid) || friendSet.has(user.profileId)),
        sharedCommunityIds,
      };
    }
  );

  unsortedEntries.sort((a, b) => {
    if (params.period === 'all') {
      if (b.totalXp !== a.totalXp) return b.totalXp - a.totalXp;
    } else {
      if (b.periodXp !== a.periodXp) return b.periodXp - a.periodXp;
      if (b.totalXp !== a.totalXp) return b.totalXp - a.totalXp;
    }
    return a.displayName.localeCompare(b.displayName, 'fr', { sensitivity: 'base' });
  });

  const entries: LeaderboardEntry[] = unsortedEntries.map((item, idx) => {
    const rank = idx + 1;
    return {
      ...item,
      rank,
      podiumPosition: rank <= 3 ? (rank as 1 | 2 | 3) : null,
    };
  });

  const currentUserEntry =
    params.viewerUid !== null
      ? entries.find((entry) => entry.uid === params.viewerUid) ?? null
      : null;

  return {
    entries,
    currentUserEntry,
    periodWindowStart: windowStart ? windowStart.toISOString() : null,
  };
}
