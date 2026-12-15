import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronRight, MessageSquare, Pin, Shield } from 'lucide-react';
import { useVibe } from '../../context/VibeContext';
import { useVoiceRecorder } from '../../hooks/useVoiceRecorder';
import { extractFileExtension, getAttachmentPreviewLabel } from '../../logic/chatMedia';
import {
  buildReplySnapshot,
  canViewPartnerPresence,
  filterAndSortThreadSummaries,
  groupMessagesWithDateSeparators,
  resolveVisiblePartnerPresence,
  validateAttachmentUploadMeta,
  type ConversationFilterTab,
  type ThreadSummary,
} from '../../logic/messages';
import {
  canReceiveDirectMessage,
  getAgeGroup,
  getRankFromXP,
  hasSharedCommunity,
  makeDmThreadId,
} from '../../logic/vibeRules';
import type {
  DirectMessage,
  DirectMessageAttachment,
  DirectMessageReplySnapshot,
} from '../../types/vibe';
import { ConversationHeader } from '../messages/ConversationHeader';
import { ConversationListPanel } from '../messages/ConversationListPanel';
import { ForwardMessageModal } from '../messages/ForwardMessageModal';
import { ImageLightboxModal } from '../messages/ImageLightboxModal';
import { MessageBubbleItem } from '../messages/MessageBubbleItem';
import {
  MessageComposerBar,
  type PendingComposerAttachment,
} from '../messages/MessageComposerBar';
import { PartnerProfileModal } from '../messages/PartnerProfileModal';
import { ShareVibePostModal } from '../messages/ShareVibePostModal';
import { ThreadInfoDrawer } from '../messages/ThreadInfoDrawer';
import { STAGGER_CONTAINER, STAGGER_ITEM } from '../ui/MotionPrimitives';

