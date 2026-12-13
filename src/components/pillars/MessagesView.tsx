import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Download,
  ExternalLink,
  FileText,
  Flag,
  Image as ImageIcon,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  Search,
  Send,
  Shield,
  Smile,
  SmilePlus,
  Trash2,
  X,
} from 'lucide-react';
import { useVibe } from '../../context/VibeContext';
import { useVoiceRecorder } from '../../hooks/useVoiceRecorder';
import {
  extractFileExtension,
  formatDuration,
  formatFileSize,
  getAttachmentPreviewLabel,
} from '../../logic/chatMedia';
import {
  canReceiveDirectMessage,
  formatRelativeTime,
  getAgeGroup,
  getRankFromXP,
  hasSharedCommunity,
  makeDmThreadId,
  MAX_DM_BODY_LENGTH,
} from '../../logic/vibeRules';
import { DirectMessageAttachment } from '../../types/vibe';
import { EmojiPickerPanel } from '../messages/EmojiPickerPanel';
import { ImageLightboxModal } from '../messages/ImageLightboxModal';
import {
  MessageReactionPills,
  QuickReactionPopover,
} from '../messages/MessageReactionBar';
import { VoiceMessageBubble } from '../messages/VoiceMessageBubble';
import { SPRING_SNAPPY, STAGGER_CONTAINER, STAGGER_ITEM } from '../ui/MotionPrimitives';
import { SafeImage } from '../ui/SafeImage';
import { VibeurBadge } from '../ui/VibeurBadge';

const MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024; // 15 MB

type EmojiPickerMode = 'closed' | 'composer' | { messageId: string };

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read file'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

