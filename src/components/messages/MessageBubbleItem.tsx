import { useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  CheckCheck,
  Copy,
  CornerUpLeft,
  Download,
  FileText,
  Forward,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  SmilePlus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { formatFileSize } from '../../logic/chatMedia';
import {
  canEditDirectMessage,
  formatMessageClock,
  resolveDeliveryStatus,
} from '../../logic/messages';
import type { TranslationDictionary } from '../../i18n/translations';
import type { DirectMessage, Locale } from '../../types/vibe';
import { EmojiPickerPanel } from './EmojiPickerPanel';
import { MessageReactionPills, QuickReactionPopover } from './MessageReactionBar';
import { VoiceMessageBubble } from './VoiceMessageBubble';

interface MessageBubbleItemProps {
  message: DirectMessage;
  isMine: boolean;
  currentUserId: string;
  locale: Locale;
  t: TranslationDictionary;
  isHighlighted: boolean;
  isActionOpen: boolean;
  isFullEmojiOpen: boolean;
  onOpenActionMenu: () => void;
  onCloseMenus: () => void;
  onToggleFullEmojiPicker: () => void;
  onToggleReaction: (emoji: string) => void;
  onReply: () => void;
  onCopy: () => void;
  onForward: () => void;
  onTogglePin: () => void;
  onStartEdit: () => void;
  onDelete: () => void;
  onJumpToMessage: (messageId: string) => void;
  onOpenImageLightbox: (image: { url: string; name: string; sizeBytes: number }) => void;
  onJumpToVibePost: () => void;
}

export function MessageBubbleItem({
  message,
  isMine,
  currentUserId,
  locale,
  t,
  isHighlighted,
  isActionOpen,
  isFullEmojiOpen,
  onOpenActionMenu,
  onCloseMenus,
  onToggleFullEmojiPicker,
  onToggleReaction,
  onReply,
  onCopy,
  onForward,
  onTogglePin,
  onStartEdit,
  onDelete,
  onJumpToMessage,
  onOpenImageLightbox,
  onJumpToVibePost,
}: MessageBubbleItemProps) {
  const longPressTimerRef = useRef<number | null>(null);
  const [longPressTriggered, setLongPressTriggered] = useState(false);

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  if (message.status === 'deleted') {
    return (
      <div
        id={`dm-msg-${message.id}`}
        className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
      >
        <div className="px-3.5 py-2 rounded-2xl border border-dashed border-[#14141F]/25 dark:border-white/20 bg-white/60 dark:bg-white/5 text-xs italic text-slate-500 dark:text-slate-400">
          {t.messages.deletedPlaceholder}
        </div>
      </div>
    );
  }

  const deliveryStatus = resolveDeliveryStatus(message);
  const canEdit = canEditDirectMessage(message, currentUserId);
  const myActiveEmojis = new Set<string>();
  if (message.reactions) {
    for (const [emoji, users] of Object.entries(message.reactions)) {
      if (users.includes(currentUserId)) myActiveEmojis.add(emoji);
    }
  }

  return (
    <motion.div
      id={`dm-msg-${message.id}`}
      data-testid={`dm-bubble-${message.id}`}
      initial={{ opacity: 0, y: 8, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      className={`group flex flex-col w-full min-w-0 ${isMine ? 'items-end' : 'items-start'} ${
        isHighlighted
          ? 'ring-2 ring-[#FFD86B] bg-[#FFD86B]/15 rounded-3xl p-1.5 -m-1.5 transition-all'
          : ''
      }`}
    >
      <div
        onContextMenu={(e) => {
          e.preventDefault();
          onOpenActionMenu();
        }}
        onTouchStart={() => {
          setLongPressTriggered(false);
          clearLongPress();
          longPressTimerRef.current = window.setTimeout(() => {
            setLongPressTriggered(true);
            onOpenActionMenu();
          }, 450);
        }}
        onTouchMove={clearLongPress}
        onTouchEnd={() => {
          clearLongPress();
          if (longPressTriggered) {
            setLongPressTriggered(false);
          }
        }}
        className={`relative max-w-[92%] sm:max-w-[74%] min-w-0 flex items-end gap-1.5 ${
          isMine ? 'flex-row-reverse' : 'flex-row'
        }`}
      >
        {/* Main Bubble */}
        <div
          className={`min-w-0 max-w-full rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed break-words transition-shadow ${
            isMine
              ? 'bg-gradient-to-br from-[#FF5E84] via-[#E83A6D] to-[#C8265E] text-white border-2 border-[#14141F] dark:border-white/15 shadow-[2.5px_2.5px_0_#14141F] dark:shadow-[0_6px_20px_rgba(217,38,98,0.28)]'
              : 'bg-[#F4EEFF] dark:bg-[#23203E] text-[#14141F] dark:text-slate-100 border-2 border-[#14141F] dark:border-white/12 shadow-[2.5px_2.5px_0_#14141F] dark:shadow-[0_4px_16px_rgba(8,6,24,0.35)]'
          }`}
        >
          {/* Forwarded Tag */}
          {message.forwardedFrom && (
            <div
              className={`mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide ${
                isMine ? 'text-white/85' : 'text-[#6D28D9] dark:text-[#C4B5FD]'
              }`}
            >
              <Forward className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>
                {t.messages.forwardedTag} {message.forwardedFrom.originalSenderName}
              </span>
            </div>
          )}

          {/* Pinned Tag */}
          {message.isPinned && (
            <div
              className={`mb-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                isMine
                  ? 'bg-white/20 text-white'
                  : 'bg-[#FFD86B] text-[#14141F] border border-[#14141F]/30'
              }`}
            >
              <Pin className="w-2.5 h-2.5" aria-hidden="true" />
              <span>{t.messages.pinnedBadge}</span>
            </div>
          )}

          {/* Reply Quote Block */}
          {message.replyTo && (
            <button
              type="button"
              onClick={() => onJumpToMessage(message.replyTo!.messageId)}
              className={`w-full min-w-0 overflow-hidden mb-2 text-left rounded-xl px-2.5 py-1.5 border-l-4 cursor-pointer transition-colors ${
                isMine
                  ? 'bg-black/15 border-white/80 text-white/95 hover:bg-black/25'
                  : 'bg-white/80 dark:bg-[#16142A] border-[#8B5CF6] text-[#14141F] dark:text-slate-200 hover:bg-white dark:hover:bg-[#1B1834]'
              }`}
            >
              <p className="text-[10px] font-extrabold truncate">
                {message.replyTo.senderName}
              </p>
              <p className="text-[11px] opacity-85 truncate">{message.replyTo.excerpt}</p>
            </button>
          )}

          {/* Rich Attachments */}
          {(() => {
            const imageAtt = message.attachment?.kind === 'image' ? message.attachment : null;
            if (!imageAtt) return null;
            return (
              <button
                type="button"
                onClick={() =>
                  onOpenImageLightbox({
                    url: imageAtt.url,
                    name: imageAtt.name,
                    sizeBytes: imageAtt.sizeBytes,
                  })
                }
                aria-label={`${t.messages.openImageFullscreen}: ${imageAtt.name}`}
                className="block w-full mb-2 rounded-xl overflow-hidden border-2 border-[#14141F]/80 dark:border-white/20 cursor-pointer touch-manipulation group/img"
              >
                <img
                  src={imageAtt.url}
                  alt={imageAtt.name}
                  loading="lazy"
                  className="w-full max-w-[280px] max-h-[240px] object-cover group-hover/img:scale-[1.02] transition-transform duration-200"
                />
              </button>
            );
          })()}

          {message.attachment?.kind === 'video' && (
            <div className="mb-2 rounded-xl overflow-hidden border-2 border-[#14141F]/80 dark:border-white/20 bg-black/90 w-full max-w-[300px]">
              <video
                src={message.attachment.url}
                controls
                playsInline
                preload="metadata"
                className="w-full max-h-[240px] block"
              />
              <div className="px-2.5 py-1 bg-black/75 text-white text-[10px] font-mono flex items-center justify-between gap-2">
                <span className="truncate">{message.attachment.name}</span>
                <span className="shrink-0 opacity-80">
                  {formatFileSize(message.attachment.sizeBytes, locale)}
                </span>
              </div>
            </div>
          )}

          {message.attachment?.kind === 'document' && (
            <div
              className={`mb-2 rounded-xl border-2 p-2.5 flex items-center gap-2.5 w-full max-w-[290px] ${
                isMine
                  ? 'border-white/30 bg-white/15 text-white'
                  : 'border-[#14141F]/25 dark:border-white/15 bg-white dark:bg-[#191730] text-[#14141F] dark:text-white'
              }`}
            >
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  isMine ? 'bg-white text-[#D92662]' : 'bg-[#EFE8FF] dark:bg-[#2F2B52] text-[#6D28D9] dark:text-[#C4B5FD]'
                }`}
              >
                <FileText className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-extrabold truncate">{message.attachment.name}</p>
                <p className="text-[10px] font-mono opacity-80">
                  {message.attachment.extension} ·{' '}
                  {formatFileSize(message.attachment.sizeBytes, locale)}
                </p>
              </div>
              <a
                href={message.attachment.url}
                download={message.attachment.name}
                aria-label={`${t.messages.downloadDocument}: ${message.attachment.name}`}
                className={`min-w-[36px] min-h-[36px] rounded-xl inline-flex items-center justify-center shrink-0 transition-transform active:scale-95 ${
                  isMine
                    ? 'bg-white text-[#D92662]'
                    : 'bg-[#14141F] dark:bg-white text-white dark:text-[#14141F]'
                }`}
              >
                <Download className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          )}

          {message.attachment?.kind === 'audio' && (
            <div className="mb-1.5">
              <VoiceMessageBubble
                url={message.attachment.url}
                durationSec={message.attachment.durationSec}
                waveform={message.attachment.waveform}
                isMine={isMine}
                playLabel={t.messages.playVoiceNote}
                pauseLabel={t.messages.pauseVoiceNote}
                voiceNoteLabel={t.messages.voiceNoteLabel}
                playbackErrorLabel={t.messages.voicePlaybackError}
                playbackSpeedLabel={t.messages.playbackSpeedLabel}
              />
            </div>
          )}

          {message.attachment?.kind === 'vibe_post' && (
            <button
              type="button"
              onClick={onJumpToVibePost}
              className={`w-full min-w-0 overflow-hidden mb-2 text-left rounded-xl border-2 p-2.5 cursor-pointer transition-transform active:scale-[0.99] max-w-[290px] ${
                isMine
                  ? 'border-white/35 bg-white/15 text-white hover:bg-white/20'
                  : 'border-[#14141F]/25 dark:border-white/15 bg-white dark:bg-[#191730] text-[#14141F] dark:text-white hover:bg-[#FAF6F0] dark:hover:bg-[#1E1C36]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider opacity-90">
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  {message.attachment.communityName}
                </span>
              </div>
              <p className="text-xs font-extrabold">{message.attachment.authorName}</p>
              <p className="text-xs opacity-90 line-clamp-3 mt-0.5">{message.attachment.excerpt}</p>
              {message.attachment.imageUrl && (
                <img
                  src={message.attachment.imageUrl}
                  alt={message.attachment.authorName}
                  loading="lazy"
                  className="mt-2 w-full h-28 object-cover rounded-lg border border-black/15"
                />
              )}
            </button>
          )}

          {/* Body Text */}
          {message.body && <p className="whitespace-pre-wrap">{message.body}</p>}

          {/* Clock Time + Edited + Delivery/Read Ticks */}
          <div
            className={`mt-1.5 flex items-center justify-end gap-1.5 text-[10px] font-mono ${
              isMine ? 'text-white/85' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {message.editedAt && <span className="italic">{t.messages.editedTag}</span>}
            <span className="tabular-nums">{formatMessageClock(message.createdAt, locale)}</span>
            {isMine && (
              <span
                className="inline-flex items-center"
                title={
                  deliveryStatus === 'read'
                    ? t.messages.readLabel
                    : deliveryStatus === 'delivered'
                    ? t.messages.deliveredLabel
                    : t.messages.sentLabel
                }
                aria-label={
                  deliveryStatus === 'read'
                    ? t.messages.readLabel
                    : deliveryStatus === 'delivered'
                    ? t.messages.deliveredLabel
                    : t.messages.sentLabel
                }
              >
                {deliveryStatus === 'sent' ? (
                  <Check className="w-3.5 h-3.5 text-white/80" aria-hidden="true" />
                ) : deliveryStatus === 'delivered' ? (
                  <CheckCheck className="w-3.5 h-3.5 text-white/80" aria-hidden="true" />
                ) : (
                  <CheckCheck className="w-3.5 h-3.5 text-[#57E6B1]" aria-hidden="true" />
                )}
              </span>
            )}
          </div>
        </div>

        {/* Accessible Hover / Focus Quick Action Trigger */}
        <div className="flex items-center gap-0.5 shrink-0 opacity-85 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={onOpenActionMenu}
            aria-label={t.messages.messageActionsMenu}
            aria-expanded={isActionOpen}
            data-testid={`dm-actions-trigger-${message.id}`}
            className="min-w-[34px] min-h-[34px] rounded-xl border border-[#14141F]/20 dark:border-white/15 bg-white dark:bg-[#23203E] text-slate-600 dark:text-slate-200 hover:text-[#14141F] dark:hover:text-white inline-flex items-center justify-center cursor-pointer shadow-sm touch-manipulation"
          >
            <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onReply}
            aria-label={t.messages.replyAction}
            className="hidden sm:inline-flex min-w-[34px] min-h-[34px] rounded-xl border border-[#14141F]/20 dark:border-white/15 bg-white dark:bg-[#23203E] text-slate-600 dark:text-slate-200 hover:text-[#D92662] dark:hover:text-[#FF7A96] items-center justify-center cursor-pointer shadow-sm"
          >
            <CornerUpLeft className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onOpenActionMenu}
            aria-label={t.messages.reactToMessage}
            className="hidden sm:inline-flex min-w-[34px] min-h-[34px] rounded-xl border border-[#14141F]/20 dark:border-white/15 bg-white dark:bg-[#23203E] text-slate-600 dark:text-slate-200 hover:text-[#D92662] dark:hover:text-[#FF7A96] items-center justify-center cursor-pointer shadow-sm"
          >
            <SmilePlus className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Reaction Pills */}
      <MessageReactionPills
        reactions={message.reactions}
        currentUserId={currentUserId}
        isMine={isMine}
        onToggleReaction={onToggleReaction}
      />

      {/* Action Menu + Quick Reactions */}
      {isActionOpen && (
        <div
          data-testid={`dm-action-menu-${message.id}`}
          className={`mt-1.5 flex flex-col gap-1.5 max-w-full ${
            isMine ? 'items-end' : 'items-start'
          }`}
        >
          <QuickReactionPopover
            isMine={isMine}
            activeEmojisByMe={myActiveEmojis}
            moreLabel={t.messages.moreReactions}
            onPickEmoji={(emoji) => {
              onToggleReaction(emoji);
              onCloseMenus();
            }}
            onOpenFullPicker={onToggleFullEmojiPicker}
          />

          <div
            role="menu"
            aria-label={t.messages.messageActionsMenu}
            className="flex flex-wrap items-center gap-1 rounded-2xl border-2 border-[#14141F] dark:border-white/20 bg-white dark:bg-[#1E1C36] p-1.5 shadow-[3px_3px_0_#14141F] dark:shadow-[0_10px_24px_rgba(0,0,0,0.5)]"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onReply();
                onCloseMenus();
              }}
              className="min-h-[34px] px-2.5 rounded-xl text-xs font-bold text-[#14141F] dark:text-white hover:bg-[#FAF6F0] dark:hover:bg-white/10 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CornerUpLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.messages.replyAction}</span>
            </button>

            {message.body && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onCopy();
                  onCloseMenus();
                }}
                className="min-h-[34px] px-2.5 rounded-xl text-xs font-bold text-[#14141F] dark:text-white hover:bg-[#FAF6F0] dark:hover:bg-white/10 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.messages.copyAction}</span>
              </button>
            )}

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onForward();
                onCloseMenus();
              }}
              className="min-h-[34px] px-2.5 rounded-xl text-xs font-bold text-[#14141F] dark:text-white hover:bg-[#FAF6F0] dark:hover:bg-white/10 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Forward className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.messages.forwardAction}</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onTogglePin();
                onCloseMenus();
              }}
              className="min-h-[34px] px-2.5 rounded-xl text-xs font-bold text-[#14141F] dark:text-white hover:bg-[#FAF6F0] dark:hover:bg-white/10 inline-flex items-center gap-1.5 cursor-pointer"
            >
              {message.isPinned ? (
                <PinOff className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Pin className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{message.isPinned ? t.messages.unpinAction : t.messages.pinAction}</span>
            </button>

            {canEdit && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onStartEdit();
                  onCloseMenus();
                }}
                className="min-h-[34px] px-2.5 rounded-xl text-xs font-bold text-[#14141F] dark:text-white hover:bg-[#FAF6F0] dark:hover:bg-white/10 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.messages.editAction}</span>
              </button>
            )}

            {isMine && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onDelete();
                  onCloseMenus();
                }}
                className="min-h-[34px] px-2.5 rounded-xl text-xs font-bold text-[#C81E4B] dark:text-[#FF7A96] hover:bg-[#FFE8EE] dark:hover:bg-[#3A2246] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.messages.deleteMessage}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Full Emoji Picker Popover */}
      {isFullEmojiOpen && (
        <div className="mt-2 w-[300px] sm:w-[330px] max-w-full z-30">
          <EmojiPickerPanel
            locale={locale}
            searchPlaceholder={t.messages.emojiSearchPlaceholder}
            noResultsLabel={t.messages.emojiNoResults}
            closeLabel={t.messages.closeLightbox}
            ariaLabel={t.messages.reactToMessage}
            compact
            onSelect={(emoji) => {
              onToggleReaction(emoji);
              onCloseMenus();
            }}
            onClose={onCloseMenus}
          />
        </div>
      )}
    </motion.div>
  );
}
