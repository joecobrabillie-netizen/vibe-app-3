import type { User as FirebaseUser } from 'firebase/auth';
import type {
  DirectMessage,
  DirectMessageAttachment,
  DmPresenceInfo,
  DmThreadState,
} from '../types/vibe';

const DEMO_PROFILE_IDS = new Set(['user_maya', 'user_leo', 'user_sora']);

export interface MessagesSnapshotDto {
  messages: DirectMessage[];
  threadStates: Record<string, DmThreadState>;
  presenceByUserId: Record<string, DmPresenceInfo>;
}

export interface UploadedMediaResult {
  url: string;
  fileName: string;
  extension: string;
  mimeType: string;
  sizeBytes: number;
}

async function buildMessagesEndpoint(
  firebaseUser: FirebaseUser | null,
  profileId: string,
  suffix: string
): Promise<{ url: string; headers: Record<string, string> } | null> {
  if (firebaseUser) {
    const token = await firebaseUser.getIdToken();
    return {
      url: `/api/messages/me${suffix}`,
      headers: {
        Authorization: `Bearer ${token}`,
      },
    };
  }
  if (DEMO_PROFILE_IDS.has(profileId)) {
    return {
      url: `/api/messages/demo/${encodeURIComponent(profileId)}${suffix}`,
      headers: {},
    };
  }
  return null;
}

export async function fetchMessagesSnapshotFromDb(
  firebaseUser: FirebaseUser | null,
  profileId: string
): Promise<MessagesSnapshotDto | null> {
  try {
    const ep = await buildMessagesEndpoint(firebaseUser, profileId, '/snapshot');
    if (!ep) return null;
    const res = await fetch(ep.url, { method: 'GET', headers: ep.headers });
    if (!res.ok) return null;
    const data = (await res.json()) as { snapshot?: MessagesSnapshotDto };
    return data.snapshot ?? null;
  } catch {
    return null;
  }
}

export async function sendDirectMessageToDb(
  firebaseUser: FirebaseUser | null,
  profileId: string,
  payload: {
    id?: string;
    recipientId: string;
    body: string;
    attachment?: DirectMessageAttachment;
    replyToId?: string;
    forwardedFromMessageId?: string;
  }
): Promise<
  | { ok: true; message: DirectMessage }
  | { ok: false; errorKey?: string; error: string }
