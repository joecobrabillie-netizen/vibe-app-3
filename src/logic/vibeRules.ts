import {
  Achievement,
  AgeGroup,
  DailyXpCounter,
  Locale,
  LocalizedText,
  ModerationLog,
  PollOption,
  Profile,
  QuestDifficulty,
  SensitivityLevel,
  UserRole,
} from '../types/vibe';

export interface LevelProgress {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  xpIntoLevel: number;
  xpNeededForNext: number;
  percent: number;
}

export function calculateLevelFromXp(xp: number): number {
  const safeXp = Math.max(0, Math.floor(xp));
  return Math.floor(Math.sqrt(safeXp / 100)) + 1;
}

export function getXpFloorForLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return (safeLevel - 1) * (safeLevel - 1) * 100;
}

export function getLevelProgress(xp: number): LevelProgress {
  const safeXp = Math.max(0, Math.floor(xp));
  const level = calculateLevelFromXp(safeXp);
  const currentLevelXp = getXpFloorForLevel(level);
  const nextLevelXp = getXpFloorForLevel(level + 1);
  const span = Math.max(1, nextLevelXp - currentLevelXp);
  const xpIntoLevel = safeXp - currentLevelXp;
  const xpNeededForNext = nextLevelXp - safeXp;
  const percent = Math.min(100, Math.max(0, Math.round((xpIntoLevel / span) * 100)));

  return {
    level,
    currentLevelXp,
    nextLevelXp,
    xpIntoLevel,
    xpNeededForNext,
    percent,
  };
}

export type RankTier =
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'platinum'
  | 'diamond'
  | 'master'
  | 'vibeur';

export type RankThresholdsMap = Record<RankTier, number>;

export const RANK_TIER_ORDER: readonly RankTier[] = [
  'bronze',
  'silver',
  'gold',
  'platinum',
  'diamond',
  'master',
  'vibeur',
];

export const DEFAULT_RANK_THRESHOLDS: RankThresholdsMap = {
  bronze: 0,
  silver: 500,
  gold: 1500,
  platinum: 3000,
  diamond: 5000,
  master: 7500,
  vibeur: 10_000,
};

export interface VibeRankBaseMeta {
  index: number;
  tier: RankTier;
  name: string;
  label: LocalizedText;
  description: LocalizedText;
  rewards: readonly LocalizedText[];
  accentHex: string;
  softBgHex: string;
}

export interface VibeRankDefinition extends VibeRankBaseMeta {
  minXp: number;
  maxXp: number | null;
}

export const VIBEUR_CERTIFICATION_XP = 10_000;
export const SMALL_QUEST_XP = 5;
export const GRAND_QUEST_XP = 25;
export const EXTREME_QUEST_XP = 50;

