import type { User } from 'firebase/auth';
import {
  DEFAULT_RANK_THRESHOLDS,
  normalizeRankThresholds,
  type RankThresholdsMap,
  type RankTier,
} from '../logic/vibeRules';

export interface RankConfigPayload {
  thresholds: RankThresholdsMap;
  updatedAt: string | null;
}

export class RankConfigApiError extends Error {
  status: number;
  errorKey?: string;
  tier?: RankTier;
  constructor(message: string, status: number, errorKey?: string, tier?: RankTier) {
    super(message);
    this.status = status;
    this.errorKey = errorKey;
    this.tier = tier;
  }
}

async function getAuthHeaders(firebaseUser: User | null): Promise<Record<string, string>> {
  if (!firebaseUser) return {};
  const token = await firebaseUser.getIdToken();
  return { Authorization: `Bearer ${token}` };
}

export async function fetchRankThresholdsFromDb(): Promise<RankConfigPayload> {
  const res = await fetch('/api/ranks/config');
  if (!res.ok) {
    return {
      thresholds: { ...DEFAULT_RANK_THRESHOLDS },
      updatedAt: null,
    };
  }
  const data = (await res.json()) as {
    thresholds?: Partial<RankThresholdsMap>;
    updatedAt?: string | null;
  };
  return {
    thresholds: normalizeRankThresholds(data.thresholds),
    updatedAt: data.updatedAt ?? null,
  };
}

export async function saveRankThresholdsToDb(params: {
  firebaseUser: User | null;
  profileId: string;
  thresholds: RankThresholdsMap;
}): Promise<RankConfigPayload> {
  const url = params.firebaseUser
    ? '/api/ranks/config/me'
    : `/api/ranks/config/demo/${encodeURIComponent(params.profileId)}`;
  const authHeaders = await getAuthHeaders(params.firebaseUser);
  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify({ thresholds: params.thresholds }),
  });

  const payload = (await res.json().catch(() => ({}))) as {
    thresholds?: Partial<RankThresholdsMap>;
    updatedAt?: string | null;
    error?: string;
    errorKey?: string;
    tier?: RankTier;
  };

  if (!res.ok) {
    throw new RankConfigApiError(
      payload.error || 'Unable to save rank thresholds.',
      res.status,
      payload.errorKey,
      payload.tier
    );
  }

  return {
    thresholds: normalizeRankThresholds(payload.thresholds),
    updatedAt: payload.updatedAt ?? new Date().toISOString(),
  };
}

export async function resetRankThresholdsToDb(params: {
  firebaseUser: User | null;
  profileId: string;
}): Promise<RankConfigPayload> {
  const url = params.firebaseUser
    ? '/api/ranks/config/me'
    : `/api/ranks/config/demo/${encodeURIComponent(params.profileId)}`;
  const authHeaders = await getAuthHeaders(params.firebaseUser);
  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify({ reset: true }),
  });

  const payload = (await res.json().catch(() => ({}))) as {
    thresholds?: Partial<RankThresholdsMap>;
    updatedAt?: string | null;
    error?: string;
  };

  if (!res.ok) {
    throw new RankConfigApiError(
      payload.error || 'Unable to reset rank thresholds.',
      res.status
    );
  }

  return {
    thresholds: normalizeRankThresholds(payload.thresholds),
    updatedAt: payload.updatedAt ?? new Date().toISOString(),
  };
}
