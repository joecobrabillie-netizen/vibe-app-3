import crypto from 'node:crypto';
import { and, desc, eq, inArray, or } from 'drizzle-orm';
import { db } from './index.ts';
import { formatSafePgError, withDbRetry } from '../logic/dbResilience.ts';
import {
  buildReplyNotificationMessage,
  computeDiscussionCounts,
  filterAndSortDiscussions,
  normalizeDiscussionCategory,
  normalizeDiscussionCategoryFilter,
  normalizeDiscussionFilter,
  paginateDiscussions,
  type DiscussionCategoryFilter,
  type DiscussionCategoryId,
  type DiscussionFilterMode,
  type DiscussionSortMode,
  type DiscussionsPageResponse,
  type ServerDiscussionCommentPayload,
  type ServerDiscussionPayload,
  type ServerNotificationPayload,
} from '../logic/unfilteredDiscussions.ts';
import {
  unfilteredDiscussionComments,
  unfilteredDiscussionFollows,
  unfilteredDiscussionReactions,
  unfilteredDiscussions,
  unfilteredHiddenContents,
  userBlocks,
  userNotifications,
  userSafetySettings,
} from './schema.ts';
import { awardVibePointsIdempotent } from './progression.ts';
import { VIBE_POINT_REWARDS } from '../logic/progression.ts';
import type { ReactionKind, SensitivityLevel, UserRole } from '../types/vibe.ts';

export interface DiscussionDbActor {
  uid: string;
  userId: string;
  name: string;
  username: string;
  xp: number;
  role: UserRole;
  isMinor: boolean;
}

interface SeedDiscussionDef {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorXp: number;
  category: DiscussionCategoryId;
  isDailyQuestion: boolean;
  titleFr: string;
  titleEn: string;
  promptFr: string;
  promptEn: string;
  sensitivity: SensitivityLevel;
  baseReactions: Record<ReactionKind, number>;
  createdHoursAgo: number;
}

