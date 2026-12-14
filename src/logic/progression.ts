import {
  DAILY_POST_XP_CAP,
  DEFAULT_RANK_THRESHOLDS,
  EXTREME_QUEST_XP,
  getLevelProgress,
  getRankFromXP,
  GRAND_QUEST_XP,
  normalizeRankThresholds,
  POST_XP_REWARD,
  SMALL_QUEST_XP,
  type RankThresholdsMap,
  type VibeRankStatus,
} from './vibeRules.ts';

export type BadgeRarity = 'rare' | 'epic' | 'legendary';

export type BadgeIconKey =
  | 'compass'
  | 'sparkles'
  | 'users'
  | 'flame'
  | 'award'
  | 'shield'
  | 'trophy'
  | 'layers'
  | 'crown';

export type RealXpActionType = 'quest_completed' | 'post_published' | 'starter_bonus';

export type VibePointActionType =
  | 'quest_completed'
  | 'collective_quest_completed'
  | 'post_published'
  | 'poll_voted'
  | 'discussion_created'
  | 'discussion_commented'
  | 'event_rsvp'
  | 'starter_bonus';

export const VIBE_POINT_REWARDS = {
  starterBonus: 50,
  questEasy: 15,
  questGrand: 40,
  questExtreme: 80,
  collectiveQuestBonus: 25,
  postPublished: 10,
  dailyPostPointsCap: 50,
  pollVoted: 5,
  discussionCreated: 15,
  dailyDiscussionPointsCap: 45,
  discussionCommented: 5,
  dailyCommentPointsCap: 50,
  eventRsvp: 10,
} as const;

export const STARTER_XP_BONUS = 50;

export const PROGRESSION_RULES = {
  xp: {
    purpose: {
      fr: 'Score de maîtrise permanent qui détermine ton Niveau, les 7 Rangs officiels (Bronze → VIBEUR), ta certification VIBEUR et les classements SIDEQUEST.',
      en: 'Permanent mastery score driving your Level, the 7 official Ranks (Bronze → VIBEUR), VIBEUR certification, and SIDEQUEST leaderboards.',
    },
    sources: [
      {
        fr: `Quêtes SIDEQUEST validées : +${SMALL_QUEST_XP} XP (Facile), +${GRAND_QUEST_XP} XP (Moyen/Difficile), +${EXTREME_QUEST_XP} XP (Extrême).`,
        en: `Validated SIDEQUEST missions: +${SMALL_QUEST_XP} XP (Easy), +${GRAND_QUEST_XP} XP (Medium/Hard), +${EXTREME_QUEST_XP} XP (Extreme).`,
      },
      {
        fr: `Publications VIBE : +${POST_XP_REWARD} XP par post original (plafonné à ${DAILY_POST_XP_CAP} XP / jour).`,
        en: `VIBE posts: +${POST_XP_REWARD} XP per original post (capped at ${DAILY_POST_XP_CAP} XP / day).`,
      },
      {
        fr: `Bonus d’accueil unique à la création du compte : +${STARTER_XP_BONUS} XP.`,
        en: `One-time onboarding starter bonus: +${STARTER_XP_BONUS} XP.`,
      },
    ],
  },
  vibePoints: {
    purpose: {
      fr: 'Score d’engagement communautaire qui reflète ta participation aux débats, sondages, événements et missions. Indépendant des seuils de rang et des classements XP.',
      en: 'Community engagement score reflecting your participation in debates, polls, events, and missions. Independent from rank thresholds and XP leaderboards.',
    },
    sources: [
      {
        fr: `Quêtes validées : +${VIBE_POINT_REWARDS.questEasy} / +${VIBE_POINT_REWARDS.questGrand} / +${VIBE_POINT_REWARDS.questExtreme} VIBE (+${VIBE_POINT_REWARDS.collectiveQuestBonus} VIBE en équipe collective).`,
        en: `Completed quests: +${VIBE_POINT_REWARDS.questEasy} / +${VIBE_POINT_REWARDS.questGrand} / +${VIBE_POINT_REWARDS.questExtreme} VIBE (+${VIBE_POINT_REWARDS.collectiveQuestBonus} VIBE collective team bonus).`,
      },
      {
        fr: `Sondages & événements : +${VIBE_POINT_REWARDS.pollVoted} VIBE par vote UNFILTERED, +${VIBE_POINT_REWARDS.eventRsvp} VIBE par inscription événement.`,
        en: `Polls & events: +${VIBE_POINT_REWARDS.pollVoted} VIBE per UNFILTERED vote, +${VIBE_POINT_REWARDS.eventRsvp} VIBE per event RSVP.`,
      },
      {
        fr: `Débats & posts : +${VIBE_POINT_REWARDS.postPublished} VIBE par post, +${VIBE_POINT_REWARDS.discussionCreated} VIBE par débat lancé, +${VIBE_POINT_REWARDS.discussionCommented} VIBE par réponse.`,
        en: `Debates & posts: +${VIBE_POINT_REWARDS.postPublished} VIBE per post, +${VIBE_POINT_REWARDS.discussionCreated} VIBE per debate, +${VIBE_POINT_REWARDS.discussionCommented} VIBE per reply.`,
      },
    ],
  },
} as const;

