import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Award,
  CheckCircle2,
  Coins,
  Compass,
  Crown,
  Flame,
  History,
  Layers,
  Lock,
  MessageSquarePlus,
  Shield,
  Sparkles,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { useVibe } from '../../context/VibeContext';
import {
  BadgeIconKey,
  BadgeRarity,
  EvaluatedBadge,
  VibePointActionType,
} from '../../logic/progression';
import { formatRelativeTime } from '../../logic/vibeRules';
import { SPRING_SNAPPY } from '../ui/MotionPrimitives';

type RarityFilter = 'all' | BadgeRarity;

const RARITY_STYLES: Record<
  BadgeRarity,
  {
    unlockedCard: string;
    lockedAccent: string;
    pill: string;
    iconBox: string;
    barFill: string;
  }
> = {
  rare: {
    unlockedCard:
      'bg-[#E0F2FE] dark:bg-[#193552] border-2 border-[#14141F] dark:border-[#7DD3FC]/45 shadow-[3px_3px_0_#14141F] dark:shadow-[3px_3px_0_rgba(0,0,0,0.5)]',
    lockedAccent: 'border-[#14141F]/45 dark:border-[#7DD3FC]/30',
    pill: 'bg-[#BAE6FD] text-[#0C4A6E] border border-[#14141F] dark:bg-[#0C4A6E] dark:text-[#BAE6FD] dark:border-[#7DD3FC]/40',
    iconBox:
      'bg-[#FFFDF9] text-[#0369A1] border-2 border-[#14141F] dark:bg-[#0F2740] dark:text-[#7DD3FC] dark:border-white/25',
    barFill: 'bg-[#0284C7] dark:bg-[#38BDF8]',
  },
  epic: {
    unlockedCard:
      'bg-[#EDE9FE] dark:bg-[#2F2359] border-2 border-[#14141F] dark:border-[#A78BFA]/55 shadow-[3px_3px_0_#6E44FF] dark:shadow-[3px_3px_0_rgba(110,68,255,0.45)]',
    lockedAccent: 'border-[#6E44FF]/55 dark:border-[#A78BFA]/35',
    pill: 'bg-[#6E44FF] text-white border border-[#14141F] dark:border-white/30',
    iconBox:
      'bg-[#FFFDF9] text-[#6E44FF] border-2 border-[#14141F] dark:bg-[#1E163B] dark:text-[#C4B5FD] dark:border-white/25',
    barFill: 'bg-[#6E44FF] dark:bg-[#A78BFA]',
  },
  legendary: {
    unlockedCard:
      'bg-gradient-to-br from-[#FEF3C7] via-[#FFE4B8] to-[#FFD6E0] dark:from-[#4A3815] dark:via-[#4E261A] dark:to-[#4A1E3B] border-2 border-[#14141F] dark:border-[#FBBF24]/60 shadow-[4px_4px_0_#14141F] dark:shadow-[4px_4px_0_rgba(255,150,46,0.35)]',
    lockedAccent: 'border-[#FF6B5A]/65 dark:border-[#FBBF24]/40',
    pill: 'bg-gradient-to-r from-[#FF3E8A] via-[#FF6B5A] to-[#FF962E] text-white border border-[#14141F] dark:border-white/30',
    iconBox:
      'bg-[#FFFDF9] text-[#D97706] border-2 border-[#14141F] dark:bg-[#3A2810] dark:text-[#FDE68A] dark:border-[#FBBF24]/50',
    barFill: 'bg-gradient-to-r from-[#FF3E8A] via-[#FF6B5A] to-[#FF962E]',
  },
};

function BadgeIcon({ iconKey, className }: { iconKey: BadgeIconKey; className?: string }) {
  switch (iconKey) {
    case 'compass':
      return <Compass className={className} aria-hidden="true" />;
    case 'sparkles':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'users':
      return <Users className={className} aria-hidden="true" />;
    case 'flame':
      return <Flame className={className} aria-hidden="true" />;
    case 'award':
      return <Award className={className} aria-hidden="true" />;
    case 'shield':
      return <Shield className={className} aria-hidden="true" />;
    case 'trophy':
      return <Trophy className={className} aria-hidden="true" />;
    case 'layers':
      return <Layers className={className} aria-hidden="true" />;
    case 'crown':
      return <Crown className={className} aria-hidden="true" />;
  }
}

