import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Calendar,
  Clock,
  Compass,
  Flame,
  Loader2,
  Search,
  Tag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useVibe } from '../../context/VibeContext';
import type {
  DiscoverSearchEntityKind,
  DiscoverSearchHistoryItem,
  DiscoverSearchSuggestion,
} from '../../logic/discover';

interface DiscoverSearchBarProps {
  query: string;
  onQueryChange: (next: string) => void;
  onClear: () => void;
  suggestions: DiscoverSearchSuggestion[];
  history: DiscoverSearchHistoryItem[];
  isSearching: boolean;
  isGuest: boolean;
  onSubmitQuery: (query: string) => void;
  onSelectSuggestion: (suggestion: DiscoverSearchSuggestion) => void;
  onSelectHistory: (item: DiscoverSearchHistoryItem) => void;
  onDeleteHistoryItem: (entryId: number) => void;
  onClearHistory: () => void;
}

function EntityIcon({ kind }: { kind: DiscoverSearchEntityKind | 'query' }) {
  switch (kind) {
    case 'community':
      return <Compass className="w-4 h-4 text-[#6E44FF] shrink-0" aria-hidden="true" />;
    case 'user':
      return <Users className="w-4 h-4 text-[#0D7366] dark:text-[#57E6B1] shrink-0" aria-hidden="true" />;
    case 'theme':
      return <Tag className="w-4 h-4 text-[#D94826] shrink-0" aria-hidden="true" />;
    case 'quest':
      return <Flame className="w-4 h-4 text-[#FF7A59] shrink-0" aria-hidden="true" />;
    case 'event':
      return <Calendar className="w-4 h-4 text-[#6E44FF] shrink-0" aria-hidden="true" />;
    default:
      return <Clock className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />;
  }
}

export function DiscoverSearchBar({
  query,
  onQueryChange,
  onClear,
  suggestions,
  history,
  isSearching,
  isGuest,
  onSubmitQuery,
  onSelectSuggestion,
  onSelectHistory,
  onDeleteHistoryItem,
  onClearHistory,
}: DiscoverSearchBarProps) {
  const { locale, t } = useVibe();
  const [focused, setFocused] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const trimmed = query.trim();
  const showSuggestions = focused && trimmed.length >= 1 && suggestions.length > 0;
  const showHistory = focused && trimmed.length === 0 && !isGuest && history.length > 0;
  const popoverOpen = showSuggestions || showHistory;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!trimmed) return;
    setFocused(false);
    onSubmitQuery(trimmed);
  };

  return (
    <div ref={containerRef} className="relative">
      <form onSubmit={handleSubmit} className="relative flex items-center">
        <Search
          className="w-4 h-4 text-slate-600 dark:text-slate-300 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <label htmlFor="discover-search" className="sr-only">
          {t.discover.searchLabel}
        </label>
        <input
          id="discover-search"
          type="text"
          role="combobox"
          aria-expanded={popoverOpen}
          aria-controls="discover-search-popover"
          aria-autocomplete="list"
          autoComplete="off"
          value={query}
          onFocus={() => setFocused(true)}
          onChange={(e) => {
            onQueryChange(e.target.value);
            if (!focused) setFocused(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setFocused(false);
            }
          }}
          placeholder={t.discover.searchPlaceholder}
          className="w-full min-h-[46px] pl-10 pr-20 rounded-xl border-2 border-[#14141F] dark:border-white/20 bg-[#FAF7F2] dark:bg-[#17152B] text-base sm:text-sm text-[#14141F] dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#6E44FF]"
        />

        <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
          {isSearching && (
            <Loader2
              className="w-4 h-4 animate-spin text-[#6E44FF] mr-1"
              aria-label={t.discover.searchingLabel}
            />
          )}
          {query.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onClear();
                setFocused(true);
              }}
              aria-label={t.discover.clearSearch}
              className="min-w-[44px] min-h-[44px] rounded-lg inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-black/8 dark:hover:bg-white/10 cursor-pointer touch-manipulation transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </form>

      {popoverOpen && (
        <div
          id="discover-search-popover"
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%+8px)] z-30 rounded-2xl bg-white dark:bg-[#19162E] border-2 border-[#14141F] dark:border-white/25 shadow-[4px_4px_0_#14141F] dark:shadow-[4px_4px_0_rgba(0,0,0,0.65)] overflow-hidden"
        >
          {showSuggestions && (
            <div className="p-2 space-y-1">
              <div className="px-2.5 py-1.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <span>{t.discover.suggestionsTitle}</span>
              </div>
              {suggestions.map((item) => {
                const title = locale === 'fr' ? item.titleFr : item.titleEn;
                const subtitle = locale === 'fr' ? item.subtitleFr : item.subtitleEn;
                const badge = t.discover.entityBadges[item.kind];
                return (
                  <button
                    key={`${item.kind}_${item.id}`}
                    type="button"
                    role="option"
                    aria-selected={false}
                    onClick={() => {
                      setFocused(false);
                      onSelectSuggestion(item);
                    }}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center justify-between gap-3 text-left hover:bg-[#ECE6FF]/70 dark:hover:bg-white/10 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-8 h-8 rounded-lg border border-[#14141F]/20 dark:border-white/15 bg-[#FAF7F2] dark:bg-[#231F3D] flex items-center justify-center shrink-0">
                        <EntityIcon kind={item.kind} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#14141F] dark:text-white truncate">
                          {title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {subtitle}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 px-2 py-0.5 rounded-md border border-[#14141F] dark:border-white/20 bg-[#FAF7F2] dark:bg-[#242042] text-[11px] font-semibold text-[#14141F] dark:text-slate-200">
                      {badge}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {showHistory && (
            <div className="p-2 space-y-1">
              <div className="px-2.5 py-1.5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t.discover.recentSearchesTitle}
                </span>
                <button
                  type="button"
                  onClick={onClearHistory}
                  className="min-h-[44px] md:min-h-[36px] px-2.5 rounded-lg text-xs font-semibold text-[#C81E4B] dark:text-[#FF7A96] hover:bg-[#FFE2DB]/50 dark:hover:bg-white/10 inline-flex items-center gap-1 cursor-pointer touch-manipulation"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.discover.clearHistoryBtn}</span>
                </button>
              </div>
              {history.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-2 rounded-xl hover:bg-[#FAF7F2] dark:hover:bg-white/8 pr-1"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setFocused(false);
                      onSelectHistory(entry);
                    }}
                    className="flex-1 min-h-[44px] px-3 py-2 flex items-center gap-2.5 text-left cursor-pointer min-w-0"
                  >
                    <EntityIcon kind={entry.kind} />
                    <span className="text-sm font-medium text-[#14141F] dark:text-white truncate">
                      {entry.query}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteHistoryItem(entry.id);
                    }}
                    aria-label={t.discover.removeHistoryAria}
                    className="min-w-[44px] min-h-[44px] rounded-lg inline-flex items-center justify-center text-slate-500 hover:text-[#C81E4B] dark:text-slate-400 dark:hover:text-[#FF7A96] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
