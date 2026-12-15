import { and, asc, eq, isNull, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  dmMessages,
  dmThreadStates,
  userBlocks,
  userCommunityMemberships,
  userFriendships,
  userPresence,
  userProfiles,
  userSafetySettings,
  type DmMessageRow,
  type DmThreadStateRow,
} from './schema.ts';
import { DEMO_SEED_STATE } from '../data/demoSeed.ts';
import { withDbRetry } from '../logic/dbResilience.ts';
import {
  buildReplySnapshot,
  MAX_PINNED_MESSAGES_PER_THREAD,
  resolveDeliveryStatus,
  validateDirectMessageAttachment,
  validateDirectMessageBody,
} from '../logic/messages.ts';
import {
  clampSafetySettingsForAge,
  DEMO_AUTHORITATIVE_BIRTHDATES,
  evaluateSafetyAccess,
  getDefaultSafetySettings,
  type CommentPolicy,
  type CommunitiesVisibility,
  type DmPolicy,
  type ProfileVisibility,
  type SafetyAccessParticipant,
  type UserSafetySettings,
} from '../logic/safetyPolicy.ts';
import { toggleMessageReactionMap } from '../logic/chatMedia.ts';
import { getAgeGroup, makeDmThreadId, makeId } from '../logic/vibeRules.ts';
import type {
  DirectMessage,
  DirectMessageAttachment,
  DirectMessageForwardMeta,
  DirectMessageReplySnapshot,
  DmPresenceInfo,
  DmThreadState,
} from '../types/vibe.ts';

const ALLOWED_DEMO_IDS = new Set(['user_maya', 'user_leo', 'user_sora']);
let seedPromise: Promise<void> | null = null;

export function toSafetyUid(userId: string): string {
  return ALLOWED_DEMO_IDS.has(userId) ? `demo:${userId}` : userId;
}

export function fromSafetyUid(uid: string): string {
  return uid.startsWith('demo:') ? uid.slice(5) : uid;
}

export function serializeDmMessageRow(row: DmMessageRow): DirectMessage {
  const deliveryStatus =
    row.deliveryStatus === 'read' || row.readAt
      ? 'read'
      : row.deliveryStatus === 'delivered' || row.deliveredAt
      ? 'delivered'
      : 'sent';

  return {
    id: row.id,
    threadId: row.threadId,
    senderId: row.senderId,
    recipientId: row.recipientId,
    body: row.status === 'deleted' ? '' : row.body,
    ...(row.status === 'active' && row.attachmentJson ? { attachment: row.attachmentJson } : {}),
    ...(row.reactionsJson && Object.keys(row.reactionsJson).length > 0
      ? { reactions: row.reactionsJson }
      : {}),
    ...(row.replyToJson ? { replyTo: row.replyToJson } : {}),
    ...(row.forwardedFromJson ? { forwardedFrom: row.forwardedFromJson } : {}),
    deliveryStatus,
    ...(row.deliveredAt ? { deliveredAt: row.deliveredAt.toISOString() } : {}),
    ...(row.readAt ? { readAt: row.readAt.toISOString() } : {}),
    ...(row.editedAt ? { editedAt: row.editedAt.toISOString() } : {}),
    isPinned: row.isPinned,
    ...(row.pinnedAt ? { pinnedAt: row.pinnedAt.toISOString() } : {}),
    ...(row.pinnedById ? { pinnedById: row.pinnedById } : {}),
    createdAt: row.createdAt.toISOString(),
    read: deliveryStatus === 'read',
    status: row.status === 'deleted' ? 'deleted' : 'active',
  };
}

export function serializeDmThreadStateRow(row: DmThreadStateRow): DmThreadState {
  return {
    threadId: row.threadId,
    partnerId: row.partnerId,
    isPinned: row.isPinned,
    ...(row.pinnedAt ? { pinnedAt: row.pinnedAt.toISOString() } : {}),
    isMuted: row.isMuted,
    isArchived: row.isArchived,
  };
}

