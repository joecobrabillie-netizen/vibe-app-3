import crypto from 'node:crypto';
import { and, asc, desc, eq, gte, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { formatSafePgError, withDbRetry } from '../logic/dbResilience.ts';
import {
  unfilteredPollOptions,
  unfilteredPolls,
  unfilteredPollVotes,
  type DbPollOptionConfig,
} from './schema.ts';
import {
  buildServerPollPayload,
  canCreatePollWithinRateLimit,
  getPollDurationClosesLabel,
  isPollExpired,
  normalizePollQuestion,
  POLL_CREATE_RATE_LIMIT_MAX,
  POLL_CREATE_RATE_LIMIT_WINDOW_MS,
  type PollCategoryId,
  type PollsSnapshotResponse,
  type ValidatedCreatePollPayload,
} from '../logic/unfilteredPolls.ts';
import { awardVibePointsIdempotent } from './progression.ts';
import { VIBE_POINT_REWARDS } from '../logic/progression.ts';
import type { ReactionKind, SensitivityLevel } from '../types/vibe.ts';

interface SeedPollDefinition {
  id: string;
  creatorId: string;
  creatorName: string;
  creatorUsername: string;
  category: PollCategoryId;
  durationHours: number;
  questionFr: string;
  questionEn: string;
  contextFr: string;
  contextEn: string;
  isQuestionOfTheDay: boolean;
  sensitivity: SensitivityLevel;
  closesLabelFr: string;
  closesLabelEn: string;
  hideResultsBeforeVote: boolean;
  isClosed: boolean;
  status: 'active' | 'hidden' | 'deleted';
  optionsJson: DbPollOptionConfig[];
  reactionsJson: Record<ReactionKind, number>;
  sortOrder: number;
  closedAt: Date | null;
}

const DEFAULT_POLLS_SEED: SeedPollDefinition[] = [
  {
    id: 'poll_qotd',
    creatorId: 'user_sora',
    creatorName: 'Sora',
    creatorUsername: 'sora.admin',
    category: 'society',
    durationHours: 24,
    questionFr: 'Qu’est-ce qui rend un réseau social vraiment sain pour notre génération ?',
    questionEn: 'What actually makes a social space feel healthy for our generation?',
    contextFr: 'Question du jour · Résultats masqués avant ton vote pour éviter tout biais.',
    contextEn: 'Question of the Day · Results stay hidden until you vote to keep responses unbiased.',
    isQuestionOfTheDay: true,
    sensitivity: 'standard',
    closesLabelFr: 'Clôture ce soir à minuit',
    closesLabelEn: 'Closes tonight at midnight',
    hideResultsBeforeVote: true,
    isClosed: false,
    status: 'active',
    optionsJson: [
      {
        id: 'opt_1',
        labelFr: 'Pas d’algorithme addictif, juste des cercles choisis',
        labelEn: 'No addictive feed algorithm, just chosen circles',
        baseVotes: 428,
      },
      {
        id: 'opt_2',
        labelFr: 'Des défis réels qui poussent à sortir de chez soi',
        labelEn: 'Real-world quests that get us offline together',
        baseVotes: 319,
      },
      {
        id: 'opt_3',
        labelFr: 'Une vraie modération humaine contre la toxicité',
        labelEn: 'Real human moderation against toxicity',
        baseVotes: 214,
      },
    ],
    reactionsJson: { spark: 64, clap: 41, fire: 19 },
    sortOrder: 1,
    closedAt: null,
  },
  {
    id: 'poll_2',
    creatorId: 'user_maya',
    creatorName: 'Maya',
    creatorUsername: 'maya.studio',
    category: 'creative',
    durationHours: 72,
    questionFr: 'Comment préférez-vous rencontrer des personnes partageant vos passions ?',
    questionEn: 'How do you prefer meeting people who share your passions?',
    contextFr: 'Sondage hebdomadaire · 15-30 ans · Résultats ouverts en direct.',
    contextEn: 'Weekly poll · Ages 15-30 · Live results visible.',
    isQuestionOfTheDay: false,
    sensitivity: 'standard',
    closesLabelFr: '3 jours restants',
    closesLabelEn: '3 days left',
    hideResultsBeforeVote: false,
    isClosed: false,
    status: 'active',
    optionsJson: [
      {
        id: 'opt_a',
        labelFr: 'Ateliers créatifs en petit groupe (6-10 personnes)',
        labelEn: 'Small creative workshops (6-10 people)',
        baseVotes: 195,
      },
      {
        id: 'opt_b',
        labelFr: 'Projets collaboratifs en ligne sur 1 semaine',
        labelEn: '1-week online collaborative builds',
        baseVotes: 142,
      },
    ],
    reactionsJson: { spark: 28, clap: 17, fire: 6 },
    sortOrder: 2,
    closedAt: null,
  },
  {
    id: 'poll_closed_1',
    creatorId: 'user_sora',
    creatorName: 'Sora',
    creatorUsername: 'sora.admin',
    category: 'culture',
    durationHours: 168,
    questionFr: 'Quel format préfères-tu pour les défis hebdomadaires SIDEQUEST ?',
    questionEn: 'Which format do you prefer for weekly SIDEQUEST challenges?',
    contextFr: 'Sondage clôturé · Résultats finaux archivés pour la communauté.',
    contextEn: 'Closed poll · Final results archived for the community.',
    isQuestionOfTheDay: false,
    sensitivity: 'standard',
    closesLabelFr: 'Sondage terminé',
    closesLabelEn: 'Poll ended',
    hideResultsBeforeVote: true,
    isClosed: true,
    status: 'active',
    optionsJson: [
      {
        id: 'opt_c1',
        labelFr: 'Défis créatifs en duo (photo, son, code)',
        labelEn: 'Duo creative challenges (photo, sound, code)',
        baseVotes: 312,
      },
      {
        id: 'opt_c2',
        labelFr: 'Sorties locales dans des tiers-lieux',
        labelEn: 'Local meetups in creative third places',
        baseVotes: 248,
      },
      {
        id: 'opt_c3',
        labelFr: 'Défis solo 15 minutes sans écran',
        labelEn: '15-minute screen-free solo quests',
        baseVotes: 126,
      },
    ],
    reactionsJson: { spark: 45, clap: 32, fire: 14 },
    sortOrder: 3,
    closedAt: new Date(Date.now() - 48 * 3_600_000),
  },
  {
    id: 'poll_closed_2',
    creatorId: 'user_maya',
    creatorName: 'Maya',
    creatorUsername: 'maya.studio',
    category: 'music',
    durationHours: 72,
    questionFr: 'Quelle tranche horaire est idéale pour les jams créatives du week-end ?',
    questionEn: 'What time slot works best for weekend creative jams?',
    contextFr: 'Sondage clôturé · Créneau retenu par les membres.',
    contextEn: 'Closed poll · Winning slot chosen by members.',
    isQuestionOfTheDay: false,
    sensitivity: 'standard',
    closesLabelFr: 'Terminé il y a 3 jours',
    closesLabelEn: 'Ended 3 days ago',
    hideResultsBeforeVote: false,
    isClosed: true,
    status: 'active',
    optionsJson: [
      {
        id: 'opt_t1',
        labelFr: 'Samedi 17h – 19h',
        labelEn: 'Saturday 5:00 – 7:00 PM',
        baseVotes: 284,
      },
      {
        id: 'opt_t2',
        labelFr: 'Dimanche 15h – 17h',
        labelEn: 'Sunday 3:00 – 5:00 PM',
        baseVotes: 169,
      },
      {
        id: 'opt_t3',
        labelFr: 'Vendredi 20h – 22h',
        labelEn: 'Friday 8:00 – 10:00 PM',
        baseVotes: 97,
      },
    ],
    reactionsJson: { spark: 19, clap: 24, fire: 8 },
    sortOrder: 4,
    closedAt: new Date(Date.now() - 72 * 3_600_000),
  },
];

let seededInitialized = false;

export async function ensureSeededPolls(): Promise<void> {
  if (seededInitialized) return;
  try {
    await withDbRetry(async () => {
      await db
        .insert(unfilteredPolls)
        .values(
          DEFAULT_POLLS_SEED.map((p) => ({
            id: p.id,
            creatorUid: `demo:${p.creatorId}`,
            creatorId: p.creatorId,
            creatorName: p.creatorName,
            creatorUsername: p.creatorUsername,
            category: p.category,
            durationHours: p.durationHours,
            normalizedQuestion: normalizePollQuestion(p.questionFr),
            questionFr: p.questionFr,
            questionEn: p.questionEn,
            contextFr: p.contextFr,
            contextEn: p.contextEn,
            isQuestionOfTheDay: p.isQuestionOfTheDay,
            sensitivity: p.sensitivity,
            closesLabelFr: p.closesLabelFr,
            closesLabelEn: p.closesLabelEn,
            hideResultsBeforeVote: p.hideResultsBeforeVote,
            isClosed: p.isClosed,
            status: p.status,
            optionsJson: p.optionsJson,
            reactionsJson: p.reactionsJson,
            sortOrder: p.sortOrder,
            closedAt: p.closedAt,
          }))
        )
        .onConflictDoNothing({ target: unfilteredPolls.id });

      // Backfill creator & category metadata on pre-existing seeded rows from earlier migration
      for (const p of DEFAULT_POLLS_SEED) {
        await db
          .update(unfilteredPolls)
          .set({
            creatorUid: `demo:${p.creatorId}`,
            creatorId: p.creatorId,
            creatorName: p.creatorName,
            creatorUsername: p.creatorUsername,
            category: p.category,
            durationHours: p.durationHours,
            normalizedQuestion: normalizePollQuestion(p.questionFr),
          })
          .where(
            and(
              eq(unfilteredPolls.id, p.id),
              sql`${unfilteredPolls.creatorUid} IS NULL`
            )
          );
      }

      const seedOptionRows = DEFAULT_POLLS_SEED.flatMap((p) =>
        p.optionsJson.map((opt, idx) => ({
          pollId: p.id,
          optionId: opt.id,
          labelFr: opt.labelFr,
          labelEn: opt.labelEn,
          sortOrder: idx,
        }))
      );

      if (seedOptionRows.length > 0) {
        await db
          .insert(unfilteredPollOptions)
          .values(seedOptionRows)
          .onConflictDoNothing({
            target: [unfilteredPollOptions.pollId, unfilteredPollOptions.optionId],
          });
      }
    });

    seededInitialized = true;
  } catch (error) {
    console.error('Database seed polls failed:', formatSafePgError(error));
    throw new Error('Database query failed. Please try again later.');
  }
}

export async function getUnfilteredPollsSnapshot(
  voterUid: string | null
): Promise<PollsSnapshotResponse> {
  await ensureSeededPolls();

  try {
    const [pollRows, countRows, voterRows] = await withDbRetry(() =>
      Promise.all([
        db
          .select()
          .from(unfilteredPolls)
          .orderBy(asc(unfilteredPolls.sortOrder), desc(unfilteredPolls.createdAt)),
        db
          .select({
            pollId: unfilteredPollVotes.pollId,
            optionId: unfilteredPollVotes.optionId,
            count: sql<number>`count(*)::int`,
          })
          .from(unfilteredPollVotes)
          .groupBy(unfilteredPollVotes.pollId, unfilteredPollVotes.optionId),
        voterUid
          ? db
              .select({
                pollId: unfilteredPollVotes.pollId,
                optionId: unfilteredPollVotes.optionId,
              })
              .from(unfilteredPollVotes)
              .where(eq(unfilteredPollVotes.voterUid, voterUid))
          : Promise.resolve([]),
      ])
    );

    const countMap = new Map<string, number>();
    for (const row of countRows) {
      countMap.set(`${row.pollId}::${row.optionId}`, Math.max(0, Number(row.count ?? 0)));
    }

    const userVotes: Record<string, string> = {};
    for (const row of voterRows) {
      userVotes[row.pollId] = row.optionId;
    }

    const nowMs = Date.now();
    const polls = pollRows.map((row) => {
      const rawOptions = Array.isArray(row.optionsJson) ? row.optionsJson : [];
      const options = rawOptions.map((opt) => ({
        id: opt.id,
        label: { fr: opt.labelFr, en: opt.labelEn },
        votes:
          Math.max(0, Number(opt.baseVotes ?? 0)) + (countMap.get(`${row.id}::${opt.id}`) ?? 0),
      }));

      const votedOptionId = userVotes[row.id] ?? null;

      return buildServerPollPayload(
        {
          id: row.id,
          creatorId: row.creatorId ?? row.creatorUid ?? null,
          creatorName: row.creatorName,
          creatorUsername: row.creatorUsername,
          category: (row.category as PollCategoryId) || 'society',
          durationHours: row.durationHours,
          expiresAt: row.expiresAt ? row.expiresAt.toISOString() : undefined,
          question: { fr: row.questionFr, en: row.questionEn },
          context: { fr: row.contextFr, en: row.contextEn },
          isQuestionOfTheDay: row.isQuestionOfTheDay,
          sensitivity: (row.sensitivity as SensitivityLevel) || 'standard',
          closesLabel: { fr: row.closesLabelFr, en: row.closesLabelEn },
          hideResultsBeforeVote: row.hideResultsBeforeVote,
          isClosed: row.isClosed,
          closedAt: row.closedAt ? row.closedAt.toISOString() : undefined,
          status: (row.status as 'active' | 'hidden' | 'deleted') || 'active',
          options,
          reactions: row.reactionsJson ?? { spark: 0, clap: 0, fire: 0 },
        },
        votedOptionId,
        nowMs
      );
    });

    return {
      polls,
      userVotes,
    };
  } catch (error) {
    console.error('Database load polls failed:', formatSafePgError(error));
    throw new Error('Database query failed. Please try again later.');
  }
}

export type CastVoteResult =
  | { ok: true; snapshot: PollsSnapshotResponse }
  | {
      ok: false;
      code: 'poll_not_found' | 'poll_closed' | 'invalid_option' | 'already_voted';
      error: string;
      snapshot?: PollsSnapshotResponse;
    };

export async function castUnfilteredPollVote(
  voterUid: string,
  pollId: string,
  optionId: string
): Promise<CastVoteResult> {
  await ensureSeededPolls();

  try {
    const rows = await withDbRetry(() =>
      db
        .select()
        .from(unfilteredPolls)
        .where(eq(unfilteredPolls.id, pollId))
        .limit(1)
    );

    const poll = rows[0];
    if (!poll || poll.status !== 'active') {
      return {
        ok: false,
        code: 'poll_not_found',
        error: 'Poll not found.',
      };
    }

    if (poll.isClosed || isPollExpired(poll.expiresAt)) {
      const snapshot = await getUnfilteredPollsSnapshot(voterUid);
      return {
        ok: false,
        code: 'poll_closed',
        error: 'This poll is closed and no longer accepts votes.',
        snapshot,
      };
    }

    const options = Array.isArray(poll.optionsJson) ? poll.optionsJson : [];
    if (!options.some((opt) => opt.id === optionId)) {
      return {
        ok: false,
        code: 'invalid_option',
        error: 'Selected option does not exist for this poll.',
      };
    }

    const inserted = await withDbRetry(() =>
      db
        .insert(unfilteredPollVotes)
        .values({
          pollId,
          voterUid,
          optionId,
        })
        .onConflictDoNothing({
          target: [unfilteredPollVotes.pollId, unfilteredPollVotes.voterUid],
        })
        .returning({ id: unfilteredPollVotes.id })
    );

    const snapshot = await getUnfilteredPollsSnapshot(voterUid);

    if (inserted.length === 0) {
      return {
        ok: false,
        code: 'already_voted',
        error: 'You have already voted on this poll.',
        snapshot,
      };
    }

    await awardVibePointsIdempotent({
      uid: voterUid,
      actionType: 'poll_voted',
      sourceId: pollId,
      labelFr: `Sondage : ${poll.questionFr}`,
      labelEn: `Poll: ${poll.questionEn}`,
      pointsAmount: VIBE_POINT_REWARDS.pollVoted,
    }).catch((err) => {
      console.warn('Non-blocking poll vote VIBE points award warning:', formatSafePgError(err));
    });

    return {
      ok: true,
      snapshot,
    };
  } catch (error) {
    console.error('Database cast poll vote failed:', formatSafePgError(error));
    throw new Error('Database query failed. Please try again later.');
  }
}

export interface CreatePollDbActor {
  voterUid: string;
  creatorId: string;
  creatorName: string;
  creatorUsername: string;
}

export type CreatePollDbResult =
  | { ok: true; pollId: string; snapshot: PollsSnapshotResponse }
  | {
      ok: false;
      code: 'rate_limit_reached' | 'duplicate_poll';
      error: string;
    };

export async function createUnfilteredPollInDb(
  actor: CreatePollDbActor,
  payload: ValidatedCreatePollPayload
): Promise<CreatePollDbResult> {
  await ensureSeededPolls();

  try {
    const nowMs = Date.now();
    const rateWindowStart = new Date(nowMs - POLL_CREATE_RATE_LIMIT_WINDOW_MS);
    const duplicateWindowStart = new Date(nowMs - 24 * 3_600_000);

    const [recentActorPolls, recentSameQuestion] = await withDbRetry(() =>
      Promise.all([
        db
          .select({ createdAt: unfilteredPolls.createdAt })
          .from(unfilteredPolls)
          .where(
            and(
              eq(unfilteredPolls.creatorUid, actor.voterUid),
              gte(unfilteredPolls.createdAt, rateWindowStart)
            )
          ),
        db
          .select({ id: unfilteredPolls.id })
          .from(unfilteredPolls)
          .where(
            and(
              eq(unfilteredPolls.creatorUid, actor.voterUid),
              eq(unfilteredPolls.normalizedQuestion, payload.normalizedQuestion),
              gte(unfilteredPolls.createdAt, duplicateWindowStart)
            )
          )
          .limit(1),
      ])
    );

    const recentTimestamps = recentActorPolls.map((r) => r.createdAt.getTime());
    if (
      !canCreatePollWithinRateLimit(
        recentTimestamps,
        nowMs,
        POLL_CREATE_RATE_LIMIT_MAX,
        POLL_CREATE_RATE_LIMIT_WINDOW_MS
      )
    ) {
      return {
        ok: false,
        code: 'rate_limit_reached',
        error: 'Rate limit reached: maximum 3 polls every 10 minutes.',
      };
    }

    if (recentSameQuestion.length > 0) {
      return {
        ok: false,
        code: 'duplicate_poll',
        error: 'You have already published a poll with this question recently.',
      };
    }

    const pollId = `poll_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const closesLabel = getPollDurationClosesLabel(payload.durationHours);
    const expiresAt = new Date(nowMs + payload.durationHours * 3_600_000);
    const contextFr =
      payload.context ||
      (payload.hideResultsBeforeVote
        ? 'Sondage communauté · Résultats masqués avant ton vote.'
        : 'Sondage communauté · Résultats ouverts en direct.');
    const contextEn =
      payload.context ||
      (payload.hideResultsBeforeVote
        ? 'Community poll · Results stay hidden until you vote.'
        : 'Community poll · Live results visible.');

    const optionsJson: DbPollOptionConfig[] = payload.options.map((label, idx) => ({
      id: `opt_${idx + 1}`,
      labelFr: label,
      labelEn: label,
      baseVotes: 0,
    }));

    await withDbRetry(() =>
      db.transaction(async (tx) => {
        await tx.insert(unfilteredPolls).values({
          id: pollId,
          creatorUid: actor.voterUid,
          creatorId: actor.creatorId,
          creatorName: actor.creatorName,
          creatorUsername: actor.creatorUsername,
          category: payload.category,
          durationHours: payload.durationHours,
          expiresAt,
          normalizedQuestion: payload.normalizedQuestion,
          questionFr: payload.question,
          questionEn: payload.question,
          contextFr,
          contextEn,
          isQuestionOfTheDay: false,
          sensitivity: payload.sensitivity,
          closesLabelFr: closesLabel.fr,
          closesLabelEn: closesLabel.en,
          hideResultsBeforeVote: payload.hideResultsBeforeVote,
          isClosed: false,
          status: 'active',
          optionsJson,
          reactionsJson: { spark: 0, clap: 0, fire: 0 },
          sortOrder: 0,
          closedAt: null,
        });

        await tx.insert(unfilteredPollOptions).values(
          optionsJson.map((opt, idx) => ({
            pollId,
            optionId: opt.id,
            labelFr: opt.labelFr,
            labelEn: opt.labelEn,
            sortOrder: idx,
          }))
        );
      })
    );

    const snapshot = await getUnfilteredPollsSnapshot(actor.voterUid);
    return {
      ok: true,
      pollId,
      snapshot,
    };
  } catch (error) {
    console.error('Database create poll failed:', formatSafePgError(error));
    throw new Error('Database query failed. Please try again later.');
  }
}
