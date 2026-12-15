import { DEMO_SEED_STATE } from '../data/demoSeed';
import {
  addCommentState,
  advanceQuestStepState,
  completeQuestState,
  createDiscussionState,
  createPostState,
  createQuestState,
  deleteDirectMessageState,
  dismissReportState,
  editDirectMessageState,
  grantDemoXpState,
  hydrateMessagesSnapshotState,
  joinQuestState,
  markMessagesReadByIdsState,
  markThreadDeliveredState,
  markThreadReadState,
  reactToDiscussionState,
  reactToPostState,
  resolveReportHideState,
  restoreContentState,
  sendDirectMessageState,
  switchDemoProfileState,
  toggleArchiveQuestState,
  toggleDirectMessageReactionState,
  togglePinDirectMessageState,
  toggleUserSuspensionState,
  updateProfileCustomizationState,
  upsertDirectMessageState,
  votePollState,
  votePostPollState,
} from '../logic/storeState';
import type { ProfileCustomizationDraft } from '../logic/profileCustomization';
import { clampSafetySettingsForAge, type UserSafetySettings } from '../logic/safetyPolicy';
import type { PollsSnapshotResponse } from '../logic/unfilteredPolls';
import type { ServerNotificationPayload } from '../logic/unfilteredDiscussions';
import type { SidequestsSnapshotResponse } from '../logic/sidequests';
import { getAgeGroup, makeId } from '../logic/vibeRules';
import {
  DirectMessage,
  DirectMessageAttachment,
  DirectMessageDeliveryStatus,
  DirectMessageForwardMeta,
  DirectMessageReplySnapshot,
  DiscussionCategory,
  Poll,
  PostAttachments,
  Profile,
  QuestDifficulty,
  QuestScope,
  ReactionKind,
  ReportReason,
  ReportTargetType,
  SensitivityLevel,
  VibeDemoState,
} from '../types/vibe';
import type { CloudSyncSnapshot } from './vibeFirestore';