const DEFAULT_DISCUSSIONS_SEED: SeedDiscussionDef[] = [
  {
    id: 'disc_gaming_1',
    authorId: 'user_leo',
    authorName: 'Léo',
    authorUsername: 'leo.skates',
    authorXp: 820,
    category: 'gaming',
    isDailyQuestion: true,
    titleFr: 'Jeux solo ou coop entre amis : qu’est-ce qui te rassemble le plus ?',
    titleEn: 'Solo story games or co-op with friends: what brings you together most?',
    promptFr:
      'Entre soirées coop, jeux indés narratifs et tournois amicaux, quel format gaming te donne le plus d’énergie ?',
    promptEn:
      'Between co-op nights with friends, indie story games, and friendly tournaments, which gaming format gives you the best energy?',
    sensitivity: 'standard',
    baseReactions: { spark: 25, clap: 15, fire: 12 },
    createdHoursAgo: 2,
  },
  {
    id: 'disc_1',
    authorId: 'user_sora',
    authorName: 'Sora',
    authorUsername: 'sora.admin',
    authorXp: 3400,
    category: 'creation',
    isDailyQuestion: true,
    titleFr: 'Comment créer en ligne sans subir la pression des algorithmes ?',
    titleEn: 'How do we create online without feeling burned out by algorithms?',
    promptFr:
      'Partage tes astuces pour publier par plaisir et garder un rythme sain dans tes projets.',
    promptEn:
      'Share your practical ways to create for joy and keep a healthy pace across projects.',
    sensitivity: 'standard',
    baseReactions: { spark: 29, clap: 14, fire: 7 },
    createdHoursAgo: 4,
  },
  {
    id: 'disc_music_1',
    authorId: 'user_maya',
    authorName: 'Maya',
    authorUsername: 'maya.studio',
    authorXp: 2450,
    category: 'music',
    isDailyQuestion: false,
    titleFr: 'Albums entiers ou playlists d’ambiance : comment écoutes-tu ta musique ?',
    titleEn: 'Full albums or mood playlists: how do you listen to music today?',
    promptFr:
      'As-tu encore des disques que tu écoutes du début à la fin sans passer aucun morceau ?',
    promptEn:
      'Do you still listen to full albums from start to finish without skipping a track?',
    sensitivity: 'standard',
    baseReactions: { spark: 31, clap: 19, fire: 10 },
    createdHoursAgo: 5,
  },
  {
    id: 'disc_2',
    authorId: 'user_maya',
    authorName: 'Maya',
    authorUsername: 'maya.studio',
    authorXp: 2450,
    category: 'tech',
    isDailyQuestion: true,
    titleFr: 'Faut-il supprimer le scroll infini pour protéger notre attention ?',
    titleEn: 'Should infinite scroll disappear to protect our focus?',
    promptFr:
      'Entre formats courts, flux chronologiques et pauses quotidiennes, qu’est-ce qui marche vraiment pour toi ?',
    promptEn:
      'Between short-form clips, chronological feeds, and daily pauses, what genuinely works for you?',
    sensitivity: 'standard',
    baseReactions: { spark: 22, clap: 18, fire: 9 },
    createdHoursAgo: 7,
  },
  {
    id: 'disc_society_1',
    authorId: 'user_sora',
    authorName: 'Sora',
    authorUsername: 'sora.admin',
    authorXp: 3400,
    category: 'society',
    isDailyQuestion: false,
    titleFr: 'Qu’est-ce qui rend un espace en ligne vraiment accueillant en 2026 ?',
    titleEn: 'What makes an online space feel genuinely welcoming in 2026?',
    promptFr:
      'Modération transparente, petits groupes thématiques ou règles co-construites : qu’est-ce qui fait la différence ?',
    promptEn:
      'Transparent moderation, small topic rooms, or community-built rules: what makes the biggest difference?',
    sensitivity: 'standard',
    baseReactions: { spark: 27, clap: 21, fire: 8 },
    createdHoursAgo: 9,
  },
  {
    id: 'disc_mature_1',
    authorId: 'user_maya',
    authorName: 'Maya',
    authorUsername: 'maya.studio',
    authorXp: 2450,
    category: 'society',
    isDailyQuestion: false,
    titleFr: 'Équilibre études, premiers jobs et santé mentale entre 18 et 30 ans',
    titleEn: 'Balancing university, early career, and mental health between 18 and 30',
    promptFr:
      'Comment poses-tu tes limites face au burn-out dans ton premier job ou tes études ?',
    promptEn:
      'How do you set boundaries around burnout during university or your first job?',
    sensitivity: 'mature_18_plus',
    baseReactions: { spark: 36, clap: 24, fire: 11 },
    createdHoursAgo: 12,
  },
  {
    id: 'disc_general_1',
    authorId: 'user_leo',
    authorName: 'Léo',
    authorUsername: 'leo.skates',
    authorXp: 820,
    category: 'general',
    isDailyQuestion: false,
    titleFr: 'Ton rituel du dimanche pour recharger les batteries sans écran',
    titleEn: 'Your favorite screen-free Sunday ritual to recharge',
    promptFr:
      'Balade, cuisine, dessin, sport ou lecture : quel petit rituel te fait du bien chaque semaine ?',
    promptEn:
      'Walks, cooking, sketching, sports, or reading: which small ritual recharges you every week?',
    sensitivity: 'standard',
    baseReactions: { spark: 19, clap: 13, fire: 6 },
    createdHoursAgo: 14,
  },
  {
    id: 'disc_3',
    authorId: 'user_leo',
    authorName: 'Léo',
    authorUsername: 'leo.skates',
    authorXp: 820,
    category: 'lifestyle',
    isDailyQuestion: false,
    titleFr: 'Comment se faire des amis créatifs dans une nouvelle ville ?',
    titleEn: 'How do you find creative friends when moving to a new city?',
    promptFr:
      'Quels lieux ou activités en petit groupe t’ont aidé à briser la glace sans stress ?',
    promptEn:
      'Which small-group spots or activities helped you break the ice without social pressure?',
    sensitivity: 'standard',
    baseReactions: { spark: 42, clap: 28, fire: 16 },
    createdHoursAgo: 18,
  },
  {
    id: 'disc_4',
    authorId: 'user_sora',
    authorName: 'Sora',
    authorUsername: 'sora.admin',
    authorXp: 3400,
    category: 'creation',
    isDailyQuestion: false,
    titleFr: 'Création artisanale vs outils IA : quelle place pour nos projets ?',
    titleEn: 'Handmade craft vs AI tools: where should young creators draw the line?',
    promptFr:
      'Où places-tu la limite entre inspiration assistée et expression personnelle authentique ?',
    promptEn:
      'Where do you draw the line between assisted inspiration and authentic personal voice?',
    sensitivity: 'standard',
    baseReactions: { spark: 18, clap: 11, fire: 5 },
    createdHoursAgo: 32,
  },
];

interface SeedCommentDef {
  id: string;
  discussionId: string;
  parentCommentId: string | null;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorXp: number;
  body: string;
  createdHoursAgo: number;
}

