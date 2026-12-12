import { expect, test } from 'vitest';
import { DEMO_SEED_STATE } from '../data/demoSeed';
import { TRANSLATIONS } from '../i18n/translations';
import {
  addCommentState,
  completeQuestState,
  createDiscussionState,
  createPostState,
  createQuestState,
  deleteDirectMessageState,
  dismissReportState,
  joinQuestState,
  markThreadReadState,
  migrateOrValidateDemoState,
  reactToDiscussionState,
  reactToPostState,
  resolveReportHideState,
  restoreContentState,
  sendDirectMessageState,
  switchDemoProfileState,
  toggleArchiveQuestState,
  toggleUserSuspensionState,
  votePollState,
  votePostPollState,
} from './storeState';

test('two profiles reacting to the same post keep separate reactions and accurate aggregate counts', () => {
  const initialPost = DEMO_SEED_STATE.posts.find((p) => p.id === 'post_1')!;
  const initialSpark = initialPost.reactions.spark;
  const initialFire = initialPost.reactions.fire;

  // Maya reacts with 'spark' to post_1
  let state = reactToPostState(DEMO_SEED_STATE, 'post_1', 'spark');
  expect(state.reactions.user_maya?.post_1).toBe('spark');
  expect(state.reactions.user_leo?.post_1).toBeUndefined();
  expect(state.posts.find((p) => p.id === 'post_1')?.reactions.spark).toBe(initialSpark + 1);

  // Switch to Léo and react with 'fire' to the same post_1
  state = switchDemoProfileState(state, 'user_leo');
  state = reactToPostState(state, 'post_1', 'fire');

  expect(state.reactions.user_maya?.post_1).toBe('spark');
  expect(state.reactions.user_leo?.post_1).toBe('fire');
  const postAfterBoth = state.posts.find((p) => p.id === 'post_1')!;
  expect(postAfterBoth.reactions.spark).toBe(initialSpark + 1);
  expect(postAfterBoth.reactions.fire).toBe(initialFire + 1);

  // Léo switches from 'fire' to 'spark' -> fire returns to initial, spark increments by 2 total
  state = reactToPostState(state, 'post_1', 'spark');
  expect(state.reactions.user_leo?.post_1).toBe('spark');
  expect(state.reactions.user_maya?.post_1).toBe('spark');
  const postAfterLeoSwitch = state.posts.find((p) => p.id === 'post_1')!;
  expect(postAfterLeoSwitch.reactions.fire).toBe(initialFire);
  expect(postAfterLeoSwitch.reactions.spark).toBe(initialSpark + 2);

  // Switch back to Maya and toggle off 'spark' -> Maya's reaction removed, Léo keeps 'spark'
  state = switchDemoProfileState(state, 'user_maya');
  state = reactToPostState(state, 'post_1', 'spark');
  expect(state.reactions.user_maya?.post_1).toBeUndefined();
  expect(state.reactions.user_leo?.post_1).toBe('spark');
  expect(state.posts.find((p) => p.id === 'post_1')?.reactions.spark).toBe(initialSpark + 1);
});

test('two profiles reacting to the same discussion keep separate reactions and accurate counts', () => {
  const baseSpark = DEMO_SEED_STATE.discussions.find((d) => d.id === 'disc_1')!.reactions.spark;

  let state = reactToDiscussionState(DEMO_SEED_STATE, 'disc_1', 'spark');
  state = switchDemoProfileState(state, 'user_leo');
  state = reactToDiscussionState(state, 'disc_1', 'spark');

  expect(state.reactions.user_maya?.disc_1).toBe('spark');
  expect(state.reactions.user_leo?.disc_1).toBe('spark');
  expect(state.discussions.find((d) => d.id === 'disc_1')?.reactions.spark).toBe(baseSpark + 2);
});

