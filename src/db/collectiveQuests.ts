import { and, asc, desc, eq, inArray, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { getUserProgression, type SerializedProgressionSnapshot } from './progression.ts';
import {
  completedQuests,
  sidequestCollectiveContributions,
  sidequestCollectiveMessages,
  sidequestQuestProgress,
  sidequestQuestRewards,
  sidequestQuests,
  sidequestTeamInvites,
  sidequestTeamMembers,
  sidequestTeams,
  userBlocks,
  userNotifications,
  userProfiles,
  vibePointEvents,
  xpEvents,
  type DbQuestConditionItem,
  type SidequestQuestRow,
} from './schema.ts';
import { withDbRetry } from '../logic/dbResilience.ts';
import {
  computeVerificationTag,
  MAX_COLLECTIVE_TEAM_MEMBERS,
  selectEligibleRewardRecipients,
  validateContributionInput,
  validateCreateCollectiveQuestInput,
  validateMissionMessageInput,
  type CollectiveContribution,
  type CollectiveInviteStatus,
  type CollectiveProofType,
  type CollectiveQuestMessage,
  type CollectiveTeamInvite,
  type CollectiveTeamMember,
  type CollectiveTeamSummary,
  type CommunityMemberCandidate,
  type CreateCollectiveQuestErrorKey,
  type CreateCollectiveQuestInput,
} from '../logic/collectiveQuests.ts';
import {
  clampTargetSteps,
  isQuestExpired,
  type SidequestsSnapshotResponse,
} from '../logic/sidequests.ts';
import { getQuestVibePointsReward } from '../logic/progression.ts';
import { getAgeGroup, makeId } from '../logic/vibeRules.ts';
import type { CollectiveQuestCadence, QuestDifficulty, QuestScope } from '../types/vibe.ts';

export interface CollectiveActor {
  uid: string;
  profileId: string;
  displayName: string;
  username: string;
  avatarUrl: string;
}

const DEMO_DIRECTORY_PROFILES: Array<{
  uid: string;
  profileId: string;
  displayName: string;
  username: string;
  avatarUrl: string;
  birthDate: string;
  communityIds: string[];
}> = [
  {
    uid: 'demo:user_maya',
    profileId: 'user_maya',
    displayName: 'Maya',
    username: 'maya.studio',
    avatarUrl: '/src/assets/images/avatar_maya_1796588028028.jpg',
    birthDate: '2005-05-14',
    communityIds: ['comm_synth', 'comm_visuals'],
  },
  {
    uid: 'demo:user_leo',
    profileId: 'user_leo',
    displayName: 'Léo',
    username: 'leo.skates',
    avatarUrl: '/src/assets/images/avatar_leo_1796588028238.jpg',
    birthDate: '2010-08-22',
    communityIds: ['comm_visuals', 'comm_code'],
  },
  {
    uid: 'demo:user_sora',
    profileId: 'user_sora',
    displayName: 'Sora',
    username: 'sora.mod',
    avatarUrl: '/src/assets/images/avatar_sora_1796588028564.jpg',
    birthDate: '2002-03-10',
    communityIds: ['comm_visuals', 'comm_synth', 'comm_code'],
  },
];

interface SeedCollectiveDef {
  quest: {
    id: string;
    creatorUid: string;
    creatorId: string;
    titleFr: string;
    titleEn: string;
    descriptionFr: string;
    descriptionEn: string;
    detailedDescriptionFr: string;
    detailedDescriptionEn: string;
    scope: QuestScope;
    collectiveCadence: CollectiveQuestCadence;
    communityId: string;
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
  };
  team: {
    id: string;
    teamName: string;
    creatorUid: string;
    collectiveSteps: number;
    members: Array<{
      uid: string;
      profileId: string;
      displayName: string;
      username: string;
      avatarUrl: string;
      role: 'leader' | 'member';
      contributionsCount: number;
      stepsContributed: number;
    }>;
    contributions: Array<{
      id: string;
      contributorUid: string;
      contributorId: string;
      contributorName: string;
      contributorUsername: string;
      proofType: CollectiveProofType;
      proofSummary: string;
      stepsDelta: number;
    }>;
    invites?: Array<{
      id: string;
      inviterUid: string;
      inviterName: string;
      inviteeUid: string;
      inviteeId: string;
      inviteeName: string;
      inviteeUsername: string;
    }>;
    messages: Array<{
      id: string;
      authorUid: string;
      authorId: string;
      authorName: string;
      authorUsername: string;
      authorAvatarUrl: string;
      body: string;
    }>;
  };
}

const DEFAULT_COLLECTIVE_SEED: SeedCollectiveDef[] = [
  {
    quest: {
      id: 'quest_col_daily_1',
      creatorUid: 'demo:user_sora',
      creatorId: 'user_sora',
      titleFr: 'Fresque Photo · Coucher de soleil d’équipe',
      titleEn: 'Team Photo Wall · Golden Hour Mosaic',
      descriptionFr:
        'Assemblez 3 clichés dorés pris par votre équipe aujourd’hui dans Atelier Print & Visuels.',
      descriptionEn:
        'Collect 3 golden-hour photos captured by your team today in Print & Visuals Lab.',
      detailedDescriptionFr:
        'Mission collective quotidienne : chaque membre capture une photo de lumière dorée sans retouche et dépose sa preuve vérifiée dans l’espace d’équipe pour composer une mosaïque commune.',
      detailedDescriptionEn:
        'Daily collective mission: each teammate captures one unedited golden-hour shot and logs a verified contribution in the team space to build a shared mosaic.',
      scope: 'daily',
      collectiveCadence: 'daily',
      communityId: 'comm_visuals',
      difficulty: 'medium',
      category: 'Photo & Cinéma',
      xpReward: 25,
      durationLabelFr: '24 heures',
      durationLabelEn: '24 hours',
      deadlineLabelFr: 'Collective · 24h',
      deadlineLabelEn: 'Collective · 24h',
      expiresOffsetHours: 14,
      objectiveLabelFr: '3 clichés vérifiés en équipe',
      objectiveLabelEn: '3 verified team photos',
      targetSteps: 3,
      conditions: [
        {
          fr: 'Rejoindre l’équipe Atelier Lumière (ou accepter une invitation).',
          en: 'Join Team Atelier Lumière (or accept an invite).',
        },
        {
          fr: 'Déposer au moins 1 contribution photographique vérifiable.',
          en: 'Submit at least 1 verifiable photo contribution.',
        },
        {
          fr: 'Atteindre 3/3 contributions collectives avant la validation finale.',
          en: 'Reach 3/3 collective contributions before final validation.',
        },
      ],
      participantsBase: 16,
      sortOrder: 10,
    },
    team: {
      id: 'team_col_daily_1',
      teamName: 'Atelier Lumière',
      creatorUid: 'demo:user_sora',
      collectiveSteps: 1,
      members: [
        {
          uid: 'demo:user_sora',
          profileId: 'user_sora',
          displayName: 'Sora',
          username: 'sora.mod',
          avatarUrl: '/src/assets/images/avatar_sora_1796588028564.jpg',
          role: 'leader',
          contributionsCount: 1,
          stepsContributed: 1,
        },
      ],
      contributions: [
        {
          id: 'contrib_col_daily_sora',
          contributorUid: 'demo:user_sora',
          contributorId: 'user_sora',
          contributorName: 'Sora',
          contributorUsername: 'sora.mod',
          proofType: 'creative_note',
          proofSummary: 'Cliché pris depuis le canal Saint-Martin avec reflets cuivrés.',
          stepsDelta: 1,
        },
      ],
      invites: [
        {
          id: 'inv_col_daily_maya',
          inviterUid: 'demo:user_sora',
          inviterName: 'Sora',
          inviteeUid: 'demo:user_maya',
          inviteeId: 'user_maya',
          inviteeName: 'Maya',
          inviteeUsername: 'maya.studio',
        },
      ],
      messages: [
        {
          id: 'cmsg_daily_1',
          authorUid: 'demo:user_sora',
          authorId: 'user_sora',
          authorName: 'Sora',
          authorUsername: 'sora.mod',
          authorAvatarUrl: '/src/assets/images/avatar_sora_1796588028564.jpg',
          body: 'Première photo déposée ! Il nous manque encore 2 clichés d’équipe aujourd’hui.',
        },
      ],
    },
  },
  {
    quest: {
      id: 'quest_col_weekly_1',
      creatorUid: 'demo:user_maya',
      creatorId: 'user_maya',
      titleFr: 'EP Collaboratif · 4 Boucles Lo-Fi en Équipe',
      titleEn: 'Co-op EP · 4 Lo-Fi Loops Together',
      descriptionFr:
        'Composez un mini-EP collectif de 4 pistes complémentaires dans Midnight Synths cette semaine.',
      descriptionEn:
        'Build a 4-track collective lo-fi mini EP inside Midnight Synths this week.',
      detailedDescriptionFr:
        'Mission collective hebdomadaire : réunissez vos talents musicaux pour livrer 4 boucles vérifiées (rythmique, accords, mélodie, mix final). Chaque participant ayant contribué reçoit +25 XP lors de la validation.',
      detailedDescriptionEn:
        'Weekly collective mission: team up to deliver 4 verified loops (drums, chords, melody, final mix). Every contributing member earns +25 XP upon validation.',
      scope: 'weekly',
      collectiveCadence: 'weekly',
      communityId: 'comm_synth',
      difficulty: 'hard',
      category: 'Musique & Prod',
      xpReward: 25,
      durationLabelFr: '7 jours',
      durationLabelEn: '7 days',
      deadlineLabelFr: 'Collective · 7 jours',
      deadlineLabelEn: 'Collective · 7 days',
      expiresOffsetHours: 5 * 24,
      objectiveLabelFr: '4 pistes vérifiées livrées en équipe',
      objectiveLabelEn: '4 verified tracks delivered as a team',
      targetSteps: 4,
      conditions: [
        {
          fr: 'Rejoindre Collectif Midnight ou répondre à une invitation.',
          en: 'Join Collectif Midnight or accept a team invite.',
        },
        {
          fr: 'Enregistrer une boucle vérifiable (tempo & instrument précisés).',
          en: 'Submit a verifiable loop log (with tempo and instrument notes).',
        },
        {
          fr: 'Atteindre 4/4 étapes collectives puis valider pour distribuer les XP.',
          en: 'Reach 4/4 team steps and validate once to distribute XP.',
        },
      ],
      participantsBase: 24,
      sortOrder: 11,
    },
    team: {
      id: 'team_col_weekly_1',
      teamName: 'Collectif Midnight',
      creatorUid: 'demo:user_maya',
      collectiveSteps: 3,
      members: [
        {
          uid: 'demo:user_maya',
          profileId: 'user_maya',
          displayName: 'Maya',
          username: 'maya.studio',
          avatarUrl: '/src/assets/images/avatar_maya_1796588028028.jpg',
          role: 'leader',
          contributionsCount: 1,
          stepsContributed: 1,
        },
        {
          uid: 'demo:user_sora',
          profileId: 'user_sora',
          displayName: 'Sora',
          username: 'sora.mod',
          avatarUrl: '/src/assets/images/avatar_sora_1796588028564.jpg',
          role: 'member',
          contributionsCount: 1,
          stepsContributed: 2,
        },
      ],
      contributions: [
        {
          id: 'contrib_col_weekly_maya',
          contributorUid: 'demo:user_maya',
          contributorId: 'user_maya',
          contributorName: 'Maya',
          contributorUsername: 'maya.studio',
          proofType: 'milestone_log',
          proofSummary: 'Nappe synthé analogique enregistrée à 92 BPM (16 mesures).',
          stepsDelta: 1,
        },
        {
          id: 'contrib_col_weekly_sora',
          contributorUid: 'demo:user_sora',
          contributorId: 'user_sora',
          contributorName: 'Sora',
          contributorUsername: 'sora.mod',
          proofType: 'creative_note',
          proofSummary: 'Piste guitare feutrée + boîte à rythmes lo-fi synchronisées.',
          stepsDelta: 2,
        },
      ],
      messages: [
        {
          id: 'cmsg_weekly_1',
          authorUid: 'demo:user_maya',
          authorId: 'user_maya',
          authorName: 'Maya',
          authorUsername: 'maya.studio',
          authorAvatarUrl: '/src/assets/images/avatar_maya_1796588028028.jpg',
          body: 'Bienvenue dans Collectif Midnight ! On garde un tempo doux à 92 BPM.',
        },
        {
          id: 'cmsg_weekly_2',
          authorUid: 'demo:user_sora',
          authorId: 'user_sora',
          authorName: 'Sora',
          authorUsername: 'sora.mod',
          authorAvatarUrl: '/src/assets/images/avatar_sora_1796588028564.jpg',
          body: 'J’ai posé la guitare et la rythmique ! Plus qu’une dernière couche pour atteindre 4/4.',
        },
      ],
    },
  },
  {
    quest: {
      id: 'quest_col_event_1',
      creatorUid: 'demo:user_leo',
      creatorId: 'user_leo',
      titleFr: 'Événement Week-end · Zine & Proto Open Builders',
      titleEn: 'Weekend Event · Open Builders Zine & Prototype',
      descriptionFr:
        'Sprint événementiel inter-communautés : livrez 5 jalons créatifs en équipe en 72h.',
      descriptionEn:
        'Weekend cross-community sprint: deliver 5 creative milestones together in 72h.',
      detailedDescriptionFr:
        'Quête collective événementielle à +50 XP : rassemblez illustrateurs, développeurs et designers pour bâtir un mini-prototype et son livret visuel en 72 heures.',
      detailedDescriptionEn:
        'Event collective quest (+50 XP): unite illustrators, builders, and designers to ship a mini prototype and visual booklet within 72 hours.',
      scope: 'event',
      collectiveCadence: 'event',
      communityId: 'comm_code',
      difficulty: 'extreme',
      category: 'Tech & Code',
      xpReward: 50,
      durationLabelFr: '72 heures',
      durationLabelEn: '72 hours',
      deadlineLabelFr: 'Événement · 72h',
      deadlineLabelEn: 'Event · 72h',
      expiresOffsetHours: 72,
      objectiveLabelFr: '5 jalons vérifiés en équipe',
      objectiveLabelEn: '5 verified team milestones',
      targetSteps: 5,
      conditions: [
        {
          fr: 'Rejoindre Builders Squad ou créer ton équipe communautaire.',
          en: 'Join Builders Squad or invite members from your communities.',
        },
        {
          fr: 'Enregistrer une preuve vérifiable (maquette, code ou visuel).',
          en: 'Log a verifiable proof (wireframe, code milestone, or artwork).',
        },
        {
          fr: 'Atteindre 5/5 et valider la mission pour récompenser chaque contributeur.',
          en: 'Reach 5/5 and validate once to reward every contributor.',
        },
      ],
      participantsBase: 41,
      sortOrder: 12,
    },
    team: {
      id: 'team_col_event_1',
      teamName: 'Builders Squad',
      creatorUid: 'demo:user_leo',
      collectiveSteps: 2,
      members: [
        {
          uid: 'demo:user_leo',
          profileId: 'user_leo',
          displayName: 'Léo',
          username: 'leo.skates',
          avatarUrl: '/src/assets/images/avatar_leo_1796588028238.jpg',
          role: 'leader',
          contributionsCount: 1,
          stepsContributed: 1,
        },
        {
          uid: 'demo:user_sora',
          profileId: 'user_sora',
          displayName: 'Sora',
          username: 'sora.mod',
          avatarUrl: '/src/assets/images/avatar_sora_1796588028564.jpg',
          role: 'member',
          contributionsCount: 1,
          stepsContributed: 1,
        },
      ],
      contributions: [
        {
          id: 'contrib_col_event_leo',
          contributorUid: 'demo:user_leo',
          contributorId: 'user_leo',
          contributorName: 'Léo',
          contributorUsername: 'leo.skates',
          proofType: 'milestone_log',
          proofSummary: 'Lecteur audio minimaliste configuré avec thème clair contrasté.',
          stepsDelta: 1,
        },
        {
          id: 'contrib_col_event_sora',
          contributorUid: 'demo:user_sora',
          contributorId: 'user_sora',
          contributorName: 'Sora',
          contributorUsername: 'sora.mod',
          proofType: 'community_post',
          proofSummary: 'Couverture fanzine vectorielle exportée pour le sprint.',
          stepsDelta: 1,
        },
      ],
      messages: [
        {
          id: 'cmsg_event_1',
          authorUid: 'demo:user_leo',
          authorId: 'user_leo',
          authorName: 'Léo',
          authorUsername: 'leo.skates',
          authorAvatarUrl: '/src/assets/images/avatar_leo_1796588028238.jpg',
          body: 'Top départ du week-end Builders ! Qui veut prendre le prochain jalon ?',
        },
      ],
    },
  },
];

let collectiveSeedPromise: Promise<void> | null = null;

export async function ensureSeededCollectiveQuests(): Promise<void> {
  if (!collectiveSeedPromise) {
    collectiveSeedPromise = withDbRetry(async () => {
      const now = Date.now();
      for (const item of DEFAULT_COLLECTIVE_SEED) {
        const q = item.quest;
        const expiresAt = new Date(now + q.expiresOffsetHours * 3_600_000);

        await db
          .insert(sidequestQuests)
          .values({
            id: q.id,
            creatorUid: q.creatorUid,
            creatorId: q.creatorId,
            titleFr: q.titleFr,
            titleEn: q.titleEn,
            descriptionFr: q.descriptionFr,
            descriptionEn: q.descriptionEn,
            detailedDescriptionFr: q.detailedDescriptionFr,
            detailedDescriptionEn: q.detailedDescriptionEn,
            scope: q.scope,
            difficulty: q.difficulty,
            category: q.category,
            xpReward: q.xpReward,
            durationLabelFr: q.durationLabelFr,
            durationLabelEn: q.durationLabelEn,
            deadlineLabelFr: q.deadlineLabelFr,
            deadlineLabelEn: q.deadlineLabelEn,
            expiresAt,
            objectiveLabelFr: q.objectiveLabelFr,
            objectiveLabelEn: q.objectiveLabelEn,
            targetSteps: q.targetSteps,
            conditionsJson: q.conditions,
            isCollective: true,
            collectiveCadence: q.collectiveCadence,
            communityId: q.communityId,
            participantsBase: q.participantsBase,
            isArchived: false,
            sortOrder: q.sortOrder,
          })
          .onConflictDoNothing({ target: sidequestQuests.id });

        const t = item.team;
        await db
          .insert(sidequestTeams)
          .values({
            id: t.id,
            questId: q.id,
            teamName: t.teamName,
            communityId: q.communityId,
            creatorUid: t.creatorUid,
            status: 'active',
            rewardDistributed: false,
            collectiveSteps: t.collectiveSteps,
          })
          .onConflictDoNothing({ target: sidequestTeams.id });

        for (const member of t.members) {
          await db
            .insert(sidequestTeamMembers)
            .values({
              teamId: t.id,
              questId: q.id,
              uid: member.uid,
              profileId: member.profileId,
              displayName: member.displayName,
              username: member.username,
              avatarUrl: member.avatarUrl,
              role: member.role,
              contributionsCount: member.contributionsCount,
              stepsContributed: member.stepsContributed,
            })
            .onConflictDoNothing({
              target: [sidequestTeamMembers.teamId, sidequestTeamMembers.uid],
            });

          await db
            .insert(sidequestQuestProgress)
            .values({
              uid: member.uid,
              questId: q.id,
              status: 'in_progress',
              currentStep: t.collectiveSteps,
              targetSteps: q.targetSteps,
            })
            .onConflictDoNothing({
              target: [sidequestQuestProgress.uid, sidequestQuestProgress.questId],
            });
        }

        for (const contrib of t.contributions) {
          await db
            .insert(sidequestCollectiveContributions)
            .values({
              id: contrib.id,
              teamId: t.id,
              questId: q.id,
              contributorUid: contrib.contributorUid,
              contributorId: contrib.contributorId,
              contributorName: contrib.contributorName,
              contributorUsername: contrib.contributorUsername,
              proofType: contrib.proofType,
              proofSummary: contrib.proofSummary,
              verificationCode: computeVerificationTag({
                teamId: t.id,
                questId: q.id,
                contributorUid: contrib.contributorUid,
                proofSummary: contrib.proofSummary,
                timestampMs: now,
              }),
              stepsDelta: contrib.stepsDelta,
            })
            .onConflictDoNothing({ target: sidequestCollectiveContributions.id });
        }

        for (const invite of t.invites ?? []) {
          await db
            .insert(sidequestTeamInvites)
            .values({
              id: invite.id,
              teamId: t.id,
              questId: q.id,
              communityId: q.communityId,
              inviterUid: invite.inviterUid,
              inviterName: invite.inviterName,
              inviteeUid: invite.inviteeUid,
              inviteeId: invite.inviteeId,
              inviteeName: invite.inviteeName,
              inviteeUsername: invite.inviteeUsername,
              status: 'pending',
            })
            .onConflictDoNothing({ target: sidequestTeamInvites.id });
        }

        for (const msg of t.messages) {
          await db
            .insert(sidequestCollectiveMessages)
            .values({
              id: msg.id,
              teamId: t.id,
              questId: q.id,
              authorUid: msg.authorUid,
              authorId: msg.authorId,
              authorName: msg.authorName,
              authorUsername: msg.authorUsername,
              authorAvatarUrl: msg.authorAvatarUrl,
              body: msg.body,
            })
            .onConflictDoNothing({ target: sidequestCollectiveMessages.id });
        }
      }
    }).catch((err) => {
      collectiveSeedPromise = null;
      throw err;
    });
  }
  return collectiveSeedPromise;
}

export async function getCommunityDirectoryForViewer(
  viewerUid: string | null
): Promise<CommunityMemberCandidate[]> {
  const [savedProfiles, blocks] = await withDbRetry(() =>
    Promise.all([
      db.select().from(userProfiles),
      viewerUid
        ? db
            .select()
            .from(userBlocks)
            .where(
              or(
                eq(userBlocks.uid, viewerUid),
                eq(userBlocks.blockedUserId, viewerUid)
              )
            )
        : Promise.resolve([]),
    ])
  );

  const blockedSet = new Set<string>();
  for (const b of blocks) {
    if (b.uid === viewerUid) blockedSet.add(b.blockedUserId);
    if (b.blockedUserId === viewerUid) blockedSet.add(b.uid);
  }

  const savedByUid = new Map(savedProfiles.map((p) => [p.uid, p]));
  const result: CommunityMemberCandidate[] = [];
  const seenUids = new Set<string>();

  for (const demo of DEMO_DIRECTORY_PROFILES) {
    seenUids.add(demo.uid);
    if (demo.uid === viewerUid || blockedSet.has(demo.uid) || blockedSet.has(demo.profileId)) {
      continue;
    }
    const saved = savedByUid.get(demo.uid);
    result.push({
      uid: demo.uid,
      profileId: demo.profileId,
      displayName: saved?.displayName || demo.displayName,
      username: saved?.username || demo.username,
      avatarUrl: saved?.avatarUrl || demo.avatarUrl,
      ageGroup: getAgeGroup(demo.birthDate).ageGroup,
      communityIds: demo.communityIds,
    });
  }

  for (const saved of savedProfiles) {
    if (seenUids.has(saved.uid)) continue;
    if (saved.uid === viewerUid || blockedSet.has(saved.uid)) continue;
    result.push({
      uid: saved.uid,
      profileId: saved.uid,
      displayName: saved.displayName,
      username: saved.username,
      avatarUrl: saved.avatarUrl || '/src/assets/images/avatar_maya_1796588028028.jpg',
      ageGroup: '18-30',
      communityIds: ['comm_visuals', 'comm_synth', 'comm_code'],
    });
  }

  return result;
}

export async function getCollectiveSnapshotData(
  viewerUid: string | null,
  questMap: Map<string, SidequestQuestRow>
): Promise<{
  collectiveTeamsByQuestId: Record<string, CollectiveTeamSummary>;
  myPendingInvites: CollectiveTeamInvite[];
  communityDirectory: CommunityMemberCandidate[];
}> {
  await ensureSeededCollectiveQuests();

  const [teams, members, contributions, invites, messages, rewards, communityDirectory] =
    await withDbRetry(() =>
      Promise.all([
        db.select().from(sidequestTeams),
        db.select().from(sidequestTeamMembers).orderBy(asc(sidequestTeamMembers.joinedAt)),
        db
          .select()
          .from(sidequestCollectiveContributions)
          .orderBy(desc(sidequestCollectiveContributions.createdAt)),
        db.select().from(sidequestTeamInvites).orderBy(desc(sidequestTeamInvites.createdAt)),
        db
          .select()
          .from(sidequestCollectiveMessages)
          .orderBy(asc(sidequestCollectiveMessages.createdAt)),
        db.select().from(sidequestQuestRewards),
        getCommunityDirectoryForViewer(viewerUid),
      ])
    );

  const rewardMap = new Map<string, string>();
  for (const r of rewards) {
    rewardMap.set(`${r.questId}::${r.uid}`, r.distributedAt.toISOString());
  }

  const membersByTeam = new Map<string, CollectiveTeamMember[]>();
  for (const m of members) {
    const rewardedAt = rewardMap.get(`${m.questId}::${m.uid}`) ?? null;
    const item: CollectiveTeamMember = {
      uid: m.uid,
      profileId: m.profileId,
      displayName: m.displayName,
      username: m.username,
      avatarUrl: m.avatarUrl,
      role: m.role === 'leader' ? 'leader' : 'member',
      contributionsCount: Math.max(0, m.contributionsCount),
      stepsContributed: Math.max(0, m.stepsContributed),
      joinedAt: m.joinedAt.toISOString(),
      eligibleForReward: m.contributionsCount >= 1 && m.stepsContributed >= 1,
      rewardedAt,
    };
    const arr = membersByTeam.get(m.teamId) ?? [];
    arr.push(item);
    membersByTeam.set(m.teamId, arr);
  }

  const contribsByTeam = new Map<string, CollectiveContribution[]>();
  for (const c of contributions) {
    const item: CollectiveContribution = {
      id: c.id,
      teamId: c.teamId,
      questId: c.questId,
      contributorUid: c.contributorUid,
      contributorId: c.contributorId,
      contributorName: c.contributorName,
      contributorUsername: c.contributorUsername,
      proofType: c.proofType as CollectiveProofType,
      proofSummary: c.proofSummary,
      verificationCode: c.verificationCode,
      stepsDelta: c.stepsDelta,
      createdAt: c.createdAt.toISOString(),
    };
    const arr = contribsByTeam.get(c.teamId) ?? [];
    arr.push(item);
    contribsByTeam.set(c.teamId, arr);
  }

  const invitesByTeam = new Map<string, CollectiveTeamInvite[]>();
  const myPendingInvites: CollectiveTeamInvite[] = [];

  for (const inv of invites) {
    const qRow = questMap.get(inv.questId);
    const teamRow = teams.find((t) => t.id === inv.teamId);
    if (!qRow || qRow.isArchived) continue;
    const item: CollectiveTeamInvite = {
      id: inv.id,
      teamId: inv.teamId,
      questId: inv.questId,
      questTitle: { fr: qRow.titleFr, en: qRow.titleEn },
      teamName: teamRow?.teamName ?? 'Équipe VIBE',
      communityId: inv.communityId,
      inviterUid: inv.inviterUid,
      inviterName: inv.inviterName,
      inviteeUid: inv.inviteeUid,
      inviteeId: inv.inviteeId,
      inviteeName: inv.inviteeName,
      inviteeUsername: inv.inviteeUsername,
      status: inv.status as CollectiveInviteStatus,
      createdAt: inv.createdAt.toISOString(),
    };
    const arr = invitesByTeam.get(inv.teamId) ?? [];
    arr.push(item);
    invitesByTeam.set(inv.teamId, arr);

    const expired = isQuestExpired(qRow.expiresAt ? qRow.expiresAt.toISOString() : null);
    if (
      viewerUid &&
      inv.inviteeUid === viewerUid &&
      inv.status === 'pending' &&
      !expired &&
      teamRow &&
      !teamRow.rewardDistributed
    ) {
      myPendingInvites.push(item);
    }
  }

  const messagesByTeam = new Map<string, CollectiveQuestMessage[]>();
  for (const msg of messages) {
    const item: CollectiveQuestMessage = {
      id: msg.id,
      teamId: msg.teamId,
      questId: msg.questId,
      authorUid: msg.authorUid,
      authorId: msg.authorId,
      authorName: msg.authorName,
      authorUsername: msg.authorUsername,
      authorAvatarUrl: msg.authorAvatarUrl,
      body: msg.body,
      createdAt: msg.createdAt.toISOString(),
    };
    const arr = messagesByTeam.get(msg.teamId) ?? [];
    arr.push(item);
    messagesByTeam.set(msg.teamId, arr);
  }

  const collectiveTeamsByQuestId: Record<string, CollectiveTeamSummary> = {};
  for (const t of teams) {
    const qRow = questMap.get(t.questId);
    if (!qRow || qRow.isArchived) continue;
    collectiveTeamsByQuestId[t.questId] = {
      id: t.id,
      questId: t.questId,
      teamName: t.teamName,
      communityId: t.communityId,
      creatorUid: t.creatorUid,
      status: t.status === 'completed' || t.rewardDistributed ? 'completed' : 'active',
      rewardDistributed: t.rewardDistributed,
      collectiveSteps: Math.max(0, t.collectiveSteps),
      targetSteps: clampTargetSteps(qRow.targetSteps),
      completedAt: t.completedAt ? t.completedAt.toISOString() : null,
      members: membersByTeam.get(t.id) ?? [],
      contributions: contribsByTeam.get(t.id) ?? [],
      invites: invitesByTeam.get(t.id) ?? [],
      messages: messagesByTeam.get(t.id) ?? [],
    };
  }

  return {
    collectiveTeamsByQuestId,
    myPendingInvites,
    communityDirectory,
  };
}

export async function createCollectiveQuestInDb(
  actor: CollectiveActor,
  rawInput: CreateCollectiveQuestInput,
  reloadSnapshot: (uid: string) => Promise<SidequestsSnapshotResponse>
): Promise<
  | { ok: false; errorKey: CreateCollectiveQuestErrorKey }
  | { ok: true; questId: string; snapshot: SidequestsSnapshotResponse }
> {
  await ensureSeededCollectiveQuests();

  const check = validateCreateCollectiveQuestInput(rawInput);
  if (!check.ok) {
    return check;
  }

  const s = check.sanitized;
  const questId = makeId('quest_col');
  const teamId = makeId('team');
  const conditionsJson: DbQuestConditionItem[] = s.conditions.map((c) => ({ fr: c, en: c }));
  const directory = await getCommunityDirectoryForViewer(actor.uid);
  const invitedTargets = directory.filter(
    (cand) =>
      s.invitedProfileIds.includes(cand.profileId) || s.invitedProfileIds.includes(cand.uid)
  );

  await withDbRetry(() =>
    db.transaction(async (tx) => {
      await tx.insert(sidequestQuests).values({
        id: questId,
        creatorUid: actor.uid,
        creatorId: actor.profileId,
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
        isCollective: true,
        collectiveCadence: s.cadence,
        communityId: s.communityId,
        participantsBase: 0,
        isArchived: false,
        sortOrder: 0,
      });

      await tx.insert(sidequestTeams).values({
        id: teamId,
        questId,
        teamName: s.teamName,
        communityId: s.communityId,
        creatorUid: actor.uid,
        status: 'active',
        rewardDistributed: false,
        collectiveSteps: 0,
      });

      await tx.insert(sidequestTeamMembers).values({
        teamId,
        questId,
        uid: actor.uid,
        profileId: actor.profileId,
        displayName: actor.displayName,
        username: actor.username,
        avatarUrl: actor.avatarUrl,
        role: 'leader',
        contributionsCount: 0,
        stepsContributed: 0,
      });

      await tx
        .insert(sidequestQuestProgress)
        .values({
          uid: actor.uid,
          questId,
          status: 'in_progress',
          currentStep: 0,
          targetSteps: s.targetSteps,
        })
        .onConflictDoNothing({
          target: [sidequestQuestProgress.uid, sidequestQuestProgress.questId],
        });

      for (const target of invitedTargets) {
        await tx
          .insert(sidequestTeamInvites)
          .values({
            id: makeId('inv'),
            teamId,
            questId,
            communityId: s.communityId,
            inviterUid: actor.uid,
            inviterName: actor.displayName,
            inviteeUid: target.uid,
            inviteeId: target.profileId,
            inviteeName: target.displayName,
            inviteeUsername: target.username,
            status: 'pending',
          })
          .onConflictDoNothing({
            target: [sidequestTeamInvites.teamId, sidequestTeamInvites.inviteeUid],
          });

        await tx.insert(userNotifications).values({
          id: makeId('unotif'),
          recipientUid: target.uid,
          type: 'collective_quest_invite',
          discussionId: questId,
          commentId: teamId,
          actorUid: actor.uid,
          actorName: actor.displayName,
          messageFr: `${actor.displayName} t’invite dans l’équipe « ${s.teamName} » pour « ${s.title} ».`,
          messageEn: `${actor.displayName} invited you to team "${s.teamName}" for "${s.title}".`,
          read: false,
        });
      }
    })
  );

  const snapshot = await reloadSnapshot(actor.uid);
  return { ok: true, questId, snapshot };
}

export type CollectiveMutationResult =
  | { ok: false; statusCode: 400 | 403 | 404 | 409; error: string }
  | {
      ok: true;
      snapshot: SidequestsSnapshotResponse;
      progression?: SerializedProgressionSnapshot;
      rewardedCount?: number;
    };

export async function joinCollectiveTeamInDb(
  actor: CollectiveActor,
  questId: string,
  reloadSnapshot: (uid: string) => Promise<SidequestsSnapshotResponse>
): Promise<CollectiveMutationResult> {
  await ensureSeededCollectiveQuests();

  const [quest] = await withDbRetry(() =>
    db.select().from(sidequestQuests).where(eq(sidequestQuests.id, questId)).limit(1)
  );
  if (!quest || quest.isArchived || !quest.isCollective) {
    return { ok: false, statusCode: 404, error: 'collective_quest_not_found' };
  }
  if (isQuestExpired(quest.expiresAt ? quest.expiresAt.toISOString() : null)) {
    return { ok: false, statusCode: 403, error: 'quest_expired' };
  }

  const [team] = await withDbRetry(() =>
    db.select().from(sidequestTeams).where(eq(sidequestTeams.questId, questId)).limit(1)
  );
  if (!team) {
    return { ok: false, statusCode: 404, error: 'team_not_found' };
  }
  if (team.rewardDistributed || team.status === 'completed') {
    return { ok: false, statusCode: 409, error: 'rewards_already_distributed' };
  }

  const existingMembers = await withDbRetry(() =>
    db.select().from(sidequestTeamMembers).where(eq(sidequestTeamMembers.teamId, team.id))
  );
  if (existingMembers.some((m) => m.uid === actor.uid)) {
    const snapshot = await reloadSnapshot(actor.uid);
    return { ok: true, snapshot };
  }
  if (existingMembers.length >= MAX_COLLECTIVE_TEAM_MEMBERS) {
    return { ok: false, statusCode: 409, error: 'team_full' };
  }

  const targetSteps = clampTargetSteps(quest.targetSteps);

  await withDbRetry(() =>
    db.transaction(async (tx) => {
      await tx
        .insert(sidequestTeamMembers)
        .values({
          teamId: team.id,
          questId: quest.id,
          uid: actor.uid,
          profileId: actor.profileId,
          displayName: actor.displayName,
          username: actor.username,
          avatarUrl: actor.avatarUrl,
          role: 'member',
          contributionsCount: 0,
          stepsContributed: 0,
        })
        .onConflictDoNothing({
          target: [sidequestTeamMembers.teamId, sidequestTeamMembers.uid],
        });

      await tx
        .update(sidequestTeamInvites)
        .set({ status: 'accepted', updatedAt: new Date() })
        .where(
          and(
            eq(sidequestTeamInvites.teamId, team.id),
            eq(sidequestTeamInvites.inviteeUid, actor.uid)
          )
        );

      await tx
        .insert(sidequestQuestProgress)
        .values({
          uid: actor.uid,
          questId: quest.id,
          status: 'in_progress',
          currentStep: Math.min(targetSteps, team.collectiveSteps),
          targetSteps,
        })
        .onConflictDoNothing({
          target: [sidequestQuestProgress.uid, sidequestQuestProgress.questId],
        });
    })
  );

  const snapshot = await reloadSnapshot(actor.uid);
  return { ok: true, snapshot };
}

export async function inviteCommunityMembersInDb(
  actor: CollectiveActor,
  questId: string,
  targetIds: string[],
  reloadSnapshot: (uid: string) => Promise<SidequestsSnapshotResponse>
): Promise<CollectiveMutationResult> {
  await ensureSeededCollectiveQuests();

  const [quest] = await withDbRetry(() =>
    db.select().from(sidequestQuests).where(eq(sidequestQuests.id, questId)).limit(1)
  );
  if (!quest || quest.isArchived || !quest.isCollective) {
    return { ok: false, statusCode: 404, error: 'collective_quest_not_found' };
  }
  if (isQuestExpired(quest.expiresAt ? quest.expiresAt.toISOString() : null)) {
    return { ok: false, statusCode: 403, error: 'quest_expired' };
  }

  const [team] = await withDbRetry(() =>
    db.select().from(sidequestTeams).where(eq(sidequestTeams.questId, questId)).limit(1)
  );
  if (!team) {
    return { ok: false, statusCode: 404, error: 'team_not_found' };
  }
  if (team.rewardDistributed || team.status === 'completed') {
    return { ok: false, statusCode: 409, error: 'rewards_already_distributed' };
  }

  const [members, directory] = await Promise.all([
    withDbRetry(() =>
      db.select().from(sidequestTeamMembers).where(eq(sidequestTeamMembers.teamId, team.id))
    ),
    getCommunityDirectoryForViewer(actor.uid),
  ]);

  if (!members.some((m) => m.uid === actor.uid)) {
    return { ok: false, statusCode: 403, error: 'not_team_member' };
  }

  const memberUidSet = new Set(members.map((m) => m.uid));
  const cleanTargets = directory.filter(
    (c) =>
      !memberUidSet.has(c.uid) &&
      (targetIds.includes(c.profileId) || targetIds.includes(c.uid))
  );

  if (cleanTargets.length === 0) {
    return { ok: false, statusCode: 400, error: 'no_valid_invite_targets' };
  }

  await withDbRetry(() =>
    db.transaction(async (tx) => {
      for (const target of cleanTargets) {
        await tx
          .insert(sidequestTeamInvites)
          .values({
            id: makeId('inv'),
            teamId: team.id,
            questId: quest.id,
            communityId: team.communityId,
            inviterUid: actor.uid,
            inviterName: actor.displayName,
            inviteeUid: target.uid,
            inviteeId: target.profileId,
            inviteeName: target.displayName,
            inviteeUsername: target.username,
            status: 'pending',
          })
          .onConflictDoNothing({
            target: [sidequestTeamInvites.teamId, sidequestTeamInvites.inviteeUid],
          });

        await tx.insert(userNotifications).values({
          id: makeId('unotif'),
          recipientUid: target.uid,
          type: 'collective_quest_invite',
          discussionId: quest.id,
          commentId: team.id,
          actorUid: actor.uid,
          actorName: actor.displayName,
          messageFr: `${actor.displayName} t’invite dans l’équipe « ${team.teamName} » pour « ${quest.titleFr} ».`,
          messageEn: `${actor.displayName} invited you to team "${team.teamName}" for "${quest.titleEn}".`,
          read: false,
        });
      }
    })
  );

  const snapshot = await reloadSnapshot(actor.uid);
  return { ok: true, snapshot };
}

export async function respondToCollectiveInviteInDb(
  actor: CollectiveActor,
  inviteId: string,
  action: 'accept' | 'decline',
  reloadSnapshot: (uid: string) => Promise<SidequestsSnapshotResponse>
): Promise<CollectiveMutationResult> {
  await ensureSeededCollectiveQuests();

  const [invite] = await withDbRetry(() =>
    db
      .select()
      .from(sidequestTeamInvites)
      .where(eq(sidequestTeamInvites.id, inviteId))
      .limit(1)
  );
  if (!invite) {
    return { ok: false, statusCode: 404, error: 'invite_not_found' };
  }
  if (invite.inviteeUid !== actor.uid) {
    return { ok: false, statusCode: 403, error: 'forbidden_invite' };
  }

  if (action === 'decline') {
    await withDbRetry(() =>
      db
        .update(sidequestTeamInvites)
        .set({ status: 'declined', updatedAt: new Date() })
        .where(eq(sidequestTeamInvites.id, invite.id))
    );
    const snapshot = await reloadSnapshot(actor.uid);
    return { ok: true, snapshot };
  }

  return joinCollectiveTeamInDb(actor, invite.questId, reloadSnapshot);
}

export async function submitCollectiveContributionInDb(
  actor: CollectiveActor,
  questId: string,
  rawBody: { proofType: unknown; proofSummary: unknown; stepsDelta: unknown },
  reloadSnapshot: (uid: string) => Promise<SidequestsSnapshotResponse>
): Promise<CollectiveMutationResult> {
  await ensureSeededCollectiveQuests();

  const check = validateContributionInput(rawBody);
  if (!check.ok) {
    return { ok: false, statusCode: 400, error: check.errorKey };
  }

  const [quest] = await withDbRetry(() =>
    db.select().from(sidequestQuests).where(eq(sidequestQuests.id, questId)).limit(1)
  );
  if (!quest || quest.isArchived || !quest.isCollective) {
    return { ok: false, statusCode: 404, error: 'collective_quest_not_found' };
  }
  if (isQuestExpired(quest.expiresAt ? quest.expiresAt.toISOString() : null)) {
    return { ok: false, statusCode: 403, error: 'quest_expired' };
  }

  const targetSteps = clampTargetSteps(quest.targetSteps);
  const nowMs = Date.now();

  const txOutcome = await withDbRetry(() =>
    db.transaction(async (tx) => {
      const [team] = await tx
        .select()
        .from(sidequestTeams)
        .where(eq(sidequestTeams.questId, questId))
        .limit(1);

      if (!team) {
        return { ok: false as const, statusCode: 404 as const, error: 'team_not_found' };
      }
      if (team.rewardDistributed || team.status === 'completed') {
        return {
          ok: false as const,
          statusCode: 409 as const,
          error: 'rewards_already_distributed',
        };
      }

      const [member] = await tx
        .select()
        .from(sidequestTeamMembers)
        .where(
          and(
            eq(sidequestTeamMembers.teamId, team.id),
            eq(sidequestTeamMembers.uid, actor.uid)
          )
        )
        .limit(1);

      if (!member) {
        return { ok: false as const, statusCode: 403 as const, error: 'not_team_member' };
      }

      const verificationCode = computeVerificationTag({
        teamId: team.id,
        questId: quest.id,
        contributorUid: actor.uid,
        proofSummary: check.value.proofSummary,
        timestampMs: nowMs,
      });

      await tx.insert(sidequestCollectiveContributions).values({
        id: makeId('contrib'),
        teamId: team.id,
        questId: quest.id,
        contributorUid: actor.uid,
        contributorId: actor.profileId,
        contributorName: actor.displayName,
        contributorUsername: actor.username,
        proofType: check.value.proofType,
        proofSummary: check.value.proofSummary,
        verificationCode,
        stepsDelta: check.value.stepsDelta,
      });

      await tx
        .update(sidequestTeamMembers)
        .set({
          contributionsCount: sql`${sidequestTeamMembers.contributionsCount} + 1`,
          stepsContributed: sql`${sidequestTeamMembers.stepsContributed} + ${check.value.stepsDelta}`,
        })
        .where(eq(sidequestTeamMembers.id, member.id));

      const nextSteps = team.collectiveSteps + check.value.stepsDelta;
      await tx
        .update(sidequestTeams)
        .set({
          collectiveSteps: nextSteps,
          updatedAt: new Date(nowMs),
        })
        .where(eq(sidequestTeams.id, team.id));

      await tx
        .update(sidequestQuestProgress)
        .set({
          currentStep: Math.min(targetSteps, nextSteps),
          updatedAt: new Date(nowMs),
        })
        .where(
          and(
            eq(sidequestQuestProgress.questId, quest.id),
            eq(sidequestQuestProgress.status, 'in_progress')
          )
        );

      return { ok: true as const };
    })
  );

  if (!txOutcome.ok) {
    return txOutcome;
  }

  const snapshot = await reloadSnapshot(actor.uid);
  return { ok: true, snapshot };
}

export async function postCollectiveMessageInDb(
  actor: CollectiveActor,
  questId: string,
  rawBody: unknown,
  reloadSnapshot: (uid: string) => Promise<SidequestsSnapshotResponse>
): Promise<CollectiveMutationResult> {
  await ensureSeededCollectiveQuests();

  const check = validateMissionMessageInput(rawBody);
  if (!check.ok) {
    return { ok: false, statusCode: 400, error: check.errorKey };
  }

  const [quest] = await withDbRetry(() =>
    db.select().from(sidequestQuests).where(eq(sidequestQuests.id, questId)).limit(1)
  );
  if (!quest || quest.isArchived || !quest.isCollective) {
    return { ok: false, statusCode: 404, error: 'collective_quest_not_found' };
  }

  const [team] = await withDbRetry(() =>
    db.select().from(sidequestTeams).where(eq(sidequestTeams.questId, questId)).limit(1)
  );
  if (!team) {
    return { ok: false, statusCode: 404, error: 'team_not_found' };
  }

  const [member] = await withDbRetry(() =>
    db
      .select()
      .from(sidequestTeamMembers)
      .where(
        and(eq(sidequestTeamMembers.teamId, team.id), eq(sidequestTeamMembers.uid, actor.uid))
      )
      .limit(1)
  );
  if (!member) {
    return { ok: false, statusCode: 403, error: 'not_team_member' };
  }

  await withDbRetry(() =>
    db.insert(sidequestCollectiveMessages).values({
      id: makeId('cmsg'),
      teamId: team.id,
      questId: quest.id,
      authorUid: actor.uid,
      authorId: actor.profileId,
      authorName: actor.displayName,
      authorUsername: actor.username,
      authorAvatarUrl: actor.avatarUrl,
      body: check.body,
    })
  );

  const snapshot = await reloadSnapshot(actor.uid);
  return { ok: true, snapshot };
}

export async function validateCollectiveQuestInDb(
  actor: CollectiveActor,
  questId: string,
  reloadSnapshot: (uid: string) => Promise<SidequestsSnapshotResponse>
): Promise<CollectiveMutationResult> {
  await ensureSeededCollectiveQuests();

  const [quest] = await withDbRetry(() =>
    db.select().from(sidequestQuests).where(eq(sidequestQuests.id, questId)).limit(1)
  );
  if (!quest || quest.isArchived || !quest.isCollective) {
    return { ok: false, statusCode: 404, error: 'collective_quest_not_found' };
  }
  if (isQuestExpired(quest.expiresAt ? quest.expiresAt.toISOString() : null)) {
    return { ok: false, statusCode: 403, error: 'quest_expired' };
  }

  const targetSteps = clampTargetSteps(quest.targetSteps);

  const txResult = await withDbRetry(() =>
    db.transaction(async (tx) => {
      const [team] = await tx
        .select()
        .from(sidequestTeams)
        .where(eq(sidequestTeams.questId, questId))
        .limit(1);

      if (!team) {
        return { ok: false as const, statusCode: 404 as const, error: 'team_not_found' };
      }
      if (team.rewardDistributed || team.status === 'completed') {
        return {
          ok: false as const,
          statusCode: 409 as const,
          error: 'rewards_already_distributed',
        };
      }
      if (team.collectiveSteps < targetSteps) {
        return { ok: false as const, statusCode: 400 as const, error: 'objective_incomplete' };
      }

      const members = await tx
        .select()
        .from(sidequestTeamMembers)
        .where(eq(sidequestTeamMembers.teamId, team.id));

      if (!members.some((m) => m.uid === actor.uid)) {
        return { ok: false as const, statusCode: 403 as const, error: 'not_team_member' };
      }

      const memberSummaries: CollectiveTeamMember[] = members.map((m) => ({
        uid: m.uid,
        profileId: m.profileId,
        displayName: m.displayName,
        username: m.username,
        avatarUrl: m.avatarUrl,
        role: m.role === 'leader' ? 'leader' : 'member',
        contributionsCount: m.contributionsCount,
        stepsContributed: m.stepsContributed,
        joinedAt: m.joinedAt.toISOString(),
        eligibleForReward: m.contributionsCount >= 1 && m.stepsContributed >= 1,
        rewardedAt: null,
      }));

      const eligible = selectEligibleRewardRecipients(memberSummaries);
      if (eligible.length === 0) {
        return {
          ok: false as const,
          statusCode: 400 as const,
          error: 'no_verified_contributions',
        };
      }

      const now = new Date();
      // Atomic single-distribution lock: only succeeds once even under concurrent requests
      const locked = await tx
        .update(sidequestTeams)
        .set({
          status: 'completed',
          rewardDistributed: true,
          completedAt: now,
          updatedAt: now,
        })
        .where(and(eq(sidequestTeams.id, team.id), eq(sidequestTeams.rewardDistributed, false)))
        .returning({ id: sidequestTeams.id });

      if (locked.length === 0) {
        return {
          ok: false as const,
          statusCode: 409 as const,
          error: 'rewards_already_distributed',
        };
      }

      let rewardedCount = 0;
      const eligibleUids = eligible.map((e) => e.uid);
      const existingRewards =
        eligibleUids.length > 0
          ? await tx
              .select()
              .from(sidequestQuestRewards)
              .where(
                and(
                  eq(sidequestQuestRewards.questId, quest.id),
                  inArray(sidequestQuestRewards.uid, eligibleUids)
                )
              )
          : [];
      const alreadyRewardedUids = new Set(existingRewards.map((r) => r.uid));

      for (const recipient of eligible) {
        if (alreadyRewardedUids.has(recipient.uid)) continue;

        const insertedReward = await tx
          .insert(sidequestQuestRewards)
          .values({
            questId: quest.id,
            teamId: team.id,
            uid: recipient.uid,
            xpAwarded: quest.xpReward,
            distributedAt: now,
          })
          .onConflictDoNothing({
            target: [sidequestQuestRewards.questId, sidequestQuestRewards.uid],
          })
          .returning({ id: sidequestQuestRewards.id });

        if (insertedReward.length === 0) continue;
        rewardedCount += 1;

        await tx
          .insert(completedQuests)
          .values({
            uid: recipient.uid,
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
          });

        const vibePointsReward = getQuestVibePointsReward(
          quest.difficulty as QuestDifficulty,
          true
        );

        await tx
          .insert(xpEvents)
          .values({
            uid: recipient.uid,
            actionType: 'quest_completed',
            sourceId: quest.id,
            labelFr: `${quest.titleFr} (${team.teamName})`,
            labelEn: `${quest.titleEn} (${team.teamName})`,
            xpAmount: quest.xpReward,
          })
          .onConflictDoNothing({
            target: [xpEvents.uid, xpEvents.actionType, xpEvents.sourceId],
          });

        await tx
          .insert(vibePointEvents)
          .values({
            uid: recipient.uid,
            actionType: 'collective_quest_completed',
            sourceId: quest.id,
            labelFr: `${quest.titleFr} (${team.teamName})`,
            labelEn: `${quest.titleEn} (${team.teamName})`,
            pointsAmount: vibePointsReward,
          })
          .onConflictDoNothing({
            target: [vibePointEvents.uid, vibePointEvents.actionType, vibePointEvents.sourceId],
          });

        await tx
          .insert(sidequestQuestProgress)
          .values({
            uid: recipient.uid,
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

        await tx.insert(userNotifications).values({
          id: makeId('unotif'),
          recipientUid: recipient.uid,
          type: 'collective_quest_reward',
          discussionId: quest.id,
          commentId: team.id,
          actorUid: actor.uid,
          actorName: actor.displayName,
          messageFr: `Mission collective « ${quest.titleFr} » validée ! +${quest.xpReward} XP et +${vibePointsReward} Points VIBE attribués.`,
          messageEn: `Collective mission "${quest.titleEn}" validated! +${quest.xpReward} XP and +${vibePointsReward} VIBE Points awarded.`,
          read: false,
        });
      }

      return { ok: true as const, rewardedCount };
    })
  );

  if (!txResult.ok) {
    return txResult;
  }

  const [snapshot, progression] = await Promise.all([
    reloadSnapshot(actor.uid),
    getUserProgression(actor.uid),
  ]);
  return {
    ok: true,
    snapshot,
    progression,
    rewardedCount: txResult.rewardedCount,
  };
}
