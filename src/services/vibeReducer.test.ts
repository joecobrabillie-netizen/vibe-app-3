import { expect, test } from 'vitest';
import { DEMO_SEED_STATE } from '../data/demoSeed';
import { vibeReducer } from './vibeReducer';

const TEST_TIME = Date.UTC(2026, 11, 8, 14, 0, 0);

test('vibeReducer handles profile switching and demo reset', () => {
  const switched = vibeReducer(DEMO_SEED_STATE, {
    type: 'SWITCH_PROFILE',
    profileId: 'user_leo',
  });
  expect(switched.currentUserId).toBe('user_leo');

  const reset = vibeReducer(switched, { type: 'RESET_DEMO' });
  expect(reset).toEqual(DEMO_SEED_STATE);
});

test('vibeReducer handles quest join, completion, and creation', () => {
  const joined = vibeReducer(DEMO_SEED_STATE, {
    type: 'JOIN_QUEST',
    questId: 'quest_weekly_1',
  });
  expect(joined.questProgress.user_maya?.quest_weekly_1).toBe('joined');

  const baseXp = joined.profiles.find((p) => p.id === 'user_maya')!.xp;
  const completed = vibeReducer(joined, {
    type: 'COMPLETE_QUEST',
    questId: 'quest_weekly_1',
    timestamp: TEST_TIME,
  });
  expect(completed.questProgress.user_maya?.quest_weekly_1).toBe('completed');
  expect(completed.profiles.find((p) => p.id === 'user_maya')?.xp).toBe(baseXp + 25);
  expect(completed.notifications.length).toBe(DEMO_SEED_STATE.notifications.length + 1);

  const hydrated = vibeReducer(completed, {
    type: 'HYDRATE_PROGRESSION_STATE',
    profileId: 'user_maya',
    completedQuestIds: ['quest_weekly_1'],
    totalXp: 530,
    peerXpByProfileId: { user_maya: 530, user_leo: 240, user_sora: 1240 },
  });
  expect(hydrated.profiles.find((p) => p.id === 'user_maya')?.xp).toBe(530);
  expect(hydrated.profiles.find((p) => p.id === 'user_leo')?.xp).toBe(240);

  const created = vibeReducer(hydrated, {
    type: 'CREATE_QUEST',
    input: {
      title: 'Lire 20 pages au soleil',
      description: 'Prendre un livre papier dehors',
      scope: 'daily',
      difficulty: 'easy',
      category: 'Culture',
    },
  });
  expect(created.quests.length).toBe(DEMO_SEED_STATE.quests.length + 1);
  expect(created.quests[0].title).toBe('Lire 20 pages au soleil');
  expect(created.quests[0].xpReward).toBe(5);
  expect(created.questProgress.user_maya?.[created.quests[0].id]).toBe('joined');
});

test('vibeReducer handles community membership toggle, post creation, and comment creation', () => {
  const comm = DEMO_SEED_STATE.communities.find((c) => c.id === 'comm_code')!;
  const joinedComm = vibeReducer(DEMO_SEED_STATE, {
    type: 'TOGGLE_COMMUNITY',
    communityId: 'comm_code',
  });
  expect(joinedComm.profiles.find((p) => p.id === 'user_maya')?.joinedCommunityIds).toContain(
    'comm_code'
  );
  expect(joinedComm.communities.find((c) => c.id === 'comm_code')?.memberCount).toBe(
    comm.memberCount + 1
  );

  const leftComm = vibeReducer(joinedComm, {
    type: 'TOGGLE_COMMUNITY',
    communityId: 'comm_code',
  });
  expect(leftComm.communities.find((c) => c.id === 'comm_code')?.memberCount).toBe(
    comm.memberCount
  );

  const posted = vibeReducer(leftComm, {
    type: 'CREATE_POST',
    body: 'Nouvelle compo lo-fi en cours',
    communityId: 'comm_synth',
    sensitivity: 'standard',
    timestamp: TEST_TIME,
  });
  expect(posted.posts.length).toBe(DEMO_SEED_STATE.posts.length + 1);
  expect(posted.posts[0].content).toBe('Nouvelle compo lo-fi en cours');

  const commented = vibeReducer(posted, {
    type: 'ADD_COMMENT',
    targetId: posted.posts[0].id,
    targetType: 'post',
    body: 'Hâte d’écouter le rendu final !',
    timestamp: TEST_TIME + 1000,
  });
  expect(commented.comments.length).toBe(DEMO_SEED_STATE.comments.length + 1);
});

