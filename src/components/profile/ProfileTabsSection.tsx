import { useMemo, useState, type KeyboardEvent } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  ArrowUpRight,
  Compass,
  FileText,
  Flame,
  HeartHandshake,
  LogOut,
  MessageCircle,
  MessageSquarePlus,
  Music2,
  Send,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { useVibe } from '../../context/VibeContext';
import { useCanHover } from '../../hooks/useCanHover';
import {
  buildUserActivityFeed,
  filterUserActivities,
  getUserJoinedCommunities,
  getUserPublications,
  type ProfileSectionTab,
  type UserActivityFilter,
  type UserActivityKind,
} from '../../logic/profileSections';
import { evaluateProgressionBadges } from '../../logic/progression';
import { formatRelativeTime, sanitizeUserText } from '../../logic/vibeRules';
import type { Community, Profile, ReactionKind } from '../../types/vibe';
import { SPRING_SNAPPY } from '../ui/MotionPrimitives';
import { SafeImage } from '../ui/SafeImage';
import { ProfileProgressionSection } from './ProfileProgressionSection';

const TAB_ORDER: ProfileSectionTab[] = ['publications', 'activities', 'badges', 'communities'];

const COMMUNITY_CARD_ACCENTS: Record<
  Community['accentColor'],
  { cardBg: string; chipBg: string }
> = {
  violet: {
    cardBg: 'bg-[#EDE9FE] dark:bg-[#242046]',
    chipBg: 'bg-[#DCD0FF] text-[#14141F] dark:bg-[#352C66] dark:text-[#DDD6FE]',
  },
  coral: {
    cardBg: 'bg-[#FFE8DC] dark:bg-[#3A2220]',
    chipBg: 'bg-[#FFD6E0] text-[#14141F] dark:bg-[#522836] dark:text-[#FFC2D1]',
  },
  mint: {
    cardBg: 'bg-[#E2F7EE] dark:bg-[#192F29]',
    chipBg: 'bg-[#CCF5E4] text-[#14141F] dark:bg-[#1D473B] dark:text-[#A7F3D0]',
  },
};

const ACTIVITY_BADGE_STYLES: Record<UserActivityKind, string> = {
  post: 'bg-[#EDE9FE] text-[#14141F] dark:bg-[#2F2359] dark:text-[#DDD6FE]',
  quest: 'bg-[#FEF3C7] text-[#14141F] dark:bg-[#4A3815] dark:text-[#FDE68A]',
  comment: 'bg-[#E0F2FE] text-[#14141F] dark:bg-[#193552] dark:text-[#BAE6FD]',
  discussion: 'bg-[#FFE4E6] text-[#14141F] dark:bg-[#4C1D2E] dark:text-[#FECDD3]',
};

export interface ProfileTabsSectionProps {
  activeTab: ProfileSectionTab;
  onTabChange: (tab: ProfileSectionTab) => void;
}