const DEFAULT_COMMENTS_SEED: SeedCommentDef[] = [
  {
    id: 'comm_disc_gaming_1',
    discussionId: 'disc_gaming_1',
    parentCommentId: null,
    authorId: 'user_maya',
    authorName: 'Maya',
    authorUsername: 'maya.studio',
    authorXp: 2450,
    body: 'Les jeux coop à 2 ou 3 joueurs sur un canapé ou en vocal restent mes meilleurs souvenirs !',
    createdHoursAgo: 1,
  },
  {
    id: 'comm_disc_2',
    discussionId: 'disc_1',
    parentCommentId: null,
    authorId: 'user_leo',
    authorName: 'Léo',
    authorUsername: 'leo.skates',
    authorXp: 820,
    body: 'Perso je coupe les compteurs de vues et je poste uniquement mes progrès du dimanche !',
    createdHoursAgo: 3,
  },
  {
    id: 'comm_disc_2_reply',
    discussionId: 'disc_1',
    parentCommentId: 'comm_disc_2',
    authorId: 'user_maya',
    authorName: 'Maya',
    authorUsername: 'maya.studio',
    authorXp: 2450,
    body: 'Tellement vrai, le rituel du dimanche enlève toute la pression quotidienne.',
    createdHoursAgo: 2,
  },
  {
    id: 'comm_disc_music_1',
    discussionId: 'disc_music_1',
    parentCommentId: null,
    authorId: 'user_sora',
    authorName: 'Sora',
    authorUsername: 'sora.admin',
    authorXp: 3400,
    body: 'Rien ne bat l’écoute d’un album entier en marchant ou en dessinant le soir.',
    createdHoursAgo: 4,
  },
  {
    id: 'comm_disc_focus_1',
    discussionId: 'disc_2',
    parentCommentId: null,
    authorId: 'user_sora',
    authorName: 'Sora',
    authorUsername: 'sora.admin',
    authorXp: 3400,
    body: 'Un flux limité à 10 nouveautés par session change complètement la façon dont on lit.',
    createdHoursAgo: 6,
  },
  {
    id: 'comm_disc_focus_2',
    discussionId: 'disc_2',
    parentCommentId: 'comm_disc_focus_1',
    authorId: 'user_leo',
    authorName: 'Léo',
    authorUsername: 'leo.skates',
    authorXp: 820,
    body: 'Oui ! Savoir qu’on arrive au bout du fil donne envie de sortir créer.',
    createdHoursAgo: 5,
  },
  {
    id: 'comm_disc_focus_3',
    discussionId: 'disc_2',
    parentCommentId: null,
    authorId: 'user_maya',
    authorName: 'Maya',
    authorUsername: 'maya.studio',
    authorXp: 2450,
    body: 'Et surtout zéro lecture automatique de vidéos sans clic explicite.',
    createdHoursAgo: 4,
  },
  {
    id: 'comm_disc_city_1',
    discussionId: 'disc_3',
    parentCommentId: null,
    authorId: 'user_maya',
    authorName: 'Maya',
    authorUsername: 'maya.studio',
    authorXp: 2450,
    body: 'Les ateliers fanzine et sérigraphie de quartier sont parfaits : on discute naturellement autour d’une table.',
    createdHoursAgo: 15,
  },
];

let discussionsSeeded = false;

export async function ensureSeededDiscussions(): Promise<void> {
  if (discussionsSeeded) return;
  try {
    const now = Date.now();
    await withDbRetry(async () => {
      await db
        .insert(unfilteredDiscussions)
        .values(
          DEFAULT_DISCUSSIONS_SEED.map((d, idx) => {
            const created = new Date(now - d.createdHoursAgo * 3_600_000);
            return {
              id: d.id,
              authorUid: `demo:${d.authorId}`,
              authorId: d.authorId,
              authorName: d.authorName,
              authorUsername: d.authorUsername,
              authorXp: d.authorXp,
              category: d.category,
              isDailyQuestion: d.isDailyQuestion,
              titleFr: d.titleFr,
              titleEn: d.titleEn,
              promptFr: d.promptFr,
              promptEn: d.promptEn,
              sensitivity: d.sensitivity,
              isModerated: true,
              status: 'active',
              baseReactionsJson: d.baseReactions,
              sortOrder: idx + 1,
              createdAt: created,
              updatedAt: created,
            };
          })
        )
        .onConflictDoNothing({ target: unfilteredDiscussions.id });

      for (const d of DEFAULT_DISCUSSIONS_SEED) {
        await db
          .update(unfilteredDiscussions)
          .set({ category: d.category, isDailyQuestion: d.isDailyQuestion })
          .where(eq(unfilteredDiscussions.id, d.id));
      }

      await db
        .insert(unfilteredDiscussionComments)
        .values(
          DEFAULT_COMMENTS_SEED.map((c) => {
            const created = new Date(now - c.createdHoursAgo * 3_600_000);
            return {
              id: c.id,
              discussionId: c.discussionId,
              parentCommentId: c.parentCommentId,
              authorUid: `demo:${c.authorId}`,
              authorId: c.authorId,
              authorName: c.authorName,
              authorUsername: c.authorUsername,
              authorXp: c.authorXp,
              body: c.body,
              status: 'active',
              editedAt: null,
              createdAt: created,
              updatedAt: created,
            };
          })
        )
        .onConflictDoNothing({ target: unfilteredDiscussionComments.id });
    });

    discussionsSeeded = true;
  } catch (error) {
    console.error('Database seed discussions failed:', formatSafePgError(error));
    throw new Error('Database query failed. Please try again later.');
  }
}

export async function getUserNotificationsInDb(
  recipientUid: string | null
): Promise<ServerNotificationPayload[]> {
  if (!recipientUid) return [];
  try {
    const rows = await withDbRetry(() =>
      db
        .select()
        .from(userNotifications)
        .where(eq(userNotifications.recipientUid, recipientUid))
        .orderBy(desc(userNotifications.createdAt))
        .limit(25)
    );
    return rows.map((r) => ({
      id: r.id,
      type:
        r.type === 'comment_reply' ||
        r.type === 'event_reminder' ||
        r.type === 'event_published'
          ? r.type
          : 'discussion_reply',
      discussionId: r.discussionId,
      commentId: r.commentId,
      actorId: r.actorUid,
      actorName: r.actorName,
      message: { fr: r.messageFr, en: r.messageEn },
      read: r.read,
      createdAt: r.createdAt.toISOString(),
    }));
  } catch (error) {
    console.error('Database load notifications failed:', formatSafePgError(error));
    throw new Error('Database query failed. Please try again later.');
  }
}

