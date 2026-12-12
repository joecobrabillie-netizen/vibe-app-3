import type { User as FirebaseUser } from 'firebase/auth';
import type {
  DiscussionCategoryFilter,
  DiscussionCategoryId,
  DiscussionFilterMode,
  DiscussionsPageResponse,
  DiscussionValidationErrorKey,
  ServerNotificationPayload,
} from '../logic/unfilteredDiscussions';
import type { ReactionKind, SensitivityLevel } from '../types/vibe';

const DEMO_PROFILE_IDS = new Set(['user_maya', 'user_leo', 'user_sora']);

async function getDiscussionBaseUrl(
  firebaseUser: FirebaseUser | null,
  profileId: string,
  isGuest: boolean
): Promise<{ baseUrl: string; headers: Record<string, string>; readOnly: boolean } | null> {
  if (isGuest) {
    return { baseUrl: '/api/unfiltered/discussions/public', headers: {}, readOnly: true };
  }
  if (firebaseUser) {
    const token = await firebaseUser.getIdToken();
    return {
      baseUrl: '/api/unfiltered/discussions/me',
      headers: { Authorization: `Bearer ${token}` },
      readOnly: false,
    };
  }
  if (DEMO_PROFILE_IDS.has(profileId)) {
    return {
      baseUrl: `/api/unfiltered/discussions/demo/${encodeURIComponent(profileId)}`,
      headers: {},
      readOnly: false,
    };
  }
  return null;
}

