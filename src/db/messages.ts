import crypto from 'node:crypto';
import { and, asc, eq, inArray, or } from 'drizzle-orm';
import { db } from './index.ts';
import {
  dmAttachments,
  dmMessages,
  dmPresence,
  dmThreadPrefs,
  type DbDmAttachmentPayload,
  type DbDmForwardMetaPayload,
  type DbDmReplyPreviewPayload,
  type DmMessageRow,
} from './schema.ts';
import { withDbRetry } from '../logic/dbResilience.ts';
import { toggleMessageReactionMap } from '../logic/chatMedia.ts';
import {
  sanitizePresenceForViewer,
  validateAttachmentFileMeta,
} from '../logic/messages.ts';
import { DEMO_AUTHORITATIVE_BIRTHDATES } from '../logic/safetyPolicy.ts';
import { getAgeGroup, makeDmThreadId, sanitizeUserText } from '../logic/vibeRules.ts';
import type {
  AgeGroup,
  DirectMessage,
  DirectMessageAttachment,
  DmPresenceInfo,
} from '../types/vibe.ts';

const ATTACHMENT_TOKEN_KEY =
  process.env['DM_ATTACHMENT_SECRET'] ||
  process.env['SQL_ADMIN_PASSWORD'] ||
  'vibe-dm-attachment-hmac-key';

export function signAttachmentToken(attachmentId: string): string {
  return crypto
    .createHmac('sha256', ATTACHMENT_TOKEN_KEY)
    .update(attachmentId)
    .digest('hex')
    .slice(0, 24);
}

export function verifyAttachmentToken(attachmentId: string, token: string): boolean {
  if (!attachmentId || !token) return false;
  const expected = signAttachmentToken(attachmentId);
  if (token.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(token), Buffer.from(expected));
}

export function buildAuthorizedAttachmentUrl(attachmentId: string): string {
  return `/api/messages/attachments/${encodeURIComponent(attachmentId)}?token=${signAttachmentToken(attachmentId)}`;
}

let seededDmOnce = false;

export async function ensureSeedDirectMessagesInDb(): Promise<void> {
  if (seededDmOnce) return;
  const now = Date.now();
  const isoMinAgo = (m: number) => new Date(now - m * 60_000);
  const seedRows = [
    {
      id: 'dm_1',
      threadId: 'user_maya__user_sora',
      senderUid: 'demo:user_sora',
      recipientUid: 'demo:user_maya',
      senderId: 'user_sora',
      recipientId: 'user_maya',
      body: 'Salut Maya ! Ta session synthé à 92 BPM est super propre, tu veux qu’on cale une piste guitare ce soir ?',
      deliveredAt: isoMinAgo(48),
      read: true,
      readAt: isoMinAgo(45),
      status: 'active',
      createdAt: isoMinAgo(48),
      updatedAt: isoMinAgo(48),
    },
    {
      id: 'dm_2',
      threadId: 'user_maya__user_sora',
      senderUid: 'demo:user_maya',
      recipientUid: 'demo:user_sora',
      senderId: 'user_maya',
      recipientId: 'user_sora',
      body: 'Grave partante ! Envoie-moi ta prise quand tu es prête et je l’intègre au mix.',
      deliveredAt: isoMinAgo(32),
      read: true,
      readAt: isoMinAgo(30),
      status: 'active',
      createdAt: isoMinAgo(32),
      updatedAt: isoMinAgo(32),
    },
    {
      id: 'dm_3',
      threadId: 'user_maya__user_sora',
      senderUid: 'demo:user_sora',
      recipientUid: 'demo:user_maya',
      senderId: 'user_sora',
      recipientId: 'user_maya',
      body: 'Top, je termine l’export de la piste et je te fais signe tout à l’heure.',
      deliveredAt: isoMinAgo(12),
      read: false,
      status: 'active',
      createdAt: isoMinAgo(12),
      updatedAt: isoMinAgo(12),
    },
    {
      id: 'dm_4',
      threadId: 'user_leo__user_maya',
      senderUid: 'demo:user_leo',
      recipientUid: 'demo:user_maya',
      senderId: 'user_leo',
      recipientId: 'user_maya',
      body: 'Merci pour les retours sur mon lecteur audio ! Tu préfères quel thème de couleur ?',
      deliveredAt: isoMinAgo(120),
      read: false,
      status: 'active',
      createdAt: isoMinAgo(120),
      updatedAt: isoMinAgo(120),
    },
  ];

  await withDbRetry(() =>
    db
      .insert(dmMessages)
      .values(seedRows)
      .onConflictDoNothing({ target: dmMessages.id })
  );

  // Seed default presence rows for demo accounts so presence works naturally out of the box
  await withDbRetry(() =>
    db
      .insert(dmPresence)
      .values([
        {
          uid: 'demo:user_maya',
          profileId: 'user_maya',
          showLastActive: true,
          lastActiveAt: isoMinAgo(2),
          updatedAt: isoMinAgo(2),
        },
        {
          uid: 'demo:user_leo',
          profileId: 'user_leo',
          showLastActive: true,
          lastActiveAt: isoMinAgo(18),
          updatedAt: isoMinAgo(18),
        },
        {
          uid: 'demo:user_sora',
          profileId: 'user_sora',
          showLastActive: true,
          lastActiveAt: isoMinAgo(1),
          updatedAt: isoMinAgo(1),
        },
      ])
      .onConflictDoNothing({ target: dmPresence.uid })
  );

  seededDmOnce = true;
}

