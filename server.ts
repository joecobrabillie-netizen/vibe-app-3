import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerMessagesServer } from './src/server/messagesServer.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { adminAuth } from './src/lib/firebase-admin.ts';
import { getUserProfileByUid, upsertUserProfile } from './src/db/profiles.ts';
import {
  awardStarterBonusInDb,
  getUserProgression,
  recordRealXpEvent,
  syncUnlockedBadgesInDb,
} from './src/db/progression.ts';
import {
  addUserBlockInDb,
  createSafetyReportInDb,
  getUserSafetyRecord,
  getUserSafetySnapshot,
  removeUserBlockInDb,
  upsertUserSafetySettings,
} from './src/db/safety.ts';
import {
  validateProfileCustomizationDraft,
  type BannerPresetId,
  type ProfileCustomizationDraft,
} from './src/logic/profileCustomization.ts';
import { validateRealXpEventPayload } from './src/logic/progression.ts';
import {
  DEMO_AUTHORITATIVE_BIRTHDATES,
  evaluateSafetyAccess,
  validateAndEnforceSafetySettings,
  validateSafetyReportPayload,
  type SafetyAccessAction,
} from './src/logic/safetyPolicy.ts';
import { getAgeGroup } from './src/logic/vibeRules.ts';
import {
  castUnfilteredPollVote,
  createUnfilteredPollInDb,
  getUnfilteredPollsSnapshot,
} from './src/db/polls.ts';
import {
  validateCreatePollInput,
  validatePollVoteInput,
} from './src/logic/unfilteredPolls.ts';
import {
  addDiscussionCommentInDb,
  createDiscussionInDb,
  deleteDiscussionCommentInDb,
  getDiscussionsPage,
  getUserNotificationsInDb,
  hideUnfilteredContentInDb,
  markUserNotificationsReadInDb,
  toggleDiscussionFollowInDb,
  toggleDiscussionReactionInDb,
  updateDiscussionCommentInDb,
  type DiscussionDbActor,
} from './src/db/discussions.ts';
import {
  DISCUSSIONS_PAGE_SIZE,
  isValidReactionKind,
  normalizeDiscussionCategoryFilter,
  normalizeDiscussionFilter,
  validateCreateDiscussionInput,
  validateDiscussionCommentInput,
} from './src/logic/unfilteredDiscussions.ts';
import {
  advanceSidequestStepInDb,
  completeSidequestInDb,
  createSidequestInDb,
  getSidequestsSnapshot,
  joinSidequestInDb,
} from './src/db/sidequests.ts';
import {
  createCollectiveQuestInDb,
  inviteCommunityMembersInDb,
  joinCollectiveTeamInDb,
  postCollectiveMessageInDb,
  respondToCollectiveInviteInDb,
  submitCollectiveContributionInDb,
  validateCollectiveQuestInDb,
  type CollectiveActor,
} from './src/db/collectiveQuests.ts';
import type { CreateCollectiveQuestInput } from './src/logic/collectiveQuests.ts';
import type { CreateSidequestInput } from './src/logic/sidequests.ts';
import {
  ensureAuthenticatedUserLeaderboardPresence,
  getSidequestLeaderboardSnapshot,
  syncUserCommunityMembershipInDb,
} from './src/db/leaderboard.ts';
import {
  normalizeLeaderboardPeriod,
  normalizeLeaderboardScope,
} from './src/logic/leaderboard.ts';
import {
  getRankConfigFromDb,
  resetRankThresholdsInDb,
  updateRankThresholdsInDb,
} from './src/db/ranks.ts';
import {
  deleteDiscoverSearchHistoryInDb,
  getCommunityDetailInDb,
  getDiscoverRecommendationsInDb,
  getDiscoverSearchHistoryInDb,
  recordDiscoverSearchHistoryInDb,
  searchDiscoverInDb,
  SEED_DISCOVER_COMMUNITIES,
  toggleCommunityEventRsvpInDb,
} from './src/db/discover.ts';
import {
  DISCOVER_PAGE_SIZE,
  normalizeDiscoverCategory,
  type DiscoverRecommendationSectionId,
  type DiscoverSearchEntityKind,
} from './src/logic/discover.ts';
import {
  getDiscoverEventDetailInDb,
  listDiscoverEventsInDb,
  publishCommunityEventInDb,
  upsertEventReminderInDb,
} from './src/db/discoverEvents.ts';
import {
  normalizeEventType,
  normalizeEventTypeFilter,
  normalizeReminderLeadMinutes,
  type PublishEventInput,
} from './src/logic/discoverEvents.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BOOTSTRAPPED_ADMIN_EMAIL = 'joecobrabillie@gmail.com';
const ALLOWED_DEMO_PROFILE_IDS = new Set(['user_maya', 'user_leo', 'user_sora']);
const DEMO_PROFILE_CREATOR_INFO: Record<
  string,
  { name: string; username: string; xp: number; role: 'member' | 'admin' }
> = {
  user_maya: { name: 'Maya', username: 'maya.studio', xp: 480, role: 'member' },
  user_leo: { name: 'Léo', username: 'leo.skates', xp: 240, role: 'member' },
  user_sora: { name: 'Sora', username: 'sora.mod', xp: 1240, role: 'admin' },
};

function parseDraftBody(body: unknown): ProfileCustomizationDraft | null {
  if (!body || typeof body !== 'object') return null;
  const raw = body as Record<string, unknown>;
  return {
    username: typeof raw.username === 'string' ? raw.username : '',
    displayName: typeof raw.displayName === 'string' ? raw.displayName : '',
    bio: typeof raw.bio === 'string' ? raw.bio : '',
    avatarUrl: typeof raw.avatarUrl === 'string' ? raw.avatarUrl : '',
    bannerUrl: typeof raw.bannerUrl === 'string' ? raw.bannerUrl : '',
    bannerPreset: (typeof raw.bannerPreset === 'string'
      ? raw.bannerPreset
      : 'peach-fizz') as BannerPresetId,
    locationLabel: typeof raw.locationLabel === 'string' ? raw.locationLabel : '',
    interestTags: Array.isArray(raw.interestTags)
      ? raw.interestTags.filter((item): item is string => typeof item === 'string')
      : [],
  };
}

