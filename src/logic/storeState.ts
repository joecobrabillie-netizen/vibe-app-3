import { DEMO_SEED_STATE } from '../data/demoSeed';
import { TRANSLATIONS } from '../i18n/translations';
import {
  DirectMessage,
  DirectMessageAttachment,
  DirectMessageDeliveryStatus,
  DirectMessageForwardMeta,
  DirectMessageReplySnapshot,
  DiscussionCategory,
  DiscussionTopic,
  Post,
  PostAttachments,
  Quest,
  QuestDifficulty,
  QuestScope,
  ReactionKind,
  SensitivityLevel,
  VibeDemoState,
} from '../types/vibe';
import { toggleMessageReactionMap } from './chatMedia';
import { MAX_PINNED_MESSAGES_PER_THREAD } from './messages';
import {
  validateProfileCustomizationDraft,
  type ProfileCustomizationDraft,
} from './profileCustomization';
import {
  calculateCappedPostXp,
  canCreatePostWithinRateLimit,
  canModerate,
  canReceiveDirectMessage,
  getAgeGroup,
  getDayKey,
  getQuestXpReward,
  hasSharedCommunity,
  makeDmThreadId,
  makeId,
  MAX_DM_BODY_LENGTH,
  POST_RATE_LIMIT_WINDOW_MS,
  sanitizeUserText,
} from './vibeRules';

export const VIBE_STORAGE_KEY = 'vibe_demo_state_v7';
export const VIBE_LEGACY_STORAGE_KEYS = [
  'vibe_demo_state_v1',
  'vibe_demo_state_v2',
  'vibe_demo_state_v3',
  'vibe_demo_state_v4',
  'vibe_demo_state_v5',
  'vibe_demo_state_v6',
];
export const VIBE_SCHEMA_VERSION = 7;

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasLegacyEntityFields(parsed: Record<string, unknown>): boolean {
  const posts = Array.isArray(parsed.posts) ? parsed.posts : [];
  const quests = Array.isArray(parsed.quests) ? parsed.quests : [];
  const polls = Array.isArray(parsed.polls) ? parsed.polls : [];
  const discussions = Array.isArray(parsed.discussions) ? parsed.discussions : [];
  const profiles = Array.isArray(parsed.profiles) ? parsed.profiles : [];

  return (
    posts.some((p) => isPlainRecord(p) && 'userReacted' in p) ||
    quests.some((q) => isPlainRecord(q) && 'userStatus' in q) ||
    polls.some((p) => isPlainRecord(p) && ('votedOptionId' in p || 'userReacted' in p)) ||
    discussions.some((d) => isPlainRecord(d) && 'userReacted' in d) ||
    profiles.some((p) => isPlainRecord(p) && ('age' in p || typeof p.birthDate !== 'string'))
  );
}

export function migrateOrValidateDemoState(
  raw: string | null,
  seed: VibeDemoState = DEMO_SEED_STATE
): VibeDemoState {
  if (!raw) return seed;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!isPlainRecord(parsed)) return seed;

    const hasValidCoreArrays =
      parsed.schemaVersion === VIBE_SCHEMA_VERSION &&
      typeof parsed.currentUserId === 'string' &&
      Array.isArray(parsed.profiles) &&
      Array.isArray(parsed.posts) &&
      Array.isArray(parsed.quests) &&
      Array.isArray(parsed.polls) &&
      Array.isArray(parsed.discussions) &&
      Array.isArray(parsed.directMessages) &&
      isPlainRecord(parsed.questProgress) &&
      isPlainRecord(parsed.reactions) &&
      isPlainRecord(parsed.pollVotes) &&
      isPlainRecord(parsed.postTimestamps) &&
      isPlainRecord(parsed.dailyPostXp);

    if (!hasValidCoreArrays || hasLegacyEntityFields(parsed)) {
      return seed;
    }

    return parsed as unknown as VibeDemoState;
  } catch {
    return seed;
  }
}

export function switchDemoProfileState(
  prev: VibeDemoState,
  profileId: string
): VibeDemoState {
  return {
    ...prev,
    currentUserId: profileId,
  };
}

export function joinQuestState(prev: VibeDemoState, questId: string): VibeDemoState {
  const userProgress = prev.questProgress[prev.currentUserId] ?? {};
  const currentStatus = userProgress[questId] ?? 'open';
  if (currentStatus !== 'open') return prev;

  const quest = prev.quests.find((q) => q.id === questId);
  if (!quest) return prev;
  if (quest.expiresAt && Number.isFinite(Date.parse(quest.expiresAt)) && Date.parse(quest.expiresAt) <= Date.now()) {
    return prev;
  }

  const userSteps = prev.questStepProgress?.[prev.currentUserId] ?? {};

  return {
    ...prev,
    quests: prev.quests.map((q) =>
      q.id === questId ? { ...q, participantsCount: q.participantsCount + 1 } : q
    ),
    questProgress: {
      ...prev.questProgress,
      [prev.currentUserId]: {
        ...userProgress,
        [questId]: 'joined',
      },
    },
    questStepProgress: {
      ...(prev.questStepProgress ?? {}),
      [prev.currentUserId]: {
        ...userSteps,
        [questId]: userSteps[questId] ?? 0,
      },
    },
  };
}

