import { and, eq, or } from 'drizzle-orm';
import { db } from './index.ts';
import {
  userBlocks,
  userCommunityMemberships,
  userFriendships,
  userProfiles,
  xpEvents,
} from './schema.ts';
import { withDbRetry } from '../logic/dbResilience.ts';
import { getRankThresholdsFromDb } from './ranks.ts';
import {
  computeLeaderboardEntries,
  type LeaderboardCommunityOption,
  type LeaderboardPeriod,
  type LeaderboardScope,
  type LeaderboardSnapshot,
  type LeaderboardUserRecord,
  type LeaderboardXpEventRecord,
} from '../logic/leaderboard.ts';

export const VIBE_COMMUNITY_CATALOG: Record<string, { nameFr: string; nameEn: string }> = {
  comm_synth: { nameFr: 'Midnight Synths', nameEn: 'Midnight Synths' },
  comm_visuals: { nameFr: 'Atelier Print & Visuels', nameEn: 'Print & Visuals Lab' },
  comm_code: { nameFr: 'Open Builders 15-30', nameEn: 'Open Builders 15-30' },
  comm_skate: { nameFr: 'Bitume & Horizon', nameEn: 'Asphalt & Horizon' },
  comm_cinema: { nameFr: 'Ciné-Club 35mm', nameEn: '35mm Cinema Club' },
  comm_gaming: { nameFr: 'Pixel & Lore Guild', nameEn: 'Pixel & Lore Guild' },
  comm_radio: { nameFr: 'Fréquence Locale', nameEn: 'Local Frequency' },
  comm_makers: { nameFr: 'Labo Papier & Objets', nameEn: 'Paper & Craft Lab' },
  comm_night_jazz: { nameFr: 'Afterhours Vinyl Club (18+)', nameEn: 'Afterhours Vinyl Club (18+)' },
  comm_freelance: { nameFr: 'Studio Indé & Projets (18+)', nameEn: 'Indie Studio & Projects (18+)' },
};

interface SeedLeaderboardUserDef {
  uid: string;
  profileId: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  locationLabel: string;
  communityIds: string[];
  xpBreakdown: {
    todayMinutesAgo: number;
    todayXp: number;
    weekDaysAgo: number;
    weekXp: number;
    monthDaysAgo: number;
    monthXp: number;
    olderDaysAgo: number;
    olderXp: number;
  };
}

