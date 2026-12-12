import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canValidateCollectiveTeam,
  computeCollectiveProgress,
  computeVerificationTag,
  selectEligibleRewardRecipients,
  validateContributionInput,
  validateCreateCollectiveQuestInput,
  validateMissionMessageInput,
  type CollectiveTeamSummary,
} from './collectiveQuests.ts';

function makeSampleTeam(overrides: Partial<CollectiveTeamSummary> = {}): CollectiveTeamSummary {
  return {
    id: 'team_1',
    questId: 'quest_col_weekly_1',
    teamName: 'Collectif Midnight',
    communityId: 'comm_synth',
    creatorUid: 'demo:user_maya',
    status: 'active',
    rewardDistributed: false,
    collectiveSteps: 4,
    targetSteps: 4,
    completedAt: null,
    members: [
      {
        uid: 'demo:user_maya',
        profileId: 'user_maya',
        displayName: 'Maya',
        username: 'maya.studio',
        avatarUrl: '',
        role: 'leader',
        contributionsCount: 2,
        stepsContributed: 2,
        joinedAt: '2026-12-10T10:00:00.000Z',
        eligibleForReward: true,
        rewardedAt: null,
      },
      {
        uid: 'demo:user_sora',
        profileId: 'user_sora',
        displayName: 'Sora',
        username: 'sora.mod',
        avatarUrl: '',
        role: 'member',
        contributionsCount: 1,
        stepsContributed: 2,
        joinedAt: '2026-12-10T11:00:00.000Z',
        eligibleForReward: true,
        rewardedAt: null,
      },
      {
        uid: 'demo:user_leo',
        profileId: 'user_leo',
        displayName: 'Léo',
        username: 'leo.skates',
        avatarUrl: '',
        role: 'member',
        contributionsCount: 0,
        stepsContributed: 0,
        joinedAt: '2026-12-10T12:00:00.000Z',
        eligibleForReward: false,
        rewardedAt: null,
      },
    ],
    contributions: [],
    invites: [],
    messages: [],
    ...overrides,
  };
}

test('validateCreateCollectiveQuestInput enforces team name, community, cadence, and blocks PII', () => {
  const missingTeam = validateCreateCollectiveQuestInput({
    title: 'Fresque collective d’hiver',
    description: 'Construire une fresque visuelle à plusieurs membres.',
    cadence: 'event',
    difficulty: 'extreme',
    category: 'Création',
    communityId: 'comm_visuals',
    teamName: 'AB',
    objectiveLabel: '4 planches livrées ensemble',
    targetSteps: 4,
    conditions: ['Rejoindre l’équipe', 'Poster une contribution vérifiée'],
    invitedProfileIds: ['user_sora', 'user_sora'],
  });
  assert.equal(missingTeam.ok, false);
  if (!missingTeam.ok) {
    assert.equal(missingTeam.errorKey, 'collectiveTeamNameRequired');
  }

  const piiBlocked = validateCreateCollectiveQuestInput({
    title: 'Atelier photo collectif',
    description: 'Contactez-moi sur test@example.com pour participer.',
    cadence: 'daily',
    difficulty: 'medium',
    category: 'Photo & Cinéma',
    communityId: 'comm_visuals',
    teamName: 'Studio Lyon',
    objectiveLabel: '3 clichés partagés',
    targetSteps: 3,
    conditions: ['Prendre 1 photo'],
  });
  assert.equal(piiBlocked.ok, false);
  if (!piiBlocked.ok) {
    assert.equal(piiBlocked.errorKey, 'unsafeContactInfo');
  }

  const validEvent = validateCreateCollectiveQuestInput({
    title: 'Marathon Zine Événementiel',
    description: 'Assembler un zine de 5 pages en équipe sur 48h.',
    cadence: 'event',
    difficulty: 'extreme',
    category: 'Création',
    communityId: 'comm_visuals',
    teamName: 'Collectif Print',
    objectiveLabel: '5 planches vérifiées',
    targetSteps: 5,
    conditions: ['Choisir la palette', 'Publier une planche'],
    invitedProfileIds: ['user_sora', 'user_sora', 'user_leo'],
  });
  assert.equal(validEvent.ok, true);
  if (validEvent.ok) {
    assert.equal(validEvent.sanitized.scope, 'event');
    assert.equal(validEvent.sanitized.xpReward, 50);
    assert.deepEqual(validEvent.sanitized.invitedProfileIds, ['user_sora', 'user_leo']);
  }
});