export async function markUserNotificationsReadInDb(
  recipientUid: string,
  notificationIds?: string[]
): Promise<ServerNotificationPayload[]> {
  try {
    await withDbRetry(async () => {
      if (notificationIds && notificationIds.length > 0) {
        await db
          .update(userNotifications)
          .set({ read: true })
          .where(
            and(
              eq(userNotifications.recipientUid, recipientUid),
              inArray(userNotifications.id, notificationIds)
            )
          );
      } else {
        await db
          .update(userNotifications)
          .set({ read: true })
          .where(eq(userNotifications.recipientUid, recipientUid));
      }
    });
    return await getUserNotificationsInDb(recipientUid);
  } catch (error) {
    console.error('Database mark notifications read failed:', formatSafePgError(error));
    throw new Error('Database query failed. Please try again later.');
  }
}

export async function getDiscussionsPage(params: {
  viewerUid: string | null;
  viewerIsMinor: boolean;
  category?: DiscussionCategoryFilter;
  filter?: DiscussionFilterMode;
  sort?: DiscussionSortMode;
  offset: number;
  limit: number;
}): Promise<DiscussionsPageResponse> {
  await ensureSeededDiscussions();

  const { viewerUid, viewerIsMinor, offset, limit } = params;
  const activeCategory = normalizeDiscussionCategoryFilter(params.category);
  const activeFilter = normalizeDiscussionFilter(params.filter ?? params.sort);

  try {
    const [
      discRows,
      commentRows,
      reactionRows,
      followRows,
      hiddenRows,
      blockRows,
      notifications,
    ] = await withDbRetry(() =>
      Promise.all([
        db
          .select()
          .from(unfilteredDiscussions)
          .where(eq(unfilteredDiscussions.status, 'active')),
        db
          .select()
          .from(unfilteredDiscussionComments)
          .where(eq(unfilteredDiscussionComments.status, 'active')),
        db.select().from(unfilteredDiscussionReactions),
        db.select().from(unfilteredDiscussionFollows),
        viewerUid
          ? db
              .select()
              .from(unfilteredHiddenContents)
              .where(
                or(
                  eq(unfilteredHiddenContents.userUid, viewerUid),
                  eq(unfilteredHiddenContents.userUid, '__global__')
                )
              )
          : db
              .select()
              .from(unfilteredHiddenContents)
              .where(eq(unfilteredHiddenContents.userUid, '__global__')),
        viewerUid
          ? db
              .select({ blockedUserId: userBlocks.blockedUserId })
              .from(userBlocks)
              .where(eq(userBlocks.uid, viewerUid))
          : Promise.resolve([]),
        getUserNotificationsInDb(viewerUid),
      ])
    );

    const blockedIds = new Set(blockRows.map((b) => b.blockedUserId));
    const hiddenDiscIds = new Set<string>();
    const hiddenCommentIds = new Set<string>();
    for (const h of hiddenRows) {
      if (h.targetType === 'discussion') hiddenDiscIds.add(h.targetId);
      if (h.targetType === 'comment') hiddenCommentIds.add(h.targetId);
    }

    const discReactionsMap = new Map<
      string,
      { counts: Record<ReactionKind, number>; userReaction: ReactionKind | null }
    >();
    const commentReactionsMap = new Map<
      string,
      { counts: Record<ReactionKind, number>; userReaction: ReactionKind | null }
    >();

    for (const r of reactionRows) {
      const targetMap = r.targetType === 'comment' ? commentReactionsMap : discReactionsMap;
      let entry = targetMap.get(r.targetId);
      if (!entry) {
        entry = { counts: { spark: 0, clap: 0, fire: 0 }, userReaction: null };
        targetMap.set(r.targetId, entry);
      }
      if (r.kind === 'spark' || r.kind === 'clap' || r.kind === 'fire') {
        entry.counts[r.kind] += 1;
        if (viewerUid && r.userUid === viewerUid) {
          entry.userReaction = r.kind;
        }
      }
    }

    const followersCountMap = new Map<string, number>();
    const viewerFollowedIds = new Set<string>();
    for (const f of followRows) {
      followersCountMap.set(f.discussionId, (followersCountMap.get(f.discussionId) ?? 0) + 1);
      if (viewerUid && f.userUid === viewerUid) {
        viewerFollowedIds.add(f.discussionId);
      }
    }

    // Filter comments for blocked/hidden first, then drop replies whose ancestor was hidden/blocked
    const candidateCommentsById = new Map<string, (typeof commentRows)[number]>();
    for (const c of commentRows) {
      if (hiddenCommentIds.has(c.id)) continue;
      if (blockedIds.has(c.authorId) || blockedIds.has(c.authorUid)) continue;
      candidateCommentsById.set(c.id, c);
    }

    const isCommentChainVisible = (c: (typeof commentRows)[number]): boolean => {
      let currentParentId = c.parentCommentId;
      let guard = 0;
      while (currentParentId && guard < 12) {
        const parent = candidateCommentsById.get(currentParentId);
        if (!parent) return false;
        currentParentId = parent.parentCommentId;
        guard += 1;
      }
      return true;
    };

    const visibleCommentsByDisc = new Map<string, ServerDiscussionCommentPayload[]>();
    const latestActivityByDisc = new Map<string, number>();

    for (const c of candidateCommentsById.values()) {
      if (!isCommentChainVisible(c)) continue;
      const reactInfo = commentReactionsMap.get(c.id);
      const payload: ServerDiscussionCommentPayload = {
        id: c.id,
        discussionId: c.discussionId,
        parentCommentId: c.parentCommentId ?? null,
        authorId: c.authorId,
        authorName: c.authorName,
        authorUsername: c.authorUsername,
        authorXp: c.authorXp,
        body: c.body,
        status: 'active',
        reactions: reactInfo ? reactInfo.counts : { spark: 0, clap: 0, fire: 0 },
        userReaction: reactInfo ? reactInfo.userReaction : null,
        editedAt: c.editedAt ? c.editedAt.toISOString() : null,
        createdAt: c.createdAt.toISOString(),
      };
      const arr = visibleCommentsByDisc.get(c.discussionId) ?? [];
      arr.push(payload);
      visibleCommentsByDisc.set(c.discussionId, arr);

      const cTime = c.createdAt.getTime();
      const prevMax = latestActivityByDisc.get(c.discussionId) ?? 0;
      if (cTime > prevMax) {
        latestActivityByDisc.set(c.discussionId, cTime);
      }
    }

    const visibleDiscussions: ServerDiscussionPayload[] = [];
    for (const d of discRows) {
      if (viewerIsMinor && d.sensitivity === 'mature_18_plus') continue;
      if (hiddenDiscIds.has(d.id)) continue;
      if (blockedIds.has(d.authorId) || blockedIds.has(d.authorUid)) continue;

      const base = d.baseReactionsJson ?? { spark: 0, clap: 0, fire: 0 };
      const reactInfo = discReactionsMap.get(d.id);
      const reactions: Record<ReactionKind, number> = {
        spark: Math.max(0, Number(base.spark || 0)) + (reactInfo?.counts.spark ?? 0),
        clap: Math.max(0, Number(base.clap || 0)) + (reactInfo?.counts.clap ?? 0),
        fire: Math.max(0, Number(base.fire || 0)) + (reactInfo?.counts.fire ?? 0),
      };

      const discComments = visibleCommentsByDisc.get(d.id) ?? [];
      const createdMs = d.createdAt.getTime();
      const lastActivityMs = Math.max(createdMs, latestActivityByDisc.get(d.id) ?? 0);

      visibleDiscussions.push({
        id: d.id,
        authorId: d.authorId,
        authorName: d.authorName,
        authorUsername: d.authorUsername,
        authorXp: d.authorXp,
        category: normalizeDiscussionCategory(d.category),
        isDailyQuestion: Boolean(d.isDailyQuestion),
        title: { fr: d.titleFr, en: d.titleEn },
        prompt: { fr: d.promptFr, en: d.promptEn },
        sensitivity: d.sensitivity === 'mature_18_plus' ? 'mature_18_plus' : 'standard',
        isModerated: d.isModerated,
        status: 'active',
        reactions,
        userReaction: reactInfo?.userReaction ?? null,
        isFollowed: viewerFollowedIds.has(d.id),
        followersCount: followersCountMap.get(d.id) ?? 0,
        replyCount: discComments.length,
        lastActivityAt: new Date(lastActivityMs).toISOString(),
        createdAt: d.createdAt.toISOString(),
      });
    }

    const { categoryCounts, filterCounts } = computeDiscussionCounts(visibleDiscussions, {
      category: activeCategory,
      filter: activeFilter,
    });

    const filteredSorted = filterAndSortDiscussions(visibleDiscussions, {
      category: activeCategory,
      filter: activeFilter,
    });
    const paged = paginateDiscussions(filteredSorted, offset, limit);

    const commentsByDiscussion: Record<string, ServerDiscussionCommentPayload[]> = {};
    for (const item of paged.items) {
      const list = visibleCommentsByDisc.get(item.id) ?? [];
      list.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
      commentsByDiscussion[item.id] = list;
    }

    return {
      items: paged.items,
      commentsByDiscussion,
      totalCount: paged.totalCount,
      hasMore: paged.hasMore,
      offset: paged.offset,
      limit: paged.limit,
      category: activeCategory,
      filter: activeFilter,
      sort: activeFilter,
      categoryCounts,
      filterCounts,
      notifications,
    };
  } catch (error) {
    console.error('Database load discussions failed:', formatSafePgError(error));
    throw new Error('Database query failed. Please try again later.');
  }
}

