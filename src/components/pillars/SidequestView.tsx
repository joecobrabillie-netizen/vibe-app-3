import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  Award,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Flame,
  Layers,
  Medal,
  Plus,
  Target,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { useVibe } from '../../context/VibeContext';
import { useCanHover } from '../../hooks/useCanHover';
import {
  COLLECTIVE_CADENCE_META,
  computeCollectiveProgress,
} from '../../logic/collectiveQuests';
import {
  normalizeQuestDetails,
  resolveEffectiveQuestStatus,
} from '../../logic/sidequests';
import { QuestScope } from '../../types/vibe';
import { RanksDrawerModal } from '../modals/RanksDrawerModal';
import { QuestDetailsView } from '../sidequest/QuestDetailsView';
import { SidequestLeaderboardSection } from '../sidequest/SidequestLeaderboardSection';
import { SidequestRanksPage } from '../sidequest/SidequestRanksPage';
import { SafeImage } from '../ui/SafeImage';
import { getTierColors, RankTierInsignia, VibeurBadge } from '../ui/VibeurBadge';
import {
  SPRING_ORGANIC,
  SPRING_SNAPPY,
  STAGGER_CONTAINER,
  STAGGER_ITEM,
} from '../ui/MotionPrimitives';

function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface FloatingXpBurst {
  id: number;
  amount: number;
  questId: string;
}

