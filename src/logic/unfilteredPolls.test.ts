import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildServerPollPayload,
  canCreatePollWithinRateLimit,
  canUserVoteOnPoll,
  computePollResults,
  formatParticipantCountLabel,
  isPollExpired,
  isPollTextCleanFromAbuse,
  normalizePollQuestion,
  shouldRevealPollResults,
  validateCreatePollInput,
  validatePollVoteInput,
} from './unfilteredPolls';

test('shouldRevealPollResults hides active poll results before vote when configured', () => {
  assert.equal(
    shouldRevealPollResults({
      isClosed: false,
      hideResultsBeforeVote: true,
      userVotedOptionId: null,
    }),
    false
  );

  // Reveals once user votes
  assert.equal(
    shouldRevealPollResults({
      isClosed: false,
      hideResultsBeforeVote: true,
      userVotedOptionId: 'opt_1',
    }),
    true
  );

  // Reveals when poll is closed even if user has not voted
  assert.equal(
    shouldRevealPollResults({
      isClosed: true,
      hideResultsBeforeVote: true,
      userVotedOptionId: null,
    }),
    true
  );

  // Reveals immediately when hideResultsBeforeVote is explicitly false
  assert.equal(
    shouldRevealPollResults({
      isClosed: false,
      hideResultsBeforeVote: false,
      userVotedOptionId: null,
    }),
    true
  );
});

test('canUserVoteOnPoll prevents duplicate votes and votes on closed/inactive polls', () => {
  assert.equal(
    canUserVoteOnPoll({ isClosed: false, status: 'active', userVotedOptionId: null }),
    true
  );
  assert.equal(
    canUserVoteOnPoll({ isClosed: false, status: 'active', userVotedOptionId: 'opt_1' }),
    false
  );
  assert.equal(
    canUserVoteOnPoll({ isClosed: true, status: 'active', userVotedOptionId: null }),
    false
  );
  assert.equal(
    canUserVoteOnPoll({ isClosed: false, status: 'hidden', userVotedOptionId: null }),
    false
  );
  assert.equal(
    canUserVoteOnPoll({
      isClosed: false,
      status: 'active',
      userVotedOptionId: null,
      isSubmitting: true,
    }),
    false
  );
});

test('computePollResults computes percentages, leading options, and total participants accurately', () => {
  const hidden = computePollResults(
    [
      { id: 'opt_1', votes: 60 },
      { id: 'opt_2', votes: 40 },
    ],
    { isClosed: false, hideResultsBeforeVote: true, userVotedOptionId: null }
  );

  assert.equal(hidden.resultsVisible, false);
  assert.equal(hidden.totalParticipants, 100);
  assert.deepEqual(
    hidden.options.map((o) => ({ id: o.id, votes: o.votes, percentage: o.percentage })),
    [
      { id: 'opt_1', votes: 0, percentage: 0 },
      { id: 'opt_2', votes: 0, percentage: 0 },
    ]
  );

  const revealed = computePollResults(
    [
      { id: 'opt_1', votes: 60 },
      { id: 'opt_2', votes: 40 },
    ],
    { isClosed: false, hideResultsBeforeVote: true, userVotedOptionId: 'opt_2' }
  );

  assert.equal(revealed.resultsVisible, true);
  assert.equal(revealed.isLocked, true);
  assert.equal(revealed.totalParticipants, 100);
  assert.deepEqual(revealed.leadingOptionIds, ['opt_1']);
  assert.deepEqual(revealed.options, [
    { id: 'opt_1', votes: 60, percentage: 60, isLeading: true },
    { id: 'opt_2', votes: 40, percentage: 40, isLeading: false },
  ]);
});

