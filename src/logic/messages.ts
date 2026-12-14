import type {
  AgeGroup,
  Community,
  DirectMessage,
  DirectMessageAttachment,
  DirectMessageForwardMeta,
  DirectMessageReplyPreview,
  DmPresenceInfo,
  Locale,
  Post,
  Profile,
} from '../types/vibe.ts';
import { getAttachmentPreviewLabel } from './chatMedia.ts';
import { makeDmThreadId, sanitizeUserText } from './vibeRules.ts';

export type ConversationFilterTab = 'all' | 'unread' | 'online';

export const DM_MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const DM_MAX_AUDIO_BYTES = 15 * 1024 * 1024; // 15 MB
export const DM_MAX_DOCUMENT_BYTES = 15 * 1024 * 1024; // 15 MB
export const DM_MAX_VIDEO_BYTES = 20 * 1024 * 1024; // 20 MB

const FORBIDDEN_EXTENSIONS = new Set([
  'svg',
  'html',
  'htm',
  'xhtml',
  'js',
  'mjs',
  'cjs',
  'ts',
  'jsx',
  'tsx',
  'exe',
  'bat',
  'cmd',
  'sh',
  'php',
  'py',
  'rb',
  'pl',
]);

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

const ALLOWED_VIDEO_MIMES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/ogg',
]);

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/aac',
  'audio/mpeg',
  'audio/ogg',
  'audio/wav',
]);

const ALLOWED_DOCUMENT_MIMES = new Set([
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/zip',
  'application/x-zip-compressed',
  'application/json',
  'application/octet-stream',
]);

const ALLOWED_DOCUMENT_EXTENSIONS = new Set([
  'pdf',
  'txt',
  'csv',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'ppt',
  'pptx',
  'zip',
  'json',
  'md',
]);

export type AttachmentValidationErrorCode =
  | 'unsupported_type'
  | 'forbidden_extension'
  | 'file_too_large'
  | 'empty_file';

export function getExtensionLower(fileName: string): string {
  const clean = fileName.trim();
  const dotIdx = clean.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === clean.length - 1) return '';
  return clean.slice(dotIdx + 1).toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function normalizeBaseMime(mimeType: string): string {
  return mimeType.trim().toLowerCase().split(';')[0].trim();
}

export function validateAttachmentFileMeta(input: {
  kind: 'image' | 'video' | 'document' | 'audio';
  mimeType: string;
  fileName: string;
  sizeBytes: number;
}): { ok: true; cleanMime: string; cleanName: string } | { ok: false; code: AttachmentValidationErrorCode; maxBytes?: number } {
  const cleanName = input.fileName.trim().slice(0, 140) || 'fichier';
  const ext = getExtensionLower(cleanName);
  const baseMime = normalizeBaseMime(input.mimeType || '');

  if (!Number.isFinite(input.sizeBytes) || input.sizeBytes <= 0) {
    return { ok: false, code: 'empty_file' };
  }

  if (ext && FORBIDDEN_EXTENSIONS.has(ext)) {
    return { ok: false, code: 'forbidden_extension' };
  }

  if (baseMime === 'image/svg+xml' || baseMime === 'text/html' || baseMime.includes('javascript')) {
    return { ok: false, code: 'forbidden_extension' };
  }

  if (input.kind === 'image') {
    if (input.sizeBytes > DM_MAX_IMAGE_BYTES) {
      return { ok: false, code: 'file_too_large', maxBytes: DM_MAX_IMAGE_BYTES };
    }
    if (!ALLOWED_IMAGE_MIMES.has(baseMime)) {
      return { ok: false, code: 'unsupported_type' };
    }
    return { ok: true, cleanMime: baseMime, cleanName };
  }

  if (input.kind === 'video') {
    if (input.sizeBytes > DM_MAX_VIDEO_BYTES) {
      return { ok: false, code: 'file_too_large', maxBytes: DM_MAX_VIDEO_BYTES };
    }
    if (!ALLOWED_VIDEO_MIMES.has(baseMime)) {
      return { ok: false, code: 'unsupported_type' };
    }
    return { ok: true, cleanMime: baseMime, cleanName };
  }

  if (input.kind === 'audio') {
    if (input.sizeBytes > DM_MAX_AUDIO_BYTES) {
      return { ok: false, code: 'file_too_large', maxBytes: DM_MAX_AUDIO_BYTES };
    }
    if (baseMime && !ALLOWED_AUDIO_MIMES.has(baseMime)) {
      return { ok: false, code: 'unsupported_type' };
    }
    return { ok: true, cleanMime: baseMime || 'audio/webm', cleanName };
  }

  // Document validation: allow safe document MIMEs AND require safe extension when octet-stream
  if (input.sizeBytes > DM_MAX_DOCUMENT_BYTES) {
    return { ok: false, code: 'file_too_large', maxBytes: DM_MAX_DOCUMENT_BYTES };
  }
  const mimeAllowed = baseMime ? ALLOWED_DOCUMENT_MIMES.has(baseMime) : false;
  const extAllowed = ext ? ALLOWED_DOCUMENT_EXTENSIONS.has(ext) : false;
  if (!mimeAllowed && !extAllowed) {
    return { ok: false, code: 'unsupported_type' };
  }
  if (baseMime === 'application/octet-stream' && !extAllowed) {
    return { ok: false, code: 'unsupported_type' };
  }
  return {
    ok: true,
    cleanMime: baseMime || 'application/octet-stream',
    cleanName,
  };
}

