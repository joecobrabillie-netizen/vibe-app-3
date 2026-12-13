import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeLeaderboardEntries,
  getPeriodStartDate,
  normalizeLeaderboardPeriod,
  normalizeLeaderboardScope,
  type LeaderboardUserRecord,
  type LeaderboardXpEventRecord,
} from './leaderboard.ts';

const NOW = new Date('2026-12-13T15:00:00.000Z');
const HOURS_AGO = (hours: number) => new Date(NOW.getTime() - hours * 3_600_000);
const DAYS_AGO = (days: number) => new Date(NOW.getTime() - days * 86_400_000);

const SAMPLE_USERS: LeaderboardUserRecord[] = [
  {
    uid: 'demo:user_maya',
    profileId: 'user_maya',
    username: 'maya.studio',
    displayName: 'Maya',
    avatarUrl: '/avatar_maya.jpg',
    communityIds: ['comm_synth', 'comm_visuals'],
  },
  {
    uid: 'demo:user_leo',
    profileId: 'user_leo',
    username: 'leo.skates',
    displayName: 'Léo',
    avatarUrl: '/avatar_leo.jpg',
    communityIds: ['comm_visuals', 'comm_code'],
  },
  {
    uid: 'demo:user_sora',
    profileId: 'user_sora',
    username: 'sora.mod',
    displayName: 'Sora',
    avatarUrl: '/avatar_sora.jpg',
    communityIds: ['comm_visuals', 'comm_synth', 'comm_code'],
  },
  {
    uid: 'seed:user_yanis',
    profileId: 'user_yanis',
    username: 'yanis.dev',
    displayName: 'Yanis',
    avatarUrl: '/avatar_yanis.jpg',
    communityIds: ['comm_code'],
  },
];

const SAMPLE_EVENTS: LeaderboardXpEventRecord[] = [
  // Sora has highest all-time XP (1,240) mostly earned 45 days ago, minimal today (10)
  { uid: 'demo:user_sora', xpAmount: 1090, createdAt: DAYS_AGO(45) },
  { uid: 'demo:user_sora', xpAmount: 110, createdAt: DAYS_AGO(14) },
  { uid: 'demo:user_sora', xpAmount: 30, createdAt: DAYS_AGO(3) },
  { uid: 'demo:user_sora', xpAmount: 10, createdAt: HOURS_AGO(2) },

  // Maya has 480 all-time XP, strong month (220), moderate today (15)
  { uid: 'demo:user_maya', xpAmount: 260, createdAt: DAYS_AGO(40) },
  { uid: 'demo:user_maya', xpAmount: 130, createdAt: DAYS_AGO(12) },
  { uid: 'demo:user_maya', xpAmount: 75, createdAt: DAYS_AGO(2) },
  { uid: 'demo:user_maya', xpAmount: 15, createdAt: HOURS_AGO(1) },

  // Léo has lowest all-time XP (240) but crushed today (85) and this week (155)
  { uid: 'demo:user_leo', xpAmount: 40, createdAt: DAYS_AGO(40) },
  { uid: 'demo:user_leo', xpAmount: 45, createdAt: DAYS_AGO(10) },
  { uid: 'demo:user_leo', xpAmount: 70, createdAt: DAYS_AGO(1) },
  { uid: 'demo:user_leo', xpAmount: 85, createdAt: HOURS_AGO(3) },

  // Yanis only in comm_code, high this month (500)
  { uid: 'seed:user_yanis', xpAmount: 1800, createdAt: DAYS_AGO(60) },
  { uid: 'seed:user_yanis', xpAmount: 500, createdAt: DAYS_AGO(10) },
  { uid: 'seed:user_yanis', xpAmount: 50, createdAt: DAYS_AGO(2) },
];

test('normalizers clamp unknown scope and period safely', () => {
  assert.equal(normalizeLeaderboardScope('friends'), 'friends');
  assert.equal(normalizeLeaderboardScope('community'), 'community');
  assert.equal(normalizeLeaderboardScope('invalid'), 'global');

  assert.equal(normalizeLeaderboardPeriod('today'), 'today');
  assert.equal(normalizeLeaderboardPeriod('month'), 'month');
  assert.equal(normalizeLeaderboardPeriod('bogus'), 'week');

  assert.equal(getPeriodStartDate('all', NOW), null);
  assert.equal(getPeriodStartDate('today', NOW)?.toISOString(), '2026-12-13T00:00:00.000Z');
});

