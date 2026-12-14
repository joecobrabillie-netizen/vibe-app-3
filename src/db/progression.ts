import { and, desc, eq, gte, inArray, notLike, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  completedQuests,
  discoverCommunityPosts,
  discoverEventRsvps,
  sidequestQuestProgress,
  sidequestQuests,
  unfilteredDiscussionComments,
  unfilteredDiscussions,
  unfilteredPollVotes,
  userBadges,
  userCommunityMemberships,
  vibePointEvents,
  xpEvents,
} from './schema.ts';
import { withDbRetry } from '../logic/dbResilience.ts';
import { ensureSeededLeaderboardData } from './leaderboard.ts';
import { getRankThresholdsFromDb } from './ranks.ts';
import {
  evaluateProgressionBadges,
  getBadgeDefinitionById,
  getQuestVibePointsReward,
  PROGRESSION_BADGES,
  STARTER_XP_BONUS,
  VIBE_POINT_REWARDS,
  type CentralizedProgressionSnapshot,
  type CompletedQuestEntry,
  type RealXpActionType,
  type RealXpEventPayload,
  type UnlockedBadgeRecord,
  type VibePointActionType,
  type VibePointHistoryEntry,
  type XpHistoryEntry,
} from '../logic/progression.ts';
import { DAILY_POST_XP_CAP, POST_XP_REWARD } from '../logic/vibeRules.ts';

export type SerializedProgressionSnapshot = CentralizedProgressionSnapshot;

const SEED_POST_BASELINE_BY_UID: Record<string, number> = {
  'demo:user_maya': 1,
  'demo:user_leo': 1,
  'demo:user_sora': 1,
};

const SEED_VIBE_POINTS_BASELINE_BY_UID: Record<string, number> = {
  'demo:user_maya': 180,
  'demo:user_leo': 110,
  'demo:user_sora': 420,
};

function startOfUtcDay(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0));
}

function normalizePeerProfileId(uid: string): string {
  if (uid.startsWith('demo:')) return uid.slice(5);
  if (uid.startsWith('seed:')) return uid.slice(5);
  return uid;
}

export interface AwardVibePointsParams {
  uid: string;
  actionType: VibePointActionType;
  sourceId: string;
  labelFr: string;
  labelEn: string;
  pointsAmount: number;
  dailyCap?: number;
}

/**
 * Persists a Points VIBE reward idempotently (unique per uid + actionType + sourceId)
 * with an optional UTC-daily cap so repeated clicks/toggles never duplicate rewards.
 */
export async function awardVibePointsIdempotent(params: AwardVibePointsParams): Promise<number> {
  const safeBaseAmount = Math.max(0, Math.floor(params.pointsAmount));
  if (!params.uid || !params.sourceId || safeBaseAmount <= 0) {
    return 0;
  }

  return withDbRetry(() =>
    db.transaction(async (tx) => {
      const [existing] = await tx
        .select({ id: vibePointEvents.id })
        .from(vibePointEvents)
        .where(
          and(
            eq(vibePointEvents.uid, params.uid),
            eq(vibePointEvents.actionType, params.actionType),
            eq(vibePointEvents.sourceId, params.sourceId)
          )
        )
        .limit(1);

      if (existing) {
        return 0;
      }

      let awardAmount = safeBaseAmount;
      if (typeof params.dailyCap === 'number' && params.dailyCap > 0) {
        const dayStart = startOfUtcDay();
        const usedRows = await tx
          .select({ total: sql<number>`coalesce(sum(${vibePointEvents.pointsAmount}), 0)::int` })
          .from(vibePointEvents)
          .where(
            and(
              eq(vibePointEvents.uid, params.uid),
              eq(vibePointEvents.actionType, params.actionType),
              gte(vibePointEvents.createdAt, dayStart)
            )
          );
        const usedToday = Math.max(0, Number(usedRows[0]?.total ?? 0));
        const remaining = Math.max(0, params.dailyCap - usedToday);
        awardAmount = Math.min(safeBaseAmount, remaining);
      }

      if (awardAmount <= 0) {
        return 0;
      }

      const inserted = await tx
        .insert(vibePointEvents)
        .values({
          uid: params.uid,
          actionType: params.actionType,
          sourceId: params.sourceId,
          labelFr: params.labelFr.slice(0, 160),
          labelEn: params.labelEn.slice(0, 160),
          pointsAmount: awardAmount,
        })
        .onConflictDoNothing({
          target: [vibePointEvents.uid, vibePointEvents.actionType, vibePointEvents.sourceId],
        })
        .returning({ id: vibePointEvents.id });

      return inserted.length > 0 ? awardAmount : 0;
    })
  );
}