export function formatMessageExcerpt(
  message: Pick<DirectMessage, 'body' | 'attachment' | 'status'>,
  locale: Locale
): string {
  if (message.status === 'deleted') {
    return locale === 'fr' ? 'Message supprimé' : 'Message deleted';
  }
  const trimmed = message.body.trim();
  if (trimmed) {
    return trimmed.length > 110 ? `${trimmed.slice(0, 107)}…` : trimmed;
  }
  if (message.attachment) {
    return getAttachmentPreviewLabel(message.attachment, locale);
  }
  return '';
}

export function buildReplyPreview(
  message: DirectMessage,
  senderName: string,
  locale: Locale
): DirectMessageReplyPreview {
  return {
    messageId: message.id,
    senderId: message.senderId,
    senderName: senderName.trim() || 'Membre VIBE',
    excerpt: formatMessageExcerpt(message, locale),
    ...(message.attachment ? { attachmentKind: message.attachment.kind } : {}),
  };
}

export function buildForwardMeta(
  message: DirectMessage,
  originalSenderName: string
): DirectMessageForwardMeta {
  return {
    originalMessageId: message.id,
    originalSenderName:
      message.forwardedFrom?.originalSenderName || originalSenderName.trim() || 'Membre VIBE',
  };
}

export function buildPostAttachment(
  post: Post,
  author: Profile | undefined,
  community: Community | undefined,
  locale: Locale
): DirectMessageAttachment {
  const rawContent =
    typeof post.content === 'string'
      ? post.content
      : post.content[locale] || post.content.fr || post.content.en;
  const cleanExcerpt = rawContent.trim().slice(0, 180);
  const communityName = community
    ? community.name[locale] || community.name.fr || community.name.en
    : 'VIBE';
  return {
    kind: 'post',
    postId: post.id,
    authorId: post.authorId,
    authorName: author?.displayName || 'Membre VIBE',
    authorUsername: author?.username || 'vibe.member',
    communityName,
    excerpt: cleanExcerpt,
    ...(post.imageUrl ? { imageUrl: post.imageUrl } : {}),
    createdAt: post.createdAt,
  };
}

export function getMessageDeliveryState(
  message: Pick<DirectMessage, 'read' | 'readAt' | 'deliveredAt'>,
  partnerOnline: boolean
): 'sent' | 'delivered' | 'read' {
  if (message.read || message.readAt) return 'read';
  if (message.deliveredAt || partnerOnline) return 'delivered';
  return 'sent';
}

export function canEditDirectMessage(
  message: Pick<DirectMessage, 'status' | 'senderId'>,
  actorId: string
): boolean {
  return message.status === 'active' && message.senderId === actorId;
}

export function validateEditedMessageBody(
  body: string
): { ok: true; sanitizedBody: string } | { ok: false; errorKey: 'requiredText' | 'unsafeContactInfo' } {
  const trimmed = body.trim().slice(0, 500);
  if (!trimmed) {
    return { ok: false, errorKey: 'requiredText' };
  }
  if (!sanitizeUserText(trimmed).safe) {
    return { ok: false, errorKey: 'unsafeContactInfo' };
  }
  return { ok: true, sanitizedBody: trimmed };
}

export interface ConversationRowInput {
  partner: Profile;
  isAllowed: boolean;
  isPinned: boolean;
  isOnline: boolean;
  lastMessage: DirectMessage | null;
  unreadCount: number;
}

export function filterAndSortConversations<T extends ConversationRowInput>(
  rows: T[],
  options: {
    searchQuery: string;
    filterTab: ConversationFilterTab;
    locale: Locale;
  }
): T[] {
  const q = options.searchQuery.trim().toLowerCase();
  const filtered = rows.filter((row) => {
    if (options.filterTab === 'unread' && row.unreadCount === 0) {
      return false;
    }
    if (options.filterTab === 'online' && !row.isOnline) {
      return false;
    }
    if (!q) return true;
    const preview = row.lastMessage ? formatMessageExcerpt(row.lastMessage, options.locale).toLowerCase() : '';
    return (
      row.partner.displayName.toLowerCase().includes(q) ||
      row.partner.username.toLowerCase().includes(q) ||
      preview.includes(q)
    );
  });

  return [...filtered].sort((a, b) => {
    if (a.isPinned !== b.isPinned) {
      return a.isPinned ? -1 : 1;
    }
    const aTime = a.lastMessage ? Date.parse(a.lastMessage.createdAt) : 0;
    const bTime = b.lastMessage ? Date.parse(b.lastMessage.createdAt) : 0;
    if (aTime !== bTime) return bTime - aTime;
    if (a.isAllowed !== b.isAllowed) return a.isAllowed ? -1 : 1;
    return a.partner.displayName.localeCompare(b.partner.displayName);
  });
}