test('per-user quest progress is isolated across demo profile switches', () => {
  const initialParticipants = DEMO_SEED_STATE.quests.find(
    (q) => q.id === 'quest_weekly_1'
  )!.participantsCount;

  // Maya joins and completes quest_weekly_1
  let state = joinQuestState(DEMO_SEED_STATE, 'quest_weekly_1');
  expect(state.questProgress.user_maya?.quest_weekly_1).toBe('joined');
  expect(state.questProgress.user_leo?.quest_weekly_1).toBeUndefined();

  state = completeQuestState(state, 'quest_weekly_1', 1000);
  expect(state.questProgress.user_maya?.quest_weekly_1).toBe('completed');
  expect(
    state.quests.find((q) => q.id === 'quest_weekly_1')?.participantsCount
  ).toBe(initialParticipants + 1);

  // Switch to Léo: quest_weekly_1 is still open for Léo
  state = switchDemoProfileState(state, 'user_leo');
  expect(state.questProgress.user_leo?.quest_weekly_1).toBeUndefined();
  state = joinQuestState(state, 'quest_weekly_1');
  expect(state.questProgress.user_leo?.quest_weekly_1).toBe('joined');
  expect(state.questProgress.user_maya?.quest_weekly_1).toBe('completed');
  expect(
    state.quests.find((q) => q.id === 'quest_weekly_1')?.participantsCount
  ).toBe(initialParticipants + 2);
});

test('per-user poll votes remain isolated, enforce single-vote lock, and block closed polls', () => {
  const baseOpt1 = DEMO_SEED_STATE.polls[0].options.find((o) => o.id === 'opt_1')!.votes;
  const baseOpt2 = DEMO_SEED_STATE.polls[0].options.find((o) => o.id === 'opt_2')!.votes;

  let state = votePollState(DEMO_SEED_STATE, 'poll_qotd', 'opt_1');
  // Maya attempting to vote again for opt_2 is blocked
  const afterMayaRevote = votePollState(state, 'poll_qotd', 'opt_2');
  expect(afterMayaRevote).toBe(state);

  state = switchDemoProfileState(state, 'user_leo');
  state = votePollState(state, 'poll_qotd', 'opt_2');

  expect(state.pollVotes.user_maya?.poll_qotd).toBe('opt_1');
  expect(state.pollVotes.user_leo?.poll_qotd).toBe('opt_2');

  const poll = state.polls.find((p) => p.id === 'poll_qotd')!;
  expect(poll.options.find((o) => o.id === 'opt_1')?.votes).toBe(baseOpt1 + 1);
  expect(poll.options.find((o) => o.id === 'opt_2')?.votes).toBe(baseOpt2 + 1);
  expect(poll.totalParticipants).toBe(baseOpt1 + baseOpt2 + 214 + 2);

  // Voting on a closed poll is ignored
  const closedAttempt = votePollState(state, 'poll_closed_1', 'opt_c1');
  expect(closedAttempt).toBe(state);
});

test('localStorage migration resets legacy v1/v2/v3 or malformed data back to clean seed', () => {
  // Legacy v1 format missing per-user maps and containing userStatus/userReacted
  const legacyPayload = JSON.stringify({
    currentUserId: 'user_maya',
    profiles: DEMO_SEED_STATE.profiles,
    posts: [{ ...DEMO_SEED_STATE.posts[0], userReacted: 'spark' }],
    quests: [{ ...DEMO_SEED_STATE.quests[0], userStatus: 'joined' }],
    polls: DEMO_SEED_STATE.polls,
    discussions: DEMO_SEED_STATE.discussions,
  });

  // Legacy v2 format missing birthDate / postTimestamps
  const legacyV2Payload = JSON.stringify({
    ...DEMO_SEED_STATE,
    schemaVersion: 2,
    profiles: DEMO_SEED_STATE.profiles.map((p) => ({ ...p, age: 21, ageGroup: '18-30' })),
  });

  // Legacy v3 format missing dailyPostXp
  const legacyV3Payload = JSON.stringify({
    ...DEMO_SEED_STATE,
    schemaVersion: 3,
  });

  // Legacy v4 format missing directMessages / schemaVersion 4
  const legacyV4Payload = JSON.stringify({
    ...DEMO_SEED_STATE,
    schemaVersion: 4,
  });

  expect(migrateOrValidateDemoState(legacyPayload)).toEqual(DEMO_SEED_STATE);
  expect(migrateOrValidateDemoState(legacyV2Payload)).toEqual(DEMO_SEED_STATE);
  expect(migrateOrValidateDemoState(legacyV3Payload)).toEqual(DEMO_SEED_STATE);
  expect(migrateOrValidateDemoState(legacyV4Payload)).toEqual(DEMO_SEED_STATE);
  expect(migrateOrValidateDemoState('{not-valid-json')).toEqual(DEMO_SEED_STATE);
  expect(migrateOrValidateDemoState(null)).toEqual(DEMO_SEED_STATE);

  // Valid v5 state is preserved
  const validUpdated = reactToPostState(DEMO_SEED_STATE, 'post_1', 'clap');
  const restored = migrateOrValidateDemoState(JSON.stringify(validUpdated));
  expect(restored.reactions.user_maya?.post_1).toBe('clap');
});

