import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const userProfiles = pgTable('user_profiles', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  username: text('username').notNull(),
  displayName: text('display_name').notNull(),
  bio: text('bio').notNull().default(''),
  avatarUrl: text('avatar_url').notNull().default(''),
  bannerUrl: text('banner_url').notNull().default(''),
  bannerPreset: text('banner_preset').notNull().default('peach-fizz'),
  locationLabel: text('location_label').notNull().default(''),
  interestTags: jsonb('interest_tags').$type<string[]>().notNull().default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const xpEvents = pgTable(
  'xp_events',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull(),
    actionType: text('action_type').notNull(),
    sourceId: text('source_id').notNull(),
    labelFr: text('label_fr').notNull(),
    labelEn: text('label_en').notNull(),
    xpAmount: integer('xp_amount').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('xp_events_uid_action_source_idx').on(
      table.uid,
      table.actionType,
      table.sourceId
    ),
  ]
);

export const vibePointEvents = pgTable(
  'vibe_point_events',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull(),
    actionType: text('action_type').notNull(),
    sourceId: text('source_id').notNull(),
    labelFr: text('label_fr').notNull(),
    labelEn: text('label_en').notNull(),
    pointsAmount: integer('points_amount').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('vibe_point_events_uid_action_source_idx').on(
      table.uid,
      table.actionType,
      table.sourceId
    ),
  ]
);

export const completedQuests = pgTable(
  'completed_quests',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull(),
    questId: text('quest_id').notNull(),
    titleFr: text('title_fr').notNull(),
    titleEn: text('title_en').notNull(),
    scope: text('scope').notNull(),
    difficulty: text('difficulty').notNull(),
    category: text('category').notNull().default(''),
    xpAwarded: integer('xp_awarded').notNull(),
    completedAt: timestamp('completed_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('completed_quests_uid_quest_idx').on(table.uid, table.questId),
  ]
);

export const userBadges = pgTable(
  'user_badges',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull(),
    badgeId: text('badge_id').notNull(),
    rarity: text('rarity').notNull(),
    unlockedAt: timestamp('unlocked_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('user_badges_uid_badge_idx').on(table.uid, table.badgeId),
  ]
);

export const userSafetySettings = pgTable('user_safety_settings', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  birthDate: text('birth_date').notNull().default(''),
  profileVisibility: text('profile_visibility').notNull().default('community_members'),
  dmPolicy: text('dm_policy').notNull().default('mutuals_only'),
  commentPolicy: text('comment_policy').notNull().default('community_members'),
  communitiesVisibility: text('communities_visibility').notNull().default('community_members'),
  notifyMessages: boolean('notify_messages').notNull().default(true),
  notifyComments: boolean('notify_comments').notNull().default(true),
  notifyQuests: boolean('notify_quests').notNull().default(true),
  notifyCommunity: boolean('notify_community').notNull().default(true),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userBlocks = pgTable(
  'user_blocks',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull(),
    blockedUserId: text('blocked_user_id').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('user_blocks_uid_blocked_idx').on(table.uid, table.blockedUserId),
  ]
);

