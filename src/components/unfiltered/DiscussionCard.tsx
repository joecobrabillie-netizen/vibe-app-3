import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Bell,
  BellRing,
  Check,
  CornerDownRight,
  EyeOff,
  Flag,
  Flame,
  MessageSquare,
  Pencil,
  Send,
  ShieldBan,
  Sparkles,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import type { TranslationDictionary } from '../../i18n/translations';
import {
  buildThreadedComments,
  formatFollowerCountLabel,
  formatReplyCountLabel,
  getDiscussionCategoryMeta,
  MAX_DISCUSSION_COMMENT_LENGTH,
  type ServerDiscussionCommentPayload,
  type ServerDiscussionPayload,
  type ThreadedDiscussionComment,
} from '../../logic/unfilteredDiscussions';
import { formatRelativeTime } from '../../logic/vibeRules';
import type { Locale, LocalizedText, Profile, ReactionKind } from '../../types/vibe';
import { SPRING_SNAPPY, STAGGER_ITEM } from '../ui/MotionPrimitives';
import { VibeurBadge } from '../ui/VibeurBadge';

interface DiscussionCardProps {
  discussion: ServerDiscussionPayload;
  comments: ServerDiscussionCommentPayload[];
  currentUser: Profile;
  locale: Locale;
  t: TranslationDictionary;
  localize: (text: LocalizedText | string) => string;
  onAddComment: (
    discussionId: string,
    body: string,
    parentCommentId?: string | null
  ) => Promise<{ ok: boolean; errorMessage?: string }>;
  onEditComment: (
    commentId: string,
    body: string
  ) => Promise<{ ok: boolean; errorMessage?: string }>;
  onDeleteComment: (commentId: string) => Promise<void>;
  onToggleReaction: (
    targetType: 'discussion' | 'comment',
    targetId: string,
    kind: ReactionKind
  ) => Promise<void>;
  onToggleFollow: (discussionId: string) => Promise<void>;
  onHideContent: (targetType: 'discussion' | 'comment', targetId: string) => Promise<void>;
  onBlockAuthor: (authorId: string) => void;
  onReportContent: (payload: {
    targetId: string;
    targetType: 'discussion' | 'comment';
    targetAuthorId: string;
    targetExcerpt: string;
  }) => void;
}

const REACTION_ITEMS: ReadonlyArray<{
  kind: ReactionKind;
  Icon: typeof Sparkles;
}> = [
  { kind: 'spark', Icon: Sparkles },
  { kind: 'clap', Icon: ThumbsUp },
  { kind: 'fire', Icon: Flame },
];