export function SidequestView() {
  const {
    currentUser,
    firebaseUser,
    isCloudConnected,
    authStatus,
    state: { quests },
    userQuestProgress,
    userQuestSteps,
    collectiveTeamsByQuestId,
    myPendingInvites,
    centralizedProgression,
    locale,
    t,
    localize,
    joinQuest,
    advanceQuestStep,
    completeQuest,
    joinCollectiveTeam,
    respondCollectiveInvite,
    openCreateFor,
    sidequestRanksPageOpen,
    setSidequestRanksPageOpen,
  } = useVibe();

  const canHover = useCanHover();
  const [scopeFilter, setScopeFilter] = useState<'all' | 'collective' | QuestScope>('all');
  const [busyInviteId, setBusyInviteId] = useState<string | null>(null);
  const effectiveViewerUid =
    authStatus === 'guest'
      ? null
      : isCloudConnected && firebaseUser
        ? firebaseUser.uid
        : `demo:${currentUser.id}`;
  const [selectedQuestId, setSelectedQuestId] = useState<string | null>(null);
  const [featuredOffset, setFeaturedOffset] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(522); // 08:42 live quest countdown
  const [ranksDrawerOpen, setRanksDrawerOpen] = useState(false);
  const [xpBurst, setXpBurst] = useState<FloatingXpBurst | null>(null);
  const burstTimerRef = useRef<number | null>(null);

  const selectedQuest = useMemo(
    () => (selectedQuestId ? quests.find((q) => q.id === selectedQuestId && !q.isArchived) ?? null : null),
    [quests, selectedQuestId]
  );

  useEffect(() => {
    if ((selectedQuestId || sidequestRanksPageOpen) && typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [selectedQuestId, sidequestRanksPageOpen]);

  const activeCandidates = useMemo(() => {
    const active = quests.filter((q) => {
      if (q.isArchived) return false;
      if (q.isCollective && collectiveTeamsByQuestId[q.id]?.rewardDistributed) {
        return false;
      }
      return true;
    });
    const inProgress = active.filter(
      (q) =>
        resolveEffectiveQuestStatus({
          userStatus: userQuestProgress[q.id],
          expiresAt: q.expiresAt,
        }) === 'in_progress'
    );
    const available = active.filter(
      (q) =>
        resolveEffectiveQuestStatus({
          userStatus: userQuestProgress[q.id],
          expiresAt: q.expiresAt,
        }) === 'available'
    );
    return [...inProgress, ...available];
  }, [quests, userQuestProgress, collectiveTeamsByQuestId]);

  const featuredQuest =
    activeCandidates.length > 0
      ? activeCandidates[featuredOffset % activeCandidates.length]
      : null;

  const featuredDetails = useMemo(
    () =>
      featuredQuest
        ? normalizeQuestDetails(featuredQuest, {
            userStatus: userQuestProgress[featuredQuest.id],
            currentStep: userQuestSteps[featuredQuest.id] ?? 0,
            locale,
          })
        : null,
    [featuredQuest, userQuestProgress, userQuestSteps, locale]
  );

  useEffect(() => {
    if (!featuredQuest) return undefined;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 1 ? prev - 1 : 522));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [featuredQuest?.id]);

  useEffect(() => {
    return () => {
      if (burstTimerRef.current !== null) {
        window.clearTimeout(burstTimerRef.current);
      }
    };
  }, []);

  const triggerXpBurst = (questId: string, amount: number) => {
    if (burstTimerRef.current !== null) {
      window.clearTimeout(burstTimerRef.current);
    }
    setXpBurst({ id: Date.now(), questId, amount });
    burstTimerRef.current = window.setTimeout(() => {
      setXpBurst(null);
      burstTimerRef.current = null;
    }, 1450);
  };

  const visibleQuests = useMemo(() => {
    return quests
      .filter((q) => !q.isArchived)
      .filter((q) => {
        if (scopeFilter === 'all') return true;
        if (scopeFilter === 'collective') return Boolean(q.isCollective);
        return q.scope === scopeFilter;
      });
  }, [quests, scopeFilter]);

  const { rankStatus, vibePoints, badges: centralizedBadges } = centralizedProgression;
  const tierColors = getTierColors(rankStatus.currentRank.tier);
  const unlockedBadgesCount = centralizedBadges.unlocked.length;
  const timerPercent = Math.min(99, Math.max(64, Math.round(((900 - secondsLeft) / 900) * 100) + 22));

  const handleCompleteWithFeedback = async (questId: string, xpAmount: number, sourceKey: string) => {
    const quest = quests.find((q) => q.id === questId);
    if (!quest) return;
    const eff = resolveEffectiveQuestStatus({
      userStatus: userQuestProgress[questId],
      expiresAt: quest.expiresAt,
    });
    if (eff === 'completed' || eff === 'expired') return;
    if (eff === 'available') {
      const joined = await joinQuest(questId);
      if (!joined.ok) return;
    }
    const res = await completeQuest(questId);
    if (res.ok) {
      triggerXpBurst(sourceKey, xpAmount);
    }
  };

  const handleFeaturedPrimaryAction = async () => {
    if (!featuredQuest || !featuredDetails) return;
    if (featuredQuest.isCollective) {
      setSelectedQuestId(featuredQuest.id);
      return;
    }
    if (featuredDetails.effectiveStatus === 'available') {
      await joinQuest(featuredQuest.id);
      if (featuredDetails.progress.target === 1) {
        const res = await completeQuest(featuredQuest.id);
        if (res.ok) {
          triggerXpBurst('featured', featuredQuest.xpReward);
          setSecondsLeft(522);
        }
      }
      return;
    }
    if (
      featuredDetails.effectiveStatus === 'in_progress' &&
      featuredDetails.progress.current < featuredDetails.progress.target &&
      featuredDetails.progress.target > 1
    ) {
      await advanceQuestStep(featuredQuest.id, 1);
      return;
    }
    await handleCompleteWithFeedback(featuredQuest.id, featuredQuest.xpReward, 'featured');
    setSecondsLeft(522);
  };

  const handleCycleFeatured = () => {
    setFeaturedOffset((prev) => prev + 1);
    setSecondsLeft(522);
  };

  if (sidequestRanksPageOpen) {
    return (
      <SidequestRanksPage
        onBack={() => setSidequestRanksPageOpen(false)}
      />
    );
  }

  if (selectedQuest) {
    return (
      <QuestDetailsView
        quest={selectedQuest}
        onBack={() => setSelectedQuestId(null)}
        onQuestCompleted={(qId, xp) => triggerXpBurst(qId, xp)}
      />
    );
  }

  const filterTabs: { id: 'all' | 'collective' | QuestScope; label: string }[] = [
    { id: 'all', label: t.sidequest.filters.all },
    { id: 'collective', label: t.sidequest.filters.collective },
    { id: 'daily', label: t.sidequest.filters.daily },
    { id: 'weekly', label: t.sidequest.filters.weekly },
    { id: 'event', label: t.sidequest.filters.event },
    { id: 'global', label: t.sidequest.filters.global },
    { id: 'friend', label: t.sidequest.filters.friend },
  ];

  return (
    <motion.div
      variants={STAGGER_CONTAINER}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      {/* Section Header */}
      <motion.div variants={STAGGER_ITEM} className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight">
            {t.sidequest.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-xl">
            {t.sidequest.subtitle}
          </p>
        </div>

        <motion.button
          type="button"
          whileHover={canHover ? { y: -1 } : undefined}
          whileTap={{ scale: 0.96 }}
          transition={SPRING_SNAPPY}
          onClick={() => openCreateFor('quest')}
          className="vibe-btn-brutal min-h-[44px] min-w-[44px] px-4 py-2 rounded-xl bg-[#57E6B1] hover:bg-[#41d89f] text-[#14141F] text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer touch-manipulation active:scale-95 transition-transform duration-100"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
          <span>{t.sidequest.newQuest}</span>
        </motion.button>
      </motion.div>

      {/* Player Rank Spotlight + Live Sidequest Active Panel */}
      <motion.div
        variants={STAGGER_ITEM}
        className="grid grid-cols-1 xl:grid-cols-2 gap-3 sm:gap-5 items-stretch"
      >
        {/* Left: Official 13-Rank & VIBEUR Progression Card */}
        <section className="vibe-card relative overflow-visible rounded-2xl p-5 flex flex-col justify-between gap-4">
          {/* Top Status Row: VIBE Points & Current Official Rank Pill */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full border-2 border-[#6E44FF] bg-[#FAF7F2] dark:bg-[#19162E] text-sm font-bold tabular-nums"
              title={t.sidequest.vibeEngagementTag}
            >
              <span>{vibePoints.toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-US')}</span>
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {t.sidequest.vibePointsLabel}
              </span>
              <span
                aria-hidden="true"
                className="w-5 h-5 rounded-full bg-[#D4AF37] text-[#14141F] text-[11px] font-extrabold inline-flex items-center justify-center border border-[#14141F]"
              >
                V
              </span>
            </div>

            <div
              className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border-2 ${tierColors.bg} ${tierColors.border} ${tierColors.text} text-xs font-extrabold tracking-wide`}
            >
              <RankTierInsignia tier={rankStatus.currentRank.tier} size="sm" />
              <span>{localize(rankStatus.currentRank.label)}</span>
            </div>
          </div>

          {/* Centered Avatar + Name + VIBEUR Certified Checkmark */}
          <div className="relative flex flex-col items-center text-center pt-1">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-11 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#6E44FF]/55 to-transparent"
            />
            <div className="relative z-10 p-1 rounded-full bg-gradient-to-tr from-[#38BDF8] via-[#6E44FF] to-[#EC4899] shadow-sm md:shadow-md">
              <SafeImage
                src={currentUser.avatarUrl}
                alt={currentUser.displayName}
                className="w-20 h-20 rounded-full object-cover border-2 border-white dark:border-[#18162A]"
              />
              <span
                aria-hidden="true"
                className="absolute bottom-0.5 right-0.5 w-4 h-4 rounded-full bg-[#6E44FF] border-2 border-white dark:border-[#18162A]"
              />
            </div>

            <h2 className="font-display text-lg font-extrabold tracking-tight mt-3 inline-flex items-center gap-1.5 flex-wrap justify-center">
              <span>{currentUser.displayName}</span>
              <VibeurBadge
                certified={rankStatus.isCertified}
                size="md"
                ariaLabel={t.sidequest.vibeurBadgeAria}
              />
            </h2>

            <div className="mt-1 flex items-center gap-2 flex-wrap justify-center">
              <span className="inline-flex items-center px-3 py-0.5 rounded-full border border-[#6E44FF]/55 bg-[#6E44FF]/10 dark:bg-[#6E44FF]/25 text-[#5129D6] dark:text-[#D8C9FF] text-[11px] font-bold tracking-wider uppercase">
                {localize(rankStatus.currentRank.label)} · {rankStatus.xp.toLocaleString()} XP
              </span>
              {rankStatus.isCertified && (
                <VibeurBadge
                  certified
                  showLabel
                  label={t.sidequest.vibeurCertifiedBadge}
                  size="sm"
                  ariaLabel={t.sidequest.vibeurBadgeAria}
                />
              )}
            </div>
          </div>

          {/* Real-Time Rank Progress + VIBEUR 10,000 XP Counter */}
          <div className="space-y-3 relative">
            {/* Floating +5 XP / +25 XP animation on rank bar */}
            <AnimatePresence>
              {xpBurst && (
                <motion.div
                  key={`rank-burst-${xpBurst.id}`}
                  initial={{ opacity: 0, y: 10, scale: 0.8 }}
                  animate={{ opacity: [0, 1, 1, 0], y: -34, scale: [0.85, 1.15, 1] }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 1.25, ease: 'easeOut' }}
                  className="pointer-events-none absolute -top-6 right-2 z-20 px-2.5 py-1 rounded-full bg-[#57E6B1] border-2 border-[#14141F] text-[#14141F] font-mono text-xs font-extrabold shadow-[2px_2px_0_#14141F]"
                >
                  +{xpBurst.amount} XP
                </motion.div>
              )}
            </AnimatePresence>

            {/* Next Rank Progress Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                <span className="text-slate-700 dark:text-slate-200 truncate">
                  {rankStatus.nextRank
                    ? `${t.sidequest.nextRankLabel} ${localize(rankStatus.nextRank.label)}`
                    : t.sidequest.maxRankLabel}
                </span>
                {rankStatus.nextRank && (
                  <span className="font-mono tabular-nums text-[#5129D6] dark:text-[#7DD3FC] shrink-0">
                    {rankStatus.xpMissingForNext.toLocaleString()} {t.sidequest.xpMissingSuffix}
                  </span>
                )}
              </div>

              <div className="relative h-6 w-full rounded-full bg-[#1C1A32] dark:bg-[#121024] border-2 border-[#14141F] dark:border-white/15 overflow-hidden">
                <motion.div
                  className="h-full origin-left rounded-full bg-gradient-to-r from-[#38BDF8] via-[#6E44FF] to-[#D946EF]"
                  initial={false}
                  animate={{ scaleX: Math.max(0.06, rankStatus.percentToNext / 100) }}
                  transition={SPRING_ORGANIC}
                />
                <span className="absolute inset-0 flex items-center justify-center text-[11px] font-mono font-extrabold tabular-nums text-white drop-shadow-[0_1px_2px_rgba(15,16,26,0.9)]">
                  {rankStatus.nextRank
                    ? `XP: ${rankStatus.xpIntoRank.toLocaleString()} / ${rankStatus.xpSpan.toLocaleString()} (${rankStatus.percentToNext}%)`
                    : `${rankStatus.xp.toLocaleString()} XP · VIBEUR`}
                </span>
              </div>
            </div>

            {/* VIBEUR 10,000 XP Certification Progress Meter */}
            <div className="rounded-xl border border-black/10 dark:border-white/15 bg-[#FAF7F2] dark:bg-[#131126] px-3 py-2 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                <span className="inline-flex items-center gap-1.5 text-[#B91C5C] dark:text-[#FF9AC4]">
                  <VibeurBadge certified size="sm" ariaLabel={t.sidequest.vibeurBadgeAria} />
                  <span>{t.sidequest.vibeurGoalLabel}</span>
                </span>
                <span className="font-mono tabular-nums text-[#14141F] dark:text-white">
                  {rankStatus.xp.toLocaleString()} / {rankStatus.vibeurThreshold.toLocaleString()} XP
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#1C1A32]/15 dark:bg-white/10 overflow-hidden">
                <motion.div
                  className="h-full origin-left rounded-full bg-gradient-to-r from-[#FF3E8A] via-[#FF6B5A] to-[#FF962E]"
                  initial={false}
                  animate={{ scaleX: Math.max(0.02, rankStatus.percentToVibeur / 100) }}
                  transition={SPRING_ORGANIC}
                />
              </div>
            </div>

            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
              {t.sidequest.xpVsVibeHint}
            </p>

            {/* Bottom Row: Streak, Medals & "View All Ranks" Drawer Button */}
            <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
              <div className="flex items-center gap-3 text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5 tabular-nums text-[#14141F] dark:text-slate-200">
                  <Flame className="w-4 h-4 text-[#FF5E3A]" aria-hidden="true" />
                  {currentUser.streakDays} {t.sidequest.days}
                </span>

                <div className="flex items-center gap-1" aria-label={t.sidequest.badgesTitle}>
                  <Medal
                    className={`w-4 h-4 ${
                      unlockedBadgesCount >= 1
                        ? 'text-[#D97706]'
                        : 'text-slate-300 dark:text-slate-600'
                    }`}
                    aria-hidden="true"
                  />
                  <Medal
                    className={`w-4 h-4 ${
                      unlockedBadgesCount >= 3
                        ? 'text-[#64748B] dark:text-slate-300'
                        : 'text-slate-300 dark:text-slate-600'
                    }`}
                    aria-hidden="true"
                  />
                  <Medal
                    className={`w-4 h-4 ${
                      unlockedBadgesCount >= 6
                        ? 'text-[#EAB308]'
                        : 'text-slate-300 dark:text-slate-600'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300 ml-0.5">
                    {unlockedBadgesCount}/{centralizedBadges.all.length}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSidequestRanksPageOpen(true)}
                className="min-h-[44px] min-w-[44px] px-3.5 py-1.5 rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-[#FFF0A6] hover:bg-[#ffe770] dark:bg-[#2A2313] dark:hover:bg-[#3A301A] text-[#14141F] dark:text-[#FDE68A] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-[2px_2px_0_#14141F] dark:shadow-[2px_2px_0_rgba(0,0,0,0.6)] transition-[color,background-color,border-color,transform] duration-100 cursor-pointer touch-manipulation active:scale-95"
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.sidequest.viewAllRanks}</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>

        {/* Right: SIDEQUEST ACTIVE Live Timer & Claim Card */}
        <section className="vibe-card relative max-h-[85dvh] overflow-y-auto rounded-2xl p-5 flex flex-col justify-between gap-4 border-[#6E44FF] dark:border-[#8B5CF6]/70">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#38BDF8]/8 via-transparent to-[#D946EF]/10"
          />

          <div className="relative flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold tracking-wider text-[#5129D6] dark:text-[#7DD3FC]">
              <Zap className="w-4 h-4 fill-current" aria-hidden="true" />
              {t.sidequest.activeQuestHeader}
            </span>

            {activeCandidates.length > 1 && (
              <button
                type="button"
                onClick={handleCycleFeatured}
                aria-label={t.sidequest.dismissActiveQuest}
                title={t.sidequest.dismissActiveQuest}
                className="min-w-[44px] min-h-[44px] rounded-lg inline-flex items-center justify-center text-slate-500 hover:text-[#14141F] dark:text-slate-400 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-[color,background-color,border-color,transform] duration-100 cursor-pointer touch-manipulation active:scale-95"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {featuredQuest && featuredDetails ? (
            <>
              <div className="relative flex items-start justify-between gap-3">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border border-[#14141F] ${featuredDetails.difficultyMeta.pillClass}`}
                    >
                      {t.sidequest.difficulty[featuredDetails.difficulty]} · +{featuredQuest.xpReward} XP
                    </span>
                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-300">
                      {featuredDetails.category}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedQuestId(featuredQuest.id)}
                    className="text-left font-display text-lg font-extrabold leading-snug hover:underline cursor-pointer"
                  >
                    {featuredDetails.title}
                  </button>
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                    {featuredDetails.description}
                  </p>
                </div>

                <span className="shrink-0 px-2.5 py-1 rounded-lg border-2 border-[#DF5763] bg-[#DF5763]/10 text-[#B91C1C] dark:text-[#FF7A96] font-mono text-sm font-extrabold tabular-nums">
                  {formatCountdown(secondsLeft)}
                </span>
              </div>

              <div className="relative space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-slate-600 dark:text-slate-300">
                    {t.sidequest.liveTimer}
                    {featuredDetails.progress.target > 1
                      ? ` · ${featuredDetails.progress.current}/${featuredDetails.progress.target}`
                      : ''}
                  </span>
                  <span className="font-mono font-bold tabular-nums">{timerPercent}%</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[#EFEAF8] dark:bg-[#121024] border border-[#14141F]/20 dark:border-white/15 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] via-[#6E44FF] to-[#D946EF] transition-all duration-500"
                    style={{ width: `${timerPercent}%` }}
                  />
                </div>
              </div>

              <div className="relative pt-2 border-t border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedQuestId(featuredQuest.id)}
                  className="min-h-[44px] md:min-h-[36px] inline-flex items-center text-xs font-extrabold tabular-nums text-[#5129D6] dark:text-[#7DD3FC] hover:underline cursor-pointer touch-manipulation"
                >
                  +{featuredQuest.xpReward} XP · {t.sidequest.openDetails} →
                </button>

                <div className="relative">
                  <AnimatePresence>
                    {xpBurst?.questId === 'featured' && (
                      <motion.span
                        key={`featured-burst-${xpBurst.id}`}
                        initial={{ opacity: 0, y: 6, scale: 0.85 }}
                        animate={{ opacity: [0, 1, 1, 0], y: -32, scale: [0.9, 1.12, 1] }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 1.2, ease: 'easeOut' }}
                        className="pointer-events-none absolute -top-6 right-0 z-20 px-2.5 py-0.5 rounded-full bg-[#57E6B1] border-2 border-[#14141F] text-[#14141F] font-mono text-xs font-extrabold whitespace-nowrap"
                      >
                        +{xpBurst.amount} XP
                      </motion.span>
                    )}
                  </AnimatePresence>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    transition={SPRING_SNAPPY}
                    onClick={() => void handleFeaturedPrimaryAction()}
                    className="min-h-[44px] min-w-[44px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#38BDF8] via-[#6E44FF] to-[#D946EF] text-white text-xs font-extrabold tracking-wide shadow-sm md:shadow-md hover:opacity-95 transition-[opacity,transform] duration-100 cursor-pointer whitespace-nowrap touch-manipulation active:scale-95"
                  >
                    {featuredQuest.isCollective
                      ? t.sidequest.openDetails
                      : featuredDetails.effectiveStatus === 'in_progress' &&
                          featuredDetails.progress.target > 1 &&
                          featuredDetails.progress.current < featuredDetails.progress.target
                        ? `${t.sidequest.advanceStep} (${featuredDetails.progress.current}/${featuredDetails.progress.target})`
                        : t.sidequest.claim}
                  </motion.button>
                </div>
              </div>
            </>
          ) : (
            <div className="relative py-6 text-center space-y-3">
              <p className="font-display font-bold text-base">
                {t.sidequest.allQuestsDoneTitle}
              </p>
              <button
                type="button"
                onClick={() => openCreateFor('quest')}
                className="vibe-btn-brutal min-h-[44px] min-w-[44px] px-4 py-2 rounded-xl bg-[#57E6B1] text-[#14141F] text-xs font-bold cursor-pointer touch-manipulation active:scale-95 transition-transform duration-100"
              >
                {t.sidequest.allQuestsDoneCta}
              </button>
            </div>
          )}
        </section>
      </motion.div>

      {/* Pending Collective Team Invitations Banner */}
      {myPendingInvites.length > 0 && (
        <motion.section
          variants={STAGGER_ITEM}
          className="vibe-card rounded-2xl p-4 sm:p-5 bg-[#FFF0A6]/65 dark:bg-[#2A2313] border-2 border-[#14141F] space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <h2 className="font-display text-sm sm:text-base font-extrabold flex items-center gap-2">
                <Users className="w-4 h-4 text-[#6E44FF] dark:text-[#FDE68A]" aria-hidden="true" />
                <span>{t.sidequest.collective.invitesBannerTitle}</span>
              </h2>
              <p className="text-xs text-slate-700 dark:text-slate-300">
                {t.sidequest.collective.invitesBannerSubtitle}
              </p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full border-2 border-[#14141F] bg-white dark:bg-[#201D3A] font-mono text-xs font-extrabold tabular-nums">
              {myPendingInvites.length}
            </span>
          </div>

          <div className="space-y-2">
            {myPendingInvites.map((invite) => (
              <div
                key={invite.id}
                className="rounded-xl border-2 border-[#14141F] bg-white dark:bg-[#19162E] p-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-0.5 min-w-0">
                  <p className="font-display text-sm font-extrabold truncate">
                    {localize(invite.questTitle)}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {t.sidequest.collective.teamNameLabel}: <span className="font-bold">{invite.teamName}</span> ·{' '}
                    {t.sidequest.collective.invitedByLabel}{' '}
                    <span className="font-bold">{invite.inviterName}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyInviteId !== null}
                    onClick={async () => {
                      setBusyInviteId(invite.id);
                      try {
                        await respondCollectiveInvite(invite.id, 'decline');
                      } finally {
                        setBusyInviteId(null);
                      }
                    }}
                    className="min-h-[44px] px-3 py-1.5 rounded-xl border-2 border-[#14141F]/25 dark:border-white/20 text-xs font-bold hover:bg-slate-100 dark:hover:bg-[#282447] cursor-pointer disabled:opacity-50 touch-manipulation"
                  >
                    {t.sidequest.collective.declineInvite}
                  </button>
                  <button
                    type="button"
                    disabled={busyInviteId !== null}
                    onClick={async () => {
                      setBusyInviteId(invite.id);
                      try {
                        const res = await respondCollectiveInvite(invite.id, 'accept');
                        if (res.ok) {
                          setSelectedQuestId(invite.questId);
                        }
                      } finally {
                        setBusyInviteId(null);
                      }
                    }}
                    className="vibe-btn-brutal min-h-[44px] px-3.5 py-1.5 rounded-xl bg-[#57E6B1] hover:bg-[#41d89f] text-[#14141F] text-xs font-extrabold cursor-pointer disabled:opacity-50 touch-manipulation"
                  >
                    {t.sidequest.collective.acceptInvite}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </motion.section>
      )}

      {/* Interactive Scope Filter Segmented Bar */}
      <motion.div
        variants={STAGGER_ITEM}
        role="tablist"
        aria-label={t.sidequest.scopesAriaLabel}
        className="vibe-card flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl"
      >
        {filterTabs.map((tab) => {
          const active = scopeFilter === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={active}
              type="button"
              onClick={() => setScopeFilter(tab.id)}
              className={`relative min-h-[44px] min-w-[44px] shrink-0 px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-[color,background-color,border-color,transform] duration-100 cursor-pointer touch-manipulation active:scale-95 ${
                active
                  ? 'text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#17152B] dark:hover:text-white'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="sidequest-scope-pill"
                  transition={SPRING_SNAPPY}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-lg bg-[#6E44FF]"
                />
              )}
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </motion.div>

      {/* Quests List */}
      {visibleQuests.length === 0 ? (
        <motion.div variants={STAGGER_ITEM} className="vibe-card rounded-2xl p-8 text-center space-y-2">
          <p className="font-display font-semibold text-base">{t.sidequest.emptyTitle}</p>
          <p className="text-sm text-slate-500 dark:text-slate-400">{t.sidequest.emptyDesc}</p>
        </motion.div>
      ) : (
        <motion.div
          variants={STAGGER_CONTAINER}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3 md:gap-4"
        >
          {visibleQuests.map((quest) => {
            const team = quest.isCollective ? collectiveTeamsByQuestId[quest.id] ?? null : null;
            const details = normalizeQuestDetails(quest, {
              userStatus: team?.rewardDistributed ? 'completed' : userQuestProgress[quest.id],
              currentStep: team ? team.collectiveSteps : userQuestSteps[quest.id] ?? 0,
              locale,
            });
            const collectiveProgress = team
              ? computeCollectiveProgress({
                  collectiveSteps: team.collectiveSteps,
                  targetSteps: team.targetSteps,
                  status: team.status,
                  rewardDistributed: team.rewardDistributed,
                })
              : null;
            const cardProgress = collectiveProgress
              ? {
                  ...details.progress,
                  current: collectiveProgress.current,
                  target: collectiveProgress.target,
                  percent: collectiveProgress.percent,
                  isReadyToComplete: collectiveProgress.isGoalReached && !collectiveProgress.isCompleted,
                }
              : details.progress;

            const isCompleted = team
              ? team.rewardDistributed || details.effectiveStatus === 'completed'
              : details.effectiveStatus === 'completed';
            const isExpired = !isCompleted && details.effectiveStatus === 'expired';
            const isInProgress = !isCompleted && !isExpired && details.effectiveStatus === 'in_progress';
            const isTeamMember = Boolean(
              team && effectiveViewerUid && team.members.some((m) => m.uid === effectiveViewerUid)
            );
            const cadenceKey = quest.collectiveCadence ?? 'weekly';

            return (
              <motion.article
                key={quest.id}
                variants={STAGGER_ITEM}
                whileHover={canHover ? { y: -2 } : undefined}
                transition={SPRING_SNAPPY}
                className={`vibe-card vibe-card-interactive relative rounded-2xl p-5 flex flex-col justify-between gap-4 ${
                  isExpired ? 'opacity-85' : ''
                }`}
              >
                <div className="space-y-3">
                  {/* Top Row: Category + Difficulty + Collective Cadence + Status + XP Reward */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      {quest.isCollective ? (
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[11px] font-extrabold ${
                            COLLECTIVE_CADENCE_META[cadenceKey].pillClass
                          }`}
                        >
                          {t.sidequest.collective.cadences[cadenceKey]}
                        </span>
                      ) : (
                        <span className="font-bold text-[#6E44FF] dark:text-[#57E6B1]">
                          {t.sidequest.filters[quest.scope]}
                        </span>
                      )}
                      <span aria-hidden="true" className="text-slate-400">·</span>
                      <span className="px-2 py-0.5 rounded-full border border-[#14141F]/25 dark:border-white/20 bg-[#FAF7F2] dark:bg-[#19162E] text-[11px] font-bold text-[#14141F] dark:text-slate-200">
                        {details.category}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[11px] font-extrabold ${details.difficultyMeta.pillClass}`}
                      >
                        {t.sidequest.difficulty[details.difficulty]}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[11px] font-extrabold ${details.statusMeta.pillClass}`}
                      >
                        {t.sidequest.statuses[isCompleted ? 'completed' : details.effectiveStatus]}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full border-2 border-[#14141F] bg-[#57E6B1] text-[#14141F] font-mono tabular-nums text-xs font-extrabold shadow-[2px_2px_0_#14141F]">
                        +{details.xpReward} XP
                      </span>
                    </div>
                  </div>

                  {/* Clickable Title & Description to open Quest Details Page */}
                  <button
                    type="button"
                    onClick={() => setSelectedQuestId(quest.id)}
                    aria-label={`${details.title} — ${t.sidequest.openDetails}`}
                    className="w-full text-left space-y-1.5 group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6E44FF] rounded-lg"
                  >
                    <h2 className="font-display text-lg font-bold leading-snug group-hover:text-[#6E44FF] dark:group-hover:text-[#57E6B1] transition-colors">
                      {details.title}
                    </h2>

                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                      {details.description}
                    </p>
                  </button>

                  {/* Team Strip when Collective */}
                  {quest.isCollective && team && (
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <div className="flex -space-x-2">
                          {team.members.slice(0, 4).map((m) => (
                            <SafeImage
                              key={m.uid}
                              src={m.avatarUrl}
                              alt={m.displayName}
                              className="w-6 h-6 rounded-full object-cover border-2 border-[#14141F] bg-white"
                            />
                          ))}
                        </div>
                        <span className="text-xs font-extrabold text-[#14141F] dark:text-slate-200">
                          {team.teamName}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400">
                        {team.members.length} {t.vibe.members}
                      </span>
                    </div>
                  )}

                  {/* Measurable Objective & Progress Bar */}
                  <div className="rounded-xl border border-[#14141F]/15 dark:border-white/15 bg-[#FAF7F2] dark:bg-[#16142B] p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-bold text-[#14141F] dark:text-slate-100 truncate">
                        <Target className="w-3.5 h-3.5 text-[#6E44FF] dark:text-[#57E6B1] shrink-0" aria-hidden="true" />
                        <span className="truncate">{details.objectiveLabel}</span>
                      </span>
                      <span className="font-mono font-extrabold tabular-nums text-[#5129D6] dark:text-[#7DD3FC] shrink-0">
                        {cardProgress.current}/{cardProgress.target} · {cardProgress.percent}%
                      </span>
                    </div>

                    <div
                      role="progressbar"
                      aria-label={`${details.title} — ${t.sidequest.progressLabel}`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={cardProgress.percent}
                      className="h-2.5 w-full rounded-full bg-white dark:bg-[#121024] border border-[#14141F] dark:border-white/20 overflow-hidden"
                    >
                      <motion.div
                        className={`h-full origin-left rounded-full ${
                          isCompleted
                            ? 'bg-[#57E6B1]'
                            : isExpired
                              ? 'bg-[#DF5763]'
                              : 'bg-gradient-to-r from-[#38BDF8] via-[#6E44FF] to-[#D946EF]'
                        }`}
                        initial={false}
                        animate={{
                          scaleX:
                            cardProgress.percent === 0
                              ? 0.03
                              : Math.min(1, cardProgress.percent / 100),
                        }}
                        transition={SPRING_ORGANIC}
                      />
                    </div>
                  </div>
                </div>

                {/* Footer: Duration, Participants, Details link & Action */}
                <div className="relative pt-3 border-t border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Users className="w-3.5 h-3.5" aria-hidden="true" />
                      {team ? team.members.length : quest.participantsCount}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
                      {details.durationLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedQuestId(quest.id)}
                      className="min-h-[44px] md:min-h-[34px] px-1.5 -ml-1.5 md:ml-0 font-bold text-[#6E44FF] dark:text-[#7DD3FC] hover:underline inline-flex items-center gap-0.5 cursor-pointer touch-manipulation"
                    >
                      <span>{t.sidequest.openDetails}</span>
                      <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Floating "+X XP" burst over the validated quest card */}
                  <AnimatePresence>
                    {xpBurst?.questId === quest.id && (
                      <motion.span
                        key={`card-burst-${xpBurst.id}`}
                        initial={{ opacity: 0, y: 8, scale: 0.85 }}
                        animate={{ opacity: [0, 1, 1, 0], y: -36, scale: [0.9, 1.15, 1] }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 1.3, ease: 'easeOut' }}
                        className="pointer-events-none absolute -top-5 right-2 z-20 px-2.5 py-0.5 rounded-full bg-[#57E6B1] border-2 border-[#14141F] text-[#14141F] font-mono text-xs font-extrabold shadow-[2px_2px_0_#14141F]"
                      >
                        +{xpBurst.amount} XP
                      </motion.span>
                    )}
                  </AnimatePresence>

                  {isCompleted ? (
                    <motion.span
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={SPRING_SNAPPY}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#0D7366]/35 bg-[#EEF8F2] dark:bg-[#192826] inline-flex items-center gap-1.5 text-xs font-bold text-[#0D7366] dark:text-[#57E6B1] whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      {t.sidequest.completed}
                    </motion.span>
                  ) : isExpired ? (
                    <span className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#9F1239]/40 bg-[#FFE4E6] dark:bg-[#3A1624] inline-flex items-center gap-1.5 text-xs font-bold text-[#9F1239] dark:text-[#FDA4AF] whitespace-nowrap">
                      <AlertCircle className="w-4 h-4" aria-hidden="true" />
                      {t.sidequest.expiredAction}
                    </span>
                  ) : quest.isCollective ? (
                    isTeamMember ? (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        transition={SPRING_SNAPPY}
                        onClick={() => setSelectedQuestId(quest.id)}
                        className="vibe-btn-brutal min-h-[44px] min-w-[44px] px-4 py-2 rounded-xl bg-[#DCD0FF] hover:bg-[#cbb8ff] text-[#14141F] text-xs font-extrabold whitespace-nowrap cursor-pointer inline-flex items-center justify-center touch-manipulation active:scale-95 transition-[color,background-color,border-color,transform] duration-100"
                      >
                        {t.sidequest.openDetails}
                      </motion.button>
                    ) : (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        transition={SPRING_SNAPPY}
                        onClick={async () => {
                          const res = await joinCollectiveTeam(quest.id);
                          if (res.ok) {
                            setSelectedQuestId(quest.id);
                          }
                        }}
                        className="vibe-btn-brutal min-h-[44px] min-w-[44px] px-4 py-2 rounded-xl bg-[#6E44FF] hover:bg-[#5b33e8] text-white text-xs font-bold whitespace-nowrap cursor-pointer inline-flex items-center justify-center touch-manipulation active:scale-95 transition-[color,background-color,border-color,transform] duration-100"
                      >
                        {t.sidequest.collective.joinTeam}
                      </motion.button>
                    )
                  ) : isInProgress ? (
                    details.progress.isReadyToComplete ? (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        transition={SPRING_SNAPPY}
                        onClick={() =>
                          void handleCompleteWithFeedback(quest.id, details.xpReward, quest.id)
                        }
                        className="vibe-btn-brutal min-h-[44px] min-w-[44px] px-4 py-2 rounded-xl bg-[#57E6B1] hover:bg-[#41d89f] text-[#14141F] text-xs font-bold whitespace-nowrap cursor-pointer inline-flex items-center justify-center touch-manipulation active:scale-95 transition-[color,background-color,border-color,transform] duration-100"
                      >
                        {t.sidequest.completeQuest}
                      </motion.button>
                    ) : (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        transition={SPRING_SNAPPY}
                        onClick={() => void advanceQuestStep(quest.id, 1)}
                        className="vibe-btn-brutal min-h-[44px] min-w-[44px] px-4 py-2 rounded-xl bg-[#FFF0A6] hover:bg-[#ffe770] text-[#14141F] text-xs font-extrabold whitespace-nowrap cursor-pointer inline-flex items-center justify-center touch-manipulation active:scale-95 transition-[color,background-color,border-color,transform] duration-100"
                      >
                        {t.sidequest.advanceStep} ({details.progress.current}/{details.progress.target})
                      </motion.button>
                    )
                  ) : (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      transition={SPRING_SNAPPY}
                      onClick={() => void joinQuest(quest.id)}
                      className="vibe-btn-brutal min-h-[44px] min-w-[44px] px-4 py-2 rounded-xl bg-[#6E44FF] hover:bg-[#5b33e8] text-white text-xs font-bold whitespace-nowrap cursor-pointer inline-flex items-center justify-center touch-manipulation active:scale-95 transition-[color,background-color,border-color,transform] duration-100"
                    >
                      {t.sidequest.joinQuest}
                    </motion.button>
                  )}
                </div>
              </motion.article>
            );
          })}
        </motion.div>
      )}

      {/* SIDEQUEST Leaderboards (Friends · Community · Global) */}
      <SidequestLeaderboardSection />

      {/* Unified Progression Badges (100% synced with Profile Badges) */}
      <section data-testid="sidequest-badges-section" className="space-y-3 pt-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="space-y-0.5">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Award className="w-5 h-5 text-[#6E44FF] dark:text-[#57E6B1]" aria-hidden="true" />
              <span>
                {t.sidequest.badgesTitle} ({unlockedBadgesCount}/{centralizedBadges.all.length})
              </span>
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {t.sidequest.badgesSubtitle}
            </p>
          </div>
        </div>
        <motion.div variants={STAGGER_CONTAINER} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
          {centralizedBadges.all.map((badge) => {
            const isUnlocked = badge.unlocked;
            const unit = locale === 'fr' ? badge.unitFr : badge.unitEn;
            const rarityLabel =
              badge.definition.rarity === 'rare'
                ? t.profile.rarityRare
                : badge.definition.rarity === 'epic'
                  ? t.profile.rarityEpic
                  : t.profile.rarityLegendary;
            return (
              <motion.div
                key={badge.definition.id}
                data-testid={`sidequest-badge-card-${badge.definition.id}`}
                data-badge-state={isUnlocked ? 'unlocked' : 'locked'}
                variants={STAGGER_ITEM}
                whileHover={canHover ? { y: -2 } : undefined}
                transition={SPRING_SNAPPY}
                className={`vibe-card rounded-2xl p-4 flex flex-col justify-between gap-2.5 ${
                  isUnlocked
                    ? 'bg-[#EEF8F2] dark:bg-[#192826]'
                    : 'opacity-85'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-sm">
                      {localize(badge.definition.title)}
                    </span>
                    <span
                      className={`text-xs font-bold shrink-0 ${
                        isUnlocked
                          ? 'text-[#0D7366] dark:text-[#57E6B1]'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {isUnlocked ? t.sidequest.unlocked : t.sidequest.locked}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {localize(badge.definition.description)}
                  </p>
                </div>

                <div className="pt-2 border-t border-black/10 dark:border-white/10 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-slate-500 dark:text-slate-400">
                      {rarityLabel}
                    </span>
                    <span className="font-mono font-bold tabular-nums text-[#5129D6] dark:text-[#7DD3FC]">
                      {badge.current}/{badge.target} {unit}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    {localize(badge.definition.conditionLabel)}
                  </p>
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      </section>

      {/* Slide-Over 7-Rank Ladder Drawer */}
      <RanksDrawerModal
        isOpen={ranksDrawerOpen}
        onClose={() => setRanksDrawerOpen(false)}
        onOpenFullPage={() => setSidequestRanksPageOpen(true)}
      />
    </motion.div>
  );
}