export const VIBE_RANK_METADATA: readonly VibeRankBaseMeta[] = [
  {
    index: 0,
    tier: 'bronze',
    name: 'Bronze',
    label: { fr: 'Bronze', en: 'Bronze' },
    description: {
      fr: 'Premier palier d’entrée sur SIDEQUEST : découvre les défis quotidiens, rejoins tes premières communautés et lance ta progression.',
      en: 'Starting tier on SIDEQUEST: explore daily quests, join your first communities, and launch your creative streak.',
    },
    rewards: [
      { fr: 'Emblème Bronze sur le profil et le classement', en: 'Bronze emblem on profile and leaderboard' },
      { fr: 'Accès aux quêtes quotidiennes et défis entre amis', en: 'Access to daily quests and friend challenges' },
    ],
    accentHex: '#B46936',
    softBgHex: '#F8ECE1',
  },
  {
    index: 1,
    tier: 'silver',
    name: 'Argent',
    label: { fr: 'Argent', en: 'Silver' },
    description: {
      fr: 'Tu gagnes en régularité : tes contributions créatives et tes missions hebdomadaires comptent déjà dans ton cercle.',
      en: 'You are building momentum: your creative posts and weekly quests stand out across your circle.',
    },
    rewards: [
      { fr: 'Emblème Argent double-bouclier distinctif', en: 'Distinctive Silver twin-shield emblem' },
      { fr: 'Badge de palier Cap Argent débloqué sur le profil', en: 'Silver Milestone badge unlocked on profile' },
      { fr: 'Création de quêtes hebdomadaires et collectives', en: 'Create weekly and collective community quests' },
    ],
    accentHex: '#64748B',
    softBgHex: '#EEF2F6',
  },
  {
    index: 2,
    tier: 'gold',
    name: 'Or',
    label: { fr: 'Or', en: 'Gold' },
    description: {
      fr: 'Membre moteur de VIBE : tu relèves les grands défis avec constance et fédères d’autres créatifs autour de projets concrets.',
      en: 'Core VIBE contributor: you consistently tackle grand challenges and rally creators around real projects.',
    },
    rewards: [
      { fr: 'Couronne Or affichée dans les classements SIDEQUEST', en: 'Gold crown emblem displayed in SIDEQUEST leaderboards' },
      { fr: 'Mise en avant prioritaire des quêtes créées', en: 'Priority spotlight for quests you publish' },
      { fr: 'Rôle de capitaine vérifié sur les quêtes collectives', en: 'Verified team captain badge on collective quests' },
    ],
    accentHex: '#D97706',
    softBgHex: '#FFF6D6',
  },
  {
    index: 3,
    tier: 'platinum',
    name: 'Platine',
    label: { fr: 'Platine', en: 'Platinum' },
    description: {
      fr: 'Créateur confirmé : ta présence anime durablement les communautés et inspire les nouveaux arrivants sur SIDEQUEST.',
      en: 'Seasoned creator: your presence powers communities and inspires newcomers across SIDEQUEST.',
    },
    rewards: [
      { fr: 'Prisme Platine menthe-turquoise sur la carte joueur', en: 'Mint-teal Platinum prism emblem on your player card' },
      { fr: 'Accès anticipé aux événements et défis mensuels', en: 'Early access to monthly events and community challenges' },
      { fr: 'Cadre d’avatar à contour Platine dans le classement', en: 'Platinum-accented avatar border in leaderboards' },
    ],
    accentHex: '#0D9488',
    softBgHex: '#E4FAF4',
  },
  {
    index: 4,
    tier: 'diamond',
    name: 'Diamant',
    label: { fr: 'Diamant', en: 'Diamond' },
    description: {
      fr: 'Élite créative : tu enchaînes les défis difficiles et extrêmes tout en maintenant une dynamique exemplaire.',
      en: 'Creative elite: you conquer hard and extreme challenges while maintaining an inspiring streak.',
    },
    rewards: [
      { fr: 'Gemme Diamant cobalt sur toutes tes publications', en: 'Cobalt Diamond gem emblem across posts and debates' },
      { fr: 'Accès aux défis Extrêmes (+50 XP) en vedette', en: 'Featured access to Extreme (+50 XP) quests' },
      { fr: 'Mention Diamant dans les classements de communauté', en: 'Diamond highlight inside community leaderboards' },
    ],
    accentHex: '#4F46E5',
    softBgHex: '#EAE8FF',
  },
  {
    index: 5,
    tier: 'master',
    name: 'Maître',
    label: { fr: 'Maître', en: 'Master' },
    description: {
      fr: 'Dernière marche avant la légende : ton impact sur les quêtes collectives, débats et créations fait référence sur VIBE.',
      en: 'Final step before legend status: your impact across collective quests, debates, and creations sets the benchmark on VIBE.',
    },
    rewards: [
      { fr: 'Insigne Maître améthyste à étoile polaire', en: 'Amethyst polar-star Master insignia' },
      { fr: 'Statut Mentor SIDEQUEST sur les équipes collectives', en: 'SIDEQUEST Mentor tag inside collective teams' },
      { fr: 'Accès direct au palier ultime de certification VIBEUR', en: 'Direct gateway to final VIBEUR certification' },
    ],
    accentHex: '#9333EA',
    softBgHex: '#F3E8FF',
  },
  {
    index: 6,
    tier: 'vibeur',
    name: 'VIBEUR',
    label: { fr: 'VIBEUR', en: 'VIBEUR' },
    description: {
      fr: 'Le rang suprême de VIBE : une certification officielle qui récompense un parcours créatif complet et un engagement exemplaire.',
      en: 'The supreme VIBE rank: an official certification honoring a complete creative journey and exemplary dedication.',
    },
    rewards: [
      { fr: 'Blason officiel VIBEUR et coche de certification permanente', en: 'Official VIBEUR crest and permanent certification checkmark' },
      { fr: 'Badge Légendaire VIBEUR débloqué sur le profil', en: 'Legendary VIBEUR badge unlocked on profile' },
      { fr: 'Reconnaissance VIBEUR affichée partout (profil, fil, messages, classement)', en: 'VIBEUR recognition shown everywhere (profile, feed, messages, leaderboard)' },
    ],
    accentHex: '#FF3E8A',
    softBgHex: '#FFE4F0',
  },
] as const;