test('resolveReportHideState handles posts, discussions, comments, polls, users, and skips missing targets', () => {
  const adminState = {
    ...DEMO_SEED_STATE,
    currentUserId: 'user_sora',
    reports: [
      {
        id: 'rep_missing',
        reporterId: 'user_maya',
        targetId: 'non_existent',
        targetType: 'post' as const,
        targetAuthorId: 'user_leo',
        targetExcerpt: 'Missing',
        reason: 'spam' as const,
        details: '',
        createdAt: new Date(TEST_NOW - 60_000).toISOString(),
        status: 'pending' as const,
      },
      {
        id: 'rep_comment',
        reporterId: 'user_maya',
        targetId: 'comm_1',
        targetType: 'comment' as const,
        targetAuthorId: 'user_sora',
        targetExcerpt: 'Comment',
        reason: 'harassment' as const,
        details: '',
        createdAt: new Date(TEST_NOW - 60_000).toISOString(),
        status: 'pending' as const,
      },
      {
        id: 'rep_poll',
        reporterId: 'user_maya',
        targetId: 'poll_2',
        targetType: 'poll' as const,
        targetAuthorId: 'user_sora',
        targetExcerpt: 'Poll',
        reason: 'misinformation' as const,
        details: '',
        createdAt: new Date(TEST_NOW - 60_000).toISOString(),
        status: 'pending' as const,
      },
      {
        id: 'rep_user',
        reporterId: 'user_maya',
        targetId: 'user_leo',
        targetType: 'user' as const,
        targetAuthorId: 'user_leo',
        targetExcerpt: 'User',
        reason: 'unsafe_minor' as const,
        details: '',
        createdAt: new Date(TEST_NOW - 60_000).toISOString(),
        status: 'pending' as const,
      },
    ],
  };

  // Missing target must NOT mark report as resolved_hidden
  const afterMissing = resolveReportHideState(adminState, 'rep_missing', 100);
  expect(afterMissing).toBe(adminState);
  expect(afterMissing.reports.find((r) => r.id === 'rep_missing')?.status).toBe('pending');

  // Comment target -> status 'deleted' and report 'resolved_hidden'
  const afterComment = resolveReportHideState(adminState, 'rep_comment', 101);
  expect(afterComment.comments.find((c) => c.id === 'comm_1')?.status).toBe('deleted');
  expect(afterComment.reports.find((r) => r.id === 'rep_comment')?.status).toBe('resolved_hidden');

  // Poll target -> status 'hidden' and report 'resolved_hidden'
  const afterPoll = resolveReportHideState(afterComment, 'rep_poll', 102);
  expect(afterPoll.polls.find((p) => p.id === 'poll_2')?.status).toBe('hidden');
  expect(afterPoll.reports.find((r) => r.id === 'rep_poll')?.status).toBe('resolved_hidden');

  // User target -> isSuspended true and report 'resolved_hidden'
  const afterUser = resolveReportHideState(afterPoll, 'rep_user', 103);
  expect(afterUser.profiles.find((p) => p.id === 'user_leo')?.isSuspended).toBe(true);
  expect(afterUser.reports.find((r) => r.id === 'rep_user')?.status).toBe('resolved_hidden');
});