test('vibeReducer merges post and discussion reactions under REACT_TO_TARGET', () => {
  const basePostSpark = DEMO_SEED_STATE.posts.find((p) => p.id === 'post_1')!.reactions.spark;
  const afterPostReact = vibeReducer(DEMO_SEED_STATE, {
    type: 'REACT_TO_TARGET',
    targetType: 'post',
    targetId: 'post_1',
    kind: 'spark',
  });
  expect(afterPostReact.reactions.user_maya?.post_1).toBe('spark');
  expect(afterPostReact.posts.find((p) => p.id === 'post_1')?.reactions.spark).toBe(
    basePostSpark + 1
  );

  const baseDiscFire = DEMO_SEED_STATE.discussions.find((d) => d.id === 'disc_1')!.reactions.fire;
  const afterDiscReact = vibeReducer(afterPostReact, {
    type: 'REACT_TO_TARGET',
    targetType: 'discussion',
    targetId: 'disc_1',
    kind: 'fire',
  });
  expect(afterDiscReact.reactions.user_maya?.disc_1).toBe('fire');
  expect(afterDiscReact.discussions.find((d) => d.id === 'disc_1')?.reactions.fire).toBe(
    baseDiscFire + 1
  );
});

test('vibeReducer handles poll voting and discussion creation', () => {
  const baseOpt = DEMO_SEED_STATE.polls[0].options.find((o) => o.id === 'opt_1')!.votes;
  const voted = vibeReducer(DEMO_SEED_STATE, {
    type: 'VOTE_POLL',
    pollId: 'poll_qotd',
    optionId: 'opt_1',
  });
  expect(voted.pollVotes.user_maya?.poll_qotd).toBe('opt_1');
  expect(voted.polls[0].options.find((o) => o.id === 'opt_1')?.votes).toBe(baseOpt + 1);

  const discussed = vibeReducer(voted, {
    type: 'CREATE_DISCUSSION',
    title: 'Ateliers photo ce week-end',
    prompt: 'Quels thèmes argentiques voulez-vous tester ?',
    sensitivity: 'standard',
    timestamp: TEST_TIME,
  });
  expect(discussed.discussions.length).toBe(DEMO_SEED_STATE.discussions.length + 1);
  expect(discussed.discussions[0].title).toBe('Ateliers photo ce week-end');
});

test('vibeReducer handles interests, DM policy, user blocking/unblocking, and notifications', () => {
  const toggledInterest = vibeReducer(DEMO_SEED_STATE, {
    type: 'TOGGLE_INTEREST',
    interestId: 'int_tech',
  });
  expect(toggledInterest.profiles.find((p) => p.id === 'user_maya')?.interests).toContain(
    'int_tech'
  );

  const dmUpdated = vibeReducer(toggledInterest, {
    type: 'UPDATE_DM_POLICY',
    policy: 'community_members',
  });
  expect(dmUpdated.profiles.find((p) => p.id === 'user_maya')?.dmPolicy).toBe(
    'community_members'
  );

  // Minor cannot switch away from restricted_minor
  const leo = vibeReducer(dmUpdated, { type: 'SWITCH_PROFILE', profileId: 'user_leo' });
  const leoDmAttempt = vibeReducer(leo, {
    type: 'UPDATE_DM_POLICY',
    policy: 'community_members',
  });
  expect(leoDmAttempt.profiles.find((p) => p.id === 'user_leo')?.dmPolicy).toBe(
    'restricted_minor'
  );

  const blocked = vibeReducer(DEMO_SEED_STATE, {
    type: 'BLOCK_USER',
    targetUserId: 'user_leo',
  });
  expect(blocked.profiles.find((p) => p.id === 'user_maya')?.blockedUserIds).toContain('user_leo');

  const unblocked = vibeReducer(blocked, {
    type: 'UNBLOCK_USER',
    targetUserId: 'user_leo',
  });
  expect(unblocked.profiles.find((p) => p.id === 'user_maya')?.blockedUserIds).not.toContain(
    'user_leo'
  );

  const readNotifs = vibeReducer(unblocked, { type: 'MARK_NOTIFICATIONS_READ' });
  expect(readNotifs.notifications.every((n) => n.read)).toBe(true);
});

