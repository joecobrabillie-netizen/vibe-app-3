import { useCallback, useEffect, useMemo, useReducer } from 'react';
import { DEMO_SEED_STATE } from '../data/demoSeed';
import {
  migrateOrValidateDemoState,
  VIBE_LEGACY_STORAGE_KEYS,
  VIBE_STORAGE_KEY,
} from '../logic/storeState';
import {
  canCreatePostWithinRateLimit,
  canReceiveDirectMessage,
  hasSharedCommunity,
  MAX_DM_BODY_LENGTH,
  sanitizeUserText,
} from '../logic/vibeRules';
import type { ProfileCustomizationDraft } from '../logic/profileCustomization';
import { evaluateSafetyAccess, type UserSafetySettings } from '../logic/safetyPolicy';
import type { PollsSnapshotResponse } from '../logic/unfilteredPolls';
import type { ServerNotificationPayload } from '../logic/unfilteredDiscussions';
import type { SidequestsSnapshotResponse } from '../logic/sidequests';
import {
  DirectMessage,
  DirectMessageAttachment,
  DirectMessageForwardMeta,
  DirectMessageReplySnapshot,
  DiscussionCategory,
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
import { vibeReducer } from './vibeReducer';

function loadInitialState(): VibeDemoState {
  if (typeof window !== 'undefined') {
    try {
      for (const legacyKey of VIBE_LEGACY_STORAGE_KEYS) {
        window.localStorage.removeItem(legacyKey);
      }
      const raw = window.localStorage.getItem(VIBE_STORAGE_KEY);
      return migrateOrValidateDemoState(raw, DEMO_SEED_STATE);
    } catch {
      // Fallback to clean seed on corrupted storage
    }
  }
  return DEMO_SEED_STATE;
}

export function useVibeStore() {
  const [state, dispatch] = useReducer(vibeReducer, undefined, loadInitialState);

  useEffect(() => {
    try {
      window.localStorage.setItem(VIBE_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const currentUser: Profile = useMemo(() => {
    return (
      state.profiles.find((p) => p.id === state.currentUserId) || state.profiles[0]
    );
  }, [state.profiles, state.currentUserId]);

  const switchDemoProfile = useCallback((profileId: string) => {
    dispatch({ type: 'SWITCH_PROFILE', profileId });
  }, []);

  const upsertCloudProfile = useCallback((profile: Profile) => {
    dispatch({ type: 'UPSERT_CLOUD_PROFILE', profile });
  }, []);

  const mergeCloudSnapshot = useCallback(
    (uid: string, snapshot: import('./vibeFirestore').CloudSyncSnapshot) => {
      dispatch({ type: 'MERGE_CLOUD_SNAPSHOT', uid, snapshot });
    },
    []
  );

  const registerProfile = useCallback(
    (input: {
      id?: string;
      displayName: string;
      username: string;
      birthDate: string;
      city: string;
      interests: string[];
      avatarUrl?: string;
      role?: Profile['role'];
    }): { ok: boolean; errorKey?: 'unsafeContactInfo' } => {
      if (
        !sanitizeUserText(input.displayName).safe ||
        !sanitizeUserText(input.city).safe
      ) {
        return { ok: false, errorKey: 'unsafeContactInfo' };
      }
      dispatch({ type: 'REGISTER_PROFILE', input });
      return { ok: true };
    },
    []
  );

  const resetDemoData = useCallback(() => {
    dispatch({ type: 'RESET_DEMO' });
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(VIBE_STORAGE_KEY);
      for (const legacyKey of VIBE_LEGACY_STORAGE_KEYS) {
        window.localStorage.removeItem(legacyKey);
      }
    }
  }, []);

  const grantDemoXp = useCallback((amount: number) => {
    dispatch({ type: 'GRANT_DEMO_XP', amount });
  }, []);

  // --- SIDEQUEST ACTIONS ---
  const joinQuest = useCallback((questId: string) => {
    dispatch({ type: 'JOIN_QUEST', questId });
  }, []);

  const advanceQuestStep = useCallback((questId: string, delta: number = 1) => {
    dispatch({ type: 'ADVANCE_QUEST_STEP', questId, delta });
  }, []);

  const completeQuest = useCallback((questId: string) => {
    dispatch({ type: 'COMPLETE_QUEST', questId });
  }, []);

  const hydrateSidequests = useCallback(
    (profileId: string, snapshot: SidequestsSnapshotResponse) => {
      dispatch({ type: 'HYDRATE_SIDEQUESTS', profileId, snapshot });
    },
    []
  );

  const createQuest = useCallback(
    (input: {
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
    }) => {
      dispatch({ type: 'CREATE_QUEST', input });
    },
    []
  );

  // --- VIBE FEED & COMMUNITY ACTIONS ---
  const toggleCommunityMembership = useCallback((communityId: string) => {
    dispatch({ type: 'TOGGLE_COMMUNITY', communityId });
  }, []);

  const createPost = useCallback(
    (
      body: string,
      communityId: string,
      sensitivity: SensitivityLevel = 'standard',
      id?: string,
      attachments?: PostAttachments
    ): { ok: boolean; errorKey?: 'unsafeContactInfo' | 'rateLimitReached' } => {
      if (!sanitizeUserText(body).safe) {
        return { ok: false, errorKey: 'unsafeContactInfo' };
      }
      if (
        typeof attachments?.audioLabel === 'string' &&
        attachments.audioLabel.trim() &&
        !sanitizeUserText(attachments.audioLabel).safe
      ) {
        return { ok: false, errorKey: 'unsafeContactInfo' };
      }
      if (
        attachments?.pollOptions?.some((opt) => opt.label.trim() && !sanitizeUserText(opt.label).safe)
      ) {
        return { ok: false, errorKey: 'unsafeContactInfo' };
      }
      const now = Date.now();
      const recent = state.postTimestamps[state.currentUserId] ?? [];
      if (!canCreatePostWithinRateLimit(recent, now)) {
        return { ok: false, errorKey: 'rateLimitReached' };
      }
      dispatch({
        type: 'CREATE_POST',
        id,
        body,
        communityId,
        sensitivity,
        timestamp: now,
        attachments,
      });
      return { ok: true };
    },
    [state.postTimestamps, state.currentUserId]
  );

  const votePostPoll = useCallback((postId: string, optionId: string) => {
    dispatch({ type: 'VOTE_POST_POLL', postId, optionId });
  }, []);

  const reactToTarget = useCallback(
    (targetType: 'post' | 'discussion', targetId: string, kind: ReactionKind) => {
      dispatch({ type: 'REACT_TO_TARGET', targetType, targetId, kind });
    },
    []
  );

  const reactToPost = useCallback(
    (postId: string, kind: ReactionKind) => {
      reactToTarget('post', postId, kind);
    },
    [reactToTarget]
  );

  const reactToDiscussion = useCallback(
    (discussionId: string, kind: ReactionKind) => {
      reactToTarget('discussion', discussionId, kind);
    },
    [reactToTarget]
  );

  const addComment = useCallback(
    (
      targetId: string,
      targetType: 'post' | 'discussion',
      body: string,
      id?: string
    ): { ok: boolean; errorKey?: 'unsafeContactInfo' | 'commentsRestricted' } => {
      const trimmed = body.trim();
      if (!trimmed) return { ok: false };
      if (!sanitizeUserText(trimmed).safe) {
        return { ok: false, errorKey: 'unsafeContactInfo' };
      }
      if (targetType === 'post') {
        const post = state.posts.find((p) => p.id === targetId);
        const author = post ? state.profiles.find((p) => p.id === post.authorId) : undefined;
        if (author && author.id !== currentUser.id) {
          const decision = evaluateSafetyAccess({
            action: 'comment_post',
            actor: currentUser,
            target: author,
            hasSharedCommunity: hasSharedCommunity(currentUser, author),
            isMutualFriend:
              author.friendIds.includes(currentUser.id) ||
              currentUser.friendIds.includes(author.id),
          });
          if (!decision.allowed) {
            return { ok: false, errorKey: 'commentsRestricted' };
          }
        }
      }
      dispatch({ type: 'ADD_COMMENT', id, targetId, targetType, body: trimmed });
      return { ok: true };
    },
    [state.posts, state.profiles, currentUser]
  );

  // --- UNFILTERED POLLS & DISCUSSIONS ---
  const votePoll = useCallback((pollId: string, optionId: string) => {
    dispatch({ type: 'VOTE_POLL', pollId, optionId });
  }, []);

  const hydrateUnfilteredPolls = useCallback(
    (profileId: string, snapshot: PollsSnapshotResponse) => {
      dispatch({ type: 'HYDRATE_UNFILTERED_POLLS', profileId, snapshot });
    },
    []
  );

  const createDiscussion = useCallback(
    (
      title: string,
      prompt: string,
      sensitivity: SensitivityLevel,
      id?: string,
      category?: DiscussionCategory
    ): { ok: boolean; errorKey?: 'unsafeContactInfo' } => {
      if (!sanitizeUserText(title).safe || !sanitizeUserText(prompt).safe) {
        return { ok: false, errorKey: 'unsafeContactInfo' };
      }
      dispatch({ type: 'CREATE_DISCUSSION', id, title, prompt, category, sensitivity });
      return { ok: true };
    },
    []
  );

  // --- PROFILE & SAFETY ---
  const toggleInterest = useCallback((interestId: string) => {
    dispatch({ type: 'TOGGLE_INTEREST', interestId });
  }, []);

  const updateProfileCustomization = useCallback(
    (profileId: string, draft: ProfileCustomizationDraft) => {
      dispatch({ type: 'UPDATE_PROFILE_CUSTOMIZATION', profileId, draft });
    },
    []
  );

  const hydrateProgressionState = useCallback(
    (
      profileId: string,
      completedQuestIds: string[],
      totalXp: number,
      peerXpByProfileId?: Record<string, number>
    ) => {
      dispatch({
        type: 'HYDRATE_PROGRESSION_STATE',
        profileId,
        completedQuestIds,
        totalXp,
        peerXpByProfileId,
      });
    },
    []
  );

  const updateDmPolicy = useCallback(
    (policy: 'mutuals_only' | 'community_members' | 'nobody') => {
      dispatch({ type: 'UPDATE_DM_POLICY', policy });
    },
    []
  );

  const hydrateSafetyState = useCallback(
    (profileId: string, settings: UserSafetySettings, blockedUserIds?: string[]) => {
      dispatch({
        type: 'HYDRATE_SAFETY_STATE',
        profileId,
        settings,
        blockedUserIds,
      });
    },
    []
  );

  const blockUser = useCallback((targetUserId: string) => {
    dispatch({ type: 'BLOCK_USER', targetUserId });
  }, []);

  const unblockUser = useCallback((targetUserId: string) => {
    dispatch({ type: 'UNBLOCK_USER', targetUserId });
  }, []);

  const submitReport = useCallback(
    (input: {
      id?: string;
      targetId: string;
      targetType: ReportTargetType;
      targetAuthorId: string;
      targetExcerpt: string;
      reason: ReportReason;
      details: string;
    }) => {
      dispatch({ type: 'SUBMIT_REPORT', id: input.id, input });
    },
    []
  );

  // --- ADMIN & MODERATION ---
  const resolveReportHide = useCallback((reportId: string) => {
    dispatch({ type: 'RESOLVE_REPORT_HIDE', reportId });
  }, []);

  const dismissReport = useCallback((reportId: string) => {
    dispatch({ type: 'DISMISS_REPORT', reportId });
  }, []);

  const toggleUserSuspension = useCallback((userId: string) => {
    dispatch({ type: 'TOGGLE_USER_SUSPENSION', userId });
  }, []);

  const restoreContent = useCallback(
    (targetType: 'post' | 'discussion' | 'comment' | 'poll', targetId: string) => {
      dispatch({ type: 'RESTORE_CONTENT', targetType, targetId });
    },
    []
  );

  const toggleArchiveQuest = useCallback((questId: string) => {
    dispatch({ type: 'TOGGLE_ARCHIVE_QUEST', questId });
  }, []);

  const markNotificationsRead = useCallback(() => {
    dispatch({ type: 'MARK_NOTIFICATIONS_READ' });
  }, []);

  const hydrateDbNotifications = useCallback((notifications: ServerNotificationPayload[]) => {
    dispatch({ type: 'HYDRATE_DB_NOTIFICATIONS', notifications });
  }, []);

  // --- DIRECT MESSAGES ---
  const sendDirectMessage = useCallback(
    (
      recipientId: string,
      body: string,
      id?: string,
      attachment?: DirectMessageAttachment,
      replyTo?: DirectMessageReplySnapshot,
      forwardedFrom?: DirectMessageForwardMeta
    ): { ok: boolean; errorKey?: 'unsafeContactInfo' | 'dmNotAllowed' | 'requiredText' } => {
      const trimmed = body.trim().slice(0, MAX_DM_BODY_LENGTH);
      if (!trimmed && !attachment) {
        return { ok: false, errorKey: 'requiredText' };
      }
      if (trimmed && !sanitizeUserText(trimmed).safe) {
        return { ok: false, errorKey: 'unsafeContactInfo' };
      }
      const recipient = state.profiles.find((p) => p.id === recipientId);
      if (
        !recipient ||
        recipient.id === currentUser.id ||
        !canReceiveDirectMessage(
          currentUser,
          recipient,
          hasSharedCommunity(currentUser, recipient)
        )
      ) {
        return { ok: false, errorKey: 'dmNotAllowed' };
      }
      dispatch({
        type: 'SEND_DIRECT_MESSAGE',
        id,
        recipientId,
        body: trimmed,
        attachment,
        replyTo,
        forwardedFrom,
      });
      return { ok: true };
    },
    [state.profiles, currentUser]
  );

  const markDmThreadRead = useCallback((partnerId: string, readAt?: string) => {
    dispatch({ type: 'MARK_DM_THREAD_READ', partnerId, readAt });
  }, []);

  const editDirectMessage = useCallback(
    (
      messageId: string,
      body: string
    ): { ok: boolean; errorKey?: 'unsafeContactInfo' | 'requiredText' } => {
      const target = state.directMessages.find((m) => m.id === messageId);
      if (!target || target.senderId !== currentUser.id || target.status !== 'active') {
        return { ok: false };
      }
      const trimmed = body.trim().slice(0, MAX_DM_BODY_LENGTH);
      if (!trimmed && !target.attachment) {
        return { ok: false, errorKey: 'requiredText' };
      }
      if (trimmed && !sanitizeUserText(trimmed).safe) {
        return { ok: false, errorKey: 'unsafeContactInfo' };
      }
      dispatch({ type: 'EDIT_DIRECT_MESSAGE', messageId, body: trimmed });
      return { ok: true };
    },
    [state.directMessages, currentUser.id]
  );

  const deleteDirectMessage = useCallback((messageId: string) => {
    dispatch({ type: 'DELETE_DIRECT_MESSAGE', messageId });
  }, []);

  const toggleDirectMessageReaction = useCallback((messageId: string, emoji: string) => {
    dispatch({ type: 'TOGGLE_DM_REACTION', messageId, emoji });
  }, []);

  const togglePinDirectMessage = useCallback((messageId: string) => {
    dispatch({ type: 'TOGGLE_PIN_DIRECT_MESSAGE', messageId });
  }, []);

  const upsertDirectMessage = useCallback((message: DirectMessage) => {
    dispatch({ type: 'UPSERT_DIRECT_MESSAGE', message });
  }, []);

  const hydrateMessagesSnapshot = useCallback((actorId: string, messages: DirectMessage[]) => {
    dispatch({ type: 'HYDRATE_MESSAGES_SNAPSHOT', actorId, messages });
  }, []);

  const markDmMessagesDelivered = useCallback((messageIds: string[], deliveredAt: string) => {
    dispatch({ type: 'MARK_DM_MESSAGES_DELIVERED', messageIds, deliveredAt });
  }, []);

  const markDmMessagesReadByIds = useCallback((messageIds: string[], readAt: string) => {
    dispatch({ type: 'MARK_DM_MESSAGES_READ_BY_IDS', messageIds, readAt });
  }, []);

  return {
    state,
    currentUser,
    switchDemoProfile,
    upsertCloudProfile,
    mergeCloudSnapshot,
    registerProfile,
    resetDemoData,
    grantDemoXp,
    joinQuest,
    advanceQuestStep,
    completeQuest,
    hydrateSidequests,
    createQuest,
    toggleCommunityMembership,
    createPost,
    votePostPoll,
    reactToTarget,
    reactToPost,
    addComment,
    votePoll,
    hydrateUnfilteredPolls,
    reactToDiscussion,
    createDiscussion,
    toggleInterest,
    updateProfileCustomization,
    hydrateProgressionState,
    hydrateSafetyState,
    updateDmPolicy,
    blockUser,
    unblockUser,
    submitReport,
    resolveReportHide,
    dismissReport,
    toggleUserSuspension,
    restoreContent,
    toggleArchiveQuest,
    markNotificationsRead,
    hydrateDbNotifications,
    sendDirectMessage,
    markDmThreadRead,
    editDirectMessage,
    deleteDirectMessage,
    toggleDirectMessageReaction,
    togglePinDirectMessage,
    upsertDirectMessage,
    hydrateMessagesSnapshot,
    markDmMessagesDelivered,
    markDmMessagesReadByIds,
  };
}