/**
 * Backfills VIBE Point events idempotently from historical PostgreSQL activity
 * so every existing account starts with accurate, persisted VIBE Points.
 */
async function ensureVibePointsBackfillForUid(uid: string): Promise<void> {
  await withDbRetry(async () => {
    const baseline = SEED_VIBE_POINTS_BASELINE_BY_UID[uid];
    if (baseline && baseline > 0) {
      await db
        .insert(vibePointEvents)
        .values({
          uid,
          actionType: 'starter_bonus',
          sourceId: 'seed_vibe_baseline',
          labelFr: 'Engagement communautaire initial VIBE',
          labelEn: 'Initial VIBE community engagement',
          pointsAmount: baseline,
        })
        .onConflictDoNothing({
          target: [vibePointEvents.uid, vibePointEvents.actionType, vibePointEvents.sourceId],
        });
    }

    const [cqRows, progRows, pollVoteRows, rsvpRows, postXpRows, discRows, commentRows, allQuestRows] =
      await Promise.all([
        db.select().from(completedQuests).where(eq(completedQuests.uid, uid)),
        db
          .select()
          .from(sidequestQuestProgress)
          .where(and(eq(sidequestQuestProgress.uid, uid), eq(sidequestQuestProgress.status, 'completed'))),
        db
          .select({ pollId: unfilteredPollVotes.pollId, createdAt: unfilteredPollVotes.createdAt })
          .from(unfilteredPollVotes)
          .where(eq(unfilteredPollVotes.voterUid, uid)),
        db
          .select({ eventId: discoverEventRsvps.eventId, createdAt: discoverEventRsvps.createdAt })
          .from(discoverEventRsvps)
          .where(eq(discoverEventRsvps.uid, uid)),
        db
          .select()
          .from(xpEvents)
          .where(and(eq(xpEvents.uid, uid), eq(xpEvents.actionType, 'post_published'))),
        db
          .select({
            id: unfilteredDiscussions.id,
            titleFr: unfilteredDiscussions.titleFr,
            titleEn: unfilteredDiscussions.titleEn,
            createdAt: unfilteredDiscussions.createdAt,
          })
          .from(unfilteredDiscussions)
          .where(eq(unfilteredDiscussions.authorUid, uid)),
        db
          .select({
            id: unfilteredDiscussionComments.id,
            createdAt: unfilteredDiscussionComments.createdAt,
          })
          .from(unfilteredDiscussionComments)
          .where(eq(unfilteredDiscussionComments.authorUid, uid)),
        db
          .select({
            id: sidequestQuests.id,
            titleFr: sidequestQuests.titleFr,
            titleEn: sidequestQuests.titleEn,
            difficulty: sidequestQuests.difficulty,
            isCollective: sidequestQuests.isCollective,
          })
          .from(sidequestQuests),
      ]);

    const questMetaMap = new Map(allQuestRows.map((q) => [q.id, q]));
    const pendingInserts: Array<typeof vibePointEvents.$inferInsert> = [];

    const seenCompletedQuests = new Set<string>();
    for (const cq of cqRows) {
      seenCompletedQuests.add(cq.questId);
      const qMeta = questMetaMap.get(cq.questId);
      const isCollective = Boolean(qMeta?.isCollective);
      const diff = (qMeta?.difficulty || cq.difficulty || 'easy') as
        | 'easy'
        | 'medium'
        | 'hard'
        | 'extreme';
      pendingInserts.push({
        uid,
        actionType: isCollective ? 'collective_quest_completed' : 'quest_completed',
        sourceId: cq.questId,
        labelFr: cq.titleFr,
        labelEn: cq.titleEn,
        pointsAmount: getQuestVibePointsReward(diff, isCollective),
        createdAt: cq.completedAt,
      });
    }

    for (const prog of progRows) {
      if (seenCompletedQuests.has(prog.questId)) continue;
      seenCompletedQuests.add(prog.questId);
      const qMeta = questMetaMap.get(prog.questId);
      const isCollective = Boolean(qMeta?.isCollective);
      const diff = (qMeta?.difficulty || 'easy') as 'easy' | 'medium' | 'hard' | 'extreme';
      pendingInserts.push({
        uid,
        actionType: isCollective ? 'collective_quest_completed' : 'quest_completed',
        sourceId: prog.questId,
        labelFr: qMeta?.titleFr ?? 'Quête SIDEQUEST validée',
        labelEn: qMeta?.titleEn ?? 'SIDEQUEST completed',
        pointsAmount: getQuestVibePointsReward(diff, isCollective),
        createdAt: prog.completedAt ?? prog.updatedAt,
      });
    }

    for (const pv of pollVoteRows) {
      pendingInserts.push({
        uid,
        actionType: 'poll_voted',
        sourceId: pv.pollId,
        labelFr: 'Participation à un sondage UNFILTERED',
        labelEn: 'Participated in an UNFILTERED poll',
        pointsAmount: VIBE_POINT_REWARDS.pollVoted,
        createdAt: pv.createdAt,
      });
    }

    for (const rsvp of rsvpRows) {
      pendingInserts.push({
        uid,
        actionType: 'event_rsvp',
        sourceId: rsvp.eventId,
        labelFr: 'Inscription à un événement communautaire',
        labelEn: 'Joined a community event',
        pointsAmount: VIBE_POINT_REWARDS.eventRsvp,
        createdAt: rsvp.createdAt,
      });
    }

    for (const postEv of postXpRows) {
      if (postEv.sourceId.startsWith('seed_hist_')) continue;
      pendingInserts.push({
        uid,
        actionType: 'post_published',
        sourceId: postEv.sourceId,
        labelFr: postEv.labelFr,
        labelEn: postEv.labelEn,
        pointsAmount: VIBE_POINT_REWARDS.postPublished,
        createdAt: postEv.createdAt,
      });
    }

    for (const disc of discRows) {
      if (disc.id.startsWith('disc_') && disc.id.length <= 10) continue; // skip seed disc_1/disc_2
      pendingInserts.push({
        uid,
        actionType: 'discussion_created',
        sourceId: disc.id,
        labelFr: disc.titleFr,
        labelEn: disc.titleEn,
        pointsAmount: VIBE_POINT_REWARDS.discussionCreated,
        createdAt: disc.createdAt,
      });
    }

    for (const comm of commentRows) {
      if (comm.id.startsWith('dcomm_') && comm.id.length <= 12) continue;
      pendingInserts.push({
        uid,
        actionType: 'discussion_commented',
        sourceId: comm.id,
        labelFr: 'Contribution à un débat UNFILTERED',
        labelEn: 'Replied in an UNFILTERED debate',
        pointsAmount: VIBE_POINT_REWARDS.discussionCommented,
        createdAt: comm.createdAt,
      });
    }

    if (pendingInserts.length > 0) {
      await db
        .insert(vibePointEvents)
        .values(pendingInserts)
        .onConflictDoNothing({
          target: [vibePointEvents.uid, vibePointEvents.actionType, vibePointEvents.sourceId],
        });
    }
  });
}