const SEED_LEADERBOARD_USERS: readonly SeedLeaderboardUserDef[] = [
  {
    uid: 'demo:user_maya',
    profileId: 'user_maya',
    username: 'maya.studio',
    displayName: 'Maya',
    bio: 'Productrice synthé, design sonore & balades urbaines à Lyon.',
    avatarUrl: '/src/assets/images/avatar_maya_1796588028028.jpg',
    locationLabel: 'Lyon',
    communityIds: ['comm_synth', 'comm_visuals'],
    xpBreakdown: {
      todayMinutesAgo: 95,
      todayXp: 15,
      weekDaysAgo: 2,
      weekXp: 75,
      monthDaysAgo: 12,
      monthXp: 130,
      olderDaysAgo: 40,
      olderXp: 260,
    },
  },
  {
    uid: 'demo:user_leo',
    profileId: 'user_leo',
    username: 'leo.skates',
    displayName: 'Léo',
    bio: 'Lycéen, passionné de skate, photo argentique et code créatif.',
    avatarUrl: '/src/assets/images/avatar_leo_1796588028238.jpg',
    locationLabel: 'Montréal',
    communityIds: ['comm_visuals', 'comm_code'],
    xpBreakdown: {
      todayMinutesAgo: 55,
      todayXp: 85,
      weekDaysAgo: 1,
      weekXp: 70,
      monthDaysAgo: 10,
      monthXp: 45,
      olderDaysAgo: 42,
      olderXp: 40,
    },
  },
  {
    uid: 'demo:user_sora',
    profileId: 'user_sora',
    username: 'sora.mod',
    displayName: 'Sora',
    bio: 'Directrice artistique & modératrice communautaire VIBE.',
    avatarUrl: '/src/assets/images/avatar_sora_1796588028564.jpg',
    locationLabel: 'Paris',
    communityIds: ['comm_visuals', 'comm_synth', 'comm_code'],
    xpBreakdown: {
      todayMinutesAgo: 180,
      todayXp: 10,
      weekDaysAgo: 3,
      weekXp: 30,
      monthDaysAgo: 14,
      monthXp: 110,
      olderDaysAgo: 45,
      olderXp: 1090,
    },
  },
  {
    uid: 'seed:user_noah',
    profileId: 'user_noah',
    username: 'noah.bpm',
    displayName: 'Noah',
    bio: 'Beatmaker analogique & collectionneur de bandes magnétiques.',
    avatarUrl: '/assets/avatars/avatar_noah.svg',
    locationLabel: 'Bordeaux',
    communityIds: ['comm_synth', 'comm_visuals'],
    xpBreakdown: {
      todayMinutesAgo: 210,
      todayXp: 30,
      weekDaysAgo: 4,
      weekXp: 115,
      monthDaysAgo: 11,
      monthXp: 635,
      olderDaysAgo: 55,
      olderXp: 3570,
    },
  },
  {
    uid: 'seed:user_ines',
    profileId: 'user_ines',
    username: 'ines.print',
    displayName: 'Inès',
    bio: 'Sérigraphie artisanale, typographie et ateliers fanzine.',
    avatarUrl: '/assets/avatars/avatar_ines.svg',
    locationLabel: 'Marseille',
    communityIds: ['comm_visuals', 'comm_code'],
    xpBreakdown: {
      todayMinutesAgo: 70,
      todayXp: 55,
      weekDaysAgo: 2,
      weekXp: 265,
      monthDaysAgo: 15,
      monthXp: 290,
      olderDaysAgo: 48,
      olderXp: 1310,
    },
  },
  {
    uid: 'seed:user_chloe',
    profileId: 'user_chloe',
    username: 'chloe.zine',
    displayName: 'Chloé',
    bio: 'Illustratrice et fan de synthwave chill.',
    avatarUrl: '/assets/avatars/avatar_chloe.svg',
    locationLabel: 'Nantes',
    communityIds: ['comm_visuals', 'comm_synth'],
    xpBreakdown: {
      todayMinutesAgo: 0,
      todayXp: 0,
      weekDaysAgo: 3,
      weekXp: 95,
      monthDaysAgo: 16,
      monthXp: 325,
      olderDaysAgo: 50,
      olderXp: 930,
    },
  },
  {
    uid: 'seed:user_yanis',
    profileId: 'user_yanis',
    username: 'yanis.dev',
    displayName: 'Yanis',
    bio: 'Creative coding, shaders WebGL et design systems.',
    avatarUrl: '/assets/avatars/avatar_yanis.svg',
    locationLabel: 'Lille',
    communityIds: ['comm_code'],
    xpBreakdown: {
      todayMinutesAgo: 140,
      todayXp: 65,
      weekDaysAgo: 1,
      weekXp: 145,
      monthDaysAgo: 13,
      monthXp: 310,
      olderDaysAgo: 60,
      olderXp: 2160,
    },
  },
  {
    uid: 'seed:user_camille',
    profileId: 'user_camille',
    username: 'camille.film',
    displayName: 'Camille',
    bio: 'Photo argentique 35mm et carnets visuels.',
    avatarUrl: '/assets/avatars/avatar_camille.svg',
    locationLabel: 'Toulouse',
    communityIds: ['comm_visuals', 'comm_code'],
    xpBreakdown: {
      todayMinutesAgo: 50,
      todayXp: 40,
      weekDaysAgo: 2,
      weekXp: 20,
      monthDaysAgo: 9,
      monthXp: 130,
      olderDaysAgo: 38,
      olderXp: 450,
    },
  },
];

const SEED_FRIENDSHIPS: Array<[string, string]> = [
  ['demo:user_maya', 'demo:user_leo'],
  ['demo:user_maya', 'demo:user_sora'],
  ['demo:user_maya', 'seed:user_camille'],
  ['demo:user_maya', 'seed:user_ines'],
  ['demo:user_leo', 'demo:user_maya'],
  ['demo:user_leo', 'seed:user_yanis'],
  ['demo:user_leo', 'seed:user_camille'],
  ['demo:user_sora', 'demo:user_maya'],
  ['demo:user_sora', 'seed:user_noah'],
  ['demo:user_sora', 'seed:user_ines'],
];

let leaderboardSeedPromise: Promise<void> | null = null;

