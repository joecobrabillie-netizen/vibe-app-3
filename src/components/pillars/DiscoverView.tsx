import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Bell,
  BellRing,
  Calendar,
  CalendarPlus,
  Compass,
  Flame,
  HeartHandshake,
  MapPin,
  RefreshCw,
  SearchX,
  ShieldCheck,
  Sparkles,
  Tag,
  TrendingUp,
  Users,
  Zap,
} from 'lucide-react';
import { useVibe } from '../../context/VibeContext';
import { useCanHover } from '../../hooks/useCanHover';
import { formatRelativeTime, getAgeGroup } from '../../logic/vibeRules';
import {
  DISCOVER_PAGE_SIZE,
  type DiscoverCategory,
  type DiscoverCommunityItem,
  type DiscoverEventItem,
  type DiscoverRecommendationSectionId,
  type DiscoverRecommendationsResponse,
  type DiscoverSearchHistoryItem,
  type DiscoverSearchResponse,
  type DiscoverSearchSuggestion,
} from '../../logic/discover';
import {
  DISCOVER_EVENT_TYPES,
  formatEventDateTimeWithZone,
  type DiscoverEventTypeFilter,
} from '../../logic/discoverEvents';
import {
  deleteDiscoverSearchHistoryApi,
  fetchDiscoverEventsApi,
  fetchDiscoverRecommendationsApi,
  fetchDiscoverSearchHistoryApi,
  recordDiscoverSearchHistoryApi,
  searchDiscoverApi,
  toggleDiscoverEventRsvpApi,
  type DiscoverEventsFeedClientResponse,
} from '../../services/discoverApi';
import { SPRING_SNAPPY, STAGGER_CONTAINER, STAGGER_ITEM } from '../ui/MotionPrimitives';
import { SafeImage } from '../ui/SafeImage';
import { VibeurBadge } from '../ui/VibeurBadge';
import { DiscoverSearchBar } from '../discover/DiscoverSearchBar';
import { DiscoverCommunityCard } from '../discover/DiscoverCommunityCard';
import { DiscoverCommunityDetailView } from '../discover/DiscoverCommunityDetailView';
import { DiscoverEventCard } from '../discover/DiscoverEventCard';
import { DiscoverEventDetailView } from '../discover/DiscoverEventDetailView';
import { PublishEventModal } from '../discover/PublishEventModal';

const ZERO_OFFSETS: Record<DiscoverRecommendationSectionId, number> = {
  recommended: 0,
  popular: 0,
  new: 0,
  active: 0,
  friends: 0,
};