export async function ensureDmSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      const existing = await withDbRetry(() =>
        db.select({ count: sql<number>`count(*)::int` }).from(dmMessages)
      );
      if ((existing[0]?.count ?? 0) > 0) return;

      for (const msg of DEMO_SEED_STATE.directMessages) {
        const createdAt = new Date(msg.createdAt);
        const deliveryStatus = resolveDeliveryStatus(msg);
        await withDbRetry(() =>
          db
            .insert(dmMessages)
            .values({
              id: msg.id,
              threadId: msg.threadId,
              senderId: msg.senderId,
              recipientId: msg.recipientId,
              body: msg.body,
              attachmentJson: msg.attachment ?? null,
              reactionsJson: msg.reactions ?? {},
              replyToJson: msg.replyTo ?? null,
              forwardedFromJson: msg.forwardedFrom ?? null,
              deliveryStatus,
              deliveredAt: createdAt,
              readAt: msg.read ? createdAt : null,
              isPinned: false,
              status: msg.status,
              createdAt,
              updatedAt: createdAt,
            })
            .onConflictDoNothing({ target: dmMessages.id })
        );
      }

      // Pin Maya <-> Sora conversation as initial demo showcase (removable by user)
      await withDbRetry(() =>
        db
          .insert(dmThreadStates)
          .values({
            ownerId: 'user_maya',
            partnerId: 'user_sora',
            threadId: makeDmThreadId('user_maya', 'user_sora'),
            isPinned: true,
            pinnedAt: new Date(),
            isMuted: false,
            isArchived: false,
          })
          .onConflictDoNothing({
            target: [dmThreadStates.ownerId, dmThreadStates.threadId],
          })
      );
    })().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  await seedPromise;
}

export interface LoadedDmParticipant {
  id: string;
  uid: string;
  displayName: string;
  username: string;
  avatarUrl: string;
  birthDate: string;
  ageGroup: '15-17' | '18-30';
  role: 'member' | 'moderator' | 'admin';
  isSuspended: boolean;
  blockedUserIds: string[];
  settings: UserSafetySettings;
  joinedCommunityIds: string[];
  friendIds: string[];
}

export async function loadDmParticipant(userId: string): Promise<LoadedDmParticipant | null> {
  const uid = toSafetyUid(userId);
  const seed = DEMO_SEED_STATE.profiles.find((p) => p.id === userId);

  const [profileRows, safetyRows, blockRows, membershipRows, friendRows] = await withDbRetry(() =>
    Promise.all([
      db.select().from(userProfiles).where(eq(userProfiles.uid, uid)).limit(1),
      db.select().from(userSafetySettings).where(eq(userSafetySettings.uid, uid)).limit(1),
      db.select().from(userBlocks).where(eq(userBlocks.uid, uid)),
      db.select().from(userCommunityMemberships).where(eq(userCommunityMemberships.uid, uid)),
      db
        .select()
        .from(userFriendships)
        .where(or(eq(userFriendships.uid, uid), eq(userFriendships.friendUid, uid))),
    ])
  );

  const profileRow = profileRows[0];
  if (!seed && !profileRow && !safetyRows[0]) {
    return null;
  }

  const safetyRow = safetyRows[0];
  const authoritativeBirthDate = DEMO_AUTHORITATIVE_BIRTHDATES[userId] || seed?.birthDate || '';
  const birthDate = authoritativeBirthDate || safetyRow?.birthDate || '2003-01-01';
  const { ageGroup } = getAgeGroup(birthDate);

  const rawSettings: UserSafetySettings = safetyRow
    ? {
        profileVisibility: safetyRow.profileVisibility as ProfileVisibility,
        dmPolicy: safetyRow.dmPolicy as DmPolicy,
        commentPolicy: safetyRow.commentPolicy as CommentPolicy,
        communitiesVisibility: safetyRow.communitiesVisibility as CommunitiesVisibility,
        notifications: {
          messages: safetyRow.notifyMessages,
          comments: safetyRow.notifyComments,
          quests: safetyRow.notifyQuests,
          community: safetyRow.notifyCommunity,
        },
      }
    : seed?.safetySettings
    ? seed.safetySettings
    : getDefaultSafetySettings(ageGroup);

  const settings = clampSafetySettingsForAge(rawSettings, ageGroup);

  const dbBlocked = blockRows.map((b) => fromSafetyUid(b.blockedUserId));
  const seedBlocked = seed?.blockedUserIds ?? [];
  const blockedUserIds = Array.from(new Set([...seedBlocked, ...dbBlocked]));

  const joinedCommunityIds = Array.from(
    new Set([
      ...(seed?.joinedCommunityIds ?? []),
      ...membershipRows.map((m) => m.communityId),
    ])
  );

  const dbFriends = friendRows.map((f) =>
    fromSafetyUid(f.uid === uid ? f.friendUid : f.uid)
  );
  const friendIds = Array.from(new Set([...(seed?.friendIds ?? []), ...dbFriends]));

  return {
    id: userId,
    uid,
    displayName: profileRow?.displayName || seed?.displayName || 'Membre VIBE',
    username: profileRow?.username || seed?.username || 'membre.vibe',
    avatarUrl: profileRow?.avatarUrl || seed?.avatarUrl || '',
    birthDate,
    ageGroup,
    role: seed?.role ?? 'member',
    isSuspended: Boolean(seed?.isSuspended),
    blockedUserIds,
    settings,
    joinedCommunityIds,
    friendIds,
  };
}