export function advanceQuestStepState(
  prev: VibeDemoState,
  questId: string,
  delta: number = 1
): VibeDemoState {
  const quest = prev.quests.find((q) => q.id === questId);
  if (!quest) return prev;
  if (quest.expiresAt && Number.isFinite(Date.parse(quest.expiresAt)) && Date.parse(quest.expiresAt) <= Date.now()) {
    return prev;
  }
  const userProgress = prev.questProgress[prev.currentUserId] ?? {};
  const currentStatus = userProgress[questId] ?? 'open';
  if (currentStatus === 'completed') return prev;

  const targetSteps = Math.max(1, Math.min(20, Math.floor(quest.targetSteps ?? 1)));
  const userSteps = prev.questStepProgress?.[prev.currentUserId] ?? {};
  const nextStep = Math.min(targetSteps, Math.max(0, (userSteps[questId] ?? 0) + Math.max(1, Math.floor(delta))));
  const wasOpen = currentStatus === 'open';

  return {
    ...prev,
    quests: wasOpen
      ? prev.quests.map((q) =>
          q.id === questId ? { ...q, participantsCount: q.participantsCount + 1 } : q
        )
      : prev.quests,
    questProgress: {
      ...prev.questProgress,
      [prev.currentUserId]: {
        ...userProgress,
        [questId]: 'joined',
      },
    },
    questStepProgress: {
      ...(prev.questStepProgress ?? {}),
      [prev.currentUserId]: {
        ...userSteps,
        [questId]: nextStep,
      },
    },
  };
}

export function completeQuestState(
  prev: VibeDemoState,
  questId: string,
  timestamp: number = Date.now()
): VibeDemoState {
  const quest = prev.quests.find((q) => q.id === questId);
  const userProgress = prev.questProgress[prev.currentUserId] ?? {};
  const currentStatus = userProgress[questId] ?? 'open';
  if (!quest || currentStatus === 'completed') return prev;
  if (quest.expiresAt && Number.isFinite(Date.parse(quest.expiresAt)) && Date.parse(quest.expiresAt) <= timestamp) {
    return prev;
  }

  const wasOpen = currentStatus === 'open';
  const targetSteps = Math.max(1, Math.min(20, Math.floor(quest.targetSteps ?? 1)));
  const userSteps = prev.questStepProgress?.[prev.currentUserId] ?? {};

  const questTitleFr = typeof quest.title === 'string' ? quest.title : quest.title.fr;
  const questTitleEn = typeof quest.title === 'string' ? quest.title : quest.title.en;

  return {
    ...prev,
    quests: prev.quests.map((q) =>
      q.id === questId && wasOpen
        ? { ...q, participantsCount: q.participantsCount + 1 }
        : q
    ),
    questProgress: {
      ...prev.questProgress,
      [prev.currentUserId]: {
        ...userProgress,
        [questId]: 'completed',
      },
    },
    questStepProgress: {
      ...(prev.questStepProgress ?? {}),
      [prev.currentUserId]: {
        ...userSteps,
        [questId]: targetSteps,
      },
    },
    profiles: prev.profiles.map((p) =>
      p.id === prev.currentUserId ? { ...p, xp: p.xp + quest.xpReward } : p
    ),
    notifications: [
      {
        id: makeId('notif'),
        message: {
          fr: `+${quest.xpReward} XP gagnés pour "${questTitleFr}".`,
          en: `+${quest.xpReward} XP earned for "${questTitleEn}".`,
        },
        createdAt: new Date(timestamp).toISOString(),
        read: false,
      },
      ...prev.notifications,
    ],
  };
}

export function createQuestState(
  prev: VibeDemoState,
  input: {
    id?: string;
    title: string;
    description: string;
    detailedDescription?: string;
    scope: QuestScope;
    difficulty: QuestDifficulty;
    category: string;
    durationLabel?: { fr: string; en: string };
    expiresAt?: string;
    objectiveLabel?: string;
    targetSteps?: number;
    conditions?: string[];
  }
): VibeDemoState {
  const xpReward = getQuestXpReward(input.scope, input.difficulty);
  const targetSteps = Math.max(1, Math.min(20, Math.floor(input.targetSteps ?? 1)));
  const durationLabel = input.durationLabel ?? { fr: '48 heures', en: '48 hours' };
  const newQuest: Quest = {
    id: input.id || makeId('quest'),
    title: input.title.trim(),
    description: input.description.trim(),
    detailedDescription: (input.detailedDescription?.trim() || input.description.trim()),
    scope: input.scope,
    difficulty: input.difficulty,
    xpReward,
    creatorId: prev.currentUserId,
    participantsCount: 1,
    category: input.category.trim() || 'Communauté',
    deadlineLabel: durationLabel,
    durationLabel,
    expiresAt: input.expiresAt ?? new Date(Date.now() + 48 * 3_600_000).toISOString(),
    objectiveLabel:
      input.objectiveLabel?.trim() ||
      (targetSteps > 1 ? `${targetSteps} étapes à valider` : '1 action vérifiée'),
    targetSteps,
    conditions:
      input.conditions && input.conditions.length > 0
        ? input.conditions
        : [
            {
              fr: 'Rejoindre la mission et suivre les instructions.',
              en: 'Join the mission and follow the instructions.',
            },
          ],
  };
  const userProgress = prev.questProgress[prev.currentUserId] ?? {};
  const userSteps = prev.questStepProgress?.[prev.currentUserId] ?? {};

  return {
    ...prev,
    quests: [newQuest, ...prev.quests],
    questProgress: {
      ...prev.questProgress,
      [prev.currentUserId]: {
        ...userProgress,
        [newQuest.id]: 'joined',
      },
    },
    questStepProgress: {
      ...(prev.questStepProgress ?? {}),
      [prev.currentUserId]: {
        ...userSteps,
        [newQuest.id]: 0,
      },
    },
  };
}