export function DiscoverView() {
  const {
    authStatus,
    firebaseUser,
    needsCloudOnboarding,
    currentUser,
    state: { quests, profiles },
    searchQuery: query,
    setSearchQuery: setQuery,
    discoverRefreshKey,
    locale,
    t,
    localize,
    toggleCommunityMembership,
    setActivePillar,
    showToast,
    refreshDbNotifications,
    refreshProgression,
    markNotificationsRead,
  } = useVibe();

  const canHover = useCanHover();
  const isGuest = authStatus === 'guest';
  const activeFirebaseUser = !isGuest && firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
  const viewerAgeGroup = isGuest ? '15-17' : getAgeGroup(currentUser.birthDate).ageGroup;

  const [category, setCategory] = useState<DiscoverCategory>('all');
  const [refreshSeed, setRefreshSeed] = useState(1);
  const [selectedDetailCommunityId, setSelectedDetailCommunityId] = useState<string | null>(null);
  const [selectedDetailEventId, setSelectedDetailEventId] = useState<string | null>(null);
  const [eventDetailSourceCommunityId, setEventDetailSourceCommunityId] =
    useState<string | null>(null);

  // Events section & Publish modal state
  const [eventTypeFilter, setEventTypeFilter] = useState<DiscoverEventTypeFilter>('all');
  const [eventsFeed, setEventsFeed] = useState<DiscoverEventsFeedClientResponse | null>(null);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [loadingMoreEvents, setLoadingMoreEvents] = useState(false);
  const [rsvpBusyEventId, setRsvpBusyEventId] = useState<string | null>(null);
  const [eventsVersion, setEventsVersion] = useState(0);
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [publishInitialCommunityId, setPublishInitialCommunityId] = useState<string | null>(null);

  // Dynamic search & history state
  const [searchResults, setSearchResults] = useState<DiscoverSearchResponse | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchHistory, setSearchHistory] = useState<DiscoverSearchHistoryItem[]>([]);

  // Recommendations & progressive pagination state
  const [recommendations, setRecommendations] = useState<DiscoverRecommendationsResponse | null>(null);
  const [loadingRecs, setLoadingRecs] = useState(true);
  const [loadingMoreSection, setLoadingMoreSection] =
    useState<DiscoverRecommendationSectionId | null>(null);
  const [sectionOffsets, setSectionOffsets] = useState<
    Record<DiscoverRecommendationSectionId, number>
  >(() => ({ ...ZERO_OFFSETS }));

  const searchAbortRef = useRef<AbortController | null>(null);

  // Close community/event detail views if profile switches
  useEffect(() => {
    setSelectedDetailCommunityId(null);
    setSelectedDetailEventId(null);
    setEventDetailSourceCommunityId(null);
    setSectionOffsets({ ...ZERO_OFFSETS });
  }, [currentUser.id, authStatus]);

  // Reset pagination offsets when category, refreshSeed, or membership/interest refresh changes
  useEffect(() => {
    setSectionOffsets({ ...ZERO_OFFSETS });
  }, [category, refreshSeed, discoverRefreshKey]);

  // Hydrate persisted search history for signed-in / demo users
  useEffect(() => {
    if (isGuest) {
      setSearchHistory([]);
      return;
    }
    let cancelled = false;
    void fetchDiscoverSearchHistoryApi({
      firebaseUser: activeFirebaseUser,
      profileId: currentUser.id,
      isGuest: false,
    }).then((items) => {
      if (!cancelled) setSearchHistory(items);
    });
    return () => {
      cancelled = true;
    };
  }, [activeFirebaseUser, currentUser.id, isGuest]);

  // Load initial page of all 5 personalized recommendation sections
  useEffect(() => {
    let cancelled = false;
    setLoadingRecs(true);

    void fetchDiscoverRecommendationsApi({
      firebaseUser: activeFirebaseUser,
      profileId: currentUser.id,
      isGuest,
      category,
      refreshSeed,
      fallbackInterestIds: currentUser.interests,
      limit: DISCOVER_PAGE_SIZE,
    }).then((res) => {
      if (cancelled) return;
      if (res) {
        setRecommendations(res);
      }
      setLoadingRecs(false);
    });

    return () => {
      cancelled = true;
    };
  }, [
    activeFirebaseUser,
    currentUser.id,
    currentUser.interests,
    isGuest,
    category,
    refreshSeed,
    discoverRefreshKey,
  ]);

  // Load Events feed for Discover's Événements section
  useEffect(() => {
    let cancelled = false;
    setLoadingEvents(true);

    void fetchDiscoverEventsApi({
      firebaseUser: activeFirebaseUser,
      profileId: currentUser.id,
      isGuest,
      eventType: eventTypeFilter,
      category,
      offset: 0,
      limit: 6,
    }).then((feed) => {
      if (cancelled) return;
      if (feed) {
        setEventsFeed(feed);
      }
      setLoadingEvents(false);
    });

    return () => {
      cancelled = true;
    };
  }, [
    activeFirebaseUser,
    currentUser.id,
    isGuest,
    eventTypeFilter,
    category,
    discoverRefreshKey,
    eventsVersion,
  ]);

  // Debounced multi-entity dynamic search
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      searchAbortRef.current?.abort();
      setSearchResults(null);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    const timer = window.setTimeout(() => {
      searchAbortRef.current?.abort();
      const controller = new AbortController();
      searchAbortRef.current = controller;

      void searchDiscoverApi({
        firebaseUser: activeFirebaseUser,
        profileId: currentUser.id,
        isGuest,
        query: trimmed,
        category,
        limitPerType: 6,
        signal: controller.signal,
      })
        .then((res) => {
          if (controller.signal.aborted) return;
          setSearchResults(res);
          setIsSearching(false);
        })
        .catch((err) => {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          setIsSearching(false);
        });
    }, 220);

    return () => {
      window.clearTimeout(timer);
    };
  }, [query, category, activeFirebaseUser, currentUser.id, isGuest]);

  const recordHistory = useCallback(
    async (
      rawTerm: string,
      kind: DiscoverSearchSuggestion['kind'] | 'query' = 'query',
      targetId: string | null = null
    ) => {
      if (isGuest || rawTerm.trim().length < 2) return;
      const updated = await recordDiscoverSearchHistoryApi({
        firebaseUser: activeFirebaseUser,
        profileId: currentUser.id,
        isGuest: false,
        query: rawTerm.trim(),
        kind,
        targetId,
      });
      setSearchHistory(updated);
    },
    [activeFirebaseUser, currentUser.id, isGuest]
  );

  const handleClearSearch = useCallback(() => {
    setQuery('');
    setSearchResults(null);
  }, [setQuery]);

  const handleSubmitQuery = useCallback(
    (submitted: string) => {
      setQuery(submitted);
      void recordHistory(submitted, 'query', null);
    },
    [setQuery, recordHistory]
  );

  const handleSelectSuggestion = useCallback(
    (suggestion: DiscoverSearchSuggestion) => {
      const label = locale === 'fr' ? suggestion.titleFr : suggestion.titleEn;
      void recordHistory(label, suggestion.kind, suggestion.id);

      if (suggestion.kind === 'community') {
        setSelectedDetailEventId(null);
        setSelectedDetailCommunityId(suggestion.id);
        return;
      }
      if (suggestion.kind === 'event') {
        setEventDetailSourceCommunityId(null);
        setSelectedDetailCommunityId(null);
        setSelectedDetailEventId(suggestion.id);
        return;
      }
      if (suggestion.kind === 'quest') {
        setActivePillar('sidequest');
        return;
      }
      setQuery(label);
    },
    [locale, recordHistory, setActivePillar, setQuery]
  );

  const handleSelectHistory = useCallback(
    (entry: DiscoverSearchHistoryItem) => {
      if (entry.kind === 'community' && entry.targetId) {
        setSelectedDetailCommunityId(entry.targetId);
        return;
      }
      setQuery(entry.query);
    },
    [setQuery]
  );

  const handleDeleteHistoryItem = useCallback(
    async (entryId: number) => {
      const updated = await deleteDiscoverSearchHistoryApi({
        firebaseUser: activeFirebaseUser,
        profileId: currentUser.id,
        isGuest,
        entryId,
      });
      setSearchHistory(updated);
    },
    [activeFirebaseUser, currentUser.id, isGuest]
  );

  const handleClearHistory = useCallback(async () => {
    const updated = await deleteDiscoverSearchHistoryApi({
      firebaseUser: activeFirebaseUser,
      profileId: currentUser.id,
      isGuest,
      entryId: 'all',
    });
    setSearchHistory(updated);
  }, [activeFirebaseUser, currentUser.id, isGuest]);

  const handleLoadMoreSection = useCallback(
    async (sectionId: DiscoverRecommendationSectionId) => {
      if (!recommendations || loadingMoreSection) return;
      const nextOffset = sectionOffsets[sectionId] + DISCOVER_PAGE_SIZE;
      setLoadingMoreSection(sectionId);
      try {
        const res = await fetchDiscoverRecommendationsApi({
          firebaseUser: activeFirebaseUser,
          profileId: currentUser.id,
          isGuest,
          category,
          refreshSeed,
          fallbackInterestIds: currentUser.interests,
          sectionOffsets: { [sectionId]: nextOffset },
          limit: DISCOVER_PAGE_SIZE,
        });
        if (!res) return;
        const incomingPage = res.sections[sectionId];
        setSectionOffsets((prev) => ({ ...prev, [sectionId]: nextOffset }));
        setRecommendations((prev) => {
          if (!prev) return res;
          const existingIds = new Set(prev.sections[sectionId].items.map((c) => c.id));
          const appended = incomingPage.items.filter((c) => !existingIds.has(c.id));
          return {
            ...prev,
            sections: {
              ...prev.sections,
              [sectionId]: {
                ...incomingPage,
                items: [...prev.sections[sectionId].items, ...appended],
              },
            },
          };
        });
      } finally {
        setLoadingMoreSection(null);
      }
    },
    [
      recommendations,
      loadingMoreSection,
      sectionOffsets,
      activeFirebaseUser,
      currentUser.id,
      currentUser.interests,
      isGuest,
      category,
      refreshSeed,
    ]
  );

  const handleLoadMoreEvents = useCallback(async () => {
    if (!eventsFeed || !eventsFeed.hasMore || loadingMoreEvents) return;
    setLoadingMoreEvents(true);
    try {
      const next = await fetchDiscoverEventsApi({
        firebaseUser: activeFirebaseUser,
        profileId: currentUser.id,
        isGuest,
        eventType: eventTypeFilter,
        category,
        offset: eventsFeed.items.length,
        limit: 6,
      });
      if (!next) return;
      setEventsFeed((prev) => {
        if (!prev) return next;
        const existing = new Set(prev.items.map((ev) => ev.id));
        const appended = next.items.filter((ev) => !existing.has(ev.id));
        return {
          ...next,
          items: [...prev.items, ...appended],
        };
      });
    } finally {
      setLoadingMoreEvents(false);
    }
  }, [
    eventsFeed,
    loadingMoreEvents,
    activeFirebaseUser,
    currentUser.id,
    isGuest,
    eventTypeFilter,
    category,
  ]);

  const handleToggleEventRsvp = useCallback(
    async (eventId: string) => {
      if (isGuest) {
        showToast(t.discover.detail.rsvpSignInHint);
        return;
      }
      if (rsvpBusyEventId === eventId) return;
      setRsvpBusyEventId(eventId);
      try {
        const res = await toggleDiscoverEventRsvpApi({
          firebaseUser: activeFirebaseUser,
          profileId: currentUser.id,
          eventId,
        });
        if (res.ok) {
          setEventsVersion((v) => v + 1);
          await refreshDbNotifications();
          if (res.userAttending) {
            void refreshProgression();
          }
        }
      } finally {
        setRsvpBusyEventId(null);
      }
    },
    [
      isGuest,
      showToast,
      t.discover.detail.rsvpSignInHint,
      rsvpBusyEventId,
      activeFirebaseUser,
      currentUser.id,
      refreshDbNotifications,
      refreshProgression,
    ]
  );

  const handleOpenPublishModal = useCallback(
    (communityId: string | null = null) => {
      if (isGuest) {
        showToast(t.discover.detail.rsvpSignInHint);
        return;
      }
      setPublishInitialCommunityId(communityId);
      setPublishModalOpen(true);
    },
    [isGuest, showToast, t.discover.detail.rsvpSignInHint]
  );

  const handleEventPublished = useCallback((created: DiscoverEventItem) => {
    setEventsVersion((v) => v + 1);
    setEventsFeed((prev) => {
      if (!prev) return prev;
      if (prev.items.some((e) => e.id === created.id)) return prev;
      return {
        ...prev,
        items: [created, ...prev.items],
        total: prev.total + 1,
      };
    });
  }, []);

  const handleOpenEventDetail = useCallback(
    (eventId: string, sourceCommunityId: string | null = null) => {
      setEventDetailSourceCommunityId(sourceCommunityId);
      setSelectedDetailEventId(eventId);
    },
    []
  );

  const handleMarkEventsNotificationsRead = useCallback(async () => {
    markNotificationsRead();
    setEventsVersion((v) => v + 1);
  }, [markNotificationsRead]);

  const featuredQuests = useMemo(
    () => quests.filter((q) => !q.isArchived).slice(0, 2),
    [quests]
  );

  const categories: { id: DiscoverCategory; label: string }[] = [
    { id: 'all', label: t.discover.allCategories },
    { id: 'creative', label: t.discover.categories.creative },
    { id: 'music', label: t.discover.categories.music },
    { id: 'tech', label: t.discover.categories.tech },
    { id: 'sport', label: t.discover.categories.sport },
    { id: 'culture', label: t.discover.categories.culture },
  ];

  const eventTypeTabs: { id: DiscoverEventTypeFilter; label: string }[] = [
    { id: 'all', label: t.discover.events.allTypes },
    ...DISCOVER_EVENT_TYPES.map((item) => ({
      id: item.id,
      label: t.discover.events.types[item.id],
    })),
  ];

  const publishModalNode = (
    <PublishEventModal
      isOpen={publishModalOpen}
      initialCommunityId={publishInitialCommunityId}
      onClose={() => setPublishModalOpen(false)}
      onPublished={handleEventPublished}
    />
  );

  // Dedicated Event Detail Page
  if (selectedDetailEventId) {
    return (
      <>
        <DiscoverEventDetailView
          eventId={selectedDetailEventId}
          backLabel={
            eventDetailSourceCommunityId
              ? t.discover.events.detail.backToCommunity
              : t.discover.events.detail.backToDiscover
          }
          onBack={() => {
            setSelectedDetailEventId(null);
            setEventDetailSourceCommunityId(null);
          }}
          onOpenCommunity={(communityId) => {
            setSelectedDetailEventId(null);
            setEventDetailSourceCommunityId(null);
            setSelectedDetailCommunityId(communityId);
          }}
          onEventUpdated={() => setEventsVersion((v) => v + 1)}
        />
        {publishModalNode}
      </>
    );
  }

  // Dedicated Community Detail Page
  if (selectedDetailCommunityId) {
    return (
      <>
        <DiscoverCommunityDetailView
          communityId={selectedDetailCommunityId}
          isJoined={currentUser.joinedCommunityIds.includes(selectedDetailCommunityId)}
          onBack={() => setSelectedDetailCommunityId(null)}
          onToggleJoin={toggleCommunityMembership}
          onOpenSidequest={() => setActivePillar('sidequest')}
          onOpenEventDetail={(eventId) =>
            handleOpenEventDetail(eventId, selectedDetailCommunityId)
          }
          onOpenPublishEvent={(communityId) => handleOpenPublishModal(communityId)}
        />
        {publishModalNode}
      </>
    );
  }

  const trimmedQuery = query.trim();
  const isSearchMode = trimmedQuery.length > 0;
  const joinedSet = new Set(currentUser.joinedCommunityIds);

  const renderSectionBlock = (params: {
    id: DiscoverRecommendationSectionId;
    title: string;
    subtitle: string;
    icon: ReactNode;
    emptyText: string;
    showHint?: boolean;
    showRefresh?: boolean;
  }) => {
    const page = recommendations?.sections[params.id];
    let items: DiscoverCommunityItem[] = page?.items ?? [];
    if (params.id === 'recommended') {
      // Immediate optimistic guard: never display an already-joined community in "Recommandé pour toi"
      items = items.filter((c) => !joinedSet.has(c.id));
    }

    return (
      <section key={params.id} className="space-y-3" aria-labelledby={`discover-sec-${params.id}`}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-0.5">
            <h2
              id={`discover-sec-${params.id}`}
              className="font-display text-lg font-bold flex items-center gap-2 text-[#14141F] dark:text-white"
            >
              {params.icon}
              <span>{params.title}</span>
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">{params.subtitle}</p>
          </div>

          {params.showRefresh && (
            <button
              type="button"
              onClick={() => setRefreshSeed((s) => s + 1)}
              className="vibe-btn-brutal min-h-[44px] px-3.5 rounded-xl bg-[#ECE6FF] dark:bg-[#262048] text-xs font-bold text-[#14141F] dark:text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.discover.refreshRecommendations}</span>
            </button>
          )}
        </div>

        {loadingRecs && !page ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3 sm:gap-4">
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="vibe-card rounded-2xl h-64 animate-pulse bg-white/70 dark:bg-[#19162E]/70"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="vibe-card rounded-2xl p-5 text-xs font-medium text-slate-600 dark:text-slate-300">
            {params.emptyText}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3 sm:gap-4">
              {items.map((community) => (
                <DiscoverCommunityCard
                  key={`${params.id}_${community.id}`}
                  community={community}
                  isJoined={joinedSet.has(community.id)}
                  onToggleJoin={toggleCommunityMembership}
                  onOpenDetail={setSelectedDetailCommunityId}
                  showRecommendationHint={params.showHint}
                />
              ))}
            </div>

            {page?.hasMore && (
              <div className="pt-1 flex justify-center">
                <button
                  type="button"
                  disabled={loadingMoreSection === params.id}
                  onClick={() => void handleLoadMoreSection(params.id)}
                  className="vibe-btn-brutal min-h-[44px] px-5 rounded-xl bg-white dark:bg-[#19162E] text-xs font-bold text-[#14141F] dark:text-white cursor-pointer disabled:opacity-60"
                >
                  {loadingMoreSection === params.id
                    ? t.discover.loadingMore
                    : t.discover.loadMoreCommunities}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    );
  };

  const eventDateFormatter = new Intl.DateTimeFormat(locale === 'fr' ? 'fr-FR' : 'en-US', {
    dateStyle: 'medium',
  });

  return (
    <motion.div
      variants={STAGGER_CONTAINER}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      {/* Header */}
      <motion.div variants={STAGGER_ITEM} className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2.5">
            <Compass className="w-6 h-6 text-[#6E44FF]" aria-hidden="true" />
            <span>{t.discover.title}</span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-xl">
            {t.discover.subtitle}
          </p>
        </div>

        <motion.button
          type="button"
          whileHover={canHover ? { y: -1 } : undefined}
          whileTap={{ scale: 0.96 }}
          transition={SPRING_SNAPPY}
          onClick={() => setActivePillar('vibe')}
          className="vibe-btn-brutal min-h-[44px] min-w-[44px] px-4 py-2 rounded-xl bg-[#6E44FF] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer touch-manipulation"
        >
          <span>{t.discover.openFeed}</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </motion.button>
      </motion.div>

      {/* Dynamic Multi-Entity Search & Category Filters */}
      <motion.div variants={STAGGER_ITEM} className="vibe-card rounded-2xl p-4 space-y-3 relative z-20">
        <DiscoverSearchBar
          query={query}
          onQueryChange={setQuery}
          onClear={handleClearSearch}
          suggestions={searchResults?.suggestions ?? []}
          history={searchHistory}
          isSearching={isSearching}
          isGuest={isGuest}
          onSubmitQuery={handleSubmitQuery}
          onSelectSuggestion={handleSelectSuggestion}
          onSelectHistory={handleSelectHistory}
          onDeleteHistoryItem={(id) => void handleDeleteHistoryItem(id)}
          onClearHistory={() => void handleClearHistory()}
        />

        <div className="flex flex-wrap items-center gap-1.5">
          {categories.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={active}
                onClick={() => setCategory(cat.id)}
                className={`relative min-h-[44px] min-w-[44px] shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer touch-manipulation transition-colors border-2 ${
                  active
                    ? 'bg-[#6E44FF] text-white border-[#14141F] shadow-[2px_2px_0_#14141F]'
                    : 'bg-[#FAF7F2] dark:bg-[#17152B] text-slate-700 dark:text-slate-300 border-transparent hover:border-[#14141F]/25 dark:hover:border-white/20'
                }`}
              >
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        {viewerAgeGroup === '15-17' && (
          <p className="text-[11px] font-semibold text-[#0D7366] dark:text-[#57E6B1] flex items-center gap-1.5 pt-0.5">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{t.discover.minorSafeFilterNotice}</span>
          </p>
        )}
      </motion.div>

      {/* Search Mode: Multi-entity Relevance-Ranked Results */}
      {isSearchMode ? (
        <section className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#6E44FF]" aria-hidden="true" />
              <span>{t.discover.searchResultsTitle}</span>
            </h2>
            {isSearching && (
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.discover.searchingLabel}
              </span>
            )}
          </div>

          {!isSearching && searchResults && searchResults.totalCount === 0 ? (
            <div className="vibe-card rounded-2xl p-8 text-center space-y-3">
              <SearchX className="w-8 h-8 mx-auto text-[#D94826]" aria-hidden="true" />
              <div className="space-y-1">
                <h3 className="font-display text-base font-bold">{t.discover.searchEmptyTitle}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md mx-auto">
                  {t.discover.searchEmptyDesc}
                </p>
              </div>
              <button
                type="button"
                onClick={handleClearSearch}
                className="vibe-btn-brutal min-h-[44px] px-4 rounded-xl bg-[#ECE6FF] dark:bg-[#262048] text-xs font-bold text-[#14141F] dark:text-white cursor-pointer"
              >
                {t.discover.resetSearchBtn}
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Communities Hits */}
              {searchResults && searchResults.communities.length > 0 && (
                <div className="space-y-3">
                  <h3 className="font-display text-base font-bold text-[#14141F] dark:text-white flex items-center gap-2">
                    <Compass className="w-4 h-4 text-[#6E44FF]" aria-hidden="true" />
                    <span>{t.discover.resultsGroups.communities}</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3 sm:gap-4">
                    {searchResults.communities.map((comm) => (
                      <DiscoverCommunityCard
                        key={`hit_${comm.id}`}
                        community={comm}
                        isJoined={joinedSet.has(comm.id)}
                        onToggleJoin={toggleCommunityMembership}
                        onOpenDetail={setSelectedDetailCommunityId}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Events Hits */}
              {searchResults && searchResults.events.length > 0 && (
                <div className="space-y-3">
                  <h3 className="font-display text-base font-bold text-[#14141F] dark:text-white flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#FF7A59]" aria-hidden="true" />
                    <span>{t.discover.resultsGroups.events}</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3">
                    {searchResults.events.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => handleOpenEventDetail(ev.id)}
                        className="vibe-card vibe-card-interactive rounded-2xl p-4 text-left space-y-2 cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#6E44FF] dark:text-[#C5B3FF]">
                          <span>{locale === 'fr' ? ev.communityNameFr : ev.communityNameEn}</span>
                          <span>{eventDateFormatter.format(new Date(ev.startsAt))}</span>
                        </div>
                        <p className="font-display text-base font-bold text-[#14141F] dark:text-white">
                          {locale === 'fr' ? ev.titleFr : ev.titleEn}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                          {locale === 'fr' ? ev.descriptionFr : ev.descriptionEn}
                        </p>
                        <div className="flex items-center justify-between pt-1 text-xs text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#FF7A59]" aria-hidden="true" />
                            {ev.locationLabel}
                          </span>
                          <span className="font-semibold text-[#14141F] dark:text-white inline-flex items-center gap-1">
                            <span>{t.discover.events.viewDetailsBtn}</span>
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Quests Hits */}
              {searchResults && searchResults.quests.length > 0 && (
                <div className="space-y-3">
                  <h3 className="font-display text-base font-bold text-[#14141F] dark:text-white flex items-center gap-2">
                    <Flame className="w-4 h-4 text-[#FF7A59]" aria-hidden="true" />
                    <span>{t.discover.resultsGroups.quests}</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3">
                    {searchResults.quests.map((q) => (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setActivePillar('sidequest')}
                        className="vibe-card vibe-card-interactive rounded-2xl p-4 text-left space-y-2 cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-[#D94826]">{q.category}</span>
                          <span className="font-mono font-bold text-[#0D7366] dark:text-[#57E6B1] tabular-nums">
                            +{q.xpReward} XP
                          </span>
                        </div>
                        <p className="font-display text-base font-bold text-[#14141F] dark:text-white">
                          {locale === 'fr' ? q.titleFr : q.titleEn}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                          {locale === 'fr' ? q.descriptionFr : q.descriptionEn}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Users Hits */}
              {searchResults && searchResults.users.length > 0 && (
                <div className="space-y-3">
                  <h3 className="font-display text-base font-bold text-[#14141F] dark:text-white flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#0D7366] dark:text-[#57E6B1]" aria-hidden="true" />
                    <span>{t.discover.resultsGroups.users}</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-3">
                    {searchResults.users.map((u) => (
                      <div key={u.uid} className="vibe-card rounded-2xl p-4 flex items-center gap-3">
                        <SafeImage
                          src={u.avatarUrl}
                          alt={u.displayName}
                          className="w-11 h-11 rounded-full object-cover border border-[#14141F] shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-display text-sm font-bold flex items-center gap-1.5">
                            <span className="truncate">{u.displayName}</span>
                            <VibeurBadge xp={u.xp} size="sm" ariaLabel={t.sidequest.vibeurBadgeAria} />
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            @{u.username}
                            {u.locationLabel ? ` · ${u.locationLabel}` : ''}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Themes Hits */}
              {searchResults && searchResults.themes.length > 0 && (
                <div className="space-y-3">
                  <h3 className="font-display text-base font-bold text-[#14141F] dark:text-white flex items-center gap-2">
                    <Tag className="w-4 h-4 text-[#D94826]" aria-hidden="true" />
                    <span>{t.discover.resultsGroups.themes}</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-3">
                    {searchResults.themes.map((th) => (
                      <button
                        key={th.id}
                        type="button"
                        onClick={() => {
                          setCategory(th.category);
                          setQuery('');
                        }}
                        className="vibe-card vibe-card-interactive rounded-2xl p-4 text-left space-y-1 cursor-pointer"
                      >
                        <p className="font-display text-sm font-bold text-[#14141F] dark:text-white">
                          {locale === 'fr' ? th.labelFr : th.labelEn}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                          {th.communitiesCount} {t.discover.resultsGroups.communities.toLowerCase()}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      ) : (
        /* Events Section + Personalized 5-Section Recommendation Feed */
        <div className="space-y-8">
          {/* Community Events Section */}
          <section
            className="space-y-4"
            aria-labelledby="discover-events-section-title"
            data-testid="discover-events-section"
          >
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="space-y-1">
                <h2
                  id="discover-events-section-title"
                  className="font-display text-lg sm:text-xl font-bold flex items-center gap-2 text-[#14141F] dark:text-white"
                >
                  <Calendar className="w-5 h-5 text-[#FF7A59]" aria-hidden="true" />
                  <span>{t.discover.events.sectionTitle}</span>
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 max-w-2xl">
                  {t.discover.events.sectionSubtitle}
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleOpenPublishModal(null)}
                className="vibe-btn-brutal min-h-[44px] px-4 rounded-xl bg-[#6E44FF] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer touch-manipulation shrink-0"
              >
                <CalendarPlus className="w-4 h-4" aria-hidden="true" />
                <span>{t.discover.events.publishBtn}</span>
              </button>
            </div>

            {/* Event Format Filters */}
            <div className="flex flex-wrap items-center gap-1.5">
              {eventTypeTabs.map((tab) => {
                const active = eventTypeFilter === tab.id;
                const count = eventsFeed?.typeCounts?.[tab.id] ?? 0;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setEventTypeFilter(tab.id)}
                    className={`min-h-[44px] shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer touch-manipulation transition-colors border-2 inline-flex items-center gap-1.5 ${
                      active
                        ? 'bg-[#FFF0A6] text-[#14141F] border-[#14141F] shadow-[2px_2px_0_#14141F]'
                        : 'bg-white dark:bg-[#19162E] text-slate-700 dark:text-slate-200 border-[#14141F]/20 dark:border-white/20 hover:border-[#14141F]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {eventsFeed && (
                      <span className="font-mono text-[11px] opacity-80 tabular-nums">
                        ({count})
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Active Reminders & Event Notifications Strip */}
            {!isGuest && eventsFeed && (
              <div className="vibe-card rounded-2xl p-4 space-y-2.5 bg-[#FAF7F2]/80 dark:bg-[#19162E]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-display text-xs font-extrabold text-[#14141F] dark:text-white flex items-center gap-1.5">
                    <BellRing className="w-4 h-4 text-[#6E44FF]" aria-hidden="true" />
                    <span>{t.discover.events.remindersBarTitle}</span>
                  </p>
                  {eventsFeed.eventNotifications.some((n) => !n.read) && (
                    <button
                      type="button"
                      onClick={() => void handleMarkEventsNotificationsRead()}
                      className="min-h-[44px] md:min-h-[36px] px-3 rounded-lg border-2 border-[#14141F]/25 dark:border-white/20 bg-white dark:bg-[#231F3D] text-[11px] font-bold cursor-pointer touch-manipulation"
                    >
                      {t.discover.events.markAllEventsRead}
                    </button>
                  )}
                </div>

                {eventsFeed.activeReminders.length === 0 &&
                eventsFeed.eventNotifications.length === 0 ? (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {t.discover.events.remindersEmpty}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {eventsFeed.activeReminders.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {eventsFeed.activeReminders.slice(0, 4).map((rem) => {
                          const remTitle = locale === 'fr' ? rem.titleFr : rem.titleEn;
                          const formatted = formatEventDateTimeWithZone({
                            startsAt: rem.remindAtIso,
                            timezone: rem.timezone,
                            locale,
                          });
                          return (
                            <button
                              key={rem.eventId}
                              type="button"
                              onClick={() => handleOpenEventDetail(rem.eventId)}
                              className="min-h-[44px] md:min-h-[38px] px-3 py-1.5 rounded-xl border-2 border-[#14141F] bg-[#FFF0A6] text-[#14141F] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:brightness-95 touch-manipulation"
                            >
                              <Bell className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span className="truncate max-w-[180px]">{remTitle}</span>
                              <span className="font-mono text-[10px] opacity-80 shrink-0">
                                · {formatted.timeLabel}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {eventsFeed.eventNotifications.length > 0 && (
                      <ul className="space-y-1.5 pt-1 border-t border-black/10 dark:border-white/10">
                        {eventsFeed.eventNotifications.slice(0, 3).map((notif) => (
                          <li
                            key={notif.id}
                            className="flex items-center justify-between gap-3 text-xs"
                          >
                            <button
                              type="button"
                              onClick={() => handleOpenEventDetail(notif.eventId)}
                              className={`min-h-[44px] md:min-h-0 py-1.5 md:py-0 text-left hover:underline cursor-pointer min-w-0 flex-1 truncate touch-manipulation ${
                                notif.read
                                  ? 'text-slate-500 dark:text-slate-400'
                                  : 'font-bold text-[#14141F] dark:text-white'
                              }`}
                            >
                              {locale === 'fr' ? notif.messageFr : notif.messageEn}
                            </button>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                              {formatRelativeTime(notif.createdAt, locale)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Events Grid */}
            {loadingEvents && !eventsFeed ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3 sm:gap-4">
                {[0, 1].map((idx) => (
                  <div
                    key={idx}
                    className="vibe-card rounded-2xl h-72 animate-pulse bg-white/70 dark:bg-[#19162E]/70"
                  />
                ))}
              </div>
            ) : !eventsFeed || eventsFeed.items.length === 0 ? (
              <div className="vibe-card rounded-2xl p-6 text-xs font-medium text-slate-600 dark:text-slate-300">
                {t.discover.events.emptyFiltered}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3 sm:gap-4">
                  {eventsFeed.items.map((ev) => (
                    <DiscoverEventCard
                      key={ev.id}
                      event={ev}
                      busy={rsvpBusyEventId === ev.id}
                      onToggleRsvp={(id) => void handleToggleEventRsvp(id)}
                      onOpenDetail={(id) => handleOpenEventDetail(id)}
                      onOpenCommunity={(cid) => setSelectedDetailCommunityId(cid)}
                    />
                  ))}
                </div>

                {eventsFeed.hasMore && (
                  <div className="pt-1 flex justify-center">
                    <button
                      type="button"
                      disabled={loadingMoreEvents}
                      onClick={() => void handleLoadMoreEvents()}
                      className="vibe-btn-brutal min-h-[44px] px-5 rounded-xl bg-white dark:bg-[#19162E] text-xs font-bold text-[#14141F] dark:text-white cursor-pointer disabled:opacity-60"
                    >
                      {loadingMoreEvents
                        ? t.discover.loadingMore
                        : t.discover.events.loadMoreEvents}
                    </button>
                  </div>
                )}
              </>
            )}
          </section>

          {renderSectionBlock({
            id: 'recommended',
            title: t.discover.sections.recommendedTitle,
            subtitle: t.discover.sections.recommendedSubtitle,
            icon: <Sparkles className="w-4 h-4 text-[#6E44FF]" aria-hidden="true" />,
            emptyText: t.discover.emptyRecommended,
            showHint: true,
            showRefresh: true,
          })}

          {renderSectionBlock({
            id: 'popular',
            title: t.discover.sections.popularTitle,
            subtitle: t.discover.sections.popularSubtitle,
            icon: <TrendingUp className="w-4 h-4 text-[#FF7A59]" aria-hidden="true" />,
            emptyText: t.discover.emptyCategorySection,
          })}

          {renderSectionBlock({
            id: 'new',
            title: t.discover.sections.newTitle,
            subtitle: t.discover.sections.newSubtitle,
            icon: <Compass className="w-4 h-4 text-[#0D7366] dark:text-[#57E6B1]" aria-hidden="true" />,
            emptyText: t.discover.emptyCategorySection,
          })}

          {renderSectionBlock({
            id: 'active',
            title: t.discover.sections.activeTitle,
            subtitle: t.discover.sections.activeSubtitle,
            icon: <Zap className="w-4 h-4 text-[#D91E6B]" aria-hidden="true" />,
            emptyText: t.discover.emptyCategorySection,
          })}

          {renderSectionBlock({
            id: 'friends',
            title: t.discover.sections.friendsTitle,
            subtitle: t.discover.sections.friendsSubtitle,
            icon: <HeartHandshake className="w-4 h-4 text-[#6E44FF]" aria-hidden="true" />,
            emptyText: t.discover.emptyFriendsSection,
            showHint: true,
          })}
        </div>
      )}

      {/* Featured Quests & Active Creators */}
      <motion.div variants={STAGGER_CONTAINER} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3 md:gap-4 pt-2">
        <motion.section variants={STAGGER_ITEM} className="vibe-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-[#FF7A59]" aria-hidden="true" />
              <span>{t.discover.featuredQuestsTitle}</span>
            </h2>
            <button
              type="button"
              onClick={() => setActivePillar('sidequest')}
              className="min-h-[44px] min-w-[44px] px-2 text-xs font-bold text-[#6E44FF] dark:text-[#C5B3FF] hover:underline cursor-pointer inline-flex items-center justify-end touch-manipulation"
            >
              {t.discover.openQuests}
            </button>
          </div>
          <div className="divide-y divide-black/10 dark:divide-white/10">
            {featuredQuests.map((q) => (
              <div key={q.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                <span className="text-xs font-semibold truncate">{localize(q.title)}</span>
                <span className="font-mono text-xs font-bold tabular-nums text-[#0D7366] dark:text-[#57E6B1] shrink-0">
                  +{q.xpReward} XP
                </span>
              </div>
            ))}
          </div>
        </motion.section>

        <motion.section variants={STAGGER_ITEM} className="vibe-card rounded-2xl p-5 space-y-3">
          <h2 className="font-display text-base font-bold">{t.discover.creatorsTitle}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {profiles.map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#17152B] border border-[#14141F]/15 dark:border-white/15"
              >
                <SafeImage
                  src={p.avatarUrl}
                  alt={p.displayName}
                  className="w-9 h-9 rounded-full object-cover border border-[#14141F] shrink-0"
                />
                <div className="min-w-0">
                  <p className="font-display text-xs font-bold flex items-center gap-1">
                    <span className="truncate">{p.displayName}</span>
                    <VibeurBadge xp={p.xp} size="sm" ariaLabel={t.sidequest.vibeurBadgeAria} />
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {p.city} · {p.xp} XP
                  </p>
                </div>
              </div>
            ))}
          </div>
        </motion.section>
      </motion.div>
      {publishModalNode}
    </motion.div>
  );
}