export function ProfileTabsSection({ activeTab, onTabChange }: ProfileTabsSectionProps) {
  const {
    currentUser,
    state: { posts, comments, discussions, quests, communities, profiles, interests },
    userReactions,
    completedQuestsCount,
    userPostsCount,
    xpHistory,
    completedQuestsHistory,
    unlockedBadgesMap,
    locale,
    t,
    localize,
    setActivePillar,
    setSelectedCommunityId,
    openCreateFor,
    reactToTarget,
    addComment,
    toggleCommunityMembership,
    rankThresholds,
  } = useVibe();

  const canHover = useCanHover();
  const [activityFilter, setActivityFilter] = useState<UserActivityFilter>('all');
  const [openCommentsFor, setOpenCommentsFor] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [commentErrors, setCommentErrors] = useState<Record<string, string | null>>({});

  const communityMap = useMemo(() => {
    const map = new Map<string, Community>();
    communities.forEach((c) => map.set(c.id, c));
    return map;
  }, [communities]);

  const profileMap = useMemo(() => {
    const map = new Map<string, Profile>();
    profiles.forEach((p) => map.set(p.id, p));
    return map;
  }, [profiles]);

  const userPublications = useMemo(
    () => getUserPublications(posts, currentUser.id),
    [posts, currentUser.id]
  );

  const joinedCommunities = useMemo(
    () => getUserJoinedCommunities(communities, currentUser.joinedCommunityIds),
    [communities, currentUser.joinedCommunityIds]
  );

  const activities = useMemo(
    () =>
      buildUserActivityFeed({
        userId: currentUser.id,
        posts,
        comments,
        discussions,
        quests,
        communities,
        xpHistory,
        completedQuestsHistory,
      }),
    [
      currentUser.id,
      posts,
      comments,
      discussions,
      quests,
      communities,
      xpHistory,
      completedQuestsHistory,
    ]
  );

  const filteredActivities = useMemo(
    () => filterUserActivities(activities, activityFilter),
    [activities, activityFilter]
  );

  const badgeEval = useMemo(
    () =>
      evaluateProgressionBadges(
        {
          xp: currentUser.xp,
          completedQuestsCount,
          postsCount: userPostsCount,
          joinedCommunitiesCount: currentUser.joinedCommunityIds.length,
          rankThresholds,
        },
        unlockedBadgesMap
      ),
    [
      currentUser.xp,
      completedQuestsCount,
      userPostsCount,
      currentUser.joinedCommunityIds.length,
      rankThresholds,
      unlockedBadgesMap,
    ]
  );

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onTabChange(TAB_ORDER[(currentIndex + 1) % TAB_ORDER.length]);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onTabChange(TAB_ORDER[(currentIndex - 1 + TAB_ORDER.length) % TAB_ORDER.length]);
    } else if (e.key === 'Home') {
      e.preventDefault();
      onTabChange(TAB_ORDER[0]);
    } else if (e.key === 'End') {
      e.preventDefault();
      onTabChange(TAB_ORDER[TAB_ORDER.length - 1]);
    }
  };

  const handleOpenCommunityFeed = (communityId: string) => {
    setSelectedCommunityId(communityId);
    setActivePillar('vibe');
  };

  const handleCommentSubmit = (postId: string) => {
    const draft = (commentDrafts[postId] ?? '').trim();
    if (!draft) return;
    if (!sanitizeUserText(draft).safe) {
      setCommentErrors((prev) => ({ ...prev, [postId]: t.validation.unsafeContactInfo }));
      return;
    }
    const result = addComment(postId, 'post', draft);
    if (!result.ok && result.errorKey) {
      setCommentErrors((prev) => ({ ...prev, [postId]: t.validation[result.errorKey!] }));
      return;
    }
    setCommentErrors((prev) => ({ ...prev, [postId]: null }));
    setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
  };

  const tabs: {
    id: ProfileSectionTab;
    label: string;
    count: string;
    icon: typeof FileText;
  }[] = [
    {
      id: 'publications',
      label: t.profile.navTabs.publications,
      count: String(userPublications.length),
      icon: FileText,
    },
    {
      id: 'activities',
      label: t.profile.navTabs.activities,
      count: String(activities.length),
      icon: Activity,
    },
    {
      id: 'badges',
      label: t.profile.navTabs.badges,
      count: `${badgeEval.unlocked.length}/${badgeEval.all.length}`,
      icon: Trophy,
    },
    {
      id: 'communities',
      label: t.profile.navTabs.communities,
      count: String(joinedCommunities.length),
      icon: Users,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Cohesive VIBE Internal Profile Tab Navigation */}
      <nav aria-label={t.profile.navAriaLabel}>
        <div
          role="tablist"
          aria-label={t.profile.navAriaLabel}
          data-testid="profile-internal-tabs"
          className="vibe-card rounded-2xl p-1.5 bg-[#FFFDF9] dark:bg-[#18162A] grid grid-cols-2 sm:grid-cols-4 gap-1.5"
        >
          {tabs.map((tab, index) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <motion.button
                key={tab.id}
                id={`profile-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`profile-tabpanel-${tab.id}`}
                tabIndex={active ? 0 : -1}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
                whileHover={canHover && !active ? { y: -1 } : undefined}
                whileTap={{ scale: 0.97 }}
                transition={SPRING_SNAPPY}
                onClick={() => onTabChange(tab.id)}
                className={`min-h-[44px] px-3 py-2 rounded-xl border-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation transition-[color,background-color,border-color,box-shadow,transform] duration-100 ${
                  active
                    ? 'border-[#14141F] bg-[#14141F] text-white shadow-[2px_2px_0_#FF6B5A] dark:border-white/30 dark:bg-[#FFE4B8] dark:text-[#14141F] dark:shadow-[2px_2px_0_rgba(255,107,90,0.65)]'
                    : 'border-transparent bg-[#FAF6F0] dark:bg-[#17152B] text-[#14141F] dark:text-slate-200 hover:border-[#14141F]/30 dark:hover:border-white/20'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md font-mono text-[10px] font-extrabold tabular-nums shrink-0 ${
                    active
                      ? 'bg-[#FFE4B8] text-[#14141F] dark:bg-[#14141F] dark:text-[#FFE4B8]'
                      : 'bg-[#FFFDF9] dark:bg-[#25223C] text-slate-700 dark:text-slate-300 border border-[#14141F]/20 dark:border-white/15'
                  }`}
                >
                  {tab.count}
                </span>
              </motion.button>
            );
          })}
        </div>
      </nav>

      {/* Panel 1: Publications */}
      {activeTab === 'publications' && (
        <section
          id="profile-tabpanel-publications"
          role="tabpanel"
          aria-labelledby="profile-tab-publications"
          data-testid="profile-tab-panel-publications"
          className="vibe-card rounded-2xl p-5 sm:p-6 bg-[#FFFDF9] dark:bg-[#18162A] space-y-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#FF4D8D] shrink-0" aria-hidden="true" />
                <span>
                  {t.profile.publicationsTitle} ({userPublications.length})
                </span>
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {t.profile.publicationsSubtitle}
              </p>
            </div>

            <motion.button
              type="button"
              whileHover={canHover ? { y: -1 } : undefined}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_SNAPPY}
              onClick={() => openCreateFor('post')}
              className="vibe-btn-brutal min-h-[44px] px-3.5 rounded-xl bg-[#FFE4B8] dark:bg-[#2F2359] text-[#14141F] dark:text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer touch-manipulation shrink-0"
            >
              <MessageSquarePlus className="w-4 h-4" aria-hidden="true" />
              <span>{t.profile.newPublicationBtn}</span>
            </motion.button>
          </div>

          {userPublications.length === 0 ? (
            <div
              data-testid="profile-empty-publications"
              className="rounded-2xl border-2 border-dashed border-[#14141F]/30 dark:border-white/20 bg-[#FAF6F0] dark:bg-[#17152B] p-6 sm:p-8 text-center flex flex-col items-center gap-3.5"
            >
              <div className="w-12 h-12 rounded-2xl border-2 border-[#14141F] dark:border-white/25 bg-[#FFE4B8] dark:bg-[#2F2359] shadow-[3px_3px_0_#14141F] dark:shadow-none flex items-center justify-center text-[#14141F] dark:text-[#FFE4B8]">
                <FileText className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="space-y-1 max-w-md">
                <p className="font-display text-base font-bold text-[#14141F] dark:text-white">
                  {t.profile.emptyPublicationsTitle}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {t.profile.emptyPublicationsDesc}
                </p>
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                transition={SPRING_SNAPPY}
                onClick={() => openCreateFor('post')}
                className="vibe-btn-brutal min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-[#FF3E8A] via-[#FF6B5A] to-[#FF962E] text-white text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer touch-manipulation"
              >
                <MessageSquarePlus className="w-4 h-4" aria-hidden="true" />
                <span>{t.profile.emptyPublicationsCta}</span>
              </motion.button>
            </div>
          ) : (
            <div className="space-y-4">
              {userPublications.map((post) => {
                const comm = communityMap.get(post.communityId);
                const accent = comm
                  ? COMMUNITY_CARD_ACCENTS[comm.accentColor]
                  : COMMUNITY_CARD_ACCENTS.violet;
                const postComments = comments.filter(
                  (c) =>
                    c.targetType === 'post' && c.targetId === post.id && c.status === 'active'
                );
                const commentsOpen = Boolean(openCommentsFor[post.id]);
                const myReaction = userReactions[`post:${post.id}`];

                const reactionOptions: {
                  kind: ReactionKind;
                  label: string;
                  icon: typeof Sparkles;
                }[] = [
                  { kind: 'spark', label: t.vibe.reactions.spark, icon: Sparkles },
                  { kind: 'clap', label: t.vibe.reactions.clap, icon: HeartHandshake },
                  { kind: 'fire', label: t.vibe.reactions.fire, icon: Flame },
                ];

                return (
                  <article
                    key={post.id}
                    className="rounded-2xl border-2 border-[#14141F] dark:border-white/20 bg-[#FAF6F0] dark:bg-[#17152B] p-4 space-y-3 shadow-[3px_3px_0_#14141F] dark:shadow-[3px_3px_0_rgba(0,0,0,0.45)]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        {comm && (
                          <button
                            type="button"
                            onClick={() => handleOpenCommunityFeed(comm.id)}
                            className={`min-h-[32px] px-2.5 py-1 rounded-lg border border-[#14141F] dark:border-white/25 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer touch-manipulation active:scale-95 transition-transform duration-100 ${accent.chipBg}`}
                          >
                            <span>{localize(comm.name)}</span>
                            <ArrowUpRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                          </button>
                        )}
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {formatRelativeTime(post.createdAt, locale)}
                        </span>
                      </div>

                      {post.audioBpm && (
                        <span className="px-2 py-0.5 rounded-md border border-[#14141F]/30 dark:border-white/20 bg-[#FFFDF9] dark:bg-[#25223C] text-[11px] font-mono font-bold inline-flex items-center gap-1">
                          <Music2 className="w-3 h-3 text-[#6E44FF] dark:text-[#A78BFA]" aria-hidden="true" />
                          <span>{post.audioBpm} BPM</span>
                        </span>
                      )}
                    </div>

                    <p className="text-sm text-[#14141F] dark:text-slate-100 leading-relaxed whitespace-pre-line">
                      {localize(post.content)}
                    </p>

                    {post.imageUrl && (
                      <div className="rounded-xl overflow-hidden border-2 border-[#14141F] dark:border-white/20 bg-[#FFFDF9] dark:bg-[#1D1B2E]">
                        <SafeImage
                          src={post.imageUrl}
                          alt={comm ? localize(comm.name) : currentUser.displayName}
                          className="w-full max-h-72 object-cover"
                        />
                      </div>
                    )}

                    {/* Interactive Reactions & Comments Bar */}
                    <div className="pt-2 border-t border-[#14141F]/12 dark:border-white/12 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {reactionOptions.map(({ kind, label, icon: RIcon }) => {
                          const selected = myReaction === kind;
                          return (
                            <button
                              key={kind}
                              type="button"
                              aria-pressed={selected}
                              aria-label={`${label} (${post.reactions[kind]})`}
                              onClick={() => reactToTarget('post', post.id, kind)}
                              className={`min-h-[38px] px-2.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer touch-manipulation active:scale-95 transition-colors duration-100 ${
                                selected
                                  ? 'border-[#14141F] bg-[#FFE4B8] text-[#14141F] dark:border-[#FFE4B8] dark:bg-[#FFE4B8] dark:text-[#14141F]'
                                  : 'border-[#14141F]/25 dark:border-white/15 bg-[#FFFDF9] dark:bg-[#25223C] text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              <RIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span className="font-mono tabular-nums">{post.reactions[kind]}</span>
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        aria-expanded={commentsOpen}
                        onClick={() =>
                          setOpenCommentsFor((prev) => ({
                            ...prev,
                            [post.id]: !prev[post.id],
                          }))
                        }
                        className="min-h-[38px] px-3 rounded-xl border border-[#14141F]/25 dark:border-white/15 bg-[#FFFDF9] dark:bg-[#25223C] text-xs font-bold text-[#14141F] dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer touch-manipulation active:scale-95"
                      >
                        <MessageCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {t.vibe.comments} ({postComments.length})
                        </span>
                      </button>
                    </div>

                    {commentsOpen && (
                      <div className="pt-2 space-y-2.5 border-t border-[#14141F]/10 dark:border-white/10">
                        {postComments.length > 0 && (
                          <ul className="space-y-2">
                            {postComments.map((comment) => {
                              const author = profileMap.get(comment.authorId);
                              return (
                                <li
                                  key={comment.id}
                                  className="rounded-xl border border-[#14141F]/15 dark:border-white/12 bg-[#FFFDF9] dark:bg-[#1D1B2E] px-3 py-2 text-xs space-y-0.5"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-bold text-[#14141F] dark:text-white">
                                      {author?.displayName ?? currentUser.displayName}
                                    </span>
                                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                      {formatRelativeTime(comment.createdAt, locale)}
                                    </span>
                                  </div>
                                  <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                                    {comment.body}
                                  </p>
                                </li>
                              );
                            })}
                          </ul>
                        )}

                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            handleCommentSubmit(post.id);
                          }}
                          className="flex items-center gap-2"
                        >
                          <label htmlFor={`profile-comment-${post.id}`} className="sr-only">
                            {t.vibe.commentPlaceholder}
                          </label>
                          <input
                            id={`profile-comment-${post.id}`}
                            type="text"
                            value={commentDrafts[post.id] ?? ''}
                            onChange={(e) =>
                              setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                            }
                            placeholder={t.vibe.commentPlaceholder}
                            className="flex-1 min-w-0 min-h-[40px] px-3 rounded-xl border-2 border-[#14141F]/25 dark:border-white/15 bg-[#FFFDF9] dark:bg-[#1D1B2E] text-xs text-[#14141F] dark:text-white focus:outline-none focus:border-[#14141F] dark:focus:border-[#FFE4B8]"
                          />
                          <button
                            type="submit"
                            aria-label={t.vibe.postComment}
                            className="min-h-[40px] px-3 rounded-xl border-2 border-[#14141F] bg-[#14141F] text-white dark:border-white/25 dark:bg-[#FFE4B8] dark:text-[#14141F] text-xs font-bold inline-flex items-center gap-1 cursor-pointer touch-manipulation active:scale-95 shrink-0"
                          >
                            <Send className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{t.vibe.postComment}</span>
                          </button>
                        </form>
                        {commentErrors[post.id] && (
                          <p role="alert" className="text-xs font-semibold text-[#C81E4B] dark:text-[#FF7A96]">
                            {commentErrors[post.id]}
                          </p>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Panel 2: Activities */}
      {activeTab === 'activities' && (
        <div
          id="profile-tabpanel-activities"
          role="tabpanel"
          aria-labelledby="profile-tab-activities"
          data-testid="profile-tab-panel-activities"
          className="space-y-6"
        >
          <section className="vibe-card rounded-2xl p-5 sm:p-6 bg-[#FFFDF9] dark:bg-[#18162A] space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold flex items-center gap-2">
                  <Activity className="w-5 h-5 text-[#6E44FF] dark:text-[#57E6B1] shrink-0" aria-hidden="true" />
                  <span>
                    {t.profile.activitiesTitle} ({activities.length})
                  </span>
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {t.profile.activitiesSubtitle}
                </p>
              </div>
            </div>

            {activities.length > 0 && (
              <div
                role="group"
                aria-label={t.profile.activitiesTitle}
                className="flex items-center gap-1.5 overflow-x-auto flex-nowrap scrollbar-none pb-0.5"
              >
                {(
                  [
                    { id: 'all', label: t.profile.activityFilters.all },
                    { id: 'post', label: t.profile.activityFilters.post },
                    { id: 'quest', label: t.profile.activityFilters.quest },
                    { id: 'comment', label: t.profile.activityFilters.comment },
                    { id: 'discussion', label: t.profile.activityFilters.discussion },
                  ] as const
                ).map((opt) => {
                  const active = activityFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setActivityFilter(opt.id)}
                      className={`min-h-[38px] px-3 rounded-xl border-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer touch-manipulation active:scale-95 transition-colors duration-100 ${
                        active
                          ? 'border-[#14141F] bg-[#14141F] text-white dark:border-white/30 dark:bg-[#FFE4B8] dark:text-[#14141F]'
                          : 'border-[#14141F]/30 dark:border-white/20 bg-[#FAF6F0] dark:bg-[#17152B] text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}

            {activities.length === 0 ? (
              <div
                data-testid="profile-empty-activities"
                className="rounded-2xl border-2 border-dashed border-[#14141F]/30 dark:border-white/20 bg-[#FAF6F0] dark:bg-[#17152B] p-6 sm:p-8 text-center flex flex-col items-center gap-3.5"
              >
                <div className="w-12 h-12 rounded-2xl border-2 border-[#14141F] dark:border-white/25 bg-[#EDE9FE] dark:bg-[#2F2359] shadow-[3px_3px_0_#14141F] dark:shadow-none flex items-center justify-center text-[#6E44FF] dark:text-[#C4B5FD]">
                  <Activity className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="space-y-1 max-w-md">
                  <p className="font-display text-base font-bold text-[#14141F] dark:text-white">
                    {t.profile.emptyActivitiesTitle}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {t.profile.emptyActivitiesDesc}
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActivePillar('sidequest')}
                    className="vibe-btn-brutal min-h-[44px] px-4 rounded-xl bg-[#FFE4B8] dark:bg-[#2F2359] text-[#14141F] dark:text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer touch-manipulation"
                  >
                    <Compass className="w-4 h-4" aria-hidden="true" />
                    <span>{t.profile.goToSidequestCta}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openCreateFor('post')}
                    className="vibe-btn-brutal min-h-[44px] px-4 rounded-xl bg-[#E0F2FE] dark:bg-[#193552] text-[#14141F] dark:text-[#BAE6FD] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer touch-manipulation"
                  >
                    <MessageSquarePlus className="w-4 h-4" aria-hidden="true" />
                    <span>{t.profile.goToVibeCta}</span>
                  </button>
                </div>
              </div>
            ) : filteredActivities.length === 0 ? (
              <p className="text-xs text-slate-600 dark:text-slate-300 rounded-xl border-2 border-dashed border-[#14141F]/25 dark:border-white/15 bg-[#FAF6F0] dark:bg-[#17152B] px-4 py-4 text-center">
                {t.profile.emptyFilteredActivities}
              </p>
            ) : (
              <ul data-testid="profile-activities-list" className="space-y-2.5">
                {filteredActivities.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-xl border-2 border-[#14141F]/20 dark:border-white/15 bg-[#FAF6F0] dark:bg-[#17152B] px-3.5 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded-md border border-[#14141F] dark:border-white/25 text-[10px] font-extrabold uppercase ${ACTIVITY_BADGE_STYLES[item.kind]}`}
                        >
                          {t.profile.activityBadges[item.kind]}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {formatRelativeTime(item.createdAt, locale)}
                        </span>
                        {item.xpAmount && item.xpAmount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-md border border-[#14141F] dark:border-white/25 bg-[#DCFCE7] dark:bg-[#163F2E] text-[#14141F] dark:text-[#A7F3D0] font-mono text-[10px] font-extrabold tabular-nums">
                            +{item.xpAmount} XP
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-bold text-[#14141F] dark:text-white leading-snug">
                        {locale === 'fr' ? item.titleFr : item.titleEn}
                      </p>
                      {(item.subtitleFr || item.subtitleEn) && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                          {locale === 'fr' ? item.subtitleFr : item.subtitleEn}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (item.targetCommunityId) {
                          setSelectedCommunityId(item.targetCommunityId);
                        }
                        setActivePillar(item.targetPillar);
                      }}
                      className="shrink-0 min-h-[38px] px-3 rounded-xl border-2 border-[#14141F]/30 dark:border-white/20 bg-[#FFFDF9] dark:bg-[#25223C] text-xs font-bold text-[#14141F] dark:text-slate-100 inline-flex items-center gap-1 cursor-pointer touch-manipulation active:scale-95"
                    >
                      <span>{t.profile.viewInAppBtn}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Preserves PostgreSQL-synced XP & Completed Quests Progression History */}
          <ProfileProgressionSection section="history" />
        </div>
      )}

      {/* Panel 3: Badges */}
      {activeTab === 'badges' && (
        <div
          id="profile-tabpanel-badges"
          role="tabpanel"
          aria-labelledby="profile-tab-badges"
          data-testid="profile-tab-panel-badges"
        >
          <ProfileProgressionSection section="badges" />
        </div>
      )}

      {/* Panel 4: Communities */}
      {activeTab === 'communities' && (
        <section
          id="profile-tabpanel-communities"
          role="tabpanel"
          aria-labelledby="profile-tab-communities"
          data-testid="profile-tab-panel-communities"
          className="vibe-card rounded-2xl p-5 sm:p-6 bg-[#FFFDF9] dark:bg-[#18162A] space-y-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold flex items-center gap-2">
                <Users className="w-5 h-5 text-[#0D7366] dark:text-[#57E6B1] shrink-0" aria-hidden="true" />
                <span>
                  {t.profile.communitiesTitle} ({joinedCommunities.length})
                </span>
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {t.profile.communitiesSubtitle}
              </p>
            </div>

            <motion.button
              type="button"
              whileHover={canHover ? { y: -1 } : undefined}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_SNAPPY}
              onClick={() => setActivePillar('discover')}
              className="vibe-btn-brutal min-h-[44px] px-3.5 rounded-xl bg-[#E2F7EE] dark:bg-[#192F29] text-[#14141F] dark:text-[#A7F3D0] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer touch-manipulation shrink-0"
            >
              <Compass className="w-4 h-4" aria-hidden="true" />
              <span>{t.profile.discoverCommunitiesCta}</span>
            </motion.button>
          </div>

          {joinedCommunities.length === 0 ? (
            <div
              data-testid="profile-empty-communities"
              className="rounded-2xl border-2 border-dashed border-[#14141F]/30 dark:border-white/20 bg-[#FAF6F0] dark:bg-[#17152B] p-6 sm:p-8 text-center flex flex-col items-center gap-3.5"
            >
              <div className="w-12 h-12 rounded-2xl border-2 border-[#14141F] dark:border-white/25 bg-[#E2F7EE] dark:bg-[#192F29] shadow-[3px_3px_0_#14141F] dark:shadow-none flex items-center justify-center text-[#0D7366] dark:text-[#57E6B1]">
                <Users className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="space-y-1 max-w-md">
                <p className="font-display text-base font-bold text-[#14141F] dark:text-white">
                  {t.profile.emptyCommunitiesTitle}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {t.profile.emptyCommunitiesDesc}
                </p>
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                transition={SPRING_SNAPPY}
                onClick={() => setActivePillar('discover')}
                className="vibe-btn-brutal min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-[#FF3E8A] via-[#FF6B5A] to-[#FF962E] text-white text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer touch-manipulation"
              >
                <Compass className="w-4 h-4" aria-hidden="true" />
                <span>{t.profile.discoverCommunitiesCta}</span>
              </motion.button>
            </div>
          ) : (
            <div
              data-testid="profile-communities-grid"
              className="grid grid-cols-1 sm:grid-cols-2 gap-3.5"
            >
              {joinedCommunities.map((community) => {
                const accent = COMMUNITY_CARD_ACCENTS[community.accentColor];
                const commInterests = community.interestIds
                  .map((id) => interests.find((i) => i.id === id))
                  .filter((i): i is (typeof interests)[number] => Boolean(i));

                return (
                  <article
                    key={community.id}
                    className={`rounded-2xl border-2 border-[#14141F] dark:border-white/25 p-4 flex flex-col justify-between gap-3.5 shadow-[3px_3px_0_#14141F] dark:shadow-[3px_3px_0_rgba(0,0,0,0.45)] ${accent.cardBg}`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <h3 className="font-display text-base font-bold text-[#14141F] dark:text-white leading-snug">
                            {localize(community.name)}
                          </h3>
                          <div className="flex items-center gap-2 flex-wrap text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                            <span className="font-mono tabular-nums">
                              {community.memberCount.toLocaleString(
                                locale === 'fr' ? 'fr-FR' : 'en-US'
                              )}{' '}
                              {t.profile.membersCountLabel}
                            </span>
                            {community.isMinorSafe && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border border-[#14141F]/30 dark:border-white/20 bg-[#FFFDF9] dark:bg-[#1D1B2E] text-[10px] font-bold text-[#0D7366] dark:text-[#57E6B1]">
                                <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                                <span>{t.profile.minorSafeTag}</span>
                              </span>
                            )}
                          </div>
                        </div>

                        {community.coverUrl ? (
                          <SafeImage
                            src={community.coverUrl}
                            alt={localize(community.name)}
                            className="w-12 h-12 rounded-xl object-cover border-2 border-[#14141F] dark:border-white/25 shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-[#FFFDF9] dark:bg-[#1D1B2E] flex items-center justify-center shrink-0">
                            <Users className="w-5 h-5 text-[#14141F] dark:text-white" aria-hidden="true" />
                          </div>
                        )}
                      </div>

                      <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                        {localize(community.description)}
                      </p>

                      {commInterests.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {commInterests.map((interest) => (
                            <span
                              key={interest.id}
                              className="px-2 py-0.5 rounded-md border border-[#14141F]/25 dark:border-white/20 bg-[#FFFDF9]/90 dark:bg-[#1D1B2E] text-[10px] font-bold text-[#14141F] dark:text-slate-200"
                            >
                              {localize(interest.label)}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="pt-2.5 border-t border-[#14141F]/15 dark:border-white/15 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenCommunityFeed(community.id)}
                        className="flex-1 min-h-[40px] px-3 rounded-xl border-2 border-[#14141F] bg-[#14141F] text-white dark:border-white/25 dark:bg-[#FFE4B8] dark:text-[#14141F] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation active:scale-95"
                      >
                        <span>{t.profile.openCommunityFeedBtn}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        aria-label={`${t.profile.leaveCommunityBtn} ${localize(community.name)}`}
                        onClick={() => toggleCommunityMembership(community.id)}
                        className="min-h-[40px] px-3 rounded-xl border-2 border-[#14141F]/35 dark:border-white/20 bg-[#FFFDF9] dark:bg-[#1D1B2E] text-[#C81E4B] dark:text-[#FF7A96] text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer touch-manipulation active:scale-95 shrink-0"
                      >
                        <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.profile.leaveCommunityBtn}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