test('moderation actions enforce role checks and emit i18n FR/EN audit logs', () => {
  const modProfile = {
    ...DEMO_SEED_STATE.profiles[0],
    id: 'user_mod',
    username: 'mod.user',
    role: 'moderator' as const,
  };
  const otherModProfile = {
    ...DEMO_SEED_STATE.profiles[0],
    id: 'user_mod_2',
    username: 'mod.two',
    role: 'moderator' as const,
  };

  const baseState = {
    ...DEMO_SEED_STATE,
    profiles: [...DEMO_SEED_STATE.profiles, modProfile, otherModProfile],
  };

  // Member ('user_maya') is ignored on every moderation action
  expect(dismissReportState(baseState, 'rep_1', 200)).toBe(baseState);
  expect(toggleUserSuspensionState(baseState, 'user_leo', 201)).toBe(baseState);
  expect(toggleArchiveQuestState(baseState, 'quest_daily_1', 202)).toBe(baseState);
  expect(
    restoreContentState(
      {
        ...baseState,
        posts: baseState.posts.map((p) => (p.id === 'post_1' ? { ...p, status: 'hidden' } : p)),
      },
      'post',
      'post_1',
      203
    ).posts.find((p) => p.id === 'post_1')?.status
  ).toBe('hidden');

  // Moderator cannot suspend another moderator or admin, but can dismiss a report with i18n log
  const asMod = switchDemoProfileState(baseState, 'user_mod');
  expect(toggleUserSuspensionState(asMod, 'user_mod_2', 204)).toBe(asMod);
  expect(toggleUserSuspensionState(asMod, 'user_sora', 205)).toBe(asMod);

  const afterDismiss = dismissReportState(asMod, 'rep_1', 206);
  expect(afterDismiss.reports.find((r) => r.id === 'rep_1')?.status).toBe('dismissed');
  expect(afterDismiss.moderationLogs[0].reason).toEqual({
    fr: TRANSLATIONS.fr.admin.logReasons.dismissed,
    en: TRANSLATIONS.en.admin.logReasons.dismissed,
  });

  // Admin can suspend a moderator (with FR/EN log) and cannot suspend another admin
  const asAdmin = switchDemoProfileState(baseState, 'user_sora');
  const afterSuspendMod = toggleUserSuspensionState(asAdmin, 'user_mod', 207);
  expect(afterSuspendMod.profiles.find((p) => p.id === 'user_mod')?.isSuspended).toBe(true);
  expect(afterSuspendMod.moderationLogs[0].reason).toEqual({
    fr: TRANSLATIONS.fr.admin.logReasons.suspended,
    en: TRANSLATIONS.en.admin.logReasons.suspended,
  });
  expect(toggleUserSuspensionState(asAdmin, 'user_sora', 208)).toBe(asAdmin);
});

const TEST_NOW = Date.UTC(2026, 11, 8, 12, 0, 0);

test('minor users are forced to standard sensitivity on posts and discussions', () => {
  const asLeo = switchDemoProfileState(DEMO_SEED_STATE, 'user_leo');

  const afterLeoPost = createPostState(
    asLeo,
    'Premier post de musique chill ce soir',
    'comm_lofi',
    'mature_18_plus',
    TEST_NOW
  );
  expect(afterLeoPost.posts.length).toBe(DEMO_SEED_STATE.posts.length + 1);
  expect(afterLeoPost.posts[0].sensitivity).toBe('standard');

  const afterLeoDisc = createDiscussionState(
    afterLeoPost,
    'Sujet créatif pour les jeunes',
    'Comment garder du temps hors écran ?',
    'mature_18_plus',
    TEST_NOW + 100
  );
  expect(afterLeoDisc.discussions.length).toBe(DEMO_SEED_STATE.discussions.length + 1);
  expect(afterLeoDisc.discussions[0].sensitivity).toBe('standard');

  // Adult user Maya can create mature_18_plus posts and discussions
  const afterAdultPost = createPostState(
    DEMO_SEED_STATE,
    'Retour adulte sur le festival nocturne',
    'comm_lofi',
    'mature_18_plus',
    TEST_NOW + 200
  );
  expect(afterAdultPost.posts[0].sensitivity).toBe('mature_18_plus');
});

test('post, comment, and discussion creation reject emails, phones, and links', () => {
  const badPostState = createPostState(
    DEMO_SEED_STATE,
    'Écris-moi sur maya@example.com pour le plan',
    'comm_lofi',
    'standard',
    TEST_NOW
  );
  expect(badPostState).toBe(DEMO_SEED_STATE);
  expect(badPostState.posts.length).toBe(DEMO_SEED_STATE.posts.length);

  const badCommentState = addCommentState(
    DEMO_SEED_STATE,
    'post_1',
    'post',
    'Rejoins https://scam.example.org vite',
    TEST_NOW + 100
  );
  expect(badCommentState).toBe(DEMO_SEED_STATE);
  expect(badCommentState.comments.length).toBe(DEMO_SEED_STATE.comments.length);

  const badDiscState = createDiscussionState(
    DEMO_SEED_STATE,
    'Mon numéro 06 12 34 56 78',
    'Appelez-moi ce soir',
    'standard',
    TEST_NOW + 200
  );
  expect(badDiscState).toBe(DEMO_SEED_STATE);
  expect(badDiscState.discussions.length).toBe(DEMO_SEED_STATE.discussions.length);
});