export function grantDemoXpState(
  prev: VibeDemoState,
  amount: number
): VibeDemoState {
  const safeAmount = Number.isFinite(amount) ? Math.max(0, Math.floor(amount)) : 0;
  if (safeAmount <= 0) return prev;

  return {
    ...prev,
    profiles: prev.profiles.map((p) =>
      p.id === prev.currentUserId ? { ...p, xp: p.xp + safeAmount } : p
    ),
  };
}

export function createPostState(
  prev: VibeDemoState,
  body: string,
  communityId: string,
  sensitivity: SensitivityLevel = 'standard',
  timestamp: number = Date.now(),
  id?: string,
  attachments?: PostAttachments
): VibeDemoState {
  const trimmed = body.trim();
  if (!trimmed || !sanitizeUserText(trimmed).safe) return prev;

  const existingTimestamps = prev.postTimestamps[prev.currentUserId] ?? [];
  if (!canCreatePostWithinRateLimit(existingTimestamps, timestamp)) {
    return prev;
  }

  const author = prev.profiles.find((p) => p.id === prev.currentUserId);
  const authorAgeGroup = author
    ? getAgeGroup(author.birthDate, new Date(timestamp)).ageGroup
    : '15-17';
  const effectiveSensitivity: SensitivityLevel =
    authorAgeGroup === '15-17' ? 'standard' : sensitivity;

  const cleanAudioLabel =
    typeof attachments?.audioLabel === 'string'
      ? attachments.audioLabel.trim().slice(0, 80)
      : attachments?.audioLabel;
  if (typeof cleanAudioLabel === 'string' && cleanAudioLabel && !sanitizeUserText(cleanAudioLabel).safe) {
    return prev;
  }

  const cleanPollOptions =
    attachments?.pollOptions && attachments.pollOptions.length === 2
      ? attachments.pollOptions.map((opt, idx) => ({
          id: opt.id || (idx === 0 ? 'opt_a' : 'opt_b'),
          label: opt.label.trim().slice(0, 80),
          votes: Math.max(0, opt.votes || 0),
        }))
      : undefined;
  if (
    cleanPollOptions &&
    cleanPollOptions.some((opt) => !opt.label || !sanitizeUserText(opt.label).safe)
  ) {
    return prev;
  }

  const linkedQuest = attachments?.linkedQuestId
    ? prev.quests.find((q) => q.id === attachments.linkedQuestId && !q.isArchived)
    : undefined;

  const newPost: Post = {
    id: id || makeId('post'),
    authorId: prev.currentUserId,
    communityId,
    content: trimmed,
    ...(attachments?.imageUrl ? { imageUrl: attachments.imageUrl } : {}),
    ...(typeof attachments?.audioBpm === 'number' && attachments.audioBpm > 0
      ? {
          audioBpm: Math.max(60, Math.min(200, Math.round(attachments.audioBpm))),
          audioLabel: cleanAudioLabel || 'Session Audio',
        }
      : {}),
    ...(linkedQuest
      ? {
          linkedQuestId: linkedQuest.id,
          linkedQuestXp: attachments?.linkedQuestXp ?? linkedQuest.xpReward,
        }
      : {}),
    ...(cleanPollOptions ? { pollOptions: cleanPollOptions } : {}),
    createdAt: new Date(timestamp).toISOString(),
    reactions: { spark: 0, clap: 0, fire: 0 },
    sensitivity: effectiveSensitivity,
    status: 'active',
  };

  const recentTimestamps = existingTimestamps.filter(
    (ts) => ts > timestamp - POST_RATE_LIMIT_WINDOW_MS
  );
  const dayKey = getDayKey(timestamp);
  const { awardedXp, nextCounter } = calculateCappedPostXp(
    prev.dailyPostXp[prev.currentUserId],
    dayKey
  );

  return {
    ...prev,
    posts: [newPost, ...prev.posts],
    profiles: prev.profiles.map((p) =>
      p.id === prev.currentUserId ? { ...p, xp: p.xp + awardedXp } : p
    ),
    postTimestamps: {
      ...prev.postTimestamps,
      [prev.currentUserId]: [...recentTimestamps, timestamp],
    },
    dailyPostXp: {
      ...prev.dailyPostXp,
      [prev.currentUserId]: nextCounter,
    },
  };
}

