import { ArrowLeft, Flag, Info, Shield, Sparkles, UserRound } from 'lucide-react';
import { formatMessageClock } from '../../logic/messages';
import type { TranslationDictionary } from '../../i18n/translations';
import type { DmPresenceInfo, Locale, Profile } from '../../types/vibe';

interface ConversationHeaderProps {
  partner: Profile;
  partnerAgeGroup: '15-17' | '18-30';
  partnerIsVibeur: boolean;
  presence: DmPresenceInfo;
  isTyping: boolean;
  canViewPresence: boolean;
  infoDrawerOpen: boolean;
  locale: Locale;
  t: TranslationDictionary;
  onBackMobile: () => void;
  onOpenProfile: () => void;
  onReportPartner: () => void;
  onToggleInfoDrawer: () => void;
}

export function ConversationHeader({
  partner,
  partnerAgeGroup,
  partnerIsVibeur,
  presence,
  isTyping,
  canViewPresence,
  infoDrawerOpen,
  locale,
  t,
  onBackMobile,
  onOpenProfile,
  onReportPartner,
  onToggleInfoDrawer,
}: ConversationHeaderProps) {
  const isMinor = partnerAgeGroup === '15-17';

  let statusLine = t.messages.offlineStatus;
  let statusColorClass = 'text-slate-500 dark:text-slate-400';

  if (isTyping) {
    statusLine = t.messages.typingStatus;
    statusColorClass = 'text-[#D92662] dark:text-[#57E6B1] font-bold animate-pulse';
  } else if (canViewPresence) {
    if (presence.isOnline) {
      statusLine = t.messages.onlineStatus;
      statusColorClass = 'text-[#15803D] dark:text-[#57E6B1] font-bold';
    } else if (presence.lastActiveAt) {
      statusLine = `${t.messages.lastSeenPrefix} ${formatMessageClock(presence.lastActiveAt, locale)}`;
    }
  } else if (isMinor) {
    statusLine = t.messages.minorShieldBadge;
    statusColorClass = 'text-[#D92662] dark:text-[#FF7A96] font-bold';
  }

  return (
    <header className="shrink-0 px-3 sm:px-4 py-2.5 border-b-2 border-[#14141F]/12 dark:border-white/10 flex items-center justify-between gap-2 bg-white/95 dark:bg-[#191730]/95 backdrop-blur-sm">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onBackMobile}
          aria-label={t.messages.backToList}
          data-testid="dm-mobile-back"
          className="md:hidden min-w-[44px] min-h-[44px] rounded-2xl border-2 border-[#14141F] dark:border-white/20 bg-[#FAF6F0] dark:bg-[#23203E] text-[#14141F] dark:text-white inline-flex items-center justify-center shrink-0 cursor-pointer touch-manipulation active:scale-95 transition-transform"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onOpenProfile}
          aria-label={`${t.messages.viewProfile}: ${partner.displayName}`}
          className="flex items-center gap-2.5 min-w-0 text-left rounded-2xl p-1 -m-1 hover:bg-[#FAF6F0] dark:hover:bg-white/5 transition-colors cursor-pointer touch-manipulation"
        >
          <div className="relative shrink-0">
            <img
              src={partner.avatarUrl}
              alt={partner.displayName}
              className="w-11 h-11 rounded-2xl border-2 border-[#14141F] dark:border-white/20 object-cover bg-white dark:bg-[#23203E]"
            />
            {canViewPresence && presence.isOnline && (
              <span
                className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#34D399] border-2 border-white dark:border-[#191730]"
                aria-hidden="true"
              />
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-display font-extrabold text-sm sm:text-base text-[#14141F] dark:text-white truncate">
                {partner.displayName}
              </span>
              {partnerIsVibeur && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-gradient-to-r from-[#FF4D79] to-[#8B5CF6] text-white text-[10px] font-extrabold">
                  <Sparkles className="w-2.5 h-2.5" aria-hidden="true" />
                  VIBEUR
                </span>
              )}
              {isMinor && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border border-[#14141F]/30 dark:border-white/20 bg-[#FCE8F2] dark:bg-[#362040] text-[10px] font-extrabold text-[#14141F] dark:text-[#FF9EBB]">
                  <Shield className="w-2.5 h-2.5" aria-hidden="true" />
                  15-17
                </span>
              )}
            </div>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate flex items-center gap-1.5">
              <span>@{partner.username}</span>
              <span aria-hidden="true">·</span>
              <span className={statusColorClass}>{statusLine}</span>
            </p>
          </div>
        </button>
      </div>

      {/* Header Action Buttons */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onOpenProfile}
          aria-label={t.messages.viewProfile}
          title={t.messages.viewProfile}
          data-testid="dm-header-profile-btn"
          className="min-w-[40px] min-h-[40px] px-2.5 rounded-xl border-2 border-[#14141F] dark:border-white/20 bg-[#FAF6F0] dark:bg-[#23203E] text-[#14141F] dark:text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation hover:bg-[#EFE8FF] dark:hover:bg-[#2D294E] active:scale-95 transition-all"
        >
          <UserRound className="w-4 h-4" aria-hidden="true" />
          <span className="hidden lg:inline">{t.messages.viewProfile}</span>
        </button>

        <button
          type="button"
          onClick={onReportPartner}
          aria-label={t.messages.reportUser}
          title={t.messages.reportUser}
          data-testid="dm-header-report-btn"
          className="min-w-[40px] min-h-[40px] rounded-xl border-2 border-[#14141F] dark:border-white/20 bg-white dark:bg-[#23203E] text-slate-700 dark:text-slate-200 hover:text-[#C81E4B] dark:hover:text-[#FF7A96] inline-flex items-center justify-center cursor-pointer touch-manipulation active:scale-95 transition-all"
        >
          <Flag className="w-4 h-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onToggleInfoDrawer}
          aria-label={t.messages.conversationSettings}
          aria-expanded={infoDrawerOpen}
          title={t.messages.conversationSettings}
          data-testid="dm-header-info-btn"
          className={`min-w-[40px] min-h-[40px] rounded-xl border-2 inline-flex items-center justify-center cursor-pointer touch-manipulation active:scale-95 transition-all ${
            infoDrawerOpen
              ? 'border-[#14141F] dark:border-[#FF5E84] bg-[#FFD86B] text-[#14141F]'
              : 'border-[#14141F] dark:border-white/20 bg-white dark:bg-[#23203E] text-[#14141F] dark:text-white hover:bg-[#FAF6F0] dark:hover:bg-[#2D294E]'
          }`}
        >
          <Info className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