function toSafetyParticipant(p: LoadedDmParticipant): SafetyAccessParticipant {
  return {
    id: p.id,
    birthDate: p.birthDate,
    isSuspended: p.isSuspended,
    blockedUserIds: p.blockedUserIds,
    settings: p.settings,
  };
}

function hasOverlapCommunity(a: LoadedDmParticipant, b: LoadedDmParticipant): boolean {
  if (a.joinedCommunityIds.length === 0 || b.joinedCommunityIds.length === 0) return false;
  const setB = new Set(b.joinedCommunityIds);
  return a.joinedCommunityIds.some((c) => setB.has(c));
}

function isMutualPair(a: LoadedDmParticipant, b: LoadedDmParticipant): boolean {
  return a.friendIds.includes(b.id) || b.friendIds.includes(a.id);
}

export async function getMessagesSnapshotInDb(
  actorId: string,
  onlineUserIds: Set<string>
): Promise<{
  messages: DirectMessage[];
  threadStates: Record<string, DmThreadState>;
  presenceByUserId: Record<string, DmPresenceInfo>;
}> {
  await ensureDmSeeded();

  const [messageRows, threadStateRows, presenceRows, actor] = await withDbRetry(() =>
    Promise.all([
      db
        .select()
        .from(dmMessages)
        .where(or(eq(dmMessages.senderId, actorId), eq(dmMessages.recipientId, actorId)))
        .orderBy(asc(dmMessages.createdAt)),
      db.select().from(dmThreadStates).where(eq(dmThreadStates.ownerId, actorId)),
      db.select().from(userPresence),
      loadDmParticipant(actorId),
    ])
  );

  const messages = messageRows.map(serializeDmMessageRow);
  const threadStates: Record<string, DmThreadState> = {};
  for (const row of threadStateRows) {
    threadStates[row.threadId] = serializeDmThreadStateRow(row);
  }

  const presenceDbMap = new Map(presenceRows.map((p) => [p.userId, p.lastActiveAt.toISOString()]));
  const partnerIds = new Set<string>(DEMO_SEED_STATE.profiles.map((p) => p.id));
  for (const msg of messages) {
    partnerIds.add(msg.senderId === actorId ? msg.recipientId : msg.senderId);
  }
  partnerIds.delete(actorId);

  const presenceByUserId: Record<string, DmPresenceInfo> = {};
  if (actor) {
    const actorSafety = toSafetyParticipant(actor);
    await Promise.all(
      Array.from(partnerIds).map(async (partnerId) => {
        const partner = await loadDmParticipant(partnerId);
        if (!partner) {
          presenceByUserId[partnerId] = {
            userId: partnerId,
            isOnline: false,
            lastActiveAt: null,
            canSeeLastActive: false,
          };
          return;
        }
        const decision = evaluateSafetyAccess({
          action: 'view_profile',
          actor: actorSafety,
          target: toSafetyParticipant(partner),
          hasSharedCommunity: hasOverlapCommunity(actor, partner),
          isMutualFriend: isMutualPair(actor, partner),
        });
        if (!decision.allowed) {
          presenceByUserId[partnerId] = {
            userId: partnerId,
            isOnline: false,
            lastActiveAt: null,
            canSeeLastActive: false,
          };
          return;
        }
        const lastActiveAt = presenceDbMap.get(partnerId) ?? null;
        presenceByUserId[partnerId] = {
          userId: partnerId,
          isOnline: onlineUserIds.has(partnerId),
          lastActiveAt,
          canSeeLastActive: true,
        };
      })
    );
  }

  return { messages, threadStates, presenceByUserId };
}

