import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVibeRanks,
  DEFAULT_RANK_THRESHOLDS,
  getNextRankUnlockConditions,
  getRankFromXP,
  MAX_RANK_THRESHOLD_XP,
  RANK_TIER_ORDER,
  validateRankThresholds,
  VIBE_RANKS,
} from './vibeRules.ts';

test('VIBE_RANKS exposes all 7 official SIDEQUEST ranks with emblems, colors, descriptions, and rewards', () => {
  assert.equal(VIBE_RANKS.length, 7);
  assert.deepEqual(
    VIBE_RANKS.map((r) => r.name),
    ['Bronze', 'Argent', 'Or', 'Platine', 'Diamant', 'Maître', 'VIBEUR']
  );
  assert.deepEqual(
    VIBE_RANKS.map((r) => r.tier),
    [...RANK_TIER_ORDER]
  );
  assert.deepEqual(
    VIBE_RANKS.map((r) => r.minXp),
    [0, 500, 1500, 3000, 5000, 7500, 10000]
  );

  for (const rank of VIBE_RANKS) {
    assert.ok(rank.description.fr.length > 20, `${rank.name} FR description should be informative`);
    assert.ok(rank.description.en.length > 20, `${rank.name} EN description should be informative`);
    assert.ok(rank.rewards.length >= 2, `${rank.name} should list progression rewards`);
    assert.match(rank.accentHex, /^#[0-9A-F]{6}$/i);
    assert.match(rank.softBgHex, /^#[0-9A-F]{6}$/i);
  }

  assert.equal(VIBE_RANKS[0].maxXp, 499);
  assert.equal(VIBE_RANKS[5].maxXp, 9999);
  assert.equal(VIBE_RANKS[6].maxXp, null);
});

test('validateRankThresholds enforces integer, bronze=0, max bound, and strictly ascending order', () => {
  const valid = validateRankThresholds({
    bronze: 0,
    silver: 400,
    gold: 1200,
    platinum: 2400,
    diamond: 4500,
    master: 7000,
    vibeur: 9500,
  });
  assert.equal(valid.ok, true);

  const badBronze = validateRankThresholds({ ...DEFAULT_RANK_THRESHOLDS, bronze: 10 });
  assert.deepEqual(badBronze, { ok: false, errorKey: 'bronzeMustBeZero', tier: 'bronze' });

  const nonAscending = validateRankThresholds({ ...DEFAULT_RANK_THRESHOLDS, gold: 500 });
  assert.deepEqual(nonAscending, { ok: false, errorKey: 'thresholdsMustAscend', tier: 'gold' });

  const nonInteger = validateRankThresholds({ ...DEFAULT_RANK_THRESHOLDS, silver: 450.5 });
  assert.deepEqual(nonInteger, { ok: false, errorKey: 'invalidThresholdNumber', tier: 'silver' });

  const tooHigh = validateRankThresholds({
    ...DEFAULT_RANK_THRESHOLDS,
    vibeur: MAX_RANK_THRESHOLD_XP + 1,
  });
  assert.deepEqual(tooHigh, { ok: false, errorKey: 'thresholdTooHigh', tier: 'vibeur' });
});

test('getRankFromXP recalculates rank, remaining XP, and certification status when custom thresholds are active', () => {
  const custom = {
    bronze: 0,
    silver: 300,
    gold: 900,
    platinum: 2000,
    diamond: 3500,
    master: 5500,
    vibeur: 8000,
  };

  const ranks = buildVibeRanks(custom);
  assert.equal(ranks[0].maxXp, 299);
  assert.equal(ranks[5].maxXp, 7999);
  assert.equal(ranks[6].minXp, 8000);

  // At 480 XP (Maya seed), default is Bronze (20 XP to Argent), custom is Argent!
  const mayaDefault = getRankFromXP(480);
  assert.equal(mayaDefault.currentRank.tier, 'bronze');
  assert.equal(mayaDefault.nextRank?.tier, 'silver');
  assert.equal(mayaDefault.xpMissingForNext, 20);

  const mayaCustom = getRankFromXP(480, custom);
  assert.equal(mayaCustom.currentRank.tier, 'silver');
  assert.equal(mayaCustom.nextRank?.tier, 'gold');
  assert.equal(mayaCustom.xpMissingForNext, 420);
  assert.equal(mayaCustom.vibeurThreshold, 8000);
  assert.equal(mayaCustom.isCertified, false);

  const certifiedCustom = getRankFromXP(8000, custom);
  assert.equal(certifiedCustom.currentRank.tier, 'vibeur');
  assert.equal(certifiedCustom.nextRank, null);
  assert.equal(certifiedCustom.isCertified, true);
  assert.equal(certifiedCustom.percentToNext, 100);
});

test('getNextRankUnlockConditions computes exact quest counts for reaching the next rank', () => {
  const status = getRankFromXP(480); // 20 XP missing for Argent (500)
  const conditions = getNextRankUnlockConditions(status);
  assert.equal(conditions.hasNextRank, true);
  assert.equal(conditions.targetXp, 500);
  assert.equal(conditions.xpRemaining, 20);
  assert.equal(conditions.easyQuestsNeeded, 4); // 4 * 5 XP
  assert.equal(conditions.grandQuestsNeeded, 1); // 1 * 25 XP
  assert.equal(conditions.extremeQuestsNeeded, 1); // 1 * 50 XP

  const maxed = getNextRankUnlockConditions(getRankFromXP(10_500));
  assert.equal(maxed.hasNextRank, false);
  assert.equal(maxed.xpRemaining, 0);
  assert.equal(maxed.easyQuestsNeeded, 0);
});
