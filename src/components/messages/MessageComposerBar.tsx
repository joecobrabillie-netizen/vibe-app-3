import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import {
  Check,
  ExternalLink,
  FileText,
  Film,
  Image as ImageIcon,
  Loader2,
  Mic,
  Paperclip,
  RotateCcw,
  Send,
  Shield,
  Smile,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { formatDuration, formatFileSize } from '../../logic/chatMedia';
import type { RecordedVoiceNote } from '../../hooks/useVoiceRecorder';
import type { TranslationDictionary } from '../../i18n/translations';
import type {
  DirectMessage,
  DirectMessageAttachment,
  DirectMessageReplySnapshot,
  Locale,
} from '../../types/vibe';
import { EmojiPickerPanel } from './EmojiPickerPanel';
import { VoiceMessageBubble } from './VoiceMessageBubble';

export type PendingComposerAttachment =
  | {
      kind: 'image' | 'video' | 'document';
      file: File;
      previewUrl?: string;
      name: string;
      extension: string;
      sizeBytes: number;
      mimeType: string;
    }
  | {
      kind: 'vibe_post';
      attachment: Extract<DirectMessageAttachment, { kind: 'vibe_post' }>;
    };

interface MessageComposerBarProps {
  canSend: boolean;
  blockReasonNotice: string | null;
  draft: string;
  onDraftChange: (value: string) => void;
  replyTo: DirectMessageReplySnapshot | null;
  onCancelReply: () => void;
  editingMessage: DirectMessage | null;
  onCancelEdit: () => void;
  pendingAttachment: PendingComposerAttachment | null;
  onClearAttachment: () => void;
  onPickMediaFile: (kind: 'image' | 'video' | 'document', file: File) => void;
  onOpenSharePostModal: () => void;
  isUploading: boolean;
  composerError: string | null;
  onClearError: () => void;
  onSubmit: () => Promise<void>;
  isRecording: boolean;
  micBlocked: boolean;
  elapsedSec: number;
  liveBars: number[];
  voicePreviewNote: RecordedVoiceNote | null;
  onStartRecording: () => Promise<void>;
  onStopToPreview: () => Promise<void>;
  onCancelRecording: () => void;
  onDiscardVoicePreview: () => void;
  onSendVoicePreview: () => Promise<void>;
  onClearMicBlocked: () => void;
  locale: Locale;
  t: TranslationDictionary;
}

export function MessageComposerBar({
  canSend,
  blockReasonNotice,
  draft,
  onDraftChange,
  replyTo,
  onCancelReply,
  editingMessage,
  onCancelEdit,
  pendingAttachment,
  onClearAttachment,
  onPickMediaFile,
  onOpenSharePostModal,
  isUploading,
  composerError,
  onClearError,
  onSubmit,
  isRecording,
  micBlocked,
  elapsedSec,
  liveBars,
  voicePreviewNote,
  onStartRecording,
  onStopToPreview,
  onCancelRecording,
  onDiscardVoicePreview,
  onSendVoicePreview,
  onClearMicBlocked,
  locale,
  t,
}: MessageComposerBarProps) {
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const docInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(128, Math.max(42, el.scrollHeight))}px`;
  }, [draft, editingMessage]);

  useEffect(() => {
    if (replyTo || editingMessage) {
      textareaRef.current?.focus();
    }
  }, [replyTo, editingMessage]);

  if (!canSend) {
    return (
      <div className="shrink-0 p-3 sm:p-4 border-t-2 border-[#14141F]/12 dark:border-white/10 bg-[#FAF6F0] dark:bg-[#16142A]">
        <div className="rounded-2xl border-2 border-[#14141F]/30 dark:border-white/15 bg-white dark:bg-[#23203E] px-3.5 py-2.5 flex items-center gap-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
          <Shield className="w-4 h-4 text-[#D92662] dark:text-[#FF7A96] shrink-0" aria-hidden="true" />
          <span>{blockReasonNotice || t.messages.mutualsOnlyNotice}</span>
        </div>
      </div>
    );
  }

  const handleFileChange = (
    kind: 'image' | 'video' | 'document',
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setAttachMenuOpen(false);
    if (!file) return;
    onPickMediaFile(kind, file);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isUploading && (draft.trim() || pendingAttachment)) {
        void onSubmit();
      }
    }
  };

  const canSendPayload = Boolean(
    !isUploading && (draft.trim().length > 0 || pendingAttachment !== null)
  );

  return (
    <div className="shrink-0 p-2.5 sm:p-3.5 pb-[calc(0.65rem+env(safe-area-inset-bottom))] border-t-2 border-[#14141F]/12 dark:border-white/10 bg-white/95 dark:bg-[#191730]/95 backdrop-blur-sm space-y-2 relative">
      {/* Hidden File Inputs */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={(e) => handleFileChange('image', e)}
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime"
        className="hidden"
        onChange={(e) => handleFileChange('video', e)}
      />
      <input
        ref={docInputRef}
        type="file"
        accept=".pdf,.txt,.csv,.zip,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
        className="hidden"
        onChange={(e) => handleFileChange('document', e)}
      />

      {/* Emoji Picker Popover */}
      {emojiPickerOpen && (
        <div className="w-full max-w-md">
          <EmojiPickerPanel
            locale={locale}
            searchPlaceholder={t.messages.emojiSearchPlaceholder}
            noResultsLabel={t.messages.emojiNoResults}
            closeLabel={t.messages.closeLightbox}
            ariaLabel={t.messages.pickEmoji}
            compact
            onSelect={(emoji) => {
              onDraftChange(`${draft}${emoji}`);
              onClearError();
            }}
            onClose={() => setEmojiPickerOpen(false)}
          />
        </div>
      )}

      {/* Attach Menu Popover */}
      {attachMenuOpen && (
        <div
          role="menu"
          aria-label={t.messages.attachMedia}
          data-testid="dm-attach-menu"
          className="rounded-2xl border-2 border-[#14141F] dark:border-white/20 bg-[#FAF6F0] dark:bg-[#23203E] p-1.5 shadow-[3px_3px_0_#14141F] dark:shadow-[0_12px_28px_rgba(0,0,0,0.5)] grid grid-cols-2 sm:grid-cols-4 gap-1.5"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => imageInputRef.current?.click()}
            className="min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#191730] border border-[#14141F]/20 dark:border-white/15 hover:border-[#FF4D79] text-xs font-extrabold text-[#14141F] dark:text-white inline-flex items-center gap-2 cursor-pointer touch-manipulation"
          >
            <ImageIcon className="w-4 h-4 text-[#D92662] dark:text-[#FF7A96]" aria-hidden="true" />
            <span>{t.messages.attachPhoto}</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => videoInputRef.current?.click()}
            className="min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#191730] border border-[#14141F]/20 dark:border-white/15 hover:border-[#8B5CF6] text-xs font-extrabold text-[#14141F] dark:text-white inline-flex items-center gap-2 cursor-pointer touch-manipulation"
          >
            <Film className="w-4 h-4 text-[#7C3AED] dark:text-[#A78BFA]" aria-hidden="true" />
            <span>{t.messages.attachVideo}</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => docInputRef.current?.click()}
            className="min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#191730] border border-[#14141F]/20 dark:border-white/15 hover:border-[#34D399] text-xs font-extrabold text-[#14141F] dark:text-white inline-flex items-center gap-2 cursor-pointer touch-manipulation"
          >
            <FileText className="w-4 h-4 text-[#059669] dark:text-[#57E6B1]" aria-hidden="true" />
            <span>{t.messages.attachDocument}</span>
          </button>

          <button
            type="button"
            role="menuitem"
            data-testid="dm-attach-vibe-post-btn"
            onClick={() => {
              setAttachMenuOpen(false);
              onOpenSharePostModal();
            }}
            className="min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#191730] border border-[#14141F]/20 dark:border-white/15 hover:border-[#FF4D79] text-xs font-extrabold text-[#14141F] dark:text-white inline-flex items-center gap-2 cursor-pointer touch-manipulation"
          >
            <Sparkles className="w-4 h-4 text-[#D92662] dark:text-[#FFD86B]" aria-hidden="true" />
            <span>{t.messages.attachVibePost}</span>
          </button>
        </div>
      )}

      {/* Mic Blocked Notice */}
      {micBlocked && (
        <div
          role="alert"
          className="rounded-2xl border-2 border-[#14141F] dark:border-white/20 bg-[#FFF3CD] dark:bg-[#2E2542] px-3 py-2 flex items-center justify-between gap-2 text-xs font-bold text-[#14141F] dark:text-amber-200"
        >
          <span className="min-w-0">{t.messages.micBlockedBanner}</span>
          <div className="flex items-center gap-1.5 shrink-0">
            {typeof window !== 'undefined' && (
              <a
                href={window.location.href}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 rounded-xl bg-[#14141F] text-white text-[11px] font-extrabold inline-flex items-center gap-1"
              >
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
                <span>{t.messages.openFullscreenTab}</span>
              </a>
            )}
            <button
              type="button"
              onClick={onClearMicBlocked}
              aria-label={t.messages.dismissBanner}
              className="w-7 h-7 rounded-lg inline-flex items-center justify-center hover:bg-black/10 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Error Strip */}
      {composerError && (
        <div
          role="alert"
          className="rounded-xl border border-[#C81E4B]/40 bg-[#FFE8EE] dark:bg-[#3A2246] px-3 py-1.5 flex items-center justify-between gap-2 text-xs font-bold text-[#9F1239] dark:text-[#FF9EBB]"
        >
          <span>{composerError}</span>
          <button
            type="button"
            onClick={onClearError}
            aria-label={t.messages.dismissBanner}
            className="w-6 h-6 rounded-full inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Replying-to or Editing Strip */}
      {editingMessage ? (
        <div
          data-testid="dm-editing-banner"
          className="rounded-2xl border-2 border-[#8B5CF6] bg-[#EFE8FF] dark:bg-[#282247] px-3 py-2 flex items-center justify-between gap-2"
        >
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold text-[#6D28D9] dark:text-[#C4B5FD]">
              {t.messages.editingMessageLabel}
            </p>
            <p className="text-xs text-[#14141F] dark:text-slate-200 truncate">
              {editingMessage.body}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancelEdit}
            aria-label={t.messages.cancelEdit}
            className="min-w-[32px] min-h-[32px] rounded-xl inline-flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      ) : replyTo ? (
        <div
          data-testid="dm-reply-banner"
          className="rounded-2xl border-2 border-[#14141F]/20 dark:border-white/15 border-l-4 border-l-[#FF4D79] bg-[#FAF6F0] dark:bg-[#23203E] px-3 py-2 flex items-center justify-between gap-2"
        >
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold text-[#D92662] dark:text-[#FF7A96]">
              {t.messages.replyingToLabel} {replyTo.senderName}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 truncate">{replyTo.excerpt}</p>
          </div>
          <button
            type="button"
            onClick={onCancelReply}
            aria-label={t.messages.cancelReply}
            className="min-w-[32px] min-h-[32px] rounded-xl inline-flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {/* Pending Attachment Preview */}
      {pendingAttachment && (
        <div
          data-testid="dm-pending-attachment"
          className="rounded-2xl border-2 border-[#14141F] dark:border-white/20 bg-[#FAF6F0] dark:bg-[#23203E] p-2.5 flex items-center justify-between gap-3"
        >
          {pendingAttachment.kind === 'image' ? (
            <div className="flex items-center gap-2.5 min-w-0">
              {pendingAttachment.previewUrl && (
                <img
                  src={pendingAttachment.previewUrl}
                  alt={pendingAttachment.name}
                  className="w-14 h-14 rounded-xl object-cover border border-[#14141F]/30 shrink-0"
                />
              )}
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#14141F] dark:text-white truncate">
                  {pendingAttachment.name}
                </p>
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {formatFileSize(pendingAttachment.sizeBytes, locale)}
                </p>
              </div>
            </div>
          ) : pendingAttachment.kind === 'video' ? (
            <div className="flex items-center gap-2.5 min-w-0">
              {pendingAttachment.previewUrl && (
                <video
                  src={pendingAttachment.previewUrl}
                  muted
                  playsInline
                  className="w-16 h-14 rounded-xl object-cover border border-[#14141F]/30 bg-black shrink-0"
                />
              )}
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#14141F] dark:text-white truncate">
                  {pendingAttachment.name}
                </p>
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {pendingAttachment.extension} ·{' '}
                  {formatFileSize(pendingAttachment.sizeBytes, locale)}
                </p>
              </div>
            </div>
          ) : pendingAttachment.kind === 'document' ? (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-[#EFE8FF] dark:bg-[#2E2952] text-[#6D28D9] dark:text-[#C4B5FD] flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#14141F] dark:text-white truncate">
                  {pendingAttachment.name}
                </p>
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {pendingAttachment.extension} ·{' '}
                  {formatFileSize(pendingAttachment.sizeBytes, locale)}
                </p>
              </div>
            </div>
          ) : pendingAttachment.kind === 'vibe_post' ? (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#FCE8F2] dark:bg-[#3A2246] text-[#D92662] dark:text-[#FF7A96] flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#14141F] dark:text-white truncate">
                  {pendingAttachment.attachment.authorName} ·{' '}
                  {pendingAttachment.attachment.communityName}
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                  {pendingAttachment.attachment.excerpt}
                </p>
              </div>
            </div>
          ) : null}

          <button
            type="button"
            onClick={onClearAttachment}
            aria-label={t.messages.removeAttachment}
            className="min-w-[36px] min-h-[36px] rounded-xl border border-[#14141F]/25 dark:border-white/20 bg-white dark:bg-[#191730] text-[#14141F] dark:text-white inline-flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Voice Recording Bar OR Voice Preview Bar OR Standard Text Composer */}
      {isRecording ? (
        <div
          data-testid="dm-voice-recording-bar"
          className="rounded-2xl border-2 border-[#14141F] dark:border-[#FF5E84]/60 bg-[#FFF3F6] dark:bg-[#281E3B] px-3 py-2 flex items-center gap-2.5"
        >
          <span className="w-3 h-3 rounded-full bg-[#D92662] animate-ping shrink-0" aria-hidden="true" />
          <div className="min-w-[60px] text-xs font-mono font-extrabold text-[#D92662] dark:text-[#FF7A96] tabular-nums">
            {formatDuration(elapsedSec)}
          </div>
          <div className="flex-1 h-8 flex items-center gap-[3px] overflow-hidden" aria-hidden="true">
            {liveBars.map((amp, i) => (
              <span
                key={i}
                className="flex-1 rounded-full bg-gradient-to-t from-[#FF4D79] to-[#8B5CF6] transition-[height] duration-100"
                style={{ height: `${Math.round(Math.max(18, amp * 100))}%` }}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={onCancelRecording}
            aria-label={t.messages.cancelRecording}
            className="min-w-[40px] min-h-[40px] rounded-xl border-2 border-[#14141F] dark:border-white/20 bg-white dark:bg-[#191730] text-[#C81E4B] dark:text-[#FF7A96] inline-flex items-center justify-center cursor-pointer touch-manipulation"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => void onStopToPreview()}
            aria-label={t.messages.stopAndPreview}
            title={t.messages.stopAndPreview}
            className="min-h-[40px] px-3 rounded-xl border-2 border-[#14141F] bg-[#14141F] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer touch-manipulation"
          >
            <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            <span className="hidden sm:inline">{t.messages.stopAndPreview}</span>
          </button>
        </div>
      ) : voicePreviewNote ? (
        <div
          data-testid="dm-voice-preview-bar"
          className="rounded-2xl border-2 border-[#14141F] dark:border-white/20 bg-[#FAF6F0] dark:bg-[#23203E] p-2.5 flex flex-col sm:flex-row sm:items-center gap-2.5"
        >
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-extrabold text-[#D92662] dark:text-[#FF7A96] mb-1">
              {t.messages.previewVoiceTitle}
            </p>
            <VoiceMessageBubble
              url={voicePreviewNote.url}
              durationSec={voicePreviewNote.durationSec}
              waveform={voicePreviewNote.waveform}
              isMine={false}
              playLabel={t.messages.playVoiceNote}
              pauseLabel={t.messages.pauseVoiceNote}
              voiceNoteLabel={t.messages.voiceNoteLabel}
              playbackErrorLabel={t.messages.voicePlaybackError}
              playbackSpeedLabel={t.messages.playbackSpeedLabel}
              compact
            />
          </div>
          <div className="flex items-center gap-1.5 shrink-0 justify-end">
            <button
              type="button"
              onClick={() => void onStartRecording()}
              aria-label={t.messages.reRecordVoice}
              title={t.messages.reRecordVoice}
              className="min-w-[40px] min-h-[40px] px-2.5 rounded-xl border-2 border-[#14141F] dark:border-white/20 bg-white dark:bg-[#191730] text-[#14141F] dark:text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{t.messages.reRecordVoice}</span>
            </button>
            <button
              type="button"
              onClick={onDiscardVoicePreview}
              aria-label={t.messages.cancelRecording}
              className="min-w-[40px] min-h-[40px] rounded-xl border-2 border-[#14141F] dark:border-white/20 bg-white dark:bg-[#191730] text-[#C81E4B] dark:text-[#FF7A96] inline-flex items-center justify-center cursor-pointer"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={isUploading}
              onClick={() => void onSendVoicePreview()}
              aria-label={t.messages.sendVoiceNote}
              className="min-h-[40px] px-3.5 rounded-xl border-2 border-[#14141F] bg-gradient-to-r from-[#FF4D79] to-[#D92662] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-[2px_2px_0_#14141F] cursor-pointer disabled:opacity-60"
            >
              {isUploading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{t.messages.send}</span>
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (canSendPayload) {
              void onSubmit();
            }
          }}
          className="flex items-end gap-1.5 sm:gap-2"
        >
          {!editingMessage && (
            <button
              type="button"
              onClick={() => {
                setAttachMenuOpen((o) => !o);
                setEmojiPickerOpen(false);
              }}
              aria-label={t.messages.attachMedia}
              aria-expanded={attachMenuOpen}
              data-testid="dm-attach-toggle"
              className={`min-w-[44px] min-h-[44px] rounded-2xl border-2 inline-flex items-center justify-center shrink-0 cursor-pointer touch-manipulation transition-all ${
                attachMenuOpen
                  ? 'border-[#14141F] bg-[#FFD86B] text-[#14141F]'
                  : 'border-[#14141F] dark:border-white/20 bg-[#FAF6F0] dark:bg-[#23203E] text-[#14141F] dark:text-white hover:bg-[#EFE8FF] dark:hover:bg-[#2D294E]'
              }`}
            >
              <Paperclip className="w-4 h-4" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setEmojiPickerOpen((o) => !o);
              setAttachMenuOpen(false);
            }}
            aria-label={t.messages.pickEmoji}
            aria-expanded={emojiPickerOpen}
            data-testid="dm-emoji-toggle"
            className={`min-w-[44px] min-h-[44px] rounded-2xl border-2 inline-flex items-center justify-center shrink-0 cursor-pointer touch-manipulation transition-all ${
              emojiPickerOpen
                ? 'border-[#14141F] bg-[#FFD86B] text-[#14141F]'
                : 'border-[#14141F] dark:border-white/20 bg-[#FAF6F0] dark:bg-[#23203E] text-[#14141F] dark:text-white hover:bg-[#EFE8FF] dark:hover:bg-[#2D294E]'
            }`}
          >
            <Smile className="w-4 h-4" aria-hidden="true" />
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            value={draft}
            onChange={(e) => {
              onDraftChange(e.target.value);
              if (composerError) onClearError();
            }}
            onKeyDown={handleKeyDown}
            placeholder={t.messages.inputPlaceholder}
            aria-label={t.messages.inputPlaceholder}
            data-testid="dm-composer-input"
            className="flex-1 min-w-0 min-h-[44px] max-h-[128px] resize-none rounded-2xl border-2 border-[#14141F] dark:border-white/20 bg-[#FAF6F0] dark:bg-[#131222] px-3.5 py-2.5 text-sm font-medium text-[#14141F] dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-2 focus:outline-[#FF4D79] leading-snug"
          />

          {!editingMessage && !canSendPayload && (
            <button
              type="button"
              onClick={() => void onStartRecording()}
              aria-label={t.messages.recordVoice}
              title={t.messages.recordVoice}
              data-testid="dm-record-voice-btn"
              className="min-w-[44px] min-h-[44px] rounded-2xl border-2 border-[#14141F] dark:border-white/20 bg-[#EFE8FF] dark:bg-[#282247] text-[#14141F] dark:text-white hover:bg-[#FFD86B] dark:hover:bg-[#383063] inline-flex items-center justify-center shrink-0 cursor-pointer touch-manipulation active:scale-95 transition-all"
            >
              <Mic className="w-4 h-4" aria-hidden="true" />
            </button>
          )}

          {(canSendPayload || editingMessage) && (
            <button
              type="submit"
              disabled={!canSendPayload}
              aria-label={editingMessage ? t.messages.saveEdit : t.messages.send}
              data-testid="dm-send-btn"
              className="min-w-[44px] min-h-[44px] px-3.5 rounded-2xl border-2 border-[#14141F] bg-gradient-to-r from-[#FF4D79] to-[#D92662] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shrink-0 shadow-[2.5px_2.5px_0_#14141F] cursor-pointer touch-manipulation active:scale-95 transition-all disabled:opacity-50"
            >
              {isUploading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : editingMessage ? (
                <Check className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Send className="w-4 h-4" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {editingMessage ? t.messages.saveEdit : t.messages.send}
              </span>
            </button>
          )}
        </form>
      )}
    </div>
  );
}
