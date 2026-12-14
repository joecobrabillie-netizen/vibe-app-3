import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ChevronDown,
  Clock,
  Flame,
  Layers,
  MessageSquare,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useVibe } from '../../context/VibeContext';
import {
  DISCUSSION_CATEGORIES,
  DISCUSSIONS_PAGE_SIZE,
  validateDiscussionCommentInput,
  type DiscussionCategoryFilter,
  type DiscussionFilterMode,
  type DiscussionValidationErrorKey,
  type ServerDiscussionCommentPayload,
  type ServerDiscussionPayload,
} from '../../logic/unfilteredDiscussions';
import {
  addDiscussionCommentInDbApi,
  deleteDiscussionCommentInDbApi,
  editDiscussionCommentInDbApi,
  fetchDiscussionsPageFromDb,
  hideDiscussionContentInDbApi,
  toggleDiscussionFollowInDbApi,
  toggleDiscussionReactionInDbApi,
} from '../../services/discussionsApi';
import type { ReactionKind } from '../../types/vibe';
import { STAGGER_CONTAINER, STAGGER_ITEM } from '../ui/MotionPrimitives';
import { DiscussionCard } from './DiscussionCard';

const EMPTY_CATEGORY_COUNTS: Record<DiscussionCategoryFilter, number> = {
  all: 0,
  gaming: 0,
  music: 0,
  tech: 0,
  creation: 0,
  society: 0,
  lifestyle: 0,
  general: 0,
};

const EMPTY_FILTER_COUNTS: Record<DiscussionFilterMode, number> = {
  all: 0,
  trending: 0,
  recent: 0,
  most_commented: 0,
  daily_question: 0,
};