export function getQuestVibePointsReward(
  difficulty: 'easy' | 'medium' | 'hard' | 'extreme',
  isCollective: boolean = false
): number {
  const base =
    difficulty === 'extreme'
      ? VIBE_POINT_REWARDS.questExtreme
      : difficulty === 'medium' || difficulty === 'hard'
        ? VIBE_POINT_REWARDS.questGrand
        : VIBE_POINT_REWARDS.questEasy;
  return isCollective ? base + VIBE_POINT_REWARDS.collectiveQuestBonus : base;
}

export interface XpHistoryEntry {
  id: string;
  actionType: RealXpActionType;
  sourceId: string;
  labelFr: string;
  labelEn: string;
  xpAmount: number;
  createdAt: string;
}

export interface VibePointHistoryEntry {
  id: string;
  actionType: VibePointActionType;
  sourceId: string;
  labelFr: string;
  labelEn: string;
  pointsAmount: number;
  createdAt: string;
}

export interface CompletedQuestEntry {
  id: string;
  questId: string;
  titleFr: string;
  titleEn: string;
  scope: 'daily' | 'weekly' | 'global' | 'friend' | 'event';
  difficulty: 'easy' | 'medium' | 'hard' | 'extreme';
  category: string;
  xpAwarded: number;
  completedAt: string;
}

export interface UnlockedBadgeRecord {
  badgeId: string;
  rarity: BadgeRarity;
  unlockedAt: string;
}

export interface ProgressionMetrics {
  xp: number;
  completedQuestsCount: number;
  postsCount: number;
  joinedCommunitiesCount: number;
  rankThresholds?: Partial<RankThresholdsMap>;
}

export interface CentralizedProgressionSnapshot {
  totalXp: number;
  totalRecordedXp: number;
  vibePoints: number;
  xpHistory: XpHistoryEntry[];
  vibePointsHistory: VibePointHistoryEntry[];
  completedQuests: CompletedQuestEntry[];
  completedQuestsCount: number;
  postsCount: number;
  joinedCommunitiesCount: number;
  unlockedBadges: UnlockedBadgeRecord[];
  rankThresholds: RankThresholdsMap;
  peerXpByProfileId: Record<string, number>;
}

export interface CentralizedProgressionView {
  xp: number;
  vibePoints: number;
  completedQuestsCount: number;
  postsCount: number;
  joinedCommunitiesCount: number;
  levelSummary: ProgressionSummary;
  rankStatus: VibeRankStatus;
  badges: {
    unlocked: EvaluatedBadge[];
    locked: EvaluatedBadge[];
    all: EvaluatedBadge[];
  };
  xpHistory: XpHistoryEntry[];
  vibePointsHistory: VibePointHistoryEntry[];
  completedQuests: CompletedQuestEntry[];
  rules: typeof PROGRESSION_RULES;
}

export interface ProgressionBadgeDefinition {
  id: string;
  rarity: BadgeRarity;
  iconKey: BadgeIconKey;
  title: { fr: string; en: string };
  description: { fr: string; en: string };
  conditionLabel: { fr: string; en: string };
  evaluate: (metrics: ProgressionMetrics) => {
    unlocked: boolean;
    current: number;
    target: number;
    unitFr: string;
    unitEn: string;
  };
}