test('buildServerPollPayload masks option vote counts before voting and expires polls by expiresAt', () => {
  const nowMs = Date.UTC(2026, 11, 12, 12, 0, 0);
  const basePoll = {
    id: 'poll_qotd',
    creatorId: 'user_maya',
    creatorName: 'Maya',
    creatorUsername: 'maya.studio',
    category: 'society' as const,
    durationHours: 24,
    expiresAt: new Date(nowMs + 3_600_000).toISOString(),
    question: { fr: 'Question', en: 'Question' },
    context: { fr: 'Context', en: 'Context' },
    isQuestionOfTheDay: true,
    sensitivity: 'standard' as const,
    closesLabel: { fr: 'Ce soir', en: 'Tonight' },
    hideResultsBeforeVote: true,
    isClosed: false,
    status: 'active' as const,
    options: [
      { id: 'opt_1', label: { fr: 'A', en: 'A' }, votes: 300 },
      { id: 'opt_2', label: { fr: 'B', en: 'B' }, votes: 150 },
    ],
  };

  const beforeVote = buildServerPollPayload(basePoll, null, nowMs);
  assert.equal(beforeVote.resultsVisible, false);
  assert.equal(beforeVote.isClosed, false);
  assert.equal(beforeVote.totalParticipants, 450);
  assert.equal(beforeVote.creatorName, 'Maya');
  assert.deepEqual(
    beforeVote.options.map((o) => o.votes),
    [0, 0]
  );

  const afterVote = buildServerPollPayload(basePoll, 'opt_2', nowMs);
  assert.equal(afterVote.resultsVisible, true);
  assert.equal(afterVote.totalParticipants, 450);
  assert.deepEqual(
    afterVote.options.map((o) => o.votes),
    [300, 150]
  );

  const expired = buildServerPollPayload(
    { ...basePoll, expiresAt: new Date(nowMs - 60_000).toISOString() },
    null,
    nowMs
  );
  assert.equal(expired.isClosed, true);
  assert.equal(expired.resultsVisible, true);
  assert.deepEqual(
    expired.options.map((o) => o.votes),
    [300, 150]
  );
});

test('validatePollVoteInput validates pollId and optionId safely', () => {
  assert.equal(validatePollVoteInput('poll_qotd', 'opt_1').ok, true);
  assert.equal(validatePollVoteInput('', 'opt_1').ok, false);
  assert.equal(validatePollVoteInput('poll_qotd', 'bad/option').ok, false);
  assert.equal(validatePollVoteInput('poll;DROP', 'opt_1').ok, false);
});

test('formatParticipantCountLabel formats singular and plural in FR and EN', () => {
  assert.equal(formatParticipantCountLabel(0, 'fr'), '0 participant');
  assert.equal(formatParticipantCountLabel(1, 'fr'), '1 participant');
  assert.equal(formatParticipantCountLabel(962, 'fr'), '962 participants');
  assert.equal(formatParticipantCountLabel(1, 'en'), '1 participant');
  assert.equal(formatParticipantCountLabel(42, 'en'), '42 participants');
});