export function votePostPollState(
  prev: VibeDemoState,
  postId: string,
  optionId: string
): VibeDemoState {
  const post = prev.posts.find((p) => p.id === postId);
  if (!post || !post.pollOptions || !post.pollOptions.some((o) => o.id === optionId)) {
    return prev;
  }

  const userVotes = prev.pollVotes[prev.currentUserId] ?? {};
  const previousVote = userVotes[postId] ?? null;
  if (previousVote === optionId) return prev;

  return {
    ...prev,
    posts: prev.posts.map((p) => {
      if (p.id !== postId || !p.pollOptions) return p;
      return {
        ...p,
        pollOptions: p.pollOptions.map((opt) => {
          if (opt.id === optionId) return { ...opt, votes: opt.votes + 1 };
          if (previousVote && opt.id === previousVote) {
            return { ...opt, votes: Math.max(0, opt.votes - 1) };
          }
          return opt;
        }),
      };
    }),
    pollVotes: {
      ...prev.pollVotes,
      [prev.currentUserId]: {
        ...userVotes,
        [postId]: optionId,
      },
    },
  };
}

export function addCommentState(
  prev: VibeDemoState,
  targetId: string,
  targetType: 'post' | 'discussion',
  body: string,
  timestamp: number = Date.now(),
  id?: string
): VibeDemoState {
  const trimmed = body.trim();
  if (!trimmed || !sanitizeUserText(trimmed).safe) return prev;

  return {
    ...prev,
    comments: [
      ...prev.comments,
      {
        id: id || makeId('comm'),
        targetId,
        targetType,
        authorId: prev.currentUserId,
        body: trimmed,
        createdAt: new Date(timestamp).toISOString(),
        status: 'active',
      },
    ],
  };
}

function toggleTargetReaction<T extends { id: string; reactions: Record<ReactionKind, number> }>(
  items: T[],
  userReactions: Record<string, ReactionKind>,
  targetId: string,
  kind: ReactionKind
): { items: T[]; nextUserReactions: Record<string, ReactionKind> } | null {
  const targetExists = items.some((item) => item.id === targetId);
  if (!targetExists) return null;

  const previousReaction = userReactions[targetId] ?? null;
  const nextUserReactions = { ...userReactions };

  if (previousReaction === kind) {
    delete nextUserReactions[targetId];
  } else {
    nextUserReactions[targetId] = kind;
  }

  const nextItems = items.map((item) => {
    if (item.id !== targetId) return item;
    const nextCounts = { ...item.reactions };
    if (previousReaction === kind) {
      nextCounts[kind] = Math.max(0, nextCounts[kind] - 1);
      return { ...item, reactions: nextCounts };
    }
    if (previousReaction) {
      nextCounts[previousReaction] = Math.max(0, nextCounts[previousReaction] - 1);
    }
    nextCounts[kind] += 1;
    return { ...item, reactions: nextCounts };
  });

  return { items: nextItems, nextUserReactions };
}

export function reactToPostState(
  prev: VibeDemoState,
  postId: string,
  kind: ReactionKind
): VibeDemoState {
  const userReactions = prev.reactions[prev.currentUserId] ?? {};
  const result = toggleTargetReaction(prev.posts, userReactions, postId, kind);
  if (!result) return prev;

  return {
    ...prev,
    posts: result.items,
    reactions: {
      ...prev.reactions,
      [prev.currentUserId]: result.nextUserReactions,
    },
  };
}

export function reactToDiscussionState(
  prev: VibeDemoState,
  discussionId: string,
  kind: ReactionKind
): VibeDemoState {
  const userReactions = prev.reactions[prev.currentUserId] ?? {};
  const result = toggleTargetReaction(prev.discussions, userReactions, discussionId, kind);
  if (!result) return prev;

  return {
    ...prev,
    discussions: result.items,
    reactions: {
      ...prev.reactions,
      [prev.currentUserId]: result.nextUserReactions,
    },
  };
}

export function votePollState(
  prev: VibeDemoState,
  pollId: string,
  optionId: string
): VibeDemoState {
  const poll = prev.polls.find((p) => p.id === pollId);
  if (!poll || poll.status !== 'active' || poll.isClosed) return prev;
  if (!poll.options.some((o) => o.id === optionId)) return prev;

  const userVotes = prev.pollVotes[prev.currentUserId] ?? {};
  const previousVote = userVotes[pollId] ?? null;
  // Single vote per user per UNFILTERED poll: once voted, ignore subsequent vote attempts
  if (previousVote) return prev;

  return {
    ...prev,
    polls: prev.polls.map((p) => {
      if (p.id !== pollId) return p;
      const nextTotal =
        (p.totalParticipants ?? p.options.reduce((s, o) => s + Math.max(0, o.votes), 0)) + 1;
      return {
        ...p,
        totalParticipants: nextTotal,
        options: p.options.map((opt) =>
          opt.id === optionId ? { ...opt, votes: opt.votes + 1 } : opt
        ),
      };
    }),
    pollVotes: {
      ...prev.pollVotes,
      [prev.currentUserId]: {
        ...userVotes,
        [pollId]: optionId,
      },
    },
  };
}