export type RankThresholdValidationErrorKey =
  | 'invalidThresholdNumber'
  | 'bronzeMustBeZero'
  | 'thresholdsMustAscend'
  | 'thresholdTooHigh';

export const MAX_RANK_THRESHOLD_XP = 1_000_000;

export function validateRankThresholds(
  raw: unknown
):
  | { ok: true; thresholds: RankThresholdsMap }
  | { ok: false; errorKey: RankThresholdValidationErrorKey; tier?: RankTier } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, errorKey: 'invalidThresholdNumber' };
  }
  const record = raw as Record<string, unknown>;
  const parsed = {} as RankThresholdsMap;

  for (const tier of RANK_TIER_ORDER) {
    const val = record[tier];
    if (typeof val !== 'number' || !Number.isFinite(val) || !Number.isInteger(val) || val < 0) {
      return { ok: false, errorKey: 'invalidThresholdNumber', tier };
    }
    if (val > MAX_RANK_THRESHOLD_XP) {
      return { ok: false, errorKey: 'thresholdTooHigh', tier };
    }
    parsed[tier] = val;
  }

  if (parsed.bronze !== 0) {
    return { ok: false, errorKey: 'bronzeMustBeZero', tier: 'bronze' };
  }

  for (let i = 1; i < RANK_TIER_ORDER.length; i += 1) {
    const prevTier = RANK_TIER_ORDER[i - 1];
    const currTier = RANK_TIER_ORDER[i];
    if (parsed[currTier] <= parsed[prevTier]) {
      return { ok: false, errorKey: 'thresholdsMustAscend', tier: currTier };
    }
  }

  return { ok: true, thresholds: parsed };
}

export function normalizeRankThresholds(
  thresholds?: Partial<Record<RankTier, number>> | null
): RankThresholdsMap {
  if (!thresholds) {
    return { ...DEFAULT_RANK_THRESHOLDS };
  }
  const merged: Record<RankTier, number> = {
    bronze: thresholds.bronze ?? DEFAULT_RANK_THRESHOLDS.bronze,
    silver: thresholds.silver ?? DEFAULT_RANK_THRESHOLDS.silver,
    gold: thresholds.gold ?? DEFAULT_RANK_THRESHOLDS.gold,
    platinum: thresholds.platinum ?? DEFAULT_RANK_THRESHOLDS.platinum,
    diamond: thresholds.diamond ?? DEFAULT_RANK_THRESHOLDS.diamond,
    master: thresholds.master ?? DEFAULT_RANK_THRESHOLDS.master,
    vibeur: thresholds.vibeur ?? DEFAULT_RANK_THRESHOLDS.vibeur,
  };
  const check = validateRankThresholds(merged);
  if (check.ok) {
    return check.thresholds;
  }
  return { ...DEFAULT_RANK_THRESHOLDS };
}

export function buildVibeRanks(
  thresholds?: Partial<Record<RankTier, number>> | null
): VibeRankDefinition[] {
  const safeThresholds = normalizeRankThresholds(thresholds);
  return VIBE_RANK_METADATA.map((meta, idx) => {
    const nextMeta = VIBE_RANK_METADATA[idx + 1];
    const minXp = safeThresholds[meta.tier];
    const maxXp = nextMeta ? safeThresholds[nextMeta.tier] - 1 : null;
    return {
      ...meta,
      minXp,
      maxXp,
    };
  });
}