test('post creation rate limits each user to 5 posts per minute', () => {
  let state = DEMO_SEED_STATE;
  const baseTime = TEST_NOW;

  for (let i = 0; i < 5; i += 1) {
    const next = createPostState(
      state,
      `Message de test numéro ${i + 1} valide`,
      'comm_lofi',
      'standard',
      baseTime + i * 1000
    );
    expect(next.posts.length).toBe(state.posts.length + 1);
    state = next;
  }

  // 6th post within 60 seconds is blocked for Maya
  const sixth = createPostState(
    state,
    'Sixième message trop rapide dans la minute',
    'comm_lofi',
    'standard',
    baseTime + 10_000
  );
  expect(sixth).toBe(state);
  expect(sixth.posts.length).toBe(DEMO_SEED_STATE.posts.length + 5);

  // Another user (Léo) has an independent rate-limit bucket and can post
  const leoState = switchDemoProfileState(state, 'user_leo');
  const leoPost = createPostState(
    leoState,
    'Premier post de Léo sans blocage',
    'comm_lofi',
    'standard',
    baseTime + 10_500
  );
  expect(leoPost.posts.length).toBe(leoState.posts.length + 1);

  // After > 60 seconds from Maya's 1st post, Maya can post again
  const mayaRetry = createPostState(
    state,
    'Nouveau post après expiration de la fenêtre',
    'comm_lofi',
    'standard',
    baseTime + 61_000
  );
  expect(mayaRetry.posts.length).toBe(state.posts.length + 1);
});

test('post creation XP is capped at 100 XP per day per user and resets next day', () => {
  let state = DEMO_SEED_STATE;
  const startingXp = state.profiles.find((p) => p.id === 'user_maya')!.xp;

  // Space posts 2 minutes apart so rate limiting does not block the 5th/6th posts
  for (let i = 0; i < 4; i += 1) {
    state = createPostState(
      state,
      `Publication numéro ${i + 1} de la journée`,
      'comm_lofi',
      'standard',
      TEST_NOW + i * 120_000
    );
  }

  const afterFourPostsXp = state.profiles.find((p) => p.id === 'user_maya')!.xp;
  expect(afterFourPostsXp).toBe(startingXp + 100);
  expect(state.dailyPostXp.user_maya).toEqual({ date: '2026-12-08', xp: 100 });

  // 5th post on the same day succeeds, but awards 0 additional XP
  const afterFifthPost = createPostState(
    state,
    'Cinquième publication le même jour sans XP supplémentaire',
    'comm_lofi',
    'standard',
    TEST_NOW + 4 * 120_000
  );
  expect(afterFifthPost.posts.length).toBe(state.posts.length + 1);
  expect(afterFifthPost.profiles.find((p) => p.id === 'user_maya')!.xp).toBe(startingXp + 100);
  expect(afterFifthPost.dailyPostXp.user_maya).toEqual({ date: '2026-12-08', xp: 100 });

  // Another user (Léo) still earns XP on the same day
  const leoStartingXp = afterFifthPost.profiles.find((p) => p.id === 'user_leo')!.xp;
  const asLeo = switchDemoProfileState(afterFifthPost, 'user_leo');
  const afterLeoPost = createPostState(
    asLeo,
    'Post de Léo avec gain XP indépendant',
    'comm_lofi',
    'standard',
    TEST_NOW + 5 * 120_000
  );
  expect(afterLeoPost.profiles.find((p) => p.id === 'user_leo')!.xp).toBe(leoStartingXp + 25);

  // On the next UTC day, Maya's daily cap resets and grants +25 XP again
  const asMayaNextDay = switchDemoProfileState(afterLeoPost, 'user_maya');
  const nextDayTime = TEST_NOW + 24 * 3_600_000;
  const afterNextDayPost = createPostState(
    asMayaNextDay,
    'Nouvelle publication le lendemain matin',
    'comm_lofi',
    'standard',
    nextDayTime
  );
  expect(afterNextDayPost.profiles.find((p) => p.id === 'user_maya')!.xp).toBe(startingXp + 125);
  expect(afterNextDayPost.dailyPostXp.user_maya).toEqual({ date: '2026-12-09', xp: 25 });
});