export function createDiscussionState(
  prev: VibeDemoState,
  title: string,
  prompt: string,
  sensitivity: SensitivityLevel,
  timestamp: number = Date.now(),
  id?: string,
  category: DiscussionCategory = 'general'
): VibeDemoState {
  const trimmedTitle = title.trim();
  const trimmedPrompt = prompt.trim();
  if (
    !trimmedTitle ||
    !trimmedPrompt ||
    !sanitizeUserText(trimmedTitle).safe ||
    !sanitizeUserText(trimmedPrompt).safe
  ) {
    return prev;
  }

  const author = prev.profiles.find((p) => p.id === prev.currentUserId);
  const authorAgeGroup = author
    ? getAgeGroup(author.birthDate, new Date(timestamp)).ageGroup
    : '15-17';
  const effectiveSensitivity: SensitivityLevel =
    authorAgeGroup === '15-17' ? 'standard' : sensitivity;

  const next: DiscussionTopic = {
    id: id || makeId('disc'),
    authorId: prev.currentUserId,
    category,
    isDailyQuestion: false,
    title: trimmedTitle,
    prompt: trimmedPrompt,
    sensitivity: effectiveSensitivity,
    isModerated: true,
    createdAt: new Date(timestamp).toISOString(),
    reactions: { spark: 0, clap: 0, fire: 0 },
    status: 'active',
  };
  return {
    ...prev,
    discussions: [next, ...prev.discussions],
  };
}

// --- MODERATION STATE TRANSITIONS ---

export function resolveReportHideState(
  prev: VibeDemoState,
  reportId: string,
  timestamp: number = Date.now()
): VibeDemoState {
  const actor = prev.profiles.find((p) => p.id === prev.currentUserId);
  if (!canModerate(actor, 'hide_content')) return prev;

  const report = prev.reports.find((r) => r.id === reportId);
  if (!report || report.status !== 'pending') return prev;

  let nextPosts = prev.posts;
  let nextDiscussions = prev.discussions;
  let nextComments = prev.comments;
  let nextPolls = prev.polls;
  let nextProfiles = prev.profiles;
  let targetHidden = false;
  let targetLabel: string | { fr: string; en: string } = {
    fr: `${TRANSLATIONS.fr.admin.targetTypes[report.targetType]} #${report.targetId}`,
    en: `${TRANSLATIONS.en.admin.targetTypes[report.targetType]} #${report.targetId}`,
  };

  if (report.targetType === 'post') {
    const target = prev.posts.find((p) => p.id === report.targetId);
    if (target && target.status === 'active') {
      nextPosts = prev.posts.map((p) =>
        p.id === report.targetId ? { ...p, status: 'hidden' } : p
      );
      targetHidden = true;
    }
  } else if (report.targetType === 'discussion') {
    const target = prev.discussions.find((d) => d.id === report.targetId);
    if (target && target.status === 'active') {
      nextDiscussions = prev.discussions.map((d) =>
        d.id === report.targetId ? { ...d, status: 'hidden' } : d
      );
      targetHidden = true;
    }
  } else if (report.targetType === 'comment') {
    const target = prev.comments.find((c) => c.id === report.targetId);
    if (target && target.status === 'active') {
      nextComments = prev.comments.map((c) =>
        c.id === report.targetId ? { ...c, status: 'deleted' } : c
      );
      targetHidden = true;
    }
  } else if (report.targetType === 'poll') {
    const target = prev.polls.find((p) => p.id === report.targetId);
    if (target && target.status === 'active') {
      nextPolls = prev.polls.map((p) =>
        p.id === report.targetId ? { ...p, status: 'hidden' } : p
      );
      targetHidden = true;
    }
  } else if (report.targetType === 'user') {
    const target = prev.profiles.find((u) => u.id === report.targetId);
    if (target && !target.isSuspended && canModerate(actor, 'suspend_user', target)) {
      nextProfiles = prev.profiles.map((u) =>
        u.id === report.targetId ? { ...u, isSuspended: true } : u
      );
      targetLabel = `@${target.username}`;
      targetHidden = true;
    }
  }

  if (!targetHidden) return prev;

  return {
    ...prev,
    reports: prev.reports.map((r) =>
      r.id === reportId ? { ...r, status: 'resolved_hidden' } : r
    ),
    posts: nextPosts,
    discussions: nextDiscussions,
    comments: nextComments,
    polls: nextPolls,
    profiles: nextProfiles,
    moderationLogs: [
      {
        id: makeId('log'),
        moderatorId: prev.currentUserId,
        action: 'hide_content',
        targetLabel,
        reason: {
          fr: TRANSLATIONS.fr.modals.reportReasons[report.reason],
          en: TRANSLATIONS.en.modals.reportReasons[report.reason],
        },
        createdAt: new Date(timestamp).toISOString(),
      },
      ...prev.moderationLogs,
    ],
  };
}