export const VIBE_RANKS: readonly VibeRankDefinition[] = buildVibeRanks(DEFAULT_RANK_THRESHOLDS);

export interface VibeRankStatus {
  xp: number;
  currentRank: VibeRankDefinition;
  nextRank: VibeRankDefinition | null;
  xpIntoRank: number;
  xpSpan: number;
  xpMissingForNext: number;
  percentToNext: number;
  vibeurThreshold: number;
  xpMissingForVibeur: number;
  percentToVibeur: number;
  isCertified: boolean;
}

export function getRankFromXP(
  xp: number,
  thresholds?: Partial<Record<RankTier, number>> | null
): VibeRankStatus {
  const safeXp = Number.isFinite(xp) ? Math.max(0, Math.floor(xp)) : 0;
  const ranks = thresholds ? buildVibeRanks(thresholds) : VIBE_RANKS;

  let currentRank = ranks[0];
  for (let i = ranks.length - 1; i >= 0; i -= 1) {
    if (safeXp >= ranks[i].minXp) {
      currentRank = ranks[i];
      break;
    }
  }

  const nextRank = currentRank.index < ranks.length - 1 ? ranks[currentRank.index + 1] : null;
  const vibeurThreshold = Math.max(1, ranks[ranks.length - 1].minXp);
  const isCertified = safeXp >= vibeurThreshold;

  const xpIntoRank = safeXp - currentRank.minXp;
  const xpSpan = nextRank ? Math.max(1, nextRank.minXp - currentRank.minXp) : 1;
  const xpMissingForNext = nextRank ? Math.max(0, nextRank.minXp - safeXp) : 0;
  const percentToNext = nextRank
    ? Math.min(100, Math.max(0, Math.round((xpIntoRank / xpSpan) * 100)))
    : 100;

  const xpMissingForVibeur = Math.max(0, vibeurThreshold - safeXp);
  const percentToVibeur = Math.min(
    100,
    Math.max(0, Math.round((safeXp / vibeurThreshold) * 100))
  );

  return {
    xp: safeXp,
    currentRank,
    nextRank,
    xpIntoRank,
    xpSpan,
    xpMissingForNext,
    percentToNext,
    vibeurThreshold,
    xpMissingForVibeur,
    percentToVibeur,
    isCertified,
  };
}

export interface NextRankConditions {
  hasNextRank: boolean;
  targetXp: number;
  xpRemaining: number;
  easyQuestsNeeded: number;
  grandQuestsNeeded: number;
  extremeQuestsNeeded: number;
}

export function getNextRankUnlockConditions(rankStatus: VibeRankStatus): NextRankConditions {
  if (!rankStatus.nextRank) {
    return {
      hasNextRank: false,
      targetXp: rankStatus.vibeurThreshold,
      xpRemaining: 0,
      easyQuestsNeeded: 0,
      grandQuestsNeeded: 0,
      extremeQuestsNeeded: 0,
    };
  }
  const xpRemaining = Math.max(0, rankStatus.xpMissingForNext);
  return {
    hasNextRank: true,
    targetXp: rankStatus.nextRank.minXp,
    xpRemaining,
    easyQuestsNeeded: Math.ceil(xpRemaining / SMALL_QUEST_XP),
    grandQuestsNeeded: Math.ceil(xpRemaining / GRAND_QUEST_XP),
    extremeQuestsNeeded: Math.ceil(xpRemaining / EXTREME_QUEST_XP),
  };
}

export function isGrandChallenge(
  scope: 'daily' | 'weekly' | 'global' | 'friend' | 'event',
  difficulty: QuestDifficulty = 'easy'
): boolean {
  return (
    scope === 'weekly' ||
    scope === 'global' ||
    scope === 'event' ||
    difficulty === 'medium' ||
    difficulty === 'hard' ||
    difficulty === 'extreme'
  );
}