test('vibeReducer handles report submission and admin moderation actions', () => {
  const reported = vibeReducer(DEMO_SEED_STATE, {
    type: 'SUBMIT_REPORT',
    input: {
      targetId: 'post_3',
      targetType: 'post',
      targetAuthorId: 'user_leo',
      targetExcerpt: 'Extrait signalé',
      reason: 'spam',
      details: 'Doublon',
    },
    timestamp: TEST_TIME,
  });
  expect(reported.reports.length).toBe(DEMO_SEED_STATE.reports.length + 1);
  const newReportId = reported.reports[0].id;

  const asAdmin = vibeReducer(reported, { type: 'SWITCH_PROFILE', profileId: 'user_sora' });
  const hidden = vibeReducer(asAdmin, {
    type: 'RESOLVE_REPORT_HIDE',
    reportId: newReportId,
    timestamp: TEST_TIME + 100,
  });
  expect(hidden.posts.find((p) => p.id === 'post_3')?.status).toBe('hidden');
  expect(hidden.reports.find((r) => r.id === newReportId)?.status).toBe('resolved_hidden');

  const restored = vibeReducer(hidden, {
    type: 'RESTORE_CONTENT',
    targetType: 'post',
    targetId: 'post_3',
    timestamp: TEST_TIME + 200,
  });
  expect(restored.posts.find((p) => p.id === 'post_3')?.status).toBe('active');

  const dismissed = vibeReducer(restored, {
    type: 'DISMISS_REPORT',
    reportId: 'rep_1',
    timestamp: TEST_TIME + 300,
  });
  expect(dismissed.reports.find((r) => r.id === 'rep_1')?.status).toBe('dismissed');

  const suspended = vibeReducer(dismissed, {
    type: 'TOGGLE_USER_SUSPENSION',
    userId: 'user_leo',
    timestamp: TEST_TIME + 400,
  });
  expect(suspended.profiles.find((p) => p.id === 'user_leo')?.isSuspended).toBe(true);

  const archived = vibeReducer(suspended, {
    type: 'TOGGLE_ARCHIVE_QUEST',
    questId: 'quest_daily_1',
    timestamp: TEST_TIME + 500,
  });
  expect(archived.quests.find((q) => q.id === 'quest_daily_1')?.isArchived).toBe(true);
});

test('vibeReducer registers new profiles and applies minor protection automatically for ages 15-17', () => {
  const minorRegistered = vibeReducer(DEMO_SEED_STATE, {
    type: 'REGISTER_PROFILE',
    input: {
      id: 'user_nina',
      displayName: 'Nina',
      username: '@Nina.Art',
      birthDate: '2010-04-12',
      city: 'Nantes',
      interests: ['int_design', 'int_photo'],
    },
    timestamp: TEST_TIME,
  });

  expect(minorRegistered.currentUserId).toBe('user_nina');
  const nina = minorRegistered.profiles.find((p) => p.id === 'user_nina');
  expect(nina).toBeDefined();
  expect(nina?.username).toBe('nina.art');
  expect(nina?.dmPolicy).toBe('restricted_minor');
  expect(nina?.xp).toBe(50);

  const adultRegistered = vibeReducer(minorRegistered, {
    type: 'REGISTER_PROFILE',
    input: {
      id: 'user_sam',
      displayName: 'Sam',
      username: 'sam.sound',
      birthDate: '2001-09-03',
      city: 'Bruxelles',
      interests: ['int_music'],
    },
    timestamp: TEST_TIME + 1000,
  });

  expect(adultRegistered.currentUserId).toBe('user_sam');
  const sam = adultRegistered.profiles.find((p) => p.id === 'user_sam');
  expect(sam?.dmPolicy).toBe('mutuals_only');
});