export function dismissReportState(
  prev: VibeDemoState,
  reportId: string,
  timestamp: number = Date.now()
): VibeDemoState {
  const actor = prev.profiles.find((p) => p.id === prev.currentUserId);
  if (!canModerate(actor, 'dismiss_report')) return prev;

  const report = prev.reports.find((r) => r.id === reportId);
  if (!report || report.status !== 'pending') return prev;

  return {
    ...prev,
    reports: prev.reports.map((r) =>
      r.id === reportId ? { ...r, status: 'dismissed' } : r
    ),
    moderationLogs: [
      {
        id: makeId('log'),
        moderatorId: prev.currentUserId,
        action: 'dismiss_report',
        targetLabel: {
          fr: `${TRANSLATIONS.fr.admin.targetTypes[report.targetType]} #${report.targetId}`,
          en: `${TRANSLATIONS.en.admin.targetTypes[report.targetType]} #${report.targetId}`,
        },
        reason: {
          fr: TRANSLATIONS.fr.admin.logReasons.dismissed,
          en: TRANSLATIONS.en.admin.logReasons.dismissed,
        },
        createdAt: new Date(timestamp).toISOString(),
      },
      ...prev.moderationLogs,
    ],
  };
}

export function toggleUserSuspensionState(
  prev: VibeDemoState,
  userId: string,
  timestamp: number = Date.now()
): VibeDemoState {
  const actor = prev.profiles.find((p) => p.id === prev.currentUserId);
  const target = prev.profiles.find((p) => p.id === userId);
  if (!target) return prev;

  const nextSuspended = !target.isSuspended;
  const action = nextSuspended ? 'suspend_user' : 'unsuspend_user';
  if (!canModerate(actor, action, target)) return prev;

  return {
    ...prev,
    profiles: prev.profiles.map((p) =>
      p.id === userId ? { ...p, isSuspended: nextSuspended } : p
    ),
    moderationLogs: [
      {
        id: makeId('log'),
        moderatorId: prev.currentUserId,
        action,
        targetLabel: `@${target.username}`,
        reason: nextSuspended
          ? {
              fr: TRANSLATIONS.fr.admin.logReasons.suspended,
              en: TRANSLATIONS.en.admin.logReasons.suspended,
            }
          : {
              fr: TRANSLATIONS.fr.admin.logReasons.unsuspended,
              en: TRANSLATIONS.en.admin.logReasons.unsuspended,
            },
        createdAt: new Date(timestamp).toISOString(),
      },
      ...prev.moderationLogs,
    ],
  };
}

export function restoreContentState(
  prev: VibeDemoState,
  targetType: 'post' | 'discussion' | 'comment' | 'poll',
  targetId: string,
  timestamp: number = Date.now()
): VibeDemoState {
  const actor = prev.profiles.find((p) => p.id === prev.currentUserId);
  if (!canModerate(actor, 'restore_content')) return prev;

  let restored = false;
  let nextPosts = prev.posts;
  let nextDiscussions = prev.discussions;
  let nextComments = prev.comments;
  let nextPolls = prev.polls;

  if (targetType === 'post') {
    const target = prev.posts.find((p) => p.id === targetId);
    if (target && target.status !== 'active') {
      nextPosts = prev.posts.map((p) =>
        p.id === targetId ? { ...p, status: 'active' } : p
      );
      restored = true;
    }
  } else if (targetType === 'discussion') {
    const target = prev.discussions.find((d) => d.id === targetId);
    if (target && target.status !== 'active') {
      nextDiscussions = prev.discussions.map((d) =>
        d.id === targetId ? { ...d, status: 'active' } : d
      );
      restored = true;
    }
  } else if (targetType === 'comment') {
    const target = prev.comments.find((c) => c.id === targetId);
    if (target && target.status !== 'active') {
      nextComments = prev.comments.map((c) =>
        c.id === targetId ? { ...c, status: 'active' } : c
      );
      restored = true;
    }
  } else if (targetType === 'poll') {
    const target = prev.polls.find((p) => p.id === targetId);
    if (target && target.status !== 'active') {
      nextPolls = prev.polls.map((p) =>
        p.id === targetId ? { ...p, status: 'active' } : p
      );
      restored = true;
    }
  }

  if (!restored) return prev;

  return {
    ...prev,
    posts: nextPosts,
    discussions: nextDiscussions,
    comments: nextComments,
    polls: nextPolls,
    moderationLogs: [
      {
        id: makeId('log'),
        moderatorId: prev.currentUserId,
        action: 'restore_content',
        targetLabel: {
          fr: `${TRANSLATIONS.fr.admin.targetTypes[targetType]} #${targetId}`,
          en: `${TRANSLATIONS.en.admin.targetTypes[targetType]} #${targetId}`,
        },
        reason: {
          fr: TRANSLATIONS.fr.admin.logReasons.restored,
          en: TRANSLATIONS.en.admin.logReasons.restored,
        },
        createdAt: new Date(timestamp).toISOString(),
      },
      ...prev.moderationLogs,
    ],
  };
}