export interface ProgressionQueryOptions {
  /** Optional hint for client-side posts (e.g. session/Firestore posts) only when >= server post count. */
  clientPostsCount?: number;
}

export async function getUserProgression(
  uid: string,
  options: ProgressionQueryOptions = {}
): Promise<SerializedProgressionSnapshot> {
  await ensureSeededLeaderboardData();
  await ensureVibePointsBackfillForUid(uid);

  const [
    eventsRows,
    vibePointRows,
    vibeTotalRows,
    cqRows,
    progCompletedRows,
    allQuestsRows,
    badgesRows,
    totalRows,
    peerTotalsRows,
    membershipRows,
    discoverPostsRows,
    postPointRows,
    rankThresholds,
  ] = await withDbRetry(() =>
    Promise.all([
      db
        .select()
        .from(xpEvents)
        .where(and(eq(xpEvents.uid, uid), notLike(xpEvents.sourceId, 'seed_hist_%')))
        .orderBy(desc(xpEvents.createdAt), desc(xpEvents.id))
        .limit(50),
      db
        .select()
        .from(vibePointEvents)
        .where(and(eq(vibePointEvents.uid, uid), notLike(vibePointEvents.sourceId, 'seed_%')))
        .orderBy(desc(vibePointEvents.createdAt), desc(vibePointEvents.id))
        .limit(50),
      db
        .select({ total: sql<number>`coalesce(sum(${vibePointEvents.pointsAmount}), 0)::int` })
        .from(vibePointEvents)
        .where(eq(vibePointEvents.uid, uid)),
      db
        .select()
        .from(completedQuests)
        .where(eq(completedQuests.uid, uid))
        .orderBy(desc(completedQuests.completedAt), desc(completedQuests.id))
        .limit(100),
      db
        .select()
        .from(sidequestQuestProgress)
        .where(and(eq(sidequestQuestProgress.uid, uid), eq(sidequestQuestProgress.status, 'completed'))),
      db.select().from(sidequestQuests),
      db
        .select()
        .from(userBadges)
        .where(eq(userBadges.uid, uid))
        .orderBy(desc(userBadges.unlockedAt)),
      // Authoritative canonical XP total: sums ALL xp_events rows (identical to SIDEQUEST leaderboard All-Time!)
      db
        .select({ total: sql<number>`coalesce(sum(${xpEvents.xpAmount}), 0)::int` })
        .from(xpEvents)
        .where(eq(xpEvents.uid, uid)),
      db
        .select({
          uid: xpEvents.uid,
          total: sql<number>`coalesce(sum(${xpEvents.xpAmount}), 0)::int`,
        })
        .from(xpEvents)
        .groupBy(xpEvents.uid),
      db
        .select({ communityId: userCommunityMemberships.communityId })
        .from(userCommunityMemberships)
        .where(eq(userCommunityMemberships.uid, uid)),
      db
        .select({ id: discoverCommunityPosts.id })
        .from(discoverCommunityPosts)
        .where(eq(discoverCommunityPosts.authorUid, uid)),
      db
        .select({ sourceId: vibePointEvents.sourceId })
        .from(vibePointEvents)
        .where(and(eq(vibePointEvents.uid, uid), eq(vibePointEvents.actionType, 'post_published'))),
      getRankThresholdsFromDb(),
    ])
  );

  const questCatalogMap = new Map(allQuestsRows.map((q) => [q.id, q]));

  // Unify completed_quests and sidequest_quest_progress (where status = 'completed') cleanly
  const mergedQuestsMap = new Map<string, CompletedQuestEntry>();
  for (const row of cqRows) {
    mergedQuestsMap.set(row.questId, {
      id: `cq_${row.id}`,
      questId: row.questId,
      titleFr: row.titleFr,
      titleEn: row.titleEn,
      scope: row.scope as CompletedQuestEntry['scope'],
      difficulty: row.difficulty as CompletedQuestEntry['difficulty'],
      category: row.category,
      xpAwarded: row.xpAwarded,
      completedAt: row.completedAt.toISOString(),
    });
  }
  for (const row of progCompletedRows) {
    if (mergedQuestsMap.has(row.questId)) continue;
    const qRow = questCatalogMap.get(row.questId);
    mergedQuestsMap.set(row.questId, {
      id: `sqp_${row.id}`,
      questId: row.questId,
      titleFr: qRow?.titleFr ?? row.questId,
      titleEn: qRow?.titleEn ?? row.questId,
      scope: (qRow?.scope ?? 'friend') as CompletedQuestEntry['scope'],
      difficulty: (qRow?.difficulty ?? 'easy') as CompletedQuestEntry['difficulty'],
      category: qRow?.category ?? 'SIDEQUEST',
      xpAwarded: qRow?.xpReward ?? 5,
      completedAt: (row.completedAt ?? row.updatedAt).toISOString(),
    });
  }

  const completedQuestsList = Array.from(mergedQuestsMap.values()).sort(
    (a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt)
  );

  const totalXp = Math.max(0, Number(totalRows[0]?.total ?? 0));
  const vibePoints = Math.max(0, Number(vibeTotalRows[0]?.total ?? 0));

  const postIdsSet = new Set<string>();
  for (const ev of eventsRows) {
    if (ev.actionType === 'post_published') {
      postIdsSet.add(ev.sourceId);
    }
  }
  for (const ev of postPointRows) {
    postIdsSet.add(ev.sourceId);
  }
  for (const dp of discoverPostsRows) {
    postIdsSet.add(dp.id);
  }
  const dbPostsCount = (SEED_POST_BASELINE_BY_UID[uid] ?? 0) + postIdsSet.size;
  const effectivePostsCount = Math.max(dbPostsCount, Math.max(0, Math.floor(options.clientPostsCount ?? 0)));
  const joinedCommunitiesCount = membershipRows.length;
  const completedQuestsCount = completedQuestsList.length;

  // Authoritative badge reconciliation: never allow stale/impossible badges when real metrics don't qualify
  const existingBadgeTimestampMap: Record<string, string> = {};
  for (const b of badgesRows) {
    existingBadgeTimestampMap[b.badgeId] = b.unlockedAt.toISOString();
  }

  const badgeEvaluation = evaluateProgressionBadges(
    {
      xp: totalXp,
      completedQuestsCount,
      postsCount: effectivePostsCount,
      joinedCommunitiesCount,
      rankThresholds,
    },
    existingBadgeTimestampMap
  );

  const validEarnedIds = new Set(badgeEvaluation.unlocked.map((b) => b.definition.id));
  const invalidDbBadgeIds = badgesRows
    .map((b) => b.badgeId)
    .filter((badgeId) => !validEarnedIds.has(badgeId));

  const missingDbBadges = badgeEvaluation.unlocked.filter(
    (b) => !existingBadgeTimestampMap[b.definition.id]
  );

  let finalBadgesRows = badgesRows.filter((b) => validEarnedIds.has(b.badgeId));

  if (invalidDbBadgeIds.length > 0 || missingDbBadges.length > 0) {
    await withDbRetry(async () => {
      if (invalidDbBadgeIds.length > 0) {
        await db
          .delete(userBadges)
          .where(and(eq(userBadges.uid, uid), inArray(userBadges.badgeId, invalidDbBadgeIds)));
      }
      if (missingDbBadges.length > 0) {
        await db
          .insert(userBadges)
          .values(
            missingDbBadges.map((b) => ({
              uid,
              badgeId: b.definition.id,
              rarity: b.definition.rarity,
            }))
          )
          .onConflictDoNothing({
            target: [userBadges.uid, userBadges.badgeId],
          });
      }
    });

    finalBadgesRows = await withDbRetry(() =>
      db
        .select()
        .from(userBadges)
        .where(eq(userBadges.uid, uid))
        .orderBy(desc(userBadges.unlockedAt))
    );
  }

  const unlockedBadges: UnlockedBadgeRecord[] = finalBadgesRows
    .filter((row) => validEarnedIds.has(row.badgeId))
    .map((row) => ({
      badgeId: row.badgeId,
      rarity: row.rarity as UnlockedBadgeRecord['rarity'],
      unlockedAt: row.unlockedAt.toISOString(),
    }));

  const xpHistory: XpHistoryEntry[] = eventsRows.map((row) => ({
    id: `xpe_${row.id}`,
    actionType: row.actionType as RealXpActionType,
    sourceId: row.sourceId,
    labelFr: row.labelFr,
    labelEn: row.labelEn,
    xpAmount: row.xpAmount,
    createdAt: row.createdAt.toISOString(),
  }));

  const vibePointsHistory: VibePointHistoryEntry[] = vibePointRows.map((row) => ({
    id: `vpe_${row.id}`,
    actionType: row.actionType as VibePointActionType,
    sourceId: row.sourceId,
    labelFr: row.labelFr,
    labelEn: row.labelEn,
    pointsAmount: row.pointsAmount,
    createdAt: row.createdAt.toISOString(),
  }));

  const peerXpByProfileId: Record<string, number> = {};
  for (const row of peerTotalsRows) {
    peerXpByProfileId[normalizePeerProfileId(row.uid)] = Math.max(0, Number(row.total ?? 0));
  }
  peerXpByProfileId[normalizePeerProfileId(uid)] = totalXp;

  return {
    totalXp,
    totalRecordedXp: totalXp,
    vibePoints,
    xpHistory,
    vibePointsHistory,
    completedQuests: completedQuestsList,
    completedQuestsCount,
    postsCount: effectivePostsCount,
    joinedCommunitiesCount,
    unlockedBadges,
    rankThresholds,
    peerXpByProfileId,
  };
}

