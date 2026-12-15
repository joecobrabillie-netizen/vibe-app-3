import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { auth } from '../firebase';
import { TranslationDictionary } from '../i18n/translations';
import { useI18n } from '../i18n/useI18n';
import {
  calculateCappedPostXp,
  DEFAULT_RANK_THRESHOLDS,
  getAgeGroup,
  getDayKey,
  hasSharedCommunity,
  makeDmThreadId,
  makeId,
  normalizeRankThresholds,
  type RankThresholdsMap,
  type RankTier,
} from '../logic/vibeRules';
import { getAttachmentCloudFallbackBody } from '../logic/chatMedia';
import { canForwardMessageToPartner } from '../logic/messages';
import {
  deleteDirectMessageInDbApi,
  editDirectMessageInDbApi,
  fetchMessagesSnapshotFromDb,
  markDmThreadReadInDbApi,
  sendDirectMessageToDb,
  toggleDmPinInDbApi,
  toggleDmReactionInDbApi,
  updateDmThreadSettingsInDbApi,
  uploadDmMediaToServer,
  type UploadedMediaResult,
} from '../services/messagesApi';
import {
  useMessagesRealtime,
  type DmRealtimeStatus,
} from '../hooks/useMessagesRealtime';
import {
  validateProfileCustomizationDraft,
  type ProfileCustomizationDraft,
  type ProfileValidationErrorKey,
} from '../logic/profileCustomization';
import {
  buildCentralizedProgressionView,
  evaluateProgressionBadges,
  type CentralizedProgressionView,
  type CompletedQuestEntry,
  type VibePointHistoryEntry,
  type XpHistoryEntry,
} from '../logic/progression';
import {
  clampSafetySettingsForAge,
  getDefaultSafetySettings,
  type UserSafetySettings,
} from '../logic/safetyPolicy';
import { fetchSavedProfileFromDb, saveProfileToDb } from '../services/profileApi';
import {
  awardStarterBonusToDb,
  fetchProgressionFromDb,
  recordXpEventInDb,
  syncUnlockedBadgesToDb,
  type ProgressionSnapshotResponse,
} from '../services/progressionApi';
import {
  blockUserInDb,
  enforceSafetyPolicyOnServer,
  fetchSafetyFromDb,
  saveSafetySettingsToDb,
  submitSafetyReportToDb,
  unblockUserInDb,
} from '../services/safetyApi';
import {
  castPollVoteInDb,
  createPollInDb,
  fetchUnfilteredPollsFromDb,
  hasServerPollTarget,
} from '../services/pollsApi';
import {
  createDiscussionInDbApi,
  fetchDbNotifications,
  markDbNotificationsRead,
} from '../services/discussionsApi';
import {
  advanceSidequestStepInDbApi,
  completeSidequestInDbApi,
  createCollectiveQuestInDbApi,
  createSidequestInDbApi,
  fetchSidequestsSnapshot,
  inviteCollectiveMembersInDbApi,
  joinCollectiveTeamInDbApi,
  joinSidequestInDbApi,
  postCollectiveMessageInDbApi,
  respondCollectiveInviteInDbApi,
  submitCollectiveContributionInDbApi,
  validateCollectiveQuestInDbApi,
} from '../services/sidequestsApi';
import { syncLeaderboardCommunityMembership } from '../services/leaderboardApi';
import {
  fetchRankThresholdsFromDb,
  RankConfigApiError,
  resetRankThresholdsToDb,
  saveRankThresholdsToDb,
} from '../services/ranksApi';
import {
  validateCreateCollectiveQuestInput,
  type CollectiveProofType,
  type CollectiveTeamInvite,
  type CollectiveTeamSummary,
  type CommunityMemberCandidate,
  type CreateCollectiveQuestErrorKey,
  type CreateCollectiveQuestInput,
} from '../logic/collectiveQuests';
import {
  isQuestExpired,
  validateCreateSidequestInput,
  type CreateSidequestErrorKey,
  type CreateSidequestInput,
  type SidequestsSnapshotResponse,
} from '../logic/sidequests';
import type {
  DiscussionCategoryId,
  ServerNotificationPayload,
} from '../logic/unfilteredDiscussions';
import {
  canUserVoteOnPoll,
  validateCreatePollInput,
  type CreatePollInput,
  type CreatePollValidationErrorKey,
} from '../logic/unfilteredPolls';
import { useVibeStore } from '../services/useVibeStore';
import {
  cloudAdminSetContentStatus,
  cloudAdminSetQuestArchived,
  cloudAdminSetUserSuspended,
  cloudAdminUpdateReportStatus,
  cloudAwardUserXp,
  cloudCreateComment,
  cloudCreateDiscussion,
  cloudCreatePost,
  cloudCreateQuest,
  cloudCreateReport,
  cloudDeleteDirectMessage,
  cloudMarkDirectMessagesRead,
  cloudMarkNotificationsRead,
  cloudSendDirectMessage,
  CloudSyncSnapshot,
  cloudUpdateDiscussionReaction,
  cloudUpdatePostReaction,
  cloudUpdateQuestProgress,
  cloudUpdateUserProfileFields,
  cloudVotePoll,
  cloudVotePostPoll,
  createCloudUserAccount,
  fetchUserProfileIfExists,
  isFirebaseBootstrappedAdmin,
  signInWithGooglePopup,
  signOutFirebase,
  subscribeCloudVibeData,
} from '../services/vibeFirestore';
import {
  DirectMessageAttachment,
  DirectMessageForwardMeta,
  DirectMessageReplySnapshot,
  DmPresenceInfo,
  DmThreadState,
  Locale,
  LocalizedText,
  PillarId,
  PostAttachments,
  Profile,
  QuestStatus,
  ReactionKind,
  ReportReason,
  ReportTargetType,
  SensitivityLevel,
  ThemeMode,
  VibeDemoState,
} from '../types/vibe';

export interface ReportTargetPayload {
  targetId: string;
  targetType: ReportTargetType;
  targetAuthorId: string;
  targetExcerpt: string;
}

export type CreateModalTab = 'post' | 'quest' | 'poll' | 'discussion';

export type AuthStatus = 'welcome' | 'authenticated' | 'guest';

const THEME_STORAGE_KEY = 'vibe_theme';
const AUTH_STORAGE_KEY = 'vibe_auth_status';

function getInitialTheme(): ThemeMode {
  if (typeof window !== 'undefined') {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
  }
  return 'light';
}

function getInitialAuthStatus(): AuthStatus {
  if (typeof window !== 'undefined') {
    const saved = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (saved === 'authenticated' || saved === 'guest') {
      return saved;
    }
  }
  return 'welcome';
}

export interface VibeContextValue {
  state: VibeDemoState;
  currentUser: Profile;
  userQuestProgress: Record<string, QuestStatus>;
  userQuestSteps: Record<string, number>;
  userReactions: Record<string, ReactionKind>;
  userPollVotes: Record<string, string>;
  pendingReportsCount: number;
  unreadDmCount: number;
  completedQuestsCount: number;
  userPostsCount: number;
  xpHistory: XpHistoryEntry[];
  completedQuestsHistory: CompletedQuestEntry[];
  unlockedBadgesMap: Record<string, string>;
  centralizedProgression: CentralizedProgressionView;
  refreshProgression: () => Promise<void>;
  safetySettings: UserSafetySettings;
  safetySaving: boolean;
  safetyReportsCount: number;

  activePillar: PillarId;
  setActivePillar: (pillar: PillarId) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  selectedCommunityId: string;
  setSelectedCommunityId: (communityId: string) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  locale: Locale;
  toggleLocale: () => void;
  t: TranslationDictionary;
  localize: (text: LocalizedText | string) => string;

  createOpen: boolean;
  createInitialTab: CreateModalTab;
  openCreateFor: (tab: CreateModalTab) => void;
  closeCreate: () => void;

  reportTarget: ReportTargetPayload | null;
  setReportTarget: (payload: ReportTargetPayload | null) => void;
  contextDrawerOpen: boolean;
  openContextDrawer: () => void;
  closeContextDrawer: () => void;
  mobileChatOpen: boolean;
  setMobileChatOpen: (open: boolean) => void;
  toastMessage: string | null;
  showToast: (message: string) => void;

  authReady: boolean;
  authStatus: AuthStatus;
  firebaseUser: FirebaseUser | null;
  needsCloudOnboarding: boolean;
  isCloudConnected: boolean;
  signInWithGoogle: () => Promise<{ status: 'signed_in' | 'needs_profile' | 'error'; user?: FirebaseUser; errorCode?: string }>;
  signInWithProfile: (profileId: string) => void;
  registerAccount: (input: {
    displayName: string;
    username: string;
    birthDate: string;
    phoneNumber?: string;
    city: string;
    interests: string[];
  }) => Promise<{ ok: boolean; errorKey?: 'unsafeContactInfo' }>;
  continueAsGuest: () => void;
  signOutToWelcome: () => void;

  switchDemoProfile: (profileId: string) => void;
  resetDemoData: () => void;
  grantDemoXp: (amount: number) => void;
  vibeurCelebrationOpen: boolean;
  dismissVibeurCelebration: () => void;
  joinQuest: (questId: string) => Promise<{ ok: boolean }>;
  advanceQuestStep: (questId: string, delta?: number) => Promise<{ ok: boolean }>;
  completeQuest: (questId: string) => Promise<{ ok: boolean }>;
  createQuest: (input: CreateSidequestInput) => Promise<{ ok: boolean; errorKey?: CreateSidequestErrorKey }>;
  collectiveTeamsByQuestId: Record<string, CollectiveTeamSummary>;
  myPendingInvites: CollectiveTeamInvite[];
  communityDirectory: CommunityMemberCandidate[];
  createCollectiveQuest: (
    input: CreateCollectiveQuestInput
  ) => Promise<{ ok: boolean; questId?: string; errorKey?: CreateCollectiveQuestErrorKey }>;
  joinCollectiveTeam: (questId: string) => Promise<{ ok: boolean }>;
  inviteCollectiveMembers: (questId: string, targetIds: string[]) => Promise<{ ok: boolean }>;
  respondCollectiveInvite: (
    inviteId: string,
    action: 'accept' | 'decline'
  ) => Promise<{ ok: boolean }>;
  submitCollectiveContribution: (input: {
    questId: string;
    proofType: CollectiveProofType;
    proofSummary: string;
    stepsDelta?: number;
  }) => Promise<{ ok: boolean; errorKey?: string }>;
  postCollectiveMessage: (
    questId: string,
    body: string
  ) => Promise<{ ok: boolean; errorKey?: string }>;
  validateCollectiveQuest: (
    questId: string
  ) => Promise<{ ok: boolean; rewardedCount?: number }>;
  toggleCommunityMembership: (communityId: string) => void;
  createPost: (
    body: string,
    communityId: string,
    sensitivity?: SensitivityLevel,
    attachments?: PostAttachments
  ) => { ok: boolean; errorKey?: 'unsafeContactInfo' | 'rateLimitReached' };
  votePostPoll: (postId: string, optionId: string) => void;
  reactToTarget: (
    targetType: 'post' | 'discussion',
    targetId: string,
    kind: ReactionKind
  ) => void;
  reactToPost: (postId: string, kind: ReactionKind) => void;
  addComment: (
    targetId: string,
    targetType: 'post' | 'discussion',
    body: string
  ) => { ok: boolean; errorKey?: 'unsafeContactInfo' | 'commentsRestricted' };
  votePoll: (pollId: string, optionId: string) => Promise<void>;
  createPoll: (input: CreatePollInput) => Promise<{ ok: boolean; errorMessage?: string }>;
  submittingPollId: string | null;
  pollVoteErrors: Record<string, string | null>;
  reactToDiscussion: (discussionId: string, kind: ReactionKind) => void;
  createDiscussion: (
    title: string,
    prompt: string,
    sensitivity: SensitivityLevel,
    category?: DiscussionCategoryId
  ) => Promise<{ ok: boolean; errorKey?: 'unsafeContactInfo' }>;
  discussionsRefreshKey: number;
  triggerDiscussionsRefresh: () => void;
  leaderboardRefreshKey: number;
  triggerLeaderboardRefresh: () => void;
  discoverRefreshKey: number;
  triggerDiscoverRefresh: () => void;
  rankThresholds: RankThresholdsMap;
  saveAdminRankThresholds: (
    thresholds: RankThresholdsMap
  ) => Promise<{ ok: boolean; errorKey?: string; tier?: RankTier; error?: string }>;
  resetAdminRankThresholds: () => Promise<{ ok: boolean; error?: string }>;
  sidequestRanksPageOpen: boolean;
  setSidequestRanksPageOpen: (open: boolean) => void;
  openSidequestRanksPage: () => void;
  hydrateDbNotifications: (notifications: ServerNotificationPayload[]) => void;
  refreshDbNotifications: () => Promise<void>;
  toggleInterest: (interestId: string) => void;
  saveProfileCustomization: (
    draft: ProfileCustomizationDraft
  ) => Promise<{ ok: boolean; errorKey?: ProfileValidationErrorKey; serverError?: string }>;
  updateSafetySettings: (
    patch: Partial<UserSafetySettings>
  ) => Promise<{ ok: boolean; code?: string; error?: string }>;
  updateDmPolicy: (policy: 'mutuals_only' | 'community_members' | 'nobody') => void;
  blockUser: (targetUserId: string) => void;
  unblockUser: (targetUserId: string) => void;
  submitReport: (input: {
    targetId: string;
    targetType: ReportTargetType;
    targetAuthorId: string;
    targetExcerpt: string;
    reason: ReportReason;
    details: string;
  }) => void;
  resolveReportHide: (reportId: string) => void;
  dismissReport: (reportId: string) => void;
  toggleUserSuspension: (userId: string) => void;
  restoreContent: (
    targetType: 'post' | 'discussion' | 'comment' | 'poll',
    targetId: string
  ) => void;
  toggleArchiveQuest: (questId: string) => void;
  markNotificationsRead: () => void;
  dmThreadStates: Record<string, DmThreadState>;
  dmPresenceByUserId: Record<string, DmPresenceInfo>;
  dmTypingByPartnerId: Record<string, boolean>;
  dmRealtimeStatus: DmRealtimeStatus;
  activeDmPartnerId: string | null;
  setActiveDmPartnerId: (partnerId: string | null) => void;
  sendDirectMessage: (
    recipientId: string,
    body: string,
    attachment?: DirectMessageAttachment,
    options?: {
      replyTo?: DirectMessageReplySnapshot;
      forwardedFrom?: DirectMessageForwardMeta;
    }
  ) => { ok: boolean; errorKey?: 'unsafeContactInfo' | 'dmNotAllowed' | 'requiredText' };
  editDirectMessage: (
    messageId: string,
    body: string
  ) => { ok: boolean; errorKey?: 'unsafeContactInfo' | 'requiredText' };
  markDmThreadRead: (partnerId: string) => void;
  deleteDirectMessage: (messageId: string) => void;
  toggleDirectMessageReaction: (messageId: string, emoji: string) => void;
  togglePinDirectMessage: (messageId: string) => void;
  forwardDirectMessage: (
    messageId: string,
    recipientId: string
  ) => { ok: boolean; errorKey?: 'unsafeContactInfo' | 'dmNotAllowed' | 'requiredText' };
  updateDmThreadState: (
    partnerId: string,
    patch: { isPinned?: boolean; isMuted?: boolean; isArchived?: boolean }
  ) => void;
  uploadDmMedia: (input: {
    kind: 'image' | 'video' | 'document' | 'audio';
    blob: Blob;
    fileName: string;
    mimeType: string;
  }) => Promise<{ ok: true; data: UploadedMediaResult } | { ok: false; errorKey?: string }>;
  sendDmTyping: (partnerId: string, isTyping: boolean) => void;
}

