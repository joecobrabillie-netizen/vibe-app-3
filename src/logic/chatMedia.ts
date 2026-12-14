import { DirectMessageAttachment, DirectMessageReactionMap, Locale } from '../types/vibe';

export const QUICK_REACTION_EMOJIS = ['❤️', '😂', '🔥', '👍', '😮', '😢'] as const;

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatFileSize(bytes: number, locale: Locale = 'fr'): string {
  const safe = Math.max(0, Number.isFinite(bytes) ? bytes : 0);
  if (safe < 1024) {
    return locale === 'fr' ? `${Math.round(safe)} o` : `${Math.round(safe)} B`;
  }
  const kb = safe / 1024;
  if (kb < 1024) {
    const val = kb >= 100 ? Math.round(kb).toString() : kb.toFixed(1).replace(/\.0$/, '');
    return locale === 'fr' ? `${val.replace('.', ',')} Ko` : `${val} KB`;
  }
  const mb = kb / 1024;
  const val = mb.toFixed(1).replace(/\.0$/, '');
  return locale === 'fr' ? `${val.replace('.', ',')} Mo` : `${val} MB`;
}

export function extractFileExtension(fileName: string): string {
  const trimmed = fileName.trim();
  const lastDot = trimmed.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === trimmed.length - 1) {
    return 'FILE';
  }
  const ext = trimmed
    .slice(lastDot + 1)
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 6);
  return ext || 'FILE';
}

export function toggleMessageReactionMap(
  reactions: DirectMessageReactionMap | undefined,
  emoji: string,
  userId: string
): DirectMessageReactionMap {
  const cleanEmoji = emoji.trim();
  if (!cleanEmoji || !userId) return reactions ? { ...reactions } : {};

  const next: DirectMessageReactionMap = {};
  if (reactions) {
    for (const [key, users] of Object.entries(reactions)) {
      if (Array.isArray(users) && users.length > 0) {
        next[key] = [...users];
      }
    }
  }

  const currentUsers = next[cleanEmoji] ?? [];
  if (currentUsers.includes(userId)) {
    const remaining = currentUsers.filter((id) => id !== userId);
    if (remaining.length === 0) {
      delete next[cleanEmoji];
    } else {
      next[cleanEmoji] = remaining;
    }
  } else {
    next[cleanEmoji] = [...currentUsers, userId];
  }

  return next;
}

export function normalizeWaveform(samples: number[], bars = 26): number[] {
  if (bars <= 0) return [];
  if (samples.length === 0) {
    return generateSimulatedWaveform(1, bars);
  }

  const result: number[] = [];
  for (let i = 0; i < bars; i++) {
    const start = Math.floor((i / bars) * samples.length);
    const end = Math.max(start + 1, Math.floor(((i + 1) / bars) * samples.length));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end && j < samples.length; j++) {
      sum += Math.abs(samples[j]);
      count += 1;
    }
    const avg = count > 0 ? sum / count : 0.25;
    result.push(Math.max(0.18, Math.min(1, Number(avg.toFixed(2)))));
  }
  return result;
}

export function generateSimulatedWaveform(seed: number, bars = 26): number[] {
  const result: number[] = [];
  let s = Math.abs(Math.floor(seed)) || 17;
  for (let i = 0; i < bars; i++) {
    s = (s * 1664525 + 1013904223) % 4294967296;
    const rand = s / 4294967296;
    const envelope = Math.sin((i / Math.max(1, bars - 1)) * Math.PI);
    const height = 0.22 + (0.35 + 0.43 * rand) * (0.45 + 0.55 * envelope);
    result.push(Math.max(0.18, Math.min(1, Number(height.toFixed(2)))));
  }
  return result;
}

export const AUDIO_MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/aac',
] as const;

/**
 * Detects the best supported audio MIME type for MediaRecorder across
 * desktop browsers, Android Chrome, and iOS Safari in strict priority order.
 * Returns undefined if none match so MediaRecorder uses its native default.
 */
export function detectSupportedAudioMimeType(
  isTypeSupported?: (mimeType: string) => boolean
): string | undefined {
  const checker =
    isTypeSupported ??
    (typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function'
      ? (mime: string) => MediaRecorder.isTypeSupported(mime)
      : undefined);

  if (!checker) return undefined;

  for (const candidate of AUDIO_MIME_CANDIDATES) {
    try {
      if (checker(candidate)) {
        return candidate;
      }
    } catch {
      // Ignore browser-specific exceptions for unsupported codec strings
    }
  }
  return undefined;
}

export const AUDIO_SPEED_OPTIONS = [1, 1.5, 2] as const;
export type AudioPlaybackSpeed = (typeof AUDIO_SPEED_OPTIONS)[number];

export function getAttachmentPreviewLabel(
  attachment: DirectMessageAttachment,
  locale: Locale
): string {
  if (attachment.kind === 'audio') {
    const label = locale === 'fr' ? 'Note vocale' : 'Voice note';
    return `🎙️ ${label} · ${formatDuration(attachment.durationSec)}`;
  }
  if (attachment.kind === 'image') {
    return locale === 'fr' ? '📷 Photo' : '📷 Photo';
  }
  if (attachment.kind === 'video') {
    return locale === 'fr' ? `🎬 Vidéo · ${attachment.name}` : `🎬 Video · ${attachment.name}`;
  }
  if (attachment.kind === 'post') {
    return locale === 'fr'
      ? `✨ Publication VIBE · ${attachment.authorName}`
      : `✨ VIBE Post · ${attachment.authorName}`;
  }
  return `📄 ${attachment.name}`;
}

export function getAttachmentCloudFallbackBody(attachment: DirectMessageAttachment): string {
  if (attachment.kind === 'audio') {
    return `🎙️ [Note vocale · ${formatDuration(attachment.durationSec)}]`;
  }
  if (attachment.kind === 'image') {
    return `📷 [Photo · ${attachment.name.slice(0, 60)}]`;
  }
  if (attachment.kind === 'video') {
    return `🎬 [Vidéo · ${attachment.name.slice(0, 60)}]`;
  }
  if (attachment.kind === 'post') {
    return `✨ [Post VIBE · ${attachment.authorName.slice(0, 40)}]`;
  }
  return `📄 [${attachment.name.slice(0, 80)}]`;
}
