import type { User } from 'firebase/auth';
import type {
  LeaderboardPeriod,
  LeaderboardScope,
  LeaderboardSnapshot,
} from '../logic/leaderboard';

async function buildAuthHeaders(firebaseUser: User | null): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (firebaseUser) {
    const token = await firebaseUser.getIdToken();
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export async function fetchSidequestLeaderboard(params: {
  firebaseUser: User | null;
  profileId: string;
  isGuest?: boolean;
  scope: LeaderboardScope;
  period: LeaderboardPeriod;
  communityId?: string | null;
}): Promise<LeaderboardSnapshot | null> {
  try {
    const query = new URLSearchParams({
      scope: params.scope,
      period: params.period,
    });
    if (params.scope === 'community' && params.communityId && params.communityId !== 'all') {
      query.set('communityId', params.communityId);
    }

    const base = params.isGuest
      ? '/api/sidequests/leaderboard/public'
      : params.firebaseUser
        ? '/api/sidequests/leaderboard/me'
        : `/api/sidequests/leaderboard/demo/${encodeURIComponent(params.profileId)}`;

    const headers = params.firebaseUser ? await buildAuthHeaders(params.firebaseUser) : undefined;
    const res = await fetch(`${base}?${query.toString()}`, { headers });
    if (!res.ok) return null;
    const data = (await res.json()) as { snapshot?: LeaderboardSnapshot };
    return data.snapshot ?? null;
  } catch {
    return null;
  }
}

export async function syncLeaderboardCommunityMembership(params: {
  firebaseUser: User | null;
  profileId: string;
  communityId: string;
  action: 'join' | 'leave';
}): Promise<string[] | null> {
  try {
    const endpoint = params.firebaseUser
      ? '/api/sidequests/leaderboard/me/communities'
      : `/api/sidequests/leaderboard/demo/${encodeURIComponent(params.profileId)}/communities`;
    const headers = await buildAuthHeaders(params.firebaseUser);
    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        communityId: params.communityId,
        action: params.action,
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { joinedCommunityIds?: string[] };
    return Array.isArray(data.joinedCommunityIds) ? data.joinedCommunityIds : null;
  } catch {
    return null;
  }
}