test('validateContributionInput requires verifiable summary >= 8 chars and bounds steps 1..2', () => {
  const shortRes = validateContributionInput({
    proofType: 'milestone_log',
    proofSummary: 'Fait',
    stepsDelta: 1,
  });
  assert.equal(shortRes.ok, false);
  if (!shortRes.ok) {
    assert.equal(shortRes.errorKey, 'contributionSummaryShort');
  }

  const validRes = validateContributionInput({
    proofType: 'creative_note',
    proofSummary: 'Boucle basse enregistrée à 92 BPM avec piste d’intro complète.',
    stepsDelta: 99,
  });
  assert.equal(validRes.ok, true);
  if (validRes.ok) {
    assert.equal(validRes.value.stepsDelta, 2);
  }
});

test('selectEligibleRewardRecipients rewards only members with verified contributions once', () => {
  const team = makeSampleTeam();
  const eligible = selectEligibleRewardRecipients(team.members);
  assert.deepEqual(
    eligible.map((m) => m.profileId),
    ['user_maya', 'user_sora']
  );

  // Already rewarded member must not be rewarded again
  const alreadyRewarded = makeSampleTeam({
    members: team.members.map((m) =>
      m.profileId === 'user_maya' ? { ...m, rewardedAt: '2026-12-11T10:00:00.000Z' } : m
    ),
  });
  assert.deepEqual(
    selectEligibleRewardRecipients(alreadyRewarded.members).map((m) => m.profileId),
    ['user_sora']
  );
});

test('canValidateCollectiveTeam blocks double validation, expired quests, and incomplete goals', () => {
  const futureIso = new Date(Date.now() + 3_600_000).toISOString();
  const pastIso = new Date(Date.now() - 3_600_000).toISOString();

  assert.equal(
    canValidateCollectiveTeam({
      viewerUid: 'demo:user_maya',
      team: makeSampleTeam(),
      expiresAt: futureIso,
    }).canValidate,
    true
  );

  assert.deepEqual(
    canValidateCollectiveTeam({
      viewerUid: 'demo:user_maya',
      team: makeSampleTeam({ rewardDistributed: true, status: 'completed' }),
      expiresAt: futureIso,
    }),
    { canValidate: false, reason: 'rewards_already_distributed' }
  );

  assert.deepEqual(
    canValidateCollectiveTeam({
      viewerUid: 'demo:user_maya',
      team: makeSampleTeam({ collectiveSteps: 2, targetSteps: 4 }),
      expiresAt: futureIso,
    }),
    { canValidate: false, reason: 'objective_incomplete' }
  );

  assert.deepEqual(
    canValidateCollectiveTeam({
      viewerUid: 'demo:user_maya',
      team: makeSampleTeam(),
      expiresAt: pastIso,
    }),
    { canValidate: false, reason: 'quest_expired' }
  );
});

test('computeCollectiveProgress and computeVerificationTag produce bounded deterministic outputs', () => {
  const progress = computeCollectiveProgress({
    collectiveSteps: 3,
    targetSteps: 4,
    status: 'active',
    rewardDistributed: false,
  });
  assert.equal(progress.percent, 75);
  assert.equal(progress.isGoalReached, false);

  const tag = computeVerificationTag({
    teamId: 'team_1',
    questId: 'quest_col_weekly_1',
    contributorUid: 'demo:user_maya',
    proofSummary: 'Piste mixée 45s',
    timestampMs: 1700000000000,
  });
  assert.match(tag, /^VIBE-[0-9A-F]{6}$/);

  const msgErr = validateMissionMessageInput('Appelle au 06 12 34 56 78');
  assert.equal(msgErr.ok, false);
});