export interface EvaluatedBadge {
  definition: ProgressionBadgeDefinition;
  unlocked: boolean;
  current: number;
  target: number;
  percent: number;
  unitFr: string;
  unitEn: string;
  unlockedAt?: string;
}

export const PROGRESSION_BADGES: readonly ProgressionBadgeDefinition[] = [
  // RARE BADGES
  {
    id: 'badge_first_quest',
    rarity: 'rare',
    iconKey: 'compass',
    title: { fr: 'Premier Pas', en: 'First Step' },
    description: {
      fr: 'Tu as validé ta toute première mission réelle sur SIDEQUEST.',
      en: 'You completed your very first real mission on SIDEQUEST.',
    },
    conditionLabel: {
      fr: 'Réussir au moins 1 quête SIDEQUEST',
      en: 'Complete at least 1 SIDEQUEST',
    },
    evaluate: (m) => ({
      unlocked: m.completedQuestsCount >= 1,
      current: Math.min(1, m.completedQuestsCount),
      target: 1,
      unitFr: 'quête',
      unitEn: 'quest',
    }),
  },
  {
    id: 'badge_first_post',
    rarity: 'rare',
    iconKey: 'sparkles',
    title: { fr: 'Voix du Studio', en: 'Studio Voice' },
    description: {
      fr: 'Tu as partagé une création ou une idée dans le fil VIBE.',
      en: 'You shared a creation or idea in the VIBE community feed.',
    },
    conditionLabel: {
      fr: 'Publier au moins 1 post sur VIBE',
      en: 'Publish at least 1 post on VIBE',
    },
    evaluate: (m) => ({
      unlocked: m.postsCount >= 1,
      current: Math.min(1, m.postsCount),
      target: 1,
      unitFr: 'post',
      unitEn: 'post',
    }),
  },
  {
    id: 'badge_community_explorer',
    rarity: 'rare',
    iconKey: 'users',
    title: { fr: 'Explorateur de Cercles', en: 'Circle Explorer' },
    description: {
      fr: 'Tu fais partie de plusieurs communautés créatives sur VIBE.',
      en: 'You belong to multiple creative communities on VIBE.',
    },
    conditionLabel: {
      fr: 'Rejoindre au moins 2 communautés',
      en: 'Join at least 2 communities',
    },
    evaluate: (m) => ({
      unlocked: m.joinedCommunitiesCount >= 2,
      current: Math.min(2, m.joinedCommunitiesCount),
      target: 2,
      unitFr: 'communautés',
      unitEn: 'communities',
    }),
  },

  // EPIC BADGES
  {
    id: 'badge_quest_trio',
    rarity: 'epic',
    iconKey: 'flame',
    title: { fr: 'Esprit Collectif', en: 'Collective Spirit' },
    description: {
      fr: 'Tu enchaînes les défis SIDEQUEST avec régularité.',
      en: 'You consistently complete real-world SIDEQUEST challenges.',
    },
    conditionLabel: {
      fr: 'Réussir au moins 3 quêtes SIDEQUEST',
      en: 'Complete at least 3 SIDEQUESTs',
    },
    evaluate: (m) => ({
      unlocked: m.completedQuestsCount >= 3,
      current: Math.min(3, m.completedQuestsCount),
      target: 3,
      unitFr: 'quêtes',
      unitEn: 'quests',
    }),
  },
  {
    id: 'badge_active_creator',
    rarity: 'epic',
    iconKey: 'award',
    title: { fr: 'Créateur Régulier', en: 'Consistent Creator' },
    description: {
      fr: 'Ta présence active anime durablement les cercles VIBE.',
      en: 'Your active contributions bring VIBE communities to life.',
    },
    conditionLabel: {
      fr: 'Publier 2 posts VIBE et cumuler 500 XP',
      en: 'Publish 2 VIBE posts and reach 500 XP',
    },
    evaluate: (m) => {
      const postDone = m.postsCount >= 2;
      const xpDone = m.xp >= 500;
      const unlocked = postDone && xpDone;
      if (!postDone) {
        return {
          unlocked: false,
          current: Math.min(2, m.postsCount),
          target: 2,
          unitFr: 'posts',
          unitEn: 'posts',
        };
      }
      return {
        unlocked,
        current: Math.min(500, m.xp),
        target: 500,
        unitFr: 'XP',
        unitEn: 'XP',
      };
    },
  },
  {
    id: 'badge_silver_rank',
    rarity: 'epic',
    iconKey: 'shield',
    title: { fr: 'Cap Argent', en: 'Silver Milestone' },
    description: {
      fr: 'Tu as franchi le seuil officiel du rang Argent sur SIDEQUEST.',
      en: 'You crossed the official Silver rank threshold on SIDEQUEST.',
    },
    conditionLabel: {
      fr: 'Atteindre le rang Argent (500 XP par défaut)',
      en: 'Reach the Silver rank (500 XP default)',
    },
    evaluate: (m) => {
      const silverTarget = normalizeRankThresholds(m.rankThresholds).silver;
      return {
        unlocked: m.xp >= silverTarget,
        current: Math.min(silverTarget, m.xp),
        target: silverTarget,
        unitFr: 'XP',
        unitEn: 'XP',
      };
    },
  },

  // LEGENDARY BADGES
  {
    id: 'badge_quest_master',
    rarity: 'legendary',
    iconKey: 'trophy',
    title: { fr: 'Maître des Quêtes', en: 'Quest Master' },
    description: {
      fr: 'Les grands défis SIDEQUEST n’ont plus aucun secret pour toi.',
      en: 'You have mastered both daily and grand SIDEQUEST challenges.',
    },
    conditionLabel: {
      fr: 'Réussir 5 quêtes SIDEQUEST et atteindre 2 500 XP',
      en: 'Complete 5 SIDEQUESTs and reach 2,500 XP',
    },
    evaluate: (m) => {
      const questsDone = m.completedQuestsCount >= 5;
      const xpDone = m.xp >= 2500;
      if (!questsDone) {
        return {
          unlocked: false,
          current: Math.min(5, m.completedQuestsCount),
          target: 5,
          unitFr: 'quêtes',
          unitEn: 'quests',
        };
      }
      return {
        unlocked: questsDone && xpDone,
        current: Math.min(2500, m.xp),
        target: 2500,
        unitFr: 'XP',
        unitEn: 'XP',
      };
    },
  },
  {
    id: 'badge_community_pillar',
    rarity: 'legendary',
    iconKey: 'layers',
    title: { fr: 'Pilier VIBE', en: 'VIBE Pillar' },
    description: {
      fr: 'Membre incontournable : actif dans tous les cercles et sur les défis.',
      en: 'Cornerstone member active across communities, posts, and quests.',
    },
    conditionLabel: {
      fr: 'Rejoindre 3 communautés, publier 4 posts et réussir 4 quêtes',
      en: 'Join 3 communities, publish 4 posts, and complete 4 quests',
    },
    evaluate: (m) => {
      const score =
        Math.min(3, m.joinedCommunitiesCount) +
        Math.min(4, m.postsCount) +
        Math.min(4, m.completedQuestsCount);
      const target = 11;
      return {
        unlocked:
          m.joinedCommunitiesCount >= 3 &&
          m.postsCount >= 4 &&
          m.completedQuestsCount >= 4,
        current: score,
        target,
        unitFr: 'objectifs',
        unitEn: 'milestones',
      };
    },
  },
  {
    id: 'badge_vibeur_legend',
    rarity: 'legendary',
    iconKey: 'crown',
    title: { fr: 'Légende VIBEUR', en: 'VIBEUR Legend' },
    description: {
      fr: 'Le titre suprême réservé aux créateurs certifiés VIBEUR.',
      en: 'The supreme badge reserved for certified VIBEUR creators.',
    },
    conditionLabel: {
      fr: 'Atteindre le rang ultime et la certification VIBEUR',
      en: 'Reach the supreme VIBEUR rank and certification',
    },
    evaluate: (m) => {
      const vibeurTarget = normalizeRankThresholds(m.rankThresholds).vibeur;
      return {
        unlocked: m.xp >= vibeurTarget,
        current: Math.min(vibeurTarget, m.xp),
        target: vibeurTarget,
        unitFr: 'XP',
        unitEn: 'XP',
      };
    },
  },
] as const;

