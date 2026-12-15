import {
  Ban,
  Bell,
  BellOff,
  FileText,
  Flag,
  Pin,
  PinOff,
  Shield,
  UserRound,
  X,
} from 'lucide-react';
import type { TranslationDictionary } from '../../i18n/translations';
import type { DirectMessage, DmPresenceInfo, Profile } from '../../types/vibe';

interface ThreadInfoDrawerProps {
  partner: Profile;
  partnerAgeGroup: '15-17' | '18-30';
  presence: DmPresenceInfo;
  canViewPresence: boolean;
  isPinnedConversation: boolean;
  isMutedConversation: boolean;
  isBlockedByMe: boolean;
  pinnedMessages: DirectMessage[];
  mediaMessages: DirectMessage[];
  t: TranslationDictionary;
  onClose: () => void;
  onOpenProfile: () => void;
  onTogglePinConversation: () => void;
  onToggleMuteConversation: () => void;
  onJumpToMessage: (messageId: string) => void;
  onOpenImageLightbox: (image: { url: string; name: string; sizeBytes: number }) => void;
  onToggleBlock: () => void;
  onReportPartner: () => void;
}

export function ThreadInfoDrawer({
  partner,
  partnerAgeGroup,
  presence,
  canViewPresence,
  isPinnedConversation,
  isMutedConversation,
  isBlockedByMe,
  pinnedMessages,
  mediaMessages,
  t,
  onClose,
  onOpenProfile,
  onTogglePinConversation,
  onToggleMuteConversation,
  onJumpToMessage,
  onOpenImageLightbox,
  onToggleBlock,
  onReportPartner,
}: ThreadInfoDrawerProps) {
  return (
    <aside
      aria-label={t.messages.conversationSettings}
      data-testid="dm-info-drawer"
      className="w-full lg:w-[300px] xl:w-[320px] shrink-0 border-l-2 border-[#14141F]/12 dark:border-white/10 bg-[#FAF6F0]/90 dark:bg-[#16142A] flex flex-col min-h-0 h-full overflow-y-auto overscroll-contain p-4 space-y-4"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display font-extrabold text-sm text-[#14141F] dark:text-white">
          {t.messages.conversationSettings}
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.messages.closeDrawer}
          className="min-w-[36px] min-h-[36px] rounded-xl border-2 border-[#14141F] dark:border-white/20 bg-white dark:bg-[#23203E] text-[#14141F] dark:text-white inline-flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Partner Card */}
      <div className="rounded-2xl border-2 border-[#14141F] dark:border-white/15 bg-white dark:bg-[#191730] p-3.5 text-center space-y-2.5 shadow-[3px_3px_0_#14141F] dark:shadow-none">
        <div className="relative inline-block">
          <img
            src={partner.avatarUrl}
            alt={partner.displayName}
            className="w-16 h-16 rounded-2xl border-2 border-[#14141F] dark:border-white/20 object-cover mx-auto"
          />
          {canViewPresence && presence.isOnline && (
            <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#34D399] border-2 border-white dark:border-[#191730]" />
          )}
        </div>
        <div>
          <p className="font-display font-extrabold text-base text-[#14141F] dark:text-white">
            {partner.displayName}
          </p>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            @{partner.username}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenProfile}
          className="w-full min-h-[40px] rounded-xl border-2 border-[#14141F] dark:border-white/20 bg-[#EFE8FF] dark:bg-[#282247] text-[#14141F] dark:text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#E2D4FF] dark:hover:bg-[#322A57]"
        >
          <UserRound className="w-4 h-4" aria-hidden="true" />
          <span>{t.messages.viewProfile}</span>
        </button>
      </div>

      {/* Conversation Quick Toggles */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onTogglePinConversation}
          aria-pressed={isPinnedConversation}
          className={`min-h-[44px] px-2.5 py-2 rounded-2xl border-2 text-xs font-extrabold inline-flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
            isPinnedConversation
              ? 'border-[#14141F] bg-[#FFD86B] text-[#14141F]'
              : 'border-[#14141F]/25 dark:border-white/15 bg-white dark:bg-[#191730] text-[#14141F] dark:text-white'
          }`}
        >
          {isPinnedConversation ? (
            <PinOff className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Pin className="w-4 h-4" aria-hidden="true" />
          )}
          <span className="truncate max-w-full">
            {isPinnedConversation ? t.messages.unpinAction : t.messages.pinAction}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleMuteConversation}
          aria-pressed={isMutedConversation}
          className={`min-h-[44px] px-2.5 py-2 rounded-2xl border-2 text-xs font-extrabold inline-flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
            isMutedConversation
              ? 'border-[#14141F] bg-[#FCE8F2] dark:bg-[#3A2246] text-[#D92662] dark:text-[#FF7A96]'
              : 'border-[#14141F]/25 dark:border-white/15 bg-white dark:bg-[#191730] text-[#14141F] dark:text-white'
          }`}
        >
          {isMutedConversation ? (
            <BellOff className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Bell className="w-4 h-4" aria-hidden="true" />
          )}
          <span className="truncate max-w-full">
            {isMutedConversation ? t.messages.unmuteConversation : t.messages.mutedBadge}
          </span>
        </button>
      </div>

      {/* Pinned Messages */}
      <section className="rounded-2xl border-2 border-[#14141F]/15 dark:border-white/12 bg-white dark:bg-[#191730] p-3 space-y-2">
        <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
          <Pin className="w-3.5 h-3.5 text-[#D92662] dark:text-[#FF7A96]" aria-hidden="true" />
          <span>{t.messages.pinnedMessagesTitle}</span>
        </h4>
        {pinnedMessages.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.messages.noPinnedMessages}</p>
        ) : (
          <div className="space-y-1.5">
            {pinnedMessages.map((pm) => (
              <button
                key={pm.id}
                type="button"
                onClick={() => onJumpToMessage(pm.id)}
                className="w-full text-left p-2 rounded-xl border border-[#14141F]/15 dark:border-white/10 bg-[#FAF6F0] dark:bg-[#23203E] hover:border-[#FF4D79] text-xs text-[#14141F] dark:text-slate-100 truncate cursor-pointer"
              >
                {pm.body || pm.attachment?.kind || '...'}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Shared Media */}
      <section className="rounded-2xl border-2 border-[#14141F]/15 dark:border-white/12 bg-white dark:bg-[#191730] p-3 space-y-2">
        <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
          {t.messages.sharedMediaTitle}
        </h4>
        {mediaMessages.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.messages.noSharedMedia}</p>
        ) : (
          <div className="grid grid-cols-3 gap-1.5">
            {mediaMessages.slice(0, 9).map((m) => {
              const att = m.attachment!;
              if (att.kind === 'image') {
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() =>
                      onOpenImageLightbox({
                        url: att.url,
                        name: att.name,
                        sizeBytes: att.sizeBytes,
                      })
                    }
                    aria-label={att.name}
                    className="aspect-square rounded-xl overflow-hidden border border-[#14141F]/20 dark:border-white/15 cursor-pointer"
                  >
                    <img
                      src={att.url}
                      alt={att.name}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </button>
                );
              }
              if (att.kind === 'video') {
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onJumpToMessage(m.id)}
                    aria-label={att.name}
                    className="aspect-square rounded-xl overflow-hidden border border-[#14141F]/20 dark:border-white/15 bg-black relative cursor-pointer"
                  >
                    <video src={att.url} muted className="w-full h-full object-cover opacity-80" />
                  </button>
                );
              }
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onJumpToMessage(m.id)}
                  aria-label={att.kind === 'document' ? att.name : m.id}
                  className="aspect-square rounded-xl border border-[#14141F]/20 dark:border-white/15 bg-[#EFE8FF] dark:bg-[#23203E] flex flex-col items-center justify-center p-1 text-[#6D28D9] dark:text-[#C4B5FD] cursor-pointer"
                >
                  <FileText className="w-4 h-4" aria-hidden="true" />
                  <span className="text-[9px] font-bold truncate w-full text-center mt-0.5">
                    {att.kind === 'document' ? att.extension : att.kind}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Safety & Privacy Controls */}
      <section className="rounded-2xl border-2 border-[#14141F]/15 dark:border-white/12 bg-white dark:bg-[#191730] p-3 space-y-2">
        <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
          <Shield className="w-3.5 h-3.5 text-[#34D399]" aria-hidden="true" />
          <span>{t.messages.safetyTitle}</span>
        </h4>
        <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
          {partnerAgeGroup === '15-17' ? t.messages.minorShieldNotice : t.messages.subtitle}
        </p>

        <div className="pt-1 space-y-1.5">
          <button
            type="button"
            onClick={onToggleBlock}
            className="w-full min-h-[40px] px-3 rounded-xl border-2 border-[#14141F]/25 dark:border-white/15 bg-[#FAF6F0] dark:bg-[#23203E] text-xs font-extrabold text-[#14141F] dark:text-white inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#FFE8EE] dark:hover:bg-[#3A2246]"
          >
            <Ban className="w-3.5 h-3.5 text-[#D92662]" aria-hidden="true" />
            <span>{isBlockedByMe ? t.messages.unblockUser : t.messages.blockUser}</span>
          </button>

          <button
            type="button"
            onClick={onReportPartner}
            className="w-full min-h-[40px] px-3 rounded-xl border-2 border-[#C81E4B]/40 bg-[#FFE8EE] dark:bg-[#3A2246] text-xs font-extrabold text-[#9F1239] dark:text-[#FF9EBB] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Flag className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.messages.reportUser}</span>
          </button>
        </div>
      </section>
    </aside>
  );
}
