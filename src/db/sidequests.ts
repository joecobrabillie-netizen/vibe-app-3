import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { getUserProgression, type SerializedProgressionSnapshot } from './progression.ts';
import {
  completedQuests,
  sidequestQuestProgress,
  sidequestQuests,
  vibePointEvents,
  xpEvents,
  type DbQuestConditionItem,
  type SidequestQuestRow,
} from './schema.ts';
import { withDbRetry } from '../logic/dbResilience.ts';
import {
  ensureSeededCollectiveQuests,
  getCollectiveSnapshotData,
} from './collectiveQuests.ts';
import {
  clampTargetSteps,
  isQuestExpired,
  validateCreateSidequestInput,
  type CreateSidequestErrorKey,
  type CreateSidequestInput,
  type ServerQuestProgressPayload,
  type SidequestsSnapshotResponse,
} from '../logic/sidequests.ts';
import { getQuestVibePointsReward } from '../logic/progression.ts';
import { makeId } from '../logic/vibeRules.ts';
import type {
  CollectiveQuestCadence,
  Quest,
  QuestDifficulty,
  QuestScope,
} from '../types/vibe.ts';

interface SeedSidequestDef {
  id: string;
  creatorId: string;
  titleFr: string;
  titleEn: string;
  descriptionFr: string;
  descriptionEn: string;
  detailedDescriptionFr: string;
  detailedDescriptionEn: string;
  scope: QuestScope;
  difficulty: QuestDifficulty;
  category: string;
  xpReward: number;
  durationLabelFr: string;
  durationLabelEn: string;
  deadlineLabelFr: string;
  deadlineLabelEn: string;
  expiresOffsetHours: number;
  objectiveLabelFr: string;
  objectiveLabelEn: string;
  targetSteps: number;
  conditions: DbQuestConditionItem[];
  participantsBase: number;
  sortOrder: number;
}

