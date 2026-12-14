import { auth } from '../firebase';
import type {
  CentralizedProgressionSnapshot,
  RealXpEventPayload,
  UnlockedBadgeRecord,
} from '../logic/progression';
import { DEFAULT_RANK_THRESHOLDS } from '../logic/vibeRules';

const DEMO_PROFILE_IDS = new Set(['user_maya', 'user_leo', 'user_sora']);

export type ProgressionSnapshotResponse = CentralizedProgressionSnapshot;

const EMPTY_PROGRESSION: ProgressionSnapshotResponse = {
  totalXp: 0,
  totalRecordedXp: 0,
  vibePoints: 0,
  xpHistory: [],
  vibePointsHistory: [],
  completedQuests: [],
  completedQuestsCount: 0,
  postsCount: 0,
  joinedCommunitiesCount: 0,
  unlockedBadges: [],
  rankThresholds: { ...DEFAULT_RANK_THRESHOLDS },
  peerXpByProfileId: {},
};

async function getAuthHeaders(isAuthed: boolean): Promise<Record<string, string> | null> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (isAuthed) {
    const user = auth.currentUser;
    if (!user) return null;
    const token = await user.getIdToken();
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function getEndpointBase(profileId: string, isAuthed: boolean): string | null {
  if (isAuthed) return '/api/progression/me';
  if (DEMO_PROFILE_IDS.has(profileId)) {
    return `/api/progression/demo/${encodeURIComponent(profileId)}`;
  }
  return null;
}

export async function fetchProgressionFromDb(
  profileId: string,
  isAuthed: boolean,
  postsCount?: number
): Promise<ProgressionSnapshotResponse | null> {
  const base = getEndpointBase(profileId, isAuthed);
  if (!base) return null;

  try {
    const headers = await getAuthHeaders(isAuthed);
    if (!headers) return null;

    const query =
      typeof postsCount === 'number' && Number.isFinite(postsCount) && postsCount >= 0
        ? `?postsCount=${Math.floor(postsCount)}`
        : '';
    const res = await fetch(`${base}${query}`, { method: 'GET', headers });
    if (!res.ok) return null;
    const data = (await res.json()) as { progression?: ProgressionSnapshotResponse };
    return data.progression ?? EMPTY_PROGRESSION;
  } catch {
    return null;
  }
}

export async function awardStarterBonusToDb(
  isAuthed: boolean
): Promise<ProgressionSnapshotResponse | null> {
  if (!isAuthed) return null;
  try {
    const headers = await getAuthHeaders(true);
    if (!headers) return null;
    const res = await fetch('/api/progression/me/starter', {
      method: 'POST',
      headers,
      body: JSON.stringify({}),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { progression?: ProgressionSnapshotResponse };
    return data.progression ?? null;
  } catch {
    return null;
  }
}

export async function recordXpEventInDb(
  profileId: string,
  payload: RealXpEventPayload,
  isAuthed: boolean
): Promise<ProgressionSnapshotResponse | null> {
  const base = getEndpointBase(profileId, isAuthed);
  if (!base) return null;

  try {
    const headers = await getAuthHeaders(isAuthed);
    if (!headers) return null;

    const res = await fetch(`${base}/events`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { progression?: ProgressionSnapshotResponse };
    return data.progression ?? null;
  } catch {
    return null;
  }
}

export async function syncUnlockedBadgesToDb(
  profileId: string,
  badgeIds: string[],
  isAuthed: boolean,
  postsCount?: number
): Promise<UnlockedBadgeRecord[] | null> {
  const base = getEndpointBase(profileId, isAuthed);
  if (!base || badgeIds.length === 0) return null;

  try {
    const headers = await getAuthHeaders(isAuthed);
    if (!headers) return null;

    const res = await fetch(`${base}/badges`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        badgeIds,
        ...(typeof postsCount === 'number' && Number.isFinite(postsCount)
          ? { postsCount: Math.floor(postsCount) }
          : {}),
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { unlockedBadges?: UnlockedBadgeRecord[] };
    return data.unlockedBadges ?? null;
  } catch {
    return null;
  }
}
