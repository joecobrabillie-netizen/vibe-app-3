import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_SEED_STATE } from '../data/demoSeed.ts';
import {
  buildForwardMeta,
  buildPostAttachment,
  buildReplyPreview,
  canEditDirectMessage,
  filterAndSortConversations,
  formatLastActiveLabel,
  getMessageDeliveryState,
  groupMessagesWithDateSeparators,
  sanitizePresenceForViewer,
  validateAttachmentFileMeta,
  validateEditedMessageBody,
} from './messages.ts';
import {
  editDirectMessageState,
  markDmDeliveredState,
  markThreadReadState,
  sendDirectMessageState,
  togglePinConversationState,
  togglePinDirectMessageState,
} from './storeState.ts';

describe('VIBE Messages pure logic', () => {
  it('validates attachments strictly and blocks XSS/executable types', () => {
    assert.deepEqual(
      validateAttachmentFileMeta({
        kind: 'image',
        mimeType: 'image/svg+xml',
        fileName: 'avatar.svg',
        sizeBytes: 1024,
      }),
      { ok: false, code: 'forbidden_extension' }
    );

    assert.deepEqual(
      validateAttachmentFileMeta({
        kind: 'document',
        mimeType: 'text/html',
        fileName: 'exploit.html',
        sizeBytes: 512,
      }),
      { ok: false, code: 'forbidden_extension' }
    );

    assert.equal(
      validateAttachmentFileMeta({
        kind: 'image',
        mimeType: 'image/png',
        fileName: 'cover.png',
        sizeBytes: 12 * 1024 * 1024,
      }).ok,
      false
    );

    const okVideo = validateAttachmentFileMeta({
      kind: 'video',
      mimeType: 'video/mp4',
      fileName: 'demo-synth.mp4',
      sizeBytes: 5 * 1024 * 1024,
    });
    assert.equal(okVideo.ok, true);

    const okDoc = validateAttachmentFileMeta({
      kind: 'document',
      mimeType: 'application/pdf',
      fileName: 'brief.pdf',
      sizeBytes: 250_000,
    });
    assert.equal(okDoc.ok, true);
  });

  it('enforces privacy and 15-17 Minor Shield on presence and lastActive', () => {
    const blocked = sanitizePresenceForViewer({
      viewerId: 'user_maya',
      viewerAgeGroup: '18-30',
      targetId: 'user_sora',
      targetAgeGroup: '18-30',
      targetShowLastActive: true,
      isBlocked: true,
      isOnline: true,
      lastActiveAt: '2026-12-14T00:00:00.000Z',
    });
    assert.deepEqual(blocked, {
      profileId: 'user_sora',
      isOnline: false,
      lastActiveAt: null,
      showPresence: false,
    });

    const crossAge = sanitizePresenceForViewer({
      viewerId: 'user_maya',
      viewerAgeGroup: '18-30',
      targetId: 'user_leo',
      targetAgeGroup: '15-17',
      targetShowLastActive: true,
      isBlocked: true,
      isOnline: true,
      lastActiveAt: '2026-12-14T00:00:00.000Z',
    });
    assert.equal(crossAge.showPresence, false);
    assert.equal(crossAge.lastActiveAt, null);

    const optedOut = sanitizePresenceForViewer({
      viewerId: 'user_maya',
      viewerAgeGroup: '18-30',
      targetId: 'user_sora',
      targetAgeGroup: '18-30',
      targetShowLastActive: false,
      isBlocked: false,
      isOnline: true,
      lastActiveAt: '2026-12-14T00:00:00.000Z',
    });
    assert.equal(optedOut.showPresence, false);
    assert.equal(formatLastActiveLabel(optedOut, 'fr'), null);

    const visible = sanitizePresenceForViewer({
      viewerId: 'user_maya',
      viewerAgeGroup: '18-30',
      targetId: 'user_sora',
      targetAgeGroup: '18-30',
      targetShowLastActive: true,
      isBlocked: false,
      isOnline: false,
      lastActiveAt: '2026-12-14T00:45:00.000Z',
    });
    assert.equal(visible.showPresence, true);
    assert.equal(
      formatLastActiveLabel(visible, 'fr', new Date('2026-12-14T01:00:00.000Z')),
      'Actif il y a 15 min'
    );
  });

  it('filters conversations by all/unread/online and puts pinned conversations first', () => {
    const [maya, leo, sora] = DEMO_SEED_STATE.profiles;
    const rows = [
      {
        partner: leo,
        isAllowed: false,
        isPinned: true,
        isOnline: false,
        unreadCount: 0,
        lastMessage: DEMO_SEED_STATE.directMessages[3],
      },
      {
        partner: sora,
        isAllowed: true,
        isPinned: false,
        isOnline: true,
        unreadCount: 2,
        lastMessage: DEMO_SEED_STATE.directMessages[2],
      },
      {
        partner: maya,
        isAllowed: true,
        isPinned: false,
        isOnline: false,
        unreadCount: 0,
        lastMessage: null,
      },
    ];

    const allSorted = filterAndSortConversations(rows, {
      searchQuery: '',
      filterTab: 'all',
      locale: 'fr',
    });
    assert.equal(allSorted[0].partner.id, leo.id); // Pinned comes first

    const unreadOnly = filterAndSortConversations(rows, {
      searchQuery: '',
      filterTab: 'unread',
      locale: 'fr',
    });
    assert.deepEqual(unreadOnly.map((r) => r.partner.id), [sora.id]);

    const onlineOnly = filterAndSortConversations(rows, {
      searchQuery: '',
      filterTab: 'online',
      locale: 'fr',
    });
    assert.deepEqual(onlineOnly.map((r) => r.partner.id), [sora.id]);
  });

  it('groups messages with date dividers and computes sent/delivered/read states', () => {
    const now = new Date('2026-12-14T12:00:00.000Z');
    const timeline = groupMessagesWithDateSeparators(
      [
        {
          id: 'm1',
          threadId: 'a__b',
          senderId: 'user_maya',
          recipientId: 'user_sora',
          body: 'Hier',
          createdAt: '2026-12-13T10:00:00.000Z',
          read: true,
          readAt: '2026-12-13T10:05:00.000Z',
          status: 'active',
        },
        {
          id: 'm2',
          threadId: 'a__b',
          senderId: 'user_maya',
          recipientId: 'user_sora',
          body: 'Aujourd’hui',
          createdAt: '2026-12-14T09:00:00.000Z',
          read: false,
          status: 'active',
        },
      ],
      'fr',
      now
    );

    assert.equal(timeline.length, 4);
    assert.deepEqual(timeline[0], { type: 'date', key: 'sep_2026-12-13', label: 'Hier' });
    assert.deepEqual(timeline[2], { type: 'date', key: 'sep_2026-12-14', label: 'Aujourd’hui' });
    assert.equal(getMessageDeliveryState((timeline[1] as { type: 'message'; message: any }).message, false), 'read');
    assert.equal(getMessageDeliveryState((timeline[3] as { type: 'message'; message: any }).message, true), 'delivered');
    assert.equal(getMessageDeliveryState((timeline[3] as { type: 'message'; message: any }).message, false), 'sent');
  });

  it('supports replies, forwarding, editing, pinning, and VIBE post attachments in storeState', () => {
    const sora = DEMO_SEED_STATE.profiles.find((p) => p.id === 'user_sora')!;
    const post = DEMO_SEED_STATE.posts[0];
    const comm = DEMO_SEED_STATE.communities.find((c) => c.id === post.communityId);
    const postAttachment = buildPostAttachment(post, sora, comm, 'fr');
    assert.equal(postAttachment.kind, 'post');

    const replyPreview = buildReplyPreview(DEMO_SEED_STATE.directMessages[0], 'Sora', 'fr');
    const forwardMeta = buildForwardMeta(DEMO_SEED_STATE.directMessages[0], 'Sora');

    let state = sendDirectMessageState(
      DEMO_SEED_STATE,
      'user_sora',
      'Voici le post partagé',
      1700000000000,
      'dm_rich_1',
      postAttachment,
      { replyTo: replyPreview, forwardedFrom: forwardMeta }
    );

    const created = state.directMessages.find((m) => m.id === 'dm_rich_1')!;
    assert.equal(created.replyTo?.messageId, 'dm_1');
    assert.equal(created.forwardedFrom?.originalSenderName, 'Sora');
    assert.equal(created.attachment?.kind, 'post');
    assert.equal(canEditDirectMessage(created, 'user_maya'), true);
    assert.equal(canEditDirectMessage(created, 'user_sora'), false);

    // Reject unsafe edited body containing email
    assert.equal(validateEditedMessageBody('Contacte moi sur test@mail.com').ok, false);

    state = editDirectMessageState(state, 'dm_rich_1', 'Voici le post mis à jour', 1700000010000);
    const edited = state.directMessages.find((m) => m.id === 'dm_rich_1')!;
    assert.equal(edited.body, 'Voici le post mis à jour');
    assert.ok(edited.editedAt);

    state = togglePinDirectMessageState(state, 'dm_rich_1');
    assert.equal(state.directMessages.find((m) => m.id === 'dm_rich_1')?.pinnedInThread, true);

    state = togglePinConversationState(state, 'user_sora');
    assert.deepEqual(state.pinnedConversations?.[state.currentUserId], ['user_sora']);

    state = markDmDeliveredState(state, 'user_sora', '2026-12-14T01:00:00.000Z');
    state = markThreadReadState(state, 'user_sora', '2026-12-14T01:02:00.000Z');
    assert.equal(state.directMessages.find((m) => m.id === 'dm_3')?.read, true);
    assert.equal(state.directMessages.find((m) => m.id === 'dm_3')?.readAt, '2026-12-14T01:02:00.000Z');
  });
});