export function getBadgeDefinitionById(
  badgeId: string
): ProgressionBadgeDefinition | undefined {
  return PROGRESSION_BADGES.find((b) => b.id === badgeId);
}

/**
 * Evaluates badges strictly against real verified progression metrics.
 * Persisted timestamps are retained ONLY when the badge's current real conditions hold.
 */
export function evaluateProgressionBadges(
  metrics: ProgressionMetrics,
  persistedUnlockedMap: Record<string, string> = {}
): {
  unlocked: EvaluatedBadge[];
  locked: EvaluatedBadge[];
  all: EvaluatedBadge[];
} {
  const all: EvaluatedBadge[] = PROGRESSION_BADGES.map((definition) => {
    const res = definition.evaluate(metrics);
    const unlocked = res.unlocked;
    const unlockedAt = unlocked ? persistedUnlockedMap[definition.id] : undefined;
    const percent = unlocked
      ? 100
      : Math.min(99, Math.max(0, Math.round((res.current / Math.max(1, res.target)) * 100)));

    return {
      definition,
      unlocked,
      current: unlocked ? res.target : res.current,
      target: res.target,
      percent,
      unitFr: res.unitFr,
      unitEn: res.unitEn,
      unlockedAt,
    };
  });

  return {
    unlocked: all.filter((b) => b.unlocked),
    locked: all.filter((b) => !b.unlocked),
    all,
  };
}

