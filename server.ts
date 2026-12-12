import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { adminAuth } from './src/lib/firebase-admin.ts';
import { getUserProfileByUid, upsertUserProfile } from './src/db/profiles.ts';
import {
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

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_DEMO_PROFILE_IDS = new Set(['user_maya', 'user_leo', 'user_sora']);
const DEMO_PROFILE_CREATOR_INFO: Record<string, { name: string; username: string }> = {
  user_maya: { name: 'Maya', username: 'maya.studio' },
  user_leo: { name: 'Léo', username: 'leo.skates' },
  user_sora: { name: 'Sora', username: 'sora.admin' },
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
  app.use(express.json({ limit: '1.5mb' }));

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

  // --- PROGRESSION SYNC ROUTES (Real XP history, completed quests, unlocked badges) ---
  app.get('/api/progression/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const progression = await getUserProgression(req.user!.uid);
      res.json({ progression });
    } catch (error: unknown) {
      console.error('GET /api/progression/me error:', error);
      res.status(500).json({ error: 'Unable to load progression.' });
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
      const rawIds = Array.isArray((req.body as { badgeIds?: unknown })?.badgeIds)
        ? ((req.body as { badgeIds: unknown[] }).badgeIds.filter(
            (id): id is string => typeof id === 'string'
          ))
        : [];
      const unlockedBadges = await syncUnlockedBadgesInDb(req.user!.uid, rawIds);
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
      const progression = await getUserProgression(`demo:${profileId}`);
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
      const rawIds = Array.isArray((req.body as { badgeIds?: unknown })?.badgeIds)
        ? ((req.body as { badgeIds: unknown[] }).badgeIds.filter(
            (id): id is string => typeof id === 'string'
          ))
        : [];
      const unlockedBadges = await syncUnlockedBadgesInDb(`demo:${profileId}`, rawIds);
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

  const isProd = process.env['NODE_ENV'] === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env['PORT'] || 3000);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VIBE server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