const VibeContext = createContext<VibeContextValue | null>(null);

export function VibeProvider({ children }: { children: ReactNode }) {
  const [activePillar, setActivePillar] = useState<PillarId>('vibe');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCommunityId, setSelectedCommunityId] = useState<string>('all');
  const [authStatus, setAuthStatus] = useState<AuthStatus>(getInitialAuthStatus);
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [needsCloudOnboarding, setNeedsCloudOnboarding] = useState(false);
  const [ownCloudBirthDate, setOwnCloudBirthDate] = useState<string | undefined>(undefined);
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [createOpen, setCreateOpen] = useState(false);
  const [createInitialTab, setCreateInitialTab] = useState<CreateModalTab>('post');
  const [reportTarget, setReportTarget] = useState<ReportTargetPayload | null>(null);
  const [contextDrawerOpen, setContextDrawerOpen] = useState(false);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [vibeurCelebrationOpen, setVibeurCelebrationOpen] = useState(false);
  const [xpHistory, setXpHistory] = useState<XpHistoryEntry[]>([]);
  const [vibePoints, setVibePoints] = useState(0);
  const [vibePointsHistory, setVibePointsHistory] = useState<VibePointHistoryEntry[]>([]);
  const [completedQuestsHistory, setCompletedQuestsHistory] = useState<CompletedQuestEntry[]>([]);
  const [unlockedBadgesMap, setUnlockedBadgesMap] = useState<Record<string, string>>({});
  const [serverProgressionMetrics, setServerProgressionMetrics] = useState<{
    profileId: string;
    completedQuestsCount: number;
    postsCount: number;
    joinedCommunitiesCount: number;
  } | null>(null);
  const [safetySaving, setSafetySaving] = useState(false);
  const [safetyReportsCount, setSafetyReportsCount] = useState(0);
  const [submittingPollId, setSubmittingPollId] = useState<string | null>(null);
  const [pollVoteErrors, setPollVoteErrors] = useState<Record<string, string | null>>({});
  const [discussionsRefreshKey, setDiscussionsRefreshKey] = useState(0);
  const [leaderboardRefreshKey, setLeaderboardRefreshKey] = useState(0);
  const [discoverRefreshKey, setDiscoverRefreshKey] = useState(0);
  const [rankThresholds, setRankThresholds] = useState<RankThresholdsMap>(
    () => ({ ...DEFAULT_RANK_THRESHOLDS })
  );
  const [sidequestRanksPageOpen, setSidequestRanksPageOpen] = useState(false);
  const [collectiveTeamsByQuestId, setCollectiveTeamsByQuestId] = useState<
    Record<string, CollectiveTeamSummary>
  >({});
  const [myPendingInvites, setMyPendingInvites] = useState<CollectiveTeamInvite[]>([]);
  const [communityDirectory, setCommunityDirectory] = useState<CommunityMemberCandidate[]>([]);
  const [dmThreadStates, setDmThreadStates] = useState<Record<string, DmThreadState>>({});
  const [dmPresenceByUserId, setDmPresenceByUserId] = useState<Record<string, DmPresenceInfo>>({});
  const [dmTypingByPartnerId, setDmTypingByPartnerId] = useState<Record<string, boolean>>({});
  const [activeDmPartnerId, setActiveDmPartnerId] = useState<string | null>(null);

  const cloudSnapshotRef = useRef<CloudSyncSnapshot | null>(null);
  const dmTypingTimersRef = useRef<Record<string, number>>({});
  const userPostsCountRef = useRef(0);

  const { locale, toggleLocale, t, localize } = useI18n();
  const store = useVibeStore();

  const applyProgressionSnapshot = useCallback(
    (profileId: string, snap: ProgressionSnapshotResponse) => {
      setXpHistory(snap.xpHistory);
      setVibePoints(snap.vibePoints);
      setVibePointsHistory(snap.vibePointsHistory);
      setCompletedQuestsHistory(snap.completedQuests);
      setServerProgressionMetrics({
        profileId,
        completedQuestsCount: snap.completedQuestsCount,
        postsCount: snap.postsCount,
        joinedCommunitiesCount: snap.joinedCommunitiesCount,
      });
      const badgeMap: Record<string, string> = {};
      for (const b of snap.unlockedBadges) {
        badgeMap[b.badgeId] = b.unlockedAt;
      }
      setUnlockedBadgesMap(badgeMap);
      setRankThresholds(normalizeRankThresholds(snap.rankThresholds));
      store.hydrateProgressionState(
        profileId,
        snap.completedQuests.map((q) => q.questId),
        snap.totalXp,
        snap.peerXpByProfileId
      );
    },
    [store]
  );

  const refreshProgression = useCallback(async () => {
    if (!authReady || authStatus === 'welcome') return;
    const isAuthed = Boolean(firebaseUser && !needsCloudOnboarding);
    const activeProfileId = isAuthed && firebaseUser ? firebaseUser.uid : store.currentUser.id;
    const snap = await fetchProgressionFromDb(
      activeProfileId,
      isAuthed,
      userPostsCountRef.current
    );
    if (snap) {
      applyProgressionSnapshot(activeProfileId, snap);
    }
  }, [
    authReady,
    authStatus,
    firebaseUser,
    needsCloudOnboarding,
    store.currentUser.id,
    applyProgressionSnapshot,
  ]);

  const isCloudConnected = Boolean(firebaseUser && !needsCloudOnboarding);

  // Hydrate admin-configured SIDEQUEST rank thresholds from Cloud SQL
  useEffect(() => {
    let cancelled = false;
    void fetchRankThresholdsFromDb().then((config) => {
      if (!cancelled) {
        setRankThresholds(normalizeRankThresholds(config.thresholds));
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Firebase Auth Readiness Gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setNeedsCloudOnboarding(false);
        setOwnCloudBirthDate(undefined);
        cloudSnapshotRef.current = null;
        setAuthReady(true);
        return;
      }

      try {
        const lookup = await fetchUserProfileIfExists(user.uid);
        if (lookup.exists && lookup.profile) {
          setOwnCloudBirthDate(lookup.profile.birthDate);
          store.upsertCloudProfile(lookup.profile);
          setNeedsCloudOnboarding(false);
          setAuthStatus('authenticated');
        } else {
          setNeedsCloudOnboarding(true);
          setAuthStatus('welcome');
        }
      } catch (err) {
        console.error('Auth profile check failed:', err);
      } finally {
        setAuthReady(true);
      }
    });

    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Live Firestore Subscription (strictly gated on authReady & signed-in user)
  useEffect(() => {
    if (!authReady || !firebaseUser || needsCloudOnboarding) return;
    const isAdminUser =
      isFirebaseBootstrappedAdmin(firebaseUser) ||
      store.currentUser.role === 'admin';

    const unsubscribe = subscribeCloudVibeData(
      firebaseUser.uid,
      isAdminUser,
      ownCloudBirthDate,
      (snapshot) => {
        cloudSnapshotRef.current = snapshot;
        store.mergeCloudSnapshot(firebaseUser.uid, snapshot);
      }
    );

    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, firebaseUser?.uid, needsCloudOnboarding, ownCloudBirthDate]);

  // Hydrate customized profile from PostgreSQL on login, reconnection, or demo profile switch
  useEffect(() => {
    if (!authReady || authStatus === 'welcome') return;
    const activeProfileId = firebaseUser && !needsCloudOnboarding ? firebaseUser.uid : store.currentUser.id;
    let cancelled = false;

    void fetchSavedProfileFromDb(activeProfileId, Boolean(firebaseUser && !needsCloudOnboarding)).then(
      (saved) => {
        if (cancelled || !saved) return;
        store.updateProfileCustomization(activeProfileId, {
          username: saved.username,
          displayName: saved.displayName,
          bio: saved.bio,
          avatarUrl: saved.avatarUrl,
          bannerUrl: saved.bannerUrl,
          bannerPreset: saved.bannerPreset,
          locationLabel: saved.locationLabel,
          interestTags: saved.interestTags,
        });
      }
    );

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, authStatus, firebaseUser?.uid, needsCloudOnboarding, store.currentUser.id]);

  // Hydrate real XP history, Points VIBE, completed quests history, and unlocked badges from PostgreSQL
  useEffect(() => {
    if (!authReady || authStatus === 'welcome') return;
    const isAuthed = Boolean(firebaseUser && !needsCloudOnboarding);
    const activeProfileId = isAuthed && firebaseUser ? firebaseUser.uid : store.currentUser.id;
    let cancelled = false;
    const activePostsCount = store.state.posts.filter(
      (p) => p.authorId === activeProfileId && p.status === 'active'
    ).length;

    void fetchProgressionFromDb(activeProfileId, isAuthed, activePostsCount).then((snap) => {
      if (cancelled || !snap) return;
      applyProgressionSnapshot(activeProfileId, snap);
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, authStatus, firebaseUser?.uid, needsCloudOnboarding, store.currentUser.id]);

  // Hydrate SIDEQUEST missions & per-user step progression from PostgreSQL
  useEffect(() => {
    if (!authReady || authStatus === 'welcome') return;
    const isGuest = authStatus === 'guest';
    const activeFirebaseUser = !isGuest && firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
    const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : store.currentUser.id;
    let cancelled = false;

    const refreshSidequests = async () => {
      const snap = await fetchSidequestsSnapshot({
        firebaseUser: activeFirebaseUser,
        profileId: activeProfileId,
        isGuest,
      });
      if (cancelled || !snap) return;
      store.hydrateSidequests(activeProfileId, snap);
      setCollectiveTeamsByQuestId(snap.collectiveTeamsByQuestId ?? {});
      setMyPendingInvites(snap.myPendingInvites ?? []);
      setCommunityDirectory(snap.communityDirectory ?? []);
    };

    void refreshSidequests();

    const handleFocus = () => {
      if (activePillar === 'sidequest') {
        void refreshSidequests();
      }
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      cancelled = true;
      window.removeEventListener('focus', handleFocus);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, authStatus, firebaseUser?.uid, needsCloudOnboarding, store.currentUser.id, activePillar]);

  // Hydrate server-enforced safety settings & blocked users from PostgreSQL
  useEffect(() => {
    if (!authReady || authStatus === 'welcome') return;
    const activeFirebaseUser = firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
    const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : store.currentUser.id;
    let cancelled = false;

    void fetchSafetyFromDb(activeFirebaseUser, activeProfileId).then((snap) => {
      if (cancelled || !snap) return;
      store.hydrateSafetyState(activeProfileId, snap.settings, snap.blockedUserIds);
      setSafetyReportsCount(snap.reportsCount);
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, authStatus, firebaseUser?.uid, needsCloudOnboarding, store.currentUser.id]);

  // Hydrate UNFILTERED polls & per-user votes from PostgreSQL and refresh periodically for multi-user updates
  useEffect(() => {
    if (!authReady || authStatus === 'welcome') return;
    const isGuest = authStatus === 'guest';
    const activeFirebaseUser = !isGuest && firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
    const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : store.currentUser.id;
    let cancelled = false;

    const refreshPolls = async () => {
      const snap = await fetchUnfilteredPollsFromDb(activeFirebaseUser, activeProfileId, isGuest);
      if (cancelled || !snap) return;
      store.hydrateUnfilteredPolls(activeProfileId, snap);
    };

    void refreshPolls();

    const handleFocus = () => {
      void refreshPolls();
    };
    window.addEventListener('focus', handleFocus);

    const intervalId =
      activePillar === 'unfiltered'
        ? window.setInterval(() => {
            if (document.visibilityState === 'visible') {
              void refreshPolls();
            }
          }, 5000)
        : undefined;

    return () => {
      cancelled = true;
      window.removeEventListener('focus', handleFocus);
      if (intervalId !== undefined) {
        window.clearInterval(intervalId);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, authStatus, firebaseUser?.uid, needsCloudOnboarding, store.currentUser.id, activePillar]);

  // Hydrate persisted reply notifications from PostgreSQL across all tabs & profile switches
  useEffect(() => {
    if (!authReady || authStatus === 'welcome') return;
    const isGuest = authStatus === 'guest';
    const activeFirebaseUser = !isGuest && firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
    const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : store.currentUser.id;
    let cancelled = false;

    const refreshNotifications = async () => {
      const notifs = await fetchDbNotifications({
        firebaseUser: activeFirebaseUser,
        profileId: activeProfileId,
        isGuest,
      });
      if (cancelled) return;
      store.hydrateDbNotifications(notifs);
    };

    void refreshNotifications();
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshNotifications();
      }
    }, 10000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, authStatus, firebaseUser?.uid, needsCloudOnboarding, store.currentUser.id]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  useEffect(() => {
    if (authStatus === 'welcome') {
      window.localStorage.removeItem(AUTH_STORAGE_KEY);
    } else {
      window.localStorage.setItem(AUTH_STORAGE_KEY, authStatus);
    }
  }, [authStatus]);

  useEffect(() => {
    if (activePillar !== 'messages') {
      setMobileChatOpen(false);
    }
  }, [activePillar]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const openCreateFor = useCallback((tab: CreateModalTab) => {
    setCreateInitialTab(tab);
    setCreateOpen(true);
  }, []);

  const closeCreate = useCallback(() => {
    setCreateOpen(false);
  }, []);

  const openContextDrawer = useCallback(() => {
    setContextDrawerOpen(true);
  }, []);

  const closeContextDrawer = useCallback(() => {
    setContextDrawerOpen(false);
  }, []);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  const triggerDiscussionsRefresh = useCallback(() => {
    setDiscussionsRefreshKey((k) => k + 1);
  }, []);

  const triggerLeaderboardRefresh = useCallback(() => {
    setLeaderboardRefreshKey((k) => k + 1);
  }, []);

  const triggerDiscoverRefresh = useCallback(() => {
    setDiscoverRefreshKey((k) => k + 1);
  }, []);

  const openSidequestRanksPage = useCallback(() => {
    setActivePillar('sidequest');
    setSidequestRanksPageOpen(true);
  }, []);

  const saveAdminRankThresholds = useCallback(
    async (
      thresholds: RankThresholdsMap
    ): Promise<{ ok: boolean; errorKey?: string; tier?: RankTier; error?: string }> => {
      try {
        const saved = await saveRankThresholdsToDb({
          firebaseUser: !needsCloudOnboarding ? firebaseUser : null,
          profileId: store.currentUser.id,
          thresholds,
        });
        setRankThresholds(saved.thresholds);
        triggerLeaderboardRefresh();
        setToastMessage(t.admin.ranksConfig.savedToast);
        return { ok: true };
      } catch (err) {
        if (err instanceof RankConfigApiError) {
          return {
            ok: false,
            errorKey: err.errorKey,
            tier: err.tier,
            error: err.status === 403 ? t.admin.ranksConfig.forbiddenError : err.message,
          };
        }
        return { ok: false, error: t.admin.ranksConfig.saveError };
      }
    },
    [
      firebaseUser,
      needsCloudOnboarding,
      store.currentUser.id,
      triggerLeaderboardRefresh,
      t.admin.ranksConfig.savedToast,
      t.admin.ranksConfig.forbiddenError,
      t.admin.ranksConfig.saveError,
    ]
  );

  const resetAdminRankThresholds = useCallback(async (): Promise<{
    ok: boolean;
    error?: string;
  }> => {
    try {
      const reset = await resetRankThresholdsToDb({
        firebaseUser: !needsCloudOnboarding ? firebaseUser : null,
        profileId: store.currentUser.id,
      });
      setRankThresholds(reset.thresholds);
      triggerLeaderboardRefresh();
      setToastMessage(t.admin.ranksConfig.resetToast);
      return { ok: true };
    } catch (err) {
      if (err instanceof RankConfigApiError && err.status === 403) {
        return { ok: false, error: t.admin.ranksConfig.forbiddenError };
      }
      return { ok: false, error: t.admin.ranksConfig.saveError };
    }
  }, [
    firebaseUser,
    needsCloudOnboarding,
    store.currentUser.id,
    triggerLeaderboardRefresh,
    t.admin.ranksConfig.resetToast,
    t.admin.ranksConfig.forbiddenError,
    t.admin.ranksConfig.saveError,
  ]);

  const prevUserXpRef = useRef<{ id: string; xp: number }>({
    id: store.currentUser.id,
    xp: store.currentUser.xp,
  });

  useEffect(() => {
    const prev = prevUserXpRef.current;
    if (
      prev.id === store.currentUser.id &&
      prev.xp < rankThresholds.vibeur &&
      store.currentUser.xp >= rankThresholds.vibeur
    ) {
      setVibeurCelebrationOpen(true);
    }
    prevUserXpRef.current = { id: store.currentUser.id, xp: store.currentUser.xp };
  }, [store.currentUser.id, store.currentUser.xp, rankThresholds.vibeur]);

  const dismissVibeurCelebration = useCallback(() => {
    setVibeurCelebrationOpen(false);
  }, []);

  const grantDemoXp = useCallback(
    (amount: number) => {
      store.grantDemoXp(amount);
      if (firebaseUser && !needsCloudOnboarding) {
        void cloudAwardUserXp(firebaseUser.uid, store.currentUser.xp + amount);
      }
    },
    [store, firebaseUser, needsCloudOnboarding]
  );

  const signInWithGoogle = useCallback(async () => {
    try {
      const user = await signInWithGooglePopup();
      setFirebaseUser(user);
      const lookup = await fetchUserProfileIfExists(user.uid);
      if (lookup.exists && lookup.profile) {
        setOwnCloudBirthDate(lookup.profile.birthDate);
        store.upsertCloudProfile(lookup.profile);
        setNeedsCloudOnboarding(false);
        setAuthStatus('authenticated');
        setActivePillar('vibe');
        setToastMessage(t.auth.welcomeToast);
        return { status: 'signed_in' as const, user };
      }
      setNeedsCloudOnboarding(true);
      return { status: 'needs_profile' as const, user };
    } catch (error) {
      const code =
        error && typeof error === 'object' && 'code' in error
          ? String((error as { code: unknown }).code)
          : undefined;
      return { status: 'error' as const, errorCode: code };
    }
  }, [store, t.auth.welcomeToast]);

  const signInWithProfile = useCallback(
    (profileId: string) => {
      store.switchDemoProfile(profileId);
      setAuthStatus('authenticated');
      setActivePillar('vibe');
      setToastMessage(t.auth.welcomeToast);
    },
    [store, t.auth.welcomeToast]
  );

  const registerAccount = useCallback(
    async (input: {
      displayName: string;
      username: string;
      birthDate: string;
      phoneNumber?: string;
      city: string;
      interests: string[];
    }): Promise<{ ok: boolean; errorKey?: 'unsafeContactInfo' }> => {
      if (firebaseUser) {
        const isMinor = getAgeGroup(input.birthDate).ageGroup === '15-17';
        const starterCommunities = store.state.communities
          .filter((c) => (isMinor ? c.isMinorSafe : true))
          .slice(0, 2)
          .map((c) => c.id);

        const cloudProfile = await createCloudUserAccount(firebaseUser, {
          displayName: input.displayName,
          username: input.username,
          birthDate: input.birthDate,
          phoneNumber: input.phoneNumber || '00000000',
          city: input.city,
          interests: input.interests,
          starterCommunities,
        });

        setOwnCloudBirthDate(input.birthDate);
        store.upsertCloudProfile(cloudProfile);
        setNeedsCloudOnboarding(false);
        setAuthStatus('authenticated');
        setActivePillar('vibe');
        setToastMessage(t.auth.welcomeToast);
        void awardStarterBonusToDb(true).then((starterSnap) => {
          if (starterSnap) {
            applyProgressionSnapshot(cloudProfile.id, starterSnap);
          }
        });
        return { ok: true };
      }

      const res = store.registerProfile(input);
      if (res.ok) {
        setAuthStatus('authenticated');
        setActivePillar('vibe');
        setToastMessage(t.auth.welcomeToast);
      }
      return res;
    },
    [firebaseUser, store, t.auth.welcomeToast, applyProgressionSnapshot]
  );

  const continueAsGuest = useCallback(() => {
    setAuthStatus('guest');
    setActivePillar('vibe');
    setToastMessage(t.auth.guestToast);
  }, [t.auth.guestToast]);

  const signOutToWelcome = useCallback(() => {
    void signOutFirebase();
    setContextDrawerOpen(false);
    setNeedsCloudOnboarding(false);
    setAuthStatus('welcome');
  }, []);

  // --- Cloud-Synced Mutations ---
  const createPost = useCallback(
    (
      body: string,
      communityId: string,
      sensitivity: SensitivityLevel = 'standard',
      attachments?: PostAttachments
    ): { ok: boolean; errorKey?: 'unsafeContactInfo' | 'rateLimitReached' } => {
      const postId = makeId('post');
      const res = store.createPost(body, communityId, sensitivity, postId, attachments);
      if (res.ok) {
        const dayKey = getDayKey(Date.now());
        const { awardedXp } = calculateCappedPostXp(
          store.state.dailyPostXp[store.currentUser.id],
          dayKey
        );
        const isAuthed = Boolean(firebaseUser && !needsCloudOnboarding);
        const targetId = isAuthed && firebaseUser ? firebaseUser.uid : store.currentUser.id;

        if (awardedXp > 0) {
          const community = store.state.communities.find((c) => c.id === communityId);
          const commFr = community ? community.name.fr : 'VIBE';
          const commEn = community ? community.name.en : 'VIBE';
          const nowIso = new Date().toISOString();
          const labelFr = `Publication dans ${commFr}`;
          const labelEn = `Published post in ${commEn}`;

          setXpHistory((prev) => [
            {
              id: `local_post_${postId}`,
              actionType: 'post_published',
              sourceId: postId,
              labelFr,
              labelEn,
              xpAmount: awardedXp,
              createdAt: nowIso,
            },
            ...prev.filter((e) => !(e.actionType === 'post_published' && e.sourceId === postId)),
          ]);

          void recordXpEventInDb(
            targetId,
            {
              actionType: 'post_published',
              sourceId: postId,
              labelFr,
              labelEn,
              xpAmount: awardedXp,
            },
            isAuthed
          ).then((snap) => {
            if (snap) {
              applyProgressionSnapshot(targetId, snap);
            }
          });
        }

        if (isAuthed && firebaseUser) {
          const isMinor = getAgeGroup(store.currentUser.birthDate).ageGroup === '15-17';
          const effectiveSens: SensitivityLevel = isMinor ? 'standard' : sensitivity;
          void cloudCreatePost(firebaseUser.uid, postId, communityId, body, effectiveSens, attachments);
          if (awardedXp > 0) {
            void cloudAwardUserXp(firebaseUser.uid, store.currentUser.xp + awardedXp);
          }
        }
      }
      return res;
    },
    [store, firebaseUser, needsCloudOnboarding, applyProgressionSnapshot]
  );

  const votePostPoll = useCallback(
    (postId: string, optionId: string) => {
      const post = store.state.posts.find((p) => p.id === postId);
      const prevVote = store.state.pollVotes[store.currentUser.id]?.[postId] ?? null;
      store.votePostPoll(postId, optionId);
      if (
        post?.pollOptions &&
        post.pollOptions.length === 2 &&
        prevVote !== optionId &&
        firebaseUser &&
        !needsCloudOnboarding
      ) {
        const nextVotes = post.pollOptions.map((opt) => {
          if (opt.id === optionId) return opt.votes + 1;
          if (prevVote && opt.id === prevVote) return Math.max(0, opt.votes - 1);
          return opt.votes;
        });
        const inCloud = Boolean(cloudSnapshotRef.current?.cloudPostIds.has(postId));
        void cloudVotePostPoll(postId, nextVotes[0], nextVotes[1], inCloud);
      }
    },
    [store, firebaseUser, needsCloudOnboarding]
  );

  const addComment = useCallback(
    (
      targetId: string,
      targetType: 'post' | 'discussion',
      body: string
    ): { ok: boolean; errorKey?: 'unsafeContactInfo' | 'commentsRestricted' } => {
      const commentId = makeId('comm');
      const res = store.addComment(targetId, targetType, body, commentId);
      if (res.ok && firebaseUser && !needsCloudOnboarding) {
        if (targetType === 'post') {
          const post = store.state.posts.find((p) => p.id === targetId);
          const author = post ? store.state.profiles.find((p) => p.id === post.authorId) : undefined;
          if (author && author.id !== store.currentUser.id) {
            void enforceSafetyPolicyOnServer({
              action: 'comment_post',
              actorId: firebaseUser.uid,
              targetId: author.id,
              hasSharedCommunity: hasSharedCommunity(store.currentUser, author),
              isMutualFriend:
                author.friendIds.includes(store.currentUser.id) ||
                store.currentUser.friendIds.includes(author.id),
              firebaseUser,
            }).then((decision) => {
              if (decision.allowed) {
                void cloudCreateComment(firebaseUser.uid, commentId, targetId, targetType, body);
              }
            });
            return res;
          }
        }
        void cloudCreateComment(firebaseUser.uid, commentId, targetId, targetType, body);
      }
      return res;
    },
    [store, firebaseUser, needsCloudOnboarding]
  );

  const reactToTarget = useCallback(
    (targetType: 'post' | 'discussion', targetId: string, kind: ReactionKind) => {
      const uid = store.currentUser.id;
      const prevReaction = store.state.reactions[uid]?.[targetId] ?? null;
      const nextKind = prevReaction === kind ? null : kind;

      if (targetType === 'post') {
        const post = store.state.posts.find((p) => p.id === targetId);
        if (post && firebaseUser && !needsCloudOnboarding) {
          const nextCounts = { ...post.reactions };
          if (prevReaction === kind) {
            nextCounts[kind] = Math.max(0, nextCounts[kind] - 1);
          } else {
            if (prevReaction) nextCounts[prevReaction] = Math.max(0, nextCounts[prevReaction] - 1);
            nextCounts[kind] += 1;
          }
          const inCloud = Boolean(cloudSnapshotRef.current?.cloudPostIds.has(targetId));
          void cloudUpdatePostReaction(firebaseUser.uid, targetId, nextCounts, nextKind, inCloud);
        }
      } else {
        const disc = store.state.discussions.find((d) => d.id === targetId);
        if (disc && firebaseUser && !needsCloudOnboarding) {
          const nextCounts = { ...disc.reactions };
          if (prevReaction === kind) {
            nextCounts[kind] = Math.max(0, nextCounts[kind] - 1);
          } else {
            if (prevReaction) nextCounts[prevReaction] = Math.max(0, nextCounts[prevReaction] - 1);
            nextCounts[kind] += 1;
          }
          const inCloud = Boolean(cloudSnapshotRef.current?.cloudDiscussionIds.has(targetId));
          void cloudUpdateDiscussionReaction(targetId, nextCounts, inCloud);
        }
      }

      store.reactToTarget(targetType, targetId, kind);
    },
    [store, firebaseUser, needsCloudOnboarding]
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

  const completingQuestIdsRef = useRef<Set<string>>(new Set());

  const createQuest = useCallback(
    async (
      input: CreateSidequestInput
    ): Promise<{ ok: boolean; errorKey?: CreateSidequestErrorKey }> => {
      const validation = validateCreateSidequestInput(input);
      if (!validation.ok) {
        return { ok: false, errorKey: validation.errorKey };
      }

      const isGuest = authStatus === 'guest';
      const activeFirebaseUser = !isGuest && firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
      const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : store.currentUser.id;

      if (!isGuest) {
        const res = await createSidequestInDbApi({
          firebaseUser: activeFirebaseUser,
          profileId: activeProfileId,
          input,
        });
        if (res.ok && res.snapshot) {
          store.hydrateSidequests(activeProfileId, res.snapshot);
          if (activeFirebaseUser && res.questId) {
            void cloudCreateQuest(activeFirebaseUser.uid, res.questId, {
              title: validation.sanitized.title,
              description: validation.sanitized.description,
              scope: validation.sanitized.scope,
              difficulty: validation.sanitized.difficulty,
              category: validation.sanitized.category,
              xpReward: validation.sanitized.xpReward,
            });
            void cloudUpdateQuestProgress(activeFirebaseUser.uid, res.questId, 'joined', false);
          }
          return { ok: true };
        }
      }

      const questId = makeId('quest');
      store.createQuest({
        id: questId,
        title: validation.sanitized.title,
        description: validation.sanitized.description,
        detailedDescription: validation.sanitized.detailedDescription,
        scope: validation.sanitized.scope,
        difficulty: validation.sanitized.difficulty,
        category: validation.sanitized.category,
        durationLabel: validation.sanitized.durationLabel,
        expiresAt: validation.sanitized.expiresAt,
        objectiveLabel: validation.sanitized.objectiveLabel,
        targetSteps: validation.sanitized.targetSteps,
        conditions: validation.sanitized.conditions,
      });
      if (activeFirebaseUser) {
        void cloudCreateQuest(activeFirebaseUser.uid, questId, {
          title: validation.sanitized.title,
          description: validation.sanitized.description,
          scope: validation.sanitized.scope,
          difficulty: validation.sanitized.difficulty,
          category: validation.sanitized.category,
          xpReward: validation.sanitized.xpReward,
        });
        void cloudUpdateQuestProgress(activeFirebaseUser.uid, questId, 'joined', false);
      }
      return { ok: true };
    },
    [store, authStatus, firebaseUser, needsCloudOnboarding]
  );

  const applySidequestsSnapshot = useCallback(
    (profileId: string, snap: SidequestsSnapshotResponse) => {
      store.hydrateSidequests(profileId, snap);
      if (snap.collectiveTeamsByQuestId !== undefined) {
        setCollectiveTeamsByQuestId(snap.collectiveTeamsByQuestId);
      }
      if (snap.myPendingInvites !== undefined) {
        setMyPendingInvites(snap.myPendingInvites);
      }
      if (snap.communityDirectory !== undefined) {
        setCommunityDirectory(snap.communityDirectory);
      }
    },
    [store]
  );

  const validatingCollectiveIdsRef = useRef<Set<string>>(new Set());

  const createCollectiveQuest = useCallback(
    async (
      input: CreateCollectiveQuestInput
    ): Promise<{ ok: boolean; questId?: string; errorKey?: CreateCollectiveQuestErrorKey }> => {
      const check = validateCreateCollectiveQuestInput(input);
      if (!check.ok) {
        return { ok: false, errorKey: check.errorKey };
      }
      if (authStatus === 'guest') {
        showToast(t.unfiltered.signInToInteract);
        return { ok: false };
      }
      const activeFirebaseUser = firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
      const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : store.currentUser.id;
      const res = await createCollectiveQuestInDbApi({
        firebaseUser: activeFirebaseUser,
        profileId: activeProfileId,
        input,
      });
      if (!res.ok || !res.snapshot) {
        return {
          ok: false,
          errorKey: (res.error as CreateCollectiveQuestErrorKey | undefined) ?? undefined,
        };
      }
      applySidequestsSnapshot(activeProfileId, res.snapshot);
      return { ok: true, questId: res.questId };
    },
    [authStatus, firebaseUser, needsCloudOnboarding, store.currentUser.id, applySidequestsSnapshot, showToast, t.unfiltered.signInToInteract]
  );

  const joinCollectiveTeam = useCallback(
    async (questId: string): Promise<{ ok: boolean }> => {
      if (authStatus === 'guest') {
        showToast(t.unfiltered.signInToInteract);
        return { ok: false };
      }
      const activeFirebaseUser = firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
      const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : store.currentUser.id;
      const res = await joinCollectiveTeamInDbApi({
        firebaseUser: activeFirebaseUser,
        profileId: activeProfileId,
        questId,
      });
      if (!res.ok) {
        if (res.error === 'team_full') {
          showToast(t.sidequest.collective.teamFullError);
        } else if (res.error === 'quest_expired') {
          showToast(t.sidequest.expiredHint);
        } else if (res.error === 'rewards_already_distributed') {
          showToast(t.sidequest.collective.rewardsAlreadyLocked);
        }
        return { ok: false };
      }
      if (res.snapshot) {
        applySidequestsSnapshot(activeProfileId, res.snapshot);
      }
      showToast(t.sidequest.collective.teamJoinedToast);
      return { ok: true };
    },
    [authStatus, firebaseUser, needsCloudOnboarding, store.currentUser.id, applySidequestsSnapshot, showToast, t.unfiltered.signInToInteract, t.sidequest]
  );

  const inviteCollectiveMembers = useCallback(
    async (questId: string, targetIds: string[]): Promise<{ ok: boolean }> => {
      if (authStatus === 'guest') {
        showToast(t.unfiltered.signInToInteract);
        return { ok: false };
      }
      const activeFirebaseUser = firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
      const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : store.currentUser.id;
      const res = await inviteCollectiveMembersInDbApi({
        firebaseUser: activeFirebaseUser,
        profileId: activeProfileId,
        questId,
        targetIds,
      });
      if (!res.ok) {
        return { ok: false };
      }
      if (res.snapshot) {
        applySidequestsSnapshot(activeProfileId, res.snapshot);
      }
      showToast(t.sidequest.collective.inviteSentToast);
      return { ok: true };
    },
    [authStatus, firebaseUser, needsCloudOnboarding, store.currentUser.id, applySidequestsSnapshot, showToast, t.unfiltered.signInToInteract, t.sidequest.collective.inviteSentToast]
  );

  const respondCollectiveInvite = useCallback(
    async (inviteId: string, action: 'accept' | 'decline'): Promise<{ ok: boolean }> => {
      if (authStatus === 'guest') {
        showToast(t.unfiltered.signInToInteract);
        return { ok: false };
      }
      const activeFirebaseUser = firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
      const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : store.currentUser.id;
      const res = await respondCollectiveInviteInDbApi({
        firebaseUser: activeFirebaseUser,
        profileId: activeProfileId,
        inviteId,
        action,
      });
      if (!res.ok) {
        if (res.error === 'team_full') {
          showToast(t.sidequest.collective.teamFullError);
        }
        return { ok: false };
      }
      if (res.snapshot) {
        applySidequestsSnapshot(activeProfileId, res.snapshot);
      }
      showToast(
        action === 'accept'
          ? t.sidequest.collective.inviteAcceptedToast
          : t.sidequest.collective.inviteDeclinedToast
      );
      return { ok: true };
    },
    [authStatus, firebaseUser, needsCloudOnboarding, store.currentUser.id, applySidequestsSnapshot, showToast, t.unfiltered.signInToInteract, t.sidequest.collective]
  );

  const submitCollectiveContribution = useCallback(
    async (input: {
      questId: string;
      proofType: CollectiveProofType;
      proofSummary: string;
      stepsDelta?: number;
    }): Promise<{ ok: boolean; errorKey?: string }> => {
      if (authStatus === 'guest') {
        showToast(t.unfiltered.signInToInteract);
        return { ok: false };
      }
      const activeFirebaseUser = firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
      const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : store.currentUser.id;
      const res = await submitCollectiveContributionInDbApi({
        firebaseUser: activeFirebaseUser,
        profileId: activeProfileId,
        questId: input.questId,
        proofType: input.proofType,
        proofSummary: input.proofSummary,
        stepsDelta: input.stepsDelta ?? 1,
      });
      if (!res.ok) {
        return { ok: false, errorKey: res.error };
      }
      if (res.snapshot) {
        applySidequestsSnapshot(activeProfileId, res.snapshot);
      }
      showToast(t.sidequest.collective.contributionAddedToast);
      return { ok: true };
    },
    [authStatus, firebaseUser, needsCloudOnboarding, store.currentUser.id, applySidequestsSnapshot, showToast, t.unfiltered.signInToInteract, t.sidequest.collective.contributionAddedToast]
  );

  const postCollectiveMessage = useCallback(
    async (questId: string, body: string): Promise<{ ok: boolean; errorKey?: string }> => {
      if (authStatus === 'guest') {
        showToast(t.unfiltered.signInToInteract);
        return { ok: false };
      }
      const activeFirebaseUser = firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
      const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : store.currentUser.id;
      const res = await postCollectiveMessageInDbApi({
        firebaseUser: activeFirebaseUser,
        profileId: activeProfileId,
        questId,
        body,
      });
      if (!res.ok) {
        return { ok: false, errorKey: res.error };
      }
      if (res.snapshot) {
        applySidequestsSnapshot(activeProfileId, res.snapshot);
      }
      return { ok: true };
    },
    [authStatus, firebaseUser, needsCloudOnboarding, store.currentUser.id, applySidequestsSnapshot, showToast, t.unfiltered.signInToInteract]
  );

  const validateCollectiveQuest = useCallback(
    async (questId: string): Promise<{ ok: boolean; rewardedCount?: number }> => {
      if (validatingCollectiveIdsRef.current.has(questId)) {
        return { ok: false };
      }
      if (authStatus === 'guest') {
        showToast(t.unfiltered.signInToInteract);
        return { ok: false };
      }
      const quest = store.state.quests.find((q) => q.id === questId);
      validatingCollectiveIdsRef.current.add(questId);
      try {
        const activeFirebaseUser = firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
        const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : store.currentUser.id;
        const res = await validateCollectiveQuestInDbApi({
          firebaseUser: activeFirebaseUser,
          profileId: activeProfileId,
          questId,
        });
        if (!res.ok) {
          if (res.error === 'rewards_already_distributed') {
            showToast(t.sidequest.collective.rewardsAlreadyLocked);
          } else if (res.error === 'objective_incomplete') {
            showToast(t.sidequest.collective.objectiveIncompleteLock);
          } else if (res.error === 'no_verified_contributions') {
            showToast(t.sidequest.collective.noVerifiedContributorsLock);
          } else if (res.error === 'quest_expired') {
            showToast(t.sidequest.expiredHint);
          }
          const fresh = await fetchSidequestsSnapshot({
            firebaseUser: activeFirebaseUser,
            profileId: activeProfileId,
            isGuest: false,
          });
          if (fresh) {
            applySidequestsSnapshot(activeProfileId, fresh);
          }
          return { ok: false };
        }

        if (res.snapshot) {
          applySidequestsSnapshot(activeProfileId, res.snapshot);
        }
        if (res.progression) {
          applyProgressionSnapshot(activeProfileId, res.progression);
          if (activeFirebaseUser && quest) {
            void cloudAwardUserXp(activeFirebaseUser.uid, res.progression.totalXp);
          }
        }
        triggerLeaderboardRefresh();
        showToast(t.sidequest.collective.rewardsDistributedToast);
        return { ok: true, rewardedCount: res.rewardedCount };
      } finally {
        validatingCollectiveIdsRef.current.delete(questId);
      }
    },
    [authStatus, firebaseUser, needsCloudOnboarding, store, applySidequestsSnapshot, applyProgressionSnapshot, triggerLeaderboardRefresh, showToast, t.unfiltered.signInToInteract, t.sidequest]
  );

  const joinQuest = useCallback(
    async (questId: string): Promise<{ ok: boolean }> => {
      const quest = store.state.quests.find((q) => q.id === questId);
      if (!quest) return { ok: false };
      const activeProfileId =
        firebaseUser && !needsCloudOnboarding ? firebaseUser.uid : store.currentUser.id;
      const currentStatus = store.state.questProgress[store.currentUser.id]?.[questId] ?? 'open';
      if (currentStatus === 'completed') {
        showToast(t.sidequest.alreadyCompletedHint);
        return { ok: false };
      }
      if (isQuestExpired(quest.expiresAt)) {
        showToast(t.sidequest.expiredHint);
        return { ok: false };
      }
      if (currentStatus === 'joined') return { ok: true };

      store.joinQuest(questId);
      const isGuest = authStatus === 'guest';
      const activeFirebaseUser = !isGuest && firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
      if (!isGuest) {
        const res = await joinSidequestInDbApi({
          firebaseUser: activeFirebaseUser,
          profileId: activeProfileId,
          questId,
        });
        if (res.ok && res.snapshot) {
          store.hydrateSidequests(activeProfileId, res.snapshot);
        }
      }
      if (activeFirebaseUser) {
        const inCloud = Boolean(cloudSnapshotRef.current?.cloudQuestIds.has(questId));
        void cloudUpdateQuestProgress(
          activeFirebaseUser.uid,
          questId,
          'joined',
          inCloud,
          quest.participantsCount + 1
        );
      }
      return { ok: true };
    },
    [store, authStatus, firebaseUser, needsCloudOnboarding, showToast, t.sidequest]
  );

  const advanceQuestStep = useCallback(
    async (questId: string, delta: number = 1): Promise<{ ok: boolean }> => {
      const quest = store.state.quests.find((q) => q.id === questId);
      if (!quest) return { ok: false };
      const activeProfileId =
        firebaseUser && !needsCloudOnboarding ? firebaseUser.uid : store.currentUser.id;
      const currentStatus = store.state.questProgress[store.currentUser.id]?.[questId] ?? 'open';
      if (currentStatus === 'completed') {
        showToast(t.sidequest.alreadyCompletedHint);
        return { ok: false };
      }
      if (isQuestExpired(quest.expiresAt)) {
        showToast(t.sidequest.expiredHint);
        return { ok: false };
      }

      store.advanceQuestStep(questId, delta);
      const isGuest = authStatus === 'guest';
      const activeFirebaseUser = !isGuest && firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
      if (!isGuest) {
        const res = await advanceSidequestStepInDbApi({
          firebaseUser: activeFirebaseUser,
          profileId: activeProfileId,
          questId,
          delta,
        });
        if (res.ok && res.snapshot) {
          store.hydrateSidequests(activeProfileId, res.snapshot);
        }
      }
      return { ok: true };
    },
    [store, authStatus, firebaseUser, needsCloudOnboarding, showToast, t.sidequest]
  );

  const completeQuest = useCallback(
    async (questId: string): Promise<{ ok: boolean }> => {
      if (completingQuestIdsRef.current.has(questId)) {
        return { ok: false };
      }
      const quest = store.state.quests.find((q) => q.id === questId);
      if (!quest) return { ok: false };
      const currentStatus = store.state.questProgress[store.currentUser.id]?.[questId] ?? 'open';
      if (currentStatus === 'completed') {
        showToast(t.sidequest.alreadyCompletedHint);
        return { ok: false };
      }
      if (isQuestExpired(quest.expiresAt)) {
        showToast(t.sidequest.expiredHint);
        return { ok: false };
      }
      const targetSteps = Math.max(1, Math.floor(quest.targetSteps ?? 1));
      const currentStep = store.state.questStepProgress?.[store.currentUser.id]?.[questId] ?? 0;
      if (targetSteps > 1 && currentStep < targetSteps) {
        showToast(t.sidequest.objectiveIncompleteHint);
        return { ok: false };
      }

      completingQuestIdsRef.current.add(questId);
      try {
        const isGuest = authStatus === 'guest';
        const isAuthed = Boolean(!isGuest && firebaseUser && !needsCloudOnboarding);
        const activeFirebaseUser = isAuthed && firebaseUser ? firebaseUser : null;
        const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : store.currentUser.id;

        let syncedServerProgression = false;
        if (!isGuest) {
          const res = await completeSidequestInDbApi({
            firebaseUser: activeFirebaseUser,
            profileId: activeProfileId,
            questId,
          });
          if (!res.ok) {
            if (res.error === 'already_completed') {
              showToast(t.sidequest.alreadyCompletedHint);
              const fresh = await fetchSidequestsSnapshot({
                firebaseUser: activeFirebaseUser,
                profileId: activeProfileId,
                isGuest: false,
              });
              if (fresh) {
                store.hydrateSidequests(activeProfileId, fresh);
              }
            } else if (res.error === 'quest_expired') {
              showToast(t.sidequest.expiredHint);
            } else if (res.error === 'objective_incomplete') {
              showToast(t.sidequest.objectiveIncompleteHint);
            }
            return { ok: false };
          }

          store.completeQuest(questId);
          if (res.snapshot) {
            store.hydrateSidequests(activeProfileId, res.snapshot);
          }
          if (res.progression) {
            applyProgressionSnapshot(activeProfileId, res.progression);
            syncedServerProgression = true;
          }
        } else {
          store.completeQuest(questId);
        }

        if (!syncedServerProgression) {
          const titleFr = typeof quest.title === 'string' ? quest.title : quest.title.fr;
          const titleEn = typeof quest.title === 'string' ? quest.title : quest.title.en;
          const nowIso = new Date().toISOString();

          setXpHistory((prev) => [
            {
              id: `local_quest_${quest.id}`,
              actionType: 'quest_completed',
              sourceId: quest.id,
              labelFr: titleFr,
              labelEn: titleEn,
              xpAmount: quest.xpReward,
              createdAt: nowIso,
            },
            ...prev.filter((e) => !(e.actionType === 'quest_completed' && e.sourceId === quest.id)),
          ]);

          setCompletedQuestsHistory((prev) => [
            {
              id: `local_cq_${quest.id}`,
              questId: quest.id,
              titleFr,
              titleEn,
              scope: quest.scope,
              difficulty: quest.difficulty,
              category: quest.category,
              xpAwarded: quest.xpReward,
              completedAt: nowIso,
            },
            ...prev.filter((q) => q.questId !== quest.id),
          ]);
        }

        if (activeFirebaseUser) {
          const inCloud = Boolean(cloudSnapshotRef.current?.cloudQuestIds.has(questId));
          const nextParticipants =
            currentStatus === 'open' ? quest.participantsCount + 1 : undefined;
          void cloudUpdateQuestProgress(
            activeFirebaseUser.uid,
            questId,
            'completed',
            inCloud,
            nextParticipants,
            store.currentUser.xp + quest.xpReward
          );
        }
        triggerLeaderboardRefresh();
        return { ok: true };
      } finally {
        completingQuestIdsRef.current.delete(questId);
      }
    },
    [store, authStatus, firebaseUser, needsCloudOnboarding, showToast, t.sidequest, triggerLeaderboardRefresh, applyProgressionSnapshot]
  );

  const createDiscussion = useCallback(
    async (
      title: string,
      prompt: string,
      sensitivity: SensitivityLevel,
      category: DiscussionCategoryId = 'general'
    ): Promise<{ ok: boolean; errorKey?: 'unsafeContactInfo' }> => {
      const discId = makeId('disc');
      const res = store.createDiscussion(title, prompt, sensitivity, discId, category);
      if (!res.ok) return res;

      const isGuest = authStatus === 'guest';
      const activeFirebaseUser = !isGuest && firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
      const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : store.currentUser.id;
      const isMinor = getAgeGroup(store.currentUser.birthDate).ageGroup === '15-17';

      if (!isGuest) {
        await createDiscussionInDbApi({
          firebaseUser: activeFirebaseUser,
          profileId: activeProfileId,
          title,
          prompt,
          category,
          sensitivity: isMinor ? 'standard' : sensitivity,
        });
        triggerDiscussionsRefresh();
        void refreshProgression();
      }

      if (activeFirebaseUser) {
        void cloudCreateDiscussion(
          activeFirebaseUser.uid,
          discId,
          title,
          prompt,
          isMinor ? 'standard' : sensitivity
        );
      }
      return res;
    },
    [authStatus, firebaseUser, needsCloudOnboarding, store, triggerDiscussionsRefresh, refreshProgression]
  );

  const votePoll = useCallback(
    async (pollId: string, optionId: string) => {
      if (authStatus === 'guest') {
        setToastMessage(t.unfiltered.signInToVote);
        return;
      }

      const poll = store.state.polls.find((p) => p.id === pollId);
      const existingVote = store.state.pollVotes[store.currentUser.id]?.[pollId] ?? null;
      if (
        !canUserVoteOnPoll({
          isClosed: poll?.isClosed,
          status: poll?.status,
          userVotedOptionId: existingVote,
          isSubmitting: submittingPollId === pollId,
        })
      ) {
        return;
      }

      setPollVoteErrors((prev) => ({ ...prev, [pollId]: null }));

      const activeFirebaseUser =
        firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
      const activeProfileId = activeFirebaseUser
        ? activeFirebaseUser.uid
        : store.currentUser.id;

      if (!hasServerPollTarget(activeFirebaseUser, activeProfileId, false)) {
        store.votePoll(pollId, optionId);
        return;
      }

      setSubmittingPollId(pollId);
      try {
        const res = await castPollVoteInDb(
          activeFirebaseUser,
          activeProfileId,
          pollId,
          optionId
        );

        if (res.ok) {
          store.hydrateUnfilteredPolls(activeProfileId, res.snapshot);
          void refreshProgression();
          if (activeFirebaseUser) {
            void cloudVotePoll(activeFirebaseUser.uid, pollId, optionId).catch(() => undefined);
          }
          return;
        }

        if (res.snapshot) {
          store.hydrateUnfilteredPolls(activeProfileId, res.snapshot);
        }

        const errMessage =
          res.code === 'already_voted'
            ? t.unfiltered.alreadyVotedError
            : res.code === 'poll_closed'
            ? t.unfiltered.closedNotice
            : t.unfiltered.voteError;

        setPollVoteErrors((prev) => ({ ...prev, [pollId]: errMessage }));
        setToastMessage(errMessage);
      } finally {
        setSubmittingPollId((prev) => (prev === pollId ? null : prev));
      }
    },
    [
      authStatus,
      firebaseUser,
      needsCloudOnboarding,
      refreshProgression,
      store,
      submittingPollId,
      t.unfiltered.alreadyVotedError,
      t.unfiltered.closedNotice,
      t.unfiltered.signInToVote,
      t.unfiltered.voteError,
    ]
  );

  const mapPollErrorKey = useCallback(
    (key: CreatePollValidationErrorKey | undefined): string => {
      switch (key) {
        case 'questionRequired':
          return t.validation.pollQuestionRequired;
        case 'questionTooShort':
          return t.validation.pollQuestionTooShort;
        case 'questionTooLong':
          return t.validation.pollQuestionTooLong;
        case 'contextTooLong':
          return t.validation.pollContextTooLong;
        case 'optionsCountInvalid':
          return t.validation.pollOptionsCountInvalid;
        case 'optionEmpty':
          return t.validation.pollOptionEmpty;
        case 'optionTooLong':
          return t.validation.pollOptionTooLong;
        case 'duplicateOptions':
          return t.validation.pollDuplicateOptions;
        case 'invalidCategory':
          return t.validation.pollInvalidCategory;
        case 'invalidDuration':
          return t.validation.pollInvalidDuration;
        case 'unsafeContactInfo':
          return t.validation.unsafeContactInfo;
        case 'abusiveContent':
          return t.validation.pollAbusiveContent;
        default:
          return t.validation.requiredText;
      }
    },
    [t.validation]
  );

  const createPoll = useCallback(
    async (input: CreatePollInput): Promise<{ ok: boolean; errorMessage?: string }> => {
      if (authStatus === 'guest') {
        setToastMessage(t.validation.pollSignInRequired);
        return { ok: false, errorMessage: t.validation.pollSignInRequired };
      }

      const isMinor = getAgeGroup(store.currentUser.birthDate).ageGroup === '15-17';
      const check = validateCreatePollInput(input, {
        forceStandardSensitivity: isMinor,
      });
      if (!check.ok) {
        return { ok: false, errorMessage: mapPollErrorKey(check.errorKey) };
      }

      const activeFirebaseUser =
        firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
      const activeProfileId = activeFirebaseUser
        ? activeFirebaseUser.uid
        : store.currentUser.id;

      const res = await createPollInDb(activeFirebaseUser, activeProfileId, {
        ...check.value,
        creatorName: store.currentUser.displayName,
        creatorUsername: store.currentUser.username,
      });

      if (res.ok) {
        store.hydrateUnfilteredPolls(activeProfileId, res.snapshot);
        setToastMessage(t.modals.pollPublishedToast);
        return { ok: true };
      }

      if (res.code === 'rate_limit_reached') {
        return { ok: false, errorMessage: t.validation.pollRateLimitReached };
      }
      if (res.code === 'duplicate_poll') {
        return { ok: false, errorMessage: t.validation.pollDuplicateRecent };
      }
      if (res.code === 'validation_error' && res.errorKey) {
        return { ok: false, errorMessage: mapPollErrorKey(res.errorKey) };
      }
      return { ok: false, errorMessage: res.error || t.unfiltered.voteError };
    },
    [
      authStatus,
      firebaseUser,
      mapPollErrorKey,
      needsCloudOnboarding,
      store,
      t.modals.pollPublishedToast,
      t.unfiltered.voteError,
      t.validation.pollDuplicateRecent,
      t.validation.pollRateLimitReached,
      t.validation.pollSignInRequired,
    ]
  );

  const toggleInterest = useCallback(
    (interestId: string) => {
      const exists = store.currentUser.interests.includes(interestId);
      const next = exists
        ? store.currentUser.interests.filter((id) => id !== interestId)
        : [...store.currentUser.interests, interestId];
      store.toggleInterest(interestId);
      if (firebaseUser && !needsCloudOnboarding && next.length >= 1) {
        void cloudUpdateUserProfileFields(firebaseUser.uid, { interests: next });
      }
      triggerDiscoverRefresh();
    },
    [store, firebaseUser, needsCloudOnboarding, triggerDiscoverRefresh]
  );

  const saveProfileCustomization = useCallback(
    async (
      draft: ProfileCustomizationDraft
    ): Promise<{ ok: boolean; errorKey?: ProfileValidationErrorKey; serverError?: string }> => {
      const validation = validateProfileCustomizationDraft(draft);
      if (!validation.ok) {
        return { ok: false, errorKey: validation.errorKey };
      }

      const clean = validation.sanitized;
      const isAuthed = Boolean(firebaseUser && !needsCloudOnboarding);
      const targetId = isAuthed && firebaseUser ? firebaseUser.uid : store.currentUser.id;

      const dbRes = await saveProfileToDb(targetId, clean, isAuthed);
      if (!dbRes.ok) {
        return {
          ok: false,
          errorKey: dbRes.errorKey,
          serverError: dbRes.serverError,
        };
      }

      store.updateProfileCustomization(targetId, {
        username: dbRes.profile.username,
        displayName: dbRes.profile.displayName,
        bio: dbRes.profile.bio,
        avatarUrl: dbRes.profile.avatarUrl,
        bannerUrl: dbRes.profile.bannerUrl,
        bannerPreset: dbRes.profile.bannerPreset,
        locationLabel: dbRes.profile.locationLabel,
        interestTags: dbRes.profile.interestTags,
      });

      if (isAuthed && firebaseUser) {
        void cloudUpdateUserProfileFields(firebaseUser.uid, {
          username: dbRes.profile.username,
          displayName: dbRes.profile.displayName,
          bioFr: dbRes.profile.bio,
          bioEn: dbRes.profile.bio,
          ...(dbRes.profile.locationLabel ? { city: dbRes.profile.locationLabel } : {}),
          ...(dbRes.profile.avatarUrl && dbRes.profile.avatarUrl.length <= 300
            ? { avatarUrl: dbRes.profile.avatarUrl }
            : {}),
        }).catch(() => undefined);
      }

      return { ok: true };
    },
    [firebaseUser, needsCloudOnboarding, store]
  );

  const toggleCommunityMembership = useCallback(
    (communityId: string) => {
      const isMember = store.currentUser.joinedCommunityIds.includes(communityId);
      const next = isMember
        ? store.currentUser.joinedCommunityIds.filter((id) => id !== communityId)
        : [...store.currentUser.joinedCommunityIds, communityId];
      store.toggleCommunityMembership(communityId);
      const activeFirebaseUser = firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
      if (activeFirebaseUser) {
        void cloudUpdateUserProfileFields(activeFirebaseUser.uid, { joinedCommunityIds: next });
      }
      if (authStatus !== 'guest') {
        void syncLeaderboardCommunityMembership({
          firebaseUser: activeFirebaseUser,
          profileId: activeFirebaseUser ? activeFirebaseUser.uid : store.currentUser.id,
          communityId,
          action: isMember ? 'leave' : 'join',
        }).then(() => {
          triggerLeaderboardRefresh();
          triggerDiscoverRefresh();
          void refreshProgression();
        });
      } else {
        triggerDiscoverRefresh();
      }
    },
    [
      store,
      firebaseUser,
      needsCloudOnboarding,
      authStatus,
      triggerLeaderboardRefresh,
      triggerDiscoverRefresh,
      refreshProgression,
    ]
  );

  const safetySettings: UserSafetySettings = useMemo(() => {
    const ageGroup = getAgeGroup(store.currentUser.birthDate).ageGroup;
    const base =
      store.currentUser.safetySettings ??
      getDefaultSafetySettings(ageGroup, store.currentUser.dmPolicy);
    return clampSafetySettingsForAge(base, ageGroup);
  }, [store.currentUser.birthDate, store.currentUser.dmPolicy, store.currentUser.safetySettings]);

  const updateSafetySettings = useCallback(
    async (
      patch: Partial<UserSafetySettings>
    ): Promise<{ ok: boolean; code?: string; error?: string }> => {
      const activeFirebaseUser = firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
      const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : store.currentUser.id;
      const ageGroup = getAgeGroup(store.currentUser.birthDate).ageGroup;

      setSafetySaving(true);
      try {
        const res = await saveSafetySettingsToDb(activeFirebaseUser, activeProfileId, {
          ...patch,
          birthDate: store.currentUser.birthDate,
        });

        if (!res.ok) {
          return { ok: false, code: res.code, error: res.error };
        }

        store.hydrateSafetyState(
          activeProfileId,
          res.safety.settings,
          res.safety.blockedUserIds
        );
        setSafetyReportsCount(res.safety.reportsCount);

        if (activeFirebaseUser) {
          const firestoreDmPolicy =
            res.safety.settings.dmPolicy === 'nobody'
              ? ageGroup === '15-17'
                ? 'restricted_minor'
                : 'mutuals_only'
              : res.safety.settings.dmPolicy;
          void cloudUpdateUserProfileFields(activeFirebaseUser.uid, {
            dmPolicy: firestoreDmPolicy,
          }).catch(() => undefined);
        }

        return { ok: true };
      } finally {
        setSafetySaving(false);
      }
    },
    [firebaseUser, needsCloudOnboarding, store]
  );

  const updateDmPolicy = useCallback(
    (policy: 'mutuals_only' | 'community_members' | 'nobody') => {
      const isMinor = getAgeGroup(store.currentUser.birthDate).ageGroup === '15-17';
      const effectivePolicy = isMinor
        ? policy === 'nobody'
          ? 'nobody'
          : 'restricted_minor'
        : policy;
      store.updateDmPolicy(policy);
      void updateSafetySettings({ dmPolicy: effectivePolicy });
    },
    [store, updateSafetySettings]
  );

  const blockUser = useCallback(
    (targetUserId: string) => {
      if (targetUserId === store.currentUser.id) return;
      const next = store.currentUser.blockedUserIds.includes(targetUserId)
        ? store.currentUser.blockedUserIds
        : [...store.currentUser.blockedUserIds, targetUserId];
      store.blockUser(targetUserId);
      const activeFirebaseUser = firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
      const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : store.currentUser.id;
      void blockUserInDb(activeFirebaseUser, activeProfileId, targetUserId).then((snap) => {
        if (snap) {
          store.hydrateSafetyState(activeProfileId, snap.settings, snap.blockedUserIds);
          setSafetyReportsCount(snap.reportsCount);
        }
        triggerDiscussionsRefresh();
        triggerLeaderboardRefresh();
      });
      if (activeFirebaseUser) {
        void cloudUpdateUserProfileFields(activeFirebaseUser.uid, { blockedUserIds: next });
      }
    },
    [store, firebaseUser, needsCloudOnboarding, triggerDiscussionsRefresh, triggerLeaderboardRefresh]
  );

  const unblockUser = useCallback(
    (targetUserId: string) => {
      const next = store.currentUser.blockedUserIds.filter((id) => id !== targetUserId);
      store.unblockUser(targetUserId);
      const activeFirebaseUser = firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
      const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : store.currentUser.id;
      void unblockUserInDb(activeFirebaseUser, activeProfileId, targetUserId).then((snap) => {
        if (snap) {
          store.hydrateSafetyState(activeProfileId, snap.settings, snap.blockedUserIds);
          setSafetyReportsCount(snap.reportsCount);
        }
        triggerDiscussionsRefresh();
        triggerLeaderboardRefresh();
      });
      if (activeFirebaseUser) {
        void cloudUpdateUserProfileFields(activeFirebaseUser.uid, { blockedUserIds: next });
      }
    },
    [store, firebaseUser, needsCloudOnboarding, triggerDiscussionsRefresh, triggerLeaderboardRefresh]
  );

  const submitReport = useCallback(
    (input: {
      targetId: string;
      targetType: ReportTargetType;
      targetAuthorId: string;
      targetExcerpt: string;
      reason: ReportReason;
      details: string;
    }) => {
      const reportId = makeId('rep');
      store.submitReport({ ...input, id: reportId });
      const activeFirebaseUser = firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
      const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : store.currentUser.id;
      void submitSafetyReportToDb(activeFirebaseUser, activeProfileId, input).then((ok) => {
        if (ok) {
          setSafetyReportsCount((prev) => prev + 1);
        }
      });
      if (activeFirebaseUser) {
        void cloudCreateReport(activeFirebaseUser.uid, reportId, input);
      }
    },
    [store, firebaseUser, needsCloudOnboarding]
  );

  const markNotificationsRead = useCallback(() => {
    const unreadCloudIds = store.state.notifications
      .filter((n) => !n.read && !n.id.startsWith('notif_') && !n.id.startsWith('unotif_'))
      .map((n) => n.id);
    const unreadDbIds = store.state.notifications
      .filter((n) => !n.read && n.id.startsWith('unotif_'))
      .map((n) => n.id);

    store.markNotificationsRead();

    const activeFirebaseUser =
      authStatus !== 'guest' && firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
    const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : store.currentUser.id;

    if (authStatus !== 'guest' && unreadDbIds.length > 0) {
      void markDbNotificationsRead({
        firebaseUser: activeFirebaseUser,
        profileId: activeProfileId,
        ids: unreadDbIds,
      });
    }

    if (activeFirebaseUser && unreadCloudIds.length > 0) {
      void cloudMarkNotificationsRead(activeFirebaseUser.uid, unreadCloudIds);
    }
  }, [authStatus, store, firebaseUser, needsCloudOnboarding]);

  const refreshDbNotifications = useCallback(async () => {
    if (!authReady || authStatus === 'welcome') return;
    const isGuest = authStatus === 'guest';
    const activeFirebaseUser = !isGuest && firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
    const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : store.currentUser.id;
    const notifs = await fetchDbNotifications({
      firebaseUser: activeFirebaseUser,
      profileId: activeProfileId,
      isGuest,
    });
    store.hydrateDbNotifications(notifs);
  }, [authReady, authStatus, firebaseUser, needsCloudOnboarding, store]);

  const resolveReportHide = useCallback(
    (reportId: string) => {
      const report = store.state.reports.find((r) => r.id === reportId);
      store.resolveReportHide(reportId);
      if (
        report &&
        firebaseUser &&
        !needsCloudOnboarding &&
        cloudSnapshotRef.current?.cloudReportIds.has(reportId)
      ) {
        void cloudAdminUpdateReportStatus(
          firebaseUser.uid,
          reportId,
          'resolved_hidden',
          'hide_content',
          report.targetExcerpt || report.targetId,
          report.reason
        );
      }
    },
    [store, firebaseUser, needsCloudOnboarding]
  );

  const dismissReport = useCallback(
    (reportId: string) => {
      const report = store.state.reports.find((r) => r.id === reportId);
      store.dismissReport(reportId);
      if (
        report &&
        firebaseUser &&
        !needsCloudOnboarding &&
        cloudSnapshotRef.current?.cloudReportIds.has(reportId)
      ) {
        void cloudAdminUpdateReportStatus(
          firebaseUser.uid,
          reportId,
          'dismissed',
          'dismiss_report',
          report.targetExcerpt || report.targetId,
          'No violation found'
        );
      }
    },
    [store, firebaseUser, needsCloudOnboarding]
  );

  const toggleUserSuspension = useCallback(
    (userId: string) => {
      const target = store.state.profiles.find((p) => p.id === userId);
      store.toggleUserSuspension(userId);
      if (
        target &&
        firebaseUser &&
        !needsCloudOnboarding &&
        cloudSnapshotRef.current?.cloudUserIds.has(userId)
      ) {
        void cloudAdminSetUserSuspended(
          firebaseUser.uid,
          userId,
          !target.isSuspended,
          target.displayName,
          target.isSuspended ? 'Account reactivated' : 'Preventive suspension'
        );
      }
    },
    [store, firebaseUser, needsCloudOnboarding]
  );

  const restoreContent = useCallback(
    (targetType: 'post' | 'discussion' | 'comment' | 'poll', targetId: string) => {
      store.restoreContent(targetType, targetId);
      if (firebaseUser && !needsCloudOnboarding && targetType !== 'poll') {
        const col =
          targetType === 'post'
            ? 'posts'
            : targetType === 'discussion'
            ? 'discussions'
            : 'comments';
        const hasCloudDoc =
          (col === 'posts' && cloudSnapshotRef.current?.cloudPostIds.has(targetId)) ||
          (col === 'discussions' && cloudSnapshotRef.current?.cloudDiscussionIds.has(targetId)) ||
          (col === 'comments' && cloudSnapshotRef.current?.cloudCommentIds.has(targetId));
        if (hasCloudDoc) {
          void cloudAdminSetContentStatus(
            firebaseUser.uid,
            col,
            targetId,
            'active',
            'restore_content',
            targetId,
            'Restored by moderator'
          );
        }
      }
    },
    [store, firebaseUser, needsCloudOnboarding]
  );

  const toggleArchiveQuest = useCallback(
    (questId: string) => {
      const quest = store.state.quests.find((q) => q.id === questId);
      store.toggleArchiveQuest(questId);
      if (
        quest &&
        firebaseUser &&
        !needsCloudOnboarding &&
        cloudSnapshotRef.current?.cloudQuestIds.has(questId)
      ) {
        void cloudAdminSetQuestArchived(
          firebaseUser.uid,
          questId,
          !quest.isArchived,
          typeof quest.title === 'string' ? quest.title : quest.title.fr,
          quest.isArchived ? 'Reactivated' : 'Archived by moderation'
        );
      }
    },
    [store, firebaseUser, needsCloudOnboarding]
  );

  const dmThreadStatesRef = useRef(dmThreadStates);
  dmThreadStatesRef.current = dmThreadStates;
  const activeDmPartnerIdRef = useRef(activeDmPartnerId);
  activeDmPartnerIdRef.current = activeDmPartnerId;
  const activePillarRef = useRef(activePillar);
  activePillarRef.current = activePillar;
  const safetySettingsRef = useRef(safetySettings);
  safetySettingsRef.current = safetySettings;

  const hydrateMessagesSnapshotFn = store.hydrateMessagesSnapshot;
  const activeDmUserId = store.currentUser.id;

  const refreshMessagesSnapshot = useCallback(async () => {
    if (!authReady || authStatus === 'welcome') return;
    const activeFirebaseUser = firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
    const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : activeDmUserId;
    const snap = await fetchMessagesSnapshotFromDb(activeFirebaseUser, activeProfileId);
    if (!snap) return;
    hydrateMessagesSnapshotFn(activeProfileId, snap.messages);
    setDmThreadStates(snap.threadStates ?? {});
    setDmPresenceByUserId(snap.presenceByUserId ?? {});
  }, [authReady, authStatus, firebaseUser, needsCloudOnboarding, activeDmUserId, hydrateMessagesSnapshotFn]);

  useEffect(() => {
    void refreshMessagesSnapshot();
  }, [refreshMessagesSnapshot]);

  const handleWsTypingChange = useCallback((partnerId: string, isTyping: boolean) => {
    const existingTimer = dmTypingTimersRef.current[partnerId];
    if (existingTimer) {
      window.clearTimeout(existingTimer);
      delete dmTypingTimersRef.current[partnerId];
    }
    setDmTypingByPartnerId((prev) =>
      Boolean(prev[partnerId]) === isTyping ? prev : { ...prev, [partnerId]: isTyping }
    );
    if (isTyping) {
      dmTypingTimersRef.current[partnerId] = window.setTimeout(() => {
        delete dmTypingTimersRef.current[partnerId];
        setDmTypingByPartnerId((prev) => (prev[partnerId] ? { ...prev, [partnerId]: false } : prev));
      }, 6000);
    }
  }, []);

  useEffect(() => {
    return () => {
      for (const timer of Object.values(dmTypingTimersRef.current)) {
        window.clearTimeout(timer);
      }
      dmTypingTimersRef.current = {};
    };
  }, []);

  const dmRealtime = useMessagesRealtime({
    enabled: authReady && authStatus !== 'welcome',
    firebaseUser: firebaseUser && !needsCloudOnboarding ? firebaseUser : null,
    profileId:
      firebaseUser && !needsCloudOnboarding ? firebaseUser.uid : store.currentUser.id,
    onAuthenticated: () => {
      void refreshMessagesSnapshot();
    },
    onPresenceUpdate: (userId, info) => {
      setDmPresenceByUserId((prev) => ({
        ...prev,
        [userId]: { ...prev[userId], ...info },
      }));
    },
    onTypingChange: handleWsTypingChange,
    onMessageEvent: (eventType, message) => {
      store.upsertDirectMessage(message);
      if (eventType === 'new' && message.senderId !== store.currentUser.id) {
        handleWsTypingChange(message.senderId, false);
        const threadState = dmThreadStatesRef.current[message.threadId];
        const viewingThisThread =
          activePillarRef.current === 'messages' &&
          activeDmPartnerIdRef.current === message.senderId;
        if (
          !viewingThisThread &&
          safetySettingsRef.current.notifications.messages &&
          !threadState?.isMuted
        ) {
          const senderProfile = store.state.profiles.find((p) => p.id === message.senderId);
          const senderName = senderProfile?.displayName || 'VIBE';
          setToastMessage(
            locale === 'fr'
              ? `Nouveau message de ${senderName}`
              : `New message from ${senderName}`
          );
        }
      }
    },
    onThreadRead: ({ messageIds, readAt }) => {
      store.markDmMessagesReadByIds(messageIds, readAt);
    },
    onThreadDelivered: ({ messageIds, deliveredAt }) => {
      store.markDmMessagesDelivered(messageIds, deliveredAt);
    },
    onThreadStateUpdate: (threadState) => {
      setDmThreadStates((prev) => ({
        ...prev,
        [threadState.threadId]: threadState,
      }));
    },
  });

  const sendDirectMessage = useCallback(
    (
      recipientId: string,
      body: string,
      attachment?: DirectMessageAttachment,
      options?: {
        replyTo?: DirectMessageReplySnapshot;
        forwardedFrom?: DirectMessageForwardMeta;
      }
    ): { ok: boolean; errorKey?: 'unsafeContactInfo' | 'dmNotAllowed' | 'requiredText' } => {
      const msgId = makeId('dm');
      const res = store.sendDirectMessage(
        recipientId,
        body,
        msgId,
        attachment,
        options?.replyTo,
        options?.forwardedFrom
      );
      if (res.ok) {
        const recipient = store.state.profiles.find((p) => p.id === recipientId);
        const activeFirebaseUser = firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
        const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : store.currentUser.id;
        void sendDirectMessageToDb(activeFirebaseUser, activeProfileId, {
          id: msgId,
          recipientId,
          body,
          attachment,
          replyToId: options?.replyTo?.messageId,
          forwardedFromMessageId: options?.forwardedFrom?.messageId,
        }).then((dbRes) => {
          if (dbRes.ok) {
            store.upsertDirectMessage(dbRes.message);
          }
        });
        if (recipient && activeFirebaseUser) {
          const cloudBody =
            body.trim() || (attachment ? getAttachmentCloudFallbackBody(attachment) : '');
          void enforceSafetyPolicyOnServer({
            action: 'send_dm',
            actorId: activeFirebaseUser.uid,
            targetId: recipient.id,
            hasSharedCommunity: hasSharedCommunity(store.currentUser, recipient),
            isMutualFriend:
              recipient.friendIds.includes(store.currentUser.id) ||
              store.currentUser.friendIds.includes(recipient.id),
            firebaseUser: activeFirebaseUser,
          }).then((decision) => {
            if (decision.allowed && cloudBody) {
              void cloudSendDirectMessage(activeFirebaseUser.uid, msgId, recipientId, cloudBody);
            }
          });
        }
      }
      return res;
    },
    [store, firebaseUser, needsCloudOnboarding]
  );

  const editDirectMessage = useCallback(
    (
      messageId: string,
      body: string
    ): { ok: boolean; errorKey?: 'unsafeContactInfo' | 'requiredText' } => {
      const res = store.editDirectMessage(messageId, body);
      if (res.ok) {
        const activeFirebaseUser = firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
        const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : store.currentUser.id;
        void editDirectMessageInDbApi(activeFirebaseUser, activeProfileId, messageId, body).then(
          (dbRes) => {
            if (dbRes.ok) {
              store.upsertDirectMessage(dbRes.message);
            }
          }
        );
      }
      return res;
    },
    [store, firebaseUser, needsCloudOnboarding]
  );

  const markDmThreadRead = useCallback(
    (partnerId: string) => {
      const cloudUnreadIds = store.state.directMessages
        .filter(
          (m) =>
            m.status === 'active' &&
            m.senderId === partnerId &&
            m.recipientId === store.currentUser.id &&
            !m.read &&
            cloudSnapshotRef.current?.cloudDirectMessageIds.has(m.id)
        )
        .map((m) => m.id);
      store.markDmThreadRead(partnerId);
      dmRealtime.sendReadReceipt(partnerId);
      const activeFirebaseUser = firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
      const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : store.currentUser.id;
      void markDmThreadReadInDbApi(activeFirebaseUser, activeProfileId, partnerId).then((res) => {
        if (res && res.messageIds.length > 0) {
          store.markDmMessagesReadByIds(res.messageIds, res.readAt);
        }
      });
      if (firebaseUser && !needsCloudOnboarding && cloudUnreadIds.length > 0) {
        void cloudMarkDirectMessagesRead(cloudUnreadIds);
      }
    },
    [store, firebaseUser, needsCloudOnboarding, dmRealtime]
  );

  const deleteDirectMessage = useCallback(
    (messageId: string) => {
      store.deleteDirectMessage(messageId);
      const activeFirebaseUser = firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
      const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : store.currentUser.id;
      void deleteDirectMessageInDbApi(activeFirebaseUser, activeProfileId, messageId).then(
        (updated) => {
          if (updated) store.upsertDirectMessage(updated);
        }
      );
      if (
        firebaseUser &&
        !needsCloudOnboarding &&
        cloudSnapshotRef.current?.cloudDirectMessageIds.has(messageId)
      ) {
        void cloudDeleteDirectMessage(messageId);
      }
    },
    [store, firebaseUser, needsCloudOnboarding]
  );

  const toggleDirectMessageReaction = useCallback(
    (messageId: string, emoji: string) => {
      store.toggleDirectMessageReaction(messageId, emoji);
      const activeFirebaseUser = firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
      const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : store.currentUser.id;
      void toggleDmReactionInDbApi(activeFirebaseUser, activeProfileId, messageId, emoji).then(
        (updated) => {
          if (updated) store.upsertDirectMessage(updated);
        }
      );
    },
    [store, firebaseUser, needsCloudOnboarding]
  );

  const togglePinDirectMessage = useCallback(
    (messageId: string) => {
      store.togglePinDirectMessage(messageId);
      const activeFirebaseUser = firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
      const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : store.currentUser.id;
      void toggleDmPinInDbApi(activeFirebaseUser, activeProfileId, messageId).then((res) => {
        if (res.ok) {
          store.upsertDirectMessage(res.message);
        } else if (res.errorKey === 'pinLimitReached') {
          setToastMessage(
            locale === 'fr'
              ? 'Limite de messages épinglés atteinte pour cette discussion.'
              : 'Maximum pinned messages reached for this conversation.'
          );
          void refreshMessagesSnapshot();
        }
      });
    },
    [store, firebaseUser, needsCloudOnboarding, locale, refreshMessagesSnapshot]
  );

  const forwardDirectMessage = useCallback(
    (
      messageId: string,
      recipientId: string
    ): { ok: boolean; errorKey?: 'unsafeContactInfo' | 'dmNotAllowed' | 'requiredText' } => {
      const orig = store.state.directMessages.find((m) => m.id === messageId);
      const recipient = store.state.profiles.find((p) => p.id === recipientId);
      if (
        !orig ||
        orig.status !== 'active' ||
        !recipient ||
        !canForwardMessageToPartner(store.currentUser, recipient, orig)
      ) {
        return { ok: false, errorKey: 'dmNotAllowed' };
      }
      const origSender = store.state.profiles.find((p) => p.id === orig.senderId);
      return sendDirectMessage(recipientId, orig.body, orig.attachment, {
        forwardedFrom: {
          messageId: orig.id,
          originalSenderName: origSender?.displayName || 'VIBE',
        },
      });
    },
    [store.state.directMessages, store.state.profiles, store.currentUser, sendDirectMessage]
  );

  const updateDmThreadState = useCallback(
    (
      partnerId: string,
      patch: { isPinned?: boolean; isMuted?: boolean; isArchived?: boolean }
    ) => {
      const activeFirebaseUser = firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
      const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : store.currentUser.id;
      const threadId = makeDmThreadId(activeProfileId, partnerId);
      const nowIso = new Date().toISOString();

      setDmThreadStates((prev) => {
        const existing = prev[threadId];
        const nextPinned = patch.isPinned ?? existing?.isPinned ?? false;
        const nextState: DmThreadState = {
          threadId,
          partnerId,
          isPinned: nextPinned,
          pinnedAt:
            patch.isPinned === true
              ? nowIso
              : patch.isPinned === false
              ? undefined
              : existing?.pinnedAt,
          isMuted: patch.isMuted ?? existing?.isMuted ?? false,
          isArchived: patch.isArchived ?? existing?.isArchived ?? false,
        };
        return { ...prev, [threadId]: nextState };
      });

      void updateDmThreadSettingsInDbApi(activeFirebaseUser, activeProfileId, partnerId, patch).then(
        (saved) => {
          if (saved) {
            setDmThreadStates((prev) => ({ ...prev, [saved.threadId]: saved }));
          }
        }
      );
    },
    [firebaseUser, needsCloudOnboarding, store.currentUser.id]
  );

  const uploadDmMedia = useCallback(
    async (input: {
      kind: 'image' | 'video' | 'document' | 'audio';
      blob: Blob;
      fileName: string;
      mimeType: string;
    }) => {
      const activeFirebaseUser = firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
      const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : store.currentUser.id;
      return uploadDmMediaToServer(activeFirebaseUser, activeProfileId, input);
    },
    [firebaseUser, needsCloudOnboarding, store.currentUser.id]
  );

  const sendDmTyping = useCallback(
    (partnerId: string, isTyping: boolean) => {
      dmRealtime.sendTyping(partnerId, isTyping);
    },
    [dmRealtime]
  );

  const userQuestProgress = useMemo(
    () => store.state.questProgress[store.currentUser.id] ?? {},
    [store.state.questProgress, store.currentUser.id]
  );
  const userQuestSteps = useMemo(
    () => store.state.questStepProgress?.[store.currentUser.id] ?? {},
    [store.state.questStepProgress, store.currentUser.id]
  );
  const userReactions = useMemo(
    () => store.state.reactions[store.currentUser.id] ?? {},
    [store.state.reactions, store.currentUser.id]
  );
  const userPollVotes = useMemo(
    () => store.state.pollVotes[store.currentUser.id] ?? {},
    [store.state.pollVotes, store.currentUser.id]
  );

  const pendingReportsCount = useMemo(
    () => store.state.reports.filter((r) => r.status === 'pending').length,
    [store.state.reports]
  );
  const unreadDmCount = useMemo(
    () =>
      store.state.directMessages.filter(
        (m) =>
          m.status === 'active' &&
          m.recipientId === store.currentUser.id &&
          !m.read
      ).length,
    [store.state.directMessages, store.currentUser.id]
  );
  const completedQuestsCount = useMemo(
    () => store.state.quests.filter((q) => userQuestProgress[q.id] === 'completed').length,
    [store.state.quests, userQuestProgress]
  );
  const userPostsCount = useMemo(
    () =>
      store.state.posts.filter(
        (p) => p.authorId === store.currentUser.id && p.status === 'active'
      ).length,
    [store.state.posts, store.currentUser.id]
  );

  userPostsCountRef.current = userPostsCount;

  const centralizedProgression: CentralizedProgressionView = useMemo(() => {
    const hasMetricsForUser =
      serverProgressionMetrics?.profileId === store.currentUser.id;
    const effectiveCompletedQuests = hasMetricsForUser
      ? Math.max(completedQuestsCount, serverProgressionMetrics.completedQuestsCount)
      : completedQuestsCount;
    const effectivePostsCount = hasMetricsForUser
      ? Math.max(userPostsCount, serverProgressionMetrics.postsCount)
      : userPostsCount;
    const effectiveJoinedCount = hasMetricsForUser
      ? Math.max(
          store.currentUser.joinedCommunityIds.length,
          serverProgressionMetrics.joinedCommunitiesCount
        )
      : store.currentUser.joinedCommunityIds.length;

    return buildCentralizedProgressionView({
      xp: store.currentUser.xp,
      vibePoints,
      completedQuestsCount: effectiveCompletedQuests,
      postsCount: effectivePostsCount,
      joinedCommunitiesCount: effectiveJoinedCount,
      rankThresholds,
      persistedUnlockedMap: unlockedBadgesMap,
      xpHistory,
      vibePointsHistory,
      completedQuests: completedQuestsHistory,
    });
  }, [
    serverProgressionMetrics,
    store.currentUser.id,
    store.currentUser.xp,
    store.currentUser.joinedCommunityIds.length,
    completedQuestsCount,
    userPostsCount,
    vibePoints,
    rankThresholds,
    unlockedBadgesMap,
    xpHistory,
    vibePointsHistory,
    completedQuestsHistory,
  ]);

  // Sync newly earned progression badges to PostgreSQL whenever real metrics satisfy badge conditions
  useEffect(() => {
    if (!authReady || authStatus === 'welcome') return;
    const evaluation = evaluateProgressionBadges(
      {
        xp: store.currentUser.xp,
        completedQuestsCount: centralizedProgression.completedQuestsCount,
        postsCount: centralizedProgression.postsCount,
        joinedCommunitiesCount: centralizedProgression.joinedCommunitiesCount,
        rankThresholds,
      },
      unlockedBadgesMap
    );
    const newlyUnlockedIds = evaluation.unlocked
      .filter((b) => !unlockedBadgesMap[b.definition.id])
      .map((b) => b.definition.id);
    if (newlyUnlockedIds.length === 0) return;

    const isAuthed = Boolean(firebaseUser && !needsCloudOnboarding);
    const targetId = isAuthed && firebaseUser ? firebaseUser.uid : store.currentUser.id;
    let cancelled = false;

    void syncUnlockedBadgesToDb(targetId, newlyUnlockedIds, isAuthed, userPostsCount).then(
      (badges) => {
        if (cancelled || !badges) return;
        const nextMap: Record<string, string> = {};
        for (const b of badges) {
          nextMap[b.badgeId] = b.unlockedAt;
        }
        setUnlockedBadgesMap(nextMap);
      }
    );

    return () => {
      cancelled = true;
    };
  }, [
    authReady,
    authStatus,
    firebaseUser,
    needsCloudOnboarding,
    store.currentUser.id,
    store.currentUser.xp,
    centralizedProgression.completedQuestsCount,
    centralizedProgression.postsCount,
    centralizedProgression.joinedCommunitiesCount,
    userPostsCount,
    unlockedBadgesMap,
    rankThresholds,
  ]);

  const value: VibeContextValue = useMemo(
    () => ({
      state: store.state,
      currentUser: store.currentUser,
      userQuestProgress,
      userQuestSteps,
      userReactions,
      userPollVotes,
      pendingReportsCount,
      unreadDmCount,
      completedQuestsCount,
      userPostsCount,
      xpHistory,
      completedQuestsHistory,
      unlockedBadgesMap,
      centralizedProgression,
      refreshProgression,
      safetySettings,
      safetySaving,
      safetyReportsCount,
      activePillar,
      setActivePillar,
      searchQuery,
      setSearchQuery,
      selectedCommunityId,
      setSelectedCommunityId,
      theme,
      toggleTheme,
      locale,
      toggleLocale,
      t,
      localize,
      createOpen,
      createInitialTab,
      openCreateFor,
      closeCreate,
      reportTarget,
      setReportTarget,
      contextDrawerOpen,
      openContextDrawer,
      closeContextDrawer,
      mobileChatOpen,
      setMobileChatOpen,
      toastMessage,
      showToast,
      authReady,
      authStatus,
      firebaseUser,
      needsCloudOnboarding,
      isCloudConnected,
      signInWithGoogle,
      signInWithProfile,
      registerAccount,
      continueAsGuest,
      signOutToWelcome,
      switchDemoProfile: store.switchDemoProfile,
      resetDemoData: store.resetDemoData,
      grantDemoXp,
      vibeurCelebrationOpen,
      dismissVibeurCelebration,
      joinQuest,
      advanceQuestStep,
      completeQuest,
      createQuest,
      collectiveTeamsByQuestId,
      myPendingInvites,
      communityDirectory,
      createCollectiveQuest,
      joinCollectiveTeam,
      inviteCollectiveMembers,
      respondCollectiveInvite,
      submitCollectiveContribution,
      postCollectiveMessage,
      validateCollectiveQuest,
      toggleCommunityMembership,
      createPost,
      votePostPoll,
      reactToTarget,
      reactToPost,
      addComment,
      votePoll,
      createPoll,
      submittingPollId,
      pollVoteErrors,
      reactToDiscussion,
      createDiscussion,
      discussionsRefreshKey,
      triggerDiscussionsRefresh,
      leaderboardRefreshKey,
      triggerLeaderboardRefresh,
      discoverRefreshKey,
      triggerDiscoverRefresh,
      rankThresholds,
      saveAdminRankThresholds,
      resetAdminRankThresholds,
      sidequestRanksPageOpen,
      setSidequestRanksPageOpen,
      openSidequestRanksPage,
      hydrateDbNotifications: store.hydrateDbNotifications,
      refreshDbNotifications,
      toggleInterest,
      saveProfileCustomization,
      updateSafetySettings,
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
      dmThreadStates,
      dmPresenceByUserId,
      dmTypingByPartnerId,
      dmRealtimeStatus: dmRealtime.status,
      activeDmPartnerId,
      setActiveDmPartnerId,
      sendDirectMessage,
      editDirectMessage,
      markDmThreadRead,
      deleteDirectMessage,
      toggleDirectMessageReaction,
      togglePinDirectMessage,
      forwardDirectMessage,
      updateDmThreadState,
      uploadDmMedia,
      sendDmTyping,
    }),
    [
      store,
      userQuestProgress,
      userQuestSteps,
      userReactions,
      userPollVotes,
      pendingReportsCount,
      unreadDmCount,
      completedQuestsCount,
      userPostsCount,
      xpHistory,
      completedQuestsHistory,
      unlockedBadgesMap,
      centralizedProgression,
      refreshProgression,
      safetySettings,
      safetySaving,
      safetyReportsCount,
      activePillar,
      searchQuery,
      selectedCommunityId,
      theme,
      toggleTheme,
      locale,
      toggleLocale,
      t,
      localize,
      createOpen,
      createInitialTab,
      openCreateFor,
      closeCreate,
      reportTarget,
      contextDrawerOpen,
      openContextDrawer,
      closeContextDrawer,
      mobileChatOpen,
      toastMessage,
      showToast,
      authReady,
      authStatus,
      firebaseUser,
      needsCloudOnboarding,
      isCloudConnected,
      signInWithGoogle,
      signInWithProfile,
      registerAccount,
      continueAsGuest,
      signOutToWelcome,
      grantDemoXp,
      vibeurCelebrationOpen,
      dismissVibeurCelebration,
      joinQuest,
      advanceQuestStep,
      completeQuest,
      createQuest,
      collectiveTeamsByQuestId,
      myPendingInvites,
      communityDirectory,
      createCollectiveQuest,
      joinCollectiveTeam,
      inviteCollectiveMembers,
      respondCollectiveInvite,
      submitCollectiveContribution,
      postCollectiveMessage,
      validateCollectiveQuest,
      toggleCommunityMembership,
      createPost,
      votePostPoll,
      reactToTarget,
      reactToPost,
      addComment,
      votePoll,
      createPoll,
      submittingPollId,
      pollVoteErrors,
      reactToDiscussion,
      createDiscussion,
      discussionsRefreshKey,
      triggerDiscussionsRefresh,
      leaderboardRefreshKey,
      triggerLeaderboardRefresh,
      discoverRefreshKey,
      triggerDiscoverRefresh,
      rankThresholds,
      saveAdminRankThresholds,
      resetAdminRankThresholds,
      sidequestRanksPageOpen,
      openSidequestRanksPage,
      refreshDbNotifications,
      toggleInterest,
      saveProfileCustomization,
      updateSafetySettings,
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
      dmThreadStates,
      dmPresenceByUserId,
      dmTypingByPartnerId,
      dmRealtime.status,
      activeDmPartnerId,
      sendDirectMessage,
      editDirectMessage,
      markDmThreadRead,
      deleteDirectMessage,
      toggleDirectMessageReaction,
      togglePinDirectMessage,
      forwardDirectMessage,
      updateDmThreadState,
      uploadDmMedia,
      sendDmTyping,
    ]
  );

  return <VibeContext.Provider value={value}>{children}</VibeContext.Provider>;
}

export function useVibe(): VibeContextValue {
  const ctx = useContext(VibeContext);
  if (!ctx) {
    throw new Error('useVibe must be used within a VibeProvider');
  }
  return ctx;
}