export interface ProgressionSummary {
  level: number;
  nextLevel: number;
  currentLevelXp: number;
  nextLevelXp: number;
  xpIntoLevel: number;
  levelSpanXp: number;
  xpNeededForNextLevel: number;
  levelPercent: number;
  rankNameFr: string;
  rankNameEn: string;
  nextRankNameFr: string | null;
  nextRankNameEn: string | null;
  xpMissingForNextRank: number;
  rankPercent: number;
  isCertified: boolean;
}

export function getProfileProgressionSummary(
  xp: number,
  thresholds: Partial<RankThresholdsMap> = DEFAULT_RANK_THRESHOLDS
): ProgressionSummary {
  const levelInfo = getLevelProgress(xp);
  const rankInfo = getRankFromXP(xp, thresholds);

  return {
    level: levelInfo.level,
    nextLevel: levelInfo.level + 1,
    currentLevelXp: levelInfo.currentLevelXp,
    nextLevelXp: levelInfo.nextLevelXp,
    xpIntoLevel: levelInfo.xpIntoLevel,
    levelSpanXp: Math.max(1, levelInfo.nextLevelXp - levelInfo.currentLevelXp),
    xpNeededForNextLevel: levelInfo.xpNeededForNext,
    levelPercent: levelInfo.percent,
    rankNameFr: rankInfo.currentRank.label.fr,
    rankNameEn: rankInfo.currentRank.label.en,
    nextRankNameFr: rankInfo.nextRank ? rankInfo.nextRank.label.fr : null,
    nextRankNameEn: rankInfo.nextRank ? rankInfo.nextRank.label.en : null,
    xpMissingForNextRank: rankInfo.xpMissingForNext,
    rankPercent: rankInfo.percentToNext,
    isCertified: rankInfo.isCertified,
  };
}

export function buildCentralizedProgressionView(params: {
  xp: number;
  vibePoints: number;
  completedQuestsCount: number;
  postsCount: number;
  joinedCommunitiesCount: number;
  rankThresholds?: Partial<RankThresholdsMap>;
  persistedUnlockedMap?: Record<string, string>;
  xpHistory?: XpHistoryEntry[];
  vibePointsHistory?: VibePointHistoryEntry[];
  completedQuests?: CompletedQuestEntry[];
}): CentralizedProgressionView {
  const safeXp = Math.max(0, Math.floor(params.xp));
  const safeVibePoints = Math.max(0, Math.floor(params.vibePoints));
  const thresholds = normalizeRankThresholds(params.rankThresholds);

  return {
    xp: safeXp,
    vibePoints: safeVibePoints,
    completedQuestsCount: Math.max(0, Math.floor(params.completedQuestsCount)),
    postsCount: Math.max(0, Math.floor(params.postsCount)),
    joinedCommunitiesCount: Math.max(0, Math.floor(params.joinedCommunitiesCount)),
    levelSummary: getProfileProgressionSummary(safeXp, thresholds),
    rankStatus: getRankFromXP(safeXp, thresholds),
    badges: evaluateProgressionBadges(
      {
        xp: safeXp,
        completedQuestsCount: params.completedQuestsCount,
        postsCount: params.postsCount,
        joinedCommunitiesCount: params.joinedCommunitiesCount,
        rankThresholds: thresholds,
      },
      params.persistedUnlockedMap ?? {}
    ),
    xpHistory: params.xpHistory ?? [],
    vibePointsHistory: params.vibePointsHistory ?? [],
    completedQuests: params.completedQuests ?? [],
    rules: PROGRESSION_RULES,
  };
}

