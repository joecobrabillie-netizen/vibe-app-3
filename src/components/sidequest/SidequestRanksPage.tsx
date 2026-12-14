import { motion } from 'motion/react';
import {
  ArrowLeft,
  CheckCircle2,
  Compass,
  Gift,
  Lock,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { useVibe } from '../../context/VibeContext';
import {
  buildVibeRanks,
  getNextRankUnlockConditions,
} from '../../logic/vibeRules';
import { SafeImage } from '../ui/SafeImage';
import {
  SPRING_ORGANIC,
  SPRING_SNAPPY,
  STAGGER_CONTAINER,
  STAGGER_ITEM,
} from '../ui/MotionPrimitives';
import { getTierColors, RankTierInsignia, VibeurBadge } from '../ui/VibeurBadge';

interface SidequestRanksPageProps {
  onBack: () => void;
}

export function SidequestRanksPage({ onBack }: SidequestRanksPageProps) {
  const { currentUser, rankThresholds, centralizedProgression, t, localize } = useVibe();

  const ranks = buildVibeRanks(rankThresholds);
  const { rankStatus } = centralizedProgression;
  const conditions = getNextRankUnlockConditions(rankStatus);
  const currentColors = getTierColors(rankStatus.currentRank.tier);
  const nextColors = rankStatus.nextRank ? getTierColors(rankStatus.nextRank.tier) : null;

  return (
    <motion.div
      variants={STAGGER_CONTAINER}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      {/* Top Bar: Back Button + Page Title */}
      <motion.div
        variants={STAGGER_ITEM}
        className="flex flex-wrap items-start justify-between gap-4"
      >
        <div className="space-y-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={SPRING_SNAPPY}
            onClick={onBack}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-white dark:bg-[#1C1A32] hover:bg-[#FFF0A6] dark:hover:bg-[#2A264A] text-xs font-extrabold inline-flex items-center gap-2 shadow-[2px_2px_0_#14141F] dark:shadow-[2px_2px_0_rgba(0,0,0,0.5)] cursor-pointer touch-manipulation"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>{t.sidequest.ranksPage.backToQuests}</span>
          </motion.button>

          <h1 className="font-display text-2xl md:text-3xl font-extrabold tracking-tight pt-1">
            {t.sidequest.ranksPage.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
            {t.sidequest.ranksPage.subtitle}
          </p>
          <p className="text-xs font-semibold text-[#5129D6] dark:text-[#7DD3FC]">
            {t.sidequest.ranksPage.xpOnlyNotice}
          </p>
        </div>

        <div className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-2xl border-2 border-[#14141F] dark:border-white/20 bg-white dark:bg-[#1C1A32] shadow-[3px_3px_0_#14141F] dark:shadow-[3px_3px_0_rgba(0,0,0,0.55)]">
          <Trophy className="w-4 h-4 text-[#D97706]" aria-hidden="true" />
          <div className="text-right">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {t.sidequest.ranksPage.totalXpLabel}
            </p>
            <p className="font-mono text-base font-extrabold tabular-nums text-[#14141F] dark:text-white">
              {rankStatus.xp.toLocaleString()} XP
            </p>
          </div>
        </div>
      </motion.div>

      {/* Hero Section: Current Rank + Next Rank Conditions */}
      <motion.div
        variants={STAGGER_ITEM}
        className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch"
      >
        {/* Left: Current Rank Card */}
        <section className="vibe-card rounded-2xl p-5 flex flex-col justify-between gap-4 border-2 border-[#14141F]">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t.sidequest.ranksPage.currentRankCardTitle}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border-2 ${currentColors.bg} ${currentColors.border} ${currentColors.text} text-xs font-extrabold`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: rankStatus.currentRank.accentHex }}
                  aria-hidden="true"
                />
                <span>{localize(rankStatus.currentRank.label)}</span>
              </span>
            </div>

            <div className="flex items-center gap-4">
              <RankTierInsignia tier={rankStatus.currentRank.tier} size="lg" />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <SafeImage
                    src={currentUser.avatarUrl}
                    alt={currentUser.displayName}
                    className="w-7 h-7 rounded-full object-cover border border-[#14141F]"
                  />
                  <span className="font-display text-lg font-extrabold truncate">
                    {currentUser.displayName}
                  </span>
                  <VibeurBadge
                    certified={rankStatus.isCertified}
                    size="sm"
                    ariaLabel={t.sidequest.vibeurBadgeAria}
                  />
                </div>
                <p className="text-xs font-mono font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                  {rankStatus.currentRank.maxXp === null
                    ? `${rankStatus.currentRank.minXp.toLocaleString()} XP ${t.sidequest.xpThresholdPlus}`
                    : `${rankStatus.currentRank.minXp.toLocaleString()} – ${rankStatus.currentRank.maxXp.toLocaleString()} XP`}
                </p>
              </div>
            </div>

            <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
              {localize(rankStatus.currentRank.description)}
            </p>
          </div>

          <div className="rounded-xl border-2 border-[#14141F]/15 dark:border-white/15 bg-[#FAF7F2] dark:bg-[#131126] p-3.5 space-y-2">
            <p className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 text-[#14141F] dark:text-white">
              <Gift className="w-3.5 h-3.5" style={{ color: rankStatus.currentRank.accentHex }} aria-hidden="true" />
              <span>{t.sidequest.ranksPage.rewardsHeading}</span>
            </p>
            <ul className="space-y-1.5">
              {rankStatus.currentRank.rewards.map((reward, idx) => (
                <li
                  key={idx}
                  className="text-xs text-slate-700 dark:text-slate-200 flex items-start gap-2"
                >
                  <CheckCircle2
                    className="w-3.5 h-3.5 text-[#0D9488] dark:text-[#57E6B1] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{localize(reward)}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Right: Next Rank & Conditions Card */}
        <section className="vibe-card rounded-2xl p-5 flex flex-col justify-between gap-4 border-2 border-[#14141F]">
          {rankStatus.nextRank && nextColors ? (
            <>
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t.sidequest.ranksPage.nextRankCardTitle}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border-2 ${nextColors.bg} ${nextColors.border} ${nextColors.text} text-xs font-extrabold`}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: rankStatus.nextRank.accentHex }}
                      aria-hidden="true"
                    />
                    <span>{localize(rankStatus.nextRank.label)}</span>
                  </span>
                </div>

                <div className="flex items-center gap-4">
                  <RankTierInsignia tier={rankStatus.nextRank.tier} size="lg" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <h2 className="font-display text-lg font-extrabold">
                      {localize(rankStatus.nextRank.label)}
                    </h2>
                    <p className="text-xs font-mono font-bold tabular-nums text-[#5129D6] dark:text-[#7DD3FC]">
                      {t.sidequest.ranksPage.thresholdLabel} : {conditions.targetXp.toLocaleString()} XP ·{' '}
                      {t.sidequest.ranksPage.xpToReachPrefix} {conditions.xpRemaining.toLocaleString()} XP
                    </p>
                  </div>
                </div>

                {/* Progress Bar toward Next Rank */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-600 dark:text-slate-300">
                      {t.sidequest.ranksPage.progressToNextLabel}
                    </span>
                    <span className="font-mono tabular-nums text-[#14141F] dark:text-white">
                      {rankStatus.percentToNext}%
                    </span>
                  </div>
                  <div className="relative h-6 w-full rounded-full bg-[#1C1A32] dark:bg-[#121024] border-2 border-[#14141F] dark:border-white/20 overflow-hidden">
                    <motion.div
                      className="h-full origin-left rounded-full bg-gradient-to-r from-[#38BDF8] via-[#6E44FF] to-[#FF3E8A]"
                      initial={false}
                      animate={{ scaleX: Math.max(0.05, rankStatus.percentToNext / 100) }}
                      transition={SPRING_ORGANIC}
                    />
                    <span className="absolute inset-0 flex items-center justify-center text-[11px] font-mono font-extrabold tabular-nums text-white drop-shadow-[0_1px_2px_rgba(15,16,26,0.9)]">
                      {rankStatus.xp.toLocaleString()} / {conditions.targetXp.toLocaleString()} XP
                    </span>
                  </div>
                </div>
              </div>

              {/* Exact Unlock Conditions */}
              <div className="rounded-xl border-2 border-[#14141F]/15 dark:border-white/15 bg-[#FAF7F2] dark:bg-[#131126] p-3.5 space-y-2.5">
                <p className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 text-[#14141F] dark:text-white">
                  <Target className="w-3.5 h-3.5 text-[#6E44FF]" aria-hidden="true" />
                  <span>{t.sidequest.ranksPage.conditionsHeading}</span>
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="rounded-lg border border-[#14141F]/15 dark:border-white/15 bg-white dark:bg-[#1C1A32] px-2.5 py-2">
                    <p className="font-mono text-sm font-extrabold tabular-nums text-[#14141F] dark:text-white">
                      {conditions.easyQuestsNeeded}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-tight">
                      {t.sidequest.ranksPage.easyQuestsEquivalent}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#14141F]/15 dark:border-white/15 bg-white dark:bg-[#1C1A32] px-2.5 py-2">
                    <p className="font-mono text-sm font-extrabold tabular-nums text-[#14141F] dark:text-white">
                      {conditions.grandQuestsNeeded}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-tight">
                      {t.sidequest.ranksPage.grandQuestsEquivalent}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#14141F]/15 dark:border-white/15 bg-white dark:bg-[#1C1A32] px-2.5 py-2">
                    <p className="font-mono text-sm font-extrabold tabular-nums text-[#14141F] dark:text-white">
                      {conditions.extremeQuestsNeeded}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-tight">
                      {t.sidequest.ranksPage.extremeQuestsEquivalent}
                    </p>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-[#D97706] shrink-0" aria-hidden="true" />
                  <span>{t.sidequest.ranksPage.orPostsEquivalent}</span>
                </p>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#B91C5C] dark:text-[#FF9AC4]">
                    {t.sidequest.vibeurCertifiedBadge}
                  </span>
                  <VibeurBadge certified size="md" ariaLabel={t.sidequest.vibeurBadgeAria} />
                </div>
                <h2 className="font-display text-xl font-extrabold text-[#14141F] dark:text-white">
                  {t.sidequest.ranksPage.maxRankReachedTitle}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {t.sidequest.ranksPage.maxRankReachedDesc}
                </p>
              </div>
              <div className="rounded-xl border-2 border-[#FF3E8A] bg-[#FFE4F0] dark:bg-[#33162D] p-3.5 flex items-center gap-3">
                <Sparkles className="w-5 h-5 text-[#B91C5C] dark:text-[#FF9AC4] shrink-0" aria-hidden="true" />
                <p className="text-xs font-bold text-[#831843] dark:text-[#FFD6E8]">
                  {t.sidequest.celebrationBadgeNotice}
                </p>
              </div>
            </div>
          )}
        </section>
      </motion.div>

      {/* Complete 7-Rank Ladder */}
      <motion.section variants={STAGGER_ITEM} className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-extrabold tracking-tight flex items-center gap-2">
              <Compass className="w-5 h-5 text-[#6E44FF]" aria-hidden="true" />
              <span>{t.sidequest.ranksPage.allRanksTitle}</span>
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {t.sidequest.ranksPage.allRanksSubtitle}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-4">
          {ranks.map((rank) => {
            const isCurrent = rank.index === rankStatus.currentRank.index;
            const isUnlocked = rankStatus.xp >= rank.minXp;
            const colors = getTierColors(rank.tier);
            const xpMissing = Math.max(0, rank.minXp - rankStatus.xp);
            const rangeText =
              rank.maxXp === null
                ? `${rank.minXp.toLocaleString()} XP ${t.sidequest.xpThresholdPlus}`
                : `${rank.minXp.toLocaleString()} – ${rank.maxXp.toLocaleString()} XP`;

            return (
              <article
                key={rank.tier}
                data-rank-tier={rank.tier}
                className={`relative rounded-2xl border-2 border-[#14141F] dark:border-white/20 bg-white dark:bg-[#1C1A32] p-5 flex flex-col justify-between gap-4 transition-all ${
                  isCurrent
                    ? 'shadow-[5px_5px_0_#14141F] dark:shadow-[5px_5px_0_rgba(0,0,0,0.65)]'
                    : isUnlocked
                    ? 'shadow-[3px_3px_0_#14141F] dark:shadow-[3px_3px_0_rgba(0,0,0,0.45)]'
                    : 'opacity-90'
                }`}
              >
                {/* Thin top accent bar preserving VIBE's white/midnight card palette */}
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-5 right-5 h-1 rounded-b-full"
                  style={{ backgroundColor: rank.accentHex }}
                />

                <div className="space-y-3 pt-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <RankTierInsignia tier={rank.tier} size="md" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h3 className="font-display text-base font-extrabold text-[#14141F] dark:text-white">
                            {localize(rank.label)}
                          </h3>
                          {rank.tier === 'vibeur' && (
                            <VibeurBadge
                              certified
                              size="sm"
                              ariaLabel={t.sidequest.vibeurBadgeAria}
                            />
                          )}
                        </div>
                        <p className="text-xs font-mono font-bold tabular-nums text-slate-600 dark:text-slate-300">
                          {t.sidequest.ranksPage.thresholdLabel} : {rank.minXp.toLocaleString()} XP · {rangeText}
                        </p>
                      </div>
                    </div>

                    {isCurrent ? (
                      <span
                        className={`shrink-0 px-2.5 py-1 rounded-full border-2 ${colors.bg} ${colors.border} ${colors.text} text-[11px] font-extrabold whitespace-nowrap`}
                      >
                        {t.sidequest.ranksPage.currentStatus}
                      </span>
                    ) : isUnlocked ? (
                      <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E4FAF4] dark:bg-[#142A2C] border border-[#0D9488] text-[#0F524B] dark:text-[#5EEAD4] text-[11px] font-bold whitespace-nowrap">
                        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                        <span>{t.sidequest.ranksPage.unlockedStatus}</span>
                      </span>
                    ) : (
                      <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-white/10 border border-slate-300 dark:border-white/15 text-slate-600 dark:text-slate-300 text-[11px] font-bold whitespace-nowrap tabular-nums">
                        <Lock className="w-3 h-3" aria-hidden="true" />
                        <span>
                          {t.sidequest.ranksPage.xpToReachPrefix} {xpMissing.toLocaleString()} XP
                        </span>
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                    {localize(rank.description)}
                  </p>
                </div>

                <div className="rounded-xl border border-[#14141F]/12 dark:border-white/12 bg-[#FAF7F2] dark:bg-[#141226] p-3 space-y-1.5">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t.sidequest.ranksPage.rewardsHeading}
                  </p>
                  <ul className="space-y-1">
                    {rank.rewards.map((reward, idx) => (
                      <li
                        key={idx}
                        className="text-xs text-slate-700 dark:text-slate-200 flex items-start gap-2"
                      >
                        <span
                          aria-hidden="true"
                          className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                          style={{ backgroundColor: rank.accentHex }}
                        />
                        <span>{localize(reward)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            );
          })}
        </div>
      </motion.section>
    </motion.div>
  );
}