const DEFAULT_SIDEQUESTS_SEED: SeedSidequestDef[] = [
  {
    id: 'quest_daily_1',
    creatorId: 'user_sora',
    titleFr: 'Capturer une lumière bleue de fin de journée',
    titleEn: 'Capture a blue-hour street moment',
    descriptionFr:
      'Prends une photo sans filtre dans ton quartier et partage une phrase sur ce que tu ressens.',
    descriptionEn:
      'Take an unfiltered dusk photo in your neighborhood and share one honest sentence about it.',
    detailedDescriptionFr:
      'Sors quelques minutes au crépuscule, observe les contrastes du ciel et capture un cliché brut sans retouche lourde. Partage ensuite ton ressenti dans la communauté Photo & Cinéma pour inspirer les autres membres.',
    detailedDescriptionEn:
      'Step outside around dusk, watch the sky contrast, and take a raw candid photo without heavy filters. Share what the moment felt like inside Photo & Cinema.',
    scope: 'daily',
    difficulty: 'easy',
    category: 'Photo & Cinéma',
    xpReward: 5,
    durationLabelFr: '24 heures',
    durationLabelEn: '24 hours',
    deadlineLabelFr: 'Expire dans 8h',
    deadlineLabelEn: 'Ends in 8h',
    expiresOffsetHours: 8,
    objectiveLabelFr: '1 cliché lumière bleue capturé',
    objectiveLabelEn: '1 blue-hour photo captured',
    targetSteps: 1,
    conditions: [
      {
        fr: 'Rejoindre la mission avant la fin du compteur de 24h.',
        en: 'Join the mission before the 24-hour window closes.',
      },
      {
        fr: 'Capturer une photo authentique sans filtre ni lien externe.',
        en: 'Take an authentic photo with no heavy filters or external links.',
      },
      {
        fr: 'Rédiger une courte légende sincère sur le moment vécu.',
        en: 'Write one honest sentence describing the moment.',
      },
    ],
    participantsBase: 312,
    sortOrder: 1,
  },
  {
    id: 'quest_weekly_1',
    creatorId: 'user_maya',
    titleFr: 'Créer un morceau de 45 secondes à deux',
    titleEn: 'Co-create a 45-second sound sketch',
    descriptionFr:
      'Trouve un membre dans Midnight Synths et assemblez un sample ensemble cette semaine.',
    descriptionEn:
      'Pair up with someone in Midnight Synths and layer one shared audio sketch this week.',
    detailedDescriptionFr:
      'Collabore avec un autre créateur sonore de VIBE pour enregistrer une esquisse musicale de 45 secondes. L’un pose la base rythmique ou les accords, l’autre ajoute une texture mélodique ou vocale.',
    detailedDescriptionEn:
      'Team up with another VIBE sound creator to record a 45-second sketch. One member lays down drums or chords, the other layers a melody or vocal texture.',
    scope: 'weekly',
    difficulty: 'medium',
    category: 'Musique & Prod',
    xpReward: 25,
    durationLabelFr: '7 jours',
    durationLabelEn: '7 days',
    deadlineLabelFr: '4 jours restants',
    deadlineLabelEn: '4 days left',
    expiresOffsetHours: 4 * 24,
    objectiveLabelFr: '3 étapes de co-création musicale',
    objectiveLabelEn: '3 music co-creation milestones',
    targetSteps: 3,
    conditions: [
      {
        fr: 'Trouver un binôme dans la communauté Midnight Synths.',
        en: 'Pair up with a collaborator in Midnight Synths.',
      },
      {
        fr: 'Enregistrer une boucle de base et une piste complémentaire (45s).',
        en: 'Record a base loop and one complementary layer (45s).',
      },
      {
        fr: 'Valider le mix final et noter le BPM du projet.',
        en: 'Finalize the sketch mix and note your project BPM.',
      },
    ],
    participantsBase: 148,
    sortOrder: 2,
  },
  {
    id: 'quest_global_1',
    creatorId: 'user_sora',
    titleFr: 'Défi Zéro Scroll Passif · 48h',
    titleEn: 'Zero Passive Scroll · 48h Challenge',
    descriptionFr:
      'Remplace 30 minutes de scroll par une création manuelle, une sortie ou un appel vocal avec un ami.',
    descriptionEn:
      'Swap 30 minutes of passive scrolling for hands-on making, a walk, or calling a friend.',
    detailedDescriptionFr:
      'Pendant 48 heures consécutives, coupe le défilement automatique le soir et consacre au moins 30 minutes par session à une activité réelle : dessin, lecture, instrument ou marche en extérieur.',
    detailedDescriptionEn:
      'Across 48 consecutive hours, cut passive evening scrolling and dedicate at least 30 minutes per session to tactile making, reading, playing music, or walking outdoors.',
    scope: 'global',
    difficulty: 'hard',
    category: 'Bien-être & Culture',
    xpReward: 25,
    durationLabelFr: '48 heures',
    durationLabelEn: '48 hours',
    deadlineLabelFr: 'Défi international · 48h',
    deadlineLabelEn: 'Global challenge · 48h',
    expiresOffsetHours: 2 * 24,
    objectiveLabelFr: '2 sessions de 30 min hors écran',
    objectiveLabelEn: '2 screen-free 30-minute sessions',
    targetSteps: 2,
    conditions: [
      {
        fr: 'Activer un créneau de 30 min sans scroll passif (Jour 1).',
        en: 'Complete one 30-min passive-scroll-free block (Day 1).',
      },
      {
        fr: 'Renouveler la session créative ou sportive le lendemain (Jour 2).',
        en: 'Repeat a creative or outdoor session on Day 2.',
      },
      {
        fr: 'Partager ton ressenti positif à la fin des 48h.',
        en: 'Share your takeaway at the end of the 48 hours.',
      },
    ],
    participantsBase: 1840,
    sortOrder: 3,
  },
  {
    id: 'quest_extreme_1',
    creatorId: 'user_sora',
    titleFr: 'Sprint Studio 72h : Zine ou EP 3 titres',
    titleEn: '72h Studio Sprint: Mini Zine or 3-Track EP',
    descriptionFr:
      'Produis un projet complet en 3 jours (3 planches illustrées, 3 démos ou 3 prototypes).',
    descriptionEn:
      'Produce a complete 3-part creative project in 72 hours (3 zine spreads, demos, or prototypes).',
    detailedDescriptionFr:
      'Le défi ultime SIDEQUEST pour repousser ta régularité créative : planifie le concept le jour 1, produis la matière brute le jour 2, finalise et publie ton rendu le jour 3 sans jamais brûler les étapes.',
    detailedDescriptionEn:
      'The flagship SIDEQUEST marathon to push your creative consistency: map out your concept on day 1, produce raw drafts on day 2, and finalize your showcase on day 3.',
    scope: 'global',
    difficulty: 'extreme',
    category: 'Création',
    xpReward: 50,
    durationLabelFr: '72 heures',
    durationLabelEn: '72 hours',
    deadlineLabelFr: '72 heures',
    deadlineLabelEn: '72 hours',
    expiresOffsetHours: 3 * 24,
    objectiveLabelFr: '3 pièces créatives livrées en 72h',
    objectiveLabelEn: '3 creative pieces delivered in 72h',
    targetSteps: 3,
    conditions: [
      {
        fr: 'Définir le thème et la palette du projet dès le démarrage.',
        en: 'Lock your project theme and palette at kickoff.',
      },
      {
        fr: 'Réaliser 3 créations originales cohérentes étape par étape.',
        en: 'Produce 3 cohesive original pieces step by step.',
      },
      {
        fr: 'Publier un résumé de ton processus créatif sur VIBE.',
        en: 'Post a behind-the-scenes summary on VIBE.',
      },
    ],
    participantsBase: 92,
    sortOrder: 4,
  },
  {
    id: 'quest_friend_1',
    creatorId: 'user_leo',
    titleFr: 'Échanger 3 recommandations culturelles avec un proche',
    titleEn: 'Swap 3 cultural picks with a friend',
    descriptionFr:
      'Un album, un film et un lieu réel à tester cette semaine entre amis.',
    descriptionEn:
      'Share one album, one film, and one real-world spot to visit with friends.',
    detailedDescriptionFr:
      'Prends le temps d’écrire à un ami proche sur VIBE pour vous recommander trois coups de cœur culturels hors des tendances virales : un album marquant, un film et un lieu convivial de votre ville.',
    detailedDescriptionEn:
      'Message a close friend on VIBE to exchange three thoughtful cultural picks beyond viral trends: an album, a film, and a cozy local spot.',
    scope: 'friend',
    difficulty: 'easy',
    category: 'Culture',
    xpReward: 5,
    durationLabelFr: '7 jours',
    durationLabelEn: '7 days',
    deadlineLabelFr: 'Complétée',
    deadlineLabelEn: 'Completed',
    expiresOffsetHours: 7 * 24,
    objectiveLabelFr: '3 recommandations partagées',
    objectiveLabelEn: '3 cultural picks shared',
    targetSteps: 3,
    conditions: [
      {
        fr: 'Choisir 1 album et 1 film coup de cœur.',
        en: 'Pick 1 favorite album and 1 film.',
      },
      {
        fr: 'Proposer 1 lieu culturel ou café créatif local.',
        en: 'Suggest 1 real-world cultural venue or creative spot.',
      },
      {
        fr: 'Envoyer la sélection à un ami VIBE.',
        en: 'Send the selection to a VIBE friend.',
      },
    ],
    participantsBase: 64,
    sortOrder: 5,
  },
  {
    id: 'quest_expired_1',
    creatorId: 'user_maya',
    titleFr: 'Archive Studio · Session photo nocturne d’hiver',
    titleEn: 'Studio Archive · Winter Night Photo Session',
    descriptionFr:
      'Mission éphémère terminée : capture les lumières néon et reflets de pluie en ville.',
    descriptionEn:
      'Ended flash mission: capture city neon lights and rain reflections.',
    detailedDescriptionFr:
      'Cette mission temporaire de 12 heures est désormais clôturée. Consulte les conditions archivées pour préparer les prochains sprints photo.',
    detailedDescriptionEn:
      'This 12-hour flash mission has now closed. Review the archived conditions to prepare for upcoming photo sprints.',
    scope: 'daily',
    difficulty: 'medium',
    category: 'Photo & Cinéma',
    xpReward: 25,
    durationLabelFr: '12 heures',
    durationLabelEn: '12 hours',
    deadlineLabelFr: 'Expirée',
    deadlineLabelEn: 'Expired',
    expiresOffsetHours: -12,
    objectiveLabelFr: '2 clichés nocturnes archivés',
    objectiveLabelEn: '2 night shots archived',
    targetSteps: 2,
    conditions: [
      {
        fr: 'Rejoindre le sprint avant la clôture du chrono de 12h.',
        en: 'Join the sprint before the 12-hour deadline.',
      },
      {
        fr: 'Capturer 2 photos urbaines avec reflets lumineux.',
        en: 'Capture 2 urban shots with light reflections.',
      },
    ],
    participantsBase: 215,
    sortOrder: 6,
  },
];

