import type { User as FirebaseUser } from 'firebase/auth';
import type {
  CreatePollInput,
  CreatePollValidationErrorKey,
  PollsSnapshotResponse,
} from '../logic/unfilteredPolls';

const DEMO_PROFILE_IDS = new Set(['user_maya', 'user_leo', 'user_sora']);

export type CastPollVoteApiResult =
  | { ok: true; snapshot: PollsSnapshotResponse }
  | {
      ok: false;
      code: 'already_voted' | 'poll_closed' | 'poll_not_found' | 'invalid_option' | 'network_error';
      error: string;
      snapshot?: PollsSnapshotResponse;
    };

export type CreatePollApiResult =
  | { ok: true; pollId: string; snapshot: PollsSnapshotResponse }
  | {
      ok: false;
      code: 'rate_limit_reached' | 'duplicate_poll' | 'validation_error' | 'network_error';
      errorKey?: CreatePollValidationErrorKey;
      error: string;
    };

export function hasServerPollTarget(
  firebaseUser: FirebaseUser | null,
  profileId: string,
  isGuest: boolean
): boolean {
  if (isGuest) return false;
  return Boolean(firebaseUser) || DEMO_PROFILE_IDS.has(profileId);
}

export async function fetchUnfilteredPollsFromDb(
  firebaseUser: FirebaseUser | null,
  profileId: string,
  isGuest: boolean
): Promise<PollsSnapshotResponse | null> {
  try {
    let url = '/api/unfiltered/polls/public';
    const headers: Record<string, string> = {};

    if (!isGuest && firebaseUser) {
      const token = await firebaseUser.getIdToken();
      url = '/api/unfiltered/polls/me';
      headers.Authorization = `Bearer ${token}`;
    } else if (!isGuest && DEMO_PROFILE_IDS.has(profileId)) {
      url = `/api/unfiltered/polls/demo/${encodeURIComponent(profileId)}`;
    }

    const res = await fetch(url, { method: 'GET', headers });
    if (!res.ok) return null;
    const data = (await res.json()) as { snapshot?: PollsSnapshotResponse };
    return data.snapshot ?? null;
  } catch {
    return null;
  }
}

export async function createPollInDb(
  firebaseUser: FirebaseUser | null,
  profileId: string,
  input: CreatePollInput & { creatorName?: string; creatorUsername?: string }
): Promise<CreatePollApiResult> {
  try {
    let url: string | null = null;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };

    if (firebaseUser) {
      const token = await firebaseUser.getIdToken();
      url = '/api/unfiltered/polls/me';
      headers.Authorization = `Bearer ${token}`;
    } else if (DEMO_PROFILE_IDS.has(profileId)) {
      url = `/api/unfiltered/polls/demo/${encodeURIComponent(profileId)}`;
    }

    if (!url) {
      return {
        ok: false,
        code: 'network_error',
        error: 'No server poll creation endpoint available for this session.',
      };
    }

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(input),
    });

    const data = (await res.json().catch(() => ({}))) as {
      pollId?: string;
      snapshot?: PollsSnapshotResponse;
      code?: string;
      errorKey?: CreatePollValidationErrorKey;
      error?: string;
    };

    if (res.ok && data.snapshot && data.pollId) {
      return { ok: true, pollId: data.pollId, snapshot: data.snapshot };
    }

    if (data.code === 'rate_limit_reached') {
      return {
        ok: false,
        code: 'rate_limit_reached',
        error: data.error || 'Rate limit reached.',
      };
    }

    if (data.code === 'duplicate_poll') {
      return {
        ok: false,
        code: 'duplicate_poll',
        error: data.error || 'Duplicate poll detected.',
      };
    }

    if (data.errorKey) {
      return {
        ok: false,
        code: 'validation_error',
        errorKey: data.errorKey,
        error: data.error || 'Invalid poll data.',
      };
    }

    return {
      ok: false,
      code: 'network_error',
      error: data.error || 'Unable to publish poll.',
    };
  } catch {
    return {
      ok: false,
      code: 'network_error',
      error: 'Network error while publishing poll.',
    };
  }
}

export async function castPollVoteInDb(
  firebaseUser: FirebaseUser | null,
  profileId: string,
  pollId: string,
  optionId: string
): Promise<CastPollVoteApiResult> {
  try {
    let url: string | null = null;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };

    if (firebaseUser) {
      const token = await firebaseUser.getIdToken();
      url = `/api/unfiltered/polls/me/${encodeURIComponent(pollId)}/vote`;
      headers.Authorization = `Bearer ${token}`;
    } else if (DEMO_PROFILE_IDS.has(profileId)) {
      url = `/api/unfiltered/polls/demo/${encodeURIComponent(profileId)}/${encodeURIComponent(pollId)}/vote`;
    }

    if (!url) {
      return {
        ok: false,
        code: 'network_error',
        error: 'No server poll endpoint available for this session.',
      };
    }

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ optionId }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      snapshot?: PollsSnapshotResponse;
      code?: CastPollVoteApiResult extends { ok: false; code: infer C } ? C : never;
      error?: string;
    };

    if (res.ok && data.snapshot) {
      return { ok: true, snapshot: data.snapshot };
    }

    const validCodes = new Set([
      'already_voted',
      'poll_closed',
      'poll_not_found',
      'invalid_option',
    ]);
    const code =
      typeof data.code === 'string' && validCodes.has(data.code)
        ? (data.code as 'already_voted' | 'poll_closed' | 'poll_not_found' | 'invalid_option')
        : 'network_error';

    return {
      ok: false,
      code,
      error: data.error || 'Unable to record vote.',
      snapshot: data.snapshot,
    };
  } catch {
    return {
      ok: false,
      code: 'network_error',
      error: 'Network error while recording your vote.',
    };
  }
}
