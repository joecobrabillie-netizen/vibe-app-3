import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ChevronDown, Plus, ShieldCheck } from 'lucide-react';
import { useVibe } from '../../context/VibeContext';
import {
  DISCUSSIONS_PAGE_SIZE,
  validateDiscussionCommentInput,
  type DiscussionSortMode,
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
  } = useVibe();

  const [sortMode, setSortMode] = useState<DiscussionSortMode>('recent');
  const [items, setItems] = useState<ServerDiscussionPayload[]>([]);
  const [commentsByDiscussion, setCommentsByDiscussion] = useState<
    Record<string, ServerDiscussionCommentPayload[]>
  >({});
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
          sort: sortMode,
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
    [activeFirebaseUser, activeProfileId, hydrateDbNotifications, isGuest, sortMode]
  );

  const refreshLoadedSlice = useCallback(async () => {
    const keepCount = Math.max(DISCUSSIONS_PAGE_SIZE, loadedCountRef.current);
    await loadDiscussions({ append: false, limitOverride: keepCount });
  }, [loadDiscussions]);

  useEffect(() => {
    loadedCountRef.current = 0;
    void loadDiscussions({ append: false, limitOverride: DISCUSSIONS_PAGE_SIZE });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProfileId, activeFirebaseUser?.uid, isGuest, sortMode, discussionsRefreshKey]);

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
          errorMessage: res.errorKey ? mapValidationError(res.errorKey) : res.error || t.validation.requiredText,
        };
      }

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
          errorMessage: res.errorKey ? mapValidationError(res.errorKey) : res.error || t.validation.requiredText,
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

  const sortOptions: ReadonlyArray<{ id: DiscussionSortMode; label: string }> = [
    { id: 'recent', label: t.unfiltered.sortRecent },
    { id: 'popular', label: t.unfiltered.sortPopular },
    { id: 'active', label: t.unfiltered.sortActive },
  ];

  const remainingCount = Math.max(0, totalCount - items.length);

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

        <div className="flex flex-wrap items-center gap-2">
          {/* Sorting bar */}
          <div
            role="group"
            aria-label={t.unfiltered.sortAriaLabel}
            className="inline-flex flex-wrap items-center gap-1.5"
          >
            {sortOptions.map((opt) => {
              const active = sortMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSortMode(opt.id)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl border-2 text-xs font-bold cursor-pointer transition-[color,background-color,border-color,box-shadow] duration-150 touch-manipulation ${
                    active
                      ? 'bg-[#DCD0FF] text-[#14141F] border-[#14141F] shadow-[2px_2px_0_#14141F] dark:bg-[#6E44FF] dark:text-white dark:border-white/30'
                      : 'bg-white text-slate-700 border-[#14141F] hover:bg-[#FAF6F0] dark:bg-[#1D1B2E] dark:text-slate-200 dark:border-white/20 dark:hover:bg-[#25223C]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => openCreateFor('discussion')}
            className="vibe-btn-brutal min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#57E6B1] hover:bg-[#3FD89F] text-[#14141F] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap touch-manipulation"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.unfiltered.newOpenDiscussion}</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="vibe-card rounded-2xl p-8 text-center">
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
            {t.unfiltered.loadingDiscussions}
          </p>
        </div>
      ) : items.length === 0 ? (
        <motion.div variants={STAGGER_ITEM} className="vibe-card rounded-2xl p-8 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t.unfiltered.emptyDiscussions}
          </p>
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