export function MessagesView() {
  const {
    currentUser,
    state: { profiles, directMessages, posts, communities, interests },
    locale,
    localize,
    t,
    rankThresholds,
    setActivePillar,
    setReportTarget,
    setMobileChatOpen,
    showToast,
    blockUser,
    unblockUser,
    dmThreadStates,
    dmPresenceByUserId,
    dmTypingByPartnerId,
    dmRealtimeStatus,
    setActiveDmPartnerId,
    sendDirectMessage,
    editDirectMessage,
    markDmThreadRead,
    deleteDirectMessage,
    toggleDirectMessageReaction,
    togglePinDirectMessage,
    forwardDirectMessage,
    updateDmThreadState,
    uploadDmMedia,
    sendDmTyping,
  } = useVibe();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<ConversationFilterTab>('all');
  const [selectedPartnerId, setSelectedPartnerId] = useState<string | null>(null);
  const [mobileThreadOpen, setMobileThreadOpen] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 767px)').matches : false
  );

  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<DirectMessageReplySnapshot | null>(null);
  const [editingMessage, setEditingMessage] = useState<DirectMessage | null>(null);
  const [pendingAttachment, setPendingAttachment] =
    useState<PendingComposerAttachment | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [composerError, setComposerError] = useState<string | null>(null);

  const [openActionMsgId, setOpenActionMsgId] = useState<string | null>(null);
  const [fullEmojiMsgId, setFullEmojiMsgId] = useState<string | null>(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);
  const [pinnedCycleIdx, setPinnedCycleIdx] = useState(0);

  const [infoDrawerOpen, setInfoDrawerOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [sharePostModalOpen, setSharePostModalOpen] = useState(false);
  const [forwardingMessage, setForwardingMessage] = useState<DirectMessage | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{
    url: string;
    name: string;
    sizeBytes: number;
  } | null>(null);

  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const pendingPreviewUrlRef = useRef<string | null>(null);
  const typingActiveRef = useRef(false);
  const lastTypingSentAtRef = useRef(0);
  const typingStopTimerRef = useRef<number | null>(null);
  const highlightTimerRef = useRef<number | null>(null);

  const recorder = useVoiceRecorder();

  const revokePendingPreview = useCallback(() => {
    if (pendingPreviewUrlRef.current) {
      URL.revokeObjectURL(pendingPreviewUrlRef.current);
      pendingPreviewUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      revokePendingPreview();
      if (typingStopTimerRef.current !== null) {
        window.clearTimeout(typingStopTimerRef.current);
      }
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, [revokePendingPreview]);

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

  const profilesById = useMemo(() => {
    const map = new Map(profiles.map((p) => [p.id, p]));
    return map;
  }, [profiles]);

  const communitiesById = useMemo(
    () => new Map(communities.map((c) => [c.id, c])),
    [communities]
  );

  const interestsById = useMemo(
    () => new Map(interests.map((i) => [i.id, i])),
    [interests]
  );

  const threadSummaryItems = useMemo(() => {
    const raw = otherProfiles.map((partner) => {
      const threadId = makeDmThreadId(currentUser.id, partner.id);
      const threadMsgs = directMessages
        .filter((m) => m.threadId === threadId)
        .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));

      const lastMessage = threadMsgs[threadMsgs.length - 1] ?? null;
      const unreadCount = threadMsgs.filter(
        (m) => m.status === 'active' && m.senderId === partner.id && !m.read
      ).length;

      const state = dmThreadStates[threadId] ?? dmThreadStates[partner.id];
      const presence = resolveVisiblePartnerPresence(
        currentUser,
        partner,
        dmPresenceByUserId[partner.id]
      );

      return {
        partner,
        threadId,
        lastMessage,
        unreadCount,
        allowed: canReceiveDirectMessage(
          currentUser,
          partner,
          hasSharedCommunity(currentUser, partner)
        ),
        isMinor: getAgeGroup(partner.birthDate).ageGroup === '15-17',
        isPinned: Boolean(state?.isPinned),
        isMuted: Boolean(state?.isMuted),
        isOnline: presence.isOnline,
        presence,
        lastTimestamp: lastMessage ? Date.parse(lastMessage.createdAt) : 0,
      };
    });

    return filterAndSortThreadSummaries(raw, {
      query: searchQuery,
      filter: activeFilter,
    });
  }, [
    otherProfiles,
    currentUser,
    directMessages,
    dmThreadStates,
    dmPresenceByUserId,
    searchQuery,
    activeFilter,
  ]);

  const panelThreads: ThreadSummary[] = useMemo(
    () =>
      threadSummaryItems.map((item) => {
        const lastMessage = item.lastMessage;
        const previewText = lastMessage
          ? lastMessage.status === 'deleted'
            ? t.messages.deletedPlaceholder
            : lastMessage.body.trim()
            ? lastMessage.body
            : lastMessage.attachment
            ? getAttachmentPreviewLabel(lastMessage.attachment, locale)
            : t.messages.emptyThread
          : t.messages.emptyThread;

        return {
          partnerId: item.partner.id,
          partnerAgeGroup: item.isMinor ? '15-17' : '18-30',
          presence: item.presence,
          isPinned: item.isPinned,
          isMuted: item.isMuted,
          lastMessage,
          previewText,
          unreadCount: item.unreadCount,
        };
      }),
    [threadSummaryItems, locale, t.messages.deletedPlaceholder, t.messages.emptyThread]
  );

  const totalUnreadCount = useMemo(
    () =>
      directMessages.filter(
        (m) => m.status === 'active' && m.recipientId === currentUser.id && !m.read
      ).length,
    [directMessages, currentUser.id]
  );

  // Pick sensible default partner on desktop while keeping mobile on list first
  useEffect(() => {
    if (otherProfiles.length === 0) {
      setSelectedPartnerId(null);
      return;
    }
    const stillExists =
      selectedPartnerId && otherProfiles.some((p) => p.id === selectedPartnerId);
    if (!stillExists) {
      const first = threadSummaryItems[0]?.partner.id ?? otherProfiles[0].id;
      setSelectedPartnerId(first);
    }
  }, [otherProfiles, selectedPartnerId, threadSummaryItems]);

  const activePartner = useMemo(
    () => otherProfiles.find((p) => p.id === selectedPartnerId) ?? null,
    [otherProfiles, selectedPartnerId]
  );

  const activeThreadId = useMemo(
    () => (activePartner ? makeDmThreadId(currentUser.id, activePartner.id) : null),
    [currentUser.id, activePartner]
  );

  const activeThreadState = activeThreadId
    ? dmThreadStates[activeThreadId] ?? (activePartner ? dmThreadStates[activePartner.id] : undefined)
    : undefined;

  const activeMessages = useMemo(() => {
    if (!activeThreadId) return [];
    return directMessages
      .filter((m) => m.threadId === activeThreadId)
      .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  }, [activeThreadId, directMessages]);

  const timelineItems = useMemo(
    () => groupMessagesWithDateSeparators(activeMessages, locale),
    [activeMessages, locale]
  );

  const pinnedMessages = useMemo(
    () => activeMessages.filter((m) => m.status === 'active' && Boolean(m.isPinned)),
    [activeMessages]
  );

  const mediaMessages = useMemo(
    () =>
      activeMessages
        .filter(
          (m) =>
            m.status === 'active' &&
            m.attachment &&
            (m.attachment.kind === 'image' ||
              m.attachment.kind === 'video' ||
              m.attachment.kind === 'document')
        )
        .slice()
        .reverse(),
    [activeMessages]
  );

  const activePartnerPresence = useMemo(() => {
    if (!activePartner) {
      return { userId: '', isOnline: false, lastActiveAt: null, canSeeLastActive: false };
    }
    return resolveVisiblePartnerPresence(
      currentUser,
      activePartner,
      dmPresenceByUserId[activePartner.id]
    );
  }, [activePartner, currentUser, dmPresenceByUserId]);

  const canSeePartnerPresence = useMemo(
    () => (activePartner ? canViewPartnerPresence(currentUser, activePartner) : false),
    [activePartner, currentUser]
  );

  const activePartnerIsMinor = activePartner
    ? getAgeGroup(activePartner.birthDate).ageGroup === '15-17'
    : false;

  const activePartnerCertified = activePartner
    ? getRankFromXP(activePartner.xp, rankThresholds).isCertified
    : false;

  const canSendToActivePartner = useMemo(() => {
    if (!activePartner) return false;
    return canReceiveDirectMessage(
      currentUser,
      activePartner,
      hasSharedCommunity(currentUser, activePartner)
    );
  }, [currentUser, activePartner]);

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
    if (getAgeGroup(activePartner.birthDate).ageGroup === '15-17') {
      return t.messages.minorShieldNotice;
    }
    return t.messages.mutualsOnlyNotice;
  }, [activePartner, canSendToActivePartner, currentUser, t.messages]);

  const isMobileChatFullscreen = isMobileViewport && mobileThreadOpen && Boolean(activePartner);

  // Inform VibeContext of active conversation for live typing & toast suppression
  useEffect(() => {
    if (isMobileViewport && !mobileThreadOpen) {
      setActiveDmPartnerId(null);
      return;
    }
    setActiveDmPartnerId(activePartner?.id ?? null);
    return () => setActiveDmPartnerId(null);
  }, [activePartner?.id, isMobileViewport, mobileThreadOpen, setActiveDmPartnerId]);

  // Mark incoming messages read when viewing active thread
  useEffect(() => {
    if (!activePartner) return;
    if (isMobileViewport && !mobileThreadOpen) return;

    const hasUnread = activeMessages.some(
      (m) => m.status === 'active' && m.senderId === activePartner.id && !m.read
    );
    if (hasUnread) {
      markDmThreadRead(activePartner.id);
    }
  }, [activePartner, activeMessages, isMobileViewport, mobileThreadOpen, markDmThreadRead]);

  // Hide mobile bottom navigation dock while full-screen mobile chat is open
  useEffect(() => {
    setMobileChatOpen(isMobileChatFullscreen);
    return () => setMobileChatOpen(false);
  }, [isMobileChatFullscreen, setMobileChatOpen]);

  // Lock body scroll during full-screen mobile chat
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

  // Reset transient composer state when switching partners
  useEffect(() => {
    recorder.cancelRecording();
    recorder.clearMicBlocked();
    revokePendingPreview();
    setPendingAttachment(null);
    setReplyTo(null);
    setEditingMessage(null);
    setDraft('');
    setComposerError(null);
    setOpenActionMsgId(null);
    setFullEmojiMsgId(null);
    setPinnedCycleIdx(0);
    if (typingStopTimerRef.current !== null) {
      window.clearTimeout(typingStopTimerRef.current);
      typingStopTimerRef.current = null;
    }
    typingActiveRef.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePartner?.id]);

  // Auto-scroll to latest message on thread change / new message / typing
  const activeTyping = activePartner ? Boolean(dmTypingByPartnerId[activePartner.id]) : false;

  useEffect(() => {
    const el = messagesContainerRef.current;
    if (!el) return;
    const scrollToBottom = () => {
      el.scrollTop = el.scrollHeight;
    };
    scrollToBottom();
    const rafId = window.requestAnimationFrame(scrollToBottom);
    return () => window.cancelAnimationFrame(rafId);
  }, [activeMessages.length, activePartner?.id, activeTyping, isMobileChatFullscreen]);

  const stopTypingSignal = useCallback(
    (partnerId?: string) => {
      if (typingStopTimerRef.current !== null) {
        window.clearTimeout(typingStopTimerRef.current);
        typingStopTimerRef.current = null;
      }
      if (typingActiveRef.current && partnerId) {
        typingActiveRef.current = false;
        sendDmTyping(partnerId, false);
      }
    },
    [sendDmTyping]
  );

  const handleSelectPartner = (partnerId: string) => {
    if (activePartner && activePartner.id !== partnerId) {
      stopTypingSignal(activePartner.id);
    }
    setSelectedPartnerId(partnerId);
    setInfoDrawerOpen(false);
    if (isMobileViewport) {
      setMobileThreadOpen(true);
    }
  };

  const handleDraftChange = (value: string) => {
    setDraft(value);
    if (!activePartner || !canSendToActivePartner || editingMessage) return;

    const hasText = value.trim().length > 0;
    if (!hasText) {
      stopTypingSignal(activePartner.id);
      return;
    }

    const now = Date.now();
    if (!typingActiveRef.current || now - lastTypingSentAtRef.current > 2000) {
      typingActiveRef.current = true;
      lastTypingSentAtRef.current = now;
      sendDmTyping(activePartner.id, true);
    }

    if (typingStopTimerRef.current !== null) {
      window.clearTimeout(typingStopTimerRef.current);
    }
    typingStopTimerRef.current = window.setTimeout(() => {
      typingActiveRef.current = false;
      sendDmTyping(activePartner.id, false);
    }, 2400);
  };

  const handlePickMediaFile = (kind: 'image' | 'video' | 'document', file: File) => {
    const check = validateAttachmentUploadMeta({
      kind,
      mimeType: file.type,
      fileName: file.name,
      sizeBytes: file.size,
    });
    if (!check.ok) {
      setComposerError(
        check.errorKey === 'fileTooLarge'
          ? t.messages.fileTooLargeError
          : t.messages.unsupportedFileError
      );
      return;
    }

    revokePendingPreview();
    setComposerError(null);

    if (kind === 'image' || kind === 'video') {
      const previewUrl = URL.createObjectURL(file);
      pendingPreviewUrlRef.current = previewUrl;
      setPendingAttachment({
        kind,
        file,
        previewUrl,
        name: file.name,
        extension: extractFileExtension(file.name),
        sizeBytes: file.size,
        mimeType: file.type || (kind === 'image' ? 'image/jpeg' : 'video/mp4'),
      });
    } else {
      setPendingAttachment({
        kind: 'document',
        file,
        name: file.name,
        extension: extractFileExtension(file.name),
        sizeBytes: file.size,
        mimeType: file.type || 'application/octet-stream',
      });
    }
  };

  const handleComposerSubmit = async () => {
    if (!activePartner) return;
    setComposerError(null);

    if (editingMessage) {
      const res = editDirectMessage(editingMessage.id, draft);
      if (!res.ok) {
        setComposerError(
          res.errorKey === 'unsafeContactInfo'
            ? t.validation.unsafeContactInfo
            : t.messages.inputPlaceholder
        );
        return;
      }
      setEditingMessage(null);
      setDraft('');
      return;
    }

    let attachmentToSend: DirectMessageAttachment | undefined;
    if (pendingAttachment) {
      if (pendingAttachment.kind === 'vibe_post') {
        attachmentToSend = pendingAttachment.attachment;
      } else {
        setIsUploading(true);
        const uploadRes = await uploadDmMedia({
          kind: pendingAttachment.kind,
          blob: pendingAttachment.file,
          fileName: pendingAttachment.name,
          mimeType: pendingAttachment.mimeType,
        });
        setIsUploading(false);

        if (!uploadRes.ok) {
          setComposerError(
            uploadRes.errorKey === 'fileTooLarge'
              ? t.messages.fileTooLargeError
              : uploadRes.errorKey === 'unsupportedFileType'
              ? t.messages.unsupportedFileError
              : t.messages.uploadFailedError
          );
          return;
        }

        if (pendingAttachment.kind === 'image') {
          attachmentToSend = {
            kind: 'image',
            url: uploadRes.data.url,
            name: uploadRes.data.fileName,
            sizeBytes: uploadRes.data.sizeBytes,
            mimeType: uploadRes.data.mimeType,
          };
        } else if (pendingAttachment.kind === 'video') {
          attachmentToSend = {
            kind: 'video',
            url: uploadRes.data.url,
            name: uploadRes.data.fileName,
            sizeBytes: uploadRes.data.sizeBytes,
            mimeType: uploadRes.data.mimeType,
          };
        } else {
          attachmentToSend = {
            kind: 'document',
            url: uploadRes.data.url,
            name: uploadRes.data.fileName,
            extension: uploadRes.data.extension,
            sizeBytes: uploadRes.data.sizeBytes,
            mimeType: uploadRes.data.mimeType,
          };
        }
      }
    }

    const sendRes = sendDirectMessage(
      activePartner.id,
      draft,
      attachmentToSend,
      replyTo ? { replyTo } : undefined
    );

    if (!sendRes.ok) {
      setComposerError(
        sendRes.errorKey === 'unsafeContactInfo'
          ? t.validation.unsafeContactInfo
          : sendRes.errorKey === 'dmNotAllowed'
          ? restrictionReason || t.messages.mutualsOnlyNotice
          : t.messages.inputPlaceholder
      );
      return;
    }

    stopTypingSignal(activePartner.id);
    revokePendingPreview();
    setPendingAttachment(null);
    setReplyTo(null);
    setDraft('');
  };

  const handleSendVoicePreview = async () => {
    if (!activePartner || !recorder.previewNote) return;
    const note = recorder.previewNote;
    const mimeType = note.mimeType || 'audio/webm';
    const check = validateAttachmentUploadMeta({
      kind: 'audio',
      mimeType,
      fileName: 'voice-note.webm',
      sizeBytes: note.blob.size,
    });
    if (!check.ok) {
      setComposerError(t.messages.voiceCaptureError);
      return;
    }

    setIsUploading(true);
    setComposerError(null);
    const uploadRes = await uploadDmMedia({
      kind: 'audio',
      blob: note.blob,
      fileName: 'voice-note.webm',
      mimeType,
    });
    setIsUploading(false);

    if (!uploadRes.ok) {
      setComposerError(t.messages.uploadFailedError);
      return;
    }

    const sendRes = sendDirectMessage(
      activePartner.id,
      '',
      {
        kind: 'audio',
        url: uploadRes.data.url,
        durationSec: note.durationSec,
        waveform: note.waveform,
        mimeType: uploadRes.data.mimeType,
        sizeBytes: uploadRes.data.sizeBytes,
      },
      replyTo ? { replyTo } : undefined
    );

    if (!sendRes.ok) {
      setComposerError(restrictionReason || t.messages.mutualsOnlyNotice);
      return;
    }

    recorder.discardPreview();
    setReplyTo(null);
  };

  const handleJumpToMessage = useCallback((messageId: string) => {
    const target = document.getElementById(`dm-msg-${messageId}`);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightedMsgId(messageId);
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
      highlightTimerRef.current = window.setTimeout(() => {
        setHighlightedMsgId(null);
      }, 1800);
    }
  }, []);

  const handleCopyMessage = async (msg: DirectMessage) => {
    if (!msg.body) return;
    try {
      await navigator.clipboard?.writeText(msg.body);
      showToast(t.messages.copiedToast);
    } catch {
      // Fallback ignored if clipboard permission unavailable
    }
  };

  const handleReportActivePartner = () => {
    if (!activePartner) return;
    setReportTarget({
      targetId: activePartner.id,
      targetType: 'user',
      targetAuthorId: activePartner.id,
      targetExcerpt: `@${activePartner.username}`,
    });
  };

  const currentPinnedBannerMsg =
    pinnedMessages.length > 0
      ? pinnedMessages[pinnedCycleIdx % pinnedMessages.length]
      : null;

  const activePartnerBlockedByMe = activePartner
    ? currentUser.blockedUserIds.includes(activePartner.id)
    : false;

  const chatPanelContent = activePartner ? (
    <div className="relative flex flex-col min-h-0 flex-1 h-full bg-[#FFFDF9] dark:bg-[#131222] overflow-hidden">
      <ConversationHeader
        partner={activePartner}
        partnerAgeGroup={activePartnerIsMinor ? '15-17' : '18-30'}
        partnerIsVibeur={activePartnerCertified}
        presence={activePartnerPresence}
        isTyping={activeTyping}
        canViewPresence={canSeePartnerPresence}
        infoDrawerOpen={infoDrawerOpen}
        locale={locale}
        t={t}
        onBackMobile={() => setMobileThreadOpen(false)}
        onOpenProfile={() => setProfileModalOpen(true)}
        onReportPartner={handleReportActivePartner}
        onToggleInfoDrawer={() => setInfoDrawerOpen((v) => !v)}
      />

      {/* Pinned Message Banner */}
      {currentPinnedBannerMsg && (
        <div
          data-testid="dm-pinned-banner"
          className="shrink-0 px-3 sm:px-4 py-1.5 border-b border-[#14141F]/12 dark:border-white/10 bg-[#FFF9E6] dark:bg-[#231F3D] flex items-center justify-between gap-2"
        >
          <button
            type="button"
            onClick={() => {
              handleJumpToMessage(currentPinnedBannerMsg.id);
              if (pinnedMessages.length > 1) {
                setPinnedCycleIdx((idx) => (idx + 1) % pinnedMessages.length);
              }
            }}
            className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer"
          >
            <Pin className="w-3.5 h-3.5 text-[#D92662] dark:text-[#FF7A96] shrink-0" aria-hidden="true" />
            <span className="text-[11px] font-extrabold text-[#D92662] dark:text-[#FF7A96] shrink-0">
              {pinnedMessages.length > 1
                ? `${t.messages.pinnedMessagesTitle} (${(pinnedCycleIdx % pinnedMessages.length) + 1}/${pinnedMessages.length})`
                : t.messages.pinnedMessagesTitle}
            </span>
            <span className="text-xs font-medium text-[#14141F] dark:text-slate-200 truncate">
              {currentPinnedBannerMsg.body.trim() ||
                (currentPinnedBannerMsg.attachment
                  ? getAttachmentPreviewLabel(currentPinnedBannerMsg.attachment, locale)
                  : '')}
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-auto" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Scrollable Messages Area */}
      <div
        ref={messagesContainerRef}
        onClick={() => {
          if (openActionMsgId || fullEmojiMsgId) {
            setOpenActionMsgId(null);
            setFullEmojiMsgId(null);
          }
        }}
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 sm:px-4 py-3.5 space-y-3"
      >
        {timelineItems.length === 0 ? (
          <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center px-6 space-y-2">
            <div className="w-12 h-12 rounded-2xl border-2 border-[#14141F] dark:border-white/20 bg-[#EFE8FF] dark:bg-[#23203E] flex items-center justify-center">
              <MessageSquare className="w-5 h-5 text-[#6D28D9] dark:text-[#C4B5FD]" aria-hidden="true" />
            </div>
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 max-w-xs">
              {t.messages.emptyThread}
            </p>
          </div>
        ) : (
          timelineItems.map((item) => {
            if (item.kind === 'date') {
              return (
                <div key={item.key} className="flex items-center justify-center py-1">
                  <span className="px-3 py-1 rounded-full border border-[#14141F]/15 dark:border-white/15 bg-[#FAF6F0] dark:bg-[#23203E] text-[11px] font-extrabold text-slate-600 dark:text-slate-300">
                    {item.label}
                  </span>
                </div>
              );
            }

            const msg = item.message;
            const isMine = msg.senderId === currentUser.id;
            const senderProfile = profilesById.get(msg.senderId);
            const senderName = senderProfile?.displayName ?? activePartner.displayName;

            return (
              <div key={item.key} onClick={(e) => e.stopPropagation()}>
                <MessageBubbleItem
                  message={msg}
                  isMine={isMine}
                  currentUserId={currentUser.id}
                  locale={locale}
                  t={t}
                  isHighlighted={highlightedMsgId === msg.id}
                  isActionOpen={openActionMsgId === msg.id}
                  isFullEmojiOpen={fullEmojiMsgId === msg.id}
                  onOpenActionMenu={() => {
                    setFullEmojiMsgId(null);
                    setOpenActionMsgId((cur) => (cur === msg.id ? null : msg.id));
                  }}
                  onCloseMenus={() => {
                    setOpenActionMsgId(null);
                    setFullEmojiMsgId(null);
                  }}
                  onToggleFullEmojiPicker={() => {
                    setOpenActionMsgId(null);
                    setFullEmojiMsgId((cur) => (cur === msg.id ? null : msg.id));
                  }}
                  onToggleReaction={(emoji) => toggleDirectMessageReaction(msg.id, emoji)}
                  onReply={() => {
                    setEditingMessage(null);
                    setReplyTo(buildReplySnapshot(msg, senderName, locale));
                  }}
                  onCopy={() => void handleCopyMessage(msg)}
                  onForward={() => setForwardingMessage(msg)}
                  onTogglePin={() => togglePinDirectMessage(msg.id)}
                  onStartEdit={() => {
                    setReplyTo(null);
                    setEditingMessage(msg);
                    setDraft(msg.body);
                  }}
                  onDelete={() => deleteDirectMessage(msg.id)}
                  onJumpToMessage={handleJumpToMessage}
                  onOpenImageLightbox={(img) => setLightboxImage(img)}
                  onJumpToVibePost={() => {
                    if (isMobileChatFullscreen) {
                      setMobileThreadOpen(false);
                    }
                    setActivePillar('vibe');
                  }}
                />
              </div>
            );
          })
        )}

        {/* Live Typing Indicator Bubble */}
        {activeTyping && (
          <div
            data-testid="dm-typing-indicator"
            className="flex items-center gap-2 pt-1"
          >
            <div className="px-3.5 py-2.5 rounded-2xl border-2 border-[#14141F] dark:border-white/12 bg-[#F4EEFF] dark:bg-[#23203E] inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#8B5CF6] animate-bounce [animation-delay:-0.2s]" />
              <span className="w-2 h-2 rounded-full bg-[#FF4D79] animate-bounce [animation-delay:-0.1s]" />
              <span className="w-2 h-2 rounded-full bg-[#34D399] animate-bounce" />
            </div>
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {t.messages.typingStatus}
            </span>
          </div>
        )}
      </div>

      {/* Composer Bar */}
      <MessageComposerBar
        canSend={canSendToActivePartner}
        blockReasonNotice={restrictionReason}
        draft={draft}
        onDraftChange={handleDraftChange}
        replyTo={replyTo}
        onCancelReply={() => setReplyTo(null)}
        editingMessage={editingMessage}
        onCancelEdit={() => {
          setEditingMessage(null);
          setDraft('');
        }}
        pendingAttachment={pendingAttachment}
        onClearAttachment={() => {
          revokePendingPreview();
          setPendingAttachment(null);
        }}
        onPickMediaFile={handlePickMediaFile}
        onOpenSharePostModal={() => setSharePostModalOpen(true)}
        isUploading={isUploading}
        composerError={composerError}
        onClearError={() => setComposerError(null)}
        onSubmit={handleComposerSubmit}
        isRecording={recorder.isRecording}
        micBlocked={recorder.micBlocked}
        elapsedSec={recorder.elapsedSec}
        liveBars={recorder.liveBars}
        voicePreviewNote={recorder.previewNote}
        onStartRecording={recorder.startRecording}
        onStopToPreview={async () => {
          const note = await recorder.stopToPreview();
          if (!note) {
            setComposerError(t.messages.voiceCaptureError);
          }
        }}
        onCancelRecording={recorder.cancelRecording}
        onDiscardVoicePreview={recorder.discardPreview}
        onSendVoicePreview={handleSendVoicePreview}
        onClearMicBlocked={recorder.clearMicBlocked}
        locale={locale}
        t={t}
      />

      {/* Slide-over Thread Info & Settings Drawer */}
      <AnimatePresence>
        {infoDrawerOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setInfoDrawerOpen(false)}
              className="absolute inset-0 z-20 bg-[#14141F]/35 backdrop-blur-[1px]"
              aria-hidden="true"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
              className="absolute inset-y-0 right-0 z-30 w-full max-w-[320px] shadow-2xl"
            >
              <ThreadInfoDrawer
                partner={activePartner}
                partnerAgeGroup={activePartnerIsMinor ? '15-17' : '18-30'}
                presence={activePartnerPresence}
                canViewPresence={canSeePartnerPresence}
                isPinnedConversation={Boolean(activeThreadState?.isPinned)}
                isMutedConversation={Boolean(activeThreadState?.isMuted)}
                isBlockedByMe={activePartnerBlockedByMe}
                pinnedMessages={pinnedMessages}
                mediaMessages={mediaMessages}
                t={t}
                onClose={() => setInfoDrawerOpen(false)}
                onOpenProfile={() => {
                  setInfoDrawerOpen(false);
                  setProfileModalOpen(true);
                }}
                onTogglePinConversation={() =>
                  updateDmThreadState(activePartner.id, {
                    isPinned: !activeThreadState?.isPinned,
                  })
                }
                onToggleMuteConversation={() =>
                  updateDmThreadState(activePartner.id, {
                    isMuted: !activeThreadState?.isMuted,
                  })
                }
                onJumpToMessage={(msgId) => {
                  setInfoDrawerOpen(false);
                  handleJumpToMessage(msgId);
                }}
                onOpenImageLightbox={(img) => setLightboxImage(img)}
                onToggleBlock={() => {
                  if (activePartnerBlockedByMe) {
                    unblockUser(activePartner.id);
                  } else {
                    blockUser(activePartner.id);
                  }
                }}
                onReportPartner={() => {
                  setInfoDrawerOpen(false);
                  handleReportActivePartner();
                }}
              />
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  ) : (
    <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3 bg-[#FFFDF9] dark:bg-[#131222]">
      <div className="w-14 h-14 rounded-2xl border-2 border-[#14141F] dark:border-white/20 bg-gradient-to-br from-[#EFE8FF] to-[#FCE8F2] dark:from-[#282247] dark:to-[#3A2246] flex items-center justify-center shadow-[3px_3px_0_#14141F] dark:shadow-none">
        <Shield className="w-6 h-6 text-[#D92662] dark:text-[#FF7A96]" aria-hidden="true" />
      </div>
      <p className="font-display font-extrabold text-base text-[#14141F] dark:text-white">
        {t.messages.selectConversation}
      </p>
      <p className="text-xs text-slate-600 dark:text-slate-300 max-w-sm">
        {t.messages.subtitle}
      </p>
    </div>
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
      className="space-y-4"
    >
      {/* Top Page Header */}
      <motion.div variants={STAGGER_ITEM} className="space-y-1">
        <h1 className="font-display text-2xl md:text-3xl font-extrabold tracking-tight flex items-center gap-2.5 text-[#14141F] dark:text-white">
          <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#FF4D79] to-[#8B5CF6] border-2 border-[#14141F] shadow-[2px_2px_0_#14141F] inline-flex items-center justify-center shrink-0">
            <MessageSquare className="w-4 h-4 text-white stroke-[2.25]" aria-hidden="true" />
          </span>
          <span>{t.messages.title}</span>
        </h1>
        <p className="text-sm text-slate-700 dark:text-slate-300 max-w-2xl leading-relaxed">
          {t.messages.subtitle}
        </p>
      </motion.div>

      {/* Two-Panel Workspace */}
      <motion.section
        variants={STAGGER_ITEM}
        aria-label={t.messages.conversationsList}
        className="flex flex-col md:flex-row gap-3.5 md:h-[clamp(480px,calc(100dvh-235px),660px)] min-h-0"
      >
        {/* Left Conversation List Panel */}
        <div
          className={`md:w-[310px] lg:w-[325px] shrink-0 min-h-0 ${
            mobileThreadOpen ? 'hidden md:block' : 'block'
          } rounded-3xl border-2 border-[#14141F] dark:border-white/12 md:border-0 overflow-hidden shadow-[4px_4px_0_#14141F] md:shadow-none dark:shadow-none`}
        >
          <ConversationListPanel
            threads={panelThreads}
            allProfilesById={profilesById}
            selectedPartnerId={activePartner?.id ?? null}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            activeFilter={activeFilter}
            onFilterChange={setActiveFilter}
            unreadCountTotal={totalUnreadCount}
            typingByPartnerId={dmTypingByPartnerId}
            realtimeStatus={dmRealtimeStatus}
            locale={locale}
            t={t}
            onSelectPartner={handleSelectPartner}
            onTogglePinConversation={(partnerId, currentlyPinned) =>
              updateDmThreadState(partnerId, { isPinned: !currentlyPinned })
            }
          />
        </div>

        {/* Right Active Conversation Panel (Desktop/Tablet) */}
        {!isMobileChatFullscreen && (
          <div className="hidden md:flex flex-1 min-w-0 min-h-0 rounded-3xl border-2 border-[#14141F] dark:border-white/12 bg-[#FFFDF9] dark:bg-[#131222] shadow-[4px_4px_0_#14141F] dark:shadow-[0_14px_36px_rgba(6,5,18,0.48)] overflow-hidden">
            {chatPanelContent}
          </div>
        )}
      </motion.section>

      {/* Fullscreen Mobile Chat Portal (< 768px) */}
      {isMobileChatFullscreen &&
        mobileChatPortalTarget &&
        createPortal(
          <div
            role="region"
            data-testid="mobile-fullscreen-chat"
            aria-label={
              activePartner ? `${t.messages.title} — ${activePartner.displayName}` : t.messages.title
            }
            className="fixed inset-0 z-40 flex flex-col h-[100dvh] overflow-hidden bg-[#FFFDF9] dark:bg-[#131222]"
          >
            {chatPanelContent}
          </div>,
          mobileChatPortalTarget
        )}

      {/* Image Lightbox Modal */}
      <ImageLightboxModal
        image={lightboxImage}
        locale={locale}
        closeLabel={t.messages.closeLightbox}
        downloadLabel={t.messages.downloadDocument}
        onClose={() => setLightboxImage(null)}
      />

      {/* Forward Message Modal */}
      <ForwardMessageModal
        message={forwardingMessage}
        currentUser={currentUser}
        profiles={profiles}
        locale={locale}
        t={t}
        onClose={() => setForwardingMessage(null)}
        onForwardTo={(targetPartnerId) => {
          if (!forwardingMessage) return;
          const res = forwardDirectMessage(forwardingMessage.id, targetPartnerId);
          setForwardingMessage(null);
          if (res.ok) {
            showToast(t.messages.forwardedToast);
            handleSelectPartner(targetPartnerId);
          } else {
            showToast(t.messages.mutualsOnlyNotice);
          }
        }}
      />

      {/* Share VIBE Post Modal */}
      <ShareVibePostModal
        isOpen={sharePostModalOpen}
        posts={posts}
        profilesById={profilesById}
        communitiesById={communitiesById}
        locale={locale}
        localize={localize}
        t={t}
        onClose={() => setSharePostModalOpen(false)}
        onPickPost={(attachment) => {
          revokePendingPreview();
          setPendingAttachment({ kind: 'vibe_post', attachment });
          setSharePostModalOpen(false);
        }}
      />

      {/* Partner Profile Modal */}
      <PartnerProfileModal
        partner={profileModalOpen ? activePartner : null}
        presence={activePartner ? activePartnerPresence : null}
        canViewFullProfile={canSeePartnerPresence}
        rankThresholds={rankThresholds}
        interestsById={interestsById}
        communitiesById={communitiesById}
        locale={locale}
        localize={localize}
        t={t}
        onClose={() => setProfileModalOpen(false)}
        onReportPartner={() => {
          setProfileModalOpen(false);
          handleReportActivePartner();
        }}
      />
    </motion.div>
  );
}
