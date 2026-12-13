import { and, desc, eq, notLike, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { completedQuests, userBadges, xpEvents } from './schema.ts';
import { withDbRetry } from '../logic/dbResilience.ts';
import {
  getBadgeDefinitionById,
  type CompletedQuestEntry,
  type RealXpActionType,
  type RealXpEventPayload,
  type UnlockedBadgeRecord,
  type XpHistoryEntry,
} from '../logic/progression.ts';

export interface SerializedProgressionSnapshot {
  xpHistory: XpHistoryEntry[];
  completedQuests: CompletedQuestEntry[];
  unlockedBadges: UnlockedBadgeRecord[];
  totalRecordedXp: number;
}

export async function getUserProgression(uid: string): Promise<SerializedProgressionSnapshot> {
  const [eventsRows, questsRows, badgesRows, totalRows] = await withDbRetry(() =>
    Promise.all([
      db
        .select()
        .from(xpEvents)
        .where(and(eq(xpEvents.uid, uid), notLike(xpEvents.sourceId, 'seed_hist_%')))
        .orderBy(desc(xpEvents.createdAt), desc(xpEvents.id))
        .limit(50),
      db
        .select()
        .from(completedQuests)
        .where(eq(completedQuests.uid, uid))
        .orderBy(desc(completedQuests.completedAt), desc(completedQuests.id))
        .limit(50),
      db
        .select()
        .from(userBadges)
        .where(eq(userBadges.uid, uid))
        .orderBy(desc(userBadges.unlockedAt)),
      db
        .select({ total: sql<number>`coalesce(sum(${xpEvents.xpAmount}), 0)::int` })
        .from(xpEvents)
        .where(and(eq(xpEvents.uid, uid), notLike(xpEvents.sourceId, 'seed_hist_%'))),
    ])
  );

  const xpHistory: XpHistoryEntry[] = eventsRows.map((row) => ({
    id: `xpe_${row.id}`,
    actionType: row.actionType as RealXpActionType,
    sourceId: row.sourceId,
    labelFr: row.labelFr,
    labelEn: row.labelEn,
    xpAmount: row.xpAmount,
    createdAt: row.createdAt.toISOString(),
  }));

  const completedQuestsList: CompletedQuestEntry[] = questsRows.map((row) => ({
    id: `cq_${row.id}`,
    questId: row.questId,
    titleFr: row.titleFr,
    titleEn: row.titleEn,
    scope: row.scope as CompletedQuestEntry['scope'],
    difficulty: row.difficulty as CompletedQuestEntry['difficulty'],
    category: row.category,
    xpAwarded: row.xpAwarded,
    completedAt: row.completedAt.toISOString(),
  }));

  const unlockedBadges: UnlockedBadgeRecord[] = badgesRows.map((row) => ({
    badgeId: row.badgeId,
    rarity: row.rarity as UnlockedBadgeRecord['rarity'],
    unlockedAt: row.unlockedAt.toISOString(),
  }));

  const totalRecordedXp = Math.max(0, Number(totalRows[0]?.total ?? 0));

  return {
    xpHistory,
    completedQuests: completedQuestsList,
    unlockedBadges,
    totalRecordedXp,
  };
}

export async function recordRealXpEvent(
  uid: string,
  payload: RealXpEventPayload
): Promise<SerializedProgressionSnapshot> {
  await withDbRetry(async () => {
    await db
      .insert(xpEvents)
      .values({
        uid,
        actionType: payload.actionType,
        sourceId: payload.sourceId,
        labelFr: payload.labelFr,
        labelEn: payload.labelEn,
        xpAmount: payload.xpAmount,
      })
      .onConflictDoNothing({
        target: [xpEvents.uid, xpEvents.actionType, xpEvents.sourceId],
      });

    if (payload.actionType === 'quest_completed') {
      await db
        .insert(completedQuests)
        .values({
          uid,
          questId: payload.sourceId,
          titleFr: payload.labelFr,
          titleEn: payload.labelEn,
          scope: payload.questMeta?.scope ?? 'daily',
          difficulty: payload.questMeta?.difficulty ?? 'easy',
          category: payload.questMeta?.category ?? 'SIDEQUEST',
          xpAwarded: payload.xpAmount,
        })
        .onConflictDoNothing({
          target: [completedQuests.uid, completedQuests.questId],
        });
    }
  });

  return getUserProgression(uid);
}

export async function syncUnlockedBadgesInDb(
  uid: string,
  badgeIds: string[]
): Promise<UnlockedBadgeRecord[]> {
  const validDefinitions = badgeIds
    .map((id) => getBadgeDefinitionById(id))
    .filter((def): def is NonNullable<typeof def> => Boolean(def));

  if (validDefinitions.length > 0) {
    await withDbRetry(() =>
      db
        .insert(userBadges)
        .values(
          validDefinitions.map((def) => ({
            uid,
            badgeId: def.id,
            rarity: def.rarity,
          }))
        )
        .onConflictDoNothing({
          target: [userBadges.uid, userBadges.badgeId],
        })
    );
  }

  const rows = await withDbRetry(() =>
    db
      .select()
      .from(userBadges)
      .where(eq(userBadges.uid, uid))
      .orderBy(desc(userBadges.unlockedAt))
  );

  return rows.map((row) => ({
    badgeId: row.badgeId,
    rarity: row.rarity as UnlockedBadgeRecord['rarity'],
    unlockedAt: row.unlockedAt.toISOString(),
  }));
}
