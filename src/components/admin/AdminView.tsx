import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  Archive,
  Award,
  CheckCircle2,
  EyeOff,
  RotateCcw,
  Save,
  ShieldAlert,
  UserCheck,
  UserX,
} from 'lucide-react';
import { useVibe } from '../../context/VibeContext';
import { useCanHover } from '../../hooks/useCanHover';
import {
  canModerate,
  formatRelativeTime,
  getAgeGroup,
  RANK_TIER_ORDER,
  type RankThresholdsMap,
  type RankTier,
  validateRankThresholds,
  VIBE_RANK_METADATA,
} from '../../logic/vibeRules';
import { SPRING_ORGANIC, SPRING_SNAPPY } from '../ui/MotionPrimitives';
import { getTierColors, RankTierInsignia } from '../ui/VibeurBadge';

type AdminTab = 'overview' | 'reports' | 'users' | 'content' | 'ranks' | 'logs';

export function AdminView() {
  const {
    currentUser,
    state: {
      profiles,
      communities,
      quests,
      posts,
      discussions,
      polls,
      comments,
      reports,
      moderationLogs,
    },
    locale,
    t,
    localize,
    switchDemoProfile,
    resolveReportHide,
    dismissReport,
    toggleUserSuspension,
    restoreContent,
    toggleArchiveQuest,
    rankThresholds,
    saveAdminRankThresholds,
    resetAdminRankThresholds,
  } = useVibe();

  const canHover = useCanHover();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [draftThresholds, setDraftThresholds] = useState<Record<RankTier, string>>(() => ({
    bronze: String(rankThresholds.bronze),
    silver: String(rankThresholds.silver),
    gold: String(rankThresholds.gold),
    platinum: String(rankThresholds.platinum),
    diamond: String(rankThresholds.diamond),
    master: String(rankThresholds.master),
    vibeur: String(rankThresholds.vibeur),
  }));
  const [ranksSaving, setRanksSaving] = useState(false);
  const [ranksError, setRanksError] = useState<string | null>(null);

  useEffect(() => {
    setDraftThresholds({
      bronze: String(rankThresholds.bronze),
      silver: String(rankThresholds.silver),
      gold: String(rankThresholds.gold),
      platinum: String(rankThresholds.platinum),
      diamond: String(rankThresholds.diamond),
      master: String(rankThresholds.master),
      vibeur: String(rankThresholds.vibeur),
    });
  }, [rankThresholds]);

  const pendingReports = useMemo(
    () => reports.filter((r) => r.status === 'pending'),
    [reports]
  );

  const hiddenPosts = useMemo(() => posts.filter((p) => p.status !== 'active'), [posts]);
  const hiddenDiscussions = useMemo(
    () => discussions.filter((d) => d.status !== 'active'),
    [discussions]
  );
  const hiddenPolls = useMemo(() => polls.filter((p) => p.status !== 'active'), [polls]);
  const deletedComments = useMemo(
    () => comments.filter((c) => c.status !== 'active'),
    [comments]
  );

  const totalVotes = useMemo(
    () =>
      polls.reduce(
        (sum, poll) =>
          sum +
          (typeof poll.totalParticipants === 'number'
            ? poll.totalParticipants
            : poll.options.reduce((s, opt) => s + opt.votes, 0)),
        0
      ),
    [polls]
  );

  if (currentUser.role !== 'admin' && currentUser.role !== 'moderator') {
    return (
      <div className="vibe-card rounded-2xl p-8 text-center space-y-4">
        <ShieldAlert className="w-10 h-10 text-[#C81E4B] dark:text-[#FF7A96] mx-auto" aria-hidden="true" />
        <div className="space-y-1.5 max-w-md mx-auto">
          <h1 className="font-display text-xl font-bold">{t.admin.accessDeniedTitle}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {t.admin.accessDeniedDesc}
          </p>
        </div>
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          transition={SPRING_SNAPPY}
          onClick={() => switchDemoProfile('user_sora')}
          className="min-h-[44px] min-w-[44px] px-5 py-2.5 rounded-xl bg-[#7657F6] hover:bg-[#6545EB] text-white text-sm font-semibold cursor-pointer transition-[color,background-color,border-color,transform] duration-100 touch-manipulation active:scale-95"
        >
          {t.admin.switchToAdmin}
        </motion.button>
      </div>
    );
  }

  const tabs: { id: AdminTab; label: string }[] = [
    { id: 'overview', label: t.admin.tabs.overview },
    { id: 'reports', label: `${t.admin.tabs.reports} (${pendingReports.length})` },
    { id: 'users', label: t.admin.tabs.users },
    { id: 'content', label: t.admin.tabs.content },
    { id: 'ranks', label: t.admin.tabs.ranks },
    { id: 'logs', label: t.admin.tabs.logs },
  ];

  const resolveThresholdError = (errorKey?: string, tier?: RankTier): string => {
    const tierMeta = tier ? VIBE_RANK_METADATA.find((m) => m.tier === tier) : undefined;
    const tierPrefix = tierMeta ? `${localize(tierMeta.label)} : ` : '';
    switch (errorKey) {
      case 'bronzeMustBeZero':
        return t.admin.ranksConfig.errBronzeZero;
      case 'thresholdsMustAscend':
        return `${tierPrefix}${t.admin.ranksConfig.errMustAscend}`;
      case 'thresholdTooHigh':
        return `${tierPrefix}${t.admin.ranksConfig.errTooHigh}`;
      case 'invalidThresholdNumber':
        return `${tierPrefix}${t.admin.ranksConfig.errInvalidNumber}`;
      default:
        return t.admin.ranksConfig.saveError;
    }
  };

  const handleSaveThresholds = async (e: React.FormEvent) => {
    e.preventDefault();
    setRanksError(null);
    const parsed = {} as RankThresholdsMap;
    for (const tier of RANK_TIER_ORDER) {
      const rawVal = draftThresholds[tier]?.trim() ?? '';
      const num = rawVal === '' ? NaN : Number(rawVal);
      if (!Number.isFinite(num) || !Number.isInteger(num) || num < 0) {
        setRanksError(resolveThresholdError('invalidThresholdNumber', tier));
        return;
      }
      parsed[tier] = num;
    }
    const validation = validateRankThresholds(parsed);
    if (!validation.ok) {
      setRanksError(resolveThresholdError(validation.errorKey, validation.tier));
      return;
    }

    setRanksSaving(true);
    const res = await saveAdminRankThresholds(validation.thresholds);
    setRanksSaving(false);
    if (!res.ok) {
      setRanksError(
        res.errorKey ? resolveThresholdError(res.errorKey, res.tier) : res.error || t.admin.ranksConfig.saveError
      );
    }
  };

  const handleResetThresholds = async () => {
    setRanksError(null);
    setRanksSaving(true);
    const res = await resetAdminRankThresholds();
    setRanksSaving(false);
    if (!res.ok) {
      setRanksError(res.error || t.admin.ranksConfig.saveError);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight">
          {t.admin.title}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">{t.admin.subtitle}</p>
        <p className="text-xs text-[#0D7366] dark:text-[#20C9B5] font-medium">
          {t.admin.demoWarning}
        </p>
      </div>

      {/* Admin Sub-Navigation */}
      <div
        role="tablist"
        aria-label={t.admin.sectionsAriaLabel}
        className="vibe-card flex items-center gap-1.5 p-1 rounded-xl overflow-x-auto flex-nowrap scrollbar-none"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={active}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative min-h-[44px] min-w-[44px] shrink-0 px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-[color,background-color,border-color,transform] duration-100 touch-manipulation active:scale-95 ${
                active
                  ? 'text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#17152B] dark:hover:text-white'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="admin-tab-pill"
                  transition={SPRING_SNAPPY}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-lg bg-[#7657F6]"
                />
              )}
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

        {/* Overview KPIs */}
        {activeTab === 'overview' && (
          <motion.div
            key="overview"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SPRING_ORGANIC}
            className="space-y-6"
          >
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 sm:gap-4">
              <motion.div
                whileHover={canHover ? { y: -2 } : undefined}
                transition={SPRING_SNAPPY}
                className="vibe-card rounded-2xl p-4 space-y-1"
              >
                <span className="text-xs text-slate-500 dark:text-slate-400">{t.admin.kpiUsers}</span>
                <p className="font-display text-2xl font-bold tabular-nums">{profiles.length}</p>
              </motion.div>
              <motion.div
                whileHover={canHover ? { y: -2 } : undefined}
                transition={SPRING_SNAPPY}
                className="vibe-card rounded-2xl p-4 space-y-1"
              >
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {t.admin.kpiPendingReports}
                </span>
                <p className="font-display text-2xl font-bold tabular-nums text-[#C81E4B] dark:text-[#FF7A96]">
                  {pendingReports.length}
                </p>
              </motion.div>
              <motion.div
                whileHover={canHover ? { y: -2 } : undefined}
                transition={SPRING_SNAPPY}
                className="vibe-card rounded-2xl p-4 space-y-1"
              >
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {t.admin.kpiQuestsActive}
                </span>
                <p className="font-display text-2xl font-bold tabular-nums text-[#0D7366] dark:text-[#20C9B5]">
                  {quests.filter((q) => !q.isArchived).length}
                </p>
              </motion.div>
              <motion.div
                whileHover={canHover ? { y: -2 } : undefined}
                transition={SPRING_SNAPPY}
                className="vibe-card rounded-2xl p-4 space-y-1"
              >
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {t.admin.kpiPollsVotes}
                </span>
                <p className="font-display text-2xl font-bold tabular-nums">{totalVotes}</p>
              </motion.div>
            </div>

            <section className="vibe-card rounded-2xl p-5 space-y-3">
              <h2 className="font-display text-base font-semibold">{t.admin.communitiesManage}</h2>
              <div className="divide-y divide-black/6 dark:divide-white/8">
                {communities.map((c) => (
                  <div key={c.id} className="py-2.5 flex items-center justify-between gap-4 text-sm">
                    <div>
                      <p className="font-medium">{localize(c.name)}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        /{c.slug} · {c.memberCount} {t.vibe.members}
                      </p>
                    </div>
                    <span className="text-xs text-[#0D7366] dark:text-[#20C9B5] font-medium">
                      {c.isMinorSafe
                        ? t.admin.communitySafety.minorSafe
                        : t.admin.communitySafety.adultOnly}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </motion.div>
        )}

        {/* Reports Queue */}
        {activeTab === 'reports' && (
          <motion.section
            key="reports"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SPRING_ORGANIC}
            className="vibe-card rounded-2xl p-5 space-y-4"
          >
            <h2 className="font-display text-base font-semibold">{t.admin.pendingReportsTitle}</h2>
            {pendingReports.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {t.admin.noPendingReports}
              </p>
            ) : (
              <div className="divide-y divide-black/6 dark:divide-white/8">
                {pendingReports.map((rep) => (
                  <div
                    key={rep.id}
                    className="py-4 first:pt-1 last:pb-1 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-[#C81E4B] dark:text-[#FF7A96]">
                        {t.admin.targetTypes[rep.targetType]} · {t.modals.reportReasons[rep.reason]}
                      </span>
                      <span>{formatRelativeTime(rep.createdAt, locale)}</span>
                    </div>
                    <p className="text-sm font-medium">“{rep.targetExcerpt}”</p>
                    {rep.details && (
                      <p className="text-xs text-slate-600 dark:text-slate-300">{rep.details}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        transition={SPRING_SNAPPY}
                        onClick={() => resolveReportHide(rep.id)}
                        className="min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-xl bg-[#C9214D] hover:bg-[#B01B42] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-[color,background-color,border-color,transform] duration-100 touch-manipulation active:scale-95"
                      >
                        <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.admin.hideContent}</span>
                      </motion.button>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        transition={SPRING_SNAPPY}
                        onClick={() => dismissReport(rep.id)}
                        className="min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-xl border border-black/10 dark:border-white/15 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation active:scale-95 transition-transform duration-100"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.admin.dismissReport}</span>
                      </motion.button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.section>
        )}

        {/* Users Management */}
        {activeTab === 'users' && (
          <motion.section
            key="users"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SPRING_ORGANIC}
            className="vibe-card rounded-2xl p-5 space-y-3"
          >
            <div className="divide-y divide-black/6 dark:divide-white/8">
              {profiles.map((user) => {
                const { age, ageGroup } = getAgeGroup(user.birthDate);
                return (
                  <div key={user.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold">
                        {user.displayName}{' '}
                        <span className="font-normal text-slate-500 dark:text-slate-400">
                          @{user.username}
                        </span>
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {age} {t.common.yearsOld} ({ageGroup}) · {t.controls.roles[user.role]} ·{' '}
                        {user.xp} XP{user.isSuspended ? ` · ${t.admin.suspendedBadge}` : ''}
                      </p>
                    </div>
                    {canModerate(
                      currentUser,
                      user.isSuspended ? 'unsuspend_user' : 'suspend_user',
                      user
                    ) && (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        transition={SPRING_SNAPPY}
                        onClick={() => toggleUserSuspension(user.id)}
                        className={`min-h-[44px] min-w-[44px] px-3.5 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation active:scale-95 transition-transform duration-100 ${
                          user.isSuspended
                            ? 'bg-[#20C9B5]/15 text-[#0D7366] dark:text-[#20C9B5]'
                            : 'bg-[#FF6688]/15 text-[#C81E4B] dark:text-[#FF7A96]'
                        }`}
                      >
                        {user.isSuspended ? (
                          <>
                            <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{t.admin.unsuspendUser}</span>
                          </>
                        ) : (
                          <>
                            <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{t.admin.suspendUser}</span>
                          </>
                        )}
                      </motion.button>
                    )}
                  </div>
                );
              })}
            </div>
          </motion.section>
        )}

        {/* Content & Quests Management */}
        {activeTab === 'content' && (
          <motion.div
            key="content"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SPRING_ORGANIC}
            className="space-y-4"
          >
            <section className="vibe-card rounded-2xl p-5 space-y-3">
              <h2 className="font-display text-base font-semibold">{t.admin.questsManage}</h2>
              <div className="divide-y divide-black/6 dark:divide-white/8">
                {quests.map((q) => (
                  <div key={q.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{localize(q.title)}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {t.sidequest.filters[q.scope]} · +{q.xpReward} XP ·{' '}
                        {q.isArchived ? t.admin.statusArchived : t.admin.statusActive}
                      </p>
                    </div>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      transition={SPRING_SNAPPY}
                      onClick={() => toggleArchiveQuest(q.id)}
                      className="min-h-[44px] min-w-[44px] px-3.5 rounded-xl border border-black/10 dark:border-white/15 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 touch-manipulation active:scale-95 transition-transform duration-100"
                    >
                      <Archive className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{q.isArchived ? t.admin.restoreContent : t.admin.archiveQuest}</span>
                    </motion.button>
                  </div>
                ))}
              </div>
            </section>

            <section className="vibe-card rounded-2xl p-5 space-y-3">
              <h2 className="font-display text-base font-semibold">{t.admin.deletedContentTitle}</h2>
              {hiddenPosts.length === 0 &&
              hiddenDiscussions.length === 0 &&
              hiddenPolls.length === 0 &&
              deletedComments.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {t.admin.noDeletedContent}
                </p>
              ) : (
                <div className="space-y-2">
                  {hiddenPosts.map((p) => (
                    <div
                      key={p.id}
                      className="py-2 flex items-center justify-between gap-3 border-b border-black/6 dark:border-white/8"
                    >
                      <p className="text-xs truncate">{localize(p.content)}</p>
                      <button
                        type="button"
                        onClick={() => restoreContent('post', p.id)}
                        className="min-h-[44px] min-w-[44px] px-3.5 rounded-lg bg-[#20C9B5]/15 text-[#0D7366] dark:text-[#20C9B5] text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer shrink-0 touch-manipulation active:scale-95 transition-transform duration-100"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.admin.restoreContent}</span>
                      </button>
                    </div>
                  ))}
                  {hiddenDiscussions.map((d) => (
                    <div
                      key={d.id}
                      className="py-2 flex items-center justify-between gap-3 border-b border-black/6 dark:border-white/8"
                    >
                      <p className="text-xs truncate">{localize(d.title)}</p>
                      <button
                        type="button"
                        onClick={() => restoreContent('discussion', d.id)}
                        className="min-h-[44px] min-w-[44px] px-3.5 rounded-lg bg-[#20C9B5]/15 text-[#0D7366] dark:text-[#20C9B5] text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer shrink-0 touch-manipulation active:scale-95 transition-transform duration-100"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.admin.restoreContent}</span>
                      </button>
                    </div>
                  ))}
                  {hiddenPolls.map((poll) => (
                    <div
                      key={poll.id}
                      className="py-2 flex items-center justify-between gap-3 border-b border-black/6 dark:border-white/8"
                    >
                      <p className="text-xs truncate">{localize(poll.question)}</p>
                      <button
                        type="button"
                        onClick={() => restoreContent('poll', poll.id)}
                        className="min-h-[44px] min-w-[44px] px-3.5 rounded-lg bg-[#20C9B5]/15 text-[#0D7366] dark:text-[#20C9B5] text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer shrink-0 touch-manipulation active:scale-95 transition-transform duration-100"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.admin.restoreContent}</span>
                      </button>
                    </div>
                  ))}
                  {deletedComments.map((comment) => (
                    <div
                      key={comment.id}
                      className="py-2 flex items-center justify-between gap-3 border-b border-black/6 dark:border-white/8"
                    >
                      <p className="text-xs truncate">{comment.body}</p>
                      <button
                        type="button"
                        onClick={() => restoreContent('comment', comment.id)}
                        className="min-h-[44px] min-w-[44px] px-3.5 rounded-lg bg-[#20C9B5]/15 text-[#0D7366] dark:text-[#20C9B5] text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer shrink-0 touch-manipulation active:scale-95 transition-transform duration-100"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.admin.restoreContent}</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </motion.div>
        )}

        {/* SIDEQUEST Rank Thresholds Configuration */}
        {activeTab === 'ranks' && (
          <motion.section
            key="ranks"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SPRING_ORGANIC}
            className="vibe-card rounded-2xl p-5 sm:p-6 space-y-5 border-2 border-[#14141F]"
          >
            <div className="space-y-1">
              <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
                <Award className="w-5 h-5 text-[#6E44FF]" aria-hidden="true" />
                <span>{t.admin.ranksConfig.title}</span>
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 max-w-2xl">
                {t.admin.ranksConfig.subtitle}
              </p>
            </div>

            {ranksError && (
              <div
                role="alert"
                className="rounded-xl border-2 border-[#C81E4B] bg-[#FFE4EC] dark:bg-[#3A1724] px-3.5 py-2.5 text-xs font-bold text-[#9F1239] dark:text-[#FDA4AF] flex items-center gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{ranksError}</span>
              </div>
            )}

            <form onSubmit={handleSaveThresholds} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {VIBE_RANK_METADATA.map((meta, idx) => {
                  const colors = getTierColors(meta.tier);
                  const isBronze = meta.tier === 'bronze';
                  const nextMeta = VIBE_RANK_METADATA[idx + 1];
                  const currNum = Number(draftThresholds[meta.tier]);
                  const nextNum = nextMeta ? Number(draftThresholds[nextMeta.tier]) : null;
                  const rangeLabel = Number.isInteger(currNum)
                    ? nextNum !== null && Number.isInteger(nextNum) && nextNum > currNum
                      ? `${currNum.toLocaleString()} – ${(nextNum - 1).toLocaleString()} XP`
                      : nextMeta
                      ? `${currNum.toLocaleString()} XP`
                      : `${currNum.toLocaleString()} XP ${t.sidequest.xpThresholdPlus}`
                    : '—';

                  return (
                    <div
                      key={meta.tier}
                      className="rounded-2xl border-2 border-[#14141F]/20 dark:border-white/15 bg-[#FAF7F2] dark:bg-[#141226] p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <RankTierInsignia tier={meta.tier} size="sm" />
                          <div className="min-w-0">
                            <p className="font-display text-sm font-extrabold truncate">
                              {localize(meta.label)}
                            </p>
                            <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                              {t.admin.ranksConfig.rangePreviewLabel} : {rangeLabel}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full border ${colors.bg} ${colors.border} ${colors.text} text-[10px] font-extrabold shrink-0`}
                        >
                          #{meta.index + 1}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor={`rank-threshold-${meta.tier}`}
                          className="block text-[11px] font-bold text-slate-700 dark:text-slate-200"
                        >
                          {t.admin.ranksConfig.minXpLabel}
                        </label>
                        <input
                          id={`rank-threshold-${meta.tier}`}
                          type="number"
                          min={0}
                          max={1000000}
                          step={1}
                          disabled={isBronze || ranksSaving}
                          value={draftThresholds[meta.tier]}
                          onChange={(e) => {
                            setRanksError(null);
                            setDraftThresholds((prev) => ({
                              ...prev,
                              [meta.tier]: e.target.value,
                            }));
                          }}
                          className="w-full min-h-[44px] px-3 rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-white dark:bg-[#1C1A32] font-mono text-sm font-bold tabular-nums text-[#14141F] dark:text-white disabled:opacity-60"
                        />
                        {isBronze && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {t.admin.ranksConfig.bronzeLockedHint}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  disabled={ranksSaving}
                  onClick={handleResetThresholds}
                  className="min-h-[44px] px-4 py-2 rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-white dark:bg-[#1C1A32] hover:bg-slate-100 dark:hover:bg-white/10 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.admin.ranksConfig.resetBtn}</span>
                </button>

                <button
                  type="submit"
                  disabled={ranksSaving}
                  className="vibe-btn-brutal min-h-[44px] px-5 py-2 rounded-xl bg-[#57E6B1] hover:bg-[#41d89f] text-[#14141F] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {ranksSaving ? t.admin.ranksConfig.savingBtn : t.admin.ranksConfig.saveBtn}
                  </span>
                </button>
              </div>
            </form>
          </motion.section>
        )}

        {/* Moderation Audit Log */}
        {activeTab === 'logs' && (
          <motion.section
            key="logs"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SPRING_ORGANIC}
            className="vibe-card rounded-2xl p-5 space-y-3"
          >
            <h2 className="font-display text-base font-semibold">{t.admin.auditLogTitle}</h2>
            <div className="divide-y divide-black/6 dark:divide-white/8">
              {moderationLogs.map((log) => (
                <div key={log.id} className="py-2.5 flex items-center justify-between gap-4 text-xs">
                  <div>
                    <span className="font-mono font-semibold text-[#6241E8] dark:text-[#20C9B5]">
                      {log.action}
                    </span>{' '}
                    <span className="font-medium">{localize(log.targetLabel)}</span>
                    <p className="text-slate-500 dark:text-slate-400">{localize(log.reason)}</p>
                  </div>
                  <span className="text-slate-500 dark:text-slate-400 shrink-0">
                    {formatRelativeTime(log.createdAt, locale)}
                  </span>
                </div>
              ))}
            </div>
          </motion.section>
        )}
    </div>
  );
}