export function toggleArchiveQuestState(
  prev: VibeDemoState,
  questId: string,
  timestamp: number = Date.now()
): VibeDemoState {
  const actor = prev.profiles.find((p) => p.id === prev.currentUserId);
  if (!canModerate(actor, 'archive_quest')) return prev;

  const quest = prev.quests.find((q) => q.id === questId);
  if (!quest) return prev;
  const nextArchived = !quest.isArchived;

  return {
    ...prev,
    quests: prev.quests.map((q) =>
      q.id === questId ? { ...q, isArchived: nextArchived } : q
    ),
    moderationLogs: [
      {
        id: makeId('log'),
        moderatorId: prev.currentUserId,
        action: 'archive_quest',
        targetLabel: quest.title,
        reason: nextArchived
          ? {
              fr: TRANSLATIONS.fr.admin.logReasons.archived,
              en: TRANSLATIONS.en.admin.logReasons.archived,
            }
          : {
              fr: TRANSLATIONS.fr.admin.logReasons.unarchived,
              en: TRANSLATIONS.en.admin.logReasons.unarchived,
            },
        createdAt: new Date(timestamp).toISOString(),
      },
      ...prev.moderationLogs,
    ],
  };
}

// --- DIRECT MESSAGES STATE TRANSITIONS ---

export function sendDirectMessageState(
  prev: VibeDemoState,
  recipientId: string,
  body: string,
  timestamp: number = Date.now(),
  id?: string,
  attachment?: DirectMessageAttachment,
  replyTo?: DirectMessageReplySnapshot,
  forwardedFrom?: DirectMessageForwardMeta,
  deliveryStatus: DirectMessageDeliveryStatus = 'sent'
): VibeDemoState {
  const trimmed = body.trim().slice(0, MAX_DM_BODY_LENGTH);
  if (!trimmed && !attachment) return prev;
  if (trimmed && !sanitizeUserText(trimmed).safe) return prev;

  const sender = prev.profiles.find((p) => p.id === prev.currentUserId);
  const recipient = prev.profiles.find((p) => p.id === recipientId);
  if (!sender || !recipient || sender.id === recipient.id) return prev;

  const allowed = canReceiveDirectMessage(
    sender,
    recipient,
    hasSharedCommunity(sender, recipient),
    new Date(timestamp)
  );
  if (!allowed) return prev;

  const threadId = makeDmThreadId(sender.id, recipient.id);
  const newMessage: DirectMessage = {
    id: id || makeId('dm'),
    threadId,
    senderId: sender.id,
    recipientId: recipient.id,
    body: trimmed,
    ...(attachment ? { attachment } : {}),
    ...(replyTo ? { replyTo } : {}),
    ...(forwardedFrom ? { forwardedFrom } : {}),
    deliveryStatus,
    createdAt: new Date(timestamp).toISOString(),
    read: false,
    status: 'active' as const,
  };

  return {
    ...prev,
    directMessages: [...prev.directMessages, newMessage],
  };
}

export function markThreadReadState(
  prev: VibeDemoState,
  partnerId: string,
  readAt: string = new Date().toISOString()
): VibeDemoState {
  const hasUnread = prev.directMessages.some(
    (m) =>
      m.status === 'active' &&
      m.senderId === partnerId &&
      m.recipientId === prev.currentUserId &&
      !m.read
  );
  if (!hasUnread) return prev;

  return {
    ...prev,
    directMessages: prev.directMessages.map((m) =>
      m.status === 'active' &&
      m.senderId === partnerId &&
      m.recipientId === prev.currentUserId &&
      !m.read
        ? {
            ...m,
            read: true,
            deliveryStatus: 'read',
            readAt: m.readAt || readAt,
            deliveredAt: m.deliveredAt || readAt,
          }
        : m
    ),
  };
}

export function editDirectMessageState(
  prev: VibeDemoState,
  messageId: string,
  body: string,
  timestamp: number = Date.now()
): VibeDemoState {
  const target = prev.directMessages.find((m) => m.id === messageId);
  if (!target || target.senderId !== prev.currentUserId || target.status !== 'active') {
    return prev;
  }
  const trimmed = body.trim().slice(0, MAX_DM_BODY_LENGTH);
  if (!trimmed && !target.attachment) return prev;
  if (trimmed && !sanitizeUserText(trimmed).safe) return prev;

  return {
    ...prev,
    directMessages: prev.directMessages.map((m) =>
      m.id === messageId
        ? { ...m, body: trimmed, editedAt: new Date(timestamp).toISOString() }
        : m
    ),
  };
}

export function deleteDirectMessageState(
  prev: VibeDemoState,
  messageId: string
): VibeDemoState {
  const target = prev.directMessages.find((m) => m.id === messageId);
  if (!target || target.senderId !== prev.currentUserId || target.status === 'deleted') {
    return prev;
  }

  return {
    ...prev,
    directMessages: prev.directMessages.map((m) =>
      m.id === messageId
        ? { ...m, status: 'deleted', isPinned: false, pinnedAt: undefined, pinnedById: undefined }
        : m
    ),
  };
}