test('user-created posts, comments, quests, and discussions store plain strings, ISO dates, and UUID IDs', () => {
  const afterPost = createPostState(
    DEMO_SEED_STATE,
    'Session acoustique au parc cet après-midi',
    'comm_synth',
    'standard',
    TEST_NOW
  );
  const createdPost = afterPost.posts[0];
  expect(createdPost.id).toMatch(/^post_[0-9a-f-]{36}$/i);
  expect(createdPost.content).toBe('Session acoustique au parc cet après-midi');
  expect(typeof createdPost.content).toBe('string');
  expect(createdPost.createdAt).toBe(new Date(TEST_NOW).toISOString());

  const afterComment = addCommentState(
    afterPost,
    createdPost.id,
    'post',
    'Super idée de session !',
    TEST_NOW + 5000
  );
  const createdComment = afterComment.comments[afterComment.comments.length - 1];
  expect(createdComment.id).toMatch(/^comm_[0-9a-f-]{36}$/i);
  expect(createdComment.body).toBe('Super idée de session !');
  expect(createdComment.createdAt).toBe(new Date(TEST_NOW + 5000).toISOString());

  const afterQuest = createQuestState(afterComment, {
    title: 'Dessiner un carnet de 3 pages',
    description: 'Prendre 20 minutes dehors pour dessiner sans écran',
    scope: 'daily',
    difficulty: 'easy',
    category: 'Design',
  });
  const createdQuest = afterQuest.quests[0];
  expect(createdQuest.id).toMatch(/^quest_[0-9a-f-]{36}$/i);
  expect(createdQuest.title).toBe('Dessiner un carnet de 3 pages');
  expect(createdQuest.description).toBe('Prendre 20 minutes dehors pour dessiner sans écran');

  const afterComplete = completeQuestState(afterQuest, createdQuest.id, TEST_NOW + 10_000);
  const createdNotif = afterComplete.notifications[0];
  expect(createdNotif.id).toMatch(/^notif_[0-9a-f-]{36}$/i);
  expect(createdNotif.createdAt).toBe(new Date(TEST_NOW + 10_000).toISOString());

  const afterDisc = createDiscussionState(
    afterComplete,
    'Meilleurs spots calme en ville',
    'Où aimez-vous lire ou coder sans bruit ?',
    'standard',
    TEST_NOW + 15_000
  );
  const createdDisc = afterDisc.discussions[0];
  expect(createdDisc.id).toMatch(/^disc_[0-9a-f-]{36}$/i);
  expect(createdDisc.title).toBe('Meilleurs spots calme en ville');
  expect(createdDisc.prompt).toBe('Où aimez-vous lire ou coder sans bruit ?');
  expect(createdDisc.createdAt).toBe(new Date(TEST_NOW + 15_000).toISOString());
});