export interface ProfileProgressionSectionProps {
  section?: 'all' | 'level' | 'badges' | 'history';
}

export function ProfileProgressionSection({ section = 'all' }: ProfileProgressionSectionProps) {
  const {
    centralizedProgression,
    locale,
    t,
    localize,
    setActivePillar,
    openSidequestRanksPage,
  } = useVibe();

  const [rarityFilter, setRarityFilter] = useState<RarityFilter>('all');
  const [historyTab, setHistoryTab] = useState<'xp' | 'vibe' | 'quests'>('xp');

  const {
    xp: progressionXp,
    vibePoints,
    levelSummary: summary,
    badges: badgeEval,
    xpHistory,
    vibePointsHistory,
    completedQuests: completedQuestsHistory,
    rules,
  } = centralizedProgression;

  const getVibePointActionMeta = (
    actionType: VibePointActionType
  ): { label: string; pillClass: string } => {
    switch (actionType) {
      case 'quest_completed':
        return {
          label: t.profile.actionQuestCompleted,
          pillClass: 'bg-[#FEF3C7] text-[#14141F] dark:bg-[#4A3815] dark:text-[#FDE68A]',
        };
      case 'collective_quest_completed':
        return {
          label: t.profile.actionCollectiveQuest,
          pillClass: 'bg-[#DCFCE7] text-[#14141F] dark:bg-[#163F2E] dark:text-[#A7F3D0]',
        };
      case 'post_published':
        return {
          label: t.profile.actionPostPublished,
          pillClass: 'bg-[#EDE9FE] text-[#14141F] dark:bg-[#2F2359] dark:text-[#DDD6FE]',
        };
      case 'poll_voted':
        return {
          label: t.profile.actionPollVoted,
          pillClass: 'bg-[#E0F2FE] text-[#14141F] dark:bg-[#193552] dark:text-[#BAE6FD]',
        };
      case 'discussion_created':
        return {
          label: t.profile.actionDiscussionCreated,
          pillClass: 'bg-[#FFE4E6] text-[#14141F] dark:bg-[#4C1D2E] dark:text-[#FECDD3]',
        };
      case 'discussion_commented':
        return {
          label: t.profile.actionDiscussionCommented,
          pillClass: 'bg-[#FCE7F3] text-[#14141F] dark:bg-[#4A1B38] dark:text-[#FBCFE8]',
        };
      case 'event_rsvp':
        return {
          label: t.profile.actionEventRsvp,
          pillClass: 'bg-[#CCFBF1] text-[#14141F] dark:bg-[#134E4A] dark:text-[#99F6E4]',
        };
      case 'starter_bonus':
        return {
          label: t.profile.actionStarterBonus,
          pillClass: 'bg-[#FFF0A6] text-[#14141F] dark:bg-[#3A2D12] dark:text-[#FDE68A]',
        };
    }
  };

  const filteredEarned = useMemo(
    () =>
      rarityFilter === 'all'
        ? badgeEval.unlocked
        : badgeEval.unlocked.filter((b) => b.definition.rarity === rarityFilter),
    [badgeEval.unlocked, rarityFilter]
  );

  const filteredLocked = useMemo(
    () =>
      rarityFilter === 'all'
        ? badgeEval.locked
        : badgeEval.locked.filter((b) => b.definition.rarity === rarityFilter),
    [badgeEval.locked, rarityFilter]
  );

  const getRarityLabel = (rarity: BadgeRarity): string => {
    if (rarity === 'rare') return t.profile.rarityRare;
    if (rarity === 'epic') return t.profile.rarityEpic;
    return t.profile.rarityLegendary;
  };

  const renderBadgeCard = (item: EvaluatedBadge, locked: boolean) => {
    const { definition } = item;
    const style = RARITY_STYLES[definition.rarity];
    const rarityLabel = getRarityLabel(definition.rarity);
    const unit = locale === 'fr' ? item.unitFr : item.unitEn;

    return (
      <article
        key={definition.id}
        data-testid={`badge-card-${definition.id}`}
        data-badge-rarity={definition.rarity}
        data-badge-state={locked ? 'locked' : 'unlocked'}
        className={`rounded-2xl p-3.5 flex flex-col justify-between gap-3 transition-transform duration-150 ${
          locked
            ? `bg-[#FAF6F0] dark:bg-[#17152B] border-2 border-dashed ${style.lockedAccent}`
            : style.unlockedCard
        }`}
      >
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div
              className={`w-10 h-10 rounded-xl inline-flex items-center justify-center shrink-0 ${
                locked
                  ? 'bg-[#FFFDF9] dark:bg-[#1D1B2E] border-2 border-[#14141F]/35 dark:border-white/20 text-slate-500 dark:text-slate-400'
                  : style.iconBox
              }`}
            >
              {locked ? (
                <Lock className="w-4 h-4" aria-hidden="true" />
              ) : (
                <BadgeIcon iconKey={definition.iconKey} className="w-5 h-5" />
              )}
            </div>
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider shrink-0 ${style.pill}`}
            >
              {rarityLabel}
            </span>
          </div>

          <div className="space-y-1">
            <h4 className="font-display text-sm font-bold leading-snug text-[#14141F] dark:text-white">
              {localize(definition.title)}
            </h4>
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              {localize(definition.description)}
            </p>
          </div>
        </div>

        <div className="space-y-1.5 pt-2 border-t border-[#14141F]/12 dark:border-white/12">
          <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 leading-snug">
            <span className="text-slate-500 dark:text-slate-400">{t.profile.conditionLabel} : </span>
            {localize(definition.conditionLabel)}
          </p>

          {locked ? (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
                <span>
                  {item.current} / {item.target} {unit}
                </span>
                <span>{item.percent}%</span>
              </div>
              <div className="h-2 w-full rounded-full border border-[#14141F]/35 dark:border-white/20 bg-[#FFFDF9] dark:bg-[#1D1B2E] overflow-hidden">
                <motion.div
                  initial={false}
                  animate={{ width: `${item.percent}%` }}
                  transition={{ duration: 0.35, ease: 'easeOut' }}
                  className={`h-full rounded-full ${style.barFill}`}
                />
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#0D7366] dark:text-[#57E6B1]">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t.profile.unlockedLabel}</span>
              </span>
              {item.unlockedAt && (
                <span className="font-normal text-slate-600 dark:text-slate-300">
                  {formatRelativeTime(item.unlockedAt, locale)}
                </span>
              )}
            </div>
          )}
        </div>
      </article>
    );
  };

  const showLevel = section === 'all' || section === 'level';
  const showBadges = section === 'all' || section === 'badges';
  const showHistory = section === 'all' || section === 'history';

  return (
    <div className="space-y-6">
      {/* Level Progress Bar + Exact XP Needed for Next Level */}
      {showLevel && (
      <section
        data-testid="profile-level-progression"
        className="vibe-card rounded-2xl p-5 sm:p-6 bg-[#FFFDF9] dark:bg-[#18162A] space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-display text-lg sm:text-xl font-bold flex items-center gap-2">
              <Zap className="w-5 h-5 text-[#FF4D8D] shrink-0" aria-hidden="true" />
              <span>{t.profile.progressionTitle}</span>
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {t.profile.progressionSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span
              data-testid="profile-current-level"
              className="px-3 py-1.5 rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-[#FFE4B8] dark:bg-[#2F2359] text-[#14141F] dark:text-white font-display text-sm font-extrabold shadow-[2px_2px_0_#14141F] dark:shadow-none"
            >
              {t.profile.levelLabel} {summary.level}
            </span>
            <span className="px-3 py-1.5 rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-[#FAF6F0] dark:bg-[#25223C] text-[#14141F] dark:text-slate-100 text-xs font-bold">
              {locale === 'fr' ? summary.rankNameFr : summary.rankNameEn}
            </span>
            <button
              type="button"
              data-testid="profile-open-ranks-page"
              onClick={openSidequestRanksPage}
              className="min-h-[44px] md:min-h-[36px] px-3 py-1.5 rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-white dark:bg-[#1D1B2E] hover:bg-[#FAF6F0] dark:hover:bg-[#25223C] text-[#14141F] dark:text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer touch-manipulation active:scale-95 transition-transform duration-100 shadow-[2px_2px_0_#14141F] dark:shadow-none"
            >
              <Trophy className="w-3.5 h-3.5 text-[#D97706] dark:text-[#FFD86B]" aria-hidden="true" />
              <span>{t.sidequest.openRanksPage}</span>
            </button>
          </div>
        </div>

        {/* Exact XP Progress Bar toward Next Level */}
        <div className="rounded-2xl border-2 border-[#14141F] dark:border-white/20 bg-[#FAF6F0] dark:bg-[#17152B] p-4 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-xl sm:text-2xl font-extrabold tabular-nums text-[#14141F] dark:text-white">
                {progressionXp.toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-US')} XP
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                / {summary.nextLevelXp.toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-US')} XP
              </span>
            </div>

            <span className="text-xs font-mono font-bold tabular-nums px-2 py-0.5 rounded-lg border border-[#14141F]/30 dark:border-white/20 bg-[#FFFDF9] dark:bg-[#25223C]">
              {summary.levelPercent}% · {t.profile.levelLabel} {summary.level} → {summary.nextLevel}
            </span>
          </div>

          <div
            role="progressbar"
            aria-label={`${t.profile.levelLabel} ${summary.level} → ${summary.nextLevel}`}
            aria-valuenow={summary.levelPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-4 w-full rounded-full border-2 border-[#14141F] dark:border-white/25 bg-[#FFFDF9] dark:bg-[#1D1B2E] overflow-hidden p-0.5"
          >
            <motion.div
              initial={false}
              animate={{ width: `${Math.max(summary.levelPercent, 4)}%` }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
              className="h-full rounded-full bg-gradient-to-r from-[#FF3E8A] via-[#FF6B5A] to-[#FF962E]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <p
              data-testid="profile-xp-needed"
              className="font-bold text-[#14141F] dark:text-white"
            >
              <span className="font-mono tabular-nums text-[#C81E5A] dark:text-[#FF8C66]">
                {summary.xpNeededForNextLevel.toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-US')}
              </span>{' '}
              {t.profile.xpNeededExact} {summary.nextLevel}
            </p>
            {summary.nextRankNameFr && (
              <p className="text-slate-600 dark:text-slate-300 font-medium">
                {t.profile.nextRankInPrefix}{' '}
                <span className="font-mono font-bold tabular-nums text-[#14141F] dark:text-white">
                  {summary.xpMissingForNextRank.toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-US')} XP
                </span>{' '}
                ({locale === 'fr' ? summary.nextRankNameFr : summary.nextRankNameEn})
              </p>
            )}
          </div>
        </div>

        {/* Clear distinction: XP vs Points VIBE */}
        <div
          data-testid="profile-xp-vs-vibe"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3 pt-1"
        >
          <div className="rounded-2xl border-2 border-[#14141F] dark:border-white/20 bg-[#EDE9FE]/55 dark:bg-[#221D42] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#5129D6] dark:text-[#DDD6FE]">
                <Zap className="w-3.5 h-3.5 text-[#FF4D8D] shrink-0" aria-hidden="true" />
                <span>{t.profile.xpRuleHeading}</span>
              </span>
              <span className="px-2 py-0.5 rounded-full border border-[#14141F] dark:border-white/25 bg-white dark:bg-[#17152B] font-mono text-[11px] font-extrabold tabular-nums">
                {progressionXp.toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-US')} XP
              </span>
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
              {localize(rules.xp.purpose)}
            </p>
            <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
              {rules.xp.sources.map((src, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span aria-hidden="true" className="text-[#6E44FF] dark:text-[#A78BFA] font-bold">•</span>
                  <span>{localize(src)}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border-2 border-[#14141F] dark:border-white/20 bg-[#FFF0A6]/45 dark:bg-[#2A2313] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#92400E] dark:text-[#FDE68A]">
                <Coins className="w-3.5 h-3.5 text-[#D97706] dark:text-[#FBBF24] shrink-0" aria-hidden="true" />
                <span>{t.profile.vibePointsRuleHeading}</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-[#14141F] dark:border-white/25 bg-white dark:bg-[#17152B] font-mono text-[11px] font-extrabold tabular-nums">
                <span>{vibePoints.toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-US')}</span>
                <span
                  aria-hidden="true"
                  className="w-3.5 h-3.5 rounded-full bg-[#D4AF37] text-[#14141F] text-[9px] font-extrabold inline-flex items-center justify-center border border-[#14141F]"
                >
                  V
                </span>
              </span>
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
              {localize(rules.vibePoints.purpose)}
            </p>
            <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
              {rules.vibePoints.sources.map((src, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span aria-hidden="true" className="text-[#D97706] dark:text-[#FBBF24] font-bold">•</span>
                  <span>{localize(src)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
      )}

      {/* Badges Collection (Earned + To Unlock) with Rare / Epic / Legendary distinction */}
      {showBadges && (
      <section className="vibe-card rounded-2xl p-5 sm:p-6 bg-[#FFFDF9] dark:bg-[#18162A] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#6E44FF] dark:text-[#57E6B1] shrink-0" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold">
              {t.profile.badgesEarnedTitle} ({badgeEval.unlocked.length}/{badgeEval.all.length})
            </h2>
          </div>

          {/* Rarity Filter Chips */}
          <div
            role="group"
            aria-label={t.profile.rarityFilterLabel}
            className="flex flex-wrap items-center gap-1.5 max-w-full"
          >
            {(
              [
                { id: 'all', label: t.profile.rarityAll },
                { id: 'rare', label: t.profile.rarityRare },
                { id: 'epic', label: t.profile.rarityEpic },
                { id: 'legendary', label: t.profile.rarityLegendary },
              ] as const
            ).map((opt) => {
              const active = rarityFilter === opt.id;
              return (
                <motion.button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  whileTap={{ scale: 0.95 }}
                  transition={SPRING_SNAPPY}
                  onClick={() => setRarityFilter(opt.id)}
                  className={`min-h-[44px] md:min-h-[38px] px-3 rounded-xl border-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer touch-manipulation active:scale-95 transition-colors duration-100 ${
                    active
                      ? 'border-[#14141F] bg-[#14141F] text-white dark:border-white/30 dark:bg-[#FFE4B8] dark:text-[#14141F]'
                      : 'border-[#14141F]/35 dark:border-white/20 bg-[#FAF6F0] dark:bg-[#17152B] text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {opt.label}
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* Earned Badges Grid */}
        <div data-testid="profile-earned-badges" className="space-y-3">
          {filteredEarned.length === 0 ? (
            <p className="text-xs text-slate-600 dark:text-slate-300 rounded-xl border-2 border-dashed border-[#14141F]/25 dark:border-white/15 bg-[#FAF6F0] dark:bg-[#17152B] px-4 py-3">
              {t.profile.noBadgesEarned}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-3">
              {filteredEarned.map((badge) => renderBadgeCard(badge, false))}
            </div>
          )}
        </div>

        {/* Badges to Unlock Section */}
        <div
          data-testid="profile-locked-badges"
          className="pt-4 border-t-2 border-[#14141F]/12 dark:border-white/12 space-y-3"
        >
          <h3 className="font-display text-base font-bold flex items-center gap-2 text-[#14141F] dark:text-white">
            <Lock className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
            <span>
              {t.profile.badgesToUnlockTitle} ({filteredLocked.length})
            </span>
          </h3>

          {filteredLocked.length === 0 ? (
            <p className="text-xs font-semibold text-[#0D7366] dark:text-[#57E6B1] rounded-xl border-2 border-[#14141F]/20 bg-[#DCFCE7] dark:bg-[#163F2E] px-4 py-3">
              {t.profile.allBadgesUnlocked}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-3">
              {filteredLocked.map((badge) => renderBadgeCard(badge, true))}
            </div>
          )}
        </div>
      </section>
      )}

      {/* Real Activity History: XP Earned & Completed Quests */}
      {showHistory && (
      <section className="vibe-card rounded-2xl p-5 sm:p-6 bg-[#FFFDF9] dark:bg-[#18162A] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <History className="w-5 h-5 text-[#6E44FF] dark:text-[#57E6B1] shrink-0" aria-hidden="true" />
            <span>{t.profile.historySectionTitle}</span>
          </h2>

          <div
            role="tablist"
            aria-label={t.profile.historySectionTitle}
            className="grid grid-cols-1 sm:grid-cols-3 gap-1 p-1 rounded-xl border-2 border-[#14141F] dark:border-white/20 bg-[#FAF6F0] dark:bg-[#14141F] w-full sm:w-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={historyTab === 'xp'}
              onClick={() => setHistoryTab('xp')}
              className={`min-h-[44px] px-3 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer touch-manipulation active:scale-95 transition-colors duration-100 ${
                historyTab === 'xp'
                  ? 'bg-[#14141F] text-white dark:bg-[#FFE4B8] dark:text-[#14141F]'
                  : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              {t.profile.xpHistoryTab} ({xpHistory.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={historyTab === 'vibe'}
              onClick={() => setHistoryTab('vibe')}
              className={`min-h-[44px] px-3 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer touch-manipulation active:scale-95 transition-colors duration-100 ${
                historyTab === 'vibe'
                  ? 'bg-[#14141F] text-white dark:bg-[#FFE4B8] dark:text-[#14141F]'
                  : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              {t.profile.vibePointsHistoryTab} ({vibePointsHistory.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={historyTab === 'quests'}
              onClick={() => setHistoryTab('quests')}
              className={`min-h-[44px] px-3 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer touch-manipulation active:scale-95 transition-colors duration-100 ${
                historyTab === 'quests'
                  ? 'bg-[#14141F] text-white dark:bg-[#FFE4B8] dark:text-[#14141F]'
                  : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              {t.profile.questsHistoryTab} ({completedQuestsHistory.length})
            </button>
          </div>
        </div>

        {historyTab === 'xp' ? (
          <div data-testid="profile-xp-history" className="space-y-2.5">
            {xpHistory.length === 0 ? (
              <div className="rounded-xl border-2 border-dashed border-[#14141F]/30 dark:border-white/20 bg-[#FAF6F0] dark:bg-[#17152B] p-4 space-y-3">
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[#14141F] dark:text-white">
                    {t.profile.noXpHistoryTitle}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {t.profile.noXpHistoryDesc}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setActivePillar('sidequest')}
                    className="vibe-btn-brutal min-h-[44px] px-3.5 rounded-xl bg-[#FFE4B8] dark:bg-[#2F2359] text-[#14141F] dark:text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer touch-manipulation active:scale-95"
                  >
                    <Compass className="w-4 h-4" aria-hidden="true" />
                    <span>{t.profile.goToSidequestCta}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePillar('vibe')}
                    className="vibe-btn-brutal min-h-[44px] px-3.5 rounded-xl bg-[#E0F2FE] dark:bg-[#193552] text-[#14141F] dark:text-[#BAE6FD] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer touch-manipulation active:scale-95"
                  >
                    <MessageSquarePlus className="w-4 h-4" aria-hidden="true" />
                    <span>{t.profile.goToVibeCta}</span>
                  </button>
                </div>
              </div>
            ) : (
              <ul className="space-y-2">
                {xpHistory.map((entry) => {
                  const isQuest = entry.actionType === 'quest_completed';
                  const isStarter = entry.actionType === 'starter_bonus';
                  return (
                    <li
                      key={entry.id}
                      className="rounded-xl border-2 border-[#14141F]/18 dark:border-white/15 bg-[#FAF6F0] dark:bg-[#17152B] px-3.5 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 sm:gap-3"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded-md border border-[#14141F] dark:border-white/25 text-[10px] font-extrabold uppercase ${
                              isQuest
                                ? 'bg-[#FEF3C7] text-[#14141F] dark:bg-[#4A3815] dark:text-[#FDE68A]'
                                : isStarter
                                  ? 'bg-[#FFF0A6] text-[#14141F] dark:bg-[#3A2D12] dark:text-[#FDE68A]'
                                  : 'bg-[#EDE9FE] text-[#14141F] dark:bg-[#2F2359] dark:text-[#DDD6FE]'
                            }`}
                          >
                            {isQuest
                              ? t.profile.actionQuestCompleted
                              : isStarter
                                ? t.profile.actionStarterBonus
                                : t.profile.actionPostPublished}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {formatRelativeTime(entry.createdAt, locale)}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-[#14141F] dark:text-white truncate">
                          {locale === 'fr' ? entry.labelFr : entry.labelEn}
                        </p>
                      </div>

                      <span className="shrink-0 px-2.5 py-1 rounded-lg border-2 border-[#14141F] dark:border-white/25 bg-[#DCFCE7] dark:bg-[#163F2E] text-[#14141F] dark:text-[#A7F3D0] font-mono text-xs font-extrabold tabular-nums">
                        +{entry.xpAmount} XP
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : historyTab === 'vibe' ? (
          <div data-testid="profile-vibe-points-history" className="space-y-2.5">
            {vibePointsHistory.length === 0 ? (
              <div className="rounded-xl border-2 border-dashed border-[#14141F]/30 dark:border-white/20 bg-[#FAF6F0] dark:bg-[#17152B] p-4 space-y-2">
                <p className="text-sm font-bold text-[#14141F] dark:text-white">
                  {t.profile.noVibePointsHistoryTitle}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {t.profile.noVibePointsHistoryDesc}
                </p>
              </div>
            ) : (
              <ul className="space-y-2">
                {vibePointsHistory.map((entry) => {
                  const meta = getVibePointActionMeta(entry.actionType);
                  return (
                    <li
                      key={entry.id}
                      className="rounded-xl border-2 border-[#14141F]/18 dark:border-white/15 bg-[#FAF6F0] dark:bg-[#17152B] px-3.5 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 sm:gap-3"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded-md border border-[#14141F] dark:border-white/25 text-[10px] font-extrabold uppercase ${meta.pillClass}`}
                          >
                            {meta.label}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {formatRelativeTime(entry.createdAt, locale)}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-[#14141F] dark:text-white truncate">
                          {locale === 'fr' ? entry.labelFr : entry.labelEn}
                        </p>
                      </div>

                      <span className="shrink-0 px-2.5 py-1 rounded-lg border-2 border-[#14141F] dark:border-white/25 bg-[#FFF0A6] dark:bg-[#3A2D12] text-[#14141F] dark:text-[#FDE68A] font-mono text-xs font-extrabold tabular-nums">
                        +{entry.pointsAmount} VIBE
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : (
          <div data-testid="profile-quests-history" className="space-y-2.5">
            {completedQuestsHistory.length === 0 ? (
              <div className="rounded-xl border-2 border-dashed border-[#14141F]/30 dark:border-white/20 bg-[#FAF6F0] dark:bg-[#17152B] p-4 space-y-3">
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[#14141F] dark:text-white">
                    {t.profile.noQuestsHistoryTitle}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {t.profile.noQuestsHistoryDesc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePillar('sidequest')}
                  className="vibe-btn-brutal min-h-[44px] px-3.5 rounded-xl bg-[#FFE4B8] dark:bg-[#2F2359] text-[#14141F] dark:text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer touch-manipulation active:scale-95"
                >
                  <Compass className="w-4 h-4" aria-hidden="true" />
                  <span>{t.profile.goToSidequestCta}</span>
                </button>
              </div>
            ) : (
              <ul className="space-y-2">
                {completedQuestsHistory.map((quest) => (
                  <li
                    key={quest.id}
                    className="rounded-xl border-2 border-[#14141F]/18 dark:border-white/15 bg-[#FAF6F0] dark:bg-[#17152B] px-3.5 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 sm:gap-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <CheckCircle2
                          className="w-4 h-4 text-[#0D7366] dark:text-[#57E6B1] shrink-0"
                          aria-hidden="true"
                        />
                        <p className="text-sm font-bold text-[#14141F] dark:text-white truncate">
                          {locale === 'fr' ? quest.titleFr : quest.titleEn}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-slate-600 dark:text-slate-300">
                        <span className="px-2 py-0.5 rounded-md border border-[#14141F]/25 dark:border-white/20 bg-[#FFFDF9] dark:bg-[#25223C] font-semibold">
                          {t.sidequest.filters[quest.scope]}
                        </span>
                        <span className="px-2 py-0.5 rounded-md border border-[#14141F]/25 dark:border-white/20 bg-[#FFFDF9] dark:bg-[#25223C] font-semibold">
                          {t.sidequest.difficulty[quest.difficulty]}
                        </span>
                        {quest.category && (
                          <span className="text-slate-500 dark:text-slate-400">
                            · {quest.category}
                          </span>
                        )}
                        <span className="text-slate-500 dark:text-slate-400">
                          · {formatRelativeTime(quest.completedAt, locale)}
                        </span>
                      </div>
                    </div>

                    <span className="shrink-0 px-2.5 py-1 rounded-lg border-2 border-[#14141F] dark:border-white/25 bg-[#FEF3C7] dark:bg-[#4A3815] text-[#14141F] dark:text-[#FDE68A] font-mono text-xs font-extrabold tabular-nums">
                      +{quest.xpAwarded} XP
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>
      )}
    </div>
  );
}
