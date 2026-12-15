import type {
  DirectMessage,
  DirectMessageAttachment,
  DirectMessageDeliveryStatus,
  DirectMessageReplySnapshot,
  DmPresenceInfo,
  Locale,
  Profile,
} from '../types/vibe.ts';
import {
  canReceiveDirectMessage,
  hasSharedCommunity,
  MAX_DM_BODY_LENGTH,
  sanitizeUserText,
} from './vibeRules.ts';
import { evaluateSafetyAccess } from './safetyPolicy.ts';
import { getAttachmentPreviewLabel } from './chatMedia.ts';

export type ConversationFilterTab = 'all' | 'unread' | 'online';

export const MAX_DM_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_DM_VIDEO_BYTES = 25 * 1024 * 1024; // 25 MB
export const MAX_DM_DOC_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_DM_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_PINNED_MESSAGES_PER_THREAD = 10;
export const VOICE_PLAYBACK_SPEEDS = [1, 1.5, 2] as const;
export type VoicePlaybackSpeed = (typeof VOICE_PLAYBACK_SPEEDS)[number];

const SAFE_IMAGE_MIME = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif']);
const SAFE_VIDEO_MIME = new Set(['video/mp4', 'video/webm', 'video/quicktime']);
const SAFE_AUDIO_MIME = new Set([
  'audio/webm',
  'audio/webm;codecs=opus',
  'audio/ogg',
  'audio/mp4',
  'audio/aac',
  'audio/mpeg',
  'audio/wav',
]);
const SAFE_DOC_MIME = new Set([
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/zip',
  'application/x-zip-compressed',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

const FORBIDDEN_DOC_EXTENSIONS = new Set([
  'SVG',
  'HTML',
  'HTM',
  'JS',
  'MJS',
  'CJS',
  'JSX',
  'TSX',
  'SH',
  'BASH',
  'EXE',
  'BAT',
  'CMD',
  'PS1',
  'MSI',
  'DLL',
  'PHP',
  'JSP',
]);

export function cycleVoicePlaybackSpeed(current: VoicePlaybackSpeed): VoicePlaybackSpeed {
  const idx = VOICE_PLAYBACK_SPEEDS.indexOf(current);
  return VOICE_PLAYBACK_SPEEDS[(idx + 1) % VOICE_PLAYBACK_SPEEDS.length];
}

export function isSafeMediaUrl(url: string, kind: DirectMessageAttachment['kind']): boolean {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/api/messages/media/')) return true;
  if (trimmed.startsWith('/src/assets/')) return true;
  if (trimmed.startsWith('blob:')) return true;

  if (kind === 'image') {
    return /^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(trimmed);
  }
  if (kind === 'video') {
    return /^data:video\/(mp4|webm|quicktime);base64,/i.test(trimmed);
  }
  if (kind === 'audio') {
    return /^data:audio\/(webm|ogg|mp4|aac|mpeg|wav)(;codecs=opus)?;base64,/i.test(trimmed);
  }
  if (kind === 'document') {
    return /^data:(application\/pdf|text\/plain|application\/zip|application\/vnd\.openxmlformats-officedocument\.[a-z.]+|application\/msword);base64,/i.test(
      trimmed
    );
  }
  return false;
}

export function validateAttachmentUploadMeta(input: {
  kind: 'image' | 'video' | 'document' | 'audio';
  mimeType?: string;
  fileName: string;
  sizeBytes: number;
}): { ok: true } | { ok: false; errorKey: 'unsupportedFileType' | 'fileTooLarge' } {
  const { kind, mimeType = '', fileName, sizeBytes } = input;
  const lowerMime = mimeType.trim().toLowerCase().split(';')[0];
  const extMatch = fileName.trim().match(/\.([a-zA-Z0-9]{1,10})$/);
  const extUpper = extMatch ? extMatch[1].toUpperCase() : '';

  if (FORBIDDEN_DOC_EXTENSIONS.has(extUpper)) {
    return { ok: false, errorKey: 'unsupportedFileType' };
  }

  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { ok: false, errorKey: 'unsupportedFileType' };
  }

  if (kind === 'image') {
    if (sizeBytes > MAX_DM_IMAGE_BYTES) return { ok: false, errorKey: 'fileTooLarge' };
    if (lowerMime && !SAFE_IMAGE_MIME.has(lowerMime)) {
      return { ok: false, errorKey: 'unsupportedFileType' };
    }
    if (!lowerMime && !['JPG', 'JPEG', 'PNG', 'WEBP', 'GIF'].includes(extUpper)) {
      return { ok: false, errorKey: 'unsupportedFileType' };
    }
    return { ok: true };
  }

  if (kind === 'video') {
    if (sizeBytes > MAX_DM_VIDEO_BYTES) return { ok: false, errorKey: 'fileTooLarge' };
    if (lowerMime && !SAFE_VIDEO_MIME.has(lowerMime)) {
      return { ok: false, errorKey: 'unsupportedFileType' };
    }
    if (!lowerMime && !['MP4', 'WEBM', 'MOV'].includes(extUpper)) {
      return { ok: false, errorKey: 'unsupportedFileType' };
    }
    return { ok: true };
  }

  if (kind === 'audio') {
    if (sizeBytes > MAX_DM_AUDIO_BYTES) return { ok: false, errorKey: 'fileTooLarge' };
    if (lowerMime && !SAFE_AUDIO_MIME.has(lowerMime) && !SAFE_AUDIO_MIME.has(mimeType.toLowerCase())) {
      return { ok: false, errorKey: 'unsupportedFileType' };
    }
    return { ok: true };
  }

  // Document
  if (sizeBytes > MAX_DM_DOC_BYTES) return { ok: false, errorKey: 'fileTooLarge' };
  if (lowerMime && !SAFE_DOC_MIME.has(lowerMime)) {
    return { ok: false, errorKey: 'unsupportedFileType' };
  }
  return { ok: true };
}

export function validateDirectMessageBody(
  body: string,
  hasAttachment: boolean
): { ok: true; sanitizedBody: string } | { ok: false; errorKey: 'requiredText' | 'unsafeContactInfo' } {
  const trimmed = body.trim().slice(0, MAX_DM_BODY_LENGTH);
  if (!trimmed && !hasAttachment) {
    return { ok: false, errorKey: 'requiredText' };
  }
  if (trimmed && !sanitizeUserText(trimmed).safe) {
    return { ok: false, errorKey: 'unsafeContactInfo' };
  }
  return { ok: true, sanitizedBody: trimmed };
}

export function validateDirectMessageAttachment(
  attachment: DirectMessageAttachment | undefined
): boolean {
  if (!attachment) return true;
  if (attachment.kind === 'vibe_post') {
    return (
      typeof attachment.postId === 'string' &&
      attachment.postId.trim().length > 0 &&
      typeof attachment.authorName === 'string' &&
      typeof attachment.excerpt === 'string'
    );
  }
  if (!isSafeMediaUrl(attachment.url, attachment.kind)) {
    return false;
  }
  if (attachment.kind === 'audio') {
    return (
      Number.isFinite(attachment.durationSec) &&
      attachment.durationSec >= 1 &&
      attachment.durationSec <= 600 &&
      Array.isArray(attachment.waveform)
    );
  }
  if (attachment.kind === 'image') {
    return (
      typeof attachment.name === 'string' &&
      attachment.sizeBytes > 0 &&
      attachment.sizeBytes <= MAX_DM_IMAGE_BYTES
    );
  }
  if (attachment.kind === 'video') {
    return (
      typeof attachment.name === 'string' &&
      attachment.sizeBytes > 0 &&
      attachment.sizeBytes <= MAX_DM_VIDEO_BYTES
    );
  }
  if (attachment.kind === 'document') {
    const extUpper = (attachment.extension || '').toUpperCase();
    return (
      !FORBIDDEN_DOC_EXTENSIONS.has(extUpper) &&
      typeof attachment.name === 'string' &&
      attachment.sizeBytes > 0 &&
      attachment.sizeBytes <= MAX_DM_DOC_BYTES
    );
  }
  return false;
}

export function resolveDeliveryStatus(message: DirectMessage): DirectMessageDeliveryStatus {
  if (message.read || message.deliveryStatus === 'read') return 'read';
  if (message.deliveryStatus === 'delivered' || Boolean(message.deliveredAt)) return 'delivered';
  return 'sent';
}

export function canEditDirectMessage(message: DirectMessage, actorId: string): boolean {
  if (message.status !== 'active') return false;
  if (message.senderId !== actorId) return false;
  // Voice/media-only messages without body can add/edit text caption, or text messages can edit body
  return true;
}

export function buildReplySnapshot(
  message: DirectMessage,
  senderName: string,
  locale: Locale
): DirectMessageReplySnapshot {
  const excerpt =
    message.status === 'deleted'
      ? locale === 'fr'
        ? 'Message supprimé'
        : 'Message deleted'
      : message.body.trim()
      ? message.body.trim().slice(0, 120)
      : message.attachment
      ? getAttachmentPreviewLabel(message.attachment, locale)
      : '';

  return {
    messageId: message.id,
    senderId: message.senderId,
    senderName,
    excerpt,
    ...(message.attachment ? { attachmentKind: message.attachment.kind } : {}),
  };
}

export function getLocalDayKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'unknown';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDaySeparatorLabel(
  iso: string,
  locale: Locale,
  now: Date = new Date()
): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;

  const todayKey = getLocalDayKey(now.toISOString());
  const yesterdayDate = new Date(now.getTime() - 86_400_000);
  const yesterdayKey = getLocalDayKey(yesterdayDate.toISOString());
  const targetKey = getLocalDayKey(date.toISOString());

  if (targetKey === todayKey) {
    return locale === 'fr' ? 'Aujourd’hui' : 'Today';
  }
  if (targetKey === yesterdayKey) {
    return locale === 'fr' ? 'Hier' : 'Yesterday';
  }

  return new Intl.DateTimeFormat(locale === 'fr' ? 'fr-FR' : 'en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(date.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
  }).format(date);
}