/**
 * Grants the one-time +50 XP & +50 Points VIBE onboarding bonus idempotently.
 */
export async function awardStarterBonusInDb(uid: string): Promise<SerializedProgressionSnapshot> {
  await withDbRetry(async () => {
    await db
      .insert(xpEvents)
      .values({
        uid,
        actionType: 'starter_bonus',
        sourceId: 'onboarding_starter',
        labelFr: 'Bonus de bienvenue VIBE',
        labelEn: 'VIBE welcome starter bonus',
        xpAmount: STARTER_XP_BONUS,
      })
      .onConflictDoNothing({
        target: [xpEvents.uid, xpEvents.actionType, xpEvents.sourceId],
      });

    await db
      .insert(vibePointEvents)
      .values({
        uid,
        actionType: 'starter_bonus',
        sourceId: 'onboarding_starter',
        labelFr: 'Bonus de bienvenue VIBE',
        labelEn: 'VIBE welcome starter bonus',
        pointsAmount: VIBE_POINT_REWARDS.starterBonus,
      })
      .onConflictDoNothing({
        target: [vibePointEvents.uid, vibePointEvents.actionType, vibePointEvents.sourceId],
      });
  });

  return getUserProgression(uid);
}

export async function recordRealXpEvent(
  uid: string,
  payload: RealXpEventPayload
): Promise<SerializedProgressionSnapshot> {
  if (payload.actionType === 'quest_completed') {
    const [catalogQuest] = await withDbRetry(() =>
      db
        .select()
        .from(sidequestQuests)
        .where(eq(sidequestQuests.id, payload.sourceId))
        .limit(1)
    );

    const authoritativeXp = catalogQuest ? catalogQuest.xpReward : payload.xpAmount;
    const authoritativeDiff = (catalogQuest?.difficulty ?? payload.questMeta?.difficulty ?? 'easy') as
      | 'easy'
      | 'medium'
      | 'hard'
      | 'extreme';
    const isCollective = Boolean(catalogQuest?.isCollective);
    const labelFr = catalogQuest?.titleFr ?? payload.labelFr;
    const labelEn = catalogQuest?.titleEn ?? payload.labelEn;

    await withDbRetry(async () => {
      await db
        .insert(xpEvents)
        .values({
          uid,
          actionType: 'quest_completed',
          sourceId: payload.sourceId,
          labelFr,
          labelEn,
          xpAmount: authoritativeXp,
        })
        .onConflictDoNothing({
          target: [xpEvents.uid, xpEvents.actionType, xpEvents.sourceId],
        });

      await db
        .insert(completedQuests)
        .values({
          uid,
          questId: payload.sourceId,
          titleFr: labelFr,
          titleEn: labelEn,
          scope: catalogQuest?.scope ?? payload.questMeta?.scope ?? 'daily',
          difficulty: authoritativeDiff,
          category: catalogQuest?.category ?? payload.questMeta?.category ?? 'SIDEQUEST',
          xpAwarded: authoritativeXp,
        })
        .onConflictDoNothing({
          target: [completedQuests.uid, completedQuests.questId],
        });
    });

    await awardVibePointsIdempotent({
      uid,
      actionType: isCollective ? 'collective_quest_completed' : 'quest_completed',
      sourceId: payload.sourceId,
      labelFr,
      labelEn,
      pointsAmount: getQuestVibePointsReward(authoritativeDiff, isCollective),
    });

    return getUserProgression(uid);
  }

  // post_published: enforce server-side 100 XP/day UTC cap and idempotency
  await withDbRetry(async () => {
    await db.transaction(async (tx) => {
      const [existingEvent] = await tx
        .select({ id: xpEvents.id })
        .from(xpEvents)
        .where(
          and(
            eq(xpEvents.uid, uid),
            eq(xpEvents.actionType, 'post_published'),
            eq(xpEvents.sourceId, payload.sourceId)
          )
        )
        .limit(1);

      if (existingEvent) {
        return;
      }

      const dayStart = startOfUtcDay();
      const usedRows = await tx
        .select({ total: sql<number>`coalesce(sum(${xpEvents.xpAmount}), 0)::int` })
        .from(xpEvents)
        .where(
          and(
            eq(xpEvents.uid, uid),
            eq(xpEvents.actionType, 'post_published'),
            gte(xpEvents.createdAt, dayStart)
          )
        );
      const usedToday = Math.max(0, Number(usedRows[0]?.total ?? 0));
      const remaining = Math.max(0, DAILY_POST_XP_CAP - usedToday);
      const awardedXp = Math.min(POST_XP_REWARD, remaining);

      if (awardedXp > 0) {
        await tx
          .insert(xpEvents)
          .values({
            uid,
            actionType: 'post_published',
            sourceId: payload.sourceId,
            labelFr: payload.labelFr,
            labelEn: payload.labelEn,
            xpAmount: awardedXp,
          })
          .onConflictDoNothing({
            target: [xpEvents.uid, xpEvents.actionType, xpEvents.sourceId],
          });
      }
    });
  });

  await awardVibePointsIdempotent({
    uid,
    actionType: 'post_published',
    sourceId: payload.sourceId,
    labelFr: payload.labelFr,
    labelEn: payload.labelEn,
    pointsAmount: VIBE_POINT_REWARDS.postPublished,
    dailyCap: VIBE_POINT_REWARDS.dailyPostPointsCap,
  });

  return getUserProgression(uid);
}

/**
 * Authoritatively reconciles and persists unlocked badges strictly from real server metrics.
 * Ignores any requested badge IDs whose conditions are not actually satisfied.
 */
export async function syncUnlockedBadgesInDb(
  uid: string,
  badgeIds: string[] = [],
  clientPostsCount?: number
): Promise<UnlockedBadgeRecord[]> {
  // Validate requested badge IDs only against recognized definitions, then rely on authoritative server reconciliation
  void badgeIds.filter((id) => Boolean(getBadgeDefinitionById(id)));
  const progression = await getUserProgression(uid, { clientPostsCount });
  return progression.unlockedBadges;
}

export function getAllProgressionBadgeIds(): string[] {
  return PROGRESSION_BADGES.map((b) => b.id);
}