export async function createDiscussionInDb(
  actor: DiscussionDbActor,
  input: {
    title: string;
    prompt: string;
    category?: DiscussionCategoryId;
    sensitivity: SensitivityLevel;
  }
): Promise<{ ok: true; discussionId: string }> {
  await ensureSeededDiscussions();

  const discussionId = `disc_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  const effectiveSensitivity: SensitivityLevel = actor.isMinor ? 'standard' : input.sensitivity;
  const effectiveCategory = normalizeDiscussionCategory(input.category);

  try {
    await withDbRetry(() =>
      db.transaction(async (tx) => {
        await tx.insert(unfilteredDiscussions).values({
          id: discussionId,
          authorUid: actor.uid,
          authorId: actor.userId,
          authorName: actor.name,
          authorUsername: actor.username,
          authorXp: actor.xp,
          category: effectiveCategory,
          isDailyQuestion: false,
          titleFr: input.title,
          titleEn: input.title,
          promptFr: input.prompt,
          promptEn: input.prompt,
          sensitivity: effectiveSensitivity,
          isModerated: true,
          status: 'active',
          baseReactionsJson: { spark: 0, clap: 0, fire: 0 },
          sortOrder: 0,
        });

        await tx
          .insert(unfilteredDiscussionFollows)
          .values({
            discussionId,
            userUid: actor.uid,
          })
          .onConflictDoNothing({
            target: [unfilteredDiscussionFollows.discussionId, unfilteredDiscussionFollows.userUid],
          });
      })
    );
    await awardVibePointsIdempotent({
      uid: actor.uid,
      actionType: 'discussion_created',
      sourceId: discussionId,
      labelFr: input.title,
      labelEn: input.title,
      pointsAmount: VIBE_POINT_REWARDS.discussionCreated,
      dailyCap: VIBE_POINT_REWARDS.dailyDiscussionPointsCap,
    }).catch((err) => {
      console.warn('Non-blocking discussion create VIBE points warning:', formatSafePgError(err));
    });

    return { ok: true, discussionId };
  } catch (error) {
    console.error('Database create discussion failed:', formatSafePgError(error));
    throw new Error('Database query failed. Please try again later.');
  }
}

export async function addDiscussionCommentInDb(
  actor: DiscussionDbActor,
  discussionId: string,
  body: string,
  parentCommentId: string | null
): Promise<
  | { ok: true; commentId: string }
  | { ok: false; code: 'not_found' | 'forbidden_minor' | 'blocked' | 'invalid_parent'; error: string }
> {
  await ensureSeededDiscussions();

  try {
    const discRows = await withDbRetry(() =>
      db
        .select()
        .from(unfilteredDiscussions)
        .where(eq(unfilteredDiscussions.id, discussionId))
        .limit(1)
    );
    const disc = discRows[0];
    if (!disc || disc.status !== 'active') {
      return { ok: false, code: 'not_found', error: 'Discussion not found.' };
    }
    if (actor.isMinor && disc.sensitivity === 'mature_18_plus') {
      return {
        ok: false,
        code: 'forbidden_minor',
        error: 'Restricted under minor protection.',
      };
    }

    // Check blocks between actor and discussion author
    const actorAndAuthorBlocks = await withDbRetry(() =>
      db
        .select()
        .from(userBlocks)
        .where(
          or(
            and(eq(userBlocks.uid, actor.uid), eq(userBlocks.blockedUserId, disc.authorId)),
            and(eq(userBlocks.uid, disc.authorUid), eq(userBlocks.blockedUserId, actor.userId))
          )
        )
    );
    if (actorAndAuthorBlocks.length > 0) {
      return { ok: false, code: 'blocked', error: 'Interaction blocked by safety preferences.' };
    }

    let parentComment: typeof unfilteredDiscussionComments.$inferSelect | null = null;
    if (parentCommentId) {
      const parentRows = await withDbRetry(() =>
        db
          .select()
          .from(unfilteredDiscussionComments)
          .where(eq(unfilteredDiscussionComments.id, parentCommentId))
          .limit(1)
      );
      parentComment = parentRows[0] ?? null;
      if (
        !parentComment ||
        parentComment.status !== 'active' ||
        parentComment.discussionId !== discussionId
      ) {
        return { ok: false, code: 'invalid_parent', error: 'Parent comment does not exist.' };
      }
    }

    const commentId = `comm_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;

    await withDbRetry(() =>
      db.insert(unfilteredDiscussionComments).values({
        id: commentId,
        discussionId,
        parentCommentId: parentComment ? parentComment.id : null,
        authorUid: actor.uid,
        authorId: actor.userId,
        authorName: actor.name,
        authorUsername: actor.username,
        authorXp: actor.xp,
        body,
        status: 'active',
        editedAt: null,
      })
    );

    // Build persisted reply notifications for followers, discussion author, and direct parent author
    const followerRows = await withDbRetry(() =>
      db
        .select({ userUid: unfilteredDiscussionFollows.userUid })
        .from(unfilteredDiscussionFollows)
        .where(eq(unfilteredDiscussionFollows.discussionId, discussionId))
    );

    const directRecipientUid =
      parentComment && parentComment.authorUid !== actor.uid ? parentComment.authorUid : null;

    const threadRecipientUids = new Set<string>();
    if (disc.authorUid !== actor.uid && disc.authorUid !== directRecipientUid) {
      threadRecipientUids.add(disc.authorUid);
    }
    for (const f of followerRows) {
      if (f.userUid !== actor.uid && f.userUid !== directRecipientUid) {
        threadRecipientUids.add(f.userUid);
      }
    }

    const allPotentialRecipients = [
      ...(directRecipientUid ? [directRecipientUid] : []),
      ...Array.from(threadRecipientUids),
    ];

    if (allPotentialRecipients.length > 0) {
      const [safetyRows, recipientBlockRows] = await withDbRetry(() =>
        Promise.all([
          db
            .select({
              uid: userSafetySettings.uid,
              notifyComments: userSafetySettings.notifyComments,
            })
            .from(userSafetySettings)
            .where(inArray(userSafetySettings.uid, allPotentialRecipients)),
          db
            .select({ uid: userBlocks.uid })
            .from(userBlocks)
            .where(
              and(
                inArray(userBlocks.uid, allPotentialRecipients),
                eq(userBlocks.blockedUserId, actor.userId)
              )
            ),
        ])
      );

      const optedOutUids = new Set(
        safetyRows.filter((s) => s.notifyComments === false).map((s) => s.uid)
      );
      const blockedByRecipientUids = new Set(recipientBlockRows.map((b) => b.uid));

      const notificationsToInsert: Array<typeof userNotifications.$inferInsert> = [];

      if (
        directRecipientUid &&
        !optedOutUids.has(directRecipientUid) &&
        !blockedByRecipientUids.has(directRecipientUid)
      ) {
        const msg = buildReplyNotificationMessage({
          actorName: actor.name,
          discussionTitleFr: disc.titleFr,
          discussionTitleEn: disc.titleEn,
          isDirectReplyToComment: true,
        });
        notificationsToInsert.push({
          id: `unotif_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`,
          recipientUid: directRecipientUid,
          type: 'comment_reply',
          discussionId,
          commentId,
          actorUid: actor.uid,
          actorName: actor.name,
          messageFr: msg.fr,
          messageEn: msg.en,
          read: false,
        });
      }

      for (const recUid of threadRecipientUids) {
        if (optedOutUids.has(recUid) || blockedByRecipientUids.has(recUid)) continue;
        const msg = buildReplyNotificationMessage({
          actorName: actor.name,
          discussionTitleFr: disc.titleFr,
          discussionTitleEn: disc.titleEn,
          isDirectReplyToComment: false,
        });
        notificationsToInsert.push({
          id: `unotif_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`,
          recipientUid: recUid,
          type: 'discussion_reply',
          discussionId,
          commentId,
          actorUid: actor.uid,
          actorName: actor.name,
          messageFr: msg.fr,
          messageEn: msg.en,
          read: false,
        });
      }

      if (notificationsToInsert.length > 0) {
        await withDbRetry(() => db.insert(userNotifications).values(notificationsToInsert));
      }
    }

    await awardVibePointsIdempotent({
      uid: actor.uid,
      actionType: 'discussion_commented',
      sourceId: commentId,
      labelFr: `Débat : ${disc.titleFr}`,
      labelEn: `Debate: ${disc.titleEn}`,
      pointsAmount: VIBE_POINT_REWARDS.discussionCommented,
      dailyCap: VIBE_POINT_REWARDS.dailyCommentPointsCap,
    }).catch((err) => {
      console.warn('Non-blocking discussion comment VIBE points warning:', formatSafePgError(err));
    });

    return { ok: true, commentId };
  } catch (error) {
    console.error('Database add discussion comment failed:', formatSafePgError(error));
    throw new Error('Database query failed. Please try again later.');
  }
}