export interface RealXpEventPayload {
  actionType: 'quest_completed' | 'post_published';
  sourceId: string;
  labelFr: string;
  labelEn: string;
  xpAmount: number;
  questMeta?: {
    scope: 'daily' | 'weekly' | 'global' | 'friend' | 'event';
    difficulty: 'easy' | 'medium' | 'hard' | 'extreme';
    category: string;
  };
}

const VALID_SCOPES = new Set(['daily', 'weekly', 'global', 'friend', 'event']);
const VALID_DIFFICULTIES = new Set(['easy', 'medium', 'hard', 'extreme']);

/**
 * Validates that an incoming XP event represents a real, bounded in-app action
 * (never fictitious or inflated rewards).
 */
export function validateRealXpEventPayload(
  raw: unknown
): { ok: true; value: RealXpEventPayload } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Invalid XP event payload.' };
  }
  const obj = raw as Record<string, unknown>;
  const actionType = obj.actionType;
  if (actionType !== 'quest_completed' && actionType !== 'post_published') {
    return { ok: false, error: 'Unsupported XP action type.' };
  }

  const sourceId = typeof obj.sourceId === 'string' ? obj.sourceId.trim().slice(0, 120) : '';
  if (!sourceId) {
    return { ok: false, error: 'Missing action source ID.' };
  }

  const labelFr = typeof obj.labelFr === 'string' ? obj.labelFr.trim().slice(0, 160) : '';
  const labelEn = typeof obj.labelEn === 'string' ? obj.labelEn.trim().slice(0, 160) : '';
  if (!labelFr || !labelEn) {
    return { ok: false, error: 'Missing action label.' };
  }

  const xpAmount = typeof obj.xpAmount === 'number' ? Math.floor(obj.xpAmount) : 0;
  if (actionType === 'quest_completed') {
    if (
      xpAmount !== SMALL_QUEST_XP &&
      xpAmount !== GRAND_QUEST_XP &&
      xpAmount !== EXTREME_QUEST_XP
    ) {
      return { ok: false, error: 'Quest XP must match official VIBE reward tiers.' };
    }
    const meta = obj.questMeta as Record<string, unknown> | undefined;
    const scope = typeof meta?.scope === 'string' && VALID_SCOPES.has(meta.scope) ? meta.scope : 'daily';
    const difficulty =
      typeof meta?.difficulty === 'string' && VALID_DIFFICULTIES.has(meta.difficulty)
        ? meta.difficulty
        : 'easy';
    const category =
      typeof meta?.category === 'string' ? meta.category.trim().slice(0, 60) : 'SIDEQUEST';

    return {
      ok: true,
      value: {
        actionType,
        sourceId,
        labelFr,
        labelEn,
        xpAmount,
        questMeta: {
          scope: scope as 'daily' | 'weekly' | 'global' | 'friend' | 'event',
          difficulty: difficulty as 'easy' | 'medium' | 'hard' | 'extreme',
          category,
        },
      },
    };
  }

  // post_published (server enforces daily cap of 100 XP/day)
  if (xpAmount < 1 || xpAmount > POST_XP_REWARD) {
    return { ok: false, error: 'Post XP out of allowed bounds.' };
  }

  return {
    ok: true,
    value: {
      actionType,
      sourceId,
      labelFr,
      labelEn,
      xpAmount: POST_XP_REWARD,
    },
  };
}