export async function fetchDiscussionsPageFromDb(params: {
  firebaseUser: FirebaseUser | null;
  profileId: string;
  isGuest: boolean;
  category: DiscussionCategoryFilter;
  filter: DiscussionFilterMode;
  offset: number;
  limit: number;
}): Promise<DiscussionsPageResponse | null> {
  try {
    const target = await getDiscussionBaseUrl(
      params.firebaseUser,
      params.profileId,
      params.isGuest
    );
    if (!target) return null;

    const query = new URLSearchParams({
      category: params.category,
      filter: params.filter,
      offset: String(params.offset),
      limit: String(params.limit),
    });

    const res = await fetch(`${target.baseUrl}?${query.toString()}`, {
      method: 'GET',
      headers: target.headers,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { page?: DiscussionsPageResponse };
    return data.page ?? null;
  } catch {
    return null;
  }
}

export async function createDiscussionInDbApi(params: {
  firebaseUser: FirebaseUser | null;
  profileId: string;
  title: string;
  prompt: string;
  category?: DiscussionCategoryId;
  sensitivity: SensitivityLevel;
}): Promise<{ ok: true; discussionId: string } | { ok: false; errorKey?: DiscussionValidationErrorKey; error?: string }> {
  try {
    const target = await getDiscussionBaseUrl(params.firebaseUser, params.profileId, false);
    if (!target || target.readOnly) {
      return { ok: false, error: 'Sign in required.' };
    }
    const res = await fetch(target.baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...target.headers },
      body: JSON.stringify({
        title: params.title,
        prompt: params.prompt,
        category: params.category ?? 'general',
        sensitivity: params.sensitivity,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      discussionId?: string;
      errorKey?: DiscussionValidationErrorKey;
      error?: string;
    };
    if (res.ok && data.discussionId) {
      return { ok: true, discussionId: data.discussionId };
    }
    return { ok: false, errorKey: data.errorKey, error: data.error };
  } catch {
    return { ok: false, error: 'Network error.' };
  }
}

export async function addDiscussionCommentInDbApi(params: {
  firebaseUser: FirebaseUser | null;
  profileId: string;
  discussionId: string;
  body: string;
  parentCommentId?: string | null;
}): Promise<{ ok: true; commentId: string } | { ok: false; errorKey?: DiscussionValidationErrorKey; error?: string }> {
  try {
    const target = await getDiscussionBaseUrl(params.firebaseUser, params.profileId, false);
    if (!target || target.readOnly) {
      return { ok: false, error: 'Sign in required.' };
    }
    const res = await fetch(
      `${target.baseUrl}/${encodeURIComponent(params.discussionId)}/comments`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...target.headers },
        body: JSON.stringify({
          body: params.body,
          parentCommentId: params.parentCommentId ?? null,
        }),
      }
    );
    const data = (await res.json().catch(() => ({}))) as {
      commentId?: string;
      errorKey?: DiscussionValidationErrorKey;
      error?: string;
    };
    if (res.ok && data.commentId) {
      return { ok: true, commentId: data.commentId };
    }
    return { ok: false, errorKey: data.errorKey, error: data.error };
  } catch {
    return { ok: false, error: 'Network error.' };
  }
}

export async function editDiscussionCommentInDbApi(params: {
  firebaseUser: FirebaseUser | null;
  profileId: string;
  commentId: string;
  body: string;
}): Promise<{ ok: true } | { ok: false; errorKey?: DiscussionValidationErrorKey; error?: string }> {
  try {
    const target = await getDiscussionBaseUrl(params.firebaseUser, params.profileId, false);
    if (!target || target.readOnly) {
      return { ok: false, error: 'Sign in required.' };
    }
    const res = await fetch(
      `${target.baseUrl}/comments/${encodeURIComponent(params.commentId)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...target.headers },
        body: JSON.stringify({ body: params.body }),
      }
    );
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      errorKey?: DiscussionValidationErrorKey;
      error?: string;
    };
    if (res.ok) return { ok: true };
    return { ok: false, errorKey: data.errorKey, error: data.error };
  } catch {
    return { ok: false, error: 'Network error.' };
  }
}

export async function deleteDiscussionCommentInDbApi(params: {
  firebaseUser: FirebaseUser | null;
  profileId: string;
  commentId: string;
}): Promise<boolean> {
  try {
    const target = await getDiscussionBaseUrl(params.firebaseUser, params.profileId, false);
    if (!target || target.readOnly) return false;
    const res = await fetch(
      `${target.baseUrl}/comments/${encodeURIComponent(params.commentId)}`,
      {
        method: 'DELETE',
        headers: target.headers,
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function toggleDiscussionReactionInDbApi(params: {
  firebaseUser: FirebaseUser | null;
  profileId: string;
  targetType: 'discussion' | 'comment';
  targetId: string;
  kind: ReactionKind;
}): Promise<boolean> {
  try {
    const target = await getDiscussionBaseUrl(params.firebaseUser, params.profileId, false);
    if (!target || target.readOnly) return false;
    const res = await fetch(`${target.baseUrl}/reactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...target.headers },
      body: JSON.stringify({
        targetType: params.targetType,
        targetId: params.targetId,
        kind: params.kind,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function toggleDiscussionFollowInDbApi(params: {
  firebaseUser: FirebaseUser | null;
  profileId: string;
  discussionId: string;
}): Promise<{ ok: boolean; isFollowed?: boolean }> {
  try {
    const target = await getDiscussionBaseUrl(params.firebaseUser, params.profileId, false);
    if (!target || target.readOnly) return { ok: false };
    const res = await fetch(
      `${target.baseUrl}/${encodeURIComponent(params.discussionId)}/follow`,
      {
        method: 'POST',
        headers: target.headers,
      }
    );
    if (!res.ok) return { ok: false };
    const data = (await res.json()) as { isFollowed?: boolean };
    return { ok: true, isFollowed: data.isFollowed };
  } catch {
    return { ok: false };
  }
}

export async function hideDiscussionContentInDbApi(params: {
  firebaseUser: FirebaseUser | null;
  profileId: string;
  targetType: 'discussion' | 'comment';
  targetId: string;
  scope?: 'user' | 'global';
}): Promise<boolean> {
  try {
    const target = await getDiscussionBaseUrl(params.firebaseUser, params.profileId, false);
    if (!target || target.readOnly) return false;
    const res = await fetch(`${target.baseUrl}/hide`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...target.headers },
      body: JSON.stringify({
        targetType: params.targetType,
        targetId: params.targetId,
        scope: params.scope ?? 'user',
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchDbNotifications(params: {
  firebaseUser: FirebaseUser | null;
  profileId: string;
  isGuest: boolean;
}): Promise<ServerNotificationPayload[]> {
  try {
    if (params.isGuest) return [];
    let url: string | null = null;
    const headers: Record<string, string> = {};
    if (params.firebaseUser) {
      const token = await params.firebaseUser.getIdToken();
      url = '/api/unfiltered/notifications/me';
      headers.Authorization = `Bearer ${token}`;
    } else if (DEMO_PROFILE_IDS.has(params.profileId)) {
      url = `/api/unfiltered/notifications/demo/${encodeURIComponent(params.profileId)}`;
    }
    if (!url) return [];
    const res = await fetch(url, { method: 'GET', headers });
    if (!res.ok) return [];
    const data = (await res.json()) as { notifications?: ServerNotificationPayload[] };
    return Array.isArray(data.notifications) ? data.notifications : [];
  } catch {
    return [];
  }
}

export async function markDbNotificationsRead(params: {
  firebaseUser: FirebaseUser | null;
  profileId: string;
  ids?: string[];
}): Promise<void> {
  try {
    let url: string | null = null;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (params.firebaseUser) {
      const token = await params.firebaseUser.getIdToken();
      url = '/api/unfiltered/notifications/me/read';
      headers.Authorization = `Bearer ${token}`;
    } else if (DEMO_PROFILE_IDS.has(params.profileId)) {
      url = `/api/unfiltered/notifications/demo/${encodeURIComponent(params.profileId)}/read`;
    }
    if (!url) return;
    await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(params.ids ? { ids: params.ids } : {}),
    });
  } catch {
    // Non-blocking
  }
}