export async function updateDiscussionCommentInDb(
  actorUid: string,
  commentId: string,
  body: string
): Promise<
  | { ok: true }
  | { ok: false; code: 'not_found' | 'forbidden'; error: string }
> {
  try {
    const rows = await withDbRetry(() =>
      db
        .select()
        .from(unfilteredDiscussionComments)
        .where(eq(unfilteredDiscussionComments.id, commentId))
        .limit(1)
    );
    const existing = rows[0];
    if (!existing || existing.status !== 'active') {
      return { ok: false, code: 'not_found', error: 'Comment not found.' };
    }
    if (existing.authorUid !== actorUid) {
      return { ok: false, code: 'forbidden', error: 'Only the author can edit this comment.' };
    }

    const now = new Date();
    await withDbRetry(() =>
      db
        .update(unfilteredDiscussionComments)
        .set({ body, editedAt: now, updatedAt: now })
        .where(eq(unfilteredDiscussionComments.id, commentId))
    );
    return { ok: true };
  } catch (error) {
    console.error('Database update discussion comment failed:', formatSafePgError(error));
    throw new Error('Database query failed. Please try again later.');
  }
}

export async function deleteDiscussionCommentInDb(
  actorUid: string,
  actorRole: UserRole,
  commentId: string
): Promise<
  | { ok: true }
  | { ok: false; code: 'not_found' | 'forbidden'; error: string }
