import type { User } from 'firebase/auth';
import type {
  CommunityDetailResponse,
  DiscoverCategory,
  DiscoverEventItem,
  DiscoverRecommendationSectionId,
  DiscoverRecommendationsResponse,
  DiscoverSearchEntityKind,
  DiscoverSearchHistoryItem,
  DiscoverSearchResponse,
} from '../logic/discover';
import type {
  DiscoverEventTypeFilter,
  PublishEventErrorKey,
  PublishEventInput,
  ReminderLeadMinutes,
} from '../logic/discoverEvents';
import type { AgeGroup } from '../types/vibe';

export interface DiscoverEventsFeedClientResponse {
  items: DiscoverEventItem[];
  total: number;
  hasMore: boolean;
  offset: number;
  limit: number;
  activeEventType: DiscoverEventTypeFilter;
  typeCounts: Record<DiscoverEventTypeFilter, number>;
  activeReminders: Array<{
    eventId: string;
    titleFr: string;
    titleEn: string;
    startsAt: string;
    timezone: string;
    leadMinutes: ReminderLeadMinutes;
    remindAtIso: string;
    isDue: boolean;
    minutesUntilStart: number;
  }>;
  eventNotifications: Array<{
    id: string;
    eventId: string;
    communityId: string;
    type: 'event_reminder' | 'event_published';
    messageFr: string;
    messageEn: string;
    read: boolean;
    createdAt: string;
  }>;
  viewerAgeGroup: AgeGroup;
}

export interface DiscoverEventDetailClientResponse {
  event: DiscoverEventItem;
  community: CommunityDetailResponse['community'];
  isCommunityMember: boolean;
  attendees: Array<{
    profileId: string;
    displayName: string;
    username: string;
    avatarUrl: string;
  }>;
  reminder: {
    enabled: boolean;
    leadMinutes: ReminderLeadMinutes;
    remindAtIso: string;
    isDue: boolean;
    minutesUntilStart: number;
    notifiedAt: string | null;
  };
  notifications: Array<{
    id: string;
    type: 'event_reminder' | 'event_published';
    messageFr: string;
    messageEn: string;
    read: boolean;
    createdAt: string;
  }>;
}