export function getQuestXpReward(
  scope: 'daily' | 'weekly' | 'global' | 'friend' | 'event',
  difficulty: QuestDifficulty = 'easy'
): number {
  if (difficulty === 'extreme') return EXTREME_QUEST_XP;
  return isGrandChallenge(scope, difficulty) ? GRAND_QUEST_XP : SMALL_QUEST_XP;
}

export function getQuestXpByDifficulty(difficulty: QuestDifficulty): number {
  switch (difficulty) {
    case 'easy':
      return SMALL_QUEST_XP;
    case 'medium':
    case 'hard':
      return GRAND_QUEST_XP;
    case 'extreme':
      return EXTREME_QUEST_XP;
  }
}

export function evaluateUnlockedAchievements(
  achievements: Achievement[],
  xp: number,
  completedQuestsCount: number,
  postsCount: number
): string[] {
  return achievements
    .filter((badge) => {
      const xpOk = badge.xpThreshold !== undefined ? xp >= badge.xpThreshold : true;
      const questsOk =
        badge.questsRequired !== undefined ? completedQuestsCount >= badge.questsRequired : true;
      const postsOk = badge.postsRequired !== undefined ? postsCount >= badge.postsRequired : true;
      return xpOk && questsOk && postsOk;
    })
    .map((badge) => badge.id);
}

/**
 * Safety & Age-Based Access Rules (15-17 Minor Protection)
 */
export function getAgeGroup(
  birthDate: string,
  now: Date = new Date()
): { age: number; ageGroup: AgeGroup } {
  const parts = birthDate.split('-').map(Number);
  const birthYear = parts[0];
  const birthMonth = parts[1];
  const birthDay = parts[2];

  if (
    parts.length !== 3 ||
    !Number.isInteger(birthYear) ||
    !Number.isInteger(birthMonth) ||
    !Number.isInteger(birthDay)
  ) {
    return { age: 0, ageGroup: '15-17' };
  }

  const currentYear = now.getUTCFullYear();
  const currentMonth = now.getUTCMonth() + 1;
  const currentDay = now.getUTCDate();

  let age = currentYear - birthYear;
  if (currentMonth < birthMonth || (currentMonth === birthMonth && currentDay < birthDay)) {
    age -= 1;
  }
  const safeAge = Math.max(0, age);
  return {
    age: safeAge,
    ageGroup: safeAge < 18 ? '15-17' : '18-30',
  };
}

export function canAccessContentForAge(
  ageGroup: AgeGroup,
  sensitivity: SensitivityLevel
): boolean {
  if (sensitivity === 'mature_18_plus' && ageGroup === '15-17') {
    return false;
  }
  return true;
}

export function canReceiveDirectMessage(
  sender: Profile,
  recipient: Profile,
  hasSharedCommunity: boolean,
  now: Date = new Date()
): boolean {
  if (sender.id === recipient.id) return false;
  if (sender.isSuspended || recipient.isSuspended) return false;
  if (recipient.blockedUserIds.includes(sender.id)) return false;
  if (sender.blockedUserIds.includes(recipient.id)) return false;

  const { ageGroup: senderAgeGroup } = getAgeGroup(sender.birthDate, now);
  const { ageGroup: recipientAgeGroup } = getAgeGroup(recipient.birthDate, now);

  // HARD INVARIANT: Never allow cross-age direct messaging between minors (15-17) and adults (18-30)
  if (senderAgeGroup !== recipientAgeGroup) {
    return false;
  }

  const effectiveDmPolicy = recipient.safetySettings?.dmPolicy ?? recipient.dmPolicy;
  if (effectiveDmPolicy === 'nobody') {
    return false;
  }

  // Minors (15-17) can only exchange DMs with same-age mutual friends
  if (recipientAgeGroup === '15-17') {
    return recipient.friendIds.includes(sender.id);
  }

  if (effectiveDmPolicy === 'mutuals_only') {
    return recipient.friendIds.includes(sender.id);
  }
  if (effectiveDmPolicy === 'community_members') {
    return recipient.friendIds.includes(sender.id) || hasSharedCommunity;
  }
  return false;
}

export const MAX_DM_BODY_LENGTH = 500;

