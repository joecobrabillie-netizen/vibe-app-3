import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEMO_SEED_STATE } from '../data/demoSeed.ts';
import type { DirectMessage, Profile } from '../types/vibe.ts';
import {
  buildReplySnapshot,
  canEditDirectMessage,
  canForwardMessageToPartner,
  canViewPartnerPresence,
  cycleVoicePlaybackSpeed,
  filterAndSortThreadSummaries,
  formatDaySeparatorLabel,
  groupMessagesWithDateSeparators,
  isSafeMediaUrl,
  resolveDeliveryStatus,
  resolveVisiblePartnerPresence,
  validateAttachmentUploadMeta,
  validateDirectMessageAttachment,
  validateDirectMessageBody,
} from './messages.ts';

const NOW = new Date('2026-12-14T15:30:00.000Z');

describe('messages pure logic', () => {
  it('groups messages with Today, Yesterday, and formatted date separators', () => {
    const msgs: DirectMessage[] = [
      {
        id: 'm1',
        threadId: 'a__b',
        senderId: 'user_maya',
        recipientId: 'user_sora',
        body: 'Old message',
        createdAt: '2026-12-10T10:00:00.000Z',
        read: true,
        status: 'active',
      },
      {
        id: 'm2',
        threadId: 'a__b',
        senderId: 'user_sora',
        recipientId: 'user_maya',
        body: 'Yesterday msg',
        createdAt: '2026-12-13T18:00:00.000Z',
        read: true,
        status: 'active',
      },
      {
        id: 'm3',
        threadId: 'a__b',
        senderId: 'user_maya',
        recipientId: 'user_sora',
        body: 'Today msg 1',
        createdAt: '2026-12-14T11:00:00.000Z',
        read: true,
        status: 'active',
      },
      {
        id: 'm4',
        threadId: 'a__b',
        senderId: 'user_sora',
        recipientId: 'user_maya',
        body: 'Today msg 2',
        createdAt: '2026-12-14T12:00:00.000Z',
        read: false,
        status: 'active',
      },
    ];

    const timeline = groupMessagesWithDateSeparators(msgs, 'fr', NOW);
    assert.equal(timeline.filter((x) => x.kind === 'date').length, 3);
    assert.equal(timeline[0]?.kind, 'date');
    assert.equal(formatDaySeparatorLabel('2026-12-14T08:00:00.000Z', 'fr', NOW), 'Aujourd’hui');
    assert.equal(formatDaySeparatorLabel('2026-12-13T08:00:00.000Z', 'en', NOW), 'Yesterday');
  });

  it('cycles voice playback speed 1 -> 1.5 -> 2 -> 1', () => {
    assert.equal(cycleVoicePlaybackSpeed(1), 1.5);
    assert.equal(cycleVoicePlaybackSpeed(1.5), 2);
    assert.equal(cycleVoicePlaybackSpeed(2), 1);
  });

  it('enforces attachment type/size limits and rejects active SVG/HTML/executable uploads', () => {
    assert.deepEqual(
      validateAttachmentUploadMeta({
        kind: 'image',
        mimeType: 'image/png',
        fileName: 'cover.png',
        sizeBytes: 200_000,
      }),
      { ok: true }
    );
    assert.deepEqual(
      validateAttachmentUploadMeta({
        kind: 'image',
        mimeType: 'image/svg+xml',
        fileName: 'xss.svg',
        sizeBytes: 1200,
      }),
      { ok: false, errorKey: 'unsupportedFileType' }
    );
    assert.deepEqual(
      validateAttachmentUploadMeta({
        kind: 'document',
        mimeType: 'text/html',
        fileName: 'payload.html',
        sizeBytes: 1024,
      }),
      { ok: false, errorKey: 'unsupportedFileType' }
    );
    assert.deepEqual(
      validateAttachmentUploadMeta({
        kind: 'video',
        mimeType: 'video/mp4',
        fileName: 'clip.mp4',
        sizeBytes: 30 * 1024 * 1024,
      }),
      { ok: false, errorKey: 'fileTooLarge' }
    );
    assert.equal(isSafeMediaUrl('/api/messages/media/abc.png', 'image'), true);
    assert.equal(isSafeMediaUrl('javascript:alert(1)', 'image'), false);
    assert.equal(
      validateDirectMessageAttachment({
        kind: 'vibe_post',
        postId: 'post_1',
        authorId: 'user_maya',
        authorName: 'Maya',
        authorUsername: 'maya.studio',
        communityId: 'comm_synth',
        communityName: 'Midnight Synths',
        excerpt: 'Session synthé 92 BPM',
      }),
      true
    );
  });

  it('validates message body PII filter and delivery status resolution', () => {
    assert.deepEqual(validateDirectMessageBody('   ', false), {
      ok: false,
      errorKey: 'requiredText',
    });
    assert.deepEqual(validateDirectMessageBody('contact me at test@example.com', false), {
      ok: false,
      errorKey: 'unsafeContactInfo',
    });
    assert.deepEqual(validateDirectMessageBody('   ', true), { ok: true, sanitizedBody: '' });
    assert.equal(
      resolveDeliveryStatus({
        id: '1',
        threadId: 'a__b',
        senderId: 'a',
        recipientId: 'b',
        body: 'hi',
        createdAt: NOW.toISOString(),
        read: false,
        deliveryStatus: 'delivered',
        status: 'active',
      }),
      'delivered'
    );
    assert.equal(
      resolveDeliveryStatus({
        id: '2',
        threadId: 'a__b',
        senderId: 'a',
        recipientId: 'b',
        body: 'hi',
        createdAt: NOW.toISOString(),
        read: true,
        status: 'active',
      }),
      'read'
    );
  });

  it('sorts pinned conversations first and filters by unread/online/search', () => {
    const maya = DEMO_SEED_STATE.profiles.find((p) => p.id === 'user_maya')!;
    const sora = DEMO_SEED_STATE.profiles.find((p) => p.id === 'user_sora')!;
    const leo = DEMO_SEED_STATE.profiles.find((p) => p.id === 'user_leo')!;

    const items = [
      {
        partner: sora,
        threadId: 'user_maya__user_sora',
        lastMessage: DEMO_SEED_STATE.directMessages[2],
        unreadCount: 2,
        allowed: true,
        isMinor: false,
        isPinned: false,
        isMuted: false,
        isOnline: true,
        lastTimestamp: 2000,
      },
      {
        partner: leo,
        threadId: 'user_leo__user_maya',
        lastMessage: DEMO_SEED_STATE.directMessages[3],
        unreadCount: 0,
        allowed: false,
        isMinor: true,
        isPinned: true,
        isMuted: false,
        isOnline: false,
        lastTimestamp: 1000,
      },
      {
        partner: maya,
        threadId: 'self',
        lastMessage: null,
        unreadCount: 0,
        allowed: false,
        isMinor: false,
        isPinned: false,
        isMuted: false,
        isOnline: false,
        lastTimestamp: 500,
      },
    ];

    const allSorted = filterAndSortThreadSummaries(items, { query: '', filter: 'all' });
    assert.equal(allSorted[0].partner.id, 'user_leo'); // pinned comes first even with older timestamp

    const onlineOnly = filterAndSortThreadSummaries(items, { query: '', filter: 'online' });
    assert.deepEqual(
      onlineOnly.map((i) => i.partner.id),
      ['user_sora']
    );

    const unreadOnly = filterAndSortThreadSummaries(items, { query: '', filter: 'unread' });
    assert.deepEqual(
      unreadOnly.map((i) => i.partner.id),
      ['user_sora']
    );

    const searchByText = filterAndSortThreadSummaries(items, { query: 'piste', filter: 'all' });
    assert.deepEqual(
      searchByText.map((i) => i.partner.id),
      ['user_sora']
    );
  });

  it('respects privacy visibility for presence and minor shield on message forwarding', () => {
    const maya = DEMO_SEED_STATE.profiles.find((p) => p.id === 'user_maya')!;
    const sora = DEMO_SEED_STATE.profiles.find((p) => p.id === 'user_sora')!;
    const leo = DEMO_SEED_STATE.profiles.find((p) => p.id === 'user_leo')!;

    const privateSora: Profile = {
      ...sora,
      safetySettings: {
        profileVisibility: 'private',
        dmPolicy: 'community_members',
        commentPolicy: 'community_members',
        communitiesVisibility: 'community_members',
        notifications: { messages: true, comments: true, quests: true, community: true },
      },
    };

    assert.equal(canViewPartnerPresence(maya, privateSora), false);
    const masked = resolveVisiblePartnerPresence(maya, privateSora, {
      userId: privateSora.id,
      isOnline: true,
      lastActiveAt: NOW.toISOString(),
      canSeeLastActive: true,
    });
    assert.equal(masked.isOnline, false);
    assert.equal(masked.lastActiveAt, null);

    // Forwarding active message to Sora allowed, but to minor Leo from adult Maya blocked by Minor Shield
    const msg = DEMO_SEED_STATE.directMessages[0];
    assert.equal(canForwardMessageToPartner(maya, sora, msg, NOW), true);
    assert.equal(canForwardMessageToPartner(maya, leo, msg, NOW), false);
    assert.equal(canEditDirectMessage(msg, 'user_sora'), true);
    assert.equal(canEditDirectMessage(msg, 'user_maya'), false);

    const snap = buildReplySnapshot(msg, 'Sora', 'fr');
    assert.equal(snap.messageId, msg.id);
    assert.equal(snap.senderName, 'Sora');
  });
});
