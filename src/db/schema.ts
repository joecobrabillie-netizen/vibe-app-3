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

export type UserProfileRow = typeof userProfiles.$inferSelect;
export type NewUserProfileRow = typeof userProfiles.$inferInsert;
export type XpEventRow = typeof xpEvents.$inferSelect;
export type CompletedQuestRow = typeof completedQuests.$inferSelect;
export type UserBadgeRow = typeof userBadges.$inferSelect;
export type UserSafetySettingsRow = typeof userSafetySettings.$inferSelect;
export type UserBlockRow = typeof userBlocks.$inferSelect;
export type SafetyReportRow = typeof safetyReports.$inferSelect;
export type UnfilteredPollRow = typeof unfilteredPolls.$inferSelect;
export type UnfilteredPollOptionRow = typeof unfilteredPollOptions.$inferSelect;
export type UnfilteredPollVoteRow = typeof unfilteredPollVotes.$inferSelect;