> {
  try {
    const ep = await buildMessagesEndpoint(firebaseUser, profileId, '/messages');
    if (!ep) return { ok: false, error: 'Offline local mode' };
    const res = await fetch(ep.url, {
      method: 'POST',
      headers: { ...ep.headers, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => ({}))) as {
      message?: DirectMessage;
      errorKey?: string;
      error?: string;
    };
    if (!res.ok || !data.message) {
      return {
        ok: false,
        errorKey: data.errorKey,
        error: data.error || 'Unable to send direct message.',
      };
    }
    return { ok: true, message: data.message };
  } catch {
    return { ok: false, error: 'Network error while sending direct message.' };
  }
}

export async function editDirectMessageInDbApi(
  firebaseUser: FirebaseUser | null,
  profileId: string,
  messageId: string,
  body: string
): Promise<{ ok: true; message: DirectMessage } | { ok: false; errorKey?: string }> {
  try {
    const ep = await buildMessagesEndpoint(
      firebaseUser,
      profileId,
      `/messages/${encodeURIComponent(messageId)}`
    );
    if (!ep) return { ok: false };
    const res = await fetch(ep.url, {
      method: 'PATCH',
      headers: { ...ep.headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ body }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      message?: DirectMessage;
      errorKey?: string;
    };
    if (!res.ok || !data.message) {
      return { ok: false, errorKey: data.errorKey };
    }
    return { ok: true, message: data.message };
  } catch {
    return { ok: false };
  }
}

export async function deleteDirectMessageInDbApi(
  firebaseUser: FirebaseUser | null,
  profileId: string,
  messageId: string
): Promise<DirectMessage | null> {
  try {
    const ep = await buildMessagesEndpoint(
      firebaseUser,
      profileId,
      `/messages/${encodeURIComponent(messageId)}`
    );
    if (!ep) return null;
    const res = await fetch(ep.url, {
      method: 'DELETE',
      headers: ep.headers,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { message?: DirectMessage };
    return data.message ?? null;
  } catch {
    return null;
  }
}

export async function toggleDmReactionInDbApi(
  firebaseUser: FirebaseUser | null,
  profileId: string,
  messageId: string,
  emoji: string
): Promise<DirectMessage | null> {
  try {
    const ep = await buildMessagesEndpoint(
      firebaseUser,
      profileId,
      `/messages/${encodeURIComponent(messageId)}/reactions`
    );
    if (!ep) return null;
    const res = await fetch(ep.url, {
      method: 'POST',
      headers: { ...ep.headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ emoji }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { message?: DirectMessage };
    return data.message ?? null;
  } catch {
    return null;
  }
}

export async function toggleDmPinInDbApi(
  firebaseUser: FirebaseUser | null,
  profileId: string,
  messageId: string
): Promise<{ ok: true; message: DirectMessage } | { ok: false; errorKey?: string }> {
  try {
    const ep = await buildMessagesEndpoint(
      firebaseUser,
      profileId,
      `/messages/${encodeURIComponent(messageId)}/pin`
    );
    if (!ep) return { ok: false };
    const res = await fetch(ep.url, {
      method: 'POST',
      headers: ep.headers,
    });
    const data = (await res.json().catch(() => ({}))) as {
      message?: DirectMessage;
      errorKey?: string;
    };
    if (!res.ok || !data.message) {
      return { ok: false, errorKey: data.errorKey };
    }
    return { ok: true, message: data.message };
  } catch {
    return { ok: false };
  }
}

export async function markDmThreadReadInDbApi(
  firebaseUser: FirebaseUser | null,
  profileId: string,
  partnerId: string
): Promise<{ threadId: string; messageIds: string[]; readAt: string } | null> {
  try {
    const ep = await buildMessagesEndpoint(
      firebaseUser,
      profileId,
      `/threads/${encodeURIComponent(partnerId)}/read`
    );
    if (!ep) return null;
    const res = await fetch(ep.url, {
      method: 'POST',
      headers: ep.headers,
    });
    if (!res.ok) return null;
    return (await res.json()) as { threadId: string; messageIds: string[]; readAt: string };
  } catch {
    return null;
  }
}

export async function updateDmThreadSettingsInDbApi(
  firebaseUser: FirebaseUser | null,
  profileId: string,
  partnerId: string,
  patch: { isPinned?: boolean; isMuted?: boolean; isArchived?: boolean }
): Promise<DmThreadState | null> {
  try {
    const ep = await buildMessagesEndpoint(
      firebaseUser,
      profileId,
      `/threads/${encodeURIComponent(partnerId)}/settings`
    );
    if (!ep) return null;
    const res = await fetch(ep.url, {
      method: 'PUT',
      headers: { ...ep.headers, 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { threadState?: DmThreadState };
    return data.threadState ?? null;
  } catch {
    return null;
  }
}

export async function uploadDmMediaToServer(
  firebaseUser: FirebaseUser | null,
  profileId: string,
  input: {
    kind: 'image' | 'video' | 'document' | 'audio';
    blob: Blob;
    fileName: string;
    mimeType: string;
  }
): Promise<{ ok: true; data: UploadedMediaResult } | { ok: false; errorKey?: string }> {
  try {
    const ep = await buildMessagesEndpoint(firebaseUser, profileId, '/upload');
    if (!ep) return { ok: false };
    const res = await fetch(ep.url, {
      method: 'POST',
      headers: {
        ...ep.headers,
        'Content-Type': 'application/octet-stream',
        'X-Media-Kind': input.kind,
        'X-File-Name': encodeURIComponent(input.fileName),
        'X-Mime-Type': input.mimeType || input.blob.type || '',
      },
      body: input.blob,
    });
    const data = (await res.json().catch(() => ({}))) as Partial<UploadedMediaResult> & {
      errorKey?: string;
    };
    if (!res.ok || !data.url) {
      return { ok: false, errorKey: data.errorKey };
    }
    return {
      ok: true,
      data: {
        url: data.url,
        fileName: data.fileName || input.fileName,
        extension: data.extension || '',
        mimeType: data.mimeType || input.mimeType,
        sizeBytes: data.sizeBytes ?? input.blob.size,
      },
    };
  } catch {
    return { ok: false };
  }
}