export function hasSharedCommunity(
  userA: Pick<Profile, 'joinedCommunityIds'>,
  userB: Pick<Profile, 'joinedCommunityIds'>
): boolean {
  return userA.joinedCommunityIds.some((id) => userB.joinedCommunityIds.includes(id));
}

export function makeDmThreadId(userA: string, userB: string): string {
  const safeA = userA.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60);
  const safeB = userB.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60);
  return [safeA, safeB].sort().join('__').slice(0, 128);
}

export function isContentVisibleToUser<
  T extends { authorId?: string; status: string; sensitivity?: SensitivityLevel }
>(item: T, user: Profile, now: Date = new Date()): boolean {
  if (item.status !== 'active') return false;
  if (item.authorId && user.blockedUserIds.includes(item.authorId)) return false;
  const { ageGroup } = getAgeGroup(user.birthDate, now);
  if (item.sensitivity && !canAccessContentForAge(ageGroup, item.sensitivity)) {
    return false;
  }
  return true;
}

export interface PollPercentageOption {
  id: string;
  votes: number;
  percentage: number;
}

export function calculatePollPercentages(options: PollOption[]): {
  totalVotes: number;
  results: PollPercentageOption[];
} {
  const totalVotes = options.reduce((sum, opt) => sum + Math.max(0, opt.votes), 0);
  const results = options.map((opt) => ({
    id: opt.id,
    votes: Math.max(0, opt.votes),
    percentage: totalVotes === 0 ? 0 : Math.round((Math.max(0, opt.votes) / totalVotes) * 100),
  }));
  return { totalVotes, results };
}

export function validatePostInput(body: string, communityId: string): {
  valid: boolean;
  errorKey?: 'requiredText' | 'minLength' | 'selectCommunity';
} {
  const trimmed = body.trim();
  if (!trimmed) return { valid: false, errorKey: 'requiredText' };
  if (trimmed.length < 8) return { valid: false, errorKey: 'minLength' };
  if (!communityId) return { valid: false, errorKey: 'selectCommunity' };
  return { valid: true };
}

export function validateQuestInput(title: string, description: string): {
  valid: boolean;
  errorKey?: 'requiredText' | 'questTitleShort' | 'minLength';
} {
  const t = title.trim();
  const d = description.trim();
  if (!t || !d) return { valid: false, errorKey: 'requiredText' };
  if (t.length < 5) return { valid: false, errorKey: 'questTitleShort' };
  if (d.length < 8) return { valid: false, errorKey: 'minLength' };
  return { valid: true };
}

export function shouldShowInstallPrompt(params: {
  isInstalled: boolean;
  isDismissed: boolean;
}): boolean {
  return !params.isInstalled && !params.isDismissed;
}

export type ModerationAction = ModerationLog['action'];

export interface ModerationTarget {
  id?: string;
  role?: UserRole;
}

export function canModerate(
  actor: Pick<Profile, 'id' | 'role' | 'isSuspended'> | null | undefined,
  action: ModerationAction,
  target?: ModerationTarget | null
): boolean {
  if (!actor || actor.isSuspended) return false;
  if (actor.role !== 'moderator' && actor.role !== 'admin') return false;

  const isUserAction =
    action === 'suspend_user' ||
    action === 'unsuspend_user' ||
    (action === 'hide_content' && target?.role !== undefined);

  if (isUserAction) {
    if (!target) return false;
    if (target.id && target.id === actor.id) return false;
    if (target.role === 'admin') return false;
    if (target.role === 'moderator' && actor.role !== 'admin') return false;
  }

  return true;
}

export type SensitiveDataKind = 'email' | 'phone' | 'link';

export interface SanitizeTextResult {
  safe: boolean;
  detected: SensitiveDataKind[];
  sanitizedText: string;
}

const EMAIL_PATTERN = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/gi;
const LINK_PATTERN =
  /(?:https?:\/\/|www\.)[^\s]+|\b[a-zA-Z0-9-]+\.(?:com|fr|org|net|io|co|app|me|ly|gg|xyz|tv|be|ca|ch|de|uk|eu)(?:\/[^\s]*)?\b/gi;
