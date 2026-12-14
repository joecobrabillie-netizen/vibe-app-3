import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Circle,
  Compass,
  Flag,
  Lock,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';
import { useVibe } from '../../context/VibeContext';
import {
  COLLECTIVE_CADENCE_META,
  computeCollectiveProgress,
} from '../../logic/collectiveQuests';
import { getQuestVibePointsReward } from '../../logic/progression';
import { normalizeQuestDetails } from '../../logic/sidequests';
import { Quest } from '../../types/vibe';
import { CollectiveTeamPanel } from './CollectiveTeamPanel';
import { SPRING_ORGANIC, SPRING_SNAPPY } from '../ui/MotionPrimitives';

interface QuestDetailsViewProps {
  quest: Quest;
  onBack: () => void;
  onQuestCompleted?: (questId: string, xpAmount: number) => void;
}

export function QuestDetailsView({
  quest,
  onBack,
  onQuestCompleted,
}: QuestDetailsViewProps) {
  const {
    userQuestProgress,
    userQuestSteps,
    collectiveTeamsByQuestId,
    locale,
    t,
    joinQuest,
    advanceQuestStep,
    completeQuest,
  } = useVibe();

  const [pendingAction, setPendingAction] = useState<'join' | 'step' | 'complete' | null>(null);
  const [showBurst, setShowBurst] = useState(false);

  const collectiveTeam = quest.isCollective ? collectiveTeamsByQuestId[quest.id] ?? null : null;
  const userStatus = userQuestProgress[quest.id] ?? 'open';
  const currentStep = userQuestSteps[quest.id] ?? 0;

  const details = normalizeQuestDetails(quest, {
    userStatus: collectiveTeam?.rewardDistributed ? 'completed' : userStatus,
    currentStep: collectiveTeam ? collectiveTeam.collectiveSteps : currentStep,
    locale,
  });

  const collectiveProgress = collectiveTeam
    ? computeCollectiveProgress({
        collectiveSteps: collectiveTeam.collectiveSteps,
        targetSteps: collectiveTeam.targetSteps,
        status: collectiveTeam.status,
        rewardDistributed: collectiveTeam.rewardDistributed,
      })
    : null;

  const activeProgress = collectiveProgress
    ? {
        ...details.progress,
        current: collectiveProgress.current,
        target: collectiveProgress.target,
        percent: collectiveProgress.percent,
        isReadyToComplete: collectiveProgress.isGoalReached && !collectiveProgress.isCompleted,
      }
    : details.progress;

  const isCompleted = collectiveTeam
    ? collectiveTeam.rewardDistributed || details.effectiveStatus === 'completed'
    : details.effectiveStatus === 'completed';
  const isExpired = !isCompleted && details.effectiveStatus === 'expired';
  const isInProgress = !isCompleted && !isExpired && details.effectiveStatus === 'in_progress';
  const isAvailable = !isCompleted && !isExpired && details.effectiveStatus === 'available';

  const handleJoin = async () => {
    if (pendingAction || details.isLocked) return;
    setPendingAction('join');
    try {
      await joinQuest(quest.id);
    } finally {
      setPendingAction(null);
    }
  };

  const handleAdvanceStep = async () => {
    if (pendingAction || details.isLocked) return;
    setPendingAction('step');
    try {
      await advanceQuestStep(quest.id, 1);
    } finally {
      setPendingAction(null);
    }
  };

  const handleComplete = async () => {
    if (pendingAction || details.isLocked || !details.progress.isReadyToComplete) return;
    setPendingAction('complete');
    try {
      const res = await completeQuest(quest.id);
      if (res.ok) {
        setShowBurst(true);
        onQuestCompleted?.(quest.id, details.xpReward);
        window.setTimeout(() => setShowBurst(false), 1400);
      }
    } finally {
      setPendingAction(null);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SPRING_SNAPPY}
      className="space-y-5"
    >
      {/* Back Button */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <button
          type="button"
          onClick={onBack}
          className="vibe-btn-brutal min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-[#201D3A] text-[#14141F] dark:text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer touch-manipulation"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{t.sidequest.backToQuests}</span>
        </button>

        <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-300">
          {t.sidequest.detailsTitle}
        </span>
      </div>

      {/* Main Detail Card */}
      <section className="vibe-card relative rounded-2xl p-5 sm:p-6 space-y-6">
        {/* Top Metadata Pills (Category, Difficulty, Duration, Status, XP Reward) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border-2 border-[#14141F] bg-[#FAF7F2] dark:bg-[#19162E] text-xs font-extrabold text-[#14141F] dark:text-white">
              <Compass className="w-3.5 h-3.5 text-[#6E44FF] dark:text-[#57E6B1]" aria-hidden="true" />
              <span>{details.category}</span>
            </span>

            <span
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-full border-2 text-xs font-extrabold shadow-[2px_2px_0_#14141F] ${details.difficultyMeta.pillClass}`}
            >
              <Flag className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.sidequest.difficulty[details.difficulty]}</span>
            </span>

            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border-2 text-xs font-extrabold ${details.statusMeta.pillClass}`}
            >
              {isCompleted && <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
              {isExpired && <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />}
              <span>
                {t.sidequest.statuses[isCompleted ? 'completed' : details.effectiveStatus]}
              </span>
            </span>

            {quest.isCollective && (
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border-2 text-xs font-extrabold shadow-[2px_2px_0_#14141F] ${
                  COLLECTIVE_CADENCE_META[quest.collectiveCadence ?? 'weekly'].pillClass
                }`}
              >
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {t.sidequest.collective.cadences[quest.collectiveCadence ?? 'weekly']}
                </span>
              </span>
            )}
          </div>

          <span className="px-3 py-1 rounded-full border-2 border-[#14141F] bg-[#57E6B1] text-[#14141F] font-mono tabular-nums text-xs sm:text-sm font-extrabold shadow-[2px_2px_0_#14141F]">
            +{details.xpReward} XP
          </span>
        </div>

        {/* Title & Detailed Mission Brief */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#6E44FF] dark:text-[#57E6B1]">
            <span>{t.sidequest.filters[quest.scope]}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
              <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {t.sidequest.durationLabel}: {details.durationLabel}
              </span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 tabular-nums">
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {quest.participantsCount} {t.sidequest.participants}
              </span>
            </span>
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight leading-snug">
            {details.title}
          </h1>

          <div className="rounded-xl border-2 border-[#14141F]/15 dark:border-white/15 bg-[#FAF7F2] dark:bg-[#151328] p-4 space-y-1.5">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {t.sidequest.detailedBriefLabel}
            </p>
            <p className="text-sm sm:text-base text-slate-700 dark:text-slate-200 leading-relaxed">
              {details.detailedDescription}
            </p>
          </div>
        </div>

        {/* 9-Field Structured Summary Tiles */}
        <div className="grid grid-cols-2 lg:grid-cols-2 xl:grid-cols-4 gap-3">
          <div className="rounded-xl border-2 border-[#14141F]/15 dark:border-white/15 bg-white dark:bg-[#19162E] p-3 space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {t.sidequest.categoryLabel}
            </span>
            <p className="font-display text-sm font-extrabold">{details.category}</p>
          </div>
          <div className="rounded-xl border-2 border-[#14141F]/15 dark:border-white/15 bg-white dark:bg-[#19162E] p-3 space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {t.sidequest.difficultyLabel}
            </span>
            <p className="font-display text-sm font-extrabold">
              {t.sidequest.difficulty[details.difficulty]}
            </p>
          </div>
          <div className="rounded-xl border-2 border-[#14141F]/15 dark:border-white/15 bg-white dark:bg-[#19162E] p-3 space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {t.sidequest.durationLabel}
            </span>
            <p className="font-display text-sm font-extrabold">{details.durationLabel}</p>
          </div>
          <div className="rounded-xl border-2 border-[#14141F]/15 dark:border-white/15 bg-white dark:bg-[#19162E] p-3 space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {t.sidequest.rewardLabel}
            </span>
            <p className="font-mono text-sm font-extrabold text-[#0D7366] dark:text-[#57E6B1]">
              +{details.xpReward} XP · +{getQuestVibePointsReward(details.difficulty, Boolean(quest.isCollective))} VIBE
            </p>
          </div>
        </div>

        {/* Measurable Objective + Animated Progress Bar */}
        <div className="rounded-2xl border-2 border-[#14141F] dark:border-white/20 bg-[#FAF7F2] dark:bg-[#151328] p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-[#6E44FF] dark:text-[#57E6B1]" aria-hidden="true" />
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                {t.sidequest.objectiveLabel}
              </span>
            </div>
            <span className="font-mono text-xs font-extrabold tabular-nums px-2.5 py-0.5 rounded-full border border-[#14141F]/25 dark:border-white/25 bg-white dark:bg-[#201D3A]">
              {activeProgress.current} / {activeProgress.target} {t.sidequest.stepsUnit} ·{' '}
              {activeProgress.percent}%
            </span>
          </div>

          <p className="font-display text-base font-bold text-[#14141F] dark:text-white">
            {details.objectiveLabel}
          </p>

          <div
            role="progressbar"
            aria-label={t.sidequest.progressLabel}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={activeProgress.percent}
            className="h-4 w-full rounded-full bg-white dark:bg-[#121024] border-2 border-[#14141F] dark:border-white/20 overflow-hidden"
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
                  activeProgress.percent === 0
                    ? 0.02
                    : Math.min(1, activeProgress.percent / 100),
              }}
              transition={SPRING_ORGANIC}
            />
          </div>
        </div>

        {/* Conditions Required to Succeed */}
        <div className="space-y-3">
          <div className="space-y-0.5">
            <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#6E44FF] dark:text-[#57E6B1]" aria-hidden="true" />
              <span>{t.sidequest.conditionsTitle}</span>
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {t.sidequest.conditionsSubtitle}
            </p>
          </div>

          <ul className="space-y-2.5">
            {details.conditions.map((cond, idx) => (
              <li
                key={cond.id}
                className={`rounded-xl border-2 p-3.5 flex items-start gap-3 transition-colors ${
                  cond.satisfied
                    ? 'border-[#14141F] bg-[#EEF8F2] dark:bg-[#192826]'
                    : 'border-[#14141F]/15 dark:border-white/15 bg-white dark:bg-[#19162E]'
                }`}
              >
                {cond.satisfied ? (
                  <CheckCircle2
                    className="w-5 h-5 shrink-0 text-[#0D7366] dark:text-[#57E6B1] mt-0.5"
                    aria-hidden="true"
                  />
                ) : isExpired ? (
                  <AlertCircle
                    className="w-5 h-5 shrink-0 text-[#DF5763] mt-0.5"
                    aria-hidden="true"
                  />
                ) : (
                  <Circle
                    className="w-5 h-5 shrink-0 text-slate-400 dark:text-slate-500 mt-0.5"
                    aria-hidden="true"
                  />
                )}
                <div className="space-y-0.5 min-w-0">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    #{idx + 1}
                  </span>
                  <p className="text-sm font-medium text-[#14141F] dark:text-slate-100 leading-snug">
                    {cond.label}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Collective Team Workspace vs Solo Validation Footer */}
        {quest.isCollective && collectiveTeam ? (
          <CollectiveTeamPanel
            quest={quest}
            team={collectiveTeam}
            onValidated={(qId, xp) => {
              setShowBurst(true);
              onQuestCompleted?.(qId, xp);
              window.setTimeout(() => setShowBurst(false), 1400);
            }}
          />
        ) : (
          <div className="pt-4 border-t-2 border-[#14141F]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 relative">
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-2">
              {isCompleted ? (
                <>
                  <Lock className="w-4 h-4 text-[#0D7366] dark:text-[#57E6B1]" aria-hidden="true" />
                  <span>{t.sidequest.alreadyCompletedHint}</span>
                </>
              ) : isExpired ? (
                <>
                  <Lock className="w-4 h-4 text-[#DF5763]" aria-hidden="true" />
                  <span>{t.sidequest.expiredHint}</span>
                </>
              ) : isInProgress && !details.progress.isReadyToComplete ? (
                <span>{t.sidequest.objectiveIncompleteHint}</span>
              ) : (
                <span>
                  {t.sidequest.statusLabel}: {t.sidequest.statuses[details.effectiveStatus]}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 relative">
              <AnimatePresence>
                {showBurst && (
                  <motion.span
                    initial={{ opacity: 0, y: 8, scale: 0.85 }}
                    animate={{ opacity: [0, 1, 1, 0], y: -36, scale: [0.9, 1.15, 1] }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 1.25, ease: 'easeOut' }}
                    className="pointer-events-none absolute -top-7 right-0 z-20 px-3 py-1 rounded-full bg-[#57E6B1] border-2 border-[#14141F] text-[#14141F] font-mono text-xs font-extrabold shadow-[2px_2px_0_#14141F]"
                  >
                    +{details.xpReward} XP
                  </motion.span>
                )}
              </AnimatePresence>

              {isCompleted && (
                <button
                  type="button"
                  disabled
                  className="min-h-[44px] px-4 py-2 rounded-xl border-2 border-[#14141F] bg-[#EEF8F2] dark:bg-[#192826] text-[#0D7366] dark:text-[#57E6B1] text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 opacity-90 cursor-not-allowed"
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>{t.sidequest.completed}</span>
                </button>
              )}

              {isExpired && (
                <button
                  type="button"
                  disabled
                  className="min-h-[44px] px-4 py-2 rounded-xl border-2 border-[#9F1239] bg-[#FFE4E6] dark:bg-[#3A1624] text-[#9F1239] dark:text-[#FDA4AF] text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 opacity-85 cursor-not-allowed"
                >
                  <AlertCircle className="w-4 h-4" aria-hidden="true" />
                  <span>{t.sidequest.expiredAction}</span>
                </button>
              )}

              {isAvailable && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  transition={SPRING_SNAPPY}
                  disabled={pendingAction !== null}
                  onClick={() => void handleJoin()}
                  className="vibe-btn-brutal min-h-[44px] px-5 py-2 rounded-xl bg-[#6E44FF] hover:bg-[#5b33e8] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center cursor-pointer touch-manipulation disabled:opacity-60"
                >
                  {t.sidequest.joinQuest}
                </motion.button>
              )}

              {isInProgress && (
                <>
                  {details.progress.current < details.progress.target && (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      transition={SPRING_SNAPPY}
                      disabled={pendingAction !== null}
                      onClick={() => void handleAdvanceStep()}
                      className="vibe-btn-brutal min-h-[44px] px-4 py-2 rounded-xl bg-[#FFF0A6] hover:bg-[#ffe770] text-[#14141F] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center cursor-pointer touch-manipulation disabled:opacity-60"
                    >
                      {t.sidequest.advanceStep} ({details.progress.current}/{details.progress.target})
                    </motion.button>
                  )}

                  <motion.button
                    type="button"
                    whileTap={details.progress.isReadyToComplete ? { scale: 0.96 } : undefined}
                    transition={SPRING_SNAPPY}
                    disabled={!details.progress.isReadyToComplete || pendingAction !== null}
                    onClick={() => void handleComplete()}
                    className="vibe-btn-brutal min-h-[44px] px-5 py-2 rounded-xl bg-[#57E6B1] hover:bg-[#41d89f] text-[#14141F] text-xs sm:text-sm font-bold inline-flex items-center justify-center cursor-pointer touch-manipulation disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {t.sidequest.completeQuest} (+{details.xpReward} XP)
                  </motion.button>
                </>
              )}
            </div>
          </div>
        )}
      </section>
    </motion.div>
  );
}