> {
  try {
    const rows = await withDbRetry(() =>
      db
        .select()
        .from(unfilteredDiscussionComments)
        .where(eq(unfilteredDiscussionComments.id, commentId))
        .limit(1)
    );
    const existing = rows[0];
    if (!existing || existing.status !== 'active') {
      return { ok: false, code: 'not_found', error: 'Comment not found.' };
    }
    const isMod = actorRole === 'admin' || actorRole === 'moderator';
    if (existing.authorUid !== actorUid && !isMod) {
      return { ok: false, code: 'forbidden', error: 'Only the author or moderator can delete this comment.' };
    }

    const now = new Date();
    await withDbRetry(() =>
      db
        .update(unfilteredDiscussionComments)
        .set({ status: 'deleted', updatedAt: now })
        .where(
          or(
            eq(unfilteredDiscussionComments.id, commentId),
            eq(unfilteredDiscussionComments.parentCommentId, commentId)
          )
        )
    );
    return { ok: true };
  } catch (error) {
    console.error('Database delete discussion comment failed:', formatSafePgError(error));
    throw new Error('Database query failed. Please try again later.');
  }
}

export async function toggleDiscussionReactionInDb(
  userUid: string,
  targetType: 'discussion' | 'comment',
  targetId: string,
  kind: ReactionKind
): Promise<{ ok: true; userReaction: ReactionKind | null } | { ok: false; error: string }> {
  await ensureSeededDiscussions();

  try {
    const existing = await withDbRetry(() =>
      db
        .select()
        .from(unfilteredDiscussionReactions)
        .where(
          and(
            eq(unfilteredDiscussionReactions.targetType, targetType),
            eq(unfilteredDiscussionReactions.targetId, targetId),
            eq(unfilteredDiscussionReactions.userUid, userUid)
          )
        )
        .limit(1)
    );

    const row = existing[0];
    if (row && row.kind === kind) {
      await withDbRetry(() =>
        db
          .delete(unfilteredDiscussionReactions)
          .where(eq(unfilteredDiscussionReactions.id, row.id))
      );
      return { ok: true, userReaction: null };
    }

    if (row) {
      await withDbRetry(() =>
        db
          .update(unfilteredDiscussionReactions)
          .set({ kind })
          .where(eq(unfilteredDiscussionReactions.id, row.id))
      );
      return { ok: true, userReaction: kind };
    }

    await withDbRetry(() =>
      db.insert(unfilteredDiscussionReactions).values({
        targetType,
        targetId,
        userUid,
        kind,
      })
    );
    return { ok: true, userReaction: kind };
  } catch (error) {
    console.error('Database toggle discussion reaction failed:', formatSafePgError(error));
    throw new Error('Database query failed. Please try again later.');
  }
}

