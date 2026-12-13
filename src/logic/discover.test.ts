import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRecommendationSections,
  filterCommunityForAge,
  normalizeSearchTerm,
  paginateItems,
  scoreCommunityRecommendation,
  scoreSearchMatch,
  type DiscoverCommunityItem,
} from './discover.ts';

const SAMPLE_COMMUNITIES: DiscoverCommunityItem[] = [
  {
    id: 'comm_synth',
    slug: 'midnight-synths',
    nameFr: 'Midnight Synths',
    nameEn: 'Midnight Synths',
    descriptionFr: 'Boucles lo-fi et synthés analogiques',
    descriptionEn: 'Lo-fi loops and analog synths',
    coverUrl: '',
    accentColor: 'violet',
    category: 'music',
    interestIds: ['int_music'],
    privacyLevel: 'public',
    isMinorSafe: true,
    memberCount: 1420,
    activeMembersRecent: 184,
    recentPostsCount: 12,
    upcomingEventsCount: 2,
    createdAt: '2026-06-01T10:00:00.000Z',
  },
  {
    id: 'comm_visuals',
    slug: 'atelier-print',
    nameFr: 'Atelier Print & Visuels',
    nameEn: 'Print & Visuals Lab',
    descriptionFr: 'Sérigraphie, fanzines et photo argentique',
    descriptionEn: 'Screenprinting, zines, and film photography',
    coverUrl: '',
    accentColor: 'mint',
    category: 'creative',
    interestIds: ['int_design', 'int_photo'],
    privacyLevel: 'public',
    isMinorSafe: true,
    memberCount: 2180,
    activeMembersRecent: 265,
    recentPostsCount: 18,
    upcomingEventsCount: 2,
    createdAt: '2026-05-01T10:00:00.000Z',
  },
  {
    id: 'comm_cinema',
    slug: 'cine-club-35mm',
    nameFr: 'Ciné-Club 35mm',
    nameEn: '35mm Cinema Club',
    descriptionFr: 'Projections indépendantes et photo de rue',
    descriptionEn: 'Indie screenings and street film photo',
    coverUrl: '',
    accentColor: 'coral',
    category: 'culture',
    interestIds: ['int_photo', 'int_culture'],
    privacyLevel: 'request_to_join',
    isMinorSafe: true,
    memberCount: 840,
    activeMembersRecent: 112,
    recentPostsCount: 9,
    upcomingEventsCount: 2,
    createdAt: '2026-11-15T10:00:00.000Z',
  },
  {
    id: 'comm_gaming',
    slug: 'pixel-lore',
    nameFr: 'Pixel & Lore Guild',
    nameEn: 'Pixel & Lore Guild',
    descriptionFr: 'Jeux indés, pixel art et game jams',
    descriptionEn: 'Indie games, pixel art, and game jams',
    coverUrl: '',
    accentColor: 'mint',
    category: 'tech',
    interestIds: ['int_tech', 'int_culture'],
    privacyLevel: 'public',
    isMinorSafe: true,
    memberCount: 1890,
    activeMembersRecent: 310,
    recentPostsCount: 22,
    upcomingEventsCount: 1,
    createdAt: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'comm_makers',
    slug: 'labo-papier',
    nameFr: 'Labo Papier & Objets',
    nameEn: 'Paper & Craft Lab',
    descriptionFr: 'Reliure, risographie et carnets faits main',
    descriptionEn: 'Bookbinding, risograph, and handmade notebooks',
    coverUrl: '',
    accentColor: 'violet',
    category: 'creative',
    interestIds: ['int_design'],
    privacyLevel: 'request_to_join',
    isMinorSafe: true,
    memberCount: 510,
    activeMembersRecent: 76,
    recentPostsCount: 7,
    upcomingEventsCount: 1,
    createdAt: '2026-12-10T10:00:00.000Z',
  },
  {
    id: 'comm_night_jazz',
    slug: 'afterhours-vinyl',
    nameFr: 'Afterhours Vinyl Club (18+)',
    nameEn: 'Afterhours Vinyl Club (18+)',
    descriptionFr: 'Sessions nocturnes réservées aux adultes 18-30',
    descriptionEn: 'Late-night sessions reserved for 18-30 adults',
    coverUrl: '',
    accentColor: 'coral',
    category: 'music',
    interestIds: ['int_music', 'int_culture'],
    privacyLevel: 'private',
    isMinorSafe: false,
    memberCount: 1120,
    activeMembersRecent: 158,
    recentPostsCount: 11,
    upcomingEventsCount: 1,
    createdAt: '2026-10-20T10:00:00.000Z',
  },
];

