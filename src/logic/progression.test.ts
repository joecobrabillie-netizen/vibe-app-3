import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCentralizedProgressionView,
  evaluateProgressionBadges,
  getProfileProgressionSummary,
  getQuestVibePointsReward,
  PROGRESSION_BADGES,
  PROGRESSION_RULES,
  validateRealXpEventPayload,
} from './progression';
import { vibeReducer } from '../services/vibeReducer';
import { DEMO_SEED_STATE } from '../data/demoSeed';

test('getProfileProgressionSummary computes exact level progress and exact remaining XP', () => {
  const s0 = getProfileProgressionSummary(0);
  assert.equal(s0.level, 1);
  assert.equal(s0.nextLevel, 2);
  assert.equal(s0.nextLevelXp, 100);
  assert.equal(s0.xpNeededForNextLevel, 100);
  assert.equal(s0.levelPercent, 0);

  const s480 = getProfileProgressionSummary(480);
  assert.equal(s480.level, 3);
  assert.equal(s480.nextLevel, 4);
  assert.equal(s480.currentLevelXp, 400);
  assert.equal(s480.nextLevelXp, 900);
  assert.equal(s480.xpNeededForNextLevel, 420);
  assert.equal(s480.rankNameFr, 'Bronze');
  assert.equal(s480.nextRankNameFr, 'Argent');
  assert.equal(s480.xpMissingForNextRank, 20);

  const s10k = getProfileProgressionSummary(10_000);
  assert.equal(s10k.isCertified, true);
  assert.equal(s10k.rankNameFr, 'VIBEUR');
  assert.equal(s10k.nextRankNameFr, null);
});

test('XP and Points VIBE have distinct rules and quest rewards scale deterministically', () => {
  assert.notEqual(String(PROGRESSION_RULES.xp.purpose.fr), String(PROGRESSION_RULES.vibePoints.purpose.fr));
  assert.notEqual(String(PROGRESSION_RULES.xp.purpose.en), String(PROGRESSION_RULES.vibePoints.purpose.en));
  assert.equal(getQuestVibePointsReward('easy', false), 15);
  assert.equal(getQuestVibePointsReward('medium', false), 40);
  assert.equal(getQuestVibePointsReward('hard', false), 40);
  assert.equal(getQuestVibePointsReward('extreme', false), 80);
  assert.equal(getQuestVibePointsReward('extreme', true), 105);
});

test('PROGRESSION_BADGES covers rare, epic, and legendary rarities with explicit conditions', () => {
  const rare = PROGRESSION_BADGES.filter((b) => b.rarity === 'rare');
  const epic = PROGRESSION_BADGES.filter((b) => b.rarity === 'epic');
  const legendary = PROGRESSION_BADGES.filter((b) => b.rarity === 'legendary');

  assert.ok(rare.length >= 3);
  assert.ok(epic.length >= 3);
  assert.ok(legendary.length >= 3);

  for (const badge of PROGRESSION_BADGES) {
    assert.ok(badge.conditionLabel.fr.length > 5);
    assert.ok(badge.conditionLabel.en.length > 5);
  }
});

test('evaluateProgressionBadges splits unlocked and locked badges strictly by real metrics and ignores bogus persisted IDs', () => {
  const beginner = evaluateProgressionBadges(
    {
      xp: 240,
      completedQuestsCount: 0,
      postsCount: 1,
      joinedCommunitiesCount: 2,
    },
    {
      badge_first_quest: '2026-01-01T00:00:00.000Z',
      badge_vibeur_legend: '2026-01-01T00:00:00.000Z',
    }
  );
  const beginnerUnlocked = beginner.unlocked.map((b) => b.definition.id);
  assert.ok(!beginnerUnlocked.includes('badge_first_quest'));
  assert.ok(!beginnerUnlocked.includes('badge_vibeur_legend'));
  assert.ok(beginnerUnlocked.includes('badge_first_post'));
  assert.ok(beginnerUnlocked.includes('badge_community_explorer'));

  const activeUser = evaluateProgressionBadges({
    xp: 530,
    completedQuestsCount: 2,
    postsCount: 2,
    joinedCommunitiesCount: 2,
  });
  const unlockedIds = activeUser.unlocked.map((b) => b.definition.id);
  assert.ok(unlockedIds.includes('badge_first_quest'));
  assert.ok(unlockedIds.includes('badge_first_post'));
  assert.ok(unlockedIds.includes('badge_community_explorer'));
  assert.ok(unlockedIds.includes('badge_active_creator'));
  assert.ok(!unlockedIds.includes('badge_quest_trio'));
  assert.ok(!unlockedIds.includes('badge_vibeur_legend'));

  const legend = evaluateProgressionBadges({
    xp: 10_000,
    completedQuestsCount: 6,
    postsCount: 6,
    joinedCommunitiesCount: 3,
  });
  assert.equal(legend.unlocked.length, PROGRESSION_BADGES.length);
  assert.equal(legend.locked.length, 0);
});