function hydrateAttachmentUrl(att: DbDmAttachmentPayload | null | undefined): DirectMessageAttachment | undefined {
  if (!att) return undefined;
  const authUrl = att.attachmentId ? buildAuthorizedAttachmentUrl(att.attachmentId) : att.url;
  if (att.kind === 'audio') {
    return {
      kind: 'audio',
      url: authUrl || '',
      durationSec: Math.max(1, Number(att.durationSec || 1)),
      waveform: Array.isArray(att.waveform) ? att.waveform : [],
      ...(att.mimeType ? { mimeType: att.mimeType } : {}),
      ...(att.attachmentId ? { attachmentId: att.attachmentId } : {}),
    };
  }
  if (att.kind === 'image') {
    return {
      kind: 'image',
      url: authUrl || '',
      name: att.name || 'image',
      sizeBytes: Number(att.sizeBytes || 0),
      ...(att.mimeType ? { mimeType: att.mimeType } : {}),
      ...(att.attachmentId ? { attachmentId: att.attachmentId } : {}),
    };
  }
  if (att.kind === 'video') {
    return {
      kind: 'video',
      url: authUrl || '',
      name: att.name || 'video',
      sizeBytes: Number(att.sizeBytes || 0),
      ...(att.mimeType ? { mimeType: att.mimeType } : {}),
      ...(typeof att.durationSec === 'number' ? { durationSec: att.durationSec } : {}),
      ...(att.attachmentId ? { attachmentId: att.attachmentId } : {}),
    };
  }
  if (att.kind === 'post') {
    return {
      kind: 'post',
      postId: att.postId || '',
      authorId: att.authorId || '',
      authorName: att.authorName || 'Membre VIBE',
      authorUsername: att.authorUsername || 'membre.vibe',
      communityName: att.communityName || 'VIBE',
      excerpt: att.excerpt || '',
      ...(att.imageUrl ? { imageUrl: att.imageUrl } : {}),
      ...(att.createdAt ? { createdAt: att.createdAt } : {}),
    };
  }
  return {
    kind: 'document',
    url: authUrl || '',
    name: att.name || 'document',
    extension: att.extension || 'FILE',
    sizeBytes: Number(att.sizeBytes || 0),
    ...(att.mimeType ? { mimeType: att.mimeType } : {}),
    ...(att.attachmentId ? { attachmentId: att.attachmentId } : {}),
  };
}

