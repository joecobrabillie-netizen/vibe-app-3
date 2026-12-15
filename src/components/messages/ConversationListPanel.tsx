import { motion } from 'motion/react';
import { BellOff, Pin, PinOff, Search, Shield, X } from 'lucide-react';
import {
  formatMessageClock,
  type ConversationFilterTab,
  type ThreadSummary,
} from '../../logic/messages';
import type { DmRealtimeStatus } from '../../hooks/useMessagesRealtime';
import type { TranslationDictionary } from '../../i18n/translations';
import type { Locale, Profile } from '../../types/vibe';

interface ConversationListPanelProps {
  threads: ThreadSummary[];
  allProfilesById: Map<string, Profile>;
  selectedPartnerId: string | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  activeFilter: ConversationFilterTab;
  onFilterChange: (filter: ConversationFilterTab) => void;
  unreadCountTotal: number;
  typingByPartnerId: Record<string, boolean>;
  realtimeStatus: DmRealtimeStatus;
  locale: Locale;
  t: TranslationDictionary;
  onSelectPartner: (partnerId: string) => void;
  onTogglePinConversation: (partnerId: string, currentlyPinned: boolean) => void;
}

export function ConversationListPanel({
  threads,
  allProfilesById,
  selectedPartnerId,
  searchQuery,
  onSearchChange,
  activeFilter,
  onFilterChange,
  unreadCountTotal,
  typingByPartnerId,
  realtimeStatus,
  locale,
  t,
  onSelectPartner,
  onTogglePinConversation,
}: ConversationListPanelProps) {
  const pinnedThreads = threads.filter((item) => item.isPinned);
  const regularThreads = threads.filter((item) => !item.isPinned);

  const filters: Array<{ id: ConversationFilterTab; label: string }> = [
    { id: 'all', label: t.messages.filterAll },
    { id: 'unread', label: t.messages.filterUnread },
    { id: 'online', label: t.messages.filterOnline },
  ];

  const statusBadgeText =
    realtimeStatus === 'connected'
      ? t.messages.realtimeConnected
      : realtimeStatus === 'connecting'
      ? t.messages.realtimeConnecting
      : realtimeStatus === 'reconnecting'
      ? t.messages.realtimeReconnecting
      : t.messages.realtimeOffline;

  const statusDotClass =
    realtimeStatus === 'connected'
      ? 'bg-[#34D399]'
      : realtimeStatus === 'connecting' || realtimeStatus === 'reconnecting'
      ? 'bg-amber-400 animate-pulse'
      : 'bg-slate-400';

  const renderThreadRow = (item: ThreadSummary) => {
    const partner = allProfilesById.get(item.partnerId);
    if (!partner) return null;
    const isSelected = selectedPartnerId === partner.id;
    const isTyping = Boolean(typingByPartnerId[partner.id]);
    const isMinor = item.partnerAgeGroup === '15-17';

    return (
      <div
        key={partner.id}
        data-testid={`conversation-item-${partner.id}`}
        className={`group relative rounded-2xl border-2 transition-[border-color,background-color,box-shadow,transform] duration-150 flex items-center gap-1 pr-1.5 ${
          isSelected
            ? 'border-[#14141F] dark:border-[#FF5E84]/70 bg-[#FFF3F6] dark:bg-[#282247] shadow-[3px_3px_0_#14141F] dark:shadow-[0_6px_18px_rgba(255,77,121,0.18)]'
            : 'border-transparent hover:border-[#14141F]/25 dark:hover:border-white/15 hover:bg-[#FAF6F0]/80 dark:hover:bg-[#1E1C36]'
        }`}
      >
        {isSelected && (
          <motion.span
            layoutId="dm-active-thread-bar"
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="absolute left-1 top-2.5 bottom-2.5 w-1 rounded-full bg-gradient-to-b from-[#FF5E84] to-[#8B5CF6]"
            aria-hidden="true"
          />
        )}

        <button
          type="button"
          onClick={() => onSelectPartner(partner.id)}
          aria-pressed={isSelected}
          aria-label={`${partner.displayName} (@${partner.username})`}
          className="flex-1 min-w-0 p-2.5 pl-3 text-left flex items-center gap-3 cursor-pointer touch-manipulation"
        >
          {/* Avatar + Online Dot */}
          <div className="relative shrink-0">
            <img
              src={partner.avatarUrl}
              alt={partner.displayName}
              className="w-12 h-12 rounded-2xl border-2 border-[#14141F] dark:border-white/20 object-cover bg-white dark:bg-[#23203E]"
            />
            {item.presence.isOnline && (
              <span
                title={t.messages.onlineStatus}
                aria-label={t.messages.onlineStatus}
                className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#34D399] border-2 border-white dark:border-[#191730]"
              />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-display font-extrabold text-sm text-[#14141F] dark:text-white truncate">
                  {partner.displayName}
                </span>
                {isMinor && (
                  <Shield
                    className="w-3.5 h-3.5 text-[#D92662] dark:text-[#FF7A96] shrink-0"
                    aria-label={t.messages.minorShieldBadge}
                  />
                )}
                {item.isMuted && (
                  <BellOff
                    className="w-3 h-3 text-slate-400 shrink-0"
                    aria-label={t.messages.mutedBadge}
                  />
                )}
              </div>
              {item.lastMessage && (
                <span className="text-[10px] font-mono font-bold text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                  {formatMessageClock(item.lastMessage.createdAt, locale)}
                </span>
              )}
            </div>

            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
              @{partner.username}
            </p>

            <div className="flex items-center justify-between gap-2 mt-0.5">
              {isTyping ? (
                <p className="text-xs font-bold text-[#D92662] dark:text-[#57E6B1] truncate animate-pulse">
                  {t.messages.typingStatus}
                </p>
              ) : (
                <p
                  className={`text-xs truncate ${
                    item.unreadCount > 0
                      ? 'font-bold text-[#14141F] dark:text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {item.previewText || t.messages.emptyThread}
                </p>
              )}

              {item.unreadCount > 0 && (
                <span
                  data-testid={`unread-badge-${partner.id}`}
                  className="shrink-0 min-w-[20px] h-[20px] px-1.5 rounded-full bg-gradient-to-r from-[#FF4D79] to-[#D92662] text-white text-[10px] font-extrabold inline-flex items-center justify-center shadow-sm tabular-nums"
                >
                  {item.unreadCount}
                </span>
              )}
            </div>
          </div>
        </button>

        {/* Pin / Unpin Conversation Quick Button */}
        <button
          type="button"
          onClick={() => onTogglePinConversation(partner.id, item.isPinned)}
          aria-label={
            item.isPinned
              ? `${t.messages.unpinConversation}: ${partner.displayName}`
              : `${t.messages.pinConversation}: ${partner.displayName}`
          }
          title={item.isPinned ? t.messages.unpinConversation : t.messages.pinConversation}
          className={`min-w-[34px] min-h-[34px] rounded-xl inline-flex items-center justify-center cursor-pointer touch-manipulation transition-[opacity,background-color,color] duration-150 ${
            item.isPinned
              ? 'text-[#D92662] dark:text-[#FF7A96] bg-[#FCE8F2]/80 dark:bg-white/10 opacity-100'
              : 'text-slate-400 hover:text-[#14141F] dark:hover:text-white hover:bg-white dark:hover:bg-white/10 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100'
          }`}
        >
          {item.isPinned ? (
            <PinOff className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <Pin className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </button>
      </div>
    );
  };

  const emptyMessage =
    activeFilter === 'unread'
      ? t.messages.emptyUnreadFilter
      : activeFilter === 'online'
      ? t.messages.emptyOnlineFilter
      : t.messages.emptyConversations;

  return (
    <aside
      aria-label={t.messages.conversationsList}
      className="flex flex-col min-h-0 h-full bg-white dark:bg-[#191730] md:rounded-3xl md:border-2 md:border-[#14141F] dark:md:border-white/12 md:shadow-[4px_4px_0_#14141F] dark:md:shadow-[0_12px_32px_rgba(6,5,18,0.45)] overflow-hidden"
    >
      {/* Top Panel Title + Live Dot */}
      <div className="shrink-0 p-3.5 border-b-2 border-[#14141F]/12 dark:border-white/10 space-y-3 bg-[#FAF6F0]/60 dark:bg-[#16142A]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="font-display font-extrabold text-base text-[#14141F] dark:text-white">
              {t.messages.conversationsList}
            </h2>
            {unreadCountTotal > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-[#FF4D79] text-white text-[11px] font-extrabold tabular-nums">
                {unreadCountTotal}
              </span>
            )}
          </div>
          <span
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full border border-[#14141F]/15 dark:border-white/15 bg-white dark:bg-[#23203E] text-[10px] font-bold text-slate-600 dark:text-slate-300"
            title={statusBadgeText}
          >
            <span className={`w-2 h-2 rounded-full ${statusDotClass}`} aria-hidden="true" />
            <span>{statusBadgeText}</span>
          </span>
        </div>

        {/* Dynamic Search Bar */}
        <div className="relative">
          <Search
            className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t.messages.searchPlaceholder}
            aria-label={t.messages.searchPlaceholder}
            data-testid="dm-search-input"
            className="w-full min-h-[42px] pl-9 pr-9 rounded-2xl border-2 border-[#14141F] dark:border-white/15 bg-white dark:bg-[#131222] text-sm font-medium text-[#14141F] dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-2 focus:outline-[#FF4D79]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label={t.messages.clearSearch}
              className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[28px] min-h-[28px] rounded-full inline-flex items-center justify-center text-slate-500 hover:text-[#14141F] dark:hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Filter Tabs */}
        <div
          role="tablist"
          aria-label={t.messages.conversationsList}
          className="grid grid-cols-3 gap-1 p-1 rounded-2xl border-2 border-[#14141F]/15 dark:border-white/10 bg-white dark:bg-[#131222]"
        >
          {filters.map((f) => {
            const active = activeFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`dm-filter-${f.id}`}
                onClick={() => onFilterChange(f.id)}
                className={`relative min-h-[34px] px-2 rounded-xl text-xs font-extrabold cursor-pointer transition-colors touch-manipulation ${
                  active
                    ? 'text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-[#14141F] dark:hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="dm-filter-pill"
                    transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#FF4D79] to-[#8B5CF6] shadow-sm"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{f.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Thread List */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2.5 space-y-3">
        {threads.length === 0 ? (
          <div className="py-10 px-4 text-center">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {emptyMessage}
            </p>
          </div>
        ) : (
          <>
            {pinnedThreads.length > 0 && (
              <section aria-label={t.messages.pinnedSection} className="space-y-1.5">
                <p className="px-2 text-[10px] font-extrabold uppercase tracking-wider text-[#D92662] dark:text-[#FF7A96] flex items-center gap-1">
                  <Pin className="w-3 h-3" aria-hidden="true" />
                  <span>{t.messages.pinnedSection}</span>
                </p>
                <div className="space-y-1">{pinnedThreads.map(renderThreadRow)}</div>
              </section>
            )}

            {regularThreads.length > 0 && (
              <section aria-label={t.messages.allSection} className="space-y-1.5">
                {pinnedThreads.length > 0 && (
                  <p className="px-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t.messages.allSection}
                  </p>
                )}
                <div className="space-y-1">{regularThreads.map(renderThreadRow)}</div>
              </section>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