export function DiscussionsSection() {
  const {
    currentUser,
    authStatus,
    firebaseUser,
    needsCloudOnboarding,
    locale,
    t,
    localize,
    discussionsRefreshKey,
    hydrateDbNotifications,
    blockUser,
    openCreateFor,
    setReportTarget,
    showToast,
    refreshProgression,
  } = useVibe();

  const [categoryFilter, setCategoryFilter] = useState<DiscussionCategoryFilter>('all');
  const [debateFilter, setDebateFilter] = useState<DiscussionFilterMode>('all');
  const [items, setItems] = useState<ServerDiscussionPayload[]>([]);
  const [commentsByDiscussion, setCommentsByDiscussion] = useState<
    Record<string, ServerDiscussionCommentPayload[]>
  >({});
  const [categoryCounts, setCategoryCounts] =
    useState<Record<DiscussionCategoryFilter, number>>(EMPTY_CATEGORY_COUNTS);
  const [filterCounts, setFilterCounts] =
    useState<Record<DiscussionFilterMode, number>>(EMPTY_FILTER_COUNTS);
  const [totalCount, setTotalCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const isGuest = authStatus === 'guest';
  const activeFirebaseUser =
    !isGuest && firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
  const activeProfileId = activeFirebaseUser ? activeFirebaseUser.uid : currentUser.id;
  const loadedCountRef = useRef(0);
  loadedCountRef.current = items.length;

  const mapValidationError = useCallback(
    (key: DiscussionValidationErrorKey | undefined): string => {
      switch (key) {
        case 'requiredText':
          return t.validation.requiredText;
        case 'minLength':
          return t.validation.minLength;
        case 'commentTooLong':
          return t.validation.commentTooLong;
        case 'unsafeContactInfo':
          return t.validation.unsafeContactInfo;
        case 'abusiveContent':
          return t.validation.pollAbusiveContent;
        default:
          return t.validation.requiredText;
      }
    },
    [t.validation]
  );

  const loadDiscussions = useCallback(
    async (opts?: { append?: boolean; limitOverride?: number }) => {
      const append = Boolean(opts?.append);
      const offset = append ? loadedCountRef.current : 0;
      const limit = opts?.limitOverride ?? DISCUSSIONS_PAGE_SIZE;

      if (append) setLoadingMore(true);
      else if (loadedCountRef.current === 0) setLoading(true);

      try {
        const page = await fetchDiscussionsPageFromDb({
          firebaseUser: activeFirebaseUser,
          profileId: activeProfileId,
          isGuest,
          category: categoryFilter,
          filter: debateFilter,
          offset,
          limit,
        });
        if (!page) return;

        if (append) {
          setItems((prev) => {
            const seen = new Set(prev.map((d) => d.id));
            return [...prev, ...page.items.filter((d) => !seen.has(d.id))];
          });
          setCommentsByDiscussion((prev) => ({ ...prev, ...page.commentsByDiscussion }));
        } else {
          setItems(page.items);
          setCommentsByDiscussion(page.commentsByDiscussion);
        }

        if (page.categoryCounts) setCategoryCounts(page.categoryCounts);
        if (page.filterCounts) setFilterCounts(page.filterCounts);
        setTotalCount(page.totalCount);
        setHasMore(page.hasMore);
        if (!isGuest) {
          hydrateDbNotifications(page.notifications);
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [
      activeFirebaseUser,
      activeProfileId,
      categoryFilter,
      debateFilter,
      hydrateDbNotifications,
      isGuest,
    ]
  );

  const refreshLoadedSlice = useCallback(async () => {
    const keepCount = Math.max(DISCUSSIONS_PAGE_SIZE, loadedCountRef.current);
    await loadDiscussions({ append: false, limitOverride: keepCount });
  }, [loadDiscussions]);

  useEffect(() => {
    loadedCountRef.current = 0;
    void loadDiscussions({ append: false, limitOverride: DISCUSSIONS_PAGE_SIZE });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    activeProfileId,
    activeFirebaseUser?.uid,
    isGuest,
    categoryFilter,
    debateFilter,
    discussionsRefreshKey,
  ]);

  const handleAddComment = useCallback(
    async (
      discussionId: string,
      body: string,
      parentCommentId: string | null = null
    ): Promise<{ ok: boolean; errorMessage?: string }> => {
      if (isGuest) {
        showToast(t.unfiltered.signInToInteract);
        return { ok: false, errorMessage: t.unfiltered.signInToInteract };
      }

      const check = validateDiscussionCommentInput(body);
      if (!check.ok) {
        return { ok: false, errorMessage: mapValidationError(check.errorKey) };
      }

      const res = await addDiscussionCommentInDbApi({
        firebaseUser: activeFirebaseUser,
        profileId: activeProfileId,
        discussionId,
        body: check.body,
        parentCommentId,
      });
      if (!res.ok) {
        return {
          ok: false,
          errorMessage: res.errorKey
            ? mapValidationError(res.errorKey)
            : res.error || t.validation.requiredText,
        };
      }

      await refreshLoadedSlice();
      void refreshProgression();
      return { ok: true };
    },
    [
      activeFirebaseUser,
      activeProfileId,
      isGuest,
      mapValidationError,
      refreshLoadedSlice,
      refreshProgression,
      showToast,
      t.unfiltered.signInToInteract,
      t.validation.requiredText,
    ]
  );

  const handleEditComment = useCallback(
    async (commentId: string, body: string): Promise<{ ok: boolean; errorMessage?: string }> => {
      if (isGuest) {
        showToast(t.unfiltered.signInToInteract);
        return { ok: false, errorMessage: t.unfiltered.signInToInteract };
      }

      const check = validateDiscussionCommentInput(body);
      if (!check.ok) {
        return { ok: false, errorMessage: mapValidationError(check.errorKey) };
      }

      const res = await editDiscussionCommentInDbApi({
        firebaseUser: activeFirebaseUser,
        profileId: activeProfileId,
        commentId,
        body: check.body,
      });
      if (!res.ok) {
        return {
          ok: false,
          errorMessage: res.errorKey
            ? mapValidationError(res.errorKey)
            : res.error || t.validation.requiredText,
        };
      }

      showToast(t.unfiltered.commentUpdatedToast);
      await refreshLoadedSlice();
      return { ok: true };
    },
    [
      activeFirebaseUser,
      activeProfileId,
      isGuest,
      mapValidationError,
      refreshLoadedSlice,
      showToast,
      t.unfiltered.commentUpdatedToast,
      t.unfiltered.signInToInteract,
      t.validation.requiredText,
    ]
  );

  const handleDeleteComment = useCallback(
    async (commentId: string) => {
      if (isGuest) {
        showToast(t.unfiltered.signInToInteract);
        return;
      }
      const ok = await deleteDiscussionCommentInDbApi({
        firebaseUser: activeFirebaseUser,
        profileId: activeProfileId,
        commentId,
      });
      if (ok) {
        showToast(t.unfiltered.commentDeletedToast);
        await refreshLoadedSlice();
      }
    },
    [
      activeFirebaseUser,
      activeProfileId,
      isGuest,
      refreshLoadedSlice,
      showToast,
      t.unfiltered.commentDeletedToast,
      t.unfiltered.signInToInteract,
    ]
  );

  const handleToggleReaction = useCallback(
    async (targetType: 'discussion' | 'comment', targetId: string, kind: ReactionKind) => {
      if (isGuest) {
        showToast(t.unfiltered.signInToInteract);
        return;
      }
      const ok = await toggleDiscussionReactionInDbApi({
        firebaseUser: activeFirebaseUser,
        profileId: activeProfileId,
        targetType,
        targetId,
        kind,
      });
      if (ok) {
        await refreshLoadedSlice();
      }
    },
    [
      activeFirebaseUser,
      activeProfileId,
      isGuest,
      refreshLoadedSlice,
      showToast,
      t.unfiltered.signInToInteract,
    ]
  );

  const handleToggleFollow = useCallback(
    async (discussionId: string) => {
      if (isGuest) {
        showToast(t.unfiltered.signInToInteract);
        return;
      }
      const res = await toggleDiscussionFollowInDbApi({
        firebaseUser: activeFirebaseUser,
        profileId: activeProfileId,
        discussionId,
      });
      if (res.ok) {
        showToast(res.isFollowed ? t.unfiltered.followToastOn : t.unfiltered.followToastOff);
        await refreshLoadedSlice();
      }
    },
    [
      activeFirebaseUser,
      activeProfileId,
      isGuest,
      refreshLoadedSlice,
      showToast,
      t.unfiltered.followToastOff,
      t.unfiltered.followToastOn,
      t.unfiltered.signInToInteract,
    ]
  );

  const handleHideContent = useCallback(
    async (targetType: 'discussion' | 'comment', targetId: string) => {
      if (isGuest) {
        showToast(t.unfiltered.signInToInteract);
        return;
      }
      const ok = await hideDiscussionContentInDbApi({
        firebaseUser: activeFirebaseUser,
        profileId: activeProfileId,
        targetType,
        targetId,
        scope: 'user',
      });
      if (ok) {
        showToast(t.unfiltered.hiddenToast);
        await refreshLoadedSlice();
      }
    },
    [
      activeFirebaseUser,
      activeProfileId,
      isGuest,
      refreshLoadedSlice,
      showToast,
      t.unfiltered.hiddenToast,
      t.unfiltered.signInToInteract,
    ]
  );

  const handleBlockAuthor = useCallback(
    (authorId: string) => {
      if (isGuest) {
        showToast(t.unfiltered.signInToInteract);
        return;
      }
      blockUser(authorId);
      showToast(t.unfiltered.blockedToast);
    },
    [blockUser, isGuest, showToast, t.unfiltered.blockedToast, t.unfiltered.signInToInteract]
  );

  const filterOptions: ReadonlyArray<{
    id: DiscussionFilterMode;
    label: string;
    Icon: typeof Layers;
    activeClass: string;
    showCount?: boolean;
  }> = [
    {
      id: 'all',
      label: t.unfiltered.debateFilterAll,
      Icon: Layers,
      activeClass:
        'bg-[#DCD0FF] text-[#14141F] border-[#14141F] shadow-[2px_2px_0_#14141F] dark:bg-[#6E44FF] dark:text-white dark:border-white/30',
      showCount: true,
    },
    {
      id: 'trending',
      label: t.unfiltered.debateFilterTrending,
      Icon: Flame,
      activeClass:
        'bg-[#FFE8DA] text-[#14141F] border-[#14141F] shadow-[2px_2px_0_#14141F] dark:bg-[#42251A] dark:text-[#FFD6BF] dark:border-[#FF7A59]/50',
    },
    {
      id: 'recent',
      label: t.unfiltered.debateFilterRecent,
      Icon: Clock,
      activeClass:
        'bg-[#DDF7EF] text-[#14141F] border-[#14141F] shadow-[2px_2px_0_#14141F] dark:bg-[#143832] dark:text-[#B9F7E4] dark:border-[#57E6B1]/50',
    },
    {
      id: 'most_commented',
      label: t.unfiltered.debateFilterMostCommented,
      Icon: MessageSquare,
      activeClass:
        'bg-[#D6EEFF] text-[#14141F] border-[#14141F] shadow-[2px_2px_0_#14141F] dark:bg-[#1D3549] dark:text-[#CBEAFF] dark:border-[#6EC1FF]/50',
    },
    {
      id: 'daily_question',
      label: t.unfiltered.debateFilterDailyQuestion,
      Icon: Sparkles,
      activeClass:
        'bg-[#FFD659] text-[#14141F] border-[#14141F] shadow-[2px_2px_0_#14141F] dark:bg-[#FFD659] dark:text-[#14141F] dark:border-[#14141F]',
      showCount: true,
    },
  ];

  const remainingCount = Math.max(0, totalCount - items.length);
  const hasActiveFilter = categoryFilter !== 'all' || debateFilter !== 'all';

  return (
    <section className="space-y-4" aria-labelledby="unfiltered-discussions-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 id="unfiltered-discussions-heading" className="font-display text-lg font-bold tracking-tight">
            {t.unfiltered.discussionsTitle}
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#0D7366] dark:text-[#20C9B5]" aria-hidden="true" />
            {t.unfiltered.moderatedLabel}
          </span>
        </div>

        <button
          type="button"
          onClick={() => openCreateFor('discussion')}
          className="vibe-btn-brutal min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-xl bg-[#57E6B1] hover:bg-[#3FD89F] text-[#14141F] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap touch-manipulation"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t.unfiltered.newOpenDiscussion}</span>
        </button>
      </div>

      {/* Category & Debate Filters Panel */}
      <div className="vibe-card rounded-2xl p-3.5 sm:p-4 space-y-3">
        {/* Category Filters */}
        <div className="space-y-1.5">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {t.unfiltered.discussionCategoriesLabel}
          </p>
          <div
            role="group"
            data-testid="unfiltered-category-filters"
            aria-label={t.unfiltered.categoryFilterAriaLabel}
            className="flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              data-category-filter="all"
              aria-pressed={categoryFilter === 'all'}
              onClick={() => setCategoryFilter('all')}
              className={`min-h-[44px] md:min-h-[38px] px-3 py-1.5 rounded-xl border-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-[color,background-color,border-color,box-shadow] duration-150 touch-manipulation ${
                categoryFilter === 'all'
                  ? 'bg-[#FFD659] text-[#14141F] border-[#14141F] shadow-[2px_2px_0_#14141F]'
                  : 'bg-[#FAF6F0] text-slate-700 border-[#14141F]/25 hover:border-[#14141F] dark:bg-[#17152B] dark:text-slate-200 dark:border-white/20 dark:hover:border-white/40'
              }`}
            >
              <span>{t.unfiltered.allDiscussionCategories}</span>
              <span className="font-mono text-[11px] opacity-75">
                ({categoryCounts.all})
              </span>
            </button>

            {DISCUSSION_CATEGORIES.map((cat) => {
              const active = categoryFilter === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  data-category-filter={cat.id}
                  aria-pressed={active}
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`min-h-[44px] md:min-h-[38px] px-3 py-1.5 rounded-xl border-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-[color,background-color,border-color,box-shadow] duration-150 touch-manipulation ${
                    active
                      ? cat.chipActiveClass
                      : 'bg-[#FAF6F0] text-slate-700 border-[#14141F]/25 hover:border-[#14141F] dark:bg-[#17152B] dark:text-slate-200 dark:border-white/20 dark:hover:border-white/40'
                  }`}
                >
                  <span>{cat.label[locale]}</span>
                  <span className="font-mono text-[11px] opacity-75">
                    ({categoryCounts[cat.id] ?? 0})
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-[#14141F]/10 dark:border-white/10 pt-2.5 space-y-1.5">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {t.unfiltered.sortAriaLabel}
          </p>
          <div
            role="group"
            data-testid="unfiltered-debate-filters"
            aria-label={t.unfiltered.sortAriaLabel}
            className="flex flex-wrap items-center gap-1.5"
          >
            {filterOptions.map(({ id, label, Icon, activeClass, showCount }) => {
              const active = debateFilter === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-debate-filter={id}
                  aria-pressed={active}
                  onClick={() => setDebateFilter(id)}
                  className={`min-h-[44px] md:min-h-[38px] px-3 py-1.5 rounded-xl border-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-[color,background-color,border-color,box-shadow] duration-150 touch-manipulation ${
                    active
                      ? activeClass
                      : 'bg-white text-slate-700 border-[#14141F]/30 hover:border-[#14141F] hover:bg-[#FAF6F0] dark:bg-[#17152B] dark:text-slate-200 dark:border-white/20 dark:hover:bg-[#25223C]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{label}</span>
                  {showCount && (
                    <span className="font-mono text-[11px] opacity-75">
                      ({filterCounts[id] ?? 0})
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="vibe-card rounded-2xl p-8 text-center">
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
            {t.unfiltered.loadingDiscussions}
          </p>
        </div>
      ) : items.length === 0 ? (
        <motion.div variants={STAGGER_ITEM} className="vibe-card rounded-2xl p-8 text-center space-y-3">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {hasActiveFilter
              ? t.unfiltered.emptyFilteredDiscussions
              : t.unfiltered.emptyDiscussions}
          </p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('all');
                setDebateFilter('all');
              }}
              className="vibe-btn-brutal min-h-[44px] px-4 py-2 rounded-xl bg-[#FFD659] hover:bg-[#FCCB3B] text-[#14141F] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer touch-manipulation"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.unfiltered.resetDiscussionFilters}</span>
            </button>
          )}
        </motion.div>
      ) : (
        <motion.div variants={STAGGER_CONTAINER} className="space-y-4">
          {items.map((disc) => (
            <DiscussionCard
              key={disc.id}
              discussion={disc}
              comments={commentsByDiscussion[disc.id] ?? []}
              currentUser={currentUser}
              locale={locale}
              t={t}
              localize={localize}
              onAddComment={handleAddComment}
              onEditComment={handleEditComment}
              onDeleteComment={handleDeleteComment}
              onToggleReaction={handleToggleReaction}
              onToggleFollow={handleToggleFollow}
              onHideContent={handleHideContent}
              onBlockAuthor={handleBlockAuthor}
              onReportContent={setReportTarget}
            />
          ))}

          {hasMore && (
            <div className="pt-2 flex justify-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() =>
                  void loadDiscussions({ append: true, limitOverride: DISCUSSIONS_PAGE_SIZE })
                }
                className="vibe-btn-brutal min-h-[44px] px-5 py-2.5 rounded-xl bg-[#FFD659] hover:bg-[#FCCB3B] text-[#14141F] text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer touch-manipulation disabled:opacity-60"
              >
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
                <span>
                  {loadingMore
                    ? t.unfiltered.loadingDiscussions
                    : `${t.unfiltered.loadMoreDiscussions} (${remainingCount} ${t.unfiltered.remainingLabel})`}
                </span>
              </button>
            </div>
          )}
        </motion.div>
      )}
    </section>
  );
}