export async function canUsersSendDmInDb(
  actorId: string,
  recipientId: string
): Promise<
  | { ok: true; actor: LoadedDmParticipant; recipient: LoadedDmParticipant }
  | { ok: false; statusCode: number; errorKey: string; error: string }
> {
  if (!actorId || !recipientId || actorId === recipientId) {
    return {
      ok: false,
      statusCode: 400,
      errorKey: 'dmNotAllowed',
      error: 'Invalid direct message recipient.',
    };
  }

  const [actor, recipient] = await Promise.all([
    loadDmParticipant(actorId),
    loadDmParticipant(recipientId),
  ]);

  if (!actor || !recipient) {
    return {
      ok: false,
      statusCode: 404,
      errorKey: 'dmNotAllowed',
      error: 'Recipient profile not found.',
    };
  }

  const decision = evaluateSafetyAccess({
    action: 'send_dm',
    actor: toSafetyParticipant(actor),
    target: toSafetyParticipant(recipient),
    hasSharedCommunity: hasOverlapCommunity(actor, recipient),
    isMutualFriend: isMutualPair(actor, recipient),
  });

  if (!decision.allowed) {
    return {
      ok: false,
      statusCode: 403,
      errorKey: decision.reason === 'user_blocked' ? 'userBlocked' : 'dmNotAllowed',
      error: 'Direct messages are restricted by privacy or safety settings.',
    };
  }

  return { ok: true, actor, recipient };
}

export async function sendDirectMessageInDb(input: {
  id?: string;
  actorId: string;
  recipientId: string;
  body: string;
  attachment?: DirectMessageAttachment;
  replyToId?: string;
  forwardedFromMessageId?: string;
  recipientOnline?: boolean;
}): Promise<
  | { ok: true; message: DirectMessage }
  | { ok: false; statusCode: number; errorKey: string; error: string }
> {
  await ensureDmSeeded();

  if (input.attachment && !validateDirectMessageAttachment(input.attachment)) {
    return {
      ok: false,
      statusCode: 400,
      errorKey: 'unsupportedFileType',
      error: 'Invalid or unsupported attachment.',
    };
  }

  const bodyCheck = validateDirectMessageBody(input.body, Boolean(input.attachment));
  if (!bodyCheck.ok) {
    return {
      ok: false,
      statusCode: 400,
      errorKey: bodyCheck.errorKey,
      error:
        bodyCheck.errorKey === 'unsafeContactInfo'
          ? 'External contact details are blocked for safety.'
          : 'Message text or attachment is required.',
    };
  }

  const perm = await canUsersSendDmInDb(input.actorId, input.recipientId);
  if (!perm.ok) return perm;

  const threadId = makeDmThreadId(input.actorId, input.recipientId);
  let replyToJson: DirectMessageReplySnapshot | null = null;
  if (input.replyToId) {
    const [targetRow] = await withDbRetry(() =>
      db.select().from(dmMessages).where(eq(dmMessages.id, input.replyToId!)).limit(1)
    );
    if (targetRow && targetRow.threadId === threadId) {
      const targetSender = await loadDmParticipant(targetRow.senderId);
      replyToJson = buildReplySnapshot(
        serializeDmMessageRow(targetRow),
        targetSender?.displayName || 'Membre VIBE',
        'fr'
      );
    }
  }

  let forwardedFromJson: DirectMessageForwardMeta | null = null;
  if (input.forwardedFromMessageId) {
    const [origRow] = await withDbRetry(() =>
      db
        .select()
        .from(dmMessages)
        .where(eq(dmMessages.id, input.forwardedFromMessageId!))
        .limit(1)
    );
    if (
      origRow &&
      (origRow.senderId === input.actorId || origRow.recipientId === input.actorId)
    ) {
      const origSender = await loadDmParticipant(origRow.senderId);
      forwardedFromJson = {
        messageId: origRow.id,
        originalSenderName: origSender?.displayName || 'Membre VIBE',
      };
    }
  }

  const now = new Date();
  const deliveryStatus = input.recipientOnline ? 'delivered' : 'sent';
  const id = input.id && /^[a-zA-Z0-9_-]{3,80}$/.test(input.id) ? input.id : makeId('dm');

  const [inserted] = await withDbRetry(() =>
    db
      .insert(dmMessages)
      .values({
        id,
        threadId,
        senderId: input.actorId,
        recipientId: input.recipientId,
        body: bodyCheck.sanitizedBody,
        attachmentJson: input.attachment ?? null,
        reactionsJson: {},
        replyToJson,
        forwardedFromJson,
        deliveryStatus,
        deliveredAt: input.recipientOnline ? now : null,
        readAt: null,
        editedAt: null,
        isPinned: false,
        status: 'active',
        createdAt: now,
        updatedAt: now,
      })
      .returning()
  );

  return { ok: true, message: serializeDmMessageRow(inserted) };
}