export async function ensureSeededLeaderboardData(): Promise<void> {
  if (!leaderboardSeedPromise) {
    leaderboardSeedPromise = withDbRetry(async () => {
      const now = new Date();
      const nowMs = now.getTime();
      const startOfUtcDayMs = Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate(),
        0,
        0,
        0,
        0
      );

      const safeTodayDate = (minutesAgo: number): Date => {
        const target = nowMs - minutesAgo * 60_000;
        const clamped = Math.max(startOfUtcDayMs + 10_000, Math.min(nowMs - 5_000, target));
        return new Date(clamped);
      };

      const safeDaysAgo = (days: number): Date => new Date(nowMs - days * 86_400_000);

      for (const user of SEED_LEADERBOARD_USERS) {
        await db
          .insert(userProfiles)
          .values({
            uid: user.uid,
            username: user.username,
            displayName: user.displayName,
            bio: user.bio,
            avatarUrl: user.avatarUrl,
            bannerUrl: '',
            bannerPreset: 'peach-fizz',
            locationLabel: user.locationLabel,
            interestTags: [],
          })
          .onConflictDoNothing({ target: userProfiles.uid });

        for (const communityId of user.communityIds) {
          await db
            .insert(userCommunityMemberships)
            .values({
              uid: user.uid,
              communityId,
            })
            .onConflictDoNothing({
              target: [userCommunityMemberships.uid, userCommunityMemberships.communityId],
            });
        }

        const histEvents: Array<{
          sourceId: string;
          labelFr: string;
          labelEn: string;
          xpAmount: number;
          createdAt: Date;
        }> = [];

        if (user.xpBreakdown.todayXp > 0) {
          histEvents.push({
            sourceId: `seed_hist_${user.profileId}_today`,
            labelFr: 'Quêtes SIDEQUEST du jour',
            labelEn: "Today's SIDEQUEST missions",
            xpAmount: user.xpBreakdown.todayXp,
            createdAt: safeTodayDate(user.xpBreakdown.todayMinutesAgo),
          });
        }
        if (user.xpBreakdown.weekXp > 0) {
          histEvents.push({
            sourceId: `seed_hist_${user.profileId}_week`,
            labelFr: 'Défis créatifs de la semaine',
            labelEn: 'Weekly creative challenges',
            xpAmount: user.xpBreakdown.weekXp,
            createdAt: safeDaysAgo(user.xpBreakdown.weekDaysAgo),
          });
        }
        if (user.xpBreakdown.monthXp > 0) {
          histEvents.push({
            sourceId: `seed_hist_${user.profileId}_month`,
            labelFr: 'Missions mensuelles VIBE',
            labelEn: 'Monthly VIBE missions',
            xpAmount: user.xpBreakdown.monthXp,
            createdAt: safeDaysAgo(user.xpBreakdown.monthDaysAgo),
          });
        }
        if (user.xpBreakdown.olderXp > 0) {
          histEvents.push({
            sourceId: `seed_hist_${user.profileId}_older`,
            labelFr: 'Progression saison précédente',
            labelEn: 'Previous season progression',
            xpAmount: user.xpBreakdown.olderXp,
            createdAt: safeDaysAgo(user.xpBreakdown.olderDaysAgo),
          });
        }

        for (const evt of histEvents) {
          await db
            .insert(xpEvents)
            .values({
              uid: user.uid,
              actionType: 'quest_completed',
              sourceId: evt.sourceId,
              labelFr: evt.labelFr,
              labelEn: evt.labelEn,
              xpAmount: evt.xpAmount,
              createdAt: evt.createdAt,
            })
            .onConflictDoNothing({
              target: [xpEvents.uid, xpEvents.actionType, xpEvents.sourceId],
            });
        }
      }

      for (const [uid, friendUid] of SEED_FRIENDSHIPS) {
        await db
          .insert(userFriendships)
          .values({ uid, friendUid })
          .onConflictDoNothing({
            target: [userFriendships.uid, userFriendships.friendUid],
          });
      }
    }).catch((err) => {
      leaderboardSeedPromise = null;
      throw err;
    });
  }
  return leaderboardSeedPromise;
}