test('periodic leaderboards rank strictly by XP earned in selected period, NOT total XP', () => {
  const todayResult = computeLeaderboardEntries({
    users: SAMPLE_USERS,
    xpEvents: SAMPLE_EVENTS,
    viewerUid: 'demo:user_maya',
    viewerFriendUids: ['demo:user_leo', 'demo:user_sora'],
    viewerCommunityIds: ['comm_synth', 'comm_visuals'],
    blockedUids: [],
    scope: 'friends',
    period: 'today',
    now: NOW,
  });

  // Today: Léo (85) > Maya (15) > Sora (10), even though Sora has 1240 total XP
  assert.deepEqual(
    todayResult.entries.map((e) => ({ id: e.profileId, periodXp: e.periodXp, totalXp: e.totalXp, rank: e.rank })),
    [
      { id: 'user_leo', periodXp: 85, totalXp: 240, rank: 1 },
      { id: 'user_maya', periodXp: 15, totalXp: 480, rank: 2 },
      { id: 'user_sora', periodXp: 10, totalXp: 1240, rank: 3 },
    ]
  );

  // Month: Maya (220) > Léo (200) > Sora (150)
  const monthResult = computeLeaderboardEntries({
    users: SAMPLE_USERS,
    xpEvents: SAMPLE_EVENTS,
    viewerUid: 'demo:user_maya',
    viewerFriendUids: ['demo:user_leo', 'demo:user_sora'],
    viewerCommunityIds: ['comm_synth', 'comm_visuals'],
    blockedUids: [],
    scope: 'friends',
    period: 'month',
    now: NOW,
  });
  assert.deepEqual(
    monthResult.entries.map((e) => ({ id: e.profileId, periodXp: e.periodXp })),
    [
      { id: 'user_maya', periodXp: 220 },
      { id: 'user_leo', periodXp: 200 },
      { id: 'user_sora', periodXp: 150 },
    ]
  );

  // All-time: Sora (1240) > Maya (480) > Léo (240)
  const allResult = computeLeaderboardEntries({
    users: SAMPLE_USERS,
    xpEvents: SAMPLE_EVENTS,
    viewerUid: 'demo:user_maya',
    viewerFriendUids: ['demo:user_leo', 'demo:user_sora'],
    viewerCommunityIds: ['comm_synth', 'comm_visuals'],
    blockedUids: [],
    scope: 'friends',
    period: 'all',
    now: NOW,
  });
  assert.deepEqual(
    allResult.entries.map((e) => ({ id: e.profileId, periodXp: e.periodXp, rankName: e.rankInfo.labelFr })),
    [
      { id: 'user_sora', periodXp: 1240, rankName: 'Argent' },
      { id: 'user_maya', periodXp: 480, rankName: 'Bronze' },
      { id: 'user_leo', periodXp: 240, rankName: 'Bronze' },
    ]
  );
});

test('community scope restricts to shared communities and supports filtering a specific community', () => {
  // Maya is in comm_synth + comm_visuals (Yanis is only in comm_code so excluded)
  const sharedAll = computeLeaderboardEntries({
    users: SAMPLE_USERS,
    xpEvents: SAMPLE_EVENTS,
    viewerUid: 'demo:user_maya',
    viewerFriendUids: [],
    viewerCommunityIds: ['comm_synth', 'comm_visuals'],
    blockedUids: [],
    scope: 'community',
    period: 'all',
    selectedCommunityId: 'all',
    now: NOW,
  });
  assert.deepEqual(
    sharedAll.entries.map((e) => e.profileId),
    ['user_sora', 'user_maya', 'user_leo']
  );

  // Specific community comm_synth: only Sora & Maya (Léo is not in comm_synth)
  const synthOnly = computeLeaderboardEntries({
    users: SAMPLE_USERS,
    xpEvents: SAMPLE_EVENTS,
    viewerUid: 'demo:user_maya',
    viewerFriendUids: [],
    viewerCommunityIds: ['comm_synth', 'comm_visuals'],
    blockedUids: [],
    scope: 'community',
    period: 'all',
    selectedCommunityId: 'comm_synth',
    now: NOW,
  });
  assert.deepEqual(
    synthOnly.entries.map((e) => e.profileId),
    ['user_sora', 'user_maya']
  );
});

test('blocked users and suspended accounts are excluded from leaderboards while preserving podium positions', () => {
  const globalResult = computeLeaderboardEntries({
    users: SAMPLE_USERS,
    xpEvents: SAMPLE_EVENTS,
    viewerUid: 'demo:user_maya',
    viewerFriendUids: [],
    viewerCommunityIds: ['comm_synth'],
    blockedUids: ['demo:user_sora'],
    scope: 'global',
    period: 'all',
    now: NOW,
  });

  assert.equal(
    globalResult.entries.some((e) => e.profileId === 'user_sora'),
    false
  );
  assert.deepEqual(
    globalResult.entries.map((e) => ({ id: e.profileId, rank: e.rank, podium: e.podiumPosition })),
    [
      { id: 'user_yanis', rank: 1, podium: 1 },
      { id: 'user_maya', rank: 2, podium: 2 },
      { id: 'user_leo', rank: 3, podium: 3 },
    ]
  );
  assert.equal(globalResult.currentUserEntry?.rank, 2);
});
