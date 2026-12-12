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

export type QuestScope = 'daily' | 'weekly' | 'global' | 'friend';
export type QuestDifficulty = 'easy' | 'medium' | 'hard';
export type QuestStatus = 'open' | 'joined' | 'completed';

export interface Quest {
  id: string;
  title: LocalizedText | string;
  description: LocalizedText | string;
  scope: QuestScope;
  difficulty: QuestDifficulty;
  xpReward: number;
  creatorId: string;
  participantsCount: number;
  category: string;
  deadlineLabel: LocalizedText;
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

export interface DiscussionTopic {
  id: string;
  authorId: string;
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
    }
  | {
      kind: 'image';
      url: string;
      name: string;
      sizeBytes: number;
    }
  | {
      kind: 'document';
      url: string;
      name: string;
      extension: string;
      sizeBytes: number;
      mimeType?: string;
    };

export type DirectMessageReactionMap = Record<string, string[]>;

export interface DirectMessage {
  id: string;
  threadId: string;
  senderId: string;
  recipientId: string;
  body: string;
  attachment?: DirectMessageAttachment;
  reactions?: DirectMessageReactionMap;
  createdAt: string;
  read: boolean;
  status: 'active' | 'deleted';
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
  reactions: Record<string, Record<string, ReactionKind>>;
  pollVotes: Record<string, Record<string, string>>;
  postTimestamps: Record<string, number[]>;
  dailyPostXp: Record<string, DailyXpCounter>;
}