export async function ensureAuthenticatedUserLeaderboardPresence(params: {
  uid: string;
  username?: string;
  displayName?: string;
  avatarUrl?: string;
  defaultCommunityIds?: string[];
}): Promise<void> {
  await ensureSeededLeaderboardData();

  const safeDisplay = (params.displayName || 'Membre VIBE').trim().slice(0, 48) || 'Membre VIBE';
  const safeUsername =
    (params.username || 'membre.vibe')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '')
      .slice(0, 32) || 'membre.vibe';
  const safeAvatar =
    (params.avatarUrl || '/src/assets/images/avatar_maya_1796588028028.jpg').trim();

  await withDbRetry(async () => {
    await db
      .insert(userProfiles)
      .values({
        uid: params.uid,
        username: safeUsername,
        displayName: safeDisplay,
        bio: '',
        avatarUrl: safeAvatar,
        bannerUrl: '',
        bannerPreset: 'peach-fizz',
        locationLabel: '',
        interestTags: [],
      })
      .onConflictDoNothing({ target: userProfiles.uid });

    const existingCommunities = await db
      .select({ communityId: userCommunityMemberships.communityId })
      .from(userCommunityMemberships)
      .where(eq(userCommunityMemberships.uid, params.uid));

    if (existingCommunities.length === 0) {
      const seedComms =
        params.defaultCommunityIds && params.defaultCommunityIds.length > 0
          ? params.defaultCommunityIds.filter((id) => Boolean(VIBE_COMMUNITY_CATALOG[id]))
          : ['comm_synth', 'comm_visuals'];

      for (const communityId of seedComms) {
        await db
          .insert(userCommunityMemberships)
          .values({ uid: params.uid, communityId })
          .onConflictDoNothing({
            target: [userCommunityMemberships.uid, userCommunityMemberships.communityId],
          });
      }
    }
  });
}

export async function syncUserCommunityMembershipInDb(
  uid: string,
  communityId: string,
  action: 'join' | 'leave'
): Promise<string[]> {
  await ensureSeededLeaderboardData();
  if (!VIBE_COMMUNITY_CATALOG[communityId]) {
    throw new Error('invalid_community');
  }

  await withDbRetry(async () => {
    if (action === 'join') {
      await db
        .insert(userCommunityMemberships)
        .values({ uid, communityId })
        .onConflictDoNothing({
          target: [userCommunityMemberships.uid, userCommunityMemberships.communityId],
        });
    } else {
      await db
        .delete(userCommunityMemberships)
        .where(
          and(
            eq(userCommunityMemberships.uid, uid),
            eq(userCommunityMemberships.communityId, communityId)
          )
        );
    }
  });

  const rows = await withDbRetry(() =>
    db
      .select({ communityId: userCommunityMemberships.communityId })
      .from(userCommunityMemberships)
      .where(eq(userCommunityMemberships.uid, uid))
  );
  return rows.map((r) => r.communityId);
}

function normalizeDisplayProfileId(uid: string): string {
  if (uid.startsWith('demo:')) return uid.slice(5);
  if (uid.startsWith('seed:')) return uid.slice(5);
  return uid;
}