export type ThreadTimelineItem =
  | { type: 'date'; key: string; label: string }
  | { type: 'message'; message: DirectMessage };

function toUtcDayKey(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return 'unknown';
  return new Date(ms).toISOString().slice(0, 10);
}

export function formatDateDividerLabel(
  iso: string,
  locale: Locale,
  now: Date = new Date()
): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return '';
  const d = new Date(ms);
  const todayKey = now.toISOString().slice(0, 10);
  const yesterday = new Date(now.getTime() - 86_400_000).toISOString().slice(0, 10);
  const dayKey = d.toISOString().slice(0, 10);

  if (dayKey === todayKey) {
    return locale === 'fr' ? 'Aujourd’hui' : 'Today';
  }
  if (dayKey === yesterday) {
    return locale === 'fr' ? 'Hier' : 'Yesterday';
  }
  return new Intl.DateTimeFormat(locale === 'fr' ? 'fr-FR' : 'en-US', {
    day: 'numeric',
    month: 'long',
    year: d.getUTCFullYear() !== now.getUTCFullYear() ? 'numeric' : undefined,
  }).format(d);
}

export function groupMessagesWithDateSeparators(
  messages: DirectMessage[],
  locale: Locale,
  now: Date = new Date()
): ThreadTimelineItem[] {
  const result: ThreadTimelineItem[] = [];
  let lastDayKey = '';
  for (const message of messages) {
    const dayKey = toUtcDayKey(message.createdAt);
    if (dayKey !== lastDayKey) {
      lastDayKey = dayKey;
      result.push({
        type: 'date',
        key: `sep_${dayKey}`,
        label: formatDateDividerLabel(message.createdAt, locale, now),
      });
    }
    result.push({ type: 'message', message });
  }
  return result;
}

/**
 * Enforces privacy & Minor Shield rules before exposing presence or last activity.
 */
export function sanitizePresenceForViewer(params: {
  viewerId: string;
  viewerAgeGroup: AgeGroup;
  targetId: string;
  targetAgeGroup: AgeGroup;
  targetShowLastActive: boolean;
  isBlocked: boolean;
  isOnline: boolean;
  lastActiveAt: string | null;
}): DmPresenceInfo {
  if (params.viewerId === params.targetId) {
    return {
      profileId: params.targetId,
      isOnline: true,
      lastActiveAt: params.lastActiveAt,
      showPresence: params.targetShowLastActive,
    };
  }
  // Never expose presence across minor/adult shield, blocked users, or when user opts out
  if (
    params.isBlocked ||
    params.viewerAgeGroup !== params.targetAgeGroup ||
    !params.targetShowLastActive
  ) {
    return {
      profileId: params.targetId,
      isOnline: false,
      lastActiveAt: null,
      showPresence: false,
    };
  }

  return {
    profileId: params.targetId,
    isOnline: params.isOnline,
    lastActiveAt: params.lastActiveAt,
    showPresence: true,
  };
}

export function formatLastActiveLabel(
  presence: DmPresenceInfo | undefined,
  locale: Locale,
  now: Date = new Date()
): string | null {
  if (!presence || !presence.showPresence) return null;
  if (presence.isOnline) {
    return locale === 'fr' ? 'En ligne maintenant' : 'Online now';
  }
  if (!presence.lastActiveAt) {
    return locale === 'fr' ? 'Hors ligne' : 'Offline';
  }
  const ms = Date.parse(presence.lastActiveAt);
  if (Number.isNaN(ms)) return null;
  const diffMin = Math.max(1, Math.round((now.getTime() - ms) / 60_000));
  if (diffMin < 60) {
    return locale === 'fr'
      ? `Actif il y a ${diffMin} min`
      : `Active ${diffMin}m ago`;
  }
  const diffHours = Math.round(diffMin / 60);
  if (diffHours < 24) {
    return locale === 'fr'
      ? `Actif il y a ${diffHours} h`
      : `Active ${diffHours}h ago`;
  }
  const diffDays = Math.round(diffHours / 24);
  return locale === 'fr'
    ? `Actif il y a ${diffDays} j`
    : `Active ${diffDays}d ago`;
}

export function getThreadMessagesSorted(
  messages: DirectMessage[],
  userA: string,
  userB: string
): DirectMessage[] {
  const threadId = makeDmThreadId(userA, userB);
  return messages
    .filter((m) => m.threadId === threadId)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
}