const PHONE_CANDIDATE_PATTERN = /(?:\+?\d|\(\d{2,4}\))[\d\s().-]{7,}\d/g;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function sanitizeUserText(text: string): SanitizeTextResult {
  const detected: SensitiveDataKind[] = [];
  let sanitizedText = text;

  if (EMAIL_PATTERN.test(sanitizedText)) {
    detected.push('email');
    sanitizedText = sanitizedText.replace(EMAIL_PATTERN, '[redacted]');
  }
  EMAIL_PATTERN.lastIndex = 0;

  if (LINK_PATTERN.test(sanitizedText)) {
    detected.push('link');
    sanitizedText = sanitizedText.replace(LINK_PATTERN, '[redacted]');
  }
  LINK_PATTERN.lastIndex = 0;

  let hasPhone = false;
  sanitizedText = sanitizedText.replace(PHONE_CANDIDATE_PATTERN, (match) => {
    const trimmed = match.trim();
    const digitCount = trimmed.replace(/\D/g, '').length;
    if (digitCount >= 9 && !ISO_DATE_PATTERN.test(trimmed)) {
      hasPhone = true;
      return '[redacted]';
    }
    return match;
  });
  if (hasPhone) {
    detected.push('phone');
  }

  return {
    safe: detected.length === 0,
    detected,
    sanitizedText,
  };
}

export const POST_RATE_LIMIT_MAX = 5;
export const POST_RATE_LIMIT_WINDOW_MS = 60_000;

export function canCreatePostWithinRateLimit(
  timestamps: number[],
  now: number = Date.now(),
  maxPosts: number = POST_RATE_LIMIT_MAX,
  windowMs: number = POST_RATE_LIMIT_WINDOW_MS
): boolean {
  const recent = timestamps.filter((ts) => ts > now - windowMs);
  return recent.length < maxPosts;
}

export function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID()}`;
}

export const POST_XP_REWARD = 25;
export const DAILY_POST_XP_CAP = 100;

export function getDayKey(timestamp: number = Date.now()): string {
  return new Date(timestamp).toISOString().slice(0, 10);
}

export function calculateCappedPostXp(
  current: DailyXpCounter | undefined,
  dayKey: string,
  reward: number = POST_XP_REWARD,
  dailyCap: number = DAILY_POST_XP_CAP
): { awardedXp: number; nextCounter: DailyXpCounter } {
  const usedToday = current && current.date === dayKey ? Math.max(0, current.xp) : 0;
  const remaining = Math.max(0, dailyCap - usedToday);
  const awardedXp = Math.min(reward, remaining);
  return {
    awardedXp,
    nextCounter: {
      date: dayKey,
      xp: usedToday + awardedXp,
    },
  };
}

export function formatRelativeTime(
  iso: string,
  locale: Locale,
  now: Date = new Date()
): string {
  const targetMs = Date.parse(iso);
  if (Number.isNaN(targetMs)) {
    return iso;
  }

  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' });
  const diffSeconds = Math.round((targetMs - now.getTime()) / 1000);
  const absSeconds = Math.abs(diffSeconds);

  if (absSeconds < 10) {
    return rtf.format(0, 'second');
  }
  if (absSeconds < 45) {
    return rtf.format(diffSeconds, 'second');
  }

  const diffMinutes = Math.round(diffSeconds / 60);
  if (Math.abs(diffMinutes) < 60) {
    return rtf.format(diffMinutes, 'minute');
  }

  const diffHours = Math.round(diffSeconds / 3600);
  if (Math.abs(diffHours) < 24) {
    return rtf.format(diffHours, 'hour');
  }

  const diffDays = Math.round(diffSeconds / 86400);
  if (Math.abs(diffDays) < 30) {
    return rtf.format(diffDays, 'day');
  }

  const diffMonths = Math.round(diffDays / 30);
  if (Math.abs(diffMonths) < 12) {
    return rtf.format(diffMonths, 'month');
  }

  const diffYears = Math.round(diffDays / 365);
  return rtf.format(diffYears, 'year');
}