export function toggleDirectMessageReactionState(
  prev: VibeDemoState,
  messageId: string,
  emoji: string
): VibeDemoState {
  const cleanEmoji = emoji.trim();
  if (!cleanEmoji) return prev;
  const target = prev.directMessages.find((m) => m.id === messageId);
  if (!target || target.status !== 'active') return prev;
  if (target.senderId !== prev.currentUserId && target.recipientId !== prev.currentUserId) {
    return prev;
  }

  return {
    ...prev,
    directMessages: prev.directMessages.map((m) =>
      m.id === messageId
        ? {
            ...m,
            reactions: toggleMessageReactionMap(m.reactions, cleanEmoji, prev.currentUserId),
          }
        : m
    ),
  };
}

export function togglePinDirectMessageState(
  prev: VibeDemoState,
  messageId: string,
  timestamp: number = Date.now()
): VibeDemoState {
  const target = prev.directMessages.find((m) => m.id === messageId);
  if (!target || target.status !== 'active') return prev;
  if (target.senderId !== prev.currentUserId && target.recipientId !== prev.currentUserId) {
    return prev;
  }
  const nextPinned = !target.isPinned;
  if (nextPinned) {
    const pinnedCount = prev.directMessages.filter(
      (m) => m.threadId === target.threadId && m.status === 'active' && m.isPinned
    ).length;
    if (pinnedCount >= MAX_PINNED_MESSAGES_PER_THREAD) return prev;
  }

  return {
    ...prev,
    directMessages: prev.directMessages.map((m) =>
      m.id === messageId
        ? {
            ...m,
            isPinned: nextPinned,
            pinnedAt: nextPinned ? new Date(timestamp).toISOString() : undefined,
            pinnedById: nextPinned ? prev.currentUserId : undefined,
          }
        : m
    ),
  };
}

export function upsertDirectMessageState(
  prev: VibeDemoState,
  message: DirectMessage
): VibeDemoState {
  const exists = prev.directMessages.some((m) => m.id === message.id);
  const next = exists
    ? prev.directMessages.map((m) => (m.id === message.id ? message : m))
    : [...prev.directMessages, message];
  next.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  return {
    ...prev,
    directMessages: next,
  };
}

export function hydrateMessagesSnapshotState(
  prev: VibeDemoState,
  actorId: string,
  serverMessages: DirectMessage[]
): VibeDemoState {
  const serverIds = new Set(serverMessages.map((m) => m.id));
  const preservedUnrelated = prev.directMessages.filter(
    (m) => m.senderId !== actorId && m.recipientId !== actorId && !serverIds.has(m.id)
  );
  const merged = [...preservedUnrelated, ...serverMessages].sort(
    (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)
  );
  return {
    ...prev,
    directMessages: merged,
  };
}

export function markThreadDeliveredState(
  prev: VibeDemoState,
  messageIds: string[],
  deliveredAt: string
): VibeDemoState {
  if (messageIds.length === 0) return prev;
  const idSet = new Set(messageIds);
  let changed = false;
  const next = prev.directMessages.map((m) => {
    if (!idSet.has(m.id) || m.read || m.deliveryStatus === 'read') return m;
    if (m.deliveryStatus === 'delivered') return m;
    changed = true;
    return {
      ...m,
      deliveryStatus: 'delivered' as const,
      deliveredAt: m.deliveredAt || deliveredAt,
    };
  });
  return changed ? { ...prev, directMessages: next } : prev;
}

export function markMessagesReadByIdsState(
  prev: VibeDemoState,
  messageIds: string[],
  readAt: string
): VibeDemoState {
  if (messageIds.length === 0) return prev;
  const idSet = new Set(messageIds);
  let changed = false;
  const next = prev.directMessages.map((m) => {
    if (!idSet.has(m.id) || (m.read && m.deliveryStatus === 'read')) return m;
    changed = true;
    return {
      ...m,
      read: true,
      deliveryStatus: 'read' as const,
      readAt: m.readAt || readAt,
      deliveredAt: m.deliveredAt || readAt,
    };
  });
  return changed ? { ...prev, directMessages: next } : prev;
}

export function updateProfileCustomizationState(
  prev: VibeDemoState,
  profileId: string,
  draft: ProfileCustomizationDraft
): VibeDemoState {
  const validation = validateProfileCustomizationDraft(draft);
  if (!validation.ok) return prev;
  const clean = validation.sanitized;

  return {
    ...prev,
    profiles: prev.profiles.map((p) => {
      if (p.id !== profileId) return p;
      return {
        ...p,
        username: clean.username,
        displayName: clean.displayName,
        bio: { fr: clean.bio, en: clean.bio },
        avatarUrl: clean.avatarUrl || p.avatarUrl,
        bannerUrl: clean.bannerUrl,
        bannerPreset: clean.bannerPreset,
        locationLabel: clean.locationLabel,
        city: clean.locationLabel,
        interestTags: clean.interestTags,
      };
    }),
  };
}