export async function editDirectMessageInDb(
  actorId: string,
  messageId: string,
  newBody: string
): Promise<
  | { ok: true; message: DirectMessage }
  | { ok: false; statusCode: number; errorKey: string; error: string }
> {
  await ensureDmSeeded();
  const [existing] = await withDbRetry(() =>
    db.select().from(dmMessages).where(eq(dmMessages.id, messageId)).limit(1)
  );
  if (!existing || existing.status !== 'active') {
    return { ok: false, statusCode: 404, errorKey: 'notFound', error: 'Message not found.' };
  }
  if (existing.senderId !== actorId) {
    return { ok: false, statusCode: 403, errorKey: 'forbidden', error: 'Cannot edit another user message.' };
  }

  const bodyCheck = validateDirectMessageBody(newBody, Boolean(existing.attachmentJson));
  if (!bodyCheck.ok) {
    return {
      ok: false,
      statusCode: 400,
      errorKey: bodyCheck.errorKey,
      error:
        bodyCheck.errorKey === 'unsafeContactInfo'
          ? 'External contact details are blocked for safety.'
          : 'Message text cannot be empty.',
    };
  }

  const now = new Date();
  const [updated] = await withDbRetry(() =>
    db
      .update(dmMessages)
      .set({
        body: bodyCheck.sanitizedBody,
        editedAt: now,
        updatedAt: now,
      })
      .where(eq(dmMessages.id, messageId))
      .returning()
  );

  return { ok: true, message: serializeDmMessageRow(updated) };
}

export async function deleteDirectMessageInDb(
  actorId: string,
  messageId: string
): Promise<
  | { ok: true; message: DirectMessage }
  | { ok: false; statusCode: number; errorKey: string; error: string }
> {
  await ensureDmSeeded();
  const [existing] = await withDbRetry(() =>
    db.select().from(dmMessages).where(eq(dmMessages.id, messageId)).limit(1)
  );
  if (!existing) {
    return { ok: false, statusCode: 404, errorKey: 'notFound', error: 'Message not found.' };
  }
  if (existing.senderId !== actorId) {
    return { ok: false, statusCode: 403, errorKey: 'forbidden', error: 'Cannot delete another user message.' };
  }
  if (existing.status === 'deleted') {
    return { ok: true, message: serializeDmMessageRow(existing) };
  }

  const now = new Date();
  const [updated] = await withDbRetry(() =>
    db
      .update(dmMessages)
      .set({
        status: 'deleted',
        isPinned: false,
        pinnedAt: null,
        pinnedById: null,
        updatedAt: now,
      })
      .where(eq(dmMessages.id, messageId))
      .returning()
  );

  return { ok: true, message: serializeDmMessageRow(updated) };
}