export function formatMessageClock(iso: string, locale: Locale): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(locale === 'fr' ? 'fr-FR' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export type ThreadTimelineItem =
  | { kind: 'date'; key: string; label: string }
  | { kind: 'message'; key: string; message: DirectMessage };

export function groupMessagesWithDateSeparators(
  messages: DirectMessage[],
  locale: Locale,
  now: Date = new Date()
): ThreadTimelineItem[] {
  const sorted = [...messages].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  const result: ThreadTimelineItem[] = [];
  let lastDayKey = '';

  for (const msg of sorted) {
    const dayKey = getLocalDayKey(msg.createdAt);
    if (dayKey !== lastDayKey) {
      lastDayKey = dayKey;
      result.push({
        kind: 'date',
        key: `date_${dayKey}`,
        label: formatDaySeparatorLabel(msg.createdAt, locale, now),
      });
    }
    result.push({
      kind: 'message',
      key: msg.id,
      message: msg,
    });
  }

  return result;
}

export function canViewPartnerPresence(
  viewer: Profile,
  partner: Profile
): boolean {
  if (viewer.id === partner.id) return true;
  if (
    viewer.blockedUserIds.includes(partner.id) ||
    partner.blockedUserIds.includes(viewer.id)
  ) {
    return false;
  }
  const decision = evaluateSafetyAccess({
    action: 'view_profile',
    actor: {
      id: viewer.id,
      birthDate: viewer.birthDate,
      isSuspended: viewer.isSuspended,
      blockedUserIds: viewer.blockedUserIds,
      settings: viewer.safetySettings,
      dmPolicy: viewer.dmPolicy,
    },
    target: {
      id: partner.id,
      birthDate: partner.birthDate,
      isSuspended: partner.isSuspended,
      blockedUserIds: partner.blockedUserIds,
      settings: partner.safetySettings,
      dmPolicy: partner.dmPolicy,
    },
    hasSharedCommunity: hasSharedCommunity(viewer, partner),
    isMutualFriend:
      partner.friendIds.includes(viewer.id) || viewer.friendIds.includes(partner.id),
  });
  return decision.allowed;
}

export function resolveVisiblePartnerPresence(
  viewer: Profile,
  partner: Profile,
  rawPresence?: DmPresenceInfo | null
): DmPresenceInfo {
  const canSee = canViewPartnerPresence(viewer, partner);
  if (!canSee || !rawPresence) {
    return {
      userId: partner.id,
      isOnline: false,
      lastActiveAt: null,
      canSeeLastActive: false,
    };
  }
  return {
    userId: partner.id,
    isOnline: Boolean(rawPresence.isOnline),
    lastActiveAt: rawPresence.canSeeLastActive ? rawPresence.lastActiveAt ?? null : null,
    canSeeLastActive: Boolean(rawPresence.canSeeLastActive),
  };
}

export interface ThreadSummaryItem {
  partner: Profile;
  threadId: string;
  lastMessage: DirectMessage | null;
  unreadCount: number;
  allowed: boolean;
  isMinor: boolean;
  isPinned: boolean;
  isMuted: boolean;
  isOnline: boolean;
  lastTimestamp: number;
}

export interface ThreadSummary {
  partnerId: string;
  partnerAgeGroup: '15-17' | '18-30';
  presence: DmPresenceInfo;
  isPinned: boolean;
  isMuted: boolean;
  lastMessage: DirectMessage | null;
  previewText: string;
  unreadCount: number;
}

export function filterAndSortThreadSummaries<T extends ThreadSummaryItem>(
  summaries: T[],
  options: {
    query: string;
    filter: ConversationFilterTab;
  }
): T[] {
  const q = options.query.trim().toLowerCase();

  return summaries
    .filter((item) => {
      if (options.filter === 'unread' && item.unreadCount <= 0) return false;
      if (options.filter === 'online' && !item.isOnline) return false;
      if (!q) return true;
      const bodyMatch =
        item.lastMessage && item.lastMessage.status === 'active'
          ? item.lastMessage.body.toLowerCase().includes(q)
          : false;
      return (
        item.partner.displayName.toLowerCase().includes(q) ||
        item.partner.username.toLowerCase().includes(q) ||
        item.partner.city.toLowerCase().includes(q) ||
        bodyMatch
      );
    })
    .sort((a, b) => {
      if (a.isPinned !== b.isPinned) {
        return a.isPinned ? -1 : 1;
      }
      if (b.lastTimestamp !== a.lastTimestamp) {
        return b.lastTimestamp - a.lastTimestamp;
      }
      return a.partner.displayName.localeCompare(b.partner.displayName);
    });
}

export function canForwardMessageToPartner(
  sender: Profile,
  targetPartner: Profile,
  message: DirectMessage,
  now: Date = new Date()
): boolean {
  if (message.status !== 'active') return false;
  if (!message.body.trim() && !message.attachment) return false;
  return canReceiveDirectMessage(
    sender,
    targetPartner,
    hasSharedCommunity(sender, targetPartner),
    now
  );
}