export type Action =
  | { type: 'SWITCH_PROFILE'; profileId: string }
  | {
      type: 'UPSERT_CLOUD_PROFILE';
      profile: Profile;
    }
  | {
      type: 'MERGE_CLOUD_SNAPSHOT';
      uid: string;
      snapshot: CloudSyncSnapshot;
    }
  | {
      type: 'REGISTER_PROFILE';
      input: {
        id?: string;
        displayName: string;
        username: string;
        birthDate: string;
        city: string;
        interests: string[];
        avatarUrl?: string;
        role?: Profile['role'];
      };
      timestamp?: number;
    }
  | { type: 'RESET_DEMO' }
  | { type: 'GRANT_DEMO_XP'; amount: number }
  | { type: 'JOIN_QUEST'; questId: string }
  | { type: 'ADVANCE_QUEST_STEP'; questId: string; delta?: number }
  | { type: 'COMPLETE_QUEST'; questId: string; timestamp?: number }
  | {
      type: 'CREATE_QUEST';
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
      };
    }
  | { type: 'TOGGLE_COMMUNITY'; communityId: string }
  | {
      type: 'CREATE_POST';
      id?: string;
      body: string;
      communityId: string;
      sensitivity?: SensitivityLevel;
      timestamp?: number;
      attachments?: PostAttachments;
    }
  | {
      type: 'ADD_COMMENT';
      id?: string;
      targetId: string;
      targetType: 'post' | 'discussion';
      body: string;
      timestamp?: number;
    }
  | {
      type: 'REACT_TO_TARGET';
      targetType: 'post' | 'discussion';
      targetId: string;
      kind: ReactionKind;
    }
  | { type: 'VOTE_POLL'; pollId: string; optionId: string }
  | { type: 'VOTE_POST_POLL'; postId: string; optionId: string }
  | {
      type: 'CREATE_DISCUSSION';
      id?: string;
      title: string;
      prompt: string;
      category?: DiscussionCategory;
      sensitivity: SensitivityLevel;
      timestamp?: number;
    }
  | { type: 'TOGGLE_INTEREST'; interestId: string }
  | { type: 'UPDATE_DM_POLICY'; policy: 'mutuals_only' | 'community_members' | 'nobody' }
  | {
      type: 'HYDRATE_SAFETY_STATE';
      profileId: string;
      settings: UserSafetySettings;
      blockedUserIds?: string[];
    }
  | { type: 'BLOCK_USER'; targetUserId: string }
  | { type: 'UNBLOCK_USER'; targetUserId: string }
  | {
      type: 'SUBMIT_REPORT';
      id?: string;
      input: {
        targetId: string;
        targetType: ReportTargetType;
        targetAuthorId: string;
        targetExcerpt: string;
        reason: ReportReason;
        details: string;
      };
      timestamp?: number;
    }
  | { type: 'RESOLVE_REPORT_HIDE'; reportId: string; timestamp?: number }
  | { type: 'DISMISS_REPORT'; reportId: string; timestamp?: number }
  | { type: 'TOGGLE_USER_SUSPENSION'; userId: string; timestamp?: number }
  | {
      type: 'RESTORE_CONTENT';
      targetType: 'post' | 'discussion' | 'comment' | 'poll';
      targetId: string;
      timestamp?: number;
    }
  | { type: 'TOGGLE_ARCHIVE_QUEST'; questId: string; timestamp?: number }
  | { type: 'MARK_NOTIFICATIONS_READ' }
  | {
      type: 'SEND_DIRECT_MESSAGE';
      id?: string;
      recipientId: string;
      body: string;
      attachment?: DirectMessageAttachment;
      replyTo?: DirectMessageReplySnapshot;
      forwardedFrom?: DirectMessageForwardMeta;
      deliveryStatus?: DirectMessageDeliveryStatus;
      timestamp?: number;
    }
  | { type: 'MARK_DM_THREAD_READ'; partnerId: string; readAt?: string }
  | { type: 'EDIT_DIRECT_MESSAGE'; messageId: string; body: string; timestamp?: number }
  | { type: 'DELETE_DIRECT_MESSAGE'; messageId: string }
  | { type: 'TOGGLE_DM_REACTION'; messageId: string; emoji: string }
  | { type: 'TOGGLE_PIN_DIRECT_MESSAGE'; messageId: string; timestamp?: number }
  | { type: 'UPSERT_DIRECT_MESSAGE'; message: DirectMessage }
  | { type: 'HYDRATE_MESSAGES_SNAPSHOT'; actorId: string; messages: DirectMessage[] }
  | { type: 'MARK_DM_MESSAGES_DELIVERED'; messageIds: string[]; deliveredAt: string }
  | { type: 'MARK_DM_MESSAGES_READ_BY_IDS'; messageIds: string[]; readAt: string }
  | {
      type: 'UPDATE_PROFILE_CUSTOMIZATION';
      profileId: string;
      draft: ProfileCustomizationDraft;
    }
  | {
      type: 'HYDRATE_PROGRESSION_STATE';
      profileId: string;
      completedQuestIds: string[];
      totalXp?: number;
      totalRecordedXp?: number;
      peerXpByProfileId?: Record<string, number>;
    }
  | {
      type: 'HYDRATE_UNFILTERED_POLLS';
      profileId: string;
      snapshot: PollsSnapshotResponse;
    }
  | {
      type: 'HYDRATE_DB_NOTIFICATIONS';
      notifications: ServerNotificationPayload[];
    }
  | {
      type: 'HYDRATE_SIDEQUESTS';
      profileId: string;
      snapshot: SidequestsSnapshotResponse;
    };

export type VibeAction = Action;

