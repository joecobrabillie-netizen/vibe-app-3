import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import { sidequestRankConfig } from './schema.ts';
import { withDbRetry } from '../logic/dbResilience.ts';
import {
  DEFAULT_RANK_THRESHOLDS,
  normalizeRankThresholds,
  RANK_TIER_ORDER,
  type RankThresholdsMap,
  type RankTier,
  validateRankThresholds,
} from '../logic/vibeRules.ts';

let ensureDefaultPromise: Promise<void> | null = null;

export async function ensureDefaultRankThresholds(): Promise<void> {
  if (!ensureDefaultPromise) {
    ensureDefaultPromise = withDbRetry(async () => {
      const existing = await db.select().from(sidequestRankConfig);
      const existingTiers = new Set(existing.map((r) => r.tier));
      for (const tier of RANK_TIER_ORDER) {
        if (!existingTiers.has(tier)) {
          await db
            .insert(sidequestRankConfig)
            .values({
              tier,
              minXp: DEFAULT_RANK_THRESHOLDS[tier],
              updatedByUid: 'system:seed',
            })
            .onConflictDoNothing({ target: sidequestRankConfig.tier });
        }
      }
    }).catch((err) => {
      ensureDefaultPromise = null;
      throw err;
    });
  }
  return ensureDefaultPromise;
}

export async function getRankConfigFromDb(): Promise<{
  thresholds: RankThresholdsMap;
  updatedAt: string | null;
}> {
  await ensureDefaultRankThresholds();
  const rows = await withDbRetry(() => db.select().from(sidequestRankConfig));
  const raw: Partial<Record<RankTier, number>> = {};
  let latestUpdatedMs = 0;

  for (const row of rows) {
    if ((RANK_TIER_ORDER as readonly string[]).includes(row.tier)) {
      raw[row.tier as RankTier] = row.minXp;
      const ms = row.updatedAt ? new Date(row.updatedAt).getTime() : 0;
      if (ms > latestUpdatedMs) latestUpdatedMs = ms;
    }
  }

  return {
    thresholds: normalizeRankThresholds(raw),
    updatedAt: latestUpdatedMs > 0 ? new Date(latestUpdatedMs).toISOString() : null,
  };
}

export async function getRankThresholdsFromDb(): Promise<RankThresholdsMap> {
  const config = await getRankConfigFromDb();
  return config.thresholds;
}

export async function updateRankThresholdsInDb(
  candidate: unknown,
  updatedByUid: string
): Promise<
  | { ok: true; thresholds: RankThresholdsMap; updatedAt: string }
  | { ok: false; errorKey: string; tier?: RankTier }
> {
  await ensureDefaultRankThresholds();
  const validation = validateRankThresholds(candidate);
  if (!validation.ok) {
    return { ok: false, errorKey: validation.errorKey, tier: validation.tier };
  }

  const now = new Date();
  await withDbRetry(async () => {
    for (const tier of RANK_TIER_ORDER) {
      await db
        .insert(sidequestRankConfig)
        .values({
          tier,
          minXp: validation.thresholds[tier],
          updatedByUid,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: sidequestRankConfig.tier,
          set: {
            minXp: validation.thresholds[tier],
            updatedByUid,
            updatedAt: now,
          },
        });
    }
  });

  return {
    ok: true,
    thresholds: validation.thresholds,
    updatedAt: now.toISOString(),
  };
}

export async function resetRankThresholdsInDb(updatedByUid: string): Promise<{
  thresholds: RankThresholdsMap;
  updatedAt: string;
}> {
  await ensureDefaultRankThresholds();
  const now = new Date();
  await withDbRetry(async () => {
    for (const tier of RANK_TIER_ORDER) {
      await db
        .update(sidequestRankConfig)
        .set({
          minXp: DEFAULT_RANK_THRESHOLDS[tier],
          updatedByUid,
          updatedAt: now,
        })
        .where(eq(sidequestRankConfig.tier, tier));
    }
  });
  return {
    thresholds: { ...DEFAULT_RANK_THRESHOLDS },
    updatedAt: now.toISOString(),
  };
}
