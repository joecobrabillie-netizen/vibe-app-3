import { useCallback, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Award,
  Building2,
  Crown,
  Medal,
  RefreshCw,
  Trophy,
  Users,
} from 'lucide-react';
import { useVibe } from '../../context/VibeContext';
import { useCanHover } from '../../hooks/useCanHover';
import {
  LEADERBOARD_PERIODS,
  LEADERBOARD_SCOPES,
  type LeaderboardEntry,
  type LeaderboardPeriod,
  type LeaderboardScope,
  type LeaderboardSnapshot,
} from '../../logic/leaderboard';
import { fetchSidequestLeaderboard } from '../../services/leaderboardApi';
import { SafeImage } from '../ui/SafeImage';
import { getTierColors, RankTierInsignia, VibeurBadge } from '../ui/VibeurBadge';
import { SPRING_SNAPPY } from '../ui/MotionPrimitives';

function getPodiumCardClasses(pos: 1 | 2 | 3, isCurrentUser: boolean): string {
  const ring = isCurrentUser ? 'ring-2 ring-[#6E44FF] ring-offset-2 dark:ring-offset-[#17152B]' : '';
  if (pos === 1) {
    return `bg-[#FFF0A6] dark:bg-[#2F2710] border-2 border-[#14141F] dark:border-[#FDE68A]/55 shadow-[4px_4px_0_#14141F] dark:shadow-[4px_4px_0_rgba(0,0,0,0.65)] ${ring}`;
  }
  if (pos === 2) {
    return `bg-[#E8EEF7] dark:bg-[#1E2433] border-2 border-[#14141F] dark:border-[#94A3B8]/55 shadow-[3px_3px_0_#14141F] dark:shadow-[3px_3px_0_rgba(0,0,0,0.65)] ${ring}`;
  }
  return `bg-[#FFD6B8] dark:bg-[#312119] border-2 border-[#14141F] dark:border-[#FDBA74]/55 shadow-[3px_3px_0_#14141F] dark:shadow-[3px_3px_0_rgba(0,0,0,0.65)] ${ring}`;
}

function getPodiumBadgeClasses(pos: 1 | 2 | 3): string {
  if (pos === 1) {
    return 'bg-[#FFD659] text-[#14141F] border-[#14141F]';
  }
  if (pos === 2) {
    return 'bg-white text-[#14141F] border-[#14141F]';
  }
  return 'bg-[#FFB4A2] text-[#14141F] border-[#14141F]';
}

function getDesktopPodiumOrderClass(pos: 1 | 2 | 3, totalTopCount: number): string {
  if (totalTopCount < 3) return '';
  if (pos === 1) return 'order-1 md:order-2 lg:order-1 xl:order-2 md:-translate-y-1.5 lg:translate-y-0 xl:-translate-y-1.5';
  if (pos === 2) return 'order-2 md:order-1 lg:order-2 xl:order-1';
  return 'order-3';
}