export async function toggleDirectMessageReactionInDb(
  actorId: string,
  messageId: string,
  emoji: string
): Promise<
  | { ok: true; message: DirectMessage }
  | { ok: false; statusCode: number; errorKey: string; error: string }
> {
  await ensureDmSeeded();
  const cleanEmoji = emoji.trim().slice(0, 16);
  if (!cleanEmoji) {
    return { ok: false, statusCode: 400, errorKey: 'invalidEmoji', error: 'Emoji is required.' };
  }

  const [existing] = await withDbRetry(() =>
    db.select().from(dmMessages).where(eq(dmMessages.id, messageId)).limit(1)
  );
  if (!existing || existing.status !== 'active') {
    return { ok: false, statusCode: 404, errorKey: 'notFound', error: 'Message not found.' };
  }
  if (existing.senderId !== actorId && existing.recipientId !== actorId) {
    return { ok: false, statusCode: 403, errorKey: 'forbidden', error: 'Not a thread participant.' };
  }

  const nextReactions = toggleMessageReactionMap(existing.reactionsJson ?? {}, cleanEmoji, actorId);
  const [updated] = await withDbRetry(() =>
    db
      .update(dmMessages)
      .set({
        reactionsJson: nextReactions,
        updatedAt: new Date(),
      })
      .where(eq(dmMessages.id, messageId))
      .returning()
  );

  return { ok: true, message: serializeDmMessageRow(updated) };
}

export async function togglePinDirectMessageInDb(
  actorId: string,
  messageId: string
): Promise<
  | { ok: true; message: DirectMessage }
  | { ok: false; statusCode: number; errorKey: string; error: string }
> {
  await ensureDmSeeded();
  const [existing] = await withDbRetry(() =>
    db.select().from(dmMessages).where(eq(dmMessages.id, messageId)).limit(1)
  );
  if (!existing || existing.status !== 'active') {
    return { ok: false, statusCode: 404, errorKey: 'notFound', error: 'Message not found.' };
  }
  if (existing.senderId !== actorId && existing.recipientId !== actorId) {
    return { ok: false, statusCode: 403, errorKey: 'forbidden', error: 'Not a thread participant.' };
  }

  const nextPinned = !existing.isPinned;
  if (nextPinned) {
    const pinnedRows = await withDbRetry(() =>
      db
        .select({ id: dmMessages.id })
        .from(dmMessages)
        .where(
          and(
            eq(dmMessages.threadId, existing.threadId),
            eq(dmMessages.isPinned, true),
            eq(dmMessages.status, 'active')
          )
        )
    );
    if (pinnedRows.length >= MAX_PINNED_MESSAGES_PER_THREAD) {
      return {
        ok: false,
        statusCode: 400,
        errorKey: 'pinLimitReached',
        error: 'Maximum pinned messages limit reached for this conversation.',
      };
    }
  }

  const now = new Date();
  const [updated] = await withDbRetry(() =>
    db
      .update(dmMessages)
      .set({
        isPinned: nextPinned,
        pinnedAt: nextPinned ? now : null,
        pinnedById: nextPinned ? actorId : null,
        updatedAt: now,
      })
      .where(eq(dmMessages.id, messageId))
      .returning()
  );

  return { ok: true, message: serializeDmMessageRow(updated) };
}

export async function markDmThreadReadInDb(
  actorId: string,
  partnerId: string
): Promise<{ threadId: string; messageIds: string[]; readAt: string }> {
  await ensureDmSeeded();
  const threadId = makeDmThreadId(actorId, partnerId);
  const now = new Date();

  const updatedRows = await withDbRetry(() =>
    db
      .update(dmMessages)
      .set({
        deliveryStatus: 'read',
        deliveredAt: sql`COALESCE(${dmMessages.deliveredAt}, ${now})`,
        readAt: now,
        updatedAt: now,
      })
      .where(
        and(
          eq(dmMessages.threadId, threadId),
          eq(dmMessages.senderId, partnerId),
          eq(dmMessages.recipientId, actorId),
          eq(dmMessages.status, 'active'),
          or(isNull(dmMessages.readAt), sql`${dmMessages.deliveryStatus} <> 'read'`)
        )
      )
      .returning({ id: dmMessages.id })
  );

  return {
    threadId,
    messageIds: updatedRows.map((r) => r.id),
    readAt: now.toISOString(),
  };
}

