import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Check,
  Clock,
  Flag,
  Lock,
  Plus,
  Trophy,
  Users,
} from 'lucide-react';
import { useVibe } from '../../context/VibeContext';
import { useCanHover } from '../../hooks/useCanHover';
import {
  POLL_CATEGORIES,
  canUserVoteOnPoll,
  computePollResults,
  formatDynamicPollClosesLabel,
  formatParticipantCountLabel,
  getPollCategoryLabel,
} from '../../logic/unfilteredPolls';
import { isContentVisibleToUser } from '../../logic/vibeRules';
import { Profile } from '../../types/vibe';
import { DiscussionsSection } from '../unfiltered/DiscussionsSection';
import { VibeurBadge } from '../ui/VibeurBadge';
import {
  SPRING_ORGANIC,
  SPRING_SNAPPY,
  STAGGER_CONTAINER,
  STAGGER_ITEM,
} from '../ui/MotionPrimitives';

type PollFilter = 'all' | 'active' | 'closed';

export function UnfilteredView() {
  const {
    currentUser,
    state: { profiles, polls },
    userPollVotes,
    submittingPollId,
    pollVoteErrors,
    locale,
    t,
    localize,
    votePoll,
    openCreateFor,
    setReportTarget,
  } = useVibe();

  const canHover = useCanHover();
  const prefersReducedMotion = useReducedMotion();
  const [pollFilter, setPollFilter] = useState<PollFilter>('all');
  const [pollCategoryFilter, setPollCategoryFilter] = useState<string>('all');

  const profileMap = useMemo(() => {
    const map = new Map<string, Profile>();
    profiles.forEach((p) => map.set(p.id, p));
    return map;
  }, [profiles]);

  const visiblePolls = useMemo(
    () => polls.filter((p) => isContentVisibleToUser(p, currentUser)),
    [polls, currentUser]
  );

  const pollCounts = useMemo(() => {
    const byCategory =
      pollCategoryFilter === 'all'
        ? visiblePolls
        : visiblePolls.filter((p) => (p.category || 'society') === pollCategoryFilter);
    let active = 0;
    let closed = 0;
    for (const poll of byCategory) {
      if (poll.isClosed) closed += 1;
      else active += 1;
    }
    return { all: byCategory.length, active, closed };
  }, [visiblePolls, pollCategoryFilter]);

  const filteredPolls = useMemo(() => {
    const byCategory =
      pollCategoryFilter === 'all'
        ? visiblePolls
        : visiblePolls.filter((p) => (p.category || 'society') === pollCategoryFilter);
    if (pollFilter === 'active') return byCategory.filter((p) => !p.isClosed);
    if (pollFilter === 'closed') return byCategory.filter((p) => Boolean(p.isClosed));
    return byCategory;
  }, [visiblePolls, pollFilter, pollCategoryFilter]);

  const filterTabs: Array<{ id: PollFilter; label: string; count: number }> = [
    { id: 'all', label: t.unfiltered.filterAll, count: pollCounts.all },
    { id: 'active', label: t.unfiltered.filterActive, count: pollCounts.active },
    { id: 'closed', label: t.unfiltered.filterClosed, count: pollCounts.closed },
  ];

  return (
    <motion.div
      variants={STAGGER_CONTAINER}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      {/* Header */}
      <motion.div variants={STAGGER_ITEM} className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight">
            {t.unfiltered.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-xl">
            {t.unfiltered.subtitle}
          </p>
        </div>

        <motion.button
          type="button"
          whileHover={canHover ? { y: -1 } : undefined}
          whileTap={{ scale: 0.96 }}
          transition={SPRING_SNAPPY}
          onClick={() => openCreateFor('poll')}
          className="vibe-btn-brutal min-h-[44px] min-w-[44px] px-4 py-2 rounded-xl bg-[#FF7A59] hover:bg-[#F26644] text-[#14141F] text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer touch-manipulation"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{t.unfiltered.newDiscussion}</span>
        </motion.button>
      </motion.div>

      {/* Polls & Question of the Day */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold tracking-tight">
            {t.unfiltered.pollsSectionHeading}
          </h2>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <select
              aria-label={t.unfiltered.categoryFilterAriaLabel}
              value={pollCategoryFilter}
              onChange={(e) => setPollCategoryFilter(e.target.value)}
              className="w-full sm:w-auto min-h-[44px] px-3 py-2 rounded-xl border-2 border-[#14141F] dark:border-white/20 bg-white dark:bg-[#1D1B2E] text-base sm:text-xs font-bold text-[#14141F] dark:text-slate-200 cursor-pointer"
            >
              <option value="all">{t.unfiltered.allCategories}</option>
              {POLL_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label[locale]}
                </option>
              ))}
            </select>

            <div
              role="group"
              aria-label={t.unfiltered.pollsFilterAriaLabel}
              className="inline-flex flex-wrap items-center gap-1.5"
            >
              {filterTabs.map((tab) => {
                const isActive = pollFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setPollFilter(tab.id)}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl border-2 text-xs font-bold inline-flex items-center gap-1.5 transition-[color,background-color,border-color,box-shadow,transform] duration-150 cursor-pointer touch-manipulation ${
                      isActive
                        ? 'bg-[#FFD659] text-[#14141F] border-[#14141F] shadow-[2px_2px_0_#14141F] dark:bg-[#57E6B1] dark:text-[#14141F] dark:border-[#14141F]'
                        : 'bg-white text-slate-700 border-[#14141F] hover:bg-[#FAF6F0] dark:bg-[#1D1B2E] dark:text-slate-200 dark:border-white/20 dark:hover:bg-[#25223C]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="font-mono tabular-nums opacity-75">({tab.count})</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {filteredPolls.length === 0 ? (
          <motion.div variants={STAGGER_ITEM} className="vibe-card rounded-2xl p-8 text-center">
            <p className="text-sm text-slate-600 dark:text-slate-300">{t.unfiltered.emptyPolls}</p>
          </motion.div>
        ) : (
          <motion.div variants={STAGGER_CONTAINER} className="grid grid-cols-1 gap-4">
            {filteredPolls.map((poll) => {
              const votedOptionId = userPollVotes[poll.id] ?? null;
              const isSubmitting = submittingPollId === poll.id;
              const isClosed = Boolean(poll.isClosed);
              const results = computePollResults(poll.options, {
                isClosed,
                hideResultsBeforeVote: poll.hideResultsBeforeVote,
                userVotedOptionId: votedOptionId,
                totalParticipantsOverride: poll.totalParticipants,
              });
              const statById = new Map(results.options.map((r) => [r.id, r]));
              const canVote = canUserVoteOnPoll({
                isClosed,
                status: poll.status,
                userVotedOptionId: votedOptionId,
                isSubmitting,
              });
              const pollError = pollVoteErrors[poll.id];
              const creatorProfile = poll.creatorId ? profileMap.get(poll.creatorId) : undefined;
              const creatorName = poll.creatorName || creatorProfile?.displayName;
              const creatorUsername = poll.creatorUsername || creatorProfile?.username;
              const categoryLabel = poll.category
                ? getPollCategoryLabel(poll.category, locale)
                : null;
              const closesText = formatDynamicPollClosesLabel(
                poll.expiresAt,
                poll.closesLabel,
                isClosed,
                locale
              );

              return (
                <motion.article
                  key={poll.id}
                  variants={STAGGER_ITEM}
                  data-poll-id={poll.id}
                  data-results-visible={results.resultsVisible ? 'true' : 'false'}
                  data-poll-closed={isClosed ? 'true' : 'false'}
                  className="vibe-card rounded-2xl p-5 space-y-4"
                >
                  <div className="flex items-start sm:items-center justify-between gap-2 text-xs">
                    <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-x-3 gap-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 font-bold">
                        <span
                          className={`inline-flex items-center gap-1.5 ${
                            isClosed
                              ? 'text-slate-700 dark:text-slate-200'
                              : poll.isQuestionOfTheDay
                                ? 'text-[#C81E4B] dark:text-[#FF7A96]'
                                : 'text-[#5432D3] dark:text-[#57E6B1]'
                          }`}
                        >
                          {isClosed && <Clock className="w-3.5 h-3.5" aria-hidden="true" />}
                          <span>
                            {isClosed
                              ? t.unfiltered.closedBadge
                              : poll.isQuestionOfTheDay
                                ? t.unfiltered.qotdLabel
                                : t.unfiltered.activePollTag}
                          </span>
                        </span>
                        {categoryLabel && (
                          <>
                            <span aria-hidden="true" className="text-slate-400">
                              ·
                            </span>
                            <span className="text-[#14141F] dark:text-slate-200">
                              {categoryLabel}
                            </span>
                          </>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-slate-600 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1 font-mono font-semibold tabular-nums">
                          <Users className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{formatParticipantCountLabel(results.totalParticipants, locale)}</span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{closesText}</span>
                      </div>
                    </div>

                    {poll.creatorId && poll.creatorId !== currentUser.id && (
                      <button
                        type="button"
                        onClick={() =>
                          setReportTarget({
                            targetId: poll.id,
                            targetType: 'poll',
                            targetAuthorId: poll.creatorId!,
                            targetExcerpt: localize(poll.question),
                          })
                        }
                        aria-label={`${t.unfiltered.report}: ${localize(poll.question)}`}
                        className="min-h-[44px] min-w-[44px] md:min-h-[36px] md:min-w-[36px] -mr-2 -mt-2 sm:m-0 rounded-lg inline-flex items-center justify-center shrink-0 text-slate-500 dark:text-slate-400 hover:text-[#C81E4B] dark:hover:text-[#FF7A96] hover:bg-[#FF6688]/10 transition-colors cursor-pointer touch-manipulation"
                      >
                        <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  {creatorName && (
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                      <span className="font-semibold text-[#14141F] dark:text-white inline-flex items-center gap-1">
                        <span>
                          {t.unfiltered.byCreator} {creatorName}
                        </span>
                        <VibeurBadge
                          xp={creatorProfile?.xp}
                          size="sm"
                          ariaLabel={t.sidequest.vibeurBadgeAria}
                        />
                      </span>
                      {creatorUsername && (
                        <span className="font-mono opacity-80">@{creatorUsername}</span>
                      )}
                    </div>
                  )}

                  <div className="space-y-1">
                    <h3 className="font-display text-lg md:text-xl font-bold leading-snug text-[#14141F] dark:text-white">
                      {localize(poll.question)}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {localize(poll.context)}
                    </p>
                  </div>

                  {!results.resultsVisible && !isClosed && (
                    <div className="rounded-xl border-2 border-[#14141F]/15 dark:border-white/15 bg-[#F4F0FF] dark:bg-[#1E1A36] px-3.5 py-2.5 flex items-center gap-2 text-xs font-medium text-[#14141F] dark:text-slate-200">
                      <Lock className="w-3.5 h-3.5 text-[#6E44FF] dark:text-[#A992FF] shrink-0" aria-hidden="true" />
                      <span>{t.unfiltered.hiddenResultsNotice}</span>
                    </div>
                  )}

                  <div className="space-y-2.5">
                    {poll.options.map((option) => {
                      const stat = statById.get(option.id);
                      const pct = stat ? stat.percentage : 0;
                      const isSelected = votedOptionId === option.id;
                      const isLeading = Boolean(stat?.isLeading && isClosed);

                      return (
                        <motion.button
                          key={option.id}
                          type="button"
                          disabled={!canVote}
                          aria-pressed={isSelected}
                          whileTap={canVote ? { scale: 0.99 } : undefined}
                          transition={SPRING_SNAPPY}
                          onClick={() => {
                            if (canVote) {
                              void votePoll(poll.id, option.id);
                            }
                          }}
                          className={`relative w-full min-h-[50px] px-4 py-3 rounded-xl border-2 text-left overflow-hidden transition-[color,background-color,border-color,box-shadow,transform] duration-150 touch-manipulation ${
                            isSelected
                              ? 'bg-[#ECFFF7] dark:bg-[#192D2A] border-[#14141F] dark:border-[#57E6B1] shadow-[3px_3px_0_#14141F] dark:shadow-[3px_3px_0_rgba(0,0,0,0.65)]'
                              : canVote
                                ? 'bg-white dark:bg-[#19172B] border-[#14141F] dark:border-white/25 hover:bg-[#FAF6F0] dark:hover:bg-[#23203A] hover:shadow-[2px_2px_0_#14141F] dark:hover:shadow-[2px_2px_0_rgba(0,0,0,0.55)] cursor-pointer'
                                : 'bg-white/95 dark:bg-[#181628] border-[#14141F]/75 dark:border-white/15 cursor-default'
                          }`}
                        >
                          {/* Animated horizontal progress bar (compositor-only scaleX, mounted only when results are revealed) */}
                          {results.resultsVisible && (
                            <motion.div
                              aria-hidden="true"
                              initial={{ scaleX: 0 }}
                              animate={{ scaleX: pct / 100 }}
                              transition={prefersReducedMotion ? { duration: 0.01 } : SPRING_ORGANIC}
                              className={`absolute inset-0 origin-left ${
                                isSelected
                                  ? 'bg-[#57E6B1]/45 dark:bg-[#57E6B1]/25'
                                  : isLeading
                                    ? 'bg-[#FFD659]/40 dark:bg-[#FFD659]/20'
                                    : 'bg-[#E9E4FF]/80 dark:bg-[#6E44FF]/22'
                              }`}
                            />
                          )}

                          <div className="relative z-10 flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-3 gap-y-1.5">
                            <span className="text-sm font-semibold inline-flex items-center gap-2.5 text-[#14141F] dark:text-white min-w-0 flex-1">
                              <span
                                aria-hidden="true"
                                className={`w-5 h-5 rounded-md border-2 inline-flex items-center justify-center shrink-0 ${
                                  isSelected
                                    ? 'bg-[#57E6B1] border-[#14141F] text-[#14141F]'
                                    : 'bg-white dark:bg-[#25223C] border-[#14141F]/50 dark:border-white/30'
                                }`}
                              >
                                {isSelected && <Check className="w-3.5 h-3.5 stroke-[2.75]" />}
                              </span>
                              <span className="leading-snug">
                                {localize(option.label)}
                              </span>
                            </span>

                            <div className="flex items-center gap-2 shrink-0 ml-auto">
                              {isSelected && (
                                <span className="px-2 py-0.5 rounded-md border border-[#14141F] bg-[#57E6B1] text-[#14141F] text-[11px] font-bold whitespace-nowrap">
                                  {t.unfiltered.yourVoteTag}
                                </span>
                              )}
                              {isLeading && !isSelected && (
                                <span className="px-2 py-0.5 rounded-md border border-[#14141F]/40 dark:border-white/25 bg-[#FFD659]/75 dark:bg-[#FFD659]/20 text-[#14141F] dark:text-[#FFD659] text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap">
                                  <Trophy className="w-3 h-3" aria-hidden="true" />
                                  <span>{t.unfiltered.leadingOptionTag}</span>
                                </span>
                              )}

                              {results.resultsVisible ? (
                                <motion.span
                                  initial={prefersReducedMotion ? false : { opacity: 0, y: 2 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  transition={prefersReducedMotion ? { duration: 0.01 } : SPRING_ORGANIC}
                                  className="font-mono text-xs font-bold tabular-nums text-[#14141F] dark:text-white min-w-[3.2ch] text-right"
                                >
                                  {pct}%
                                </motion.span>
                              ) : (
                                <Lock
                                  className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500"
                                  aria-hidden="true"
                                />
                              )}
                            </div>
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>

                  {pollError && (
                    <p
                      role="alert"
                      className="text-xs font-semibold text-[#C81E4B] dark:text-[#FF7A96]"
                    >
                      {pollError}
                    </p>
                  )}

                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    {isSubmitting
                      ? t.unfiltered.submittingVote
                      : isClosed
                        ? t.unfiltered.closedNotice
                        : votedOptionId
                          ? t.unfiltered.voted
                          : !results.resultsVisible
                            ? t.unfiltered.votePrompt
                            : t.unfiltered.openResultsNotice}
                  </p>
                </motion.article>
              );
            })}
          </motion.div>
        )}
      </section>

      {/* Moderated Open Discussions */}
      <DiscussionsSection />
    </motion.div>
  );
}