export const safetyReports = pgTable('safety_reports', {
  id: serial('id').primaryKey(),
  reporterUid: text('reporter_uid').notNull(),
  targetId: text('target_id').notNull(),
  targetType: text('target_type').notNull(),
  targetAuthorId: text('target_author_id').notNull(),
  targetExcerpt: text('target_excerpt').notNull().default(''),
  reason: text('reason').notNull(),
  details: text('details').notNull().default(''),
  status: text('status').notNull().default('pending'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export interface DbPollOptionConfig {
  id: string;
  labelFr: string;
  labelEn: string;
  baseVotes: number;
}

export const unfilteredPolls = pgTable('unfiltered_polls', {
  id: text('id').primaryKey(),
  creatorUid: text('creator_uid'),
  creatorId: text('creator_id'),
  creatorName: text('creator_name').notNull().default('Équipe VIBE'),
  creatorUsername: text('creator_username').notNull().default('vibe.editorial'),
  category: text('category').notNull().default('society'),
  durationHours: integer('duration_hours').notNull().default(24),
  expiresAt: timestamp('expires_at'),
  normalizedQuestion: text('normalized_question').notNull().default(''),
  questionFr: text('question_fr').notNull(),
  questionEn: text('question_en').notNull(),
  contextFr: text('context_fr').notNull().default(''),
  contextEn: text('context_en').notNull().default(''),
  isQuestionOfTheDay: boolean('is_question_of_the_day').notNull().default(false),
  sensitivity: text('sensitivity').notNull().default('standard'),
  closesLabelFr: text('closes_label_fr').notNull().default(''),
  closesLabelEn: text('closes_label_en').notNull().default(''),
  hideResultsBeforeVote: boolean('hide_results_before_vote').notNull().default(true),
  isClosed: boolean('is_closed').notNull().default(false),
  status: text('status').notNull().default('active'),
  optionsJson: jsonb('options_json').$type<DbPollOptionConfig[]>().notNull(),
  reactionsJson: jsonb('reactions_json')
    .$type<{ spark: number; clap: number; fire: number }>()
    .notNull()
    .default({ spark: 0, clap: 0, fire: 0 }),
  sortOrder: integer('sort_order').notNull().default(0),
  closedAt: timestamp('closed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const unfilteredPollOptions = pgTable(
  'unfiltered_poll_options',
  {
    id: serial('id').primaryKey(),
    pollId: text('poll_id').notNull(),
    optionId: text('option_id').notNull(),
    labelFr: text('label_fr').notNull(),
    labelEn: text('label_en').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('unfiltered_poll_options_poll_opt_idx').on(table.pollId, table.optionId),
  ]
);

export const unfilteredPollVotes = pgTable(
  'unfiltered_poll_votes',
  {
    id: serial('id').primaryKey(),
    pollId: text('poll_id').notNull(),
    voterUid: text('voter_uid').notNull(),
    optionId: text('option_id').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('unfiltered_poll_votes_poll_voter_idx').on(table.pollId, table.voterUid),
  ]
);

export const unfilteredDiscussions = pgTable('unfiltered_discussions', {
  id: text('id').primaryKey(),
  authorUid: text('author_uid').notNull(),
  authorId: text('author_id').notNull(),
  authorName: text('author_name').notNull().default('Membre VIBE'),
  authorUsername: text('author_username').notNull().default('membre.vibe'),
  authorXp: integer('author_xp').notNull().default(0),
  category: text('category').notNull().default('general'),
  isDailyQuestion: boolean('is_daily_question').notNull().default(false),
  titleFr: text('title_fr').notNull(),
  titleEn: text('title_en').notNull(),
  promptFr: text('prompt_fr').notNull(),
  promptEn: text('prompt_en').notNull(),
  sensitivity: text('sensitivity').notNull().default('standard'),
  isModerated: boolean('is_moderated').notNull().default(true),
  status: text('status').notNull().default('active'),
  baseReactionsJson: jsonb('base_reactions_json')
    .$type<{ spark: number; clap: number; fire: number }>()
    .notNull()
    .default({ spark: 0, clap: 0, fire: 0 }),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const unfilteredDiscussionComments = pgTable('unfiltered_discussion_comments', {
  id: text('id').primaryKey(),
  discussionId: text('discussion_id').notNull(),
  parentCommentId: text('parent_comment_id'),
  authorUid: text('author_uid').notNull(),
  authorId: text('author_id').notNull(),
  authorName: text('author_name').notNull().default('Membre VIBE'),
  authorUsername: text('author_username').notNull().default('membre.vibe'),
  authorXp: integer('author_xp').notNull().default(0),
  body: text('body').notNull(),
  status: text('status').notNull().default('active'),
  editedAt: timestamp('edited_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const unfilteredDiscussionReactions = pgTable(
  'unfiltered_discussion_reactions',
  {
    id: serial('id').primaryKey(),
    targetType: text('target_type').notNull(), // 'discussion' | 'comment'
    targetId: text('target_id').notNull(),
    userUid: text('user_uid').notNull(),
    kind: text('kind').notNull(), // 'spark' | 'clap' | 'fire'
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('unfiltered_disc_reactions_target_user_idx').on(
      table.targetType,
      table.targetId,
      table.userUid
    ),
  ]
);

export const unfilteredDiscussionFollows = pgTable(
  'unfiltered_discussion_follows',
  {
    id: serial('id').primaryKey(),
    discussionId: text('discussion_id').notNull(),
    userUid: text('user_uid').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('unfiltered_disc_follows_disc_user_idx').on(table.discussionId, table.userUid),
  ]
);

export const unfilteredHiddenContents = pgTable(
  'unfiltered_hidden_contents',
  {
    id: serial('id').primaryKey(),
    userUid: text('user_uid').notNull(), // userUid or '__global__'
    targetType: text('target_type').notNull(), // 'discussion' | 'comment'
    targetId: text('target_id').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('unfiltered_hidden_user_target_idx').on(
      table.userUid,
      table.targetType,
      table.targetId
    ),
  ]
);

export const userNotifications = pgTable('user_notifications', {
  id: text('id').primaryKey(),
  recipientUid: text('recipient_uid').notNull(),
  type: text('type').notNull(), // 'discussion_reply' | 'comment_reply'
  discussionId: text('discussion_id').notNull(),
  commentId: text('comment_id').notNull(),
  actorUid: text('actor_uid').notNull(),
  actorName: text('actor_name').notNull(),
  messageFr: text('message_fr').notNull(),
  messageEn: text('message_en').notNull(),
  read: boolean('read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export interface DbQuestConditionItem {
  fr: string;
  en: string;
}

export const sidequestQuests = pgTable('sidequest_quests', {
  id: text('id').primaryKey(),
  creatorUid: text('creator_uid').notNull(),
  creatorId: text('creator_id').notNull(),
  titleFr: text('title_fr').notNull(),
  titleEn: text('title_en').notNull(),
  descriptionFr: text('description_fr').notNull(),
  descriptionEn: text('description_en').notNull(),
  detailedDescriptionFr: text('detailed_description_fr').notNull().default(''),
  detailedDescriptionEn: text('detailed_description_en').notNull().default(''),
  scope: text('scope').notNull().default('daily'),
  difficulty: text('difficulty').notNull().default('easy'),
  category: text('category').notNull().default('Communauté'),
  xpReward: integer('xp_reward').notNull().default(5),
  durationLabelFr: text('duration_label_fr').notNull().default('48 heures'),
  durationLabelEn: text('duration_label_en').notNull().default('48 hours'),
  deadlineLabelFr: text('deadline_label_fr').notNull().default('48 heures'),
  deadlineLabelEn: text('deadline_label_en').notNull().default('48 hours'),
  expiresAt: timestamp('expires_at'),
  objectiveLabelFr: text('objective_label_fr').notNull().default(''),
  objectiveLabelEn: text('objective_label_en').notNull().default(''),
  targetSteps: integer('target_steps').notNull().default(1),
  conditionsJson: jsonb('conditions_json').$type<DbQuestConditionItem[]>().notNull().default([]),
  isCollective: boolean('is_collective').notNull().default(false),
  collectiveCadence: text('collective_cadence'),
  communityId: text('community_id'),
  participantsBase: integer('participants_base').notNull().default(0),
  isArchived: boolean('is_archived').notNull().default(false),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const sidequestQuestProgress = pgTable(
  'sidequest_quest_progress',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull(),
    questId: text('quest_id').notNull(),
    status: text('status').notNull().default('in_progress'), // 'in_progress' | 'completed'
    currentStep: integer('current_step').notNull().default(0),
    targetSteps: integer('target_steps').notNull().default(1),
    joinedAt: timestamp('joined_at').defaultNow().notNull(),
    completedAt: timestamp('completed_at'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('sidequest_quest_progress_uid_quest_idx').on(table.uid, table.questId),
  ]
);

export const sidequestTeams = pgTable('sidequest_teams', {
  id: text('id').primaryKey(),
  questId: text('quest_id').notNull().unique(),
  teamName: text('team_name').notNull(),
  communityId: text('community_id'),
  creatorUid: text('creator_uid').notNull(),
  status: text('status').notNull().default('active'), // 'active' | 'completed'
  rewardDistributed: boolean('reward_distributed').notNull().default(false),
  collectiveSteps: integer('collective_steps').notNull().default(0),
  completedAt: timestamp('completed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const sidequestTeamMembers = pgTable(
  'sidequest_team_members',
  {
    id: serial('id').primaryKey(),
    teamId: text('team_id').notNull(),
    questId: text('quest_id').notNull(),
    uid: text('uid').notNull(),
    profileId: text('profile_id').notNull(),
    displayName: text('display_name').notNull(),
    username: text('username').notNull(),
    avatarUrl: text('avatar_url').notNull().default(''),
    role: text('role').notNull().default('member'), // 'leader' | 'member'
    contributionsCount: integer('contributions_count').notNull().default(0),
    stepsContributed: integer('steps_contributed').notNull().default(0),
    joinedAt: timestamp('joined_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('sidequest_team_members_team_uid_idx').on(table.teamId, table.uid),
  ]
);

export const sidequestTeamInvites = pgTable(
  'sidequest_team_invites',
  {
    id: text('id').primaryKey(),
    teamId: text('team_id').notNull(),
    questId: text('quest_id').notNull(),
    communityId: text('community_id'),
    inviterUid: text('inviter_uid').notNull(),
    inviterName: text('inviter_name').notNull(),
    inviteeUid: text('invitee_uid').notNull(),
    inviteeId: text('invitee_id').notNull(),
    inviteeName: text('invitee_name').notNull(),
    inviteeUsername: text('invitee_username').notNull(),
    status: text('status').notNull().default('pending'), // 'pending' | 'accepted' | 'declined'
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('sidequest_team_invites_team_invitee_idx').on(table.teamId, table.inviteeUid),
  ]
);

export const sidequestCollectiveContributions = pgTable('sidequest_collective_contributions', {
  id: text('id').primaryKey(),
  teamId: text('team_id').notNull(),
  questId: text('quest_id').notNull(),
  contributorUid: text('contributor_uid').notNull(),
  contributorId: text('contributor_id').notNull(),
  contributorName: text('contributor_name').notNull(),
  contributorUsername: text('contributor_username').notNull(),
  proofType: text('proof_type').notNull(),
  proofSummary: text('proof_summary').notNull(),
  verificationCode: text('verification_code').notNull(),
  stepsDelta: integer('steps_delta').notNull().default(1),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const sidequestCollectiveMessages = pgTable('sidequest_collective_messages', {
  id: text('id').primaryKey(),
  teamId: text('team_id').notNull(),
  questId: text('quest_id').notNull(),
  authorUid: text('author_uid').notNull(),
  authorId: text('author_id').notNull(),
  authorName: text('author_name').notNull(),
  authorUsername: text('author_username').notNull(),
  authorAvatarUrl: text('author_avatar_url').notNull().default(''),
  body: text('body').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const sidequestQuestRewards = pgTable(
  'sidequest_quest_rewards',
  {
    id: serial('id').primaryKey(),
    questId: text('quest_id').notNull(),
    teamId: text('team_id').notNull(),
    uid: text('uid').notNull(),
    xpAwarded: integer('xp_awarded').notNull(),
    distributedAt: timestamp('distributed_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('sidequest_quest_rewards_quest_uid_idx').on(table.questId, table.uid),
  ]
);

export const userCommunityMemberships = pgTable(
  'user_community_memberships',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull(),
    communityId: text('community_id').notNull(),
    joinedAt: timestamp('joined_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('user_community_memberships_uid_comm_idx').on(table.uid, table.communityId),
  ]
);

export const userFriendships = pgTable(
  'user_friendships',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull(),
    friendUid: text('friend_uid').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('user_friendships_uid_friend_idx').on(table.uid, table.friendUid),
  ]
);

export const sidequestRankConfig = pgTable('sidequest_rank_config', {
  tier: text('tier').primaryKey(),
  minXp: integer('min_xp').notNull(),
  updatedByUid: text('updated_by_uid'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const discoverCommunities = pgTable('discover_communities', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  nameFr: text('name_fr').notNull(),
  nameEn: text('name_en').notNull(),
  descriptionFr: text('description_fr').notNull(),
  descriptionEn: text('description_en').notNull(),
  coverUrl: text('cover_url').notNull().default(''),
  accentColor: text('accent_color').notNull().default('violet'),
  category: text('category').notNull().default('creative'),
  interestIdsJson: jsonb('interest_ids_json').$type<string[]>().notNull().default([]),
  privacyLevel: text('privacy_level').notNull().default('public'),
  isMinorSafe: boolean('is_minor_safe').notNull().default(true),
  memberCountBase: integer('member_count_base').notNull().default(120),
  activeRecentBase: integer('active_recent_base').notNull().default(24),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const discoverCommunityEvents = pgTable('discover_community_events', {
  id: text('id').primaryKey(),
  communityId: text('community_id').notNull(),
  creatorUid: text('creator_uid').notNull().default('system'),
  creatorName: text('creator_name').notNull().default('Communauté VIBE'),
  eventType: text('event_type').notNull().default('online_event'),
  titleFr: text('title_fr').notNull(),
  titleEn: text('title_en').notNull(),
  descriptionFr: text('description_fr').notNull(),
  descriptionEn: text('description_en').notNull(),
  imageUrl: text('image_url').notNull().default(''),
  locationLabel: text('location_label').notNull().default('En ligne · VIBE'),
  timezone: text('timezone').notNull().default('Europe/Paris'),
  supervisionLabelFr: text('supervision_label_fr').notNull().default(''),
  supervisionLabelEn: text('supervision_label_en').notNull().default(''),
  startsAt: timestamp('starts_at').notNull(),
  endsAt: timestamp('ends_at'),
  category: text('category').notNull().default('creative'),
  isMinorSafe: boolean('is_minor_safe').notNull().default(true),
  attendeesBase: integer('attendees_base').notNull().default(18),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const discoverEventRsvps = pgTable(
  'discover_event_rsvps',
  {
    id: serial('id').primaryKey(),
    eventId: text('event_id').notNull(),
    uid: text('uid').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('discover_event_rsvps_event_uid_idx').on(table.eventId, table.uid),
  ]
);

export const discoverEventReminders = pgTable(
  'discover_event_reminders',
  {
    id: serial('id').primaryKey(),
    eventId: text('event_id').notNull(),
    uid: text('uid').notNull(),
    leadMinutes: integer('lead_minutes').notNull().default(60),
    enabled: boolean('enabled').notNull().default(true),
    notifiedAt: timestamp('notified_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('discover_event_reminders_event_uid_idx').on(table.eventId, table.uid),
  ]
);

export const discoverCommunityPosts = pgTable('discover_community_posts', {
  id: text('id').primaryKey(),
  communityId: text('community_id').notNull(),
  authorUid: text('author_uid').notNull(),
  authorId: text('author_id').notNull(),
  authorName: text('author_name').notNull(),
  authorUsername: text('author_username').notNull(),
  authorAvatarUrl: text('author_avatar_url').notNull().default(''),
  contentFr: text('content_fr').notNull(),
  contentEn: text('content_en').notNull(),
  imageUrl: text('image_url').notNull().default(''),
  reactionsCount: integer('reactions_count').notNull().default(0),
  commentsCount: integer('comments_count').notNull().default(0),
  sensitivity: text('sensitivity').notNull().default('standard'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const discoverSearchHistory = pgTable('discover_search_history', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull(),
  query: text('query').notNull(),
  normalizedQuery: text('normalized_query').notNull(),
  kind: text('kind').notNull().default('query'),
  targetId: text('target_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export interface DbDmAttachmentPayload {
  kind: 'audio' | 'image' | 'video' | 'document' | 'post';
  url?: string;
  durationSec?: number;
  waveform?: number[];
  mimeType?: string;
  attachmentId?: string;
  name?: string;
  sizeBytes?: number;
  extension?: string;
  postId?: string;
  authorId?: string;
  authorName?: string;
  authorUsername?: string;
  communityName?: string;
  excerpt?: string;
  imageUrl?: string;
  createdAt?: string;
}

export interface DbDmReplyPreviewPayload {
  messageId: string;
  senderId: string;
  senderName: string;
  excerpt: string;
  attachmentKind?: 'audio' | 'image' | 'video' | 'document' | 'post';
}

export interface DbDmForwardMetaPayload {
  originalMessageId: string;
  originalSenderName: string;
}

export const dmMessages = pgTable('dm_messages', {
  id: text('id').primaryKey(),
  threadId: text('thread_id').notNull(),
  senderUid: text('sender_uid').notNull(),
  recipientUid: text('recipient_uid').notNull(),
  senderId: text('sender_id').notNull(),
  recipientId: text('recipient_id').notNull(),
  body: text('body').notNull().default(''),
  attachmentJson: jsonb('attachment_json').$type<DbDmAttachmentPayload | null>(),
  replyPreviewJson: jsonb('reply_preview_json').$type<DbDmReplyPreviewPayload | null>(),
  forwardedFromJson: jsonb('forwarded_from_json').$type<DbDmForwardMetaPayload | null>(),
  reactionsJson: jsonb('reactions_json').$type<Record<string, string[]>>().notNull().default({}),
  deliveredAt: timestamp('delivered_at'),
  read: boolean('read').notNull().default(false),
  readAt: timestamp('read_at'),
  editedAt: timestamp('edited_at'),
  pinnedInThread: boolean('pinned_in_thread').notNull().default(false),
  pinnedBy: text('pinned_by'),
  status: text('status').notNull().default('active'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const dmThreadPrefs = pgTable(
  'dm_thread_prefs',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull(),
    partnerId: text('partner_id').notNull(),
    pinned: boolean('pinned').notNull().default(false),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('dm_thread_prefs_uid_partner_idx').on(table.uid, table.partnerId),
  ]
);

export const dmPresence = pgTable('dm_presence', {
  uid: text('uid').primaryKey(),
  profileId: text('profile_id').notNull(),
  showLastActive: boolean('show_last_active').notNull().default(true),
  lastActiveAt: timestamp('last_active_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const dmAttachments = pgTable('dm_attachments', {
  id: text('id').primaryKey(),
  uploaderUid: text('uploader_uid').notNull(),
  threadId: text('thread_id').notNull(),
  kind: text('kind').notNull(),
  mimeType: text('mime_type').notNull(),
  fileName: text('file_name').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  dataBase64: text('data_base64').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export type UserProfileRow = typeof userProfiles.$inferSelect;
export type NewUserProfileRow = typeof userProfiles.$inferInsert;
export type XpEventRow = typeof xpEvents.$inferSelect;
export type VibePointEventRow = typeof vibePointEvents.$inferSelect;
export type CompletedQuestRow = typeof completedQuests.$inferSelect;
export type UserBadgeRow = typeof userBadges.$inferSelect;
export type UserSafetySettingsRow = typeof userSafetySettings.$inferSelect;
export type UserBlockRow = typeof userBlocks.$inferSelect;
export type SafetyReportRow = typeof safetyReports.$inferSelect;
export type UnfilteredPollRow = typeof unfilteredPolls.$inferSelect;
export type UnfilteredPollOptionRow = typeof unfilteredPollOptions.$inferSelect;
export type UnfilteredPollVoteRow = typeof unfilteredPollVotes.$inferSelect;
export type UnfilteredDiscussionRow = typeof unfilteredDiscussions.$inferSelect;
export type UnfilteredDiscussionCommentRow = typeof unfilteredDiscussionComments.$inferSelect;
export type UnfilteredDiscussionReactionRow = typeof unfilteredDiscussionReactions.$inferSelect;
export type UnfilteredDiscussionFollowRow = typeof unfilteredDiscussionFollows.$inferSelect;
export type UnfilteredHiddenContentRow = typeof unfilteredHiddenContents.$inferSelect;
export type UserNotificationRow = typeof userNotifications.$inferSelect;
export type SidequestQuestRow = typeof sidequestQuests.$inferSelect;
export type SidequestQuestProgressRow = typeof sidequestQuestProgress.$inferSelect;
export type SidequestTeamRow = typeof sidequestTeams.$inferSelect;
export type SidequestTeamMemberRow = typeof sidequestTeamMembers.$inferSelect;
export type SidequestTeamInviteRow = typeof sidequestTeamInvites.$inferSelect;
export type SidequestCollectiveContributionRow = typeof sidequestCollectiveContributions.$inferSelect;
export type SidequestCollectiveMessageRow = typeof sidequestCollectiveMessages.$inferSelect;
export type SidequestQuestRewardRow = typeof sidequestQuestRewards.$inferSelect;
export type UserCommunityMembershipRow = typeof userCommunityMemberships.$inferSelect;
export type UserFriendshipRow = typeof userFriendships.$inferSelect;
export type SidequestRankConfigRow = typeof sidequestRankConfig.$inferSelect;
export type DiscoverCommunityRow = typeof discoverCommunities.$inferSelect;
export type DiscoverCommunityEventRow = typeof discoverCommunityEvents.$inferSelect;
export type DiscoverEventRsvpRow = typeof discoverEventRsvps.$inferSelect;
export type DiscoverEventReminderRow = typeof discoverEventReminders.$inferSelect;
export type DiscoverCommunityPostRow = typeof discoverCommunityPosts.$inferSelect;
export type DiscoverSearchHistoryRow = typeof discoverSearchHistory.$inferSelect;
export type DmMessageRow = typeof dmMessages.$inferSelect;
export type DmThreadPrefRow = typeof dmThreadPrefs.$inferSelect;
export type DmPresenceRow = typeof dmPresence.$inferSelect;
export type DmAttachmentRow = typeof dmAttachments.$inferSelect;