export function serializeDmMessageRow(row: DmMessageRow): DirectMessage {
  const attachment = hydrateAttachmentUrl(row.attachmentJson);
  return {
    id: row.id,
    threadId: row.threadId,
    senderId: row.senderId,
    recipientId: row.recipientId,
    body: row.status === 'deleted' ? '' : row.body,
    ...(row.status === 'active' && attachment ? { attachment } : {}),
    ...(row.status === 'active' && row.replyPreviewJson ? { replyTo: row.replyPreviewJson } : {}),
    ...(row.status === 'active' && row.forwardedFromJson ? { forwardedFrom: row.forwardedFromJson } : {}),
    ...(row.reactionsJson && Object.keys(row.reactionsJson).length > 0
      ? { reactions: row.reactionsJson }
      : {}),
    createdAt: row.createdAt.toISOString(),
    ...(row.deliveredAt ? { deliveredAt: row.deliveredAt.toISOString() } : {}),
    read: row.read,
    ...(row.readAt ? { readAt: row.readAt.toISOString() } : {}),
    ...(row.editedAt ? { editedAt: row.editedAt.toISOString() } : {}),
    ...(row.pinnedInThread ? { pinnedInThread: true, pinnedBy: row.pinnedBy ?? undefined } : {}),
    status: row.status === 'deleted' ? 'deleted' : 'active',
  };
}

export async function touchUserPresenceInDb(params: {
  uid: string;
  profileId: string;
  showLastActive?: boolean;
}): Promise<{ showLastActive: boolean; lastActiveAt: string }> {
  const now = new Date();
  const [existing] = await withDbRetry(() =>
    db.select().from(dmPresence).where(eq(dmPresence.uid, params.uid)).limit(1)
  );
  const nextShow =
    typeof params.showLastActive === 'boolean'
      ? params.showLastActive
      : existing?.showLastActive ?? true;

  await withDbRetry(() =>
    db
      .insert(dmPresence)
      .values({
        uid: params.uid,
        profileId: params.profileId,
        showLastActive: nextShow,
        lastActiveAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: dmPresence.uid,
        set: {
          profileId: params.profileId,
          showLastActive: nextShow,
          lastActiveAt: now,
          updatedAt: now,
        },
      })
  );

  return {
    showLastActive: nextShow,
    lastActiveAt: now.toISOString(),
  };
}

export async function getMessagesSnapshotForActor(params: {
  actorUid: string;
  actorProfileId: string;
  viewerAgeGroup: AgeGroup;
  blockedUserIds: string[];
  onlineProfileIds: Set<string>;
  knownProfileBirthDates: Record<string, string>;
}): Promise<{
  messages: DirectMessage[];
  pinnedPartnerIds: string[];
  presenceByProfileId: Record<string, DmPresenceInfo>;
  myShowLastActive: boolean;
}> {
  await ensureSeedDirectMessagesInDb();
  const myPresence = await touchUserPresenceInDb({
    uid: params.actorUid,
    profileId: params.actorProfileId,
  });

  // Mark any undelivered incoming messages as delivered now that this recipient is active
  const now = new Date();
  await withDbRetry(() =>
    db
      .update(dmMessages)
      .set({ deliveredAt: now, updatedAt: now })
      .where(
        and(
          eq(dmMessages.recipientId, params.actorProfileId),
          eq(dmMessages.status, 'active'),
          eq(dmMessages.read, false)
        )
      )
  );

  const [msgRows, prefRows, presenceRows] = await withDbRetry(() =>
    Promise.all([
      db
        .select()
        .from(dmMessages)
        .where(
          or(
            eq(dmMessages.senderId, params.actorProfileId),
            eq(dmMessages.recipientId, params.actorProfileId)
          )
        )
        .orderBy(asc(dmMessages.createdAt)),
      db
        .select()
        .from(dmThreadPrefs)
        .where(and(eq(dmThreadPrefs.uid, params.actorUid), eq(dmThreadPrefs.pinned, true))),
      db.select().from(dmPresence),
    ])
  );

  const presenceRowByProfileId = new Map<string, (typeof presenceRows)[number]>();
  for (const row of presenceRows) {
    presenceRowByProfileId.set(row.profileId, row);
  }

  const allProfileIds = new Set<string>([
    ...Object.keys(DEMO_AUTHORITATIVE_BIRTHDATES),
    ...Object.keys(params.knownProfileBirthDates),
    ...presenceRows.map((r) => r.profileId),
  ]);

  const presenceByProfileId: Record<string, DmPresenceInfo> = {};
  for (const targetId of allProfileIds) {
    const row = presenceRowByProfileId.get(targetId);
    const birthDate =
      params.knownProfileBirthDates[targetId] ||
      DEMO_AUTHORITATIVE_BIRTHDATES[targetId] ||
      '';
    const targetAgeGroup = birthDate ? getAgeGroup(birthDate).ageGroup : params.viewerAgeGroup;
    const isOnline = params.onlineProfileIds.has(targetId);
    const showLastActive = row?.showLastActive ?? true;
    const lastActiveAt = row?.lastActiveAt?.toISOString() ?? null;

    presenceByProfileId[targetId] = sanitizePresenceForViewer({
      viewerId: params.actorProfileId,
      viewerAgeGroup: params.viewerAgeGroup,
      targetId,
      targetAgeGroup,
      targetShowLastActive: showLastActive,
      isBlocked: params.blockedUserIds.includes(targetId),
      isOnline,
      lastActiveAt,
    });
  }

  return {
    messages: msgRows.map(serializeDmMessageRow),
    pinnedPartnerIds: prefRows.map((p) => p.partnerId),
    presenceByProfileId,
    myShowLastActive: myPresence.showLastActive,
  };
}

