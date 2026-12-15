export type Locale = 'fr' | 'en';
export type ThemeMode = 'dark' | 'light';
export type PillarId = 'sidequest' | 'vibe' | 'discover' | 'messages' | 'unfiltered' | 'profile' | 'admin';

export type AgeGroup = '15-17' | '18-30';
export type UserRole = 'member' | 'moderator' | 'admin';
export type SensitivityLevel = 'standard' | 'mature_18_plus';

export interface LocalizedText {
  fr: string;
  en: string;
}

export interface Profile {
  id: string;
  username: string;
  displayName: string;
  birthDate: string;
  role: UserRole;
  avatarUrl: string;
  bannerUrl?: string;
  bannerPreset?: 'peach-fizz' | 'lavender-cloud' | 'mint-studio' | 'butter-pop' | 'sky-candy';
  bio: LocalizedText;
  city: string;
  locationLabel?: string;
  xp: number;
  streakDays: number;
  interests: string[];
  interestTags?: string[];
  joinedCommunityIds: string[];
  friendIds: string[];
  blockedUserIds: string[];
  dmPolicy: 'mutuals_only' | 'community_members' | 'restricted_minor' | 'nobody';
  safetySettings?: {
    profileVisibility: 'public' | 'community_members' | 'mutuals_only' | 'private';
    dmPolicy: 'mutuals_only' | 'community_members' | 'restricted_minor' | 'nobody';
    commentPolicy: 'everyone' | 'community_members' | 'mutuals_only' | 'nobody';
    communitiesVisibility: 'public' | 'community_members' | 'mutuals_only' | 'private';
    notifications: {
      messages: boolean;
      comments: boolean;
      quests: boolean;
      community: boolean;
    };
  };
  isSuspended?: boolean;
}

export interface Interest {
  id: string;
  label: LocalizedText;
  category: 'creative' | 'music' | 'tech' | 'sport' | 'culture';
}

export interface Community {
  id: string;
  slug: string;
  name: LocalizedText;
  description: LocalizedText;
  coverUrl?: string;
  interestIds: string[];
  memberCount: number;
  isMinorSafe: boolean;
  accentColor: 'violet' | 'mint' | 'coral';
}

export type ReactionKind = 'spark' | 'clap' | 'fire';

export interface PostPollOption {
  id: string;
  label: string;
  votes: number;
}

export interface PostAttachments {
  imageUrl?: string;
  audioBpm?: number;
  audioLabel?: LocalizedText | string;
  linkedQuestId?: string;
  linkedQuestXp?: number;
  pollOptions?: PostPollOption[];
}

export interface Post {
  id: string;
  authorId: string;
  communityId: string;
  content: LocalizedText | string;
  imageUrl?: string;
  audioBpm?: number;
  audioLabel?: LocalizedText | string;
  linkedQuestId?: string;
  linkedQuestXp?: number;
  pollOptions?: PostPollOption[];
  createdAt: string;
  reactions: Record<ReactionKind, number>;
  sensitivity: SensitivityLevel;
  status: 'active' | 'hidden' | 'deleted';
}

export interface Comment {
  id: string;
  targetId: string;
  targetType: 'post' | 'discussion';
  authorId: string;
  body: string;
  createdAt: string;
  status: 'active' | 'deleted';
}

export type QuestScope = 'daily' | 'weekly' | 'global' | 'friend' | 'event';
export type QuestDifficulty = 'easy' | 'medium' | 'hard' | 'extreme';
export type QuestStatus = 'open' | 'joined' | 'completed' | 'expired';
export type CollectiveQuestCadence = 'daily' | 'weekly' | 'event';

export interface Quest {
  id: string;
  title: LocalizedText | string;
  description: LocalizedText | string;
  detailedDescription?: LocalizedText | string;
  scope: QuestScope;
  difficulty: QuestDifficulty;
  xpReward: number;
  creatorId: string;
  participantsCount: number;
  category: string;
  deadlineLabel: LocalizedText;
  durationLabel?: LocalizedText | string;
  expiresAt?: string | null;
  objectiveLabel?: LocalizedText | string;
  targetSteps?: number;
  conditions?: Array<LocalizedText | string>;
  isCollective?: boolean;
  collectiveCadence?: CollectiveQuestCadence | null;
  communityId?: string | null;
  isArchived?: boolean;
}

export interface Achievement {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  xpThreshold?: number;
  questsRequired?: number;
  postsRequired?: number;
  tier: 'bronze' | 'silver' | 'gold';
}

export interface PollOption {
  id: string;
  label: LocalizedText;
  votes: number;
}

export interface Poll {
  id: string;
  authorId?: string;
  creatorId?: string | null;
  creatorName?: string;
  creatorUsername?: string;
  category?: string;
  durationHours?: number;
  expiresAt?: string;
  question: LocalizedText;
  context: LocalizedText;
  isQuestionOfTheDay: boolean;
  sensitivity: SensitivityLevel;
  closesLabel: LocalizedText;
  hideResultsBeforeVote?: boolean;
  isClosed?: boolean;
  closedAt?: string;
  totalParticipants?: number;
  options: PollOption[];
  reactions: Record<ReactionKind, number>;
  status: 'active' | 'hidden' | 'deleted';
}