describe('Discover search normalization & relevance ranking', () => {
  it('normalizes uppercase and French diacritics consistently', () => {
    assert.equal(normalizeSearchTerm('  CINÉ-CLUB   Événement  '), 'cine-club evenement');
    assert.equal(normalizeSearchTerm('LÉO'), 'leo');
  });

  it('ranks exact and prefix matches above substring matches regardless of case', () => {
    const exactScore = scoreSearchMatch('SYNTH', [
      { value: 'Synth', weight: 3 },
      { value: 'Atelier créatif', weight: 1 },
    ]);
    const prefixScore = scoreSearchMatch('synth', [
      { value: 'Synthwave Club', weight: 3 },
      { value: 'Atelier créatif', weight: 1 },
    ]);
    const bodyOnlyScore = scoreSearchMatch('synth', [
      { value: 'Midnight Club', weight: 3 },
      { value: 'Échanges autour des synthés analogiques', weight: 1 },
    ]);

    assert.ok(exactScore > prefixScore, 'exact match should beat prefix match');
    assert.ok(prefixScore > bodyOnlyScore, 'title prefix should beat description substring');
    assert.ok(bodyOnlyScore > 0, 'description substring should still match');
  });

  it('returns 0 when query does not match any field', () => {
    const score = scoreSearchMatch('zzzznotfound', [
      { value: 'Midnight Synths', weight: 3 },
      { value: 'Lo-fi loops', weight: 1 },
    ]);
    assert.equal(score, 0);
  });
});

describe('Age restriction & safety filtering', () => {
  it('blocks 18+ adult-only communities for 15-17 minors and allows them for 18-30 adults', () => {
    const adultOnly = SAMPLE_COMMUNITIES.find((c) => c.id === 'comm_night_jazz')!;
    const safeComm = SAMPLE_COMMUNITIES.find((c) => c.id === 'comm_synth')!;

    assert.equal(filterCommunityForAge(adultOnly, '15-17'), false);
    assert.equal(filterCommunityForAge(safeComm, '15-17'), true);
    assert.equal(filterCommunityForAge(adultOnly, '18-30'), true);
  });
});

describe('Personalized recommendations & section partitioning', () => {
  it('never recommends communities the user has already joined and excludes 18+ communities for minors', () => {
    const result = buildRecommendationSections({
      communities: SAMPLE_COMMUNITIES,
      viewerAgeGroup: '15-17',
      viewerJoinedCommunityIds: ['comm_synth', 'comm_visuals'],
      viewerInterestIds: ['int_photo', 'int_design'],
      viewerInterestCategories: ['creative'],
      viewerInteractedCategories: { creative: 2 },
      friendsByCommunityId: {
        comm_cinema: ['Maya', 'Camille'],
        comm_gaming: ['Yanis'],
      },
      refreshSeed: 1,
      limit: 4,
    });

    const recommendedIds = result.sections.recommended.items.map((c) => c.id);
    assert.ok(!recommendedIds.includes('comm_synth'), 'must exclude joined comm_synth');
    assert.ok(!recommendedIds.includes('comm_visuals'), 'must exclude joined comm_visuals');
    assert.ok(!recommendedIds.includes('comm_night_jazz'), 'must exclude 18+ for 15-17 minor');
    assert.ok(
      recommendedIds[0] === 'comm_makers' || recommendedIds[0] === 'comm_cinema',
      'should prioritize matching interests/friends'
    );

    // Also verify 18+ is absent from ALL other sections for minors
    for (const section of Object.values(result.sections)) {
      assert.equal(
        section.items.some((c) => c.id === 'comm_night_jazz'),
        false,
        'no section should expose 18+ community to a minor'
      );
    }
  });

  it('orders popular, new, active, and friends sections accurately', () => {
    const result = buildRecommendationSections({
      communities: SAMPLE_COMMUNITIES,
      viewerAgeGroup: '18-30',
      viewerJoinedCommunityIds: ['comm_synth'],
      viewerInterestIds: ['int_music'],
      viewerInterestCategories: ['music'],
      viewerInteractedCategories: { music: 3 },
      friendsByCommunityId: {
        comm_cinema: ['Sora', 'Camille'],
        comm_gaming: ['Yanis'],
      },
      limit: 6,
    });

    assert.equal(result.sections.popular.items[0].id, 'comm_visuals');
    assert.equal(result.sections.new.items[0].id, 'comm_makers');
    assert.equal(result.sections.active.items[0].id, 'comm_gaming');
    assert.deepEqual(
      result.sections.friends.items.map((c) => c.id),
      ['comm_cinema', 'comm_gaming']
    );
  });

  it('varies recommendation scoring smoothly with refreshSeed for freshness', () => {
    const base = SAMPLE_COMMUNITIES.find((c) => c.id === 'comm_cinema')!;
    const scores = new Set<number>();
    for (let seed = 1; seed <= 8; seed += 1) {
      scores.add(
        scoreCommunityRecommendation({
          community: base,
          viewerInterestIds: ['int_photo'],
          viewerInterestCategories: ['culture'],
          viewerInteractedCategories: {},
          friendNamesInCommunity: ['Sora'],
          refreshSeed: seed,
        }).score
      );
    }
    assert.ok(scores.size > 1, 'refreshSeed should produce rotation variation across seeds');
  });

  it('paginates results cleanly with offset, limit, and hasMore', () => {
    const page1 = paginateItems([1, 2, 3, 4, 5, 6], 0, 4);
    assert.deepEqual(page1.items, [1, 2, 3, 4]);
    assert.equal(page1.hasMore, true);
    assert.equal(page1.total, 6);

    const page2 = paginateItems([1, 2, 3, 4, 5, 6], 4, 4);
    assert.deepEqual(page2.items, [5, 6]);
    assert.equal(page2.hasMore, false);
  });
});