export async function createDirectMessageInDb(params: {
  id: string;
  senderUid: string;
  recipientUid: string;
  senderId: string;
  recipientId: string;
  body: string;
  attachment?: DbDmAttachmentPayload | null;
  replyTo?: DbDmReplyPreviewPayload | null;
  forwardedFrom?: DbDmForwardMetaPayload | null;
  isRecipientOnline: boolean;
}): Promise<{ ok: true; message: DirectMessage } | { ok: false; error: string }> {
  const trimmed = params.body.trim().slice(0, 500);
  if (!trimmed && !params.attachment) {
    return { ok: false, error: 'Message text or attachment required.' };
  }
  if (trimmed && !sanitizeUserText(trimmed).safe) {
    return { ok: false, error: 'Message contains restricted contact details.' };
  }

  const threadId = makeDmThreadId(params.senderId, params.recipientId);
  const now = new Date();
  const [inserted] = await withDbRetry(() =>
    db
      .insert(dmMessages)
      .values({
        id: params.id,
        threadId,
        senderUid: params.senderUid,
        recipientUid: params.recipientUid,
        senderId: params.senderId,
        recipientId: params.recipientId,
        body: trimmed,
        attachmentJson: params.attachment ?? null,
        replyPreviewJson: params.replyTo ?? null,
        forwardedFromJson: params.forwardedFrom ?? null,
        reactionsJson: {},
        deliveredAt: params.isRecipientOnline ? now : null,
        read: false,
        pinnedInThread: false,
        status: 'active',
        createdAt: now,
        updatedAt: now,
      })
      .returning()
  );

  return { ok: true, message: serializeDmMessageRow(inserted) };
}

export async function editDirectMessageInDb(params: {
  messageId: string;
  actorId: string;
  body: string;
}): Promise<{ ok: true; message: DirectMessage } | { ok: false; status: number; error: string }> {
  await ensureSeedDirectMessagesInDb();
  const trimmed = params.body.trim().slice(0, 500);
  if (!trimmed) {
    return { ok: false, status: 400, error: 'Message body cannot be empty.' };
  }
  if (!sanitizeUserText(trimmed).safe) {
    return { ok: false, status: 400, error: 'Message contains restricted contact details.' };
  }

  const [existing] = await withDbRetry(() =>
    db.select().from(dmMessages).where(eq(dmMessages.id, params.messageId)).limit(1)
  );
  if (!existing) {
    return { ok: false, status: 404, error: 'Message not found.' };
  }
  if (existing.senderId !== params.actorId || existing.status !== 'active') {
    return { ok: false, status: 403, error: 'Cannot edit this message.' };
  }

  const now = new Date();
  const [updated] = await withDbRetry(() =>
    db
      .update(dmMessages)
      .set({ body: trimmed, editedAt: now, updatedAt: now })
      .where(eq(dmMessages.id, params.messageId))
      .returning()
  );

  return { ok: true, message: serializeDmMessageRow(updated) };
}