async function prepareImageDataUrl(file: File): Promise<string> {
  const rawDataUrl = await readFileAsDataUrl(file);
  if (file.size <= 350 * 1024 || typeof document === 'undefined') {
    return rawDataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1280;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      try {
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

export function MessagesView() {
  const {
    currentUser,
    state: { profiles, directMessages },
    locale,
    t,
    sendDirectMessage,
    markDmThreadRead,
    deleteDirectMessage,
    toggleDirectMessageReaction,
    setReportTarget,
    setMobileChatOpen,
    rankThresholds,
  } = useVibe();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPartnerId, setSelectedPartnerId] = useState<string | null>(null);
  const [mobileThreadOpen, setMobileThreadOpen] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 767px)').matches : false
  );
  const [draft, setDraft] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState<DirectMessageAttachment | null>(null);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [emojiPickerMode, setEmojiPickerMode] = useState<EmojiPickerMode>('closed');
  const [reactionBarMessageId, setReactionBarMessageId] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{
    url: string;
    name: string;
    sizeBytes: number;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const docInputRef = useRef<HTMLInputElement | null>(null);
  const longPressTimerRef = useRef<number | null>(null);

  const recorder = useVoiceRecorder();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const handleChange = (e: MediaQueryListEvent) => setIsMobileViewport(e.matches);
    setIsMobileViewport(mq.matches);
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', handleChange);
      return () => mq.removeEventListener('change', handleChange);
    }
    mq.addListener(handleChange);
    return () => mq.removeListener(handleChange);
  }, []);

  const otherProfiles = useMemo(
    () => profiles.filter((p) => p.id !== currentUser.id),
    [profiles, currentUser.id]
  );

  const threadSummaries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return otherProfiles
      .filter((partner) => {
        if (!q) return true;
        return (
          partner.displayName.toLowerCase().includes(q) ||
          partner.username.toLowerCase().includes(q) ||
          partner.city.toLowerCase().includes(q)
        );
      })
      .map((partner) => {
        const threadId = makeDmThreadId(currentUser.id, partner.id);
        const threadMessages = directMessages.filter((m) => m.threadId === threadId);
        const lastMessage =
          threadMessages.length > 0 ? threadMessages[threadMessages.length - 1] : null;
        const unreadCount = threadMessages.filter(
          (m) => m.status === 'active' && m.recipientId === currentUser.id && !m.read
        ).length;
        const allowed = canReceiveDirectMessage(
          currentUser,
          partner,
          hasSharedCommunity(currentUser, partner)
        );
        const isMinor = getAgeGroup(partner.birthDate).ageGroup === '15-17';
        return {
          partner,
          threadId,
          lastMessage,
          unreadCount,
          allowed,
          isMinor,
          isCertified: getRankFromXP(partner.xp, rankThresholds).isCertified,
          lastTimestamp: lastMessage ? Date.parse(lastMessage.createdAt) : 0,
        };
      })
      .sort((a, b) => {
        if (b.lastTimestamp !== a.lastTimestamp) {
          return b.lastTimestamp - a.lastTimestamp;
        }
        return a.partner.displayName.localeCompare(b.partner.displayName);
      });
  }, [otherProfiles, searchQuery, currentUser, directMessages, rankThresholds]);

  // Keep a sensible default partner selected on desktop when available
  useEffect(() => {
    if (otherProfiles.length === 0) {
      setSelectedPartnerId(null);
      return;
    }
    const stillExists =
      selectedPartnerId && otherProfiles.some((p) => p.id === selectedPartnerId);
    if (!stillExists) {
      const firstSummary = threadSummaries[0] ?? null;
      setSelectedPartnerId(firstSummary ? firstSummary.partner.id : otherProfiles[0].id);
    }
  }, [otherProfiles, selectedPartnerId, threadSummaries]);

  const activePartner = useMemo(
    () => otherProfiles.find((p) => p.id === selectedPartnerId) ?? null,
    [otherProfiles, selectedPartnerId]
  );

  const activeThreadId = useMemo(
    () => (activePartner ? makeDmThreadId(currentUser.id, activePartner.id) : null),
    [currentUser.id, activePartner]
  );

  const activeMessages = useMemo(() => {
    if (!activeThreadId) return [];
    return directMessages
      .filter((m) => m.threadId === activeThreadId)
      .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  }, [directMessages, activeThreadId]);

  const canSendToActivePartner = useMemo(() => {
    if (!activePartner) return false;
    return canReceiveDirectMessage(
      currentUser,
      activePartner,
      hasSharedCommunity(currentUser, activePartner)
    );
  }, [currentUser, activePartner]);

  const activePartnerIsMinor = useMemo(() => {
    if (!activePartner) return false;
    return getAgeGroup(activePartner.birthDate).ageGroup === '15-17';
  }, [activePartner]);

  const activePartnerCertified = useMemo(() => {
    if (!activePartner) return false;
    return getRankFromXP(activePartner.xp, rankThresholds).isCertified;
  }, [activePartner, rankThresholds]);

  const restrictionReason = useMemo(() => {
    if (!activePartner || canSendToActivePartner) return null;
    if (currentUser.isSuspended || activePartner.isSuspended) {
      return t.messages.suspendedNotice;
    }
    if (
      currentUser.blockedUserIds.includes(activePartner.id) ||
      activePartner.blockedUserIds.includes(currentUser.id)
    ) {
      return t.messages.blockedNotice;
    }
    const { ageGroup } = getAgeGroup(activePartner.birthDate);
    if (ageGroup === '15-17') {
      return t.messages.minorShieldNotice;
    }
    return t.messages.mutualsOnlyNotice;
  }, [activePartner, canSendToActivePartner, currentUser, t.messages]);

  // Mark incoming messages read when viewing the thread
  useEffect(() => {
    if (!activePartner) return;
    const isDesktop =
      typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)').matches : true;
    if (!isDesktop && !mobileThreadOpen) return;

    const hasUnread = activeMessages.some(
      (m) => m.status === 'active' && m.senderId === activePartner.id && !m.read
    );
    if (hasUnread) {
      markDmThreadRead(activePartner.id);
    }
  }, [activePartner, activeMessages, markDmThreadRead, mobileThreadOpen]);

  const isMobileChatFullscreen = isMobileViewport && mobileThreadOpen && Boolean(activePartner);

  // Hide mobile bottom navigation dock while full-screen mobile chat is open
  useEffect(() => {
    setMobileChatOpen(isMobileChatFullscreen);
    return () => {
      setMobileChatOpen(false);
    };
  }, [isMobileChatFullscreen, setMobileChatOpen]);

  // Lock document/body scrolling while full-screen mobile chat is open
  useEffect(() => {
    if (!isMobileChatFullscreen || typeof document === 'undefined') return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverscroll = document.body.style.overscrollBehavior;

    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overscrollBehavior = prevBodyOverscroll;
    };
  }, [isMobileChatFullscreen]);

  // Cancel any in-flight recording when switching partners or closing thread
  useEffect(() => {
    recorder.cancelRecording();
    recorder.clearMicBlocked();
    setAttachMenuOpen(false);
    setEmojiPickerMode('closed');
    setReactionBarMessageId(null);
    setPendingAttachment(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePartner?.id]);

  // Keep newest message visible without scrolling the outer document viewport
  useEffect(() => {
    const scrollToBottom = () => {
      const el = messagesContainerRef.current;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    };
    scrollToBottom();
    const rafId = window.requestAnimationFrame(scrollToBottom);
    return () => window.cancelAnimationFrame(rafId);
  }, [activeMessages.length, activePartner?.id, mobileThreadOpen, isMobileChatFullscreen]);

  const handleSelectPartner = (partnerId: string) => {
    setSelectedPartnerId(partnerId);
    setMobileThreadOpen(true);
    setEmojiPickerMode('closed');
    setAttachMenuOpen(false);
    setReactionBarMessageId(null);
    setErrorMsg(null);
    markDmThreadRead(partnerId);
  };

  const handleEmojiPicked = (emoji: string) => {
    if (emojiPickerMode === 'composer') {
      setDraft((prev) => `${prev}${emoji}`.slice(0, MAX_DM_BODY_LENGTH));
      if (errorMsg) setErrorMsg(null);
      inputRef.current?.focus();
    } else if (typeof emojiPickerMode === 'object' && emojiPickerMode.messageId) {
      toggleDirectMessageReaction(emojiPickerMode.messageId, emoji);
      setEmojiPickerMode('closed');
      setReactionBarMessageId(null);
    }
  };

  const handleFileSelected = async (
    e: ChangeEvent<HTMLInputElement>,
    kind: 'image' | 'document'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setAttachMenuOpen(false);
    if (!file) return;

    if (file.size > MAX_ATTACHMENT_BYTES) {
      setErrorMsg(t.messages.fileTooLargeError);
      return;
    }

    setErrorMsg(null);
    try {
      if (kind === 'image' || file.type.startsWith('image/')) {
        const url = await prepareImageDataUrl(file);
        setPendingAttachment({
          kind: 'image',
          url,
          name: file.name || 'photo.jpg',
          sizeBytes: file.size,
        });
      } else {
        const url = await readFileAsDataUrl(file);
        setPendingAttachment({
          kind: 'document',
          url,
          name: file.name || 'document',
          extension: extractFileExtension(file.name || 'document'),
          sizeBytes: file.size,
          mimeType: file.type || undefined,
        });
      }
      setEmojiPickerMode('closed');
    } catch {
      setErrorMsg(t.validation.requiredText);
    }
  };

  const handleSendVoiceNote = async () => {
    if (!activePartner) return;
    const note = await recorder.stopAndExport();
    if (!note) {
      setErrorMsg(t.messages.voiceCaptureError);
      return;
    }
    const res = sendDirectMessage(activePartner.id, '', {
      kind: 'audio',
      url: note.url,
      durationSec: note.durationSec,
      waveform: note.waveform,
      mimeType: note.mimeType,
    });
    if (!res.ok) {
      const key = res.errorKey ?? 'dmNotAllowed';
      setErrorMsg(t.validation[key]);
      return;
    }
    setErrorMsg(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!activePartner) return;
    const res = sendDirectMessage(activePartner.id, draft, pendingAttachment ?? undefined);
    if (!res.ok) {
      const key = res.errorKey ?? 'requiredText';
      setErrorMsg(t.validation[key]);
      return;
    }
    setDraft('');
    setPendingAttachment(null);
    setEmojiPickerMode('closed');
    setAttachMenuOpen(false);
    setErrorMsg(null);
  };

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const startLongPress = (messageId: string) => {
    clearLongPress();
    longPressTimerRef.current = window.setTimeout(() => {
      setReactionBarMessageId(messageId);
      setAttachMenuOpen(false);
      setEmojiPickerMode('closed');
    }, 450);
  };

  const canSendNow = draft.trim().length > 0 || Boolean(pendingAttachment);

  const chatPanelContent = !activePartner ? (
    <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-sm text-slate-600 dark:text-slate-400">
      <MessageSquare className="w-8 h-8 mb-2 opacity-60" aria-hidden="true" />
      <p>{t.messages.selectConversation}</p>
    </div>
  ) : (
    <>
      {/* Zone 1: Fixed Contact Header */}
      <div
        className={`shrink-0 border-b-2 border-[#14141F] dark:border-white/15 bg-[#FAF6F0]/95 dark:bg-[#1C1A33]/95 backdrop-blur-sm flex items-center justify-between gap-2.5 md:gap-3 ${
          isMobileChatFullscreen
            ? 'px-3 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3'
            : 'sticky top-0 z-10 px-3 md:px-5 py-3 md:py-3.5'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            recorder.cancelRecording();
            setMobileThreadOpen(false);
          }}
          aria-label={t.messages.backToList}
          className="md:hidden min-h-[44px] min-w-[44px] rounded-xl border-2 border-[#14141F] dark:border-white/20 bg-white dark:bg-[#23203E] inline-flex items-center justify-center text-[#14141F] dark:text-slate-200 cursor-pointer shrink-0 touch-manipulation active:scale-95 transition-transform duration-100"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="flex-1 min-w-0 flex items-center gap-2.5 md:gap-3">
          <SafeImage
            src={activePartner.avatarUrl}
            alt={activePartner.displayName}
            className="w-9 h-9 md:w-10 md:h-10 rounded-full object-cover border-2 border-[#14141F] dark:border-white/25 shrink-0"
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 md:gap-2 flex-wrap min-w-0">
              <h2 className="font-display text-sm sm:text-base font-extrabold text-[#14141F] dark:text-white truncate inline-flex items-center gap-1.5 max-w-full min-w-0">
                <span className="truncate">{activePartner.displayName}</span>
                <VibeurBadge
                  certified={activePartnerCertified}
                  size="sm"
                  ariaLabel={t.sidequest.vibeurBadgeAria}
                />
              </h2>
              <span
                className={`inline-flex items-center gap-1 max-w-full min-w-0 px-2 md:px-2.5 py-0.5 rounded-full border border-[#14141F] dark:border-white/25 text-[11px] font-bold ${
                  canSendToActivePartner
                    ? 'bg-[#DCFCE7] text-[#14532D] dark:bg-[#143D2B] dark:text-[#6EE7B7]'
                    : 'bg-[#F3E8FF] text-[#4C1D95] dark:bg-[#2E214F] dark:text-[#DDD6FE]'
                }`}
              >
                {activePartnerIsMinor && (
                  <Shield className="w-3 h-3 shrink-0" aria-hidden="true" />
                )}
                <span className="truncate">
                  {canSendToActivePartner
                    ? t.messages.canMessageLabel
                    : activePartnerIsMinor
                    ? t.messages.minorShieldBadge
                    : t.messages.restrictedLabel}
                </span>
              </span>
            </div>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300 truncate">
              @{activePartner.username}
              <span aria-hidden="true"> · </span>
              {activePartner.city}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            setReportTarget({
              targetId: activePartner.id,
              targetType: 'user',
              targetAuthorId: activePartner.id,
              targetExcerpt: `@${activePartner.username}`,
            })
          }
          aria-label={`${t.messages.reportUser} ${activePartner.displayName}`}
          className="vibe-btn-brutal min-h-[44px] min-w-[44px] md:min-h-[38px] px-2.5 md:px-3 py-1.5 rounded-xl bg-white dark:bg-[#23203E] text-xs font-bold text-[#14141F] dark:text-slate-100 hover:text-[#C81E4B] dark:hover:text-[#FF7A96] inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer touch-manipulation active:scale-95 transition-transform duration-100"
        >
          <Flag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{t.vibe.report}</span>
        </button>
      </div>

      {/* Zone 2: Scrollable Message Thread */}
      <div
        ref={messagesContainerRef}
        data-testid="messages-scroll-thread"
        onClick={() => {
          if (reactionBarMessageId) setReactionBarMessageId(null);
          if (attachMenuOpen) setAttachMenuOpen(false);
        }}
        className={`flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-4 ${
          isMobileChatFullscreen ? 'px-4 py-3' : 'px-4 py-4 md:px-6 md:py-5'
        }`}
      >
        {activeMessages.length === 0 ? (
          <div className="h-full min-h-[180px] flex items-center justify-center text-center">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400 max-w-xs leading-relaxed">
              {t.messages.emptyThread}
            </p>
          </div>
        ) : (
          activeMessages.map((msg) => {
            const isMine = msg.senderId === currentUser.id;
            const isDeleted = msg.status === 'deleted';
            const showQuickReactionBar = !isDeleted && reactionBarMessageId === msg.id;
            const activeEmojisByMe = new Set<string>(
              Object.entries(msg.reactions ?? {})
                .filter(([, users]) => users.includes(currentUser.id))
                .map(([emoji]) => emoji)
            );

            return (
              <div
                key={msg.id}
                data-testid={`dm-message-${msg.id}`}
                className={`group flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`flex items-center gap-1.5 w-full ${
                    isMine ? 'flex-row-reverse justify-start' : 'flex-row justify-start'
                  }`}
                >
                  {/* Message Bubble */}
                  <div
                    onPointerDown={!isDeleted ? () => startLongPress(msg.id) : undefined}
                    onPointerUp={clearLongPress}
                    onPointerCancel={clearLongPress}
                    onPointerMove={clearLongPress}
                    onContextMenu={
                      !isDeleted
                        ? (e) => {
                            if (isMobileViewport) {
                              e.preventDefault();
                              setReactionBarMessageId(msg.id);
                            }
                          }
                        : undefined
                    }
                    className={`max-w-[82%] sm:max-w-[78%] overflow-hidden rounded-2xl border-2 border-[#14141F] dark:border-white/20 text-sm leading-relaxed shadow-[2px_2px_0_#14141F] md:shadow-[3px_3px_0_#14141F] dark:shadow-[2px_2px_0_rgba(0,0,0,0.5)] md:dark:shadow-[3px_3px_0_rgba(0,0,0,0.65)] ${
                      msg.attachment?.kind === 'image' && !isDeleted
                        ? 'p-2'
                        : 'px-4 py-3'
                    } ${
                      isMine
                        ? 'text-white rounded-br-sm font-medium'
                        : 'bg-gradient-to-br from-[#FAF7FF] to-[#F1E8FF] dark:from-[#23203E] dark:to-[#1C1A33] text-[#14141F] dark:text-[#F4F4FA] rounded-bl-sm'
                    }`}
                    style={
                      isMine
                        ? { background: 'linear-gradient(135deg, #D92662 0%, #E8553E 100%)' }
                        : undefined
                    }
                  >
                    {isDeleted ? (
                      <p className="italic opacity-80 text-xs">{t.messages.deletedPlaceholder}</p>
                    ) : (
                      <div className="space-y-2">
                        {/* Voice Note Attachment */}
                        {msg.attachment?.kind === 'audio' && (
                          <VoiceMessageBubble
                            url={msg.attachment.url}
                            durationSec={msg.attachment.durationSec}
                            waveform={msg.attachment.waveform}
                            isMine={isMine}
                            playLabel={t.messages.playVoiceNote}
                            pauseLabel={t.messages.pauseVoiceNote}
                            voiceNoteLabel={t.messages.voiceNoteLabel}
                            playbackErrorLabel={t.messages.voicePlaybackError}
                          />
                        )}

                        {/* Photo Attachment */}
                        {msg.attachment?.kind === 'image' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (msg.attachment?.kind === 'image') {
                                setLightboxImage({
                                  url: msg.attachment.url,
                                  name: msg.attachment.name,
                                  sizeBytes: msg.attachment.sizeBytes,
                                });
                              }
                            }}
                            aria-label={`${t.messages.openImageFullscreen}: ${msg.attachment.name}`}
                            className="block rounded-xl overflow-hidden border-2 border-[#14141F]/80 dark:border-white/25 cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFD86B]"
                          >
                            <img
                              src={msg.attachment.url}
                              alt={msg.attachment.name}
                              loading="lazy"
                              decoding="async"
                              className="max-h-64 w-full max-w-[260px] object-cover block"
                            />
                          </button>
                        )}

                        {/* Document Attachment */}
                        {msg.attachment?.kind === 'document' && (
                          <div
                            data-testid="document-message-card"
                            className={`rounded-xl border-2 border-[#14141F] dark:border-white/25 p-2.5 flex items-center gap-2.5 min-w-[215px] max-w-[280px] ${
                              isMine
                                ? 'bg-white/95 text-[#14141F]'
                                : 'bg-white dark:bg-[#16142A] text-[#14141F] dark:text-white'
                            }`}
                          >
                            <div className="w-10 h-10 rounded-xl border-2 border-[#14141F] bg-[#FFD86B] text-[#14141F] flex flex-col items-center justify-center shrink-0">
                              <FileText className="w-4 h-4" aria-hidden="true" />
                              <span className="text-[8px] font-mono font-extrabold leading-none mt-0.5">
                                {msg.attachment.extension}
                              </span>
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-extrabold truncate">{msg.attachment.name}</p>
                              <p className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
                                {msg.attachment.extension} ·{' '}
                                {formatFileSize(msg.attachment.sizeBytes, locale)}
                              </p>
                            </div>
                            <a
                              href={msg.attachment.url}
                              download={msg.attachment.name}
                              onClick={(e) => e.stopPropagation()}
                              aria-label={`${t.messages.downloadDocument}: ${msg.attachment.name}`}
                              title={t.messages.downloadDocument}
                              className="min-w-[38px] min-h-[38px] rounded-xl border-2 border-[#14141F] bg-[#FAF6F0] hover:bg-[#FCE8F2] text-[#14141F] inline-flex items-center justify-center shrink-0 touch-manipulation active:scale-95 transition-transform duration-100"
                            >
                              <Download className="w-4 h-4" aria-hidden="true" />
                            </a>
                          </div>
                        )}

                        {/* Text Body / Optional Caption */}
                        {msg.body && (
                          <p
                            className={`whitespace-pre-wrap break-words ${
                              msg.attachment?.kind === 'image' ? 'px-2 pb-1' : ''
                            }`}
                          >
                            {msg.body}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Quick Reaction Trigger (+) beside the bubble */}
                  {!isDeleted && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setReactionBarMessageId((prev) => (prev === msg.id ? null : msg.id));
                        setAttachMenuOpen(false);
                      }}
                      aria-label={t.messages.reactToMessage}
                      aria-expanded={showQuickReactionBar}
                      title={t.messages.reactToMessage}
                      className={`min-w-[36px] min-h-[36px] rounded-full border-2 border-[#14141F]/20 dark:border-white/20 bg-white/90 dark:bg-[#23203E] text-slate-600 dark:text-slate-300 hover:border-[#14141F] hover:text-[#14141F] dark:hover:text-white inline-flex items-center justify-center shrink-0 cursor-pointer touch-manipulation active:scale-90 transition-[opacity,transform,border-color] duration-100 ${
                        showQuickReactionBar
                          ? 'opacity-100 border-[#14141F] bg-[#FFD86B] text-[#14141F]'
                          : 'opacity-75 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100'
                      }`}
                    >
                      <SmilePlus className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {/* Floating Quick Reaction Bar */}
                {showQuickReactionBar && (
                  <div onClick={(e) => e.stopPropagation()}>
                    <QuickReactionPopover
                      isMine={isMine}
                      activeEmojisByMe={activeEmojisByMe}
                      moreLabel={t.messages.moreReactions}
                      onPickEmoji={(emoji) => {
                        toggleDirectMessageReaction(msg.id, emoji);
                        setReactionBarMessageId(null);
                      }}
                      onOpenFullPicker={() => {
                        setReactionBarMessageId(null);
                        setAttachMenuOpen(false);
                        setEmojiPickerMode({ messageId: msg.id });
                      }}
                    />
                  </div>
                )}

                {/* Rendered Reaction Badges */}
                {!isDeleted && (
                  <MessageReactionPills
                    reactions={msg.reactions}
                    currentUserId={currentUser.id}
                    isMine={isMine}
                    onToggleReaction={(emoji) => toggleDirectMessageReaction(msg.id, emoji)}
                  />
                )}

                {/* Timestamp & Delete Row */}
                <div className="mt-1.5 px-1 flex items-center gap-3 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="tabular-nums">
                      {formatRelativeTime(msg.createdAt, locale)}
                    </span>
                    {isMine && !isDeleted && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {msg.read ? t.messages.readLabel : t.messages.sentLabel}
                        </span>
                      </>
                    )}
                  </span>
                  {isMine && !isDeleted && (
                    <button
                      type="button"
                      onClick={() => deleteDirectMessage(msg.id)}
                      aria-label={`${t.messages.deleteMessage}: ${(msg.body || t.messages.voiceNoteLabel).slice(0, 24)}`}
                      className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 inline-flex items-center justify-center p-1 -my-1 rounded-lg opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 hover:text-[#C81E4B] dark:hover:text-[#FF7A96] transition-[opacity,transform] duration-100 cursor-pointer touch-manipulation active:scale-95"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Zone 3: Fixed Bottom Composer Bar / Safety Restriction Notice */}
      <div
        data-testid="messages-composer-bar"
        className={`relative shrink-0 border-t-2 border-[#14141F] dark:border-white/15 bg-white dark:bg-[#1B1932] ${
          isMobileChatFullscreen
            ? 'px-3 py-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))]'
            : 'p-3.5 md:p-4'
        }`}
      >
        {/* Hidden Native File Inputs */}
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          data-testid="dm-photo-input"
          className="hidden"
          onChange={(e) => void handleFileSelected(e, 'image')}
        />
        <input
          ref={docInputRef}
          type="file"
          accept=".pdf,.doc,.docx,.txt,.zip,*"
          data-testid="dm-doc-input"
          className="hidden"
          onChange={(e) => void handleFileSelected(e, 'document')}
        />

        {restrictionReason ? (
          <div className="rounded-2xl bg-[#FAF6F0] dark:bg-[#141326] border-2 border-[#14141F] dark:border-white/15 px-4 py-3 flex items-start gap-3 text-xs font-medium text-slate-700 dark:text-slate-300 shadow-[2px_2px_0_#14141F]">
            <Shield
              className="w-4 h-4 text-[#0D7366] dark:text-[#57E6B1] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p className="leading-relaxed">{restrictionReason}</p>
          </div>
        ) : (
          <div className="space-y-2">
            {errorMsg && (
              <p
                role="alert"
                className="text-xs font-semibold text-[#C81E4B] dark:text-[#FF7A96]"
              >
                {errorMsg}
              </p>
            )}

            {/* Clear Banner when Microphone is Blocked in Preview / Iframe */}
            {recorder.micBlocked && (
              <div
                role="alert"
                data-testid="mic-blocked-banner"
                className="rounded-2xl border-2 border-[#14141F] dark:border-white/25 bg-[#FFF4CC] dark:bg-[#2A2244] px-3 py-2.5 shadow-[2px_2px_0_#14141F] flex flex-col sm:flex-row sm:items-center gap-2.5"
              >
                <div className="flex items-start gap-2 flex-1 min-w-0">
                  <span className="w-7 h-7 rounded-lg border-2 border-[#14141F] bg-[#FF6B8B] text-white inline-flex items-center justify-center shrink-0 mt-0.5">
                    <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <p className="text-xs font-bold leading-snug text-[#14141F] dark:text-white">
                    {t.messages.micBlockedBanner}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                  <a
                    href={typeof window !== 'undefined' ? window.location.href : '/'}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="mic-open-fullscreen-link"
                    className="vibe-btn-brutal min-h-[40px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#1C1A33] text-[#14141F] dark:text-white text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap touch-manipulation active:scale-95 transition-transform duration-100"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{t.messages.openFullscreenTab}</span>
                  </a>
                  <button
                    type="button"
                    onClick={recorder.clearMicBlocked}
                    aria-label={t.messages.dismissBanner}
                    className="min-w-[40px] min-h-[40px] rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-white dark:bg-[#1C1A33] text-[#14141F] dark:text-white inline-flex items-center justify-center shrink-0 cursor-pointer touch-manipulation active:scale-95 transition-transform duration-100"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            {/* Full Categorized Emoji Picker (opens cleanly above composer without page scroll) */}
            {emojiPickerMode !== 'closed' && (
              <EmojiPickerPanel
                locale={locale}
                searchPlaceholder={t.messages.emojiSearchPlaceholder}
                noResultsLabel={t.messages.emojiNoResults}
                closeLabel={t.messages.closeLightbox}
                ariaLabel={t.messages.pickEmoji}
                compact={isMobileChatFullscreen}
                onSelect={handleEmojiPicked}
                onClose={() => setEmojiPickerMode('closed')}
              />
            )}

            {/* Compact Attachment Menu (+ / Paperclip) */}
            {attachMenuOpen && (
              <div
                role="menu"
                data-testid="dm-attach-menu"
                className="inline-flex flex-col sm:flex-row gap-1.5 rounded-2xl border-2 border-[#14141F] dark:border-white/20 bg-[#FAF6F0] dark:bg-[#141326] p-2 shadow-[3px_3px_0_#14141F] dark:shadow-[3px_3px_0_rgba(0,0,0,0.65)]"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => photoInputRef.current?.click()}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border-2 border-[#14141F] dark:border-white/20 bg-white dark:bg-[#23203E] hover:bg-[#FCE8F2] dark:hover:bg-[#31244A] text-xs font-extrabold text-[#14141F] dark:text-white inline-flex items-center gap-2 cursor-pointer touch-manipulation active:scale-95 transition-transform duration-100"
                >
                  <ImageIcon className="w-4 h-4 text-[#D92662]" aria-hidden="true" />
                  <span>{t.messages.attachPhoto}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => docInputRef.current?.click()}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border-2 border-[#14141F] dark:border-white/20 bg-white dark:bg-[#23203E] hover:bg-[#FEF3C7] dark:hover:bg-[#2D2A4A] text-xs font-extrabold text-[#14141F] dark:text-white inline-flex items-center gap-2 cursor-pointer touch-manipulation active:scale-95 transition-transform duration-100"
                >
                  <FileText className="w-4 h-4 text-[#0D7366] dark:text-[#57E6B1]" aria-hidden="true" />
                  <span>{t.messages.attachDocument}</span>
                </button>
              </div>
            )}

            {/* Pending Photo / Document Preview Strip */}
            {pendingAttachment && !recorder.isRecording && (
              <div
                data-testid="dm-attachment-preview"
                className="rounded-2xl border-2 border-[#14141F] dark:border-white/20 bg-[#FAF6F0] dark:bg-[#141326] p-2 flex items-center justify-between gap-2.5 shadow-[2px_2px_0_#14141F]"
              >
                {pendingAttachment.kind === 'image' ? (
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={pendingAttachment.url}
                      alt={pendingAttachment.name}
                      className="w-12 h-12 rounded-xl object-cover border-2 border-[#14141F] shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#14141F] dark:text-white truncate">
                        {pendingAttachment.name}
                      </p>
                      <p className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
                        {formatFileSize(pendingAttachment.sizeBytes, locale)}
                      </p>
                    </div>
                  </div>
                ) : pendingAttachment.kind === 'document' ? (
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-11 h-11 rounded-xl border-2 border-[#14141F] bg-[#FFD86B] text-[#14141F] flex flex-col items-center justify-center shrink-0">
                      <FileText className="w-4 h-4" aria-hidden="true" />
                      <span className="text-[8px] font-mono font-extrabold leading-none mt-0.5">
                        {pendingAttachment.extension}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#14141F] dark:text-white truncate">
                        {pendingAttachment.name}
                      </p>
                      <p className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
                        {pendingAttachment.extension} ·{' '}
                        {formatFileSize(pendingAttachment.sizeBytes, locale)}
                      </p>
                    </div>
                  </div>
                ) : null}

                <button
                  type="button"
                  onClick={() => setPendingAttachment(null)}
                  aria-label={t.messages.removeAttachment}
                  className="min-w-[40px] min-h-[40px] rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-white dark:bg-[#23203E] text-[#14141F] dark:text-white inline-flex items-center justify-center shrink-0 cursor-pointer touch-manipulation active:scale-95 transition-transform duration-100"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Live Voice Recording Bar OR Normal Composer Form */}
            {recorder.isRecording ? (
              <div
                data-testid="voice-recording-bar"
                className="rounded-2xl border-2 border-[#14141F] dark:border-white/20 bg-[#FAF6F0] dark:bg-[#141326] p-2 shadow-[2px_2px_0_#14141F] md:shadow-[3px_3px_0_#14141F] flex items-center gap-2"
              >
                <button
                  type="button"
                  data-testid="voice-cancel-btn"
                  onClick={recorder.cancelRecording}
                  aria-label={t.messages.cancelRecording}
                  title={t.messages.cancelRecording}
                  className="min-w-[44px] min-h-[44px] rounded-xl border-2 border-[#14141F] bg-[#FEE2E2] hover:bg-[#FECACA] text-[#C81E4B] inline-flex items-center justify-center shrink-0 cursor-pointer touch-manipulation active:scale-95 transition-transform duration-100 shadow-[2px_2px_0_#14141F]"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>

                <div className="flex-1 min-w-0 flex items-center gap-2.5 px-1.5">
                  <span className="inline-flex items-center gap-1.5 shrink-0">
                    <span
                      aria-hidden="true"
                      className="w-2.5 h-2.5 rounded-full bg-[#E11D48] animate-pulse"
                    />
                    <span
                      data-testid="voice-recording-timer"
                      className="font-mono text-sm font-extrabold tabular-nums text-[#14141F] dark:text-white"
                    >
                      {formatDuration(recorder.elapsedSec)}
                    </span>
                  </span>

                  {/* Live Animated Soundwave */}
                  <div
                    aria-label={t.messages.recordingLabel}
                    className="flex-1 h-7 flex items-center gap-[3px] overflow-hidden"
                  >
                    {recorder.liveBars.map((amp, i) => (
                      <span
                        key={i}
                        className="flex-1 rounded-full bg-gradient-to-t from-[#D92662] to-[#FF7A59] transition-[height] duration-100"
                        style={{ height: `${Math.round(amp * 100)}%` }}
                      />
                    ))}
                  </div>
                </div>

                <motion.button
                  type="button"
                  data-testid="voice-send-btn"
                  whileTap={{ scale: 0.96 }}
                  transition={SPRING_SNAPPY}
                  onClick={() => void handleSendVoiceNote()}
                  aria-label={t.messages.sendVoiceNote}
                  className="vibe-btn-brutal min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-xl text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer touch-manipulation active:scale-95 transition-transform duration-100"
                  style={{
                    background: 'linear-gradient(135deg, #D92662 0%, #E8553E 100%)',
                  }}
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.messages.send}</span>
                </motion.button>
              </div>
            ) : (
              <form onSubmit={handleSubmit}>
                <div className="rounded-2xl border-2 border-[#14141F] dark:border-white/20 bg-[#FAF6F0] dark:bg-[#141326] p-1.5 md:p-2 shadow-[2px_2px_0_#14141F] md:shadow-[3px_3px_0_#14141F] dark:shadow-[2px_2px_0_rgba(0,0,0,0.5)] md:dark:shadow-[3px_3px_0_rgba(0,0,0,0.55)] flex items-center gap-1 md:gap-1.5">
                  {/* Left: Attach (+ / Paperclip) */}
                  <button
                    type="button"
                    data-testid="dm-attach-btn"
                    onClick={() => {
                      setAttachMenuOpen((open) => !open);
                      setEmojiPickerMode('closed');
                      setReactionBarMessageId(null);
                    }}
                    aria-expanded={attachMenuOpen}
                    aria-label={t.messages.attachMedia}
                    title={t.messages.attachMedia}
                    className={`min-w-[44px] min-h-[44px] rounded-xl border-2 inline-flex items-center justify-center shrink-0 transition-[color,background-color,border-color,transform] duration-100 cursor-pointer touch-manipulation active:scale-95 ${
                      attachMenuOpen
                        ? 'border-[#14141F] bg-[#FFD86B] text-[#14141F]'
                        : 'border-transparent hover:border-[#14141F] dark:hover:border-white/20 hover:bg-white dark:hover:bg-white/10 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {attachMenuOpen ? (
                      <Plus className="w-4 h-4 rotate-45 transition-transform duration-150" aria-hidden="true" />
                    ) : (
                      <Paperclip className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>

                  {/* Emoji Picker Toggle */}
                  <button
                    type="button"
                    data-testid="dm-emoji-btn"
                    onClick={() => {
                      setEmojiPickerMode((prev) => (prev === 'composer' ? 'closed' : 'composer'));
                      setAttachMenuOpen(false);
                      setReactionBarMessageId(null);
                    }}
                    aria-expanded={emojiPickerMode === 'composer'}
                    aria-label={t.messages.pickEmoji}
                    title={t.messages.pickEmoji}
                    className={`min-w-[44px] min-h-[44px] rounded-xl border-2 inline-flex items-center justify-center shrink-0 transition-[color,background-color,border-color,transform] duration-100 cursor-pointer touch-manipulation active:scale-95 ${
                      emojiPickerMode === 'composer'
                        ? 'border-[#14141F] bg-[#FCE8F2] text-[#14141F]'
                        : 'border-transparent hover:border-[#14141F] dark:hover:border-white/20 hover:bg-white dark:hover:bg-white/10 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <Smile className="w-4 h-4" aria-hidden="true" />
                  </button>

                  {/* Message Text Input */}
                  <label htmlFor="dm-composer-input" className="sr-only">
                    {t.messages.inputPlaceholder}
                  </label>
                  <input
                    ref={inputRef}
                    id="dm-composer-input"
                    type="text"
                    value={draft}
                    maxLength={MAX_DM_BODY_LENGTH}
                    onChange={(e) => {
                      setDraft(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder={t.messages.inputPlaceholder}
                    className="flex-1 min-w-0 min-h-[44px] px-1.5 bg-transparent text-base sm:text-sm text-[#14141F] dark:text-white placeholder:text-slate-500 focus:outline-none"
                  />

                  {/* Subtle character counter on desktop when typing */}
                  {draft.length > 0 && (
                    <span className="hidden sm:inline text-[11px] font-mono font-semibold tabular-nums text-slate-500 dark:text-slate-400 shrink-0 pr-1">
                      {draft.length}/{MAX_DM_BODY_LENGTH}
                    </span>
                  )}

                  {/* Right: Microphone when empty, Send button when text or attachment exists */}
                  {canSendNow ? (
                    <motion.button
                      key="send-btn"
                      type="submit"
                      data-testid="dm-send-btn"
                      whileTap={{ scale: 0.96 }}
                      transition={SPRING_SNAPPY}
                      className="vibe-btn-brutal min-h-[44px] min-w-[44px] px-3.5 sm:px-4 py-2 rounded-xl text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer touch-manipulation active:scale-95 transition-transform duration-100"
                      style={{
                        background: 'linear-gradient(135deg, #D92662 0%, #E8553E 100%)',
                      }}
                    >
                      <Send className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.messages.send}</span>
                    </motion.button>
                  ) : (
                    <motion.button
                      key="mic-btn"
                      type="button"
                      data-testid="dm-mic-btn"
                      whileTap={{ scale: 0.94 }}
                      transition={SPRING_SNAPPY}
                      onClick={() => {
                        setAttachMenuOpen(false);
                        setEmojiPickerMode('closed');
                        setReactionBarMessageId(null);
                        void recorder.startRecording();
                      }}
                      aria-label={t.messages.recordVoice}
                      title={t.messages.recordVoice}
                      className="vibe-btn-brutal min-h-[44px] min-w-[44px] rounded-xl text-white inline-flex items-center justify-center shrink-0 cursor-pointer touch-manipulation active:scale-95 transition-transform duration-100"
                      style={{
                        background: 'linear-gradient(135deg, #D92662 0%, #E8553E 100%)',
                      }}
                    >
                      <Mic className="w-4 h-4" aria-hidden="true" />
                    </motion.button>
                  )}
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </>
  );

  const mobileChatPortalTarget =
    typeof document !== 'undefined'
      ? document.getElementById('vibe-mobile-chat-root') ?? document.body
      : null;

  return (
    <motion.div
      variants={STAGGER_CONTAINER}
      initial="hidden"
      animate="visible"
      className="space-y-5"
    >
      {/* Top Header */}
      <motion.div variants={STAGGER_ITEM} className="space-y-1.5">
        <h1 className="font-display text-2xl md:text-3xl font-extrabold tracking-tight flex items-center gap-2.5 text-[#14141F] dark:text-white">
          <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#FF4D79] to-[#FF7A59] border-2 border-[#14141F] shadow-[2px_2px_0_#14141F] inline-flex items-center justify-center shrink-0">
            <MessageSquare className="w-4 h-4 text-white stroke-[2.25]" aria-hidden="true" />
          </span>
          <span>{t.messages.title}</span>
        </h1>
        <p className="text-sm text-slate-700 dark:text-slate-300 max-w-2xl leading-relaxed">
          {t.messages.subtitle}
        </p>
      </motion.div>

      {/* Neobrutalist Split-Pane Inbox */}
      <motion.section
        variants={STAGGER_ITEM}
        aria-label={t.messages.conversationsList}
        className="rounded-3xl border-2 border-[#14141F] dark:border-white/20 bg-white dark:bg-[#191730] shadow-[2px_2px_0_#14141F] md:shadow-[5px_5px_0_#14141F] dark:shadow-[2px_2px_0_rgba(0,0,0,0.5)] md:dark:shadow-[5px_5px_0_rgba(0,0,0,0.65)] overflow-hidden grid grid-cols-1 md:grid-cols-[310px_minmax(0,1fr)] md:h-[600px]"
      >
        {/* Left Sidebar: Search & Member List */}
        <div
          className={`flex flex-col bg-[#FAF6F0]/65 dark:bg-[#16142A] border-b-2 md:border-b-0 md:border-r-2 border-[#14141F] dark:border-white/15 min-h-0 ${
            mobileThreadOpen ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="p-3.5 border-b-2 border-[#14141F] dark:border-white/15 bg-white dark:bg-[#1C1A33]">
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#14141F]/65 dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="dm-search" className="sr-only">
                {t.messages.searchPlaceholder}
              </label>
              <input
                id="dm-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.messages.searchPlaceholder}
                className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border-2 border-[#14141F] dark:border-white/20 bg-[#FAF6F0] dark:bg-[#141326] text-base sm:text-sm font-medium text-[#14141F] dark:text-white placeholder:text-slate-500 shadow-[2px_2px_0_#14141F] dark:shadow-[2px_2px_0_rgba(0,0,0,0.5)] focus:outline-2 focus:outline-[#FF3E8A]"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y-2 divide-[#14141F]/12 dark:divide-white/10">
            {threadSummaries.length === 0 ? (
              <p className="p-6 text-center text-xs font-medium text-slate-600 dark:text-slate-400">
                {t.messages.emptyConversations}
              </p>
            ) : (
              threadSummaries.map(
                ({ partner, lastMessage, unreadCount, allowed, isMinor, isCertified }) => {
                  const isSelected = activePartner?.id === partner.id;
                  const previewText = lastMessage
                    ? lastMessage.status === 'deleted'
                      ? t.messages.deletedPlaceholder
                      : lastMessage.body
                      ? lastMessage.body
                      : lastMessage.attachment
                      ? getAttachmentPreviewLabel(lastMessage.attachment, locale)
                      : t.messages.emptyThread
                    : t.messages.emptyThread;

                  return (
                    <button
                      key={partner.id}
                      type="button"
                      onClick={() => handleSelectPartner(partner.id)}
                      aria-current={isSelected ? 'true' : undefined}
                      className={`w-full min-h-[44px] px-4 py-3.5 text-left flex items-start gap-3 transition-[color,background-color,border-color,transform] duration-100 cursor-pointer touch-manipulation active:scale-95 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#FF3E8A] ${
                        isSelected
                          ? 'bg-gradient-to-r from-[#F4EAFF] via-[#FCE8F2] to-[#FFF2EB] dark:from-[#2B244F] dark:via-[#362241] dark:to-[#2D2036]'
                          : 'bg-white/75 dark:bg-transparent hover:bg-[#F5EFFF]/60 dark:hover:bg-white/5'
                      }`}
                    >
                      <SafeImage
                        src={partner.avatarUrl}
                        alt={partner.displayName}
                        className="w-11 h-11 rounded-full object-cover border-2 border-[#14141F] dark:border-white/25 shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-extrabold text-[#14141F] dark:text-white truncate flex items-center gap-1.5">
                            <span className="truncate">{partner.displayName}</span>
                            <VibeurBadge
                              certified={isCertified}
                              size="sm"
                              ariaLabel={t.sidequest.vibeurBadgeAria}
                            />
                            {(!allowed || isMinor) && (
                              <Lock
                                className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0"
                                aria-label={
                                  isMinor ? t.messages.minorShieldBadge : t.messages.restrictedLabel
                                }
                              />
                            )}
                          </span>
                          {lastMessage && (
                            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                              {formatRelativeTime(lastMessage.createdAt, locale)}
                            </span>
                          )}
                        </div>

                        <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400 truncate">
                          @{partner.username} · {partner.city}
                        </p>

                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs text-slate-700 dark:text-slate-300 truncate">
                            {previewText}
                          </p>
                          {unreadCount > 0 && (
                            <span className="shrink-0 min-w-[22px] h-[22px] px-1.5 rounded-full bg-[#FF4D8D] border border-[#14141F] text-white font-mono text-[11px] font-extrabold inline-flex items-center justify-center tabular-nums shadow-[1px_1px_0_#14141F]">
                              {unreadCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                }
              )
            )}
          </div>
        </div>

        {/* Right Chat Panel (Desktop Split-Pane) */}
        {!isMobileChatFullscreen && (
          <div className="hidden md:flex flex-col bg-[#FFFDF9] dark:bg-[#141326] min-h-0">
            {chatPanelContent}
          </div>
        )}
      </motion.section>

      {/* Full-Screen Locked Mobile Chat Overlay (< 768px) */}
      {isMobileChatFullscreen &&
        mobileChatPortalTarget &&
        createPortal(
          <div
            role="region"
            data-testid="mobile-fullscreen-chat"
            aria-label={
              activePartner ? `${t.messages.title} — ${activePartner.displayName}` : t.messages.title
            }
            className="fixed inset-0 z-40 flex flex-col h-[100dvh] overflow-hidden bg-[#FDFBF7] dark:bg-[#141326]"
          >
            {chatPanelContent}
          </div>,
          mobileChatPortalTarget
        )}

      {/* Fullscreen Photo Lightbox */}
      <ImageLightboxModal
        image={lightboxImage}
        locale={locale}
        closeLabel={t.messages.closeLightbox}
        downloadLabel={t.messages.downloadDocument}
        onClose={() => setLightboxImage(null)}
      />
    </motion.div>
  );
}