export type DiscussionCategory =
  | 'gaming'
  | 'music'
  | 'tech'
  | 'creation'
  | 'society'
  | 'lifestyle'
  | 'general';

export interface DiscussionTopic {
  id: string;
  authorId: string;
  category?: DiscussionCategory;
  isDailyQuestion?: boolean;
  title: LocalizedText | string;
  prompt: LocalizedText | string;
  sensitivity: SensitivityLevel;
  isModerated: boolean;
  createdAt: string;
  reactions: Record<ReactionKind, number>;
  status: 'active' | 'hidden' | 'deleted';
}

export type ReportTargetType = 'post' | 'comment' | 'poll' | 'discussion' | 'user';
export type ReportReason = 'harassment' | 'spam' | 'unsafe_minor' | 'misinformation';
export type ReportStatus = 'pending' | 'resolved_hidden' | 'dismissed';

export interface Report {
  id: string;
  reporterId: string;
  targetId: string;
  targetType: ReportTargetType;
  targetAuthorId: string;
  targetExcerpt: string;
  reason: ReportReason;
  details: string;
  createdAt: string;
  status: ReportStatus;
}

export interface ModerationLog {
  id: string;
  moderatorId: string;
  action: 'hide_content' | 'dismiss_report' | 'restore_content' | 'suspend_user' | 'unsuspend_user' | 'archive_quest';
  targetLabel: LocalizedText | string;
  reason: LocalizedText | string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  message: LocalizedText;
  createdAt: string;
  read: boolean;
}

export type DirectMessageAttachment =
  | {
      kind: 'audio';
      url: string;
      durationSec: number;
      waveform: number[];
      mimeType?: string;
      sizeBytes?: number;
    }
  | {
      kind: 'image';
      url: string;
      name: string;
      sizeBytes: number;
      mimeType?: string;
    }
  | {
      kind: 'video';
      url: string;
      name: string;
      sizeBytes: number;
      durationSec?: number;
      mimeType?: string;
    }
  | {
      kind: 'document';
      url: string;
      name: string;
      extension: string;
      sizeBytes: number;
      mimeType?: string;
    }
  | {
      kind: 'vibe_post';
      postId: string;
      authorId: string;
      authorName: string;
      authorUsername: string;
      communityId: string;
      communityName: string;
      excerpt: string;
      imageUrl?: string;
      audioBpm?: number;
      audioLabel?: string;
    };

export type DirectMessageReactionMap = Record<string, string[]>;

export type DirectMessageDeliveryStatus = 'sent' | 'delivered' | 'read';

export interface DirectMessageReplySnapshot {
  messageId: string;
  senderId: string;
  senderName: string;
  excerpt: string;
  attachmentKind?: DirectMessageAttachment['kind'];
}

export interface DirectMessageForwardMeta {
  messageId: string;
  originalSenderName: string;
}

export interface DirectMessage {
  id: string;
  threadId: string;
  senderId: string;
  recipientId: string;
  body: string;
  attachment?: DirectMessageAttachment;
  reactions?: DirectMessageReactionMap;
  replyTo?: DirectMessageReplySnapshot;
  forwardedFrom?: DirectMessageForwardMeta;
  deliveryStatus?: DirectMessageDeliveryStatus;
  deliveredAt?: string;
  readAt?: string;
  editedAt?: string;
  isPinned?: boolean;
  pinnedAt?: string;
  pinnedById?: string;
  createdAt: string;
  read: boolean;
  status: 'active' | 'deleted';
}

export interface DmThreadState {
  threadId: string;
  partnerId: string;
  isPinned: boolean;
  pinnedAt?: string;
  isMuted: boolean;
  isArchived: boolean;
  lastReadAt?: string;
}

export interface DmPresenceInfo {
  userId: string;
  isOnline: boolean;
  lastActiveAt?: string | null;
  canSeeLastActive: boolean;
}

export interface DailyXpCounter {
  date: string;
  xp: number;
}

export interface VibeDemoState {
  schemaVersion: number;
  currentUserId: string;
  profiles: Profile[];
  interests: Interest[];
  communities: Community[];
  posts: Post[];
  comments: Comment[];
  quests: Quest[];
  achievements: Achievement[];
  polls: Poll[];
  discussions: DiscussionTopic[];
  reports: Report[];
  moderationLogs: ModerationLog[];
  notifications: AppNotification[];
  directMessages: DirectMessage[];
  questProgress: Record<string, Record<string, QuestStatus>>;
  questStepProgress?: Record<string, Record<string, number>>;
  reactions: Record<string, Record<string, ReactionKind>>;
  pollVotes: Record<string, Record<string, string>>;
  postTimestamps: Record<string, number[]>;
  dailyPostXp: Record<string, DailyXpCounter>;
}