function serializeProfileRow(row: {
  uid: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  bannerUrl: string;
  bannerPreset: string;
  locationLabel: string;
  interestTags: string[];
  updatedAt: Date;
}) {
  return {
    uid: row.uid,
    username: row.username,
    displayName: row.displayName,
    bio: row.bio,
    avatarUrl: row.avatarUrl,
    bannerUrl: row.bannerUrl,
    bannerPreset: row.bannerPreset,
    locationLabel: row.locationLabel,
    interestTags: Array.isArray(row.interestTags) ? row.interestTags : [],
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  // Quand l'API est hébergée séparément du frontend (Render), les origines
  // autorisées sont listées dans CORS_ORIGINS (séparées par des virgules).
  const corsOrigins = (process.env['CORS_ORIGINS'] ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (corsOrigins.length > 0) {
    app.use(cors({ origin: corsOrigins, credentials: true }));
  }
  app.use(express.json({ limit: '1.5mb' }));
  registerMessagesServer(app, httpServer);

  // Authenticated user profile endpoints (Firebase ID token required)
  app.get('/api/profile/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const row = await getUserProfileByUid(uid);
      res.json({ profile: row ? serializeProfileRow(row) : null });
    } catch (error: unknown) {
      console.error('GET /api/profile/me error:', error);
      res.status(500).json({ error: 'Unable to load profile.' });
    }
  });

  app.put('/api/profile/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const parsed = parseDraftBody(req.body);
      if (!parsed) {
        res.status(400).json({ error: 'Invalid profile payload.' });
        return;
      }
      const validation = validateProfileCustomizationDraft(parsed);
      if (!validation.ok) {
        res.status(400).json({ error: validation.errorKey, errorKey: validation.errorKey });
        return;
      }
      const saved = await upsertUserProfile(uid, validation.sanitized);
      res.json({ profile: serializeProfileRow(saved) });
    } catch (error: unknown) {
      console.error('PUT /api/profile/me error:', error);
      res.status(500).json({ error: 'Unable to save profile.' });
    }
  });

  // Allowlisted demo-profile endpoints (strictly scoped to seeded demo accounts, isolated under demo: prefix)
  app.get('/api/profile/demo/:profileId', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    try {
      const row = await getUserProfileByUid(`demo:${profileId}`);
      res.json({ profile: row ? serializeProfileRow(row) : null });
    } catch (error: unknown) {
      console.error('GET /api/profile/demo error:', error);
      res.status(500).json({ error: 'Unable to load demo profile.' });
    }
  });

  app.put('/api/profile/demo/:profileId', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    try {
      const parsed = parseDraftBody(req.body);
      if (!parsed) {
        res.status(400).json({ error: 'Invalid profile payload.' });
        return;
      }
      const validation = validateProfileCustomizationDraft(parsed);
      if (!validation.ok) {
        res.status(400).json({ error: validation.errorKey, errorKey: validation.errorKey });
        return;
      }
      const saved = await upsertUserProfile(`demo:${profileId}`, validation.sanitized);
      res.json({ profile: serializeProfileRow(saved) });
    } catch (error: unknown) {
      console.error('PUT /api/profile/demo error:', error);
      res.status(500).json({ error: 'Unable to save demo profile.' });
    }
  });

  // --- PROGRESSION SYNC ROUTES (Centralized XP, Points VIBE, completed quests, unlocked badges) ---
  const parseOptionalPostsCount = (raw: unknown): number | undefined => {
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0) return undefined;
    return Math.min(10_000, Math.floor(n));
  };

  app.get('/api/progression/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const clientPostsCount = parseOptionalPostsCount(req.query.postsCount);
      const progression = await getUserProgression(req.user!.uid, { clientPostsCount });
      res.json({ progression });
    } catch (error: unknown) {
      console.error('GET /api/progression/me error:', error);
      res.status(500).json({ error: 'Unable to load progression.' });
    }
  });

  app.post('/api/progression/me/starter', requireAuth, async (req: AuthRequest, res) => {
    try {
      const progression = await awardStarterBonusInDb(req.user!.uid);
      res.json({ progression });
    } catch (error: unknown) {
      console.error('POST /api/progression/me/starter error:', error);
      res.status(500).json({ error: 'Unable to award starter bonus.' });
    }
  });

  app.post('/api/progression/me/events', requireAuth, async (req: AuthRequest, res) => {
    try {
      const check = validateRealXpEventPayload(req.body);
      if (!check.ok) {
        res.status(400).json({ error: check.error });
        return;
      }
      const progression = await recordRealXpEvent(req.user!.uid, check.value);
      res.json({ progression });
    } catch (error: unknown) {
      console.error('POST /api/progression/me/events error:', error);
      res.status(500).json({ error: 'Unable to record XP event.' });
    }
  });

  app.post('/api/progression/me/badges', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rawBody = (req.body ?? {}) as { badgeIds?: unknown; postsCount?: unknown };
      const rawIds = Array.isArray(rawBody.badgeIds)
        ? rawBody.badgeIds.filter((id): id is string => typeof id === 'string')
        : [];
      const clientPostsCount = parseOptionalPostsCount(rawBody.postsCount);
      const unlockedBadges = await syncUnlockedBadgesInDb(req.user!.uid, rawIds, clientPostsCount);
      res.json({ unlockedBadges });
    } catch (error: unknown) {
      console.error('POST /api/progression/me/badges error:', error);
      res.status(500).json({ error: 'Unable to sync badges.' });
    }
  });

  app.get('/api/progression/demo/:profileId', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    try {
      const clientPostsCount = parseOptionalPostsCount(req.query.postsCount);
      const progression = await getUserProgression(`demo:${profileId}`, { clientPostsCount });
      res.json({ progression });
    } catch (error: unknown) {
      console.error('GET /api/progression/demo error:', error);
      res.status(500).json({ error: 'Unable to load demo progression.' });
    }
  });

  app.post('/api/progression/demo/:profileId/events', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    try {
      const check = validateRealXpEventPayload(req.body);
      if (!check.ok) {
        res.status(400).json({ error: check.error });
        return;
      }
      const progression = await recordRealXpEvent(`demo:${profileId}`, check.value);
      res.json({ progression });
    } catch (error: unknown) {
      console.error('POST /api/progression/demo/events error:', error);
      res.status(500).json({ error: 'Unable to record demo XP event.' });
    }
  });

  app.post('/api/progression/demo/:profileId/badges', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    try {
      const rawBody = (req.body ?? {}) as { badgeIds?: unknown; postsCount?: unknown };
      const rawIds = Array.isArray(rawBody.badgeIds)
        ? rawBody.badgeIds.filter((id): id is string => typeof id === 'string')
        : [];
      const clientPostsCount = parseOptionalPostsCount(rawBody.postsCount);
      const unlockedBadges = await syncUnlockedBadgesInDb(
        `demo:${profileId}`,
        rawIds,
        clientPostsCount
      );
      res.json({ unlockedBadges });
    } catch (error: unknown) {
      console.error('POST /api/progression/demo/badges error:', error);
      res.status(500).json({ error: 'Unable to sync demo badges.' });
    }
  });

  // --- SAFETY & PRIVACY ROUTES (Server-enforced age/minor protections, blocks, reports, access checks) ---
  const SAFE_ID_PATTERN = /^[a-zA-Z0-9_.:-]{2,120}$/;
  const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
  const ALLOWED_ACCESS_ACTIONS = new Set<SafetyAccessAction>([
    'view_profile',
    'send_dm',
    'comment_post',
    'view_communities',
  ]);

  app.get('/api/safety/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const snapshot = await getUserSafetySnapshot(req.user!.uid);
      res.json({ safety: snapshot });
    } catch (error: unknown) {
      console.error('GET /api/safety/me error:', error);
      res.status(500).json({ error: 'Unable to load safety settings.' });
    }
  });

  app.put('/api/safety/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const { snapshot: existing, storedBirthDate } = await getUserSafetyRecord(uid);
      const body = (req.body ?? {}) as Record<string, unknown>;
      // Server-authoritative birth date: once stored in PostgreSQL, NEVER allow overwriting it to bypass minor protections
      const requestedBirthDate =
        typeof body.birthDate === 'string' && ISO_DATE_PATTERN.test(body.birthDate)
          ? body.birthDate
          : '';
      const effectiveBirthDate = storedBirthDate || requestedBirthDate;
      const effectiveAgeGroup = effectiveBirthDate
        ? getAgeGroup(effectiveBirthDate).ageGroup
        : '15-17';

      const validation = validateAndEnforceSafetySettings(
        body,
        effectiveAgeGroup,
        existing.settings
      );
      if (!validation.ok) {
        const status = validation.code === 'minor_restriction_violation' ? 403 : 400;
        res.status(status).json({ error: validation.error, code: validation.code });
        return;
      }

      const saved = await upsertUserSafetySettings(uid, effectiveBirthDate, validation.settings);
      res.json({ safety: saved });
    } catch (error: unknown) {
      console.error('PUT /api/safety/me error:', error);
      res.status(500).json({ error: 'Unable to save safety settings.' });
    }
  });

  app.post('/api/safety/me/block', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const targetUserId =
        typeof (req.body as { targetUserId?: unknown })?.targetUserId === 'string'
          ? (req.body as { targetUserId: string }).targetUserId.trim()
          : '';
      if (!SAFE_ID_PATTERN.test(targetUserId) || targetUserId === uid) {
        res.status(400).json({ error: 'Invalid target user to block.' });
        return;
      }
      const snapshot = await addUserBlockInDb(uid, targetUserId);
      res.json({ safety: snapshot });
    } catch (error: unknown) {
      console.error('POST /api/safety/me/block error:', error);
      res.status(500).json({ error: 'Unable to block user.' });
    }
  });

  app.delete('/api/safety/me/block/:targetId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const targetUserId = String(req.params.targetId || '').trim();
      if (!SAFE_ID_PATTERN.test(targetUserId)) {
        res.status(400).json({ error: 'Invalid target user ID.' });
        return;
      }
      const snapshot = await removeUserBlockInDb(uid, targetUserId);
      res.json({ safety: snapshot });
    } catch (error: unknown) {
      console.error('DELETE /api/safety/me/block error:', error);
      res.status(500).json({ error: 'Unable to unblock user.' });
    }
  });

  app.post('/api/safety/me/reports', requireAuth, async (req: AuthRequest, res) => {
    try {
      const check = validateSafetyReportPayload(req.body);
      if (!check.ok) {
        res.status(400).json({ error: check.error });
        return;
      }
      const report = await createSafetyReportInDb(req.user!.uid, check.value);
      res.status(201).json({ report });
    } catch (error: unknown) {
      console.error('POST /api/safety/me/reports error:', error);
      res.status(500).json({ error: 'Unable to submit report.' });
    }
  });

  // Scoped allowlisted demo safety endpoints (authoritative server-side birth dates, isolated under demo: prefix)
  app.get('/api/safety/demo/:profileId', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    try {
      const birthDate = DEMO_AUTHORITATIVE_BIRTHDATES[profileId];
      const snapshot = await getUserSafetySnapshot(`demo:${profileId}`, birthDate);
      res.json({ safety: snapshot });
    } catch (error: unknown) {
      console.error('GET /api/safety/demo error:', error);
      res.status(500).json({ error: 'Unable to load demo safety settings.' });
    }
  });

  app.put('/api/safety/demo/:profileId', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    try {
      const birthDate = DEMO_AUTHORITATIVE_BIRTHDATES[profileId];
      const { ageGroup } = getAgeGroup(birthDate);
      const existing = await getUserSafetySnapshot(`demo:${profileId}`, birthDate);
      const validation = validateAndEnforceSafetySettings(req.body, ageGroup, existing.settings);
      if (!validation.ok) {
        const status = validation.code === 'minor_restriction_violation' ? 403 : 400;
        res.status(status).json({ error: validation.error, code: validation.code });
        return;
      }
      const saved = await upsertUserSafetySettings(
        `demo:${profileId}`,
        birthDate,
        validation.settings
      );
      res.json({ safety: saved });
    } catch (error: unknown) {
      console.error('PUT /api/safety/demo error:', error);
      res.status(500).json({ error: 'Unable to save demo safety settings.' });
    }
  });

  app.post('/api/safety/demo/:profileId/block', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    try {
      const targetUserId =
        typeof (req.body as { targetUserId?: unknown })?.targetUserId === 'string'
          ? (req.body as { targetUserId: string }).targetUserId.trim()
          : '';
      if (!SAFE_ID_PATTERN.test(targetUserId) || targetUserId === profileId) {
        res.status(400).json({ error: 'Invalid target user to block.' });
        return;
      }
      const birthDate = DEMO_AUTHORITATIVE_BIRTHDATES[profileId];
      const snapshot = await addUserBlockInDb(`demo:${profileId}`, targetUserId, birthDate);
      res.json({ safety: snapshot });
    } catch (error: unknown) {
      console.error('POST /api/safety/demo/block error:', error);
      res.status(500).json({ error: 'Unable to block user.' });
    }
  });

  app.delete('/api/safety/demo/:profileId/block/:targetId', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    try {
      const targetUserId = String(req.params.targetId || '').trim();
      if (!SAFE_ID_PATTERN.test(targetUserId)) {
        res.status(400).json({ error: 'Invalid target user ID.' });
        return;
      }
      const birthDate = DEMO_AUTHORITATIVE_BIRTHDATES[profileId];
      const snapshot = await removeUserBlockInDb(`demo:${profileId}`, targetUserId, birthDate);
      res.json({ safety: snapshot });
    } catch (error: unknown) {
      console.error('DELETE /api/safety/demo/block error:', error);
      res.status(500).json({ error: 'Unable to unblock user.' });
    }
  });

  app.post('/api/safety/demo/:profileId/reports', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    try {
      const check = validateSafetyReportPayload(req.body);
      if (!check.ok) {
        res.status(400).json({ error: check.error });
        return;
      }
      const report = await createSafetyReportInDb(`demo:${profileId}`, check.value);
      res.status(201).json({ report });
    } catch (error: unknown) {
      console.error('POST /api/safety/demo/reports error:', error);
      res.status(500).json({ error: 'Unable to submit demo report.' });
    }
  });

  // Authoritative server-side enforcement check reading persisted PostgreSQL policies & blocks
  app.post('/api/safety/enforce', async (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const action = body.action as SafetyAccessAction;
      const actorId = typeof body.actorId === 'string' ? body.actorId.trim() : '';
      const targetId = typeof body.targetId === 'string' ? body.targetId.trim() : '';
      const hasSharedCommunity = Boolean(body.hasSharedCommunity);
      const isMutualFriend = Boolean(body.isMutualFriend);

      if (
        !ALLOWED_ACCESS_ACTIONS.has(action) ||
        !SAFE_ID_PATTERN.test(actorId) ||
        !SAFE_ID_PATTERN.test(targetId)
      ) {
        res.status(400).json({ allowed: false, error: 'Invalid enforcement request.' });
        return;
      }

      const isDemoActor = ALLOWED_DEMO_PROFILE_IDS.has(actorId);
      if (!isDemoActor) {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
          res.status(401).json({ allowed: false, error: 'Unauthorized: Missing token.' });
          return;
        }
        try {
          const decoded = await adminAuth.verifyIdToken(authHeader.slice('Bearer '.length).trim());
          if (decoded.uid !== actorId) {
            res.status(403).json({ allowed: false, error: 'Forbidden: Actor mismatch.' });
            return;
          }
        } catch {
          res.status(401).json({ allowed: false, error: 'Unauthorized: Invalid token.' });
          return;
        }
      }

      const actorDbKey = isDemoActor ? `demo:${actorId}` : actorId;
      const targetDbKey = ALLOWED_DEMO_PROFILE_IDS.has(targetId) ? `demo:${targetId}` : targetId;

      const actorBirthDate = DEMO_AUTHORITATIVE_BIRTHDATES[actorId];
      const targetBirthDate = DEMO_AUTHORITATIVE_BIRTHDATES[targetId];

      const [actorRec, targetRec] = await Promise.all([
        getUserSafetyRecord(actorDbKey, actorBirthDate),
        getUserSafetyRecord(targetDbKey, targetBirthDate),
      ]);

      const decision = evaluateSafetyAccess({
        action,
        actor: {
          id: actorId,
          birthDate: actorBirthDate || actorRec.storedBirthDate,
          blockedUserIds: actorRec.snapshot.blockedUserIds,
          settings: actorRec.snapshot.settings,
        },
        target: {
          id: targetId,
          birthDate: targetBirthDate || targetRec.storedBirthDate,
          blockedUserIds: targetRec.snapshot.blockedUserIds,
          settings: targetRec.snapshot.settings,
        },
        hasSharedCommunity,
        isMutualFriend,
      });

      if (!decision.allowed) {
        res.status(403).json(decision);
        return;
      }
      res.json(decision);
    } catch (error: unknown) {
      console.error('POST /api/safety/enforce error:', error);
      res.status(500).json({ allowed: false, error: 'Unable to evaluate safety policy.' });
    }
  });

  // --- UNFILTERED POLLS ROUTES (PostgreSQL multi-user persistence & single-vote enforcement) ---
  const sendVoteResult = (
    res: express.Response,
    result: Awaited<ReturnType<typeof castUnfilteredPollVote>>
  ) => {
    if (result.ok) {
      res.json({ snapshot: result.snapshot });
      return;
    }
    const statusMap: Record<string, number> = {
      already_voted: 409,
      poll_closed: 403,
      poll_not_found: 404,
      invalid_option: 400,
    };
    const status = statusMap[result.code] ?? 400;
    res.status(status).json({
      error: result.error,
      code: result.code,
      ...(result.snapshot ? { snapshot: result.snapshot } : {}),
    });
  };

  app.get('/api/unfiltered/polls/public', async (_req, res) => {
    try {
      const snapshot = await getUnfilteredPollsSnapshot(null);
      res.json({ snapshot });
    } catch (error: unknown) {
      console.error('GET /api/unfiltered/polls/public error:', error);
      res.status(500).json({ error: 'Unable to load polls.' });
    }
  });

  app.get('/api/unfiltered/polls/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const snapshot = await getUnfilteredPollsSnapshot(req.user!.uid);
      res.json({ snapshot });
    } catch (error: unknown) {
      console.error('GET /api/unfiltered/polls/me error:', error);
      res.status(500).json({ error: 'Unable to load polls.' });
    }
  });

  app.post('/api/unfiltered/polls/me/:pollId/vote', requireAuth, async (req: AuthRequest, res) => {
    const check = validatePollVoteInput(
      req.params.pollId,
      (req.body as { optionId?: unknown } | undefined)?.optionId
    );
    if (!check.ok || !check.pollId || !check.optionId) {
      res.status(400).json({ error: check.error || 'Invalid vote payload.', code: 'invalid_option' });
      return;
    }
    try {
      const result = await castUnfilteredPollVote(req.user!.uid, check.pollId, check.optionId);
      sendVoteResult(res, result);
    } catch (error: unknown) {
      console.error('POST /api/unfiltered/polls/me/vote error:', error);
      res.status(500).json({ error: 'Unable to record vote.' });
    }
  });

  app.get('/api/unfiltered/polls/demo/:profileId', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    try {
      const snapshot = await getUnfilteredPollsSnapshot(`demo:${profileId}`);
      res.json({ snapshot });
    } catch (error: unknown) {
      console.error('GET /api/unfiltered/polls/demo error:', error);
      res.status(500).json({ error: 'Unable to load demo polls.' });
    }
  });

  const sendCreatePollResult = (
    res: express.Response,
    result: Awaited<ReturnType<typeof createUnfilteredPollInDb>>
  ) => {
    if (result.ok) {
      res.status(201).json({ pollId: result.pollId, snapshot: result.snapshot });
      return;
    }
    const status = result.code === 'rate_limit_reached' ? 429 : 409;
    res.status(status).json({ error: result.error, code: result.code });
  };

  app.post('/api/unfiltered/polls/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const [profileRow, safetyRec] = await Promise.all([
        getUserProfileByUid(uid),
        getUserSafetyRecord(uid),
      ]);
      const bodyRaw = (req.body ?? {}) as Record<string, unknown>;
      const fallbackName =
        typeof bodyRaw.creatorName === 'string' && bodyRaw.creatorName.trim().length > 0
          ? bodyRaw.creatorName.trim().slice(0, 48)
          : req.user?.name || 'Membre VIBE';
      const fallbackUsername =
        typeof bodyRaw.creatorUsername === 'string' && bodyRaw.creatorUsername.trim().length > 0
          ? bodyRaw.creatorUsername.trim().slice(0, 32)
          : 'membre.vibe';
      const isMinor =
        !safetyRec.storedBirthDate ||
        getAgeGroup(safetyRec.storedBirthDate).ageGroup === '15-17';

      const check = validateCreatePollInput(req.body, {
        forceStandardSensitivity: isMinor,
      });
      if (!check.ok) {
        res.status(400).json({ error: check.error, code: check.errorKey, errorKey: check.errorKey });
        return;
      }

      const result = await createUnfilteredPollInDb(
        {
          voterUid: uid,
          creatorId: uid,
          creatorName: profileRow?.displayName || fallbackName,
          creatorUsername: profileRow?.username || fallbackUsername,
        },
        check.value
      );
      sendCreatePollResult(res, result);
    } catch (error: unknown) {
      console.error('POST /api/unfiltered/polls/me error:', error);
      res.status(500).json({ error: 'Unable to publish poll.' });
    }
  });

  app.post('/api/unfiltered/polls/demo/:profileId', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    try {
      const birthDate = DEMO_AUTHORITATIVE_BIRTHDATES[profileId];
      const isMinor = getAgeGroup(birthDate).ageGroup === '15-17';
      const check = validateCreatePollInput(req.body, {
        forceStandardSensitivity: isMinor,
      });
      if (!check.ok) {
        res.status(400).json({ error: check.error, code: check.errorKey, errorKey: check.errorKey });
        return;
      }

      const profileRow = await getUserProfileByUid(`demo:${profileId}`);
      const defaults = DEMO_PROFILE_CREATOR_INFO[profileId] ?? {
        name: 'Membre VIBE',
        username: 'membre.vibe',
      };

      const result = await createUnfilteredPollInDb(
        {
          voterUid: `demo:${profileId}`,
          creatorId: profileId,
          creatorName: profileRow?.displayName || defaults.name,
          creatorUsername: profileRow?.username || defaults.username,
        },
        check.value
      );
      sendCreatePollResult(res, result);
    } catch (error: unknown) {
      console.error('POST /api/unfiltered/polls/demo error:', error);
      res.status(500).json({ error: 'Unable to publish demo poll.' });
    }
  });

  app.post('/api/unfiltered/polls/demo/:profileId/:pollId/vote', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    const check = validatePollVoteInput(
      req.params.pollId,
      (req.body as { optionId?: unknown } | undefined)?.optionId
    );
    if (!check.ok || !check.pollId || !check.optionId) {
      res.status(400).json({ error: check.error || 'Invalid vote payload.', code: 'invalid_option' });
      return;
    }
    try {
      const result = await castUnfilteredPollVote(
        `demo:${profileId}`,
        check.pollId,
        check.optionId
      );
      sendVoteResult(res, result);
    } catch (error: unknown) {
      console.error('POST /api/unfiltered/polls/demo/vote error:', error);
      res.status(500).json({ error: 'Unable to record demo vote.' });
    }
  });

  // --- UNFILTERED OPEN DISCUSSIONS ROUTES (Comments, Replies, Reactions, Follow, Notifications, Pagination, Moderation) ---
  const resolveDemoDiscussionActor = async (profileId: string): Promise<DiscussionDbActor> => {
    const birthDate = DEMO_AUTHORITATIVE_BIRTHDATES[profileId];
    const isMinor = getAgeGroup(birthDate).ageGroup === '15-17';
    const [profileRow, progression] = await Promise.all([
      getUserProfileByUid(`demo:${profileId}`),
      getUserProgression(`demo:${profileId}`).catch(() => null),
    ]);
    const defaults = DEMO_PROFILE_CREATOR_INFO[profileId] ?? {
      name: 'Membre VIBE',
      username: 'membre.vibe',
      xp: 100,
      role: 'member' as const,
    };
    return {
      uid: `demo:${profileId}`,
      userId: profileId,
      name: profileRow?.displayName || defaults.name,
      username: profileRow?.username || defaults.username,
      xp: progression?.totalXp ?? defaults.xp,
      role: defaults.role,
      isMinor,
    };
  };

  const resolveAuthDiscussionActor = async (req: AuthRequest): Promise<DiscussionDbActor> => {
    const uid = req.user!.uid;
    const [profileRow, safetyRec, progression] = await Promise.all([
      getUserProfileByUid(uid),
      getUserSafetyRecord(uid),
      getUserProgression(uid).catch(() => null),
    ]);
    const isMinor =
      !safetyRec.storedBirthDate || getAgeGroup(safetyRec.storedBirthDate).ageGroup === '15-17';
    return {
      uid,
      userId: uid,
      name: profileRow?.displayName || req.user?.name || 'Membre VIBE',
      username: profileRow?.username || 'membre.vibe',
      xp: progression?.totalRecordedXp ?? 0,
      role: 'member',
      isMinor,
    };
  };

  const parsePagingParams = (query: express.Request['query']) => {
    const category = normalizeDiscussionCategoryFilter(query.category);
    const filter = normalizeDiscussionFilter(query.filter ?? query.sort);
    const offsetRaw = Number(query.offset ?? 0);
    const limitRaw = Number(query.limit ?? DISCUSSIONS_PAGE_SIZE);
    const offset = Number.isFinite(offsetRaw) ? Math.max(0, Math.floor(offsetRaw)) : 0;
    const limit = Number.isFinite(limitRaw)
      ? Math.max(1, Math.min(20, Math.floor(limitRaw)))
      : DISCUSSIONS_PAGE_SIZE;
    return { category, filter, offset, limit };
  };

  const handleDiscussionAction = async (
    actor: DiscussionDbActor,
    action: string,
    req: express.Request,
    res: express.Response
  ) => {
    if (action === 'list') {
      const { category, filter, offset, limit } = parsePagingParams(req.query);
      const page = await getDiscussionsPage({
        viewerUid: actor.uid,
        viewerIsMinor: actor.isMinor,
        category,
        filter,
        offset,
        limit,
      });
      res.json({ page });
      return;
    }

    if (action === 'create_discussion') {
      const check = validateCreateDiscussionInput(
        (req.body ?? {}) as {
          title: unknown;
          prompt: unknown;
          category?: unknown;
          sensitivity?: unknown;
        },
        { forceStandardSensitivity: actor.isMinor }
      );
      if (!check.ok) {
        res.status(400).json({ error: check.errorKey, errorKey: check.errorKey });
        return;
      }
      const created = await createDiscussionInDb(actor, check.value);
      res.status(201).json(created);
      return;
    }

    if (action === 'add_comment') {
      const discussionId = String(req.params.discussionId || '').trim();
      const bodyRaw = (req.body ?? {}) as { body?: unknown; parentCommentId?: unknown };
      const check = validateDiscussionCommentInput(bodyRaw.body);
      if (!check.ok) {
        res.status(400).json({ error: check.errorKey, errorKey: check.errorKey });
        return;
      }
      const parentCommentId =
        typeof bodyRaw.parentCommentId === 'string' && bodyRaw.parentCommentId.trim()
          ? bodyRaw.parentCommentId.trim()
          : null;
      const result = await addDiscussionCommentInDb(
        actor,
        discussionId,
        check.body,
        parentCommentId
      );
      if (!result.ok) {
        const status =
          result.code === 'not_found'
            ? 404
            : result.code === 'forbidden_minor' || result.code === 'blocked'
              ? 403
              : 400;
        res.status(status).json({ error: result.error, code: result.code });
        return;
      }
      res.status(201).json(result);
      return;
    }

    if (action === 'edit_comment') {
      const commentId = String(req.params.commentId || '').trim();
      const bodyRaw = (req.body ?? {}) as { body?: unknown };
      const check = validateDiscussionCommentInput(bodyRaw.body);
      if (!check.ok) {
        res.status(400).json({ error: check.errorKey, errorKey: check.errorKey });
        return;
      }
      const result = await updateDiscussionCommentInDb(actor.uid, commentId, check.body);
      if (!result.ok) {
        res.status(result.code === 'forbidden' ? 403 : 404).json({ error: result.error });
        return;
      }
      res.json(result);
      return;
    }

    if (action === 'delete_comment') {
      const commentId = String(req.params.commentId || '').trim();
      const result = await deleteDiscussionCommentInDb(actor.uid, actor.role, commentId);
      if (!result.ok) {
        res.status(result.code === 'forbidden' ? 403 : 404).json({ error: result.error });
        return;
      }
      res.json(result);
      return;
    }

    if (action === 'toggle_reaction') {
      const raw = (req.body ?? {}) as {
        targetType?: unknown;
        targetId?: unknown;
        kind?: unknown;
      };
      const targetType = raw.targetType === 'comment' ? 'comment' : raw.targetType === 'discussion' ? 'discussion' : null;
      const targetId = typeof raw.targetId === 'string' ? raw.targetId.trim() : '';
      if (!targetType || !SAFE_ID_PATTERN.test(targetId) || !isValidReactionKind(raw.kind)) {
        res.status(400).json({ error: 'Invalid reaction payload.' });
        return;
      }
      const result = await toggleDiscussionReactionInDb(actor.uid, targetType, targetId, raw.kind);
      res.json(result);
      return;
    }

    if (action === 'toggle_follow') {
      const discussionId = String(req.params.discussionId || '').trim();
      const result = await toggleDiscussionFollowInDb(actor.uid, discussionId);
      if (!result.ok) {
        res.status(404).json({ error: result.error });
        return;
      }
      res.json(result);
      return;
    }

    if (action === 'hide_content') {
      const raw = (req.body ?? {}) as {
        targetType?: unknown;
        targetId?: unknown;
        scope?: unknown;
      };
      const targetType = raw.targetType === 'comment' ? 'comment' : raw.targetType === 'discussion' ? 'discussion' : null;
      const targetId = typeof raw.targetId === 'string' ? raw.targetId.trim() : '';
      const scope = raw.scope === 'global' ? 'global' : 'user';
      if (!targetType || !SAFE_ID_PATTERN.test(targetId)) {
        res.status(400).json({ error: 'Invalid hide target.' });
        return;
      }
      const result = await hideUnfilteredContentInDb({
        actorUid: actor.uid,
        actorRole: actor.role,
        targetType,
        targetId,
        scope,
      });
      res.json(result);
      return;
    }
  };

  app.get('/api/unfiltered/discussions/public', async (req, res) => {
    try {
      const { category, filter, offset, limit } = parsePagingParams(req.query);
      const page = await getDiscussionsPage({
        viewerUid: null,
        viewerIsMinor: true,
        category,
        filter,
        offset,
        limit,
      });
      res.json({ page });
    } catch (error: unknown) {
      console.error('GET /api/unfiltered/discussions/public error:', error);
      res.status(500).json({ error: 'Unable to load discussions.' });
    }
  });

  // Authenticated user discussion routes
  app.get('/api/unfiltered/discussions/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const actor = await resolveAuthDiscussionActor(req);
      await handleDiscussionAction(actor, 'list', req, res);
    } catch (error: unknown) {
      console.error('GET /api/unfiltered/discussions/me error:', error);
      res.status(500).json({ error: 'Unable to load discussions.' });
    }
  });

  app.post('/api/unfiltered/discussions/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const actor = await resolveAuthDiscussionActor(req);
      await handleDiscussionAction(actor, 'create_discussion', req, res);
    } catch (error: unknown) {
      console.error('POST /api/unfiltered/discussions/me error:', error);
      res.status(500).json({ error: 'Unable to create discussion.' });
    }
  });

  app.post('/api/unfiltered/discussions/me/:discussionId/comments', requireAuth, async (req: AuthRequest, res) => {
    try {
      const actor = await resolveAuthDiscussionActor(req);
      await handleDiscussionAction(actor, 'add_comment', req, res);
    } catch (error: unknown) {
      console.error('POST /api/unfiltered/discussions/me/comments error:', error);
      res.status(500).json({ error: 'Unable to add comment.' });
    }
  });

  app.patch('/api/unfiltered/discussions/me/comments/:commentId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const actor = await resolveAuthDiscussionActor(req);
      await handleDiscussionAction(actor, 'edit_comment', req, res);
    } catch (error: unknown) {
      console.error('PATCH /api/unfiltered/discussions/me/comments error:', error);
      res.status(500).json({ error: 'Unable to update comment.' });
    }
  });

  app.delete('/api/unfiltered/discussions/me/comments/:commentId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const actor = await resolveAuthDiscussionActor(req);
      await handleDiscussionAction(actor, 'delete_comment', req, res);
    } catch (error: unknown) {
      console.error('DELETE /api/unfiltered/discussions/me/comments error:', error);
      res.status(500).json({ error: 'Unable to delete comment.' });
    }
  });

  app.post('/api/unfiltered/discussions/me/reactions', requireAuth, async (req: AuthRequest, res) => {
    try {
      const actor = await resolveAuthDiscussionActor(req);
      await handleDiscussionAction(actor, 'toggle_reaction', req, res);
    } catch (error: unknown) {
      console.error('POST /api/unfiltered/discussions/me/reactions error:', error);
      res.status(500).json({ error: 'Unable to toggle reaction.' });
    }
  });

  app.post('/api/unfiltered/discussions/me/:discussionId/follow', requireAuth, async (req: AuthRequest, res) => {
    try {
      const actor = await resolveAuthDiscussionActor(req);
      await handleDiscussionAction(actor, 'toggle_follow', req, res);
    } catch (error: unknown) {
      console.error('POST /api/unfiltered/discussions/me/follow error:', error);
      res.status(500).json({ error: 'Unable to toggle follow.' });
    }
  });

  app.post('/api/unfiltered/discussions/me/hide', requireAuth, async (req: AuthRequest, res) => {
    try {
      const actor = await resolveAuthDiscussionActor(req);
      await handleDiscussionAction(actor, 'hide_content', req, res);
    } catch (error: unknown) {
      console.error('POST /api/unfiltered/discussions/me/hide error:', error);
      res.status(500).json({ error: 'Unable to hide content.' });
    }
  });

  // Demo profile discussion routes
  const withDemoActor =
    (action: string) => async (req: express.Request, res: express.Response) => {
      const profileId = String(req.params.profileId || '');
      if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
        res.status(403).json({ error: 'Forbidden demo profile ID.' });
        return;
      }
      try {
        const actor = await resolveDemoDiscussionActor(profileId);
        await handleDiscussionAction(actor, action, req, res);
      } catch (error: unknown) {
        console.error(`Demo discussion action (${action}) error:`, error);
        res.status(500).json({ error: 'Unable to process discussion request.' });
      }
    };

  app.get('/api/unfiltered/discussions/demo/:profileId', withDemoActor('list'));
  app.post('/api/unfiltered/discussions/demo/:profileId', withDemoActor('create_discussion'));
  app.post('/api/unfiltered/discussions/demo/:profileId/:discussionId/comments', withDemoActor('add_comment'));
  app.patch('/api/unfiltered/discussions/demo/:profileId/comments/:commentId', withDemoActor('edit_comment'));
  app.delete('/api/unfiltered/discussions/demo/:profileId/comments/:commentId', withDemoActor('delete_comment'));
  app.post('/api/unfiltered/discussions/demo/:profileId/reactions', withDemoActor('toggle_reaction'));
  app.post('/api/unfiltered/discussions/demo/:profileId/:discussionId/follow', withDemoActor('toggle_follow'));
  app.post('/api/unfiltered/discussions/demo/:profileId/hide', withDemoActor('hide_content'));

  // Persisted reply notifications routes
  app.get('/api/unfiltered/notifications/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const notifications = await getUserNotificationsInDb(req.user!.uid);
      res.json({ notifications });
    } catch (error: unknown) {
      console.error('GET /api/unfiltered/notifications/me error:', error);
      res.status(500).json({ error: 'Unable to load notifications.' });
    }
  });

  app.post('/api/unfiltered/notifications/me/read', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rawIds = Array.isArray((req.body as { ids?: unknown })?.ids)
        ? (req.body as { ids: unknown[] }).ids.filter((id): id is string => typeof id === 'string')
        : undefined;
      const notifications = await markUserNotificationsReadInDb(req.user!.uid, rawIds);
      res.json({ notifications });
    } catch (error: unknown) {
      console.error('POST /api/unfiltered/notifications/me/read error:', error);
      res.status(500).json({ error: 'Unable to mark notifications read.' });
    }
  });

  app.get('/api/unfiltered/notifications/demo/:profileId', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    try {
      const notifications = await getUserNotificationsInDb(`demo:${profileId}`);
      res.json({ notifications });
    } catch (error: unknown) {
      console.error('GET /api/unfiltered/notifications/demo error:', error);
      res.status(500).json({ error: 'Unable to load demo notifications.' });
    }
  });

  app.post('/api/unfiltered/notifications/demo/:profileId/read', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    try {
      const rawIds = Array.isArray((req.body as { ids?: unknown })?.ids)
        ? (req.body as { ids: unknown[] }).ids.filter((id): id is string => typeof id === 'string')
        : undefined;
      const notifications = await markUserNotificationsReadInDb(`demo:${profileId}`, rawIds);
      res.json({ notifications });
    } catch (error: unknown) {
      console.error('POST /api/unfiltered/notifications/demo/read error:', error);
      res.status(500).json({ error: 'Unable to mark demo notifications read.' });
    }
  });

  // --- SIDEQUEST PERSISTENT MISSIONS & PROGRESS ROUTES ---
  app.get('/api/sidequests/public', async (_req, res) => {
    try {
      const snapshot = await getSidequestsSnapshot(null);
      res.json({ snapshot });
    } catch (error: unknown) {
      console.error('GET /api/sidequests/public error:', error);
      res.status(500).json({ error: 'Unable to load SIDEQUEST missions.' });
    }
  });

  app.get('/api/sidequests/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const snapshot = await getSidequestsSnapshot(req.user!.uid);
      res.json({ snapshot });
    } catch (error: unknown) {
      console.error('GET /api/sidequests/me error:', error);
      res.status(500).json({ error: 'Unable to load SIDEQUEST missions.' });
    }
  });

  app.post('/api/sidequests/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const body = (req.body ?? {}) as Partial<CreateSidequestInput>;
      const result = await createSidequestInDb(
        { uid: req.user!.uid, creatorId: req.user!.uid },
        {
          title: typeof body.title === 'string' ? body.title : '',
          description: typeof body.description === 'string' ? body.description : '',
          detailedDescription:
            typeof body.detailedDescription === 'string' ? body.detailedDescription : undefined,
          scope: body.scope ?? 'daily',
          difficulty: body.difficulty ?? 'easy',
          category: typeof body.category === 'string' ? body.category : 'Communauté',
          durationPreset: body.durationPreset,
          objectiveLabel: typeof body.objectiveLabel === 'string' ? body.objectiveLabel : '',
          targetSteps: typeof body.targetSteps === 'number' ? body.targetSteps : 1,
          conditions: Array.isArray(body.conditions)
            ? body.conditions.filter((c): c is string => typeof c === 'string')
            : [],
        }
      );
      if (!result.ok) {
        res.status(400).json({ error: result.errorKey, errorKey: result.errorKey });
        return;
      }
      res.status(201).json({ questId: result.questId, snapshot: result.snapshot });
    } catch (error: unknown) {
      console.error('POST /api/sidequests/me error:', error);
      res.status(500).json({ error: 'Unable to create quest.' });
    }
  });

  app.post('/api/sidequests/me/:questId/join', requireAuth, async (req: AuthRequest, res) => {
    try {
      const questId = String(req.params.questId || '').trim();
      if (!SAFE_ID_PATTERN.test(questId)) {
        res.status(400).json({ error: 'Invalid quest ID.' });
        return;
      }
      const result = await joinSidequestInDb(req.user!.uid, questId);
      if (!result.ok) {
        res.status(result.statusCode).json({ error: result.error });
        return;
      }
      res.json({ snapshot: result.snapshot });
    } catch (error: unknown) {
      console.error('POST /api/sidequests/me/join error:', error);
      res.status(500).json({ error: 'Unable to join quest.' });
    }
  });

  app.post('/api/sidequests/me/:questId/progress', requireAuth, async (req: AuthRequest, res) => {
    try {
      const questId = String(req.params.questId || '').trim();
      if (!SAFE_ID_PATTERN.test(questId)) {
        res.status(400).json({ error: 'Invalid quest ID.' });
        return;
      }
      const delta =
        typeof (req.body as { delta?: unknown })?.delta === 'number'
          ? (req.body as { delta: number }).delta
          : 1;
      const result = await advanceSidequestStepInDb(req.user!.uid, questId, delta);
      if (!result.ok) {
        res.status(result.statusCode).json({ error: result.error });
        return;
      }
      res.json({ snapshot: result.snapshot });
    } catch (error: unknown) {
      console.error('POST /api/sidequests/me/progress error:', error);
      res.status(500).json({ error: 'Unable to save quest progress.' });
    }
  });

  app.post('/api/sidequests/me/:questId/complete', requireAuth, async (req: AuthRequest, res) => {
    try {
      const questId = String(req.params.questId || '').trim();
      if (!SAFE_ID_PATTERN.test(questId)) {
        res.status(400).json({ error: 'Invalid quest ID.' });
        return;
      }
      const result = await completeSidequestInDb(req.user!.uid, questId);
      if (!result.ok) {
        res.status(result.statusCode).json({ error: result.error });
        return;
      }
      res.json({ snapshot: result.snapshot, progression: result.progression });
    } catch (error: unknown) {
      console.error('POST /api/sidequests/me/complete error:', error);
      res.status(500).json({ error: 'Unable to complete quest.' });
    }
  });

  app.get('/api/sidequests/demo/:profileId', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    try {
      const snapshot = await getSidequestsSnapshot(`demo:${profileId}`);
      res.json({ snapshot });
    } catch (error: unknown) {
      console.error('GET /api/sidequests/demo error:', error);
      res.status(500).json({ error: 'Unable to load demo SIDEQUEST missions.' });
    }
  });

  app.post('/api/sidequests/demo/:profileId', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    try {
      const body = (req.body ?? {}) as Partial<CreateSidequestInput>;
      const result = await createSidequestInDb(
        { uid: `demo:${profileId}`, creatorId: profileId },
        {
          title: typeof body.title === 'string' ? body.title : '',
          description: typeof body.description === 'string' ? body.description : '',
          detailedDescription:
            typeof body.detailedDescription === 'string' ? body.detailedDescription : undefined,
          scope: body.scope ?? 'daily',
          difficulty: body.difficulty ?? 'easy',
          category: typeof body.category === 'string' ? body.category : 'Communauté',
          durationPreset: body.durationPreset,
          objectiveLabel: typeof body.objectiveLabel === 'string' ? body.objectiveLabel : '',
          targetSteps: typeof body.targetSteps === 'number' ? body.targetSteps : 1,
          conditions: Array.isArray(body.conditions)
            ? body.conditions.filter((c): c is string => typeof c === 'string')
            : [],
        }
      );
      if (!result.ok) {
        res.status(400).json({ error: result.errorKey, errorKey: result.errorKey });
        return;
      }
      res.status(201).json({ questId: result.questId, snapshot: result.snapshot });
    } catch (error: unknown) {
      console.error('POST /api/sidequests/demo error:', error);
      res.status(500).json({ error: 'Unable to create demo quest.' });
    }
  });

  app.post('/api/sidequests/demo/:profileId/:questId/join', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    try {
      const questId = String(req.params.questId || '').trim();
      if (!SAFE_ID_PATTERN.test(questId)) {
        res.status(400).json({ error: 'Invalid quest ID.' });
        return;
      }
      const result = await joinSidequestInDb(`demo:${profileId}`, questId);
      if (!result.ok) {
        res.status(result.statusCode).json({ error: result.error });
        return;
      }
      res.json({ snapshot: result.snapshot });
    } catch (error: unknown) {
      console.error('POST /api/sidequests/demo/join error:', error);
      res.status(500).json({ error: 'Unable to join demo quest.' });
    }
  });

  app.post('/api/sidequests/demo/:profileId/:questId/progress', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    try {
      const questId = String(req.params.questId || '').trim();
      if (!SAFE_ID_PATTERN.test(questId)) {
        res.status(400).json({ error: 'Invalid quest ID.' });
        return;
      }
      const delta =
        typeof (req.body as { delta?: unknown })?.delta === 'number'
          ? (req.body as { delta: number }).delta
          : 1;
      const result = await advanceSidequestStepInDb(`demo:${profileId}`, questId, delta);
      if (!result.ok) {
        res.status(result.statusCode).json({ error: result.error });
        return;
      }
      res.json({ snapshot: result.snapshot });
    } catch (error: unknown) {
      console.error('POST /api/sidequests/demo/progress error:', error);
      res.status(500).json({ error: 'Unable to save demo quest progress.' });
    }
  });

  app.post('/api/sidequests/demo/:profileId/:questId/complete', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    try {
      const questId = String(req.params.questId || '').trim();
      if (!SAFE_ID_PATTERN.test(questId)) {
        res.status(400).json({ error: 'Invalid quest ID.' });
        return;
      }
      const result = await completeSidequestInDb(`demo:${profileId}`, questId);
      if (!result.ok) {
        res.status(result.statusCode).json({ error: result.error });
        return;
      }
      res.json({ snapshot: result.snapshot, progression: result.progression });
    } catch (error: unknown) {
      console.error('POST /api/sidequests/demo/complete error:', error);
      res.status(500).json({ error: 'Unable to complete demo quest.' });
    }
  });

  // --- COLLECTIVE SIDEQUEST ROUTES (Teams, Community Invites, Verifiable Contributions, Chat, Single-Reward Validation) ---
  const DEMO_AVATAR_BY_PROFILE: Record<string, string> = {
    user_maya: '/src/assets/images/avatar_maya_1796588028028.jpg',
    user_leo: '/src/assets/images/avatar_leo_1796588028238.jpg',
    user_sora: '/src/assets/images/avatar_sora_1796588028564.jpg',
  };

  const resolveDemoCollectiveActor = async (profileId: string): Promise<CollectiveActor> => {
    const profileRow = await getUserProfileByUid(`demo:${profileId}`);
    const defaults = DEMO_PROFILE_CREATOR_INFO[profileId] ?? {
      name: 'Membre VIBE',
      username: 'membre.vibe',
      xp: 100,
      role: 'member' as const,
    };
    return {
      uid: `demo:${profileId}`,
      profileId,
      displayName: profileRow?.displayName || defaults.name,
      username: profileRow?.username || defaults.username,
      avatarUrl:
        profileRow?.avatarUrl ||
        DEMO_AVATAR_BY_PROFILE[profileId] ||
        '/src/assets/images/avatar_maya_1796588028028.jpg',
    };
  };

  const resolveAuthCollectiveActor = async (req: AuthRequest): Promise<CollectiveActor> => {
    const uid = req.user!.uid;
    const profileRow = await getUserProfileByUid(uid);
    return {
      uid,
      profileId: uid,
      displayName: profileRow?.displayName || req.user?.name || 'Membre VIBE',
      username: profileRow?.username || 'membre.vibe',
      avatarUrl:
        profileRow?.avatarUrl || '/src/assets/images/avatar_maya_1796588028028.jpg',
    };
  };

  const parseCollectiveQuestPayload = (rawBody: unknown): CreateCollectiveQuestInput => {
    const body = (rawBody ?? {}) as Partial<CreateCollectiveQuestInput>;
    return {
      title: typeof body.title === 'string' ? body.title : '',
      description: typeof body.description === 'string' ? body.description : '',
      detailedDescription:
        typeof body.detailedDescription === 'string' ? body.detailedDescription : undefined,
      cadence: body.cadence ?? 'weekly',
      difficulty: body.difficulty ?? 'medium',
      category: typeof body.category === 'string' ? body.category : 'Communauté',
      communityId: typeof body.communityId === 'string' ? body.communityId : '',
      teamName: typeof body.teamName === 'string' ? body.teamName : '',
      durationPreset: body.durationPreset,
      objectiveLabel: typeof body.objectiveLabel === 'string' ? body.objectiveLabel : '',
      targetSteps: typeof body.targetSteps === 'number' ? body.targetSteps : 3,
      conditions: Array.isArray(body.conditions)
        ? body.conditions.filter((c): c is string => typeof c === 'string')
        : [],
      invitedProfileIds: Array.isArray(body.invitedProfileIds)
        ? body.invitedProfileIds.filter((id): id is string => typeof id === 'string')
        : [],
    };
  };

  const handleCollectiveAction = async (
    actor: CollectiveActor,
    action:
      | 'create'
      | 'join'
      | 'invite'
      | 'respond_invite'
      | 'contribute'
      | 'message'
      | 'validate',
    req: express.Request,
    res: express.Response
  ) => {
    if (action === 'create') {
      const payload = parseCollectiveQuestPayload(req.body);
      const result = await createCollectiveQuestInDb(actor, payload, getSidequestsSnapshot);
      if (!result.ok) {
        res.status(400).json({ error: result.errorKey, errorKey: result.errorKey });
        return;
      }
      res.status(201).json({ questId: result.questId, snapshot: result.snapshot });
      return;
    }

    if (action === 'respond_invite') {
      const inviteId = String(req.params.inviteId || '').trim();
      if (!SAFE_ID_PATTERN.test(inviteId)) {
        res.status(400).json({ error: 'Invalid invite ID.' });
        return;
      }
      const rawAction = (req.body as { action?: unknown } | undefined)?.action;
      const inviteAction = rawAction === 'decline' ? 'decline' : rawAction === 'accept' ? 'accept' : null;
      if (!inviteAction) {
        res.status(400).json({ error: 'Invalid invite response action.' });
        return;
      }
      const result = await respondToCollectiveInviteInDb(
        actor,
        inviteId,
        inviteAction,
        getSidequestsSnapshot
      );
      if (!result.ok) {
        res.status(result.statusCode).json({ error: result.error });
        return;
      }
      res.json({ snapshot: result.snapshot });
      return;
    }

    const questId = String(req.params.questId || '').trim();
    if (!SAFE_ID_PATTERN.test(questId)) {
      res.status(400).json({ error: 'Invalid quest ID.' });
      return;
    }

    if (action === 'join') {
      const result = await joinCollectiveTeamInDb(actor, questId, getSidequestsSnapshot);
      if (!result.ok) {
        res.status(result.statusCode).json({ error: result.error });
        return;
      }
      res.json({ snapshot: result.snapshot });
      return;
    }

    if (action === 'invite') {
      const rawTargets = (req.body as { targetIds?: unknown } | undefined)?.targetIds;
      const targetIds = Array.isArray(rawTargets)
        ? rawTargets.filter((id): id is string => typeof id === 'string')
        : [];
      const result = await inviteCommunityMembersInDb(
        actor,
        questId,
        targetIds,
        getSidequestsSnapshot
      );
      if (!result.ok) {
        res.status(result.statusCode).json({ error: result.error });
        return;
      }
      res.json({ snapshot: result.snapshot });
      return;
    }

    if (action === 'contribute') {
      const body = (req.body ?? {}) as {
        proofType?: unknown;
        proofSummary?: unknown;
        stepsDelta?: unknown;
      };
      const result = await submitCollectiveContributionInDb(
        actor,
        questId,
        {
          proofType: body.proofType,
          proofSummary: body.proofSummary,
          stepsDelta: body.stepsDelta,
        },
        getSidequestsSnapshot
      );
      if (!result.ok) {
        res.status(result.statusCode).json({ error: result.error, errorKey: result.error });
        return;
      }
      res.status(201).json({ snapshot: result.snapshot });
      return;
    }

    if (action === 'message') {
      const rawBody = (req.body as { body?: unknown } | undefined)?.body;
      const result = await postCollectiveMessageInDb(
        actor,
        questId,
        rawBody,
        getSidequestsSnapshot
      );
      if (!result.ok) {
        res.status(result.statusCode).json({ error: result.error, errorKey: result.error });
        return;
      }
      res.status(201).json({ snapshot: result.snapshot });
      return;
    }

    const result = await validateCollectiveQuestInDb(actor, questId, getSidequestsSnapshot);
    if (!result.ok) {
      res.status(result.statusCode).json({ error: result.error });
      return;
    }
    res.json({
      snapshot: result.snapshot,
      progression: result.progression,
      rewardedCount: result.rewardedCount,
    });
  };

  const withAuthCollective =
    (
      action:
        | 'create'
        | 'join'
        | 'invite'
        | 'respond_invite'
        | 'contribute'
        | 'message'
        | 'validate'
    ) =>
    async (req: AuthRequest, res: express.Response) => {
      try {
        const actor = await resolveAuthCollectiveActor(req);
        await handleCollectiveAction(actor, action, req, res);
      } catch (error: unknown) {
        console.error(`Auth collective action (${action}) error:`, error);
        res.status(500).json({ error: 'Unable to process collective quest action.' });
      }
    };

  const withDemoCollective =
    (
      action:
        | 'create'
        | 'join'
        | 'invite'
        | 'respond_invite'
        | 'contribute'
        | 'message'
        | 'validate'
    ) =>
    async (req: express.Request, res: express.Response) => {
      const profileId = String(req.params.profileId || '');
      if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
        res.status(403).json({ error: 'Forbidden demo profile ID.' });
        return;
      }
      try {
        const actor = await resolveDemoCollectiveActor(profileId);
        await handleCollectiveAction(actor, action, req, res);
      } catch (error: unknown) {
        console.error(`Demo collective action (${action}) error:`, error);
        res.status(500).json({ error: 'Unable to process collective quest action.' });
      }
    };

  app.post('/api/sidequests/me/collective', requireAuth, withAuthCollective('create'));
  app.post(
    '/api/sidequests/me/collective/invites/:inviteId/respond',
    requireAuth,
    withAuthCollective('respond_invite')
  );
  app.post('/api/sidequests/me/:questId/collective/join', requireAuth, withAuthCollective('join'));
  app.post('/api/sidequests/me/:questId/collective/invite', requireAuth, withAuthCollective('invite'));
  app.post(
    '/api/sidequests/me/:questId/collective/contribute',
    requireAuth,
    withAuthCollective('contribute')
  );
  app.post(
    '/api/sidequests/me/:questId/collective/messages',
    requireAuth,
    withAuthCollective('message')
  );
  app.post(
    '/api/sidequests/me/:questId/collective/validate',
    requireAuth,
    withAuthCollective('validate')
  );

  app.post('/api/sidequests/demo/:profileId/collective', withDemoCollective('create'));
  app.post(
    '/api/sidequests/demo/:profileId/collective/invites/:inviteId/respond',
    withDemoCollective('respond_invite')
  );
  app.post(
    '/api/sidequests/demo/:profileId/:questId/collective/join',
    withDemoCollective('join')
  );
  app.post(
    '/api/sidequests/demo/:profileId/:questId/collective/invite',
    withDemoCollective('invite')
  );
  app.post(
    '/api/sidequests/demo/:profileId/:questId/collective/contribute',
    withDemoCollective('contribute')
  );
  app.post(
    '/api/sidequests/demo/:profileId/:questId/collective/messages',
    withDemoCollective('message')
  );
  app.post(
    '/api/sidequests/demo/:profileId/:questId/collective/validate',
    withDemoCollective('validate')
  );

  // --- SIDEQUEST LEADERBOARD ROUTES (Friends, Community, Global · Today / Week / Month / All-Time) ---
  app.get('/api/sidequests/leaderboard/public', async (req, res) => {
    try {
      const scope = normalizeLeaderboardScope(req.query.scope);
      const period = normalizeLeaderboardPeriod(req.query.period);
      const communityId =
        typeof req.query.communityId === 'string' ? req.query.communityId.trim() : null;
      const snapshot = await getSidequestLeaderboardSnapshot({
        viewerUid: null,
        scope,
        period,
        communityId,
      });
      res.json({ snapshot });
    } catch (error: unknown) {
      console.error('GET /api/sidequests/leaderboard/public error:', error);
      res.status(500).json({ error: 'Unable to load SIDEQUEST leaderboard.' });
    }
  });

  app.get('/api/sidequests/leaderboard/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const scope = normalizeLeaderboardScope(req.query.scope);
      const period = normalizeLeaderboardPeriod(req.query.period);
      const communityId =
        typeof req.query.communityId === 'string' ? req.query.communityId.trim() : null;

      const existingProfile = await getUserProfileByUid(uid);
      await ensureAuthenticatedUserLeaderboardPresence({
        uid,
        username: existingProfile?.username,
        displayName: existingProfile?.displayName || req.user?.name,
        avatarUrl: existingProfile?.avatarUrl,
      });

      const snapshot = await getSidequestLeaderboardSnapshot({
        viewerUid: uid,
        scope,
        period,
        communityId,
      });
      res.json({ snapshot });
    } catch (error: unknown) {
      console.error('GET /api/sidequests/leaderboard/me error:', error);
      res.status(500).json({ error: 'Unable to load SIDEQUEST leaderboard.' });
    }
  });

  app.post(
    '/api/sidequests/leaderboard/me/communities',
    requireAuth,
    async (req: AuthRequest, res) => {
      try {
        const uid = req.user!.uid;
        const body = (req.body ?? {}) as { communityId?: unknown; action?: unknown };
        const communityId = typeof body.communityId === 'string' ? body.communityId.trim() : '';
        const action = body.action === 'leave' ? 'leave' : body.action === 'join' ? 'join' : null;
        if (!SAFE_ID_PATTERN.test(communityId) || !action) {
          res.status(400).json({ error: 'Invalid community membership payload.' });
          return;
        }
        if (action === 'join') {
          const targetComm = SEED_DISCOVER_COMMUNITIES.find((c) => c.id === communityId);
          if (targetComm && !targetComm.isMinorSafe) {
            const safetyRec = await getUserSafetyRecord(uid);
            const viewerAgeGroup = safetyRec.storedBirthDate
              ? getAgeGroup(safetyRec.storedBirthDate).ageGroup
              : '15-17';
            if (viewerAgeGroup === '15-17') {
              res.status(403).json({
                error: '18+ communities cannot be joined under minor protection.',
                code: 'forbidden_minor',
              });
              return;
            }
          }
        }
        const existingProfile = await getUserProfileByUid(uid);
        await ensureAuthenticatedUserLeaderboardPresence({
          uid,
          username: existingProfile?.username,
          displayName: existingProfile?.displayName || req.user?.name,
          avatarUrl: existingProfile?.avatarUrl,
        });
        const joinedCommunityIds = await syncUserCommunityMembershipInDb(uid, communityId, action);
        res.json({ joinedCommunityIds });
      } catch (error: unknown) {
        if (error instanceof Error && error.message === 'invalid_community') {
          res.status(400).json({ error: 'Unknown community ID.' });
          return;
        }
        console.error('POST /api/sidequests/leaderboard/me/communities error:', error);
        res.status(500).json({ error: 'Unable to update community membership.' });
      }
    }
  );

  app.get('/api/sidequests/leaderboard/demo/:profileId', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    try {
      const scope = normalizeLeaderboardScope(req.query.scope);
      const period = normalizeLeaderboardPeriod(req.query.period);
      const communityId =
        typeof req.query.communityId === 'string' ? req.query.communityId.trim() : null;
      const snapshot = await getSidequestLeaderboardSnapshot({
        viewerUid: `demo:${profileId}`,
        scope,
        period,
        communityId,
      });
      res.json({ snapshot });
    } catch (error: unknown) {
      console.error('GET /api/sidequests/leaderboard/demo error:', error);
      res.status(500).json({ error: 'Unable to load demo SIDEQUEST leaderboard.' });
    }
  });

  app.post('/api/sidequests/leaderboard/demo/:profileId/communities', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    try {
      const body = (req.body ?? {}) as { communityId?: unknown; action?: unknown };
      const communityId = typeof body.communityId === 'string' ? body.communityId.trim() : '';
      const action = body.action === 'leave' ? 'leave' : body.action === 'join' ? 'join' : null;
      if (!SAFE_ID_PATTERN.test(communityId) || !action) {
        res.status(400).json({ error: 'Invalid community membership payload.' });
        return;
      }
      if (action === 'join') {
        const targetComm = SEED_DISCOVER_COMMUNITIES.find((c) => c.id === communityId);
        if (targetComm && !targetComm.isMinorSafe) {
          const birthDate = DEMO_AUTHORITATIVE_BIRTHDATES[profileId];
          const viewerAgeGroup = birthDate ? getAgeGroup(birthDate).ageGroup : '15-17';
          if (viewerAgeGroup === '15-17') {
            res.status(403).json({
              error: '18+ communities cannot be joined under minor protection.',
              code: 'forbidden_minor',
            });
            return;
          }
        }
      }
      const joinedCommunityIds = await syncUserCommunityMembershipInDb(
        `demo:${profileId}`,
        communityId,
        action
      );
      res.json({ joinedCommunityIds });
    } catch (error: unknown) {
      if (error instanceof Error && error.message === 'invalid_community') {
        res.status(400).json({ error: 'Unknown community ID.' });
        return;
      }
      console.error('POST /api/sidequests/leaderboard/demo/communities error:', error);
      res.status(500).json({ error: 'Unable to update demo community membership.' });
    }
  });

  // --- SIDEQUEST RANK THRESHOLDS CONFIG ROUTES (Admin-configurable, Cloud SQL persisted) ---
  app.get('/api/ranks/config', async (_req, res) => {
    try {
      const config = await getRankConfigFromDb();
      res.json(config);
    } catch (error: unknown) {
      console.error('GET /api/ranks/config error:', error);
      res.status(500).json({ error: 'Unable to load SIDEQUEST rank configuration.' });
    }
  });

  app.put('/api/ranks/config/me', requireAuth, async (req: AuthRequest, res) => {
    const user = req.user!;
    const isAdmin =
      (user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL && user.email_verified === true) ||
      user.role === 'admin';
    if (!isAdmin) {
      res.status(403).json({ error: 'Forbidden: Admin role required.' });
      return;
    }

    try {
      const body = (req.body ?? {}) as { reset?: unknown; thresholds?: unknown };
      if (body.reset === true) {
        const result = await resetRankThresholdsInDb(user.uid);
        res.json(result);
        return;
      }
      const updated = await updateRankThresholdsInDb(body.thresholds, user.uid);
      if (!updated.ok) {
        res.status(400).json({
          error: 'Invalid rank thresholds configuration.',
          errorKey: updated.errorKey,
          tier: updated.tier,
        });
        return;
      }
      res.json({ thresholds: updated.thresholds, updatedAt: updated.updatedAt });
    } catch (error: unknown) {
      console.error('PUT /api/ranks/config/me error:', error);
      res.status(500).json({ error: 'Unable to save SIDEQUEST rank configuration.' });
    }
  });

  app.put('/api/ranks/config/demo/:profileId', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    if (DEMO_PROFILE_CREATOR_INFO[profileId]?.role !== 'admin') {
      res.status(403).json({ error: 'Forbidden: Admin role required to edit rank thresholds.' });
      return;
    }

    try {
      const body = (req.body ?? {}) as { reset?: unknown; thresholds?: unknown };
      if (body.reset === true) {
        const result = await resetRankThresholdsInDb(`demo:${profileId}`);
        res.json(result);
        return;
      }
      const updated = await updateRankThresholdsInDb(body.thresholds, `demo:${profileId}`);
      if (!updated.ok) {
        res.status(400).json({
          error: 'Invalid rank thresholds configuration.',
          errorKey: updated.errorKey,
          tier: updated.tier,
        });
        return;
      }
      res.json({ thresholds: updated.thresholds, updatedAt: updated.updatedAt });
    } catch (error: unknown) {
      console.error('PUT /api/ranks/config/demo error:', error);
      res.status(500).json({ error: 'Unable to save demo SIDEQUEST rank configuration.' });
    }
  });

  // --- DISCOVER ROUTES (Dynamic multi-entity search, search history, personalized recommendations, community detail & RSVPs) ---
  const resolveAuthDiscoverViewer = async (req: AuthRequest) => {
    const uid = req.user!.uid;
    const [existingProfile, safetyRec] = await Promise.all([
      getUserProfileByUid(uid),
      getUserSafetyRecord(uid),
    ]);
    const displayName = existingProfile?.displayName || req.user?.name || 'Membre VIBE';
    await ensureAuthenticatedUserLeaderboardPresence({
      uid,
      username: existingProfile?.username,
      displayName,
      avatarUrl: existingProfile?.avatarUrl,
    });
    const viewerAgeGroup = safetyRec.storedBirthDate
      ? getAgeGroup(safetyRec.storedBirthDate).ageGroup
      : ('15-17' as const);
    return { uid, displayName, viewerAgeGroup };
  };

  const resolveDemoDiscoverViewer = (profileId: string) => {
    const birthDate = DEMO_AUTHORITATIVE_BIRTHDATES[profileId];
    const viewerAgeGroup = birthDate ? getAgeGroup(birthDate).ageGroup : ('15-17' as const);
    const displayName = DEMO_PROFILE_CREATOR_INFO[profileId]?.name ?? 'Membre VIBE';
    return { uid: `demo:${profileId}`, displayName, viewerAgeGroup };
  };

  const parseRecommendationsQuery = (query: express.Request['query']) => {
    const category = normalizeDiscoverCategory(query.category);
    const refreshSeedRaw = Number(query.refreshSeed);
    const refreshSeed = Number.isFinite(refreshSeedRaw)
      ? Math.max(1, Math.floor(refreshSeedRaw))
      : 1;
    const limitRaw = Number(query.limit);
    const limit = Number.isFinite(limitRaw)
      ? Math.max(1, Math.min(12, Math.floor(limitRaw)))
      : DISCOVER_PAGE_SIZE;
    const fallbackInterestIds =
      typeof query.fallbackInterestIds === 'string' && query.fallbackInterestIds.trim()
        ? query.fallbackInterestIds
            .split(',')
            .map((s) => s.trim())
            .filter((s) => SAFE_ID_PATTERN.test(s))
            .slice(0, 12)
        : undefined;
    const sectionOffsets: Partial<Record<DiscoverRecommendationSectionId, number>> = {};
    const sectionKeys: DiscoverRecommendationSectionId[] = [
      'recommended',
      'popular',
      'new',
      'active',
      'friends',
    ];
    for (const sec of sectionKeys) {
      const val = Number(query[`${sec}Offset`]);
      if (Number.isFinite(val) && val >= 0) {
        sectionOffsets[sec] = Math.floor(val);
      }
    }
    return { category, refreshSeed, limit, fallbackInterestIds, sectionOffsets };
  };

  const parseSearchParams = (query: express.Request['query']) => {
    const rawQuery = typeof query.q === 'string' ? query.q.trim().slice(0, 80) : '';
    const category = normalizeDiscoverCategory(query.category);
    const limitRaw = Number(query.limit);
    const limitPerType = Number.isFinite(limitRaw)
      ? Math.max(1, Math.min(12, Math.floor(limitRaw)))
      : 6;
    return { rawQuery, category, limitPerType };
  };

  app.get('/api/discover/public/recommendations', async (req, res) => {
    try {
      const params = parseRecommendationsQuery(req.query);
      const recommendations = await getDiscoverRecommendationsInDb({
        viewerUid: null,
        viewerAgeGroup: '15-17',
        ...params,
      });
      res.json({ recommendations });
    } catch (error: unknown) {
      console.error('GET /api/discover/public/recommendations error:', error);
      res.status(500).json({ error: 'Unable to load Discover recommendations.' });
    }
  });

  app.get('/api/discover/me/recommendations', requireAuth, async (req: AuthRequest, res) => {
    try {
      const viewer = await resolveAuthDiscoverViewer(req);
      const params = parseRecommendationsQuery(req.query);
      const recommendations = await getDiscoverRecommendationsInDb({
        viewerUid: viewer.uid,
        viewerAgeGroup: viewer.viewerAgeGroup,
        ...params,
      });
      res.json({ recommendations });
    } catch (error: unknown) {
      console.error('GET /api/discover/me/recommendations error:', error);
      res.status(500).json({ error: 'Unable to load Discover recommendations.' });
    }
  });

  app.get('/api/discover/demo/:profileId/recommendations', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    try {
      const viewer = resolveDemoDiscoverViewer(profileId);
      const params = parseRecommendationsQuery(req.query);
      const recommendations = await getDiscoverRecommendationsInDb({
        viewerUid: viewer.uid,
        viewerAgeGroup: viewer.viewerAgeGroup,
        ...params,
      });
      res.json({ recommendations });
    } catch (error: unknown) {
      console.error('GET /api/discover/demo/recommendations error:', error);
      res.status(500).json({ error: 'Unable to load demo Discover recommendations.' });
    }
  });

  app.get('/api/discover/public/search', async (req, res) => {
    try {
      const params = parseSearchParams(req.query);
      const results = await searchDiscoverInDb({
        viewerUid: null,
        viewerAgeGroup: '15-17',
        ...params,
      });
      res.json({ results });
    } catch (error: unknown) {
      console.error('GET /api/discover/public/search error:', error);
      res.status(500).json({ error: 'Unable to search Discover.' });
    }
  });

  app.get('/api/discover/me/search', requireAuth, async (req: AuthRequest, res) => {
    try {
      const viewer = await resolveAuthDiscoverViewer(req);
      const params = parseSearchParams(req.query);
      const results = await searchDiscoverInDb({
        viewerUid: viewer.uid,
        viewerAgeGroup: viewer.viewerAgeGroup,
        ...params,
      });
      res.json({ results });
    } catch (error: unknown) {
      console.error('GET /api/discover/me/search error:', error);
      res.status(500).json({ error: 'Unable to search Discover.' });
    }
  });

  app.get('/api/discover/demo/:profileId/search', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    try {
      const viewer = resolveDemoDiscoverViewer(profileId);
      const params = parseSearchParams(req.query);
      const results = await searchDiscoverInDb({
        viewerUid: viewer.uid,
        viewerAgeGroup: viewer.viewerAgeGroup,
        ...params,
      });
      res.json({ results });
    } catch (error: unknown) {
      console.error('GET /api/discover/demo/search error:', error);
      res.status(500).json({ error: 'Unable to search demo Discover.' });
    }
  });

  app.get('/api/discover/me/history', requireAuth, async (req: AuthRequest, res) => {
    try {
      const history = await getDiscoverSearchHistoryInDb(req.user!.uid);
      res.json({ history });
    } catch (error: unknown) {
      console.error('GET /api/discover/me/history error:', error);
      res.status(500).json({ error: 'Unable to load search history.' });
    }
  });

  app.post('/api/discover/me/history', requireAuth, async (req: AuthRequest, res) => {
    try {
      const body = (req.body ?? {}) as {
        query?: unknown;
        kind?: unknown;
        targetId?: unknown;
      };
      const query = typeof body.query === 'string' ? body.query.trim() : '';
      if (query.length < 2) {
        const history = await getDiscoverSearchHistoryInDb(req.user!.uid);
        res.json({ history });
        return;
      }
      const kind = (typeof body.kind === 'string' ? body.kind : 'query') as
        | DiscoverSearchEntityKind
        | 'query';
      const targetId =
        typeof body.targetId === 'string' && SAFE_ID_PATTERN.test(body.targetId.trim())
          ? body.targetId.trim()
          : null;
      const history = await recordDiscoverSearchHistoryInDb({
        uid: req.user!.uid,
        query,
        kind,
        targetId,
      });
      res.status(201).json({ history });
    } catch (error: unknown) {
      console.error('POST /api/discover/me/history error:', error);
      res.status(500).json({ error: 'Unable to save search history.' });
    }
  });

  app.delete('/api/discover/me/history/:entryId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rawEntry = String(req.params.entryId || '').trim();
      const entryId = rawEntry === 'all' ? 'all' : Number(rawEntry);
      if (entryId !== 'all' && (!Number.isInteger(entryId) || entryId <= 0)) {
        res.status(400).json({ error: 'Invalid history entry ID.' });
        return;
      }
      const history = await deleteDiscoverSearchHistoryInDb(req.user!.uid, entryId);
      res.json({ history });
    } catch (error: unknown) {
      console.error('DELETE /api/discover/me/history error:', error);
      res.status(500).json({ error: 'Unable to delete search history.' });
    }
  });

  app.get('/api/discover/demo/:profileId/history', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    try {
      const history = await getDiscoverSearchHistoryInDb(`demo:${profileId}`);
      res.json({ history });
    } catch (error: unknown) {
      console.error('GET /api/discover/demo/history error:', error);
      res.status(500).json({ error: 'Unable to load demo search history.' });
    }
  });

  app.post('/api/discover/demo/:profileId/history', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    try {
      const body = (req.body ?? {}) as {
        query?: unknown;
        kind?: unknown;
        targetId?: unknown;
      };
      const query = typeof body.query === 'string' ? body.query.trim() : '';
      if (query.length < 2) {
        const history = await getDiscoverSearchHistoryInDb(`demo:${profileId}`);
        res.json({ history });
        return;
      }
      const kind = (typeof body.kind === 'string' ? body.kind : 'query') as
        | DiscoverSearchEntityKind
        | 'query';
      const targetId =
        typeof body.targetId === 'string' && SAFE_ID_PATTERN.test(body.targetId.trim())
          ? body.targetId.trim()
          : null;
      const history = await recordDiscoverSearchHistoryInDb({
        uid: `demo:${profileId}`,
        query,
        kind,
        targetId,
      });
      res.status(201).json({ history });
    } catch (error: unknown) {
      console.error('POST /api/discover/demo/history error:', error);
      res.status(500).json({ error: 'Unable to save demo search history.' });
    }
  });

  app.delete('/api/discover/demo/:profileId/history/:entryId', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    try {
      const rawEntry = String(req.params.entryId || '').trim();
      const entryId = rawEntry === 'all' ? 'all' : Number(rawEntry);
      if (entryId !== 'all' && (!Number.isInteger(entryId) || entryId <= 0)) {
        res.status(400).json({ error: 'Invalid history entry ID.' });
        return;
      }
      const history = await deleteDiscoverSearchHistoryInDb(`demo:${profileId}`, entryId);
      res.json({ history });
    } catch (error: unknown) {
      console.error('DELETE /api/discover/demo/history error:', error);
      res.status(500).json({ error: 'Unable to delete demo search history.' });
    }
  });

  app.get('/api/discover/public/communities/:communityId', async (req, res) => {
    const communityId = String(req.params.communityId || '').trim();
    if (!SAFE_ID_PATTERN.test(communityId)) {
      res.status(400).json({ error: 'Invalid community ID.' });
      return;
    }
    try {
      const result = await getCommunityDetailInDb({
        communityId,
        viewerUid: null,
        viewerAgeGroup: '15-17',
      });
      if (!result.ok) {
        res.status(result.code === 'forbidden_minor' ? 403 : 404).json({
          error: result.error,
          code: result.code,
        });
        return;
      }
      res.json({ detail: result.detail });
    } catch (error: unknown) {
      console.error('GET /api/discover/public/communities error:', error);
      res.status(500).json({ error: 'Unable to load community detail.' });
    }
  });

  app.get(
    '/api/discover/me/communities/:communityId',
    requireAuth,
    async (req: AuthRequest, res) => {
      const communityId = String(req.params.communityId || '').trim();
      if (!SAFE_ID_PATTERN.test(communityId)) {
        res.status(400).json({ error: 'Invalid community ID.' });
        return;
      }
      try {
        const viewer = await resolveAuthDiscoverViewer(req);
        const result = await getCommunityDetailInDb({
          communityId,
          viewerUid: viewer.uid,
          viewerAgeGroup: viewer.viewerAgeGroup,
        });
        if (!result.ok) {
          res.status(result.code === 'forbidden_minor' ? 403 : 404).json({
            error: result.error,
            code: result.code,
          });
          return;
        }
        res.json({ detail: result.detail });
      } catch (error: unknown) {
        console.error('GET /api/discover/me/communities error:', error);
        res.status(500).json({ error: 'Unable to load community detail.' });
      }
    }
  );

  app.get('/api/discover/demo/:profileId/communities/:communityId', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    const communityId = String(req.params.communityId || '').trim();
    if (!SAFE_ID_PATTERN.test(communityId)) {
      res.status(400).json({ error: 'Invalid community ID.' });
      return;
    }
    try {
      const viewer = resolveDemoDiscoverViewer(profileId);
      const result = await getCommunityDetailInDb({
        communityId,
        viewerUid: viewer.uid,
        viewerAgeGroup: viewer.viewerAgeGroup,
      });
      if (!result.ok) {
        res.status(result.code === 'forbidden_minor' ? 403 : 404).json({
          error: result.error,
          code: result.code,
        });
        return;
      }
      res.json({ detail: result.detail });
    } catch (error: unknown) {
      console.error('GET /api/discover/demo/communities error:', error);
      res.status(500).json({ error: 'Unable to load demo community detail.' });
    }
  });

  app.post(
    '/api/discover/me/events/:eventId/rsvp',
    requireAuth,
    async (req: AuthRequest, res) => {
      const eventId = String(req.params.eventId || '').trim();
      if (!SAFE_ID_PATTERN.test(eventId)) {
        res.status(400).json({ error: 'Invalid event ID.' });
        return;
      }
      try {
        const viewer = await resolveAuthDiscoverViewer(req);
        const result = await toggleCommunityEventRsvpInDb({
          eventId,
          uid: viewer.uid,
          viewerAgeGroup: viewer.viewerAgeGroup,
        });
        if (!result.ok) {
          res.status(result.code === 'forbidden_minor' ? 403 : 404).json({
            error: result.error,
            code: result.code,
          });
          return;
        }
        res.json({
          attendeesCount: result.attendeesCount,
          userAttending: result.userAttending,
        });
      } catch (error: unknown) {
        console.error('POST /api/discover/me/events/rsvp error:', error);
        res.status(500).json({ error: 'Unable to toggle event RSVP.' });
      }
    }
  );

  app.post('/api/discover/demo/:profileId/events/:eventId/rsvp', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    const eventId = String(req.params.eventId || '').trim();
    if (!SAFE_ID_PATTERN.test(eventId)) {
      res.status(400).json({ error: 'Invalid event ID.' });
      return;
    }
    try {
      const viewer = resolveDemoDiscoverViewer(profileId);
      const result = await toggleCommunityEventRsvpInDb({
        eventId,
        uid: viewer.uid,
        viewerAgeGroup: viewer.viewerAgeGroup,
      });
      if (!result.ok) {
        res.status(result.code === 'forbidden_minor' ? 403 : 404).json({
          error: result.error,
          code: result.code,
        });
        return;
      }
      res.json({
        attendeesCount: result.attendeesCount,
        userAttending: result.userAttending,
      });
    } catch (error: unknown) {
      console.error('POST /api/discover/demo/events/rsvp error:', error);
      res.status(500).json({ error: 'Unable to toggle demo event RSVP.' });
    }
  });

  // --- DISCOVER EVENTS FEED, DETAIL, PUBLISHING & REMINDERS ---
  const parseEventsFeedQuery = (query: express.Request['query']) => {
    const eventType = normalizeEventTypeFilter(query.eventType);
    const category = normalizeDiscoverCategory(query.category);
    const offsetRaw = Number(query.offset);
    const offset = Number.isFinite(offsetRaw) ? Math.max(0, Math.floor(offsetRaw)) : 0;
    const limitRaw = Number(query.limit);
    const limit = Number.isFinite(limitRaw)
      ? Math.max(1, Math.min(24, Math.floor(limitRaw)))
      : 6;
    return { eventType, category, offset, limit };
  };

  const parsePublishEventBody = (rawBody: unknown): PublishEventInput => {
    const raw = (rawBody && typeof rawBody === 'object' ? rawBody : {}) as Record<string, unknown>;
    return {
      communityId: typeof raw.communityId === 'string' ? raw.communityId.trim() : '',
      eventType: normalizeEventType(raw.eventType),
      title: typeof raw.title === 'string' ? raw.title : '',
      description: typeof raw.description === 'string' ? raw.description : '',
      dateStr: typeof raw.dateStr === 'string' ? raw.dateStr : '',
      timeStr: typeof raw.timeStr === 'string' ? raw.timeStr : '',
      timezone: typeof raw.timezone === 'string' ? raw.timezone : 'Europe/Paris',
      durationHours: Number(raw.durationHours) || 2,
      locationLabel: typeof raw.locationLabel === 'string' ? raw.locationLabel : '',
      imageUrl: typeof raw.imageUrl === 'string' ? raw.imageUrl : '',
      isMinorSafe: raw.isMinorSafe !== false,
    };
  };

  app.get('/api/discover/public/events', async (req, res) => {
    try {
      const params = parseEventsFeedQuery(req.query);
      const eventsFeed = await listDiscoverEventsInDb({
        viewerUid: null,
        viewerAgeGroup: '15-17',
        ...params,
      });
      res.json({ eventsFeed });
    } catch (error: unknown) {
      console.error('GET /api/discover/public/events error:', error);
      res.status(500).json({ error: 'Unable to load Discover events.' });
    }
  });

  app.get('/api/discover/me/events', requireAuth, async (req: AuthRequest, res) => {
    try {
      const viewer = await resolveAuthDiscoverViewer(req);
      const params = parseEventsFeedQuery(req.query);
      const eventsFeed = await listDiscoverEventsInDb({
        viewerUid: viewer.uid,
        viewerAgeGroup: viewer.viewerAgeGroup,
        ...params,
      });
      res.json({ eventsFeed });
    } catch (error: unknown) {
      console.error('GET /api/discover/me/events error:', error);
      res.status(500).json({ error: 'Unable to load Discover events.' });
    }
  });

  app.get('/api/discover/demo/:profileId/events', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    try {
      const viewer = resolveDemoDiscoverViewer(profileId);
      const params = parseEventsFeedQuery(req.query);
      const eventsFeed = await listDiscoverEventsInDb({
        viewerUid: viewer.uid,
        viewerAgeGroup: viewer.viewerAgeGroup,
        ...params,
      });
      res.json({ eventsFeed });
    } catch (error: unknown) {
      console.error('GET /api/discover/demo/events error:', error);
      res.status(500).json({ error: 'Unable to load demo Discover events.' });
    }
  });

  app.get('/api/discover/public/events/:eventId', async (req, res) => {
    const eventId = String(req.params.eventId || '').trim();
    if (!SAFE_ID_PATTERN.test(eventId)) {
      res.status(400).json({ error: 'Invalid event ID.' });
      return;
    }
    try {
      const result = await getDiscoverEventDetailInDb({
        eventId,
        viewerUid: null,
        viewerAgeGroup: '15-17',
      });
      if (!result.ok) {
        res.status(result.code === 'forbidden_minor' ? 403 : 404).json({
          error: result.error,
          code: result.code,
        });
        return;
      }
      res.json({ detail: result.detail });
    } catch (error: unknown) {
      console.error('GET /api/discover/public/events/:eventId error:', error);
      res.status(500).json({ error: 'Unable to load event detail.' });
    }
  });

  app.get('/api/discover/me/events/:eventId', requireAuth, async (req: AuthRequest, res) => {
    const eventId = String(req.params.eventId || '').trim();
    if (!SAFE_ID_PATTERN.test(eventId)) {
      res.status(400).json({ error: 'Invalid event ID.' });
      return;
    }
    try {
      const viewer = await resolveAuthDiscoverViewer(req);
      const result = await getDiscoverEventDetailInDb({
        eventId,
        viewerUid: viewer.uid,
        viewerAgeGroup: viewer.viewerAgeGroup,
      });
      if (!result.ok) {
        res.status(result.code === 'forbidden_minor' ? 403 : 404).json({
          error: result.error,
          code: result.code,
        });
        return;
      }
      res.json({ detail: result.detail });
    } catch (error: unknown) {
      console.error('GET /api/discover/me/events/:eventId error:', error);
      res.status(500).json({ error: 'Unable to load event detail.' });
    }
  });

  app.get('/api/discover/demo/:profileId/events/:eventId', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    const eventId = String(req.params.eventId || '').trim();
    if (!SAFE_ID_PATTERN.test(eventId)) {
      res.status(400).json({ error: 'Invalid event ID.' });
      return;
    }
    try {
      const viewer = resolveDemoDiscoverViewer(profileId);
      const result = await getDiscoverEventDetailInDb({
        eventId,
        viewerUid: viewer.uid,
        viewerAgeGroup: viewer.viewerAgeGroup,
      });
      if (!result.ok) {
        res.status(result.code === 'forbidden_minor' ? 403 : 404).json({
          error: result.error,
          code: result.code,
        });
        return;
      }
      res.json({ detail: result.detail });
    } catch (error: unknown) {
      console.error('GET /api/discover/demo/events/:eventId error:', error);
      res.status(500).json({ error: 'Unable to load demo event detail.' });
    }
  });

  app.post('/api/discover/me/events', requireAuth, async (req: AuthRequest, res) => {
    try {
      const viewer = await resolveAuthDiscoverViewer(req);
      const input = parsePublishEventBody(req.body);
      const result = await publishCommunityEventInDb({
        actorUid: viewer.uid,
        actorName: viewer.displayName,
        actorAgeGroup: viewer.viewerAgeGroup,
        input,
      });
      if (!result.ok) {
        res.status(result.statusCode).json({ error: result.error, errorKey: result.errorKey });
        return;
      }
      res.status(201).json({
        event: result.event,
        notifiedMembersCount: result.notifiedMembersCount,
      });
    } catch (error: unknown) {
      console.error('POST /api/discover/me/events error:', error);
      res.status(500).json({ error: 'Unable to publish community event.' });
    }
  });

  app.post('/api/discover/demo/:profileId/events', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    try {
      const viewer = resolveDemoDiscoverViewer(profileId);
      const input = parsePublishEventBody(req.body);
      const result = await publishCommunityEventInDb({
        actorUid: viewer.uid,
        actorName: viewer.displayName,
        actorAgeGroup: viewer.viewerAgeGroup,
        input,
      });
      if (!result.ok) {
        res.status(result.statusCode).json({ error: result.error, errorKey: result.errorKey });
        return;
      }
      res.status(201).json({
        event: result.event,
        notifiedMembersCount: result.notifiedMembersCount,
      });
    } catch (error: unknown) {
      console.error('POST /api/discover/demo/events error:', error);
      res.status(500).json({ error: 'Unable to publish demo community event.' });
    }
  });

  app.put(
    '/api/discover/me/events/:eventId/reminder',
    requireAuth,
    async (req: AuthRequest, res) => {
      const eventId = String(req.params.eventId || '').trim();
      if (!SAFE_ID_PATTERN.test(eventId)) {
        res.status(400).json({ error: 'Invalid event ID.' });
        return;
      }
      try {
        const viewer = await resolveAuthDiscoverViewer(req);
        const body = (req.body ?? {}) as {
          enabled?: unknown;
          leadMinutes?: unknown;
          sendReminderAlertNow?: unknown;
        };
        const result = await upsertEventReminderInDb({
          eventId,
          uid: viewer.uid,
          viewerAgeGroup: viewer.viewerAgeGroup,
          enabled: body.enabled !== false,
          leadMinutes: normalizeReminderLeadMinutes(body.leadMinutes),
          sendReminderAlertNow: body.sendReminderAlertNow === true,
        });
        if (!result.ok) {
          res.status(result.code === 'forbidden_minor' ? 403 : 404).json({
            error: result.error,
            code: result.code,
          });
          return;
        }
        res.json({ reminder: result.reminder });
      } catch (error: unknown) {
        console.error('PUT /api/discover/me/events/reminder error:', error);
        res.status(500).json({ error: 'Unable to update event reminder.' });
      }
    }
  );

  app.put('/api/discover/demo/:profileId/events/:eventId/reminder', async (req, res) => {
    const profileId = String(req.params.profileId || '');
    if (!ALLOWED_DEMO_PROFILE_IDS.has(profileId)) {
      res.status(403).json({ error: 'Forbidden demo profile ID.' });
      return;
    }
    const eventId = String(req.params.eventId || '').trim();
    if (!SAFE_ID_PATTERN.test(eventId)) {
      res.status(400).json({ error: 'Invalid event ID.' });
      return;
    }
    try {
      const viewer = resolveDemoDiscoverViewer(profileId);
      const body = (req.body ?? {}) as {
        enabled?: unknown;
        leadMinutes?: unknown;
        sendReminderAlertNow?: unknown;
      };
      const result = await upsertEventReminderInDb({
        eventId,
        uid: viewer.uid,
        viewerAgeGroup: viewer.viewerAgeGroup,
        enabled: body.enabled !== false,
        leadMinutes: normalizeReminderLeadMinutes(body.leadMinutes),
        sendReminderAlertNow: body.sendReminderAlertNow === true,
      });
      if (!result.ok) {
        res.status(result.code === 'forbidden_minor' ? 403 : 404).json({
          error: result.error,
          code: result.code,
        });
        return;
      }
      res.json({ reminder: result.reminder });
    } catch (error: unknown) {
      console.error('PUT /api/discover/demo/events/reminder error:', error);
      res.status(500).json({ error: 'Unable to update demo event reminder.' });
    }
  });

  const isProd = process.env['NODE_ENV'] === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (
        (req.method !== 'GET' && req.method !== 'HEAD') ||
        req.path === '/api' ||
        req.path.startsWith('/api/')
      ) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env['PORT'] || 3000);
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`VIBE server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