export function DiscussionCard({
  discussion,
  comments,
  currentUser,
  locale,
  t,
  localize,
  onAddComment,
  onEditComment,
  onDeleteComment,
  onToggleReaction,
  onToggleFollow,
  onHideContent,
  onBlockAuthor,
  onReportContent,
}: DiscussionCardProps) {
  const [commentDraft, setCommentDraft] = useState('');
  const [commentError, setCommentError] = useState<string | null>(null);
  const [submittingComment, setSubmittingComment] = useState(false);

  const [replyTargetId, setReplyTargetId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [replyError, setReplyError] = useState<string | null>(null);
  const [submittingReply, setSubmittingReply] = useState(false);

  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const threadedComments = useMemo(() => buildThreadedComments(comments), [comments]);
  const discussionTitle = localize(discussion.title);
  const categoryMeta = getDiscussionCategoryMeta(discussion.category);
  const isOwnDiscussion = discussion.authorId === currentUser.id;

  const handleSubmitTopComment = async () => {
    if (submittingComment) return;
    setSubmittingComment(true);
    setCommentError(null);
    try {
      const res = await onAddComment(discussion.id, commentDraft, null);
      if (!res.ok) {
        setCommentError(res.errorMessage || t.validation.requiredText);
        return;
      }
      setCommentDraft('');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleSubmitReply = async (parentCommentId: string) => {
    if (submittingReply) return;
    setSubmittingReply(true);
    setReplyError(null);
    try {
      const res = await onAddComment(discussion.id, replyDraft, parentCommentId);
      if (!res.ok) {
        setReplyError(res.errorMessage || t.validation.requiredText);
        return;
      }
      setReplyDraft('');
      setReplyTargetId(null);
    } finally {
      setSubmittingReply(false);
    }
  };

  const handleSaveEdit = async (commentId: string) => {
    if (savingEdit) return;
    setSavingEdit(true);
    setEditError(null);
    try {
      const res = await onEditComment(commentId, editDraft);
      if (!res.ok) {
        setEditError(res.errorMessage || t.validation.requiredText);
        return;
      }
      setEditingCommentId(null);
      setEditDraft('');
    } finally {
      setSavingEdit(false);
    }
  };

  const renderCommentNode = (comment: ThreadedDiscussionComment, depth: number) => {
    const isOwnComment = comment.authorId === currentUser.id;
    const isEditing = editingCommentId === comment.id;
    const isReplying = replyTargetId === comment.id;

    return (
      <div
        key={comment.id}
        data-comment-id={comment.id}
        className={
          depth > 0
            ? 'ml-3 sm:ml-5 pl-3 border-l-2 border-[#14141F]/20 dark:border-white/20 space-y-2'
            : 'space-y-2'
        }
      >
        <div
          className={`rounded-xl border border-[#14141F]/15 dark:border-white/15 px-3.5 py-2.5 text-xs space-y-2 ${
            depth > 0
              ? 'bg-white dark:bg-[#141226]'
              : 'bg-[#FAF6F0] dark:bg-[#17152B]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-bold text-[#14141F] dark:text-white inline-flex items-center gap-1">
                <span>{comment.authorName || t.common.memberFallback}</span>
                <VibeurBadge
                  xp={comment.authorXp}
                  size="sm"
                  ariaLabel={t.sidequest.vibeurBadgeAria}
                />
              </span>
              <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                @{comment.authorUsername}
              </span>
              <span aria-hidden="true" className="text-slate-400">
                ·
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {formatRelativeTime(comment.createdAt, locale)}
              </span>
              {comment.editedAt && (
                <span className="text-[11px] italic text-slate-500 dark:text-slate-400">
                  ({t.unfiltered.editedTag})
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {isOwnComment ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCommentId(comment.id);
                      setEditDraft(comment.body);
                      setEditError(null);
                    }}
                    aria-label={`${t.unfiltered.editComment}: ${comment.body.slice(0, 32)}`}
                    className="min-h-[44px] min-w-[44px] md:min-h-[32px] md:min-w-0 px-2 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-[#DCD0FF]/60 hover:text-[#14141F] dark:hover:bg-white/10 inline-flex items-center justify-center gap-1 cursor-pointer transition-colors touch-manipulation"
                  >
                    <Pencil className="w-3 h-3" aria-hidden="true" />
                    <span>{t.unfiltered.editComment}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteComment(comment.id)}
                    aria-label={`${t.unfiltered.deleteComment}: ${comment.body.slice(0, 32)}`}
                    className="min-h-[44px] min-w-[44px] md:min-h-[32px] md:min-w-0 px-2 rounded-lg text-[11px] font-semibold text-[#C81E4B] dark:text-[#FF7A96] hover:bg-[#FF6688]/15 inline-flex items-center justify-center gap-1 cursor-pointer transition-colors touch-manipulation"
                  >
                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                    <span>{t.unfiltered.deleteComment}</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => void onHideContent('comment', comment.id)}
                    aria-label={`${t.unfiltered.hideContent}: ${comment.body.slice(0, 32)}`}
                    title={t.unfiltered.hideContent}
                    className="min-h-[44px] min-w-[44px] md:min-h-[32px] md:min-w-0 px-2 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10 inline-flex items-center justify-center gap-1 cursor-pointer transition-colors touch-manipulation"
                  >
                    <EyeOff className="w-3 h-3" aria-hidden="true" />
                    <span>{t.unfiltered.hideContent}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onBlockAuthor(comment.authorId)}
                    aria-label={`${t.unfiltered.blockAuthor} ${comment.authorName}`}
                    title={t.unfiltered.blockAuthor}
                    className="min-h-[44px] min-w-[44px] md:min-h-[32px] md:min-w-0 px-2 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-[#FFE3EA] hover:text-[#C81E4B] dark:hover:bg-[#3A1624] inline-flex items-center justify-center gap-1 cursor-pointer transition-colors touch-manipulation"
                  >
                    <ShieldBan className="w-3 h-3" aria-hidden="true" />
                    <span>{t.unfiltered.blockAuthor}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onReportContent({
                        targetId: comment.id,
                        targetType: 'comment',
                        targetAuthorId: comment.authorId,
                        targetExcerpt: comment.body,
                      })
                    }
                    aria-label={`${t.unfiltered.report}: ${comment.body.slice(0, 32)}`}
                    title={t.unfiltered.report}
                    className="min-h-[44px] min-w-[44px] md:min-h-[32px] md:min-w-[32px] px-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-[#C81E4B] dark:hover:text-[#FF7A96] hover:bg-[#FF6688]/10 inline-flex items-center justify-center cursor-pointer transition-colors touch-manipulation"
                  >
                    <Flag className="w-3 h-3" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>
          </div>

          {isEditing ? (
            <div className="space-y-2">
              <textarea
                rows={2}
                maxLength={MAX_DISCUSSION_COMMENT_LENGTH}
                value={editDraft}
                onChange={(e) => {
                  setEditDraft(e.target.value);
                  if (editError) setEditError(null);
                }}
                aria-label={t.unfiltered.editComment}
                className="w-full p-2.5 rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-white dark:bg-[#1E1C36] text-base sm:text-xs text-[#14141F] dark:text-white"
              />
              {editError && (
                <p role="alert" className="text-[11px] font-semibold text-[#C81E4B] dark:text-[#FF7A96]">
                  {editError}
                </p>
              )}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingCommentId(null);
                    setEditError(null);
                  }}
                  className="min-h-[44px] md:min-h-[34px] px-3 rounded-lg border border-[#14141F]/25 dark:border-white/20 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer touch-manipulation"
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                  <span>{t.modals.cancel}</span>
                </button>
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={() => void handleSaveEdit(comment.id)}
                  className="min-h-[44px] md:min-h-[34px] px-3 rounded-lg border-2 border-[#14141F] bg-[#57E6B1] text-[#14141F] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60 touch-manipulation"
                >
                  <Check className="w-3 h-3" aria-hidden="true" />
                  <span>{t.unfiltered.saveComment}</span>
                </button>
              </div>
            </div>
          ) : (
            <p className="text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap break-words">
              {comment.body}
            </p>
          )}

          {/* Comment reactions + Reply trigger */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {REACTION_ITEMS.map(({ kind, Icon }) => {
                const active = comment.userReaction === kind;
                const count = comment.reactions[kind] ?? 0;
                return (
                  <button
                    key={kind}
                    type="button"
                    aria-pressed={active}
                    aria-label={`${t.vibe.reactions[kind]} (${count})`}
                    onClick={() => void onToggleReaction('comment', comment.id, kind)}
                    className={`min-h-[44px] min-w-[44px] md:min-h-[32px] md:min-w-0 px-2.5 py-0.5 rounded-lg border text-[11px] font-bold inline-flex items-center justify-center gap-1 tabular-nums cursor-pointer transition-colors touch-manipulation ${
                      active
                        ? 'bg-[#DCD0FF] text-[#14141F] border-[#14141F] dark:bg-[#6E44FF] dark:text-white dark:border-white/30'
                        : 'bg-white dark:bg-[#1E1C36] text-slate-600 dark:text-slate-300 border-[#14141F]/15 dark:border-white/15 hover:bg-[#FAF6F0] dark:hover:bg-[#272445]'
                    }`}
                  >
                    <Icon className="w-3 h-3" aria-hidden="true" />
                    <span>{count}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                if (isReplying) {
                  setReplyTargetId(null);
                  setReplyError(null);
                } else {
                  setReplyTargetId(comment.id);
                  setReplyDraft('');
                  setReplyError(null);
                }
              }}
              aria-expanded={isReplying}
              aria-label={`${t.unfiltered.replyAction} à ${comment.authorName}`}
              className="min-h-[44px] md:min-h-[32px] px-2.5 rounded-lg border border-[#14141F]/20 dark:border-white/20 bg-white dark:bg-[#1E1C36] hover:bg-[#FFD659]/50 dark:hover:bg-[#272445] text-[11px] font-bold text-[#14141F] dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer transition-colors touch-manipulation"
            >
              <CornerDownRight className="w-3 h-3" aria-hidden="true" />
              <span>{t.unfiltered.replyAction}</span>
            </button>
          </div>
        </div>

        {/* Inline Reply Composer */}
        {isReplying && (
          <div className="ml-3 sm:ml-5 pl-3 border-l-2 border-[#6E44FF] space-y-1.5">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <label htmlFor={`reply-input-${comment.id}`} className="sr-only">
                {t.unfiltered.replyPlaceholder}
              </label>
              <input
                id={`reply-input-${comment.id}`}
                type="text"
                maxLength={MAX_DISCUSSION_COMMENT_LENGTH}
                value={replyDraft}
                onChange={(e) => {
                  setReplyDraft(e.target.value);
                  if (replyError) setReplyError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleSubmitReply(comment.id);
                  }
                }}
                placeholder={`${t.unfiltered.replyAction} @${comment.authorUsername}…`}
                className="w-full sm:flex-1 min-h-[44px] px-3 rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-white dark:bg-[#141226] text-base sm:text-xs text-[#14141F] dark:text-white"
              />
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={submittingReply}
                  onClick={() => void handleSubmitReply(comment.id)}
                  className="min-h-[44px] px-3.5 rounded-xl border-2 border-[#14141F] bg-[#6E44FF] hover:bg-[#5E35EB] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60 touch-manipulation"
                >
                  <Send className="w-3 h-3" aria-hidden="true" />
                  <span>{t.unfiltered.sendReply}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setReplyTargetId(null)}
                  aria-label={t.modals.cancel}
                  className="min-h-[44px] min-w-[44px] rounded-xl border-2 border-[#14141F]/20 dark:border-white/20 inline-flex items-center justify-center cursor-pointer touch-manipulation"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
            {replyError && (
              <p role="alert" className="text-xs font-semibold text-[#C81E4B] dark:text-[#FF7A96]">
                {replyError}
              </p>
            )}
          </div>
        )}

        {/* Nested Replies */}
        {comment.replies.length > 0 && (
          <div className="space-y-2">
            {comment.replies.map((reply) => renderCommentNode(reply, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <motion.article
      variants={STAGGER_ITEM}
      data-discussion-id={discussion.id}
      className="vibe-card rounded-2xl p-5 space-y-4"
    >
      {/* Header row: Author metadata + Follow & Moderation Controls, then category/daily tags & title */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 min-w-0">
            <span className="inline-flex items-center gap-1 font-bold text-[#14141F] dark:text-white">
              <span>{discussion.authorName || t.common.memberFallback}</span>
              <VibeurBadge
                xp={discussion.authorXp}
                size="sm"
                ariaLabel={t.sidequest.vibeurBadgeAria}
              />
            </span>
            <span className="font-mono text-[11px] opacity-80">@{discussion.authorUsername}</span>
            <span aria-hidden="true">·</span>
            <span>{formatRelativeTime(discussion.createdAt, locale)}</span>
            {discussion.sensitivity === 'mature_18_plus' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="px-2 py-0.5 rounded-md border border-[#14141F]/30 bg-[#FFE3EA] text-[#C81E4B] dark:bg-[#3A1624] dark:text-[#FF7A96] font-bold text-[11px]">
                  {t.unfiltered.matureBadge}
                </span>
              </>
            )}
          </div>

          {/* Follow & Moderation Controls */}
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              transition={SPRING_SNAPPY}
              aria-pressed={discussion.isFollowed}
              aria-label={`${discussion.isFollowed ? t.unfiltered.followingDiscussion : t.unfiltered.followDiscussion}: ${discussionTitle}`}
              onClick={() => void onToggleFollow(discussion.id)}
              className={`min-h-[44px] md:min-h-[38px] px-3 py-1.5 rounded-xl border-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors touch-manipulation ${
                discussion.isFollowed
                  ? 'bg-[#FFD659] text-[#14141F] border-[#14141F] shadow-[2px_2px_0_#14141F] dark:bg-[#57E6B1] dark:text-[#14141F]'
                  : 'bg-white dark:bg-[#17152B] text-[#14141F] dark:text-slate-200 border-[#14141F] dark:border-white/25 hover:bg-[#FAF6F0] dark:hover:bg-[#23203A]'
              }`}
            >
              {discussion.isFollowed ? (
                <BellRing className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Bell className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {discussion.isFollowed
                  ? t.unfiltered.followingDiscussion
                  : t.unfiltered.followDiscussion}
              </span>
              <span className="font-mono text-[11px] opacity-80">
                ({discussion.followersCount})
              </span>
            </motion.button>

            {!isOwnDiscussion && (
              <>
                <button
                  type="button"
                  onClick={() => void onHideContent('discussion', discussion.id)}
                  aria-label={`${t.unfiltered.hideContent}: ${discussionTitle}`}
                  title={t.unfiltered.hideContent}
                  className="min-h-[44px] min-w-[44px] md:min-h-[38px] md:min-w-0 px-2.5 rounded-xl border-2 border-[#14141F]/20 dark:border-white/20 bg-white dark:bg-[#17152B] text-slate-700 dark:text-slate-200 hover:bg-[#FAF6F0] dark:hover:bg-[#23203A] text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors touch-manipulation"
                >
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">{t.unfiltered.hideContent}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onBlockAuthor(discussion.authorId)}
                  aria-label={`${t.unfiltered.blockAuthor} ${discussion.authorName}`}
                  title={t.unfiltered.blockAuthor}
                  className="min-h-[44px] min-w-[44px] md:min-h-[38px] md:min-w-0 px-2.5 rounded-xl border-2 border-[#14141F]/20 dark:border-white/20 bg-white dark:bg-[#17152B] text-slate-700 dark:text-slate-200 hover:bg-[#FFE3EA] hover:text-[#C81E4B] hover:border-[#C81E4B] dark:hover:bg-[#3A1624] text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors touch-manipulation"
                >
                  <ShieldBan className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">{t.unfiltered.blockAuthor}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onReportContent({
                      targetId: discussion.id,
                      targetType: 'discussion',
                      targetAuthorId: discussion.authorId,
                      targetExcerpt: discussionTitle,
                    })
                  }
                  aria-label={`${t.unfiltered.report}: ${discussionTitle}`}
                  title={t.unfiltered.report}
                  className="min-h-[44px] min-w-[44px] md:min-h-[38px] md:min-w-[38px] rounded-xl border-2 border-[#14141F]/20 dark:border-white/20 bg-white dark:bg-[#17152B] text-slate-600 dark:text-slate-300 hover:text-[#C81E4B] hover:border-[#C81E4B] hover:bg-[#FFE3EA] dark:hover:bg-[#3A1624] inline-flex items-center justify-center cursor-pointer transition-colors touch-manipulation"
                >
                  <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            data-testid="discussion-category-badge"
            data-category-id={categoryMeta.id}
            className={`px-2.5 py-0.5 rounded-lg border-2 text-[11px] font-bold inline-flex items-center ${categoryMeta.badgeClass}`}
          >
            {categoryMeta.label[locale]}
          </span>
          {discussion.isDailyQuestion && (
            <span
              data-testid="discussion-daily-badge"
              className="px-2.5 py-0.5 rounded-lg border-2 border-[#14141F] bg-[#FFD659] text-[#14141F] text-[11px] font-bold inline-flex items-center gap-1 shadow-[1px_1px_0_#14141F]"
            >
              <Sparkles className="w-3 h-3" aria-hidden="true" />
              <span>{t.unfiltered.dailyQuestionBadge}</span>
            </span>
          )}
        </div>

        <h3 className="font-display text-lg font-bold leading-snug text-[#14141F] dark:text-white">
          {discussionTitle}
        </h3>
      </div>

      {/* Prompt Body */}
      <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
        {localize(discussion.prompt)}
      </p>

      {/* Discussion Reactions + Reply Counter */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          {REACTION_ITEMS.map(({ kind, Icon }) => {
            const active = discussion.userReaction === kind;
            const count = discussion.reactions[kind] ?? 0;
            return (
              <motion.button
                key={kind}
                type="button"
                aria-pressed={active}
                aria-label={`${t.vibe.reactions[kind]} (${count})`}
                whileTap={{ scale: 0.92 }}
                transition={SPRING_SNAPPY}
                onClick={() => void onToggleReaction('discussion', discussion.id, kind)}
                className={`min-h-[44px] min-w-[44px] md:min-h-[40px] md:min-w-0 px-3 py-1.5 rounded-xl border-2 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer tabular-nums transition-colors touch-manipulation ${
                  active
                    ? 'bg-[#DCD0FF] text-[#14141F] border-[#14141F] shadow-[2px_2px_0_#14141F] dark:bg-[#6E44FF] dark:text-white dark:border-white/30'
                    : 'bg-[#FAF6F0] dark:bg-[#17152B] text-slate-700 dark:text-slate-200 border-[#14141F]/20 dark:border-white/20 hover:border-[#14141F]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{count}</span>
              </motion.button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 text-xs font-bold text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <MessageSquare className="w-3.5 h-3.5 text-[#6E44FF] dark:text-[#57E6B1]" aria-hidden="true" />
            <span>{formatReplyCountLabel(discussion.replyCount, locale)}</span>
          </span>
          <span aria-hidden="true" className="opacity-40">
            ·
          </span>
          <span className="tabular-nums opacity-85">
            {formatFollowerCountLabel(discussion.followersCount, locale)}
          </span>
        </div>
      </div>

      {/* Comments & Replies Thread */}
      <div className="pt-3 border-t-2 border-[#14141F]/10 dark:border-white/10 space-y-3">
        {threadedComments.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 italic">
            {t.unfiltered.noCommentsYet}
          </p>
        ) : (
          <div className="space-y-3">
            {threadedComments.map((comment) => renderCommentNode(comment, 0))}
          </div>
        )}

        {/* Top-level Comment Composer */}
        <div className="space-y-1.5 pt-1">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <label htmlFor={`opinion-${discussion.id}`} className="sr-only">
              {t.unfiltered.opinionPlaceholder}
            </label>
            <input
              id={`opinion-${discussion.id}`}
              type="text"
              maxLength={MAX_DISCUSSION_COMMENT_LENGTH}
              value={commentDraft}
              onChange={(e) => {
                setCommentDraft(e.target.value);
                if (commentError) setCommentError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleSubmitTopComment();
                }
              }}
              placeholder={t.unfiltered.opinionPlaceholder}
              className="w-full sm:flex-1 min-h-[44px] px-3.5 rounded-xl border-2 border-[#14141F]/25 dark:border-white/20 bg-[#FAF6F0] dark:bg-[#17152B] text-base sm:text-xs text-[#14141F] dark:text-white"
            />
            <motion.button
              type="button"
              disabled={submittingComment}
              whileTap={{ scale: 0.95 }}
              transition={SPRING_SNAPPY}
              onClick={() => void handleSubmitTopComment()}
              className="vibe-btn-brutal min-h-[44px] min-w-[44px] px-4 rounded-xl bg-[#6E44FF] hover:bg-[#5D34EC] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap touch-manipulation disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.unfiltered.shareOpinion}</span>
            </motion.button>
          </div>
          {commentError && (
            <p role="alert" className="text-xs font-semibold text-[#C81E4B] dark:text-[#FF7A96]">
              {commentError}
            </p>
          )}
        </div>
      </div>
    </motion.article>
  );
}