export async function markIncomingMessagesDeliveredInDb(actorId: string): Promise<
  Array<{ id: string; threadId: string; senderId: string; deliveredAt: string }>
> {
  await ensureDmSeeded();
  const now = new Date();
  const rows = await withDbRetry(() =>
    db
      .update(dmMessages)
      .set({
        deliveryStatus: 'delivered',
        deliveredAt: now,
        updatedAt: now,
      })
      .where(
        and(
          eq(dmMessages.recipientId, actorId),
          eq(dmMessages.status, 'active'),
          eq(dmMessages.deliveryStatus, 'sent')
        )
      )
      .returning({
        id: dmMessages.id,
        threadId: dmMessages.threadId,
        senderId: dmMessages.senderId,
      })
  );

  return rows.map((r) => ({
    ...r,
    deliveredAt: now.toISOString(),
  }));
}

export async function updateDmThreadSettingsInDb(
  actorId: string,
  partnerId: string,
  patch: { isPinned?: boolean; isMuted?: boolean; isArchived?: boolean }
): Promise<DmThreadState> {
  await ensureDmSeeded();
  const threadId = makeDmThreadId(actorId, partnerId);
  const [existing] = await withDbRetry(() =>
    db
      .select()
      .from(dmThreadStates)
      .where(and(eq(dmThreadStates.ownerId, actorId), eq(dmThreadStates.threadId, threadId)))
      .limit(1)
  );

  const now = new Date();
  const nextPinned = patch.isPinned ?? existing?.isPinned ?? false;
  const nextMuted = patch.isMuted ?? existing?.isMuted ?? false;
  const nextArchived = patch.isArchived ?? existing?.isArchived ?? false;
  const nextPinnedAt =
    patch.isPinned === true
      ? now
      : patch.isPinned === false
      ? null
      : existing?.pinnedAt ?? null;

  const [saved] = await withDbRetry(() =>
    db
      .insert(dmThreadStates)
      .values({
        ownerId: actorId,
        partnerId,
        threadId,
        isPinned: nextPinned,
        pinnedAt: nextPinnedAt,
        isMuted: nextMuted,
        isArchived: nextArchived,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [dmThreadStates.ownerId, dmThreadStates.threadId],
        set: {
          partnerId,
          isPinned: nextPinned,
          pinnedAt: nextPinnedAt,
          isMuted: nextMuted,
          isArchived: nextArchived,
          updatedAt: now,
        },
      })
      .returning()
  );

  return serializeDmThreadStateRow(saved);
}

export async function touchUserPresenceInDb(userId: string): Promise<string> {
  const now = new Date();
  await withDbRetry(() =>
    db
      .insert(userPresence)
      .values({
        userId,
        lastActiveAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: userPresence.userId,
        set: {
          lastActiveAt: now,
          updatedAt: now,
        },
      })
  );
  return now.toISOString();
}

export async function getVisiblePartnerIdsForPresence(
  actorId: string,
  candidateIds: string[]
): Promise<string[]> {
  if (candidateIds.length === 0) return [];
  const actor = await loadDmParticipant(actorId);
  if (!actor) return [];
  const actorSafety = toSafetyParticipant(actor);
  const visible: string[] = [];

  await Promise.all(
    candidateIds
      .filter((id) => id !== actorId)
      .map(async (partnerId) => {
        const partner = await loadDmParticipant(partnerId);
        if (!partner) return;
        const decision = evaluateSafetyAccess({
          action: 'view_profile',
          actor: toSafetyParticipant(partner),
          target: actorSafety,
          hasSharedCommunity: hasOverlapCommunity(partner, actor),
          isMutualFriend: isMutualPair(partner, actor),
        });
        if (decision.allowed) {
          visible.push(partnerId);
        }
      })
  );

  return visible;
}