export async function deleteDirectMessageInDb(params: {
  messageId: string;
  actorId: string;
}): Promise<{ ok: true; message: DirectMessage } | { ok: false; status: number; error: string }> {
  await ensureSeedDirectMessagesInDb();
  const [existing] = await withDbRetry(() =>
    db.select().from(dmMessages).where(eq(dmMessages.id, params.messageId)).limit(1)
  );
  if (!existing) {
    return { ok: false, status: 404, error: 'Message not found.' };
  }
  if (existing.senderId !== params.actorId) {
    return { ok: false, status: 403, error: 'Cannot delete this message.' };
  }

  const now = new Date();
  const [updated] = await withDbRetry(() =>
    db
      .update(dmMessages)
      .set({ status: 'deleted', body: '', pinnedInThread: false, updatedAt: now })
      .where(eq(dmMessages.id, params.messageId))
      .returning()
  );

  return { ok: true, message: serializeDmMessageRow(updated) };
}

export async function toggleDirectMessageReactionInDb(params: {
  messageId: string;
  actorId: string;
  emoji: string;
}): Promise<{ ok: true; message: DirectMessage } | { ok: false; status: number; error: string }> {
  await ensureSeedDirectMessagesInDb();
  const cleanEmoji = params.emoji.trim().slice(0, 16);
  if (!cleanEmoji) {
    return { ok: false, status: 400, error: 'Emoji required.' };
  }

  const [existing] = await withDbRetry(() =>
    db.select().from(dmMessages).where(eq(dmMessages.id, params.messageId)).limit(1)
  );
  if (!existing || existing.status !== 'active') {
    return { ok: false, status: 404, error: 'Message not found.' };
  }
  if (existing.senderId !== params.actorId && existing.recipientId !== params.actorId) {
    return { ok: false, status: 403, error: 'Forbidden.' };
  }

  const nextReactions = toggleMessageReactionMap(
    existing.reactionsJson,
    cleanEmoji,
    params.actorId
  );

  const [updated] = await withDbRetry(() =>
    db
      .update(dmMessages)
      .set({ reactionsJson: nextReactions, updatedAt: new Date() })
      .where(eq(dmMessages.id, params.messageId))
      .returning()
  );

  return { ok: true, message: serializeDmMessageRow(updated) };
}

export async function togglePinDirectMessageInDb(params: {
  messageId: string;
  actorId: string;
}): Promise<{ ok: true; message: DirectMessage } | { ok: false; status: number; error: string }> {
  await ensureSeedDirectMessagesInDb();
  const [existing] = await withDbRetry(() =>
    db.select().from(dmMessages).where(eq(dmMessages.id, params.messageId)).limit(1)
  );
  if (!existing || existing.status !== 'active') {
    return { ok: false, status: 404, error: 'Message not found.' };
  }
  if (existing.senderId !== params.actorId && existing.recipientId !== params.actorId) {
    return { ok: false, status: 403, error: 'Forbidden.' };
  }

  const nextPinned = !existing.pinnedInThread;
  const [updated] = await withDbRetry(() =>
    db
      .update(dmMessages)
      .set({
        pinnedInThread: nextPinned,
        pinnedBy: nextPinned ? params.actorId : null,
        updatedAt: new Date(),
      })
      .where(eq(dmMessages.id, params.messageId))
      .returning()
  );

  return { ok: true, message: serializeDmMessageRow(updated) };
}

