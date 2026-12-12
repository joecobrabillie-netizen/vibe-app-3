import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildReplyNotificationMessage,
  buildThreadedComments,
  computeDiscussionCounts,
  countActiveComments,
  DISCUSSION_CATEGORIES,
  filterAndSortDiscussions,
  filterDiscussions,
  getDiscussionCategoryMeta,
  normalizeDiscussionCategory,
  normalizeDiscussionCategoryFilter,
  normalizeDiscussionFilter,
  paginateDiscussions,
  sortDiscussions,
  validateCreateDiscussionInput,
  validateDiscussionCommentInput,
  type ServerDiscussionCommentPayload,
  type ServerDiscussionPayload,
} from './unfilteredDiscussions';

function makeDiscussion(
  overrides: Partial<ServerDiscussionPayload> & { id: string }
): ServerDiscussionPayload {
  return {
    authorId: 'user_maya',
    authorName: 'Maya',
    authorUsername: 'maya.studio',
    authorXp: 1200,
    category: 'general',
    isDailyQuestion: false,
    title: { fr: 'Sujet', en: 'Topic' },
    prompt: { fr: 'Question ouverte', en: 'Open prompt' },
    sensitivity: 'standard',
    isModerated: true,
    status: 'active',
    reactions: { spark: 0, clap: 0, fire: 0 },
    userReaction: null,
    isFollowed: false,
    followersCount: 0,
    replyCount: 0,
    lastActivityAt: '2026-12-01T10:00:00.000Z',
    createdAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

function makeComment(
  overrides: Partial<ServerDiscussionCommentPayload> & { id: string }
): ServerDiscussionCommentPayload {
  return {
    discussionId: 'disc_1',
    parentCommentId: null,
    authorId: 'user_leo',
    authorName: 'Léo',
    authorUsername: 'leo.skates',
    authorXp: 400,
    body: 'Super point de vue !',
    status: 'active',
    reactions: { spark: 0, clap: 0, fire: 0 },
    userReaction: null,
    editedAt: null,
    createdAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

test('DISCUSSION_CATEGORIES defines all 7 UNFILTERED categories with FR/EN labels', () => {
  assert.deepEqual(
    DISCUSSION_CATEGORIES.map((c) => c.id),
    ['gaming', 'music', 'tech', 'creation', 'society', 'lifestyle', 'general']
  );
  assert.equal(getDiscussionCategoryMeta('gaming').label.fr, 'Gaming');
  assert.equal(getDiscussionCategoryMeta('music').label.fr, 'Musique');
  assert.equal(getDiscussionCategoryMeta('tech').label.fr, 'Technologie');
  assert.equal(getDiscussionCategoryMeta('creation').label.fr, 'Création');
  assert.equal(getDiscussionCategoryMeta('society').label.fr, 'Société');
  assert.equal(getDiscussionCategoryMeta('lifestyle').label.fr, 'Lifestyle');
  assert.equal(getDiscussionCategoryMeta('general').label.fr, 'Général');
  assert.equal(normalizeDiscussionCategory('unknown'), 'general');
  assert.equal(normalizeDiscussionCategoryFilter('gaming'), 'gaming');
  assert.equal(normalizeDiscussionCategoryFilter('unknown'), 'all');
});

test('validateDiscussionCommentInput enforces length, safety, and anti-abuse rules', () => {
  assert.deepEqual(validateDiscussionCommentInput('   '), {
    ok: false,
    errorKey: 'requiredText',
  });
  assert.deepEqual(validateDiscussionCommentInput('a'), {
    ok: false,
    errorKey: 'minLength',
  });
  assert.deepEqual(validateDiscussionCommentInput('x'.repeat(501)), {
    ok: false,
    errorKey: 'commentTooLong',
  });
  assert.deepEqual(validateDiscussionCommentInput('Contacte moi sur test@example.com'), {
    ok: false,
    errorKey: 'unsafeContactInfo',
  });
  assert.deepEqual(validateDiscussionCommentInput('Va voir https://evil.example.com'), {
    ok: false,
    errorKey: 'unsafeContactInfo',
  });
  assert.deepEqual(validateDiscussionCommentInput('Free money click here!'), {
    ok: false,
    errorKey: 'abusiveContent',
  });

  const valid = validateDiscussionCommentInput('  Très belle réflexion sur le sujet !  ');
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.body, 'Très belle réflexion sur le sujet !');
  }
});

test('validateCreateDiscussionInput enforces minor sensitivity clamp, category, and field validation', () => {
  const minorRes = validateCreateDiscussionInput(
    {
      title: 'Créativité sans réseaux',
      prompt: 'Comment gardez-vous votre concentration sans scroll infini ?',
      category: 'gaming',
      sensitivity: 'mature_18_plus',
    },
    { forceStandardSensitivity: true }
  );
  assert.equal(minorRes.ok, true);
  if (minorRes.ok) {
    assert.equal(minorRes.value.sensitivity, 'standard');
    assert.equal(minorRes.value.category, 'gaming');
  }

  const defaultCat = validateCreateDiscussionInput({
    title: 'Débat sans catégorie explicite',
    prompt: 'Est-ce que ce débat retombe bien sur Général ?',
  });
  assert.equal(defaultCat.ok, true);
  if (defaultCat.ok) {
    assert.equal(defaultCat.value.category, 'general');
  }

  assert.deepEqual(
    validateCreateDiscussionInput({
      title: 'Sujet valide ici',
      prompt: 'Prompt assez long pour tester la catégorie.',
      category: 'invalid_cat',
    }),
    { ok: false, errorKey: 'invalidCategory' }
  );

  assert.deepEqual(
    validateCreateDiscussionInput({ title: 'Abc', prompt: 'Assez long ici' }),
    { ok: false, errorKey: 'titleTooShort' }
  );
});

test('filterAndSortDiscussions handles all 5 debate filters, legacy aliases, and category filtering', () => {
  const dOldPopular = makeDiscussion({
    id: 'disc_old_pop',
    category: 'music',
    isDailyQuestion: false,
    createdAt: '2026-12-01T08:00:00.000Z',
    lastActivityAt: '2026-12-01T09:00:00.000Z',
    reactions: { spark: 20, clap: 10, fire: 5 },
    followersCount: 6,
    replyCount: 2,
  });
  const dNewQuiet = makeDiscussion({
    id: 'disc_new_quiet',
    category: 'gaming',
    isDailyQuestion: true,
    createdAt: '2026-12-03T12:00:00.000Z',
    lastActivityAt: '2026-12-03T12:00:00.000Z',
    reactions: { spark: 1, clap: 0, fire: 0 },
    followersCount: 0,
    replyCount: 0,
  });
  const dActive = makeDiscussion({
    id: 'disc_active',
    category: 'tech',
    isDailyQuestion: true,
    createdAt: '2026-12-02T10:00:00.000Z',
    lastActivityAt: '2026-12-03T11:00:00.000Z',
    reactions: { spark: 3, clap: 2, fire: 1 },
    followersCount: 2,
    replyCount: 9,
  });

  const items = [dOldPopular, dNewQuiet, dActive];

  assert.equal(normalizeDiscussionFilter('popular'), 'trending');
  assert.equal(normalizeDiscussionFilter('active'), 'most_commented');
  assert.equal(normalizeDiscussionFilter('unknown'), 'all');

  assert.deepEqual(
    sortDiscussions(items, 'all').map((d) => d.id),
    ['disc_new_quiet', 'disc_active', 'disc_old_pop']
  );
  assert.deepEqual(
    sortDiscussions(items, 'recent').map((d) => d.id),
    ['disc_new_quiet', 'disc_active', 'disc_old_pop']
  );
  assert.deepEqual(
    sortDiscussions(items, 'trending').map((d) => d.id),
    ['disc_old_pop', 'disc_active', 'disc_new_quiet']
  );
  assert.deepEqual(
    sortDiscussions(items, 'most_commented').map((d) => d.id),
    ['disc_active', 'disc_old_pop', 'disc_new_quiet']
  );

  assert.deepEqual(
    filterDiscussions(items, { category: 'all', filter: 'daily_question' }).map((d) => d.id),
    ['disc_new_quiet', 'disc_active']
  );
  assert.deepEqual(
    filterAndSortDiscussions(items, { category: 'music', filter: 'trending' }).map((d) => d.id),
    ['disc_old_pop']
  );
  assert.deepEqual(
    filterAndSortDiscussions(items, { category: 'tech', filter: 'daily_question' }).map((d) => d.id),
    ['disc_active']
  );

  const counts = computeDiscussionCounts(items, {
    category: 'tech',
    filter: 'daily_question',
  });
  assert.equal(counts.categoryCounts.all, 2);
  assert.equal(counts.categoryCounts.gaming, 1);
  assert.equal(counts.categoryCounts.tech, 1);
  assert.equal(counts.categoryCounts.music, 0);
  assert.equal(counts.filterCounts.all, 1);
  assert.equal(counts.filterCounts.daily_question, 1);
});

test('paginateDiscussions returns expected page slices and hasMore flag', () => {
  const items = ['d1', 'd2', 'd3', 'd4', 'd5'];
  const page1 = paginateDiscussions(items, 0, 3);
  assert.deepEqual(page1.items, ['d1', 'd2', 'd3']);
  assert.equal(page1.hasMore, true);
  assert.equal(page1.totalCount, 5);

  const page2 = paginateDiscussions(items, 3, 3);
  assert.deepEqual(page2.items, ['d4', 'd5']);
  assert.equal(page2.hasMore, false);
});

test('buildThreadedComments nests replies under parent comments and excludes deleted items', () => {
  const flat: ServerDiscussionCommentPayload[] = [
    makeComment({ id: 'c1', createdAt: '2026-12-01T10:00:00.000Z' }),
    makeComment({
      id: 'c1_reply',
      parentCommentId: 'c1',
      createdAt: '2026-12-01T10:05:00.000Z',
    }),
    makeComment({
      id: 'c1_deleted',
      parentCommentId: 'c1',
      status: 'deleted',
      createdAt: '2026-12-01T10:06:00.000Z',
    }),
    makeComment({ id: 'c2', createdAt: '2026-12-01T10:10:00.000Z' }),
  ];

  assert.equal(countActiveComments(flat), 3);

  const tree = buildThreadedComments(flat);
  assert.equal(tree.length, 2);
  assert.equal(tree[0].id, 'c1');
  assert.equal(tree[0].replies.length, 1);
  assert.equal(tree[0].replies[0].id, 'c1_reply');
  assert.equal(tree[1].id, 'c2');
});

test('buildReplyNotificationMessage distinguishes direct comment replies from discussion replies', () => {
  const direct = buildReplyNotificationMessage({
    actorName: 'Maya',
    discussionTitleFr: 'Créer sans algorithme',
    discussionTitleEn: 'Creating without algorithms',
    isDirectReplyToComment: true,
  });
  assert.match(direct.fr, /Maya a répondu à ton commentaire/);
  assert.match(direct.en, /Maya replied to your comment/);

  const thread = buildReplyNotificationMessage({
    actorName: 'Léo',
    discussionTitleFr: 'Créer sans algorithme',
    discussionTitleEn: 'Creating without algorithms',
    isDirectReplyToComment: false,
  });
  assert.match(thread.fr, /Léo a réagi dans la discussion/);
  assert.match(thread.en, /Léo replied in discussion/);
});