test('direct messages enforce PII filtering, minor shield, read marking, and sender soft-delete', () => {
  // Maya sends valid DM to Sora
  const afterSend = sendDirectMessageState(
    DEMO_SEED_STATE,
    'user_sora',
    'Rendez-vous au studio à 18h !',
    TEST_NOW,
    'dm_custom_1'
  );
  expect(afterSend.directMessages.length).toBe(DEMO_SEED_STATE.directMessages.length + 1);
  const created = afterSend.directMessages[afterSend.directMessages.length - 1];
  expect(created.id).toBe('dm_custom_1');
  expect(created.threadId).toBe('user_maya__user_sora');
  expect(created.read).toBe(false);
  expect(created.status).toBe('active');

  // PII (email / link) is rejected
  const blockedPii = sendDirectMessageState(
    afterSend,
    'user_sora',
    'Écris-moi à maya@example.com',
    TEST_NOW + 100
  );
  expect(blockedPii).toBe(afterSend);

  // Marking Sora's thread read marks dm_3 (from Sora -> Maya) as read, leaving Léo's unread
  const afterRead = markThreadReadState(afterSend, 'user_sora');
  expect(afterRead.directMessages.find((m) => m.id === 'dm_3')?.read).toBe(true);
  expect(afterRead.directMessages.find((m) => m.id === 'dm_4')?.read).toBe(false);

  // Sender can soft-delete own message, but cannot delete another user's message
  const afterSelfDelete = deleteDirectMessageState(afterRead, 'dm_custom_1');
  expect(afterSelfDelete.directMessages.find((m) => m.id === 'dm_custom_1')?.status).toBe(
    'deleted'
  );
  const afterForeignDeleteAttempt = deleteDirectMessageState(afterSelfDelete, 'dm_3');
  expect(afterForeignDeleteAttempt).toBe(afterSelfDelete);

  // Minor shield: Sora (not in Léo's friendIds) cannot DM minor Léo
  const asSora = switchDemoProfileState(afterSelfDelete, 'user_sora');
  const minorDmBlocked = sendDirectMessageState(
    asSora,
    'user_leo',
    'Salut Léo, ça va ?',
    TEST_NOW + 200
  );
  expect(minorDmBlocked).toBe(asSora);

  // Blocked user cannot send DM
  const withBlock = {
    ...DEMO_SEED_STATE,
    profiles: DEMO_SEED_STATE.profiles.map((p) =>
      p.id === 'user_sora' ? { ...p, blockedUserIds: ['user_maya'] } : p
    ),
  };
  expect(
    sendDirectMessageState(withBlock, 'user_sora', 'Hello', TEST_NOW + 300)
  ).toBe(withBlock);
});

test('createPostState supports optional attachments and votePostPollState tracks per-user votes', () => {
  const withAttachments = createPostState(
    DEMO_SEED_STATE,
    'Nouveau loop studio + sondage pour la communauté !',
    'comm_synth',
    'standard',
    TEST_NOW,
    'post_rich_1',
    {
      imageUrl: '/src/assets/images/vibe_post_studio_music_1796588027795.jpg',
      audioBpm: 108,
      audioLabel: 'Neon Tape 108',
      linkedQuestId: 'quest_weekly_1',
      linkedQuestXp: 120,
      pollOptions: [
        { id: 'opt_a', label: 'Version acoustique', votes: 0 },
        { id: 'opt_b', label: 'Remix synthwave', votes: 0 },
      ],
    }
  );

  const created = withAttachments.posts[0];
  expect(created.id).toBe('post_rich_1');
  expect(created.audioBpm).toBe(108);
  expect(created.audioLabel).toBe('Neon Tape 108');
  expect(created.linkedQuestId).toBe('quest_weekly_1');
  expect(created.linkedQuestXp).toBe(120);
  expect(created.pollOptions).toEqual([
    { id: 'opt_a', label: 'Version acoustique', votes: 0 },
    { id: 'opt_b', label: 'Remix synthwave', votes: 0 },
  ]);

  // Unsafe PII inside poll option or audio label is rejected
  const blockedPollPii = createPostState(
    withAttachments,
    'Post avec sondage invalide',
    'comm_synth',
    'standard',
    TEST_NOW + 500,
    'post_bad_poll',
    {
      pollOptions: [
        { id: 'opt_a', label: 'Contactez maya@example.com', votes: 0 },
        { id: 'opt_b', label: 'Option B', votes: 0 },
      ],
    }
  );
  expect(blockedPollPii).toBe(withAttachments);

  // Vote on post poll and switch vote
  const votedA = votePostPollState(withAttachments, 'post_rich_1', 'opt_a');
  expect(votedA.pollVotes.user_maya?.post_rich_1).toBe('opt_a');
  expect(votedA.posts[0].pollOptions?.[0].votes).toBe(1);
  expect(votedA.posts[0].pollOptions?.[1].votes).toBe(0);

  const switchedB = votePostPollState(votedA, 'post_rich_1', 'opt_b');
  expect(switchedB.pollVotes.user_maya?.post_rich_1).toBe('opt_b');
  expect(switchedB.posts[0].pollOptions?.[0].votes).toBe(0);
  expect(switchedB.posts[0].pollOptions?.[1].votes).toBe(1);
});