export function vibeReducer(state: VibeDemoState, action: Action): VibeDemoState {
  switch (action.type) {
    case 'SWITCH_PROFILE':
      return switchDemoProfileState(state, action.profileId);

    case 'UPSERT_CLOUD_PROFILE': {
      const others = state.profiles.filter((p) => p.id !== action.profile.id);
      return {
        ...state,
        currentUserId: action.profile.id,
        profiles: [action.profile, ...others],
      };
    }

    case 'MERGE_CLOUD_SNAPSHOT': {
      const { uid, snapshot } = action;
      const seedProfiles = DEMO_SEED_STATE.profiles.filter(
        (p) => !snapshot.cloudUserIds.has(p.id)
      );
      const existingById = new Map(state.profiles.map((p) => [p.id, p]));
      const mergedProfiles = [...snapshot.users, ...seedProfiles].map((profile) => {
        const prevProfile = existingById.get(profile.id);
        if (!prevProfile) return profile;
        return {
          ...profile,
          ...(prevProfile.bannerUrl !== undefined ? { bannerUrl: prevProfile.bannerUrl } : {}),
          ...(prevProfile.bannerPreset !== undefined ? { bannerPreset: prevProfile.bannerPreset } : {}),
          ...(prevProfile.locationLabel !== undefined ? { locationLabel: prevProfile.locationLabel } : {}),
          ...(prevProfile.interestTags !== undefined ? { interestTags: prevProfile.interestTags } : {}),
          ...(prevProfile.safetySettings !== undefined ? { safetySettings: prevProfile.safetySettings } : {}),
          ...(prevProfile.avatarUrl && prevProfile.avatarUrl.startsWith('data:image/')
            ? { avatarUrl: prevProfile.avatarUrl }
            : {}),
        };
      });
      const hasCurrent = mergedProfiles.some((p) => p.id === uid);
      const fallbackSelf = state.profiles.find((p) => p.id === uid);
      const finalProfiles =
        !hasCurrent && fallbackSelf ? [fallbackSelf, ...mergedProfiles] : mergedProfiles;

      const seedPosts = DEMO_SEED_STATE.posts.filter((p) => !snapshot.cloudPostIds.has(p.id));
      const seedComments = DEMO_SEED_STATE.comments.filter(
        (c) => !snapshot.cloudCommentIds.has(c.id)
      );
      const seedQuests = DEMO_SEED_STATE.quests.filter((q) => !snapshot.cloudQuestIds.has(q.id));
      const seedDiscussions = DEMO_SEED_STATE.discussions.filter(
        (d) => !snapshot.cloudDiscussionIds.has(d.id)
      );
      const seedReports = DEMO_SEED_STATE.reports.filter(
        (r) => !snapshot.cloudReportIds.has(r.id)
      );
      const seedDirectMessages = DEMO_SEED_STATE.directMessages.filter(
        (m) => !snapshot.cloudDirectMessageIds.has(m.id)
      );

      return {
        ...state,
        currentUserId: uid,
        profiles: finalProfiles,
        posts: [...snapshot.posts, ...seedPosts].sort(
          (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
        ),
        comments: [...snapshot.comments, ...seedComments].sort(
          (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)
        ),
        quests: [...snapshot.quests, ...seedQuests],
        discussions: [...snapshot.discussions, ...seedDiscussions].sort(
          (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
        ),
        reports: [...snapshot.reports, ...seedReports],
        directMessages: [...snapshot.directMessages, ...seedDirectMessages].sort(
          (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)
        ),
        moderationLogs:
          snapshot.moderationLogs.length > 0
            ? [...snapshot.moderationLogs, ...DEMO_SEED_STATE.moderationLogs]
            : state.moderationLogs,
        questProgress: {
          ...state.questProgress,
          [uid]: {
            ...(state.questProgress[uid] ?? {}),
            ...snapshot.questProgress,
          },
        },
        notifications:
          snapshot.notifications.length > 0
            ? [...snapshot.notifications, ...DEMO_SEED_STATE.notifications]
            : state.notifications,
      };
    }

    case 'REGISTER_PROFILE': {
      const cleanName = action.input.displayName.trim();
      const cleanUsername = action.input.username
        .trim()
        .toLowerCase()
        .replace(/^@+/, '')
        .replace(/[^a-z0-9._-]/g, '');
      const cleanCity = action.input.city.trim() || 'Paris';
      const { ageGroup } = getAgeGroup(action.input.birthDate);
      const isMinor = ageGroup === '15-17';
      const newId = action.input.id || makeId('user');
      const starterCommunities = state.communities
        .filter((c) => (isMinor ? c.isMinorSafe : true))
        .slice(0, 2)
        .map((c) => c.id);

      const newProfile = {
        id: newId,
        username: cleanUsername || `viber.${newId.slice(-4)}`,
        displayName: cleanName || 'Viber',
        birthDate: action.input.birthDate,
        role: action.input.role ?? ('member' as const),
        avatarUrl:
          action.input.avatarUrl ||
          state.profiles[0]?.avatarUrl ||
          '/src/assets/images/avatar_maya_1796588028028.jpg',
        bio: {
          fr: `Nouveau membre VIBE à ${cleanCity}.`,
          en: `New VIBE member in ${cleanCity}.`,
        },
        city: cleanCity,
        xp: 50,
        streakDays: 1,
        interests: action.input.interests.length > 0 ? action.input.interests : ['int_music', 'int_design'],
        joinedCommunityIds: starterCommunities,
        friendIds: [],
        blockedUserIds: [],
        dmPolicy: isMinor ? ('restricted_minor' as const) : ('mutuals_only' as const),
      };

      const ts = action.timestamp ?? Date.now();
      const others = state.profiles.filter((p) => p.id !== newId);
      return {
        ...state,
        currentUserId: newId,
        profiles: [newProfile, ...others],
        notifications: [
          {
            id: makeId('notif'),
            message: {
              fr: `Bienvenue sur VIBE, ${newProfile.displayName} ! (+50 XP de départ)`,
              en: `Welcome to VIBE, ${newProfile.displayName}! (+50 starter XP)`,
            },
            createdAt: new Date(ts).toISOString(),
            read: false,
          },
          ...state.notifications,
        ],
      };
    }

    case 'RESET_DEMO':
      return DEMO_SEED_STATE;

    case 'GRANT_DEMO_XP':
      return grantDemoXpState(state, action.amount);

    case 'JOIN_QUEST':
      return joinQuestState(state, action.questId);

    case 'ADVANCE_QUEST_STEP':
      return advanceQuestStepState(state, action.questId, action.delta);

    case 'COMPLETE_QUEST':
      return completeQuestState(state, action.questId, action.timestamp);

    case 'CREATE_QUEST':
      return createQuestState(state, action.input);

    case 'TOGGLE_COMMUNITY': {
      const user = state.profiles.find((p) => p.id === state.currentUserId);
      if (!user) return state;
      const isMember = user.joinedCommunityIds.includes(action.communityId);
      return {
        ...state,
        profiles: state.profiles.map((p) =>
          p.id === state.currentUserId
            ? {
                ...p,
                joinedCommunityIds: isMember
                  ? p.joinedCommunityIds.filter((id) => id !== action.communityId)
                  : [...p.joinedCommunityIds, action.communityId],
              }
            : p
        ),
        communities: state.communities.map((c) =>
          c.id === action.communityId
            ? { ...c, memberCount: Math.max(0, c.memberCount + (isMember ? -1 : 1)) }
            : c
        ),
      };
    }

    case 'CREATE_POST':
      return createPostState(
        state,
        action.body,
        action.communityId,
        action.sensitivity ?? 'standard',
        action.timestamp,
        action.id,
        action.attachments
      );

    case 'ADD_COMMENT':
      return addCommentState(
        state,
        action.targetId,
        action.targetType,
        action.body,
        action.timestamp,
        action.id
      );

    case 'REACT_TO_TARGET':
      return action.targetType === 'post'
        ? reactToPostState(state, action.targetId, action.kind)
        : reactToDiscussionState(state, action.targetId, action.kind);

    case 'VOTE_POLL':
      return votePollState(state, action.pollId, action.optionId);

    case 'VOTE_POST_POLL':
      return votePostPollState(state, action.postId, action.optionId);

    case 'CREATE_DISCUSSION':
      return createDiscussionState(
        state,
        action.title,
        action.prompt,
        action.sensitivity,
        action.timestamp,
        action.id,
        action.category
      );

    case 'TOGGLE_INTEREST':
      return {
        ...state,
        profiles: state.profiles.map((p) => {
          if (p.id !== state.currentUserId) return p;
          const exists = p.interests.includes(action.interestId);
          return {
            ...p,
            interests: exists
              ? p.interests.filter((id) => id !== action.interestId)
              : [...p.interests, action.interestId],
          };
        }),
      };

    case 'UPDATE_DM_POLICY':
      return {
        ...state,
        profiles: state.profiles.map((p) => {
          if (p.id !== state.currentUserId) return p;
          const ageGroup = getAgeGroup(p.birthDate).ageGroup;
          const nextPolicy =
            ageGroup === '15-17'
              ? action.policy === 'nobody'
                ? 'nobody'
                : 'restricted_minor'
              : action.policy;
          return {
            ...p,
            dmPolicy: nextPolicy,
            ...(p.safetySettings
              ? {
                  safetySettings: clampSafetySettingsForAge(
                    { ...p.safetySettings, dmPolicy: nextPolicy },
                    ageGroup
                  ),
                }
              : {}),
          };
        }),
      };

    case 'HYDRATE_SAFETY_STATE': {
      return {
        ...state,
        profiles: state.profiles.map((p) => {
          if (p.id !== action.profileId) return p;
          const ageGroup = getAgeGroup(p.birthDate).ageGroup;
          const clamped = clampSafetySettingsForAge(action.settings, ageGroup);
          const nextBlocked =
            action.blockedUserIds !== undefined
              ? Array.from(new Set(action.blockedUserIds.filter((id) => id !== p.id)))
              : p.blockedUserIds;
          return {
            ...p,
            dmPolicy: clamped.dmPolicy,
            safetySettings: clamped,
            blockedUserIds: nextBlocked,
          };
        }),
      };
    }

    case 'BLOCK_USER':
      if (action.targetUserId === state.currentUserId) return state;
      return {
        ...state,
        profiles: state.profiles.map((p) =>
          p.id === state.currentUserId && !p.blockedUserIds.includes(action.targetUserId)
            ? { ...p, blockedUserIds: [...p.blockedUserIds, action.targetUserId] }
            : p
        ),
      };

    case 'UNBLOCK_USER':
      return {
        ...state,
        profiles: state.profiles.map((p) =>
          p.id === state.currentUserId
            ? { ...p, blockedUserIds: p.blockedUserIds.filter((id) => id !== action.targetUserId) }
            : p
        ),
      };

    case 'SUBMIT_REPORT': {
      const ts = action.timestamp ?? Date.now();
      return {
        ...state,
        reports: [
          {
            id: action.id || makeId('rep'),
            reporterId: state.currentUserId,
            targetId: action.input.targetId,
            targetType: action.input.targetType,
            targetAuthorId: action.input.targetAuthorId,
            targetExcerpt: action.input.targetExcerpt.slice(0, 120),
            reason: action.input.reason,
            details: action.input.details.trim(),
            createdAt: new Date(ts).toISOString(),
            status: 'pending',
          },
          ...state.reports,
        ],
      };
    }

    case 'RESOLVE_REPORT_HIDE':
      return resolveReportHideState(state, action.reportId, action.timestamp);

    case 'DISMISS_REPORT':
      return dismissReportState(state, action.reportId, action.timestamp);

    case 'TOGGLE_USER_SUSPENSION':
      return toggleUserSuspensionState(state, action.userId, action.timestamp);

    case 'RESTORE_CONTENT':
      return restoreContentState(state, action.targetType, action.targetId, action.timestamp);

    case 'TOGGLE_ARCHIVE_QUEST':
      return toggleArchiveQuestState(state, action.questId, action.timestamp);

    case 'MARK_NOTIFICATIONS_READ':
      return {
        ...state,
        notifications: state.notifications.map((n) => ({ ...n, read: true })),
      };

    case 'SEND_DIRECT_MESSAGE':
      return sendDirectMessageState(
        state,
        action.recipientId,
        action.body,
        action.timestamp,
        action.id,
        action.attachment,
        action.replyTo,
        action.forwardedFrom,
        action.deliveryStatus
      );

    case 'MARK_DM_THREAD_READ':
      return markThreadReadState(state, action.partnerId, action.readAt);

    case 'EDIT_DIRECT_MESSAGE':
      return editDirectMessageState(state, action.messageId, action.body, action.timestamp);

    case 'DELETE_DIRECT_MESSAGE':
      return deleteDirectMessageState(state, action.messageId);

    case 'TOGGLE_DM_REACTION':
      return toggleDirectMessageReactionState(state, action.messageId, action.emoji);

    case 'TOGGLE_PIN_DIRECT_MESSAGE':
      return togglePinDirectMessageState(state, action.messageId, action.timestamp);

    case 'UPSERT_DIRECT_MESSAGE':
      return upsertDirectMessageState(state, action.message);

    case 'HYDRATE_MESSAGES_SNAPSHOT':
      return hydrateMessagesSnapshotState(state, action.actorId, action.messages);

    case 'MARK_DM_MESSAGES_DELIVERED':
      return markThreadDeliveredState(state, action.messageIds, action.deliveredAt);

    case 'MARK_DM_MESSAGES_READ_BY_IDS':
      return markMessagesReadByIdsState(state, action.messageIds, action.readAt);

    case 'UPDATE_PROFILE_CUSTOMIZATION':
      return updateProfileCustomizationState(state, action.profileId, action.draft);

    case 'HYDRATE_PROGRESSION_STATE': {
      const { profileId, completedQuestIds, totalXp, totalRecordedXp, peerXpByProfileId } = action;
      const seedProfile = DEMO_SEED_STATE.profiles.find((p) => p.id === profileId);
      const nextQuestProgress = { ...(state.questProgress[profileId] ?? {}) };
      let questChanged = false;
      for (const qId of completedQuestIds) {
        if (nextQuestProgress[qId] !== 'completed') {
          nextQuestProgress[qId] = 'completed';
          questChanged = true;
        }
      }

      const authoritativeXp =
        typeof totalXp === 'number' && Number.isFinite(totalXp)
          ? Math.max(0, Math.floor(totalXp))
          : typeof totalRecordedXp === 'number' && Number.isFinite(totalRecordedXp)
            ? (seedProfile?.xp ?? 0) + Math.max(0, Math.floor(totalRecordedXp))
            : null;

      let xpChanged = false;
      const nextProfiles = state.profiles.map((p) => {
        const peerXp = peerXpByProfileId?.[p.id];
        const nextXp =
          p.id === profileId && authoritativeXp !== null
            ? authoritativeXp
            : typeof peerXp === 'number' && Number.isFinite(peerXp)
              ? Math.max(0, Math.floor(peerXp))
              : null;
        if (nextXp !== null && p.xp !== nextXp) {
          xpChanged = true;
          return { ...p, xp: nextXp };
        }
        return p;
      });

      if (!questChanged && !xpChanged) return state;

      return {
        ...state,
        profiles: xpChanged ? nextProfiles : state.profiles,
        questProgress: questChanged
          ? {
              ...state.questProgress,
              [profileId]: nextQuestProgress,
            }
          : state.questProgress,
      };
    }

    case 'HYDRATE_UNFILTERED_POLLS': {
      const { profileId, snapshot } = action;
      const existingById = new Map(state.polls.map((p) => [p.id, p]));
      const serverPollIds = new Set(snapshot.polls.map((p) => p.id));

      const hydratedPolls: Poll[] = snapshot.polls.map((sp) => {
        const existing = existingById.get(sp.id);
        return {
          id: sp.id,
          ...(sp.creatorId ? { authorId: sp.creatorId, creatorId: sp.creatorId } : {}),
          ...(sp.creatorName ? { creatorName: sp.creatorName } : {}),
          ...(sp.creatorUsername ? { creatorUsername: sp.creatorUsername } : {}),
          ...(sp.category ? { category: sp.category } : {}),
          ...(typeof sp.durationHours === 'number' ? { durationHours: sp.durationHours } : {}),
          ...(sp.expiresAt ? { expiresAt: sp.expiresAt } : {}),
          question: sp.question,
          context: sp.context,
          isQuestionOfTheDay: sp.isQuestionOfTheDay,
          sensitivity: sp.sensitivity,
          closesLabel: sp.closesLabel,
          hideResultsBeforeVote: sp.hideResultsBeforeVote,
          isClosed: sp.isClosed,
          ...(sp.closedAt ? { closedAt: sp.closedAt } : {}),
          totalParticipants: sp.totalParticipants,
          options: sp.options,
          reactions: sp.reactions,
          status: existing && existing.status !== 'active' ? existing.status : sp.status,
        };
      });

      const extraLocalPolls = state.polls.filter((p) => !serverPollIds.has(p.id));
      const prevUserVotes = state.pollVotes[profileId] ?? {};
      const nextUserVotes: Record<string, string> = {};
      for (const [k, v] of Object.entries(prevUserVotes)) {
        if (!serverPollIds.has(k)) {
          nextUserVotes[k] = v;
        }
      }
      for (const [pollId, optionId] of Object.entries(snapshot.userVotes)) {
        nextUserVotes[pollId] = optionId;
      }

      return {
        ...state,
        polls: [...hydratedPolls, ...extraLocalPolls],
        pollVotes: {
          ...state.pollVotes,
          [profileId]: nextUserVotes,
        },
      };
    }

    case 'HYDRATE_DB_NOTIFICATIONS': {
      const dbIds = new Set(action.notifications.map((n) => n.id));
      const nonDbNotifs = state.notifications.filter(
        (n) => !n.id.startsWith('unotif_') && !dbIds.has(n.id)
      );
      const dbNotifs = action.notifications.map((n) => ({
        id: n.id,
        message: n.message,
        createdAt: n.createdAt,
        read: n.read,
      }));
      const merged = [...dbNotifs, ...nonDbNotifs].sort(
        (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
      );
      return {
        ...state,
        notifications: merged,
      };
    }

    case 'HYDRATE_SIDEQUESTS': {
      const { profileId, snapshot } = action;
      const existingById = new Map(state.quests.map((q) => [q.id, q]));
      const serverIds = new Set(snapshot.quests.map((q) => q.id));

      const hydratedQuests = snapshot.quests.map((sq) => {
        const prev = existingById.get(sq.id);
        return {
          ...sq,
          isArchived: prev?.isArchived ?? sq.isArchived,
        };
      });
      const extraLocalQuests = state.quests.filter((q) => !serverIds.has(q.id));

      const prevStatusMap = state.questProgress[profileId] ?? {};
      const nextStatusMap: Record<string, 'open' | 'joined' | 'completed' | 'expired'> = {
        ...prevStatusMap,
      };
      const prevStepsMap = state.questStepProgress?.[profileId] ?? {};
      const nextStepsMap: Record<string, number> = {
        ...prevStepsMap,
      };

      for (const [questId, prog] of Object.entries(snapshot.progressByQuestId)) {
        nextStatusMap[questId] = prog.status === 'completed' ? 'completed' : 'joined';
        nextStepsMap[questId] = prog.currentStep;
      }

      return {
        ...state,
        quests: [...hydratedQuests, ...extraLocalQuests],
        questProgress: {
          ...state.questProgress,
          [profileId]: nextStatusMap,
        },
        questStepProgress: {
          ...(state.questStepProgress ?? {}),
          [profileId]: nextStepsMap,
        },
      };
    }
  }
}