export async function toggleDiscussionFollowInDb(
  userUid: string,
  discussionId: string
): Promise<{ ok: true; isFollowed: boolean } | { ok: false; code: 'not_found'; error: string }> {
  await ensureSeededDiscussions();

  try {
    const discRows = await withDbRetry(() =>
      db
        .select({ id: unfilteredDiscussions.id, status: unfilteredDiscussions.status })
        .from(unfilteredDiscussions)
        .where(eq(unfilteredDiscussions.id, discussionId))
        .limit(1)
    );
    if (!discRows[0] || discRows[0].status !== 'active') {
      return { ok: false, code: 'not_found', error: 'Discussion not found.' };
    }

    const existing = await withDbRetry(() =>
      db
        .select({ id: unfilteredDiscussionFollows.id })
        .from(unfilteredDiscussionFollows)
        .where(
          and(
            eq(unfilteredDiscussionFollows.discussionId, discussionId),
            eq(unfilteredDiscussionFollows.userUid, userUid)
          )
        )
        .limit(1)
    );

    if (existing[0]) {
      await withDbRetry(() =>
        db
          .delete(unfilteredDiscussionFollows)
          .where(eq(unfilteredDiscussionFollows.id, existing[0].id))
      );
      return { ok: true, isFollowed: false };
    }

    await withDbRetry(() =>
      db
        .insert(unfilteredDiscussionFollows)
        .values({ discussionId, userUid })
        .onConflictDoNothing({
          target: [unfilteredDiscussionFollows.discussionId, unfilteredDiscussionFollows.userUid],
        })
    );
    return { ok: true, isFollowed: true };
  } catch (error) {
    console.error('Database toggle discussion follow failed:', formatSafePgError(error));
    throw new Error('Database query failed. Please try again later.');
  }
}

export async function hideUnfilteredContentInDb(params: {
  actorUid: string;
  actorRole: UserRole;
  targetType: 'discussion' | 'comment';
  targetId: string;
  scope: 'user' | 'global';
}): Promise<{ ok: true }> {
  const { actorUid, actorRole, targetType, targetId, scope } = params;
  const isMod = actorRole === 'admin' || actorRole === 'moderator';
  const effectiveUid = scope === 'global' && isMod ? '__global__' : actorUid;

  try {
    await withDbRetry(() =>
      db
        .insert(unfilteredHiddenContents)
        .values({
          userUid: effectiveUid,
          targetType,
          targetId,
        })
        .onConflictDoNothing({
          target: [
            unfilteredHiddenContents.userUid,
            unfilteredHiddenContents.targetType,
            unfilteredHiddenContents.targetId,
          ],
        })
    );
    return { ok: true };
  } catch (error) {
    console.error('Database hide content failed:', formatSafePgError(error));
    throw new Error('Database query failed. Please try again later.');
  }
}