export async function getSidequestLeaderboardSnapshot(params: {
  viewerUid: string | null;
  scope: LeaderboardScope;
  period: LeaderboardPeriod;
  communityId?: string | null;
}): Promise<LeaderboardSnapshot> {
  await ensureSeededLeaderboardData();

  const [profilesRows, membershipRows, friendRows, blockRows, xpRows] = await withDbRetry(() =>
    Promise.all([
      db
        .select({
          uid: userProfiles.uid,
          username: userProfiles.username,
          displayName: userProfiles.displayName,
          avatarUrl: userProfiles.avatarUrl,
        })
        .from(userProfiles),
      db
        .select({
          uid: userCommunityMemberships.uid,
          communityId: userCommunityMemberships.communityId,
        })
        .from(userCommunityMemberships),
      params.viewerUid
        ? db
            .select({
              uid: userFriendships.uid,
              friendUid: userFriendships.friendUid,
            })
            .from(userFriendships)
            .where(
              or(
                eq(userFriendships.uid, params.viewerUid),
                eq(userFriendships.friendUid, params.viewerUid)
              )
            )
        : Promise.resolve([]),
      params.viewerUid
        ? db
            .select({
              uid: userBlocks.uid,
              blockedUserId: userBlocks.blockedUserId,
            })
            .from(userBlocks)
            .where(
              or(
                eq(userBlocks.uid, params.viewerUid),
                eq(userBlocks.blockedUserId, params.viewerUid)
              )
            )
        : Promise.resolve([]),
      db
        .select({
          uid: xpEvents.uid,
          xpAmount: xpEvents.xpAmount,
          createdAt: xpEvents.createdAt,
        })
        .from(xpEvents),
    ])
  );

  const communitiesByUid = new Map<string, string[]>();
  const memberCountByComm = new Map<string, number>();

  for (const row of membershipRows) {
    const arr = communitiesByUid.get(row.uid) ?? [];
    if (!arr.includes(row.communityId)) {
      arr.push(row.communityId);
      communitiesByUid.set(row.uid, arr);
    }
    memberCountByComm.set(row.communityId, (memberCountByComm.get(row.communityId) ?? 0) + 1);
  }

  const viewerCommunityIds = params.viewerUid
    ? communitiesByUid.get(params.viewerUid) ?? []
    : [];

  const availableCommunities: LeaderboardCommunityOption[] = viewerCommunityIds
    .filter((id) => Boolean(VIBE_COMMUNITY_CATALOG[id]))
    .map((id) => ({
      id,
      nameFr: VIBE_COMMUNITY_CATALOG[id].nameFr,
      nameEn: VIBE_COMMUNITY_CATALOG[id].nameEn,
      memberCount: memberCountByComm.get(id) ?? 0,
    }));

  const viewerFriendUids: string[] = [];
  if (params.viewerUid) {
    for (const row of friendRows) {
      if (row.uid === params.viewerUid && row.friendUid !== params.viewerUid) {
        viewerFriendUids.push(row.friendUid);
      } else if (row.friendUid === params.viewerUid && row.uid !== params.viewerUid) {
        viewerFriendUids.push(row.uid);
      }
    }
  }

  const blockedUids: string[] = [];
  if (params.viewerUid) {
    for (const row of blockRows) {
      if (row.uid === params.viewerUid) {
        blockedUids.push(row.blockedUserId);
      } else if (row.blockedUserId === params.viewerUid) {
        blockedUids.push(row.uid);
      }
    }
  }

  const usersMap = new Map<string, LeaderboardUserRecord>();
  for (const row of profilesRows) {
    usersMap.set(row.uid, {
      uid: row.uid,
      profileId: normalizeDisplayProfileId(row.uid),
      username: row.username,
      displayName: row.displayName,
      avatarUrl: row.avatarUrl || '/src/assets/images/avatar_maya_1796588028028.jpg',
      communityIds: communitiesByUid.get(row.uid) ?? [],
    });
  }

  // Ensure any user present in xp_events without a user_profiles row still resolves cleanly if needed
  if (params.viewerUid && !usersMap.has(params.viewerUid)) {
    usersMap.set(params.viewerUid, {
      uid: params.viewerUid,
      profileId: normalizeDisplayProfileId(params.viewerUid),
      username: 'membre.vibe',
      displayName: 'Membre VIBE',
      avatarUrl: '/src/assets/images/avatar_maya_1796588028028.jpg',
      communityIds: viewerCommunityIds,
    });
  }

  const normalizedCommunityId =
    params.scope === 'community' &&
    params.communityId &&
    params.communityId !== 'all' &&
    viewerCommunityIds.includes(params.communityId)
      ? params.communityId
      : params.scope === 'community'
        ? 'all'
        : null;

  const xpRecords: LeaderboardXpEventRecord[] = xpRows.map((row) => ({
    uid: row.uid,
    xpAmount: row.xpAmount,
    createdAt: row.createdAt,
  }));

  const rankThresholds = await getRankThresholdsFromDb();
  const now = new Date();
  const computed = computeLeaderboardEntries({
    users: Array.from(usersMap.values()),
    xpEvents: xpRecords,
    viewerUid: params.viewerUid,
    viewerFriendUids,
    viewerCommunityIds,
    blockedUids,
    scope: params.scope,
    period: params.period,
    selectedCommunityId: normalizedCommunityId,
    rankThresholds,
    now,
  });

  return {
    scope: params.scope,
    period: params.period,
    selectedCommunityId: normalizedCommunityId,
    availableCommunities,
    periodWindowStart: computed.periodWindowStart,
    generatedAt: now.toISOString(),
    entries: computed.entries,
    currentUserEntry: computed.currentUserEntry,
    totalParticipants: computed.entries.length,
  };
}