export async function markThreadReadInDb(params: {
  actorId: string;
  partnerId: string;
}): Promise<{ updatedIds: string[]; readAt: string }> {
  await ensureSeedDirectMessagesInDb();
  const now = new Date();
  const unreadRows = await withDbRetry(() =>
    db
      .select({ id: dmMessages.id })
      .from(dmMessages)
      .where(
        and(
          eq(dmMessages.senderId, params.partnerId),
          eq(dmMessages.recipientId, params.actorId),
          eq(dmMessages.status, 'active'),
          eq(dmMessages.read, false)
        )
      )
  );

  if (unreadRows.length === 0) {
    return { updatedIds: [], readAt: now.toISOString() };
  }

  const ids = unreadRows.map((r) => r.id);
  await withDbRetry(() =>
    db
      .update(dmMessages)
      .set({ read: true, readAt: now, deliveredAt: now, updatedAt: now })
      .where(inArray(dmMessages.id, ids))
  );

  return { updatedIds: ids, readAt: now.toISOString() };
}

export async function togglePinConversationInDb(params: {
  uid: string;
  partnerId: string;
}): Promise<{ pinned: boolean; pinnedPartnerIds: string[] }> {
  const [existing] = await withDbRetry(() =>
    db
      .select()
      .from(dmThreadPrefs)
      .where(and(eq(dmThreadPrefs.uid, params.uid), eq(dmThreadPrefs.partnerId, params.partnerId)))
      .limit(1)
  );

  const nextPinned = !(existing?.pinned ?? false);
  const now = new Date();
  await withDbRetry(() =>
    db
      .insert(dmThreadPrefs)
      .values({
        uid: params.uid,
        partnerId: params.partnerId,
        pinned: nextPinned,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [dmThreadPrefs.uid, dmThreadPrefs.partnerId],
        set: { pinned: nextPinned, updatedAt: now },
      })
  );

  const allPinned = await withDbRetry(() =>
    db
      .select({ partnerId: dmThreadPrefs.partnerId })
      .from(dmThreadPrefs)
      .where(and(eq(dmThreadPrefs.uid, params.uid), eq(dmThreadPrefs.pinned, true)))
  );

  return {
    pinned: nextPinned,
    pinnedPartnerIds: allPinned.map((r) => r.partnerId),
  };
}

export async function saveDmAttachmentInDb(params: {
  uploaderUid: string;
  senderId: string;
  recipientId: string;
  kind: 'image' | 'video' | 'document' | 'audio';
  mimeType: string;
  fileName: string;
  buffer: Buffer;
}): Promise<
  | {
      ok: true;
      attachmentId: string;
      url: string;
      mimeType: string;
      fileName: string;
      sizeBytes: number;
    }
  | { ok: false; status: number; code: string; error: string }
> {
  const validation = validateAttachmentFileMeta({
    kind: params.kind,
    mimeType: params.mimeType,
    fileName: params.fileName,
    sizeBytes: params.buffer.length,
  });
  if (!validation.ok) {
    return {
      ok: false,
      status: validation.code === 'file_too_large' ? 413 : 400,
      code: validation.code,
      error: `Attachment rejected: ${validation.code}`,
    };
  }

  const attachmentId = `att_${crypto.randomUUID()}`;
  const threadId = makeDmThreadId(params.senderId, params.recipientId);
  await withDbRetry(() =>
    db.insert(dmAttachments).values({
      id: attachmentId,
      uploaderUid: params.uploaderUid,
      threadId,
      kind: params.kind,
      mimeType: validation.cleanMime,
      fileName: validation.cleanName,
      sizeBytes: params.buffer.length,
      dataBase64: params.buffer.toString('base64'),
    })
  );

  return {
    ok: true,
    attachmentId,
    url: buildAuthorizedAttachmentUrl(attachmentId),
    mimeType: validation.cleanMime,
    fileName: validation.cleanName,
    sizeBytes: params.buffer.length,
  };
}

export async function getDmAttachmentForServing(attachmentId: string) {
  const [row] = await withDbRetry(() =>
    db.select().from(dmAttachments).where(eq(dmAttachments.id, attachmentId)).limit(1)
  );
  if (!row) return null;
  return {
    id: row.id,
    kind: row.kind,
    mimeType: row.mimeType,
    fileName: row.fileName,
    sizeBytes: row.sizeBytes,
    buffer: Buffer.from(row.dataBase64, 'base64'),
  };
}