test('validateCreatePollInput validates fields, option bounds (2-6), duplicates, and safety', () => {
  const valid = validateCreatePollInput({
    question: 'Quel format préfères-tu pour les ateliers du jeudi ?',
    context: 'On prépare le planning de janvier.',
    options: ['Sérigraphie', 'Synthés analogiques', 'Design web'],
    category: 'creative',
    durationHours: 72,
    hideResultsBeforeVote: true,
    sensitivity: 'mature_18_plus',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.value.options.length, 3);
    assert.equal(valid.value.category, 'creative');
    assert.equal(valid.value.durationHours, 72);
    assert.equal(valid.value.sensitivity, 'mature_18_plus');
  }

  // Minor clamping enforces standard sensitivity
  const minorSafe = validateCreatePollInput(
    {
      question: 'Quel format préfères-tu pour les ateliers du jeudi ?',
      options: ['Option A', 'Option B'],
      category: 'creative',
      durationHours: 24,
      hideResultsBeforeVote: false,
      sensitivity: 'mature_18_plus',
    },
    { forceStandardSensitivity: true }
  );
  assert.equal(minorSafe.ok, true);
  if (minorSafe.ok) {
    assert.equal(minorSafe.value.sensitivity, 'standard');
  }

  // Too short question
  const shortQ = validateCreatePollInput({
    question: 'Salut',
    options: ['Oui', 'Non'],
    category: 'society',
    durationHours: 24,
    hideResultsBeforeVote: true,
  });
  assert.equal(shortQ.ok, false);
  if (!shortQ.ok) assert.equal(shortQ.errorKey, 'questionTooShort');

  // Fewer than 2 or more than 6 options
  const tooFew = validateCreatePollInput({
    question: 'Question valide assez longue ?',
    options: ['Seule option'],
    category: 'society',
    durationHours: 24,
    hideResultsBeforeVote: true,
  });
  assert.equal(tooFew.ok, false);
  if (!tooFew.ok) assert.equal(tooFew.errorKey, 'optionsCountInvalid');

  const tooMany = validateCreatePollInput({
    question: 'Question valide assez longue ?',
    options: ['1', '2', '3', '4', '5', '6', '7'],
    category: 'society',
    durationHours: 24,
    hideResultsBeforeVote: true,
  });
  assert.equal(tooMany.ok, false);
  if (!tooMany.ok) assert.equal(tooMany.errorKey, 'optionsCountInvalid');

  // Duplicate options (case-insensitive)
  const dup = validateCreatePollInput({
    question: 'Question valide assez longue ?',
    options: ['Option A', '  option a '],
    category: 'society',
    durationHours: 24,
    hideResultsBeforeVote: true,
  });
  assert.equal(dup.ok, false);
  if (!dup.ok) assert.equal(dup.errorKey, 'duplicateOptions');

  // External link / contact info blocked
  const unsafe = validateCreatePollInput({
    question: 'Rejoignez mon site https://evil.com ?',
    options: ['Oui', 'Non'],
    category: 'tech',
    durationHours: 24,
    hideResultsBeforeVote: true,
  });
  assert.equal(unsafe.ok, false);
  if (!unsafe.ok) assert.equal(unsafe.errorKey, 'unsafeContactInfo');
});

test('anti-abuse filters block spam, shouting, slurs, and rapid poll flooding', () => {
  assert.equal(isPollTextCleanFromAbuse('Quel synthé recommandez-vous ?'), true);
  assert.equal(isPollTextCleanFromAbuse('SPAMMMMMMM REJOIGNEZ'), false);
  assert.equal(isPollTextCleanFromAbuse('ACHETEZ TOUT DE SUITE ICI MAINTENANT'), false);
  assert.equal(isPollTextCleanFromAbuse('Free money for everyone'), false);

  const abusiveRes = validateCreatePollInput({
    question: 'POURQUOI TOUT LE MONDE CRIE COMME ÇA ICI ?',
    options: ['Parce que', 'Je ne sais pas'],
    category: 'society',
    durationHours: 24,
    hideResultsBeforeVote: true,
  });
  assert.equal(abusiveRes.ok, false);
  if (!abusiveRes.ok) assert.equal(abusiveRes.errorKey, 'abusiveContent');

  const now = 1_700_000_000_000;
  assert.equal(canCreatePollWithinRateLimit([now - 60_000, now - 30_000], now), true);
  assert.equal(
    canCreatePollWithinRateLimit([now - 120_000, now - 60_000, now - 10_000], now),
    false
  );
  // Old timestamps outside 10-minute window expire
  assert.equal(
    canCreatePollWithinRateLimit([now - 700_000, now - 650_000, now - 10_000], now),
    true
  );

  assert.equal(normalizePollQuestion('  Quel Format ?! '), 'quel format');
  assert.equal(isPollExpired(new Date(now - 1000), now), true);
  assert.equal(isPollExpired(new Date(now + 1000), now), false);
});