test('buildCentralizedProgressionView produces identical rank, level, badge, and Points VIBE metrics', () => {
  const view = buildCentralizedProgressionView({
    xp: 530,
    vibePoints: 295,
    completedQuestsCount: 2,
    postsCount: 2,
    joinedCommunitiesCount: 2,
    xpHistory: [],
    vibePointsHistory: [],
    completedQuests: [],
    persistedUnlockedMap: {
      badge_vibeur_legend: '2026-01-01T00:00:00.000Z', // should be excluded since XP < 10000
    },
  });

  assert.equal(view.xp, 530);
  assert.equal(view.vibePoints, 295);
  assert.equal(view.rankStatus.currentRank.tier, 'silver');
  assert.equal(view.levelSummary.rankNameFr, 'Argent');
  assert.equal(
    view.badges.unlocked.some((b) => b.definition.id === 'badge_vibeur_legend'),
    false
  );
});

test('validateRealXpEventPayload accepts only genuine bounded quest and post XP events', () => {
  const validQuest = validateRealXpEventPayload({
    actionType: 'quest_completed',
    sourceId: 'quest_daily_1',
    labelFr: 'Capturer une lumière bleue',
    labelEn: 'Capture a blue-hour moment',
    xpAmount: 5,
    questMeta: { scope: 'daily', difficulty: 'easy', category: 'Photo' },
  });
  assert.equal(validQuest.ok, true);

  const validPost = validateRealXpEventPayload({
    actionType: 'post_published',
    sourceId: 'post_abc123',
    labelFr: 'Publication dans Midnight Synths',
    labelEn: 'Published post in Midnight Synths',
    xpAmount: 25,
  });
  assert.equal(validPost.ok, true);

  // Reject fictitious / inflated XP rewards
  const inflatedQuest = validateRealXpEventPayload({
    actionType: 'quest_completed',
    sourceId: 'quest_fake',
    labelFr: 'Fake',
    labelEn: 'Fake',
    xpAmount: 1000,
  });
  assert.equal(inflatedQuest.ok, false);

  const fakeAction = validateRealXpEventPayload({
    actionType: 'demo_bonus',
    sourceId: 'bonus_1',
    labelFr: 'Bonus fictif',
    labelEn: 'Fake bonus',
    xpAmount: 500,
  });
  assert.equal(fakeAction.ok, false);
});

test('HYDRATE_PROGRESSION_STATE restores completed quests and authoritative XP without double-counting or inflated client drift', () => {
  const initial = structuredClone(DEMO_SEED_STATE);
  // Simulate inflated stale client XP that must be corrected to authoritative server totalXp
  initial.profiles = initial.profiles.map((p) => (p.id === 'user_maya' ? { ...p, xp: 1480 } : p));

  const hydrated = vibeReducer(initial, {
    type: 'HYDRATE_PROGRESSION_STATE',
    profileId: 'user_maya',
    completedQuestIds: ['quest_daily_1', 'quest_weekly_1'],
    totalXp: 530,
    peerXpByProfileId: {
      user_maya: 530,
      user_leo: 240,
      user_sora: 1240,
    },
  });

  const maya = hydrated.profiles.find((p) => p.id === 'user_maya');
  const leo = hydrated.profiles.find((p) => p.id === 'user_leo');
  const sora = hydrated.profiles.find((p) => p.id === 'user_sora');
  assert.equal(maya?.xp, 530);
  assert.equal(leo?.xp, 240);
  assert.equal(sora?.xp, 1240);
  assert.equal(hydrated.questProgress.user_maya?.quest_daily_1, 'completed');
  assert.equal(hydrated.questProgress.user_maya?.quest_weekly_1, 'completed');

  // Re-hydrating with the same snapshot is idempotent (no double-counting!)
  const rehydrated = vibeReducer(hydrated, {
    type: 'HYDRATE_PROGRESSION_STATE',
    profileId: 'user_maya',
    completedQuestIds: ['quest_daily_1', 'quest_weekly_1'],
    totalXp: 530,
    peerXpByProfileId: {
      user_maya: 530,
      user_leo: 240,
      user_sora: 1240,
    },
  });
  assert.equal(rehydrated, hydrated);
});