let seedPromise: Promise<void> | null = null;

export async function ensureSeededSidequests(): Promise<void> {
  if (!seedPromise) {
    seedPromise = withDbRetry(async () => {
      const now = Date.now();
      for (const item of DEFAULT_SIDEQUESTS_SEED) {
        const expiresAt = new Date(now + item.expiresOffsetHours * 3_600_000);
        await db
          .insert(sidequestQuests)
          .values({
            id: item.id,
            creatorUid: `demo:${item.creatorId}`,
            creatorId: item.creatorId,
            titleFr: item.titleFr,
            titleEn: item.titleEn,
            descriptionFr: item.descriptionFr,
            descriptionEn: item.descriptionEn,
            detailedDescriptionFr: item.detailedDescriptionFr,
            detailedDescriptionEn: item.detailedDescriptionEn,
            scope: item.scope,
            difficulty: item.difficulty,
            category: item.category,
            xpReward: item.xpReward,
            durationLabelFr: item.durationLabelFr,
            durationLabelEn: item.durationLabelEn,
            deadlineLabelFr: item.deadlineLabelFr,
            deadlineLabelEn: item.deadlineLabelEn,
            expiresAt,
            objectiveLabelFr: item.objectiveLabelFr,
            objectiveLabelEn: item.objectiveLabelEn,
            targetSteps: item.targetSteps,
            conditionsJson: item.conditions,
            participantsBase: item.participantsBase,
            isArchived: false,
            sortOrder: item.sortOrder,
          })
          .onConflictDoNothing({ target: sidequestQuests.id });
      }

      // Preserve demo:user_maya initial completed quest in PostgreSQL idempotently
      await db
        .insert(sidequestQuestProgress)
        .values({
          uid: 'demo:user_maya',
          questId: 'quest_friend_1',
          status: 'completed',
          currentStep: 3,
          targetSteps: 3,
          completedAt: new Date(now - 24 * 3_600_000),
        })
        .onConflictDoNothing({
          target: [sidequestQuestProgress.uid, sidequestQuestProgress.questId],
        });
    }).catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

function serializeQuestRow(row: SidequestQuestRow, participantExtra: number): Quest {
  const cadence =
    row.collectiveCadence === 'daily' ||
    row.collectiveCadence === 'weekly' ||
    row.collectiveCadence === 'event'
      ? (row.collectiveCadence as CollectiveQuestCadence)
      : null;

  return {
    id: row.id,
    title: { fr: row.titleFr, en: row.titleEn },
    description: { fr: row.descriptionFr, en: row.descriptionEn },
    detailedDescription: {
      fr: row.detailedDescriptionFr || row.descriptionFr,
      en: row.detailedDescriptionEn || row.descriptionEn,
    },
    scope: row.scope as QuestScope,
    difficulty: row.difficulty as QuestDifficulty,
    xpReward: row.xpReward,
    creatorId: row.creatorId,
    participantsCount: Math.max(0, row.participantsBase + participantExtra),
    category: row.category,
    deadlineLabel: { fr: row.deadlineLabelFr, en: row.deadlineLabelEn },
    durationLabel: { fr: row.durationLabelFr, en: row.durationLabelEn },
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    objectiveLabel: { fr: row.objectiveLabelFr, en: row.objectiveLabelEn },
    targetSteps: clampTargetSteps(row.targetSteps),
    conditions: Array.isArray(row.conditionsJson) ? row.conditionsJson : [],
    isCollective: Boolean(row.isCollective),
    collectiveCadence: cadence,
    communityId: row.communityId ?? null,
    isArchived: row.isArchived,
  };
}

export async function getSidequestsSnapshot(uid: string | null): Promise<SidequestsSnapshotResponse> {
  await Promise.all([ensureSeededSidequests(), ensureSeededCollectiveQuests()]);

  const [questRows, participantCounts, progressRows, completedRows] = await withDbRetry(() =>
    Promise.all([
      db
        .select()
        .from(sidequestQuests)
        .where(eq(sidequestQuests.isArchived, false))
        .orderBy(asc(sidequestQuests.sortOrder), desc(sidequestQuests.createdAt)),
      db
        .select({
          questId: sidequestQuestProgress.questId,
          count: sql<number>`count(*)::int`,
        })
        .from(sidequestQuestProgress)
        .groupBy(sidequestQuestProgress.questId),
      uid
        ? db.select().from(sidequestQuestProgress).where(eq(sidequestQuestProgress.uid, uid))
        : Promise.resolve([]),
      uid ? db.select().from(completedQuests).where(eq(completedQuests.uid, uid)) : Promise.resolve([]),
    ])
  );

  const extraCountByQuest = new Map<string, number>();
  for (const row of participantCounts) {
    extraCountByQuest.set(row.questId, Math.max(0, Number(row.count ?? 0)));
  }

  const questMap = new Map<string, SidequestQuestRow>();
  for (const q of questRows) {
    questMap.set(q.id, q);
  }

  const progressByQuestId: Record<string, ServerQuestProgressPayload> = {};
  for (const row of progressRows) {
    const qRow = questMap.get(row.questId);
    const targetSteps = clampTargetSteps(qRow?.targetSteps ?? row.targetSteps);
    const isCompleted = row.status === 'completed';
    progressByQuestId[row.questId] = {
      questId: row.questId,
      status: isCompleted ? 'completed' : 'in_progress',
      currentStep: isCompleted ? targetSteps : Math.min(targetSteps, Math.max(0, row.currentStep)),
      targetSteps,
      joinedAt: row.joinedAt.toISOString(),
      completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    };
  }

  // Merge any historical completed_quests rows so completed quests stay locked forever
  for (const cq of completedRows) {
    const qRow = questMap.get(cq.questId);
    const targetSteps = clampTargetSteps(qRow?.targetSteps ?? 1);
    const existing = progressByQuestId[cq.questId];
    if (!existing || existing.status !== 'completed') {
      progressByQuestId[cq.questId] = {
        questId: cq.questId,
        status: 'completed',
        currentStep: targetSteps,
        targetSteps,
        joinedAt: cq.completedAt.toISOString(),
        completedAt: cq.completedAt.toISOString(),
      };
    }
  }

  // Subtract 1 from maya's seeded completion on quest_friend_1 so participants count doesn't jump unnecessarily
  const quests = questRows.map((row) => {
    const rawExtra = extraCountByQuest.get(row.id) ?? 0;
    const adjustedExtra = row.id === 'quest_friend_1' ? Math.max(0, rawExtra - 1) : rawExtra;
    return serializeQuestRow(row, adjustedExtra);
  });

  const collectiveData = await getCollectiveSnapshotData(uid, questMap);

  return {
    quests,
    progressByQuestId,
    collectiveTeamsByQuestId: collectiveData.collectiveTeamsByQuestId,
    myPendingInvites: collectiveData.myPendingInvites,
    communityDirectory: collectiveData.communityDirectory,
  };
}

export type SidequestActionFailure =
  | { ok: false; statusCode: 400 | 403 | 404 | 409; error: string }
  | {
      ok: true;
      snapshot: SidequestsSnapshotResponse;
      progression?: SerializedProgressionSnapshot;
    };

export async function joinSidequestInDb(
  uid: string,
  questId: string
): Promise<SidequestActionFailure> {
  await ensureSeededSidequests();

  const [quest] = await withDbRetry(() =>
    db.select().from(sidequestQuests).where(eq(sidequestQuests.id, questId)).limit(1)
  );
  if (!quest || quest.isArchived) {
    return { ok: false, statusCode: 404, error: 'quest_not_found' };
  }

  const [existingCompleted, existingProgress] = await withDbRetry(() =>
    Promise.all([
      db
        .select()
        .from(completedQuests)
        .where(and(eq(completedQuests.uid, uid), eq(completedQuests.questId, questId)))
        .limit(1),
      db
        .select()
        .from(sidequestQuestProgress)
        .where(and(eq(sidequestQuestProgress.uid, uid), eq(sidequestQuestProgress.questId, questId)))
        .limit(1),
    ])
  );

  if (existingCompleted.length > 0 || existingProgress[0]?.status === 'completed') {
    return { ok: false, statusCode: 409, error: 'already_completed' };
  }
  if (isQuestExpired(quest.expiresAt ? quest.expiresAt.toISOString() : null)) {
    return { ok: false, statusCode: 403, error: 'quest_expired' };
  }

  const targetSteps = clampTargetSteps(quest.targetSteps);
  await withDbRetry(() =>
    db
      .insert(sidequestQuestProgress)
      .values({
        uid,
        questId,
        status: 'in_progress',
        currentStep: 0,
        targetSteps,
      })
      .onConflictDoNothing({
        target: [sidequestQuestProgress.uid, sidequestQuestProgress.questId],
      })
  );

  const snapshot = await getSidequestsSnapshot(uid);
  return { ok: true, snapshot };
}

export async function advanceSidequestStepInDb(
  uid: string,
  questId: string,
  delta: number = 1
): Promise<SidequestActionFailure> {
  await ensureSeededSidequests();

  const [quest] = await withDbRetry(() =>
    db.select().from(sidequestQuests).where(eq(sidequestQuests.id, questId)).limit(1)
  );
  if (!quest || quest.isArchived) {
    return { ok: false, statusCode: 404, error: 'quest_not_found' };
  }
  if (isQuestExpired(quest.expiresAt ? quest.expiresAt.toISOString() : null)) {
    return { ok: false, statusCode: 403, error: 'quest_expired' };
  }

  const targetSteps = clampTargetSteps(quest.targetSteps);
  const safeDelta = Number.isFinite(delta) ? Math.max(1, Math.min(targetSteps, Math.floor(delta))) : 1;

  const outcome = await withDbRetry(() =>
    db.transaction(async (tx) => {
      const [alreadyCq] = await tx
        .select()
        .from(completedQuests)
        .where(and(eq(completedQuests.uid, uid), eq(completedQuests.questId, questId)))
        .limit(1);
      if (alreadyCq) {
        return { error: 'already_completed' as const };
      }

      const [existing] = await tx
        .select()
        .from(sidequestQuestProgress)
        .where(and(eq(sidequestQuestProgress.uid, uid), eq(sidequestQuestProgress.questId, questId)))
        .limit(1);

      if (existing?.status === 'completed') {
        return { error: 'already_completed' as const };
      }

      const currentStep = existing ? Math.max(0, existing.currentStep) : 0;
      const nextStep = Math.min(targetSteps, currentStep + safeDelta);

      if (!existing) {
        await tx
          .insert(sidequestQuestProgress)
          .values({
            uid,
            questId,
            status: 'in_progress',
            currentStep: nextStep,
            targetSteps,
          })
          .onConflictDoUpdate({
            target: [sidequestQuestProgress.uid, sidequestQuestProgress.questId],
            set: {
              currentStep: nextStep,
              targetSteps,
              updatedAt: new Date(),
            },
          });
      } else {
        await tx
          .update(sidequestQuestProgress)
          .set({
            currentStep: nextStep,
            targetSteps,
            updatedAt: new Date(),
          })
          .where(eq(sidequestQuestProgress.id, existing.id));
      }

      return { error: null };
    })
  );

  if (outcome.error === 'already_completed') {
    return { ok: false, statusCode: 409, error: 'already_completed' };
  }

  const snapshot = await getSidequestsSnapshot(uid);
  return { ok: true, snapshot };
}

export async function completeSidequestInDb(
  uid: string,
  questId: string
): Promise<SidequestActionFailure> {
  await ensureSeededSidequests();

  const [quest] = await withDbRetry(() =>
    db.select().from(sidequestQuests).where(eq(sidequestQuests.id, questId)).limit(1)
  );
  if (!quest || quest.isArchived) {
    return { ok: false, statusCode: 404, error: 'quest_not_found' };
  }
  if (quest.isCollective) {
    return { ok: false, statusCode: 400, error: 'use_collective_validation' };
  }
  if (isQuestExpired(quest.expiresAt ? quest.expiresAt.toISOString() : null)) {
    return { ok: false, statusCode: 403, error: 'quest_expired' };
  }

  const targetSteps = clampTargetSteps(quest.targetSteps);

  const txResult = await withDbRetry(() =>
    db.transaction(async (tx) => {
      const [existingCq] = await tx
        .select()
        .from(completedQuests)
        .where(and(eq(completedQuests.uid, uid), eq(completedQuests.questId, questId)))
        .limit(1);

      const [existingProg] = await tx
        .select()
        .from(sidequestQuestProgress)
        .where(and(eq(sidequestQuestProgress.uid, uid), eq(sidequestQuestProgress.questId, questId)))
        .limit(1);

      if (existingCq || existingProg?.status === 'completed') {
        return { ok: false as const, statusCode: 409 as const, error: 'already_completed' };
      }

      const currentStep = existingProg?.currentStep ?? 0;
      if (targetSteps > 1 && currentStep < targetSteps) {
        return { ok: false as const, statusCode: 400 as const, error: 'objective_incomplete' };
      }

      const insertedCq = await tx
        .insert(completedQuests)
        .values({
          uid,
          questId: quest.id,
          titleFr: quest.titleFr,
          titleEn: quest.titleEn,
          scope: quest.scope,
          difficulty: quest.difficulty,
          category: quest.category,
          xpAwarded: quest.xpReward,
        })
        .onConflictDoNothing({
          target: [completedQuests.uid, completedQuests.questId],
        })
        .returning({ id: completedQuests.id });

      if (insertedCq.length === 0) {
        return { ok: false as const, statusCode: 409 as const, error: 'already_completed' };
      }

      const now = new Date();
      await tx
        .insert(sidequestQuestProgress)
        .values({
          uid,
          questId: quest.id,
          status: 'completed',
          currentStep: targetSteps,
          targetSteps,
          completedAt: now,
        })
        .onConflictDoUpdate({
          target: [sidequestQuestProgress.uid, sidequestQuestProgress.questId],
          set: {
            status: 'completed',
            currentStep: targetSteps,
            targetSteps,
            completedAt: now,
            updatedAt: now,
          },
        });

      await tx
        .insert(xpEvents)
        .values({
          uid,
          actionType: 'quest_completed',
          sourceId: quest.id,
          labelFr: quest.titleFr,
          labelEn: quest.titleEn,
          xpAmount: quest.xpReward,
        })
        .onConflictDoNothing({
          target: [xpEvents.uid, xpEvents.actionType, xpEvents.sourceId],
        });

      const isCollective = Boolean(quest.isCollective);
      await tx
        .insert(vibePointEvents)
        .values({
          uid,
          actionType: isCollective ? 'collective_quest_completed' : 'quest_completed',
          sourceId: quest.id,
          labelFr: quest.titleFr,
          labelEn: quest.titleEn,
          pointsAmount: getQuestVibePointsReward(quest.difficulty as QuestDifficulty, isCollective),
        })
        .onConflictDoNothing({
          target: [vibePointEvents.uid, vibePointEvents.actionType, vibePointEvents.sourceId],
        });

      return { ok: true as const };
    })
  );

  if (!txResult.ok) {
    return txResult;
  }

  const [snapshot, progression] = await Promise.all([
    getSidequestsSnapshot(uid),
    getUserProgression(uid),
  ]);
  return { ok: true, snapshot, progression };
}

export async function createSidequestInDb(
  actor: { uid: string; creatorId: string },
  rawInput: CreateSidequestInput
): Promise<
  | { ok: false; errorKey: CreateSidequestErrorKey }
  | { ok: true; questId: string; snapshot: SidequestsSnapshotResponse }
> {
  await ensureSeededSidequests();

  const check = validateCreateSidequestInput(rawInput);
  if (!check.ok) {
    return check;
  }

  const s = check.sanitized;
  const questId = makeId('quest');
  const conditionsJson: DbQuestConditionItem[] = s.conditions.map((c) => ({ fr: c, en: c }));

  await withDbRetry(() =>
    db.transaction(async (tx) => {
      await tx.insert(sidequestQuests).values({
        id: questId,
        creatorUid: actor.uid,
        creatorId: actor.creatorId,
        titleFr: s.title,
        titleEn: s.title,
        descriptionFr: s.description,
        descriptionEn: s.description,
        detailedDescriptionFr: s.detailedDescription,
        detailedDescriptionEn: s.detailedDescription,
        scope: s.scope,
        difficulty: s.difficulty,
        category: s.category,
        xpReward: s.xpReward,
        durationLabelFr: s.durationLabel.fr,
        durationLabelEn: s.durationLabel.en,
        deadlineLabelFr: s.durationLabel.fr,
        deadlineLabelEn: s.durationLabel.en,
        expiresAt: new Date(s.expiresAt),
        objectiveLabelFr: s.objectiveLabel,
        objectiveLabelEn: s.objectiveLabel,
        targetSteps: s.targetSteps,
        conditionsJson,
        participantsBase: 0,
        isArchived: false,
        sortOrder: 0,
      });

      await tx.insert(sidequestQuestProgress).values({
        uid: actor.uid,
        questId,
        status: 'in_progress',
        currentStep: 0,
        targetSteps: s.targetSteps,
      });
    })
  );

  const snapshot = await getSidequestsSnapshot(actor.uid);
  return { ok: true, questId, snapshot };
}