export function SidequestLeaderboardSection() {
  const {
    currentUser,
    firebaseUser,
    isCloudConnected,
    authStatus,
    locale,
    t,
    xpHistory,
    leaderboardRefreshKey,
  } = useVibe();

  const canHover = useCanHover();
  const [scope, setScope] = useState<LeaderboardScope>(
    authStatus === 'guest' ? 'global' : 'friends'
  );
  const [period, setPeriod] = useState<LeaderboardPeriod>('week');
  const [selectedCommunityId, setSelectedCommunityId] = useState<string>('all');
  const [snapshot, setSnapshot] = useState<LeaderboardSnapshot | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [hasError, setHasError] = useState<boolean>(false);

  const isGuest = authStatus === 'guest';
  const activeFirebaseUser = !isGuest && isCloudConnected && firebaseUser ? firebaseUser : null;
  const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : currentUser.id;

  useEffect(() => {
    if (isGuest && scope !== 'global') {
      setScope('global');
    }
  }, [isGuest, scope]);

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    setHasError(false);
    const data = await fetchSidequestLeaderboard({
      firebaseUser: activeFirebaseUser,
      profileId: activeProfileId,
      isGuest,
      scope,
      period,
      communityId: scope === 'community' ? selectedCommunityId : null,
    });
    if (!data) {
      setHasError(true);
      setLoading(false);
      return;
    }
    setSnapshot(data);
    if (
      scope === 'community' &&
      selectedCommunityId !== 'all' &&
      !data.availableCommunities.some((c) => c.id === selectedCommunityId)
    ) {
      setSelectedCommunityId('all');
    }
    setLoading(false);
  }, [
    activeFirebaseUser,
    activeProfileId,
    isGuest,
    scope,
    period,
    selectedCommunityId,
  ]);

  useEffect(() => {
    void loadLeaderboard();
  }, [loadLeaderboard, leaderboardRefreshKey, xpHistory.length, currentUser.xp]);

  const lb = t.sidequest.leaderboard;
  const entries = snapshot?.entries ?? [];
  const topThree = entries.slice(0, 3);
  const restEntries = entries.slice(3);
  const currentEntry = snapshot?.currentUserEntry ?? null;
  const isPeriodic = period !== 'all';
  const numLocale = locale === 'fr' ? 'fr-FR' : 'en-US';

  const getRankLabel = (entry: LeaderboardEntry) =>
    locale === 'fr' ? entry.rankInfo.labelFr : entry.rankInfo.labelEn;

  const getPodiumLabel = (pos: 1 | 2 | 3) =>
    pos === 1 ? lb.podiumFirst : pos === 2 ? lb.podiumSecond : lb.podiumThird;

  const scopeMeta: Record<LeaderboardScope, { label: string; icon: typeof Users }> = {
    friends: { label: lb.scopes.friends, icon: Users },
    community: { label: lb.scopes.community, icon: Building2 },
    global: { label: lb.scopes.global, icon: Trophy },
  };

  return (
    <section
      aria-labelledby="sidequest-leaderboard-heading"
      data-testid="sidequest-leaderboard"
      className="vibe-card scroll-mt-24 rounded-2xl p-4 sm:p-6 space-y-5"
    >
      {/* Header + Scope Tabs */}
      <div className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <Trophy className="w-5 h-5 text-[#6E44FF] dark:text-[#57E6B1]" aria-hidden="true" />
              <h2
                id="sidequest-leaderboard-heading"
                className="font-display text-lg sm:text-xl font-extrabold tracking-tight"
              >
                {lb.title}
              </h2>
              {snapshot && !loading && (
                <span className="px-2.5 py-0.5 rounded-full border-2 border-[#14141F] bg-[#FFF0A6] text-[#14141F] font-mono text-xs font-extrabold tabular-nums">
                  {snapshot.totalParticipants.toLocaleString(numLocale)} {lb.participantsSuffix}
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              {lb.subtitle}
            </p>
          </div>
        </div>

        {/* 3 Leaderboard Scopes */}
        <div
          role="tablist"
          aria-label={lb.scopesAriaLabel}
          className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl border-2 border-[#14141F] dark:border-white/20 bg-[#FAF7F2] dark:bg-[#16142B] w-full sm:w-fit"
        >
          {LEADERBOARD_SCOPES.map((scopeId) => {
            const active = scope === scopeId;
            const Icon = scopeMeta[scopeId].icon;
            return (
              <button
                key={scopeId}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`leaderboard-scope-${scopeId}`}
                onClick={() => setScope(scopeId)}
                className={`relative min-h-[44px] md:min-h-[40px] flex-1 sm:flex-initial justify-center px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors touch-manipulation ${
                  active
                    ? 'text-white'
                    : 'text-[#14141F]/80 dark:text-slate-300 hover:text-[#14141F] dark:hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="sidequest-leaderboard-scope-pill"
                    transition={SPRING_SNAPPY}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-lg bg-[#6E44FF] border border-[#14141F]"
                  />
                )}
                <Icon className="w-3.5 h-3.5 relative z-10 shrink-0" aria-hidden="true" />
                <span className="relative z-10">{scopeMeta[scopeId].label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Period Filters + Optional Community Sub-Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1 border-t border-black/10 dark:border-white/10">
        <div
          role="group"
          aria-label={lb.periodsAriaLabel}
          className="flex items-center gap-1.5 flex-wrap"
        >
          {LEADERBOARD_PERIODS.map((periodId) => {
            const active = period === periodId;
            return (
              <button
                key={periodId}
                type="button"
                aria-pressed={active}
                data-testid={`leaderboard-period-${periodId}`}
                onClick={() => setPeriod(periodId)}
                className={`min-h-[44px] md:min-h-[38px] px-3 py-1.5 rounded-xl border-2 text-xs font-extrabold whitespace-nowrap cursor-pointer transition-[transform,background-color,box-shadow] duration-100 touch-manipulation active:scale-95 ${
                  active
                    ? 'bg-[#57E6B1] text-[#14141F] border-[#14141F] shadow-[2px_2px_0_#14141F]'
                    : 'bg-white dark:bg-[#19162E] text-slate-700 dark:text-slate-200 border-[#14141F]/25 dark:border-white/20 hover:border-[#14141F] dark:hover:border-white/50'
                }`}
              >
                {lb.periods[periodId]}
              </button>
            );
          })}
        </div>

        <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
          {isPeriodic ? lb.periodRuleHint : lb.allTimeRuleHint}
        </p>
      </div>

      {/* Community Selector when viewing "Ma communauté" */}
      {scope === 'community' && !isGuest && snapshot && snapshot.availableCommunities.length > 0 && (
        <div
          role="group"
          aria-label={lb.communityFilterAriaLabel}
          className="flex items-center gap-2 flex-wrap"
        >
          <button
            type="button"
            aria-pressed={selectedCommunityId === 'all'}
            onClick={() => setSelectedCommunityId('all')}
            className={`min-h-[44px] md:min-h-[36px] px-3 py-1 rounded-xl border-2 text-xs font-bold cursor-pointer transition-colors touch-manipulation ${
              selectedCommunityId === 'all'
                ? 'bg-[#DCD0FF] text-[#14141F] border-[#14141F] shadow-[2px_2px_0_#14141F]'
                : 'bg-[#FAF7F2] dark:bg-[#19162E] text-slate-700 dark:text-slate-200 border-[#14141F]/20 dark:border-white/20'
            }`}
          >
            {lb.allMyCommunities}
          </button>
          {snapshot.availableCommunities.map((comm) => {
            const active = selectedCommunityId === comm.id;
            return (
              <button
                key={comm.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedCommunityId(comm.id)}
                className={`min-h-[44px] md:min-h-[36px] px-3 py-1 rounded-xl border-2 text-xs font-bold cursor-pointer transition-colors touch-manipulation ${
                  active
                    ? 'bg-[#DCD0FF] text-[#14141F] border-[#14141F] shadow-[2px_2px_0_#14141F]'
                    : 'bg-[#FAF7F2] dark:bg-[#19162E] text-slate-700 dark:text-slate-200 border-[#14141F]/20 dark:border-white/20'
                }`}
              >
                {locale === 'fr' ? comm.nameFr : comm.nameEn}
              </button>
            );
          })}
        </div>
      )}

      {/* Personal Rank Summary Strip */}
      {!isGuest && !loading && !hasError && snapshot && entries.length > 0 && (
        <div
          data-testid="leaderboard-current-user-summary"
          className="rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-[#F4F0FF] dark:bg-[#221D42] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
        >
          {currentEntry ? (
            <>
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="px-2.5 py-0.5 rounded-lg border-2 border-[#14141F] bg-[#6E44FF] text-white font-mono text-xs font-extrabold tabular-nums">
                  #{currentEntry.rank}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[#14141F] dark:text-white truncate">
                    {lb.yourPositionTitle} · {currentEntry.displayName} (@{currentEntry.username})
                  </p>
                  <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {getRankLabel(currentEntry)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="px-2.5 py-1 rounded-lg border-2 border-[#14141F] bg-[#57E6B1] text-[#14141F] font-mono text-xs font-extrabold tabular-nums">
                  +{currentEntry.periodXp.toLocaleString(numLocale)} XP
                </span>
                {isPeriodic && (
                  <span className="text-[11px] font-mono font-bold tabular-nums text-slate-600 dark:text-slate-300">
                    ({lb.totalXpPrefix} {currentEntry.totalXp.toLocaleString(numLocale)} XP)
                  </span>
                )}
              </div>
            </>
          ) : (
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              {lb.yourPositionNotRanked}
            </p>
          )}
        </div>
      )}

      {/* States: Loading / Error / Guest Restricted / Empty / Podium + Ranked List */}
      {loading ? (
        <div className="py-10 text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border-2 border-[#14141F]/25 bg-[#FAF7F2] dark:bg-[#16142B] text-xs font-bold text-slate-600 dark:text-slate-300">
            <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
            <span>{lb.loadingLabel}</span>
          </div>
        </div>
      ) : hasError ? (
        <div className="rounded-xl border-2 border-[#DF5763] bg-[#FFF1F2] dark:bg-[#3A1624] p-5 text-center space-y-3">
          <p className="text-xs sm:text-sm font-bold text-[#9F1239] dark:text-[#FDA4AF]">
            {lb.errorLoad}
          </p>
          <button
            type="button"
            onClick={() => void loadLeaderboard()}
            className="vibe-btn-brutal min-h-[44px] px-4 py-1.5 rounded-xl bg-white text-[#14141F] text-xs font-extrabold cursor-pointer touch-manipulation"
          >
            {lb.retryBtn}
          </button>
        </div>
      ) : isGuest && scope !== 'global' ? (
        <div className="rounded-xl border-2 border-[#14141F]/25 dark:border-white/20 bg-[#FAF7F2] dark:bg-[#16142B] p-6 text-center space-y-1.5">
          <p className="font-display font-bold text-sm sm:text-base">{lb.guestPrivateTitle}</p>
          <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md mx-auto">
            {lb.guestPrivateDesc}
          </p>
        </div>
      ) : entries.length === 0 ? (
        <div className="rounded-xl border-2 border-[#14141F]/25 dark:border-white/20 bg-[#FAF7F2] dark:bg-[#16142B] p-6 text-center space-y-1.5">
          <p className="font-display font-bold text-sm sm:text-base">
            {scope === 'friends'
              ? lb.emptyFriendsTitle
              : scope === 'community'
                ? lb.emptyCommunityTitle
                : lb.emptyGlobalTitle}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md mx-auto">
            {scope === 'friends'
              ? lb.emptyFriendsDesc
              : scope === 'community'
                ? lb.emptyCommunityDesc
                : lb.emptyGlobalDesc}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Top-3 Podium Highlight */}
          <div
            data-testid="leaderboard-podium"
            className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3 gap-3 items-stretch pt-1"
          >
            {topThree.map((entry) => {
              const pos = (entry.podiumPosition ?? 1) as 1 | 2 | 3;
              const tierColors = getTierColors(entry.rankInfo.tier);
              const rankLabel = getRankLabel(entry);

              return (
                <motion.article
                  key={entry.uid}
                  data-testid={`leaderboard-entry-${entry.rank}`}
                  whileHover={canHover ? { y: -2 } : undefined}
                  transition={SPRING_SNAPPY}
                  className={`rounded-2xl p-4 flex flex-col justify-between gap-3 ${getPodiumCardClasses(
                    pos,
                    entry.isCurrentUser
                  )} ${getDesktopPodiumOrderClass(pos, topThree.length)}`}
                >
                  {/* Position Medal + Podium Badge */}
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border-2 text-xs font-extrabold tabular-nums ${getPodiumBadgeClasses(
                        pos
                      )}`}
                    >
                      {pos === 1 ? (
                        <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Medal className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>
                        #{entry.rank} · {getPodiumLabel(pos)}
                      </span>
                    </span>

                    <div className="flex items-center gap-1">
                      {entry.isCurrentUser && (
                        <span className="px-2 py-0.5 rounded-full border border-[#14141F] bg-[#6E44FF] text-white text-[10px] font-extrabold">
                          {lb.youBadge}
                        </span>
                      )}
                      {entry.isFriend && (
                        <span className="px-2 py-0.5 rounded-full border border-[#14141F] bg-white text-[#14141F] text-[10px] font-extrabold">
                          {lb.friendBadge}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Avatar + Pseudonyme */}
                  <div className="flex items-center gap-3 min-w-0">
                    <SafeImage
                      src={entry.avatarUrl}
                      alt={entry.displayName}
                      className="w-12 h-12 rounded-full object-cover border-2 border-[#14141F] bg-white shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1 min-w-0">
                        <p className="font-display font-extrabold text-base text-[#14141F] dark:text-white truncate">
                          {entry.displayName}
                        </p>
                        <VibeurBadge
                          certified={entry.rankInfo.isCertified}
                          size="sm"
                          ariaLabel={t.sidequest.vibeurBadgeAria}
                        />
                      </div>
                      <p className="text-xs font-mono font-bold text-[#14141F]/70 dark:text-slate-300 truncate">
                        @{entry.username}
                      </p>
                    </div>
                  </div>

                  {/* Rank + Period XP */}
                  <div className="pt-2.5 border-t border-[#14141F]/15 dark:border-white/15 flex items-center justify-between gap-2 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border ${tierColors.bg} ${tierColors.border} ${tierColors.text} text-[11px] font-extrabold`}
                    >
                      <RankTierInsignia tier={entry.rankInfo.tier} size="sm" />
                      <span>{rankLabel}</span>
                    </span>

                    <div className="text-right ml-auto">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-xl border-2 border-[#14141F] bg-[#57E6B1] text-[#14141F] font-mono text-xs font-extrabold tabular-nums shadow-[2px_2px_0_#14141F]">
                        +{entry.periodXp.toLocaleString(numLocale)} XP
                      </span>
                      {isPeriodic && (
                        <p className="text-[10px] font-mono font-bold tabular-nums text-[#14141F]/70 dark:text-slate-300 mt-1">
                          {lb.totalXpPrefix} {entry.totalXp.toLocaleString(numLocale)} XP
                        </p>
                      )}
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>

          {/* Remaining Ranked Entries (#4+) */}
          {restEntries.length > 0 && (
            <div className="rounded-2xl border-2 border-[#14141F] dark:border-white/20 overflow-hidden bg-white dark:bg-[#19162E]">
              {/* Tablet / Small-Desktop Compact Column Header */}
              <div className="hidden md:grid xl:hidden md:grid-cols-[56px_minmax(0,1fr)_132px] items-center gap-3 px-4 py-2.5 bg-[#FAF7F2] dark:bg-[#131126] border-b-2 border-[#14141F] dark:border-white/15 text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                <span>{lb.colPosition}</span>
                <span>{lb.colMember}</span>
                <span className="text-right">
                  {isPeriodic ? lb.colPeriodXp : lb.colAllTimeXp}
                </span>
              </div>

              {/* Wide Desktop 4-Column Header */}
              <div className="hidden xl:grid xl:grid-cols-[64px_minmax(0,1fr)_175px_145px] items-center gap-3 px-4 py-2.5 bg-[#FAF7F2] dark:bg-[#131126] border-b-2 border-[#14141F] dark:border-white/15 text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                <span>{lb.colPosition}</span>
                <span>{lb.colMember}</span>
                <span>{lb.colRank}</span>
                <span className="text-right">
                  {isPeriodic ? lb.colPeriodXp : lb.colAllTimeXp}
                </span>
              </div>

              <div className="divide-y divide-[#14141F]/12 dark:divide-white/10">
                {restEntries.map((entry) => {
                  const tierColors = getTierColors(entry.rankInfo.tier);
                  const rankLabel = getRankLabel(entry);

                  return (
                    <div
                      key={entry.uid}
                      data-testid={`leaderboard-entry-${entry.rank}`}
                      className={`px-3.5 sm:px-4 py-3 grid grid-cols-[auto_minmax(0,1fr)_auto] md:grid-cols-[56px_minmax(0,1fr)_132px] xl:grid-cols-[64px_minmax(0,1fr)_175px_145px] items-center gap-2.5 sm:gap-3 transition-colors ${
                        entry.isCurrentUser
                          ? 'bg-[#F4F0FF] dark:bg-[#241E46]'
                          : 'hover:bg-[#FAF7F2]/80 dark:hover:bg-[#201C3B]'
                      }`}
                    >
                      {/* Position */}
                      <span className="inline-flex items-center justify-center min-w-[40px] h-9 px-2 rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-[#FAF7F2] dark:bg-[#131126] font-mono text-xs font-extrabold tabular-nums">
                        #{entry.rank}
                      </span>

                      {/* Avatar + Pseudonyme (+ compact Rank subline below xl) */}
                      <div className="flex items-center gap-2.5 min-w-0">
                        <SafeImage
                          src={entry.avatarUrl}
                          alt={entry.displayName}
                          className="w-10 h-10 rounded-full object-cover border-2 border-[#14141F] bg-white shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-display font-extrabold text-sm text-[#14141F] dark:text-white truncate">
                              {entry.displayName}
                            </span>
                            <VibeurBadge
                              certified={entry.rankInfo.isCertified}
                              size="sm"
                              ariaLabel={t.sidequest.vibeurBadgeAria}
                            />
                            {entry.isCurrentUser && (
                              <span className="px-2 py-0.5 rounded-full border border-[#14141F] bg-[#6E44FF] text-white text-[10px] font-extrabold">
                                {lb.youBadge}
                              </span>
                            )}
                            {entry.isFriend && (
                              <span className="px-2 py-0.5 rounded-full border border-[#14141F]/30 bg-[#FFF0A6] text-[#14141F] text-[10px] font-extrabold">
                                {lb.friendBadge}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] font-mono text-slate-600 dark:text-slate-300 truncate">
                            @{entry.username}
                          </p>
                          <div className="xl:hidden mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold bg-[#FAF7F2] dark:bg-[#131126] border-[#14141F]/20 dark:border-white/20">
                            <Award className="w-3 h-3 text-[#6E44FF] dark:text-[#57E6B1]" aria-hidden="true" />
                            <span>{rankLabel}</span>
                          </div>
                        </div>
                      </div>

                      {/* Wide Desktop Rank Column */}
                      <div className="hidden xl:flex items-center">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border ${tierColors.bg} ${tierColors.border} ${tierColors.text} text-xs font-extrabold`}
                        >
                          <RankTierInsignia tier={entry.rankInfo.tier} size="sm" />
                          <span className="truncate">{rankLabel}</span>
                        </span>
                      </div>

                      {/* Period XP */}
                      <div className="text-right shrink-0">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-xl border-2 border-[#14141F] bg-[#57E6B1]/90 text-[#14141F] font-mono text-xs font-extrabold tabular-nums">
                          +{entry.periodXp.toLocaleString(numLocale)} XP
                        </span>
                        {isPeriodic && (
                          <p className="text-[10px] font-mono font-semibold tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                            {lb.totalXpPrefix} {entry.totalXp.toLocaleString(numLocale)}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