async function buildHeaders(firebaseUser: User | null): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (firebaseUser) {
    const token = await firebaseUser.getIdToken();
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function getDiscoverBasePath(params: {
  firebaseUser: User | null;
  profileId: string;
  isGuest?: boolean;
}): string {
  if (params.isGuest) return '/api/discover/public';
  if (params.firebaseUser) return '/api/discover/me';
  return `/api/discover/demo/${encodeURIComponent(params.profileId)}`;
}

export async function fetchDiscoverRecommendationsApi(params: {
  firebaseUser: User | null;
  profileId: string;
  isGuest?: boolean;
  category?: DiscoverCategory;
  refreshSeed?: number;
  fallbackInterestIds?: string[];
  sectionOffsets?: Partial<Record<DiscoverRecommendationSectionId, number>>;
  limit?: number;
}): Promise<DiscoverRecommendationsResponse | null> {
  try {
    const query = new URLSearchParams();
    if (params.category && params.category !== 'all') {
      query.set('category', params.category);
    }
    if (typeof params.refreshSeed === 'number' && Number.isFinite(params.refreshSeed)) {
      query.set('refreshSeed', String(Math.floor(params.refreshSeed)));
    }
    if (params.fallbackInterestIds && params.fallbackInterestIds.length > 0) {
      query.set('fallbackInterestIds', params.fallbackInterestIds.join(','));
    }
    if (typeof params.limit === 'number') {
      query.set('limit', String(params.limit));
    }
    if (params.sectionOffsets) {
      for (const [sec, off] of Object.entries(params.sectionOffsets)) {
        if (typeof off === 'number' && off > 0) {
          query.set(`${sec}Offset`, String(Math.floor(off)));
        }
      }
    }

    const base = getDiscoverBasePath(params);
    const headers = params.firebaseUser ? await buildHeaders(params.firebaseUser) : undefined;
    const qs = query.toString();
    const res = await fetch(`${base}/recommendations${qs ? `?${qs}` : ''}`, { headers });
    if (!res.ok) return null;
    const data = (await res.json()) as { recommendations?: DiscoverRecommendationsResponse };
    return data.recommendations ?? null;
  } catch {
    return null;
  }
}

export async function searchDiscoverApi(params: {
  firebaseUser: User | null;
  profileId: string;
  isGuest?: boolean;
  query: string;
  category?: DiscoverCategory;
  limitPerType?: number;
  signal?: AbortSignal;
}): Promise<DiscoverSearchResponse | null> {
  try {
    const qs = new URLSearchParams({ q: params.query });
    if (params.category && params.category !== 'all') {
      qs.set('category', params.category);
    }
    if (typeof params.limitPerType === 'number') {
      qs.set('limit', String(params.limitPerType));
    }
    const base = getDiscoverBasePath(params);
    const headers = params.firebaseUser ? await buildHeaders(params.firebaseUser) : undefined;
    const res = await fetch(`${base}/search?${qs.toString()}`, {
      headers,
      signal: params.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { results?: DiscoverSearchResponse };
    return data.results ?? null;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    return null;
  }
}

export async function fetchDiscoverSearchHistoryApi(params: {
  firebaseUser: User | null;
  profileId: string;
  isGuest?: boolean;
}): Promise<DiscoverSearchHistoryItem[]> {
  if (params.isGuest) return [];
  try {
    const base = getDiscoverBasePath(params);
    const headers = params.firebaseUser ? await buildHeaders(params.firebaseUser) : undefined;
    const res = await fetch(`${base}/history`, { headers });
    if (!res.ok) return [];
    const data = (await res.json()) as { history?: DiscoverSearchHistoryItem[] };
    return Array.isArray(data.history) ? data.history : [];
  } catch {
    return [];
  }
}

export async function recordDiscoverSearchHistoryApi(params: {
  firebaseUser: User | null;
  profileId: string;
  isGuest?: boolean;
  query: string;
  kind?: DiscoverSearchEntityKind | 'query';
  targetId?: string | null;
}): Promise<DiscoverSearchHistoryItem[]> {
  if (params.isGuest) return [];
  try {
    const base = getDiscoverBasePath(params);
    const headers = await buildHeaders(params.firebaseUser);
    const res = await fetch(`${base}/history`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        query: params.query,
        kind: params.kind ?? 'query',
        targetId: params.targetId ?? null,
      }),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { history?: DiscoverSearchHistoryItem[] };
    return Array.isArray(data.history) ? data.history : [];
  } catch {
    return [];
  }
}

export async function deleteDiscoverSearchHistoryApi(params: {
  firebaseUser: User | null;
  profileId: string;
  isGuest?: boolean;
  entryId: number | 'all';
}): Promise<DiscoverSearchHistoryItem[]> {
  if (params.isGuest) return [];
  try {
    const base = getDiscoverBasePath(params);
    const headers = await buildHeaders(params.firebaseUser);
    const res = await fetch(`${base}/history/${encodeURIComponent(String(params.entryId))}`, {
      method: 'DELETE',
      headers,
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { history?: DiscoverSearchHistoryItem[] };
    return Array.isArray(data.history) ? data.history : [];
  } catch {
    return [];
  }
}

export async function fetchDiscoverCommunityDetailApi(params: {
  firebaseUser: User | null;
  profileId: string;
  isGuest?: boolean;
  communityId: string;
}): Promise<{
  ok: boolean;
  detail?: CommunityDetailResponse;
  code?: 'not_found' | 'forbidden_minor';
}> {
  try {
    const base = getDiscoverBasePath(params);
    const headers = params.firebaseUser ? await buildHeaders(params.firebaseUser) : undefined;
    const res = await fetch(
      `${base}/communities/${encodeURIComponent(params.communityId)}`,
      { headers }
    );
    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as {
        code?: 'not_found' | 'forbidden_minor';
      };
      return { ok: false, code: errData.code };
    }
    const data = (await res.json()) as { detail?: CommunityDetailResponse };
    if (!data.detail) return { ok: false };
    return { ok: true, detail: data.detail };
  } catch {
    return { ok: false };
  }
}

export async function toggleDiscoverEventRsvpApi(params: {
  firebaseUser: User | null;
  profileId: string;
  eventId: string;
}): Promise<{ ok: boolean; attendeesCount?: number; userAttending?: boolean }> {
  try {
    const base = params.firebaseUser
      ? '/api/discover/me'
      : `/api/discover/demo/${encodeURIComponent(params.profileId)}`;
    const headers = await buildHeaders(params.firebaseUser);
    const res = await fetch(
      `${base}/events/${encodeURIComponent(params.eventId)}/rsvp`,
      {
        method: 'POST',
        headers,
      }
    );
    if (!res.ok) return { ok: false };
    const data = (await res.json()) as {
      attendeesCount?: number;
      userAttending?: boolean;
    };
    return {
      ok: true,
      attendeesCount: data.attendeesCount,
      userAttending: data.userAttending,
    };
  } catch {
    return { ok: false };
  }
}

export async function fetchDiscoverEventsApi(params: {
  firebaseUser: User | null;
  profileId: string;
  isGuest?: boolean;
  eventType?: DiscoverEventTypeFilter;
  category?: DiscoverCategory;
  offset?: number;
  limit?: number;
}): Promise<DiscoverEventsFeedClientResponse | null> {
  try {
    const qs = new URLSearchParams();
    if (params.eventType && params.eventType !== 'all') {
      qs.set('eventType', params.eventType);
    }
    if (params.category && params.category !== 'all') {
      qs.set('category', params.category);
    }
    if (typeof params.offset === 'number' && params.offset > 0) {
      qs.set('offset', String(Math.floor(params.offset)));
    }
    if (typeof params.limit === 'number') {
      qs.set('limit', String(params.limit));
    }
    const base = getDiscoverBasePath(params);
    const headers = params.firebaseUser ? await buildHeaders(params.firebaseUser) : undefined;
    const queryStr = qs.toString();
    const res = await fetch(`${base}/events${queryStr ? `?${queryStr}` : ''}`, { headers });
    if (!res.ok) return null;
    const data = (await res.json()) as { eventsFeed?: DiscoverEventsFeedClientResponse };
    return data.eventsFeed ?? null;
  } catch {
    return null;
  }
}

export async function fetchDiscoverEventDetailApi(params: {
  firebaseUser: User | null;
  profileId: string;
  isGuest?: boolean;
  eventId: string;
}): Promise<{
  ok: boolean;
  detail?: DiscoverEventDetailClientResponse;
  code?: 'not_found' | 'forbidden_minor';
}> {
  try {
    const base = getDiscoverBasePath(params);
    const headers = params.firebaseUser ? await buildHeaders(params.firebaseUser) : undefined;
    const res = await fetch(`${base}/events/${encodeURIComponent(params.eventId)}`, { headers });
    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as {
        code?: 'not_found' | 'forbidden_minor';
      };
      return { ok: false, code: errData.code };
    }
    const data = (await res.json()) as { detail?: DiscoverEventDetailClientResponse };
    if (!data.detail) return { ok: false };
    return { ok: true, detail: data.detail };
  } catch {
    return { ok: false };
  }
}

export async function publishCommunityEventApi(params: {
  firebaseUser: User | null;
  profileId: string;
  input: PublishEventInput;
}): Promise<{
  ok: boolean;
  event?: DiscoverEventItem;
  notifiedMembersCount?: number;
  errorKey?: PublishEventErrorKey | 'notCommunityMember' | 'forbiddenMinor' | 'notFound';
}> {
  try {
    const base = params.firebaseUser
      ? '/api/discover/me'
      : `/api/discover/demo/${encodeURIComponent(params.profileId)}`;
    const headers = await buildHeaders(params.firebaseUser);
    const res = await fetch(`${base}/events`, {
      method: 'POST',
      headers,
      body: JSON.stringify(params.input),
    });
    const data = (await res.json().catch(() => ({}))) as {
      event?: DiscoverEventItem;
      notifiedMembersCount?: number;
      errorKey?: PublishEventErrorKey | 'notCommunityMember' | 'forbiddenMinor' | 'notFound';
    };
    if (!res.ok) {
      return { ok: false, errorKey: data.errorKey };
    }
    return {
      ok: true,
      event: data.event,
      notifiedMembersCount: data.notifiedMembersCount ?? 0,
    };
  } catch {
    return { ok: false };
  }
}

export async function updateEventReminderApi(params: {
  firebaseUser: User | null;
  profileId: string;
  eventId: string;
  enabled: boolean;
  leadMinutes: ReminderLeadMinutes;
  sendReminderAlertNow?: boolean;
}): Promise<{
  ok: boolean;
  reminder?: DiscoverEventDetailClientResponse['reminder'];
}> {
  try {
    const base = params.firebaseUser
      ? '/api/discover/me'
      : `/api/discover/demo/${encodeURIComponent(params.profileId)}`;
    const headers = await buildHeaders(params.firebaseUser);
    const res = await fetch(
      `${base}/events/${encodeURIComponent(params.eventId)}/reminder`,
      {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          enabled: params.enabled,
          leadMinutes: params.leadMinutes,
          sendReminderAlertNow: Boolean(params.sendReminderAlertNow),
        }),
      }
    );
    if (!res.ok) return { ok: false };
    const data = (await res.json()) as {
      reminder?: DiscoverEventDetailClientResponse['reminder'];
    };
    return { ok: true, reminder: data.reminder };
  } catch {
    return { ok: false };
  }
}
