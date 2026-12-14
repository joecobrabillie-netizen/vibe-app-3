import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CalendarPlus,
  Check,
  Clock,
  Compass,
  Flame,
  Globe,
  Heart,
  Lock,
  MapPin,
  MessageSquare,
  ShieldAlert,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { useVibe } from '../../context/VibeContext';
import {
  fetchDiscoverCommunityDetailApi,
  toggleDiscoverEventRsvpApi,
} from '../../services/discoverApi';
import {
  getDiscoverThemeDisplay,
  type CommunityDetailResponse,
  type CommunityPrivacyLevel,
} from '../../logic/discover';
import {
  formatEventDateTimeWithZone,
  getEventTypeMeta,
} from '../../logic/discoverEvents';
import { SafeImage } from '../ui/SafeImage';

interface DiscoverCommunityDetailViewProps {
  communityId: string;
  isJoined: boolean;
  onBack: () => void;
  onToggleJoin: (communityId: string) => void;
  onOpenSidequest: () => void;
  onOpenEventDetail?: (eventId: string) => void;
  onOpenPublishEvent?: (communityId: string) => void;
}

const ACCENT_BANNER_CLASSES: Record<'violet' | 'mint' | 'coral', string> = {
  violet:
    'from-[#ECE6FF] via-[#DFD4FF] to-[#D1C1FF] dark:from-[#2C2254] dark:via-[#221A44] dark:to-[#191534]',
  mint: 'from-[#D6F5E3] via-[#C3EED6] to-[#ADE5C7] dark:from-[#163832] dark:via-[#142D2E] dark:to-[#12222C]',
  coral:
    'from-[#FFE2DB] via-[#FFD4C9] to-[#FFC2B3] dark:from-[#40222A] dark:via-[#311B26] dark:to-[#221728]',
};

function PrivacyTag({ level, label }: { level: CommunityPrivacyLevel; label: string }) {
  const Icon = level === 'public' ? Globe : level === 'request_to_join' ? UserCheck : Lock;
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border-2 border-[#14141F] bg-white dark:bg-[#19162E] dark:border-white/25 text-xs font-bold text-[#14141F] dark:text-white">
      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function DiscoverCommunityDetailView({
  communityId,
  isJoined,
  onBack,
  onToggleJoin,
  onOpenSidequest,
  onOpenEventDetail,
  onOpenPublishEvent,
}: DiscoverCommunityDetailViewProps) {
  const {
    authStatus,
    firebaseUser,
    needsCloudOnboarding,
    currentUser,
    discoverRefreshKey,
    locale,
    t,
    showToast,
    refreshDbNotifications,
    refreshProgression,
  } = useVibe();

  const isGuest = authStatus === 'guest';
  const activeFirebaseUser = !isGuest && firebaseUser && !needsCloudOnboarding ? firebaseUser : null;

  const [detail, setDetail] = useState<CommunityDetailResponse | null>(null);
  const [errorCode, setErrorCode] = useState<'not_found' | 'forbidden_minor' | null>(null);
  const [loading, setLoading] = useState(true);
  const [bannerError, setBannerError] = useState(false);
  const [rsvpBusyId, setRsvpBusyId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorCode(null);
    setBannerError(false);

    void fetchDiscoverCommunityDetailApi({
      firebaseUser: activeFirebaseUser,
      profileId: currentUser.id,
      isGuest,
      communityId,
    }).then((res) => {
      if (cancelled) return;
      if (res.ok && res.detail) {
        setDetail(res.detail);
      } else {
        setDetail(null);
        setErrorCode(res.code ?? 'not_found');
      }
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [communityId, currentUser.id, activeFirebaseUser, isGuest, discoverRefreshKey]);

  const handleToggleEventRsvp = async (eventId: string) => {
    if (isGuest) {
      showToast(t.discover.detail.rsvpSignInHint);
      return;
    }
    if (rsvpBusyId === eventId) return;
    setRsvpBusyId(eventId);
    try {
      const res = await toggleDiscoverEventRsvpApi({
        firebaseUser: activeFirebaseUser,
        profileId: currentUser.id,
        eventId,
      });
      if (res.ok && typeof res.attendeesCount === 'number' && typeof res.userAttending === 'boolean') {
        setDetail((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            upcomingEvents: prev.upcomingEvents.map((ev) =>
              ev.id === eventId
                ? {
                    ...ev,
                    attendeesCount: res.attendeesCount!,
                    userAttending: res.userAttending!,
                  }
                : ev
            ),
          };
        });
        await refreshDbNotifications();
        if (res.userAttending) {
          void refreshProgression();
        }
      }
    } finally {
      setRsvpBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="vibe-btn-brutal min-h-[44px] px-4 rounded-xl bg-white dark:bg-[#19162E] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{t.discover.backToDiscover}</span>
        </button>
        <div className="vibe-card rounded-2xl p-8 text-center text-sm font-medium text-slate-600 dark:text-slate-300">
          {t.discover.detail.loadingDetail}
        </div>
      </div>
    );
  }

  if (!detail || errorCode) {
    const isForbidden = errorCode === 'forbidden_minor';
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="vibe-btn-brutal min-h-[44px] px-4 rounded-xl bg-white dark:bg-[#19162E] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{t.discover.backToDiscover}</span>
        </button>
        <div className="vibe-card rounded-2xl p-8 text-center space-y-2">
          <ShieldAlert className="w-8 h-8 mx-auto text-[#C81E4B]" aria-hidden="true" />
          <h2 className="font-display text-lg font-bold">
            {isForbidden ? t.discover.detail.forbiddenMinorTitle : t.discover.detail.notFoundTitle}
          </h2>
          {isForbidden && (
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
              {t.discover.detail.forbiddenMinorDesc}
            </p>
          )}
        </div>
      </div>
    );
  }

  const { community, recentPosts, upcomingEvents, activeQuests } = detail;
  const name = locale === 'fr' ? community.nameFr : community.nameEn;
  const description = locale === 'fr' ? community.descriptionFr : community.descriptionEn;
  const hasBanner = Boolean(community.coverUrl) && !bannerError;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="vibe-btn-brutal min-h-[44px] px-4 rounded-xl bg-white dark:bg-[#19162E] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{t.discover.backToDiscover}</span>
        </button>
      </div>

      {/* Hero Community Header */}
      <section className="vibe-card rounded-2xl overflow-hidden">
        <div className="relative h-44 sm:h-56 border-b-2 border-[#14141F] dark:border-white/16 overflow-hidden">
          {hasBanner ? (
            <img
              src={community.coverUrl}
              alt={name}
              loading="eager"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setBannerError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div
              className={`w-full h-full bg-gradient-to-br ${ACCENT_BANNER_CLASSES[community.accentColor]} flex items-center justify-center`}
            >
              <Compass className="w-12 h-12 text-[#14141F]/60 dark:text-white/75" aria-hidden="true" />
            </div>
          )}

          <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
            <PrivacyTag
              level={community.privacyLevel}
              label={t.discover.privacy[community.privacyLevel]}
            />
            <span className="px-2.5 py-1 rounded-lg border-2 border-[#14141F] bg-white dark:bg-[#19162E] dark:border-white/25 text-xs font-bold text-[#14141F] dark:text-white">
              {community.isMinorSafe
                ? t.admin.communitySafety.minorSafe
                : t.admin.communitySafety.adultOnly}
            </span>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5 min-w-0 flex-1">
              <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                /{community.slug}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#14141F] dark:text-white">
                {name}
              </h1>
              <p className="text-sm text-slate-700 dark:text-slate-300 max-w-2xl leading-relaxed">
                {description}
              </p>
              {community.interestIds.length > 0 && (
                <p className="text-xs font-semibold text-[#5A35E0] dark:text-[#C5B3FF] pt-1">
                  {community.interestIds.map((id) => getDiscoverThemeDisplay(id, locale)).join(' · ')}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => onToggleJoin(community.id)}
              className={`vibe-btn-brutal min-h-[44px] px-5 rounded-xl text-sm font-bold cursor-pointer inline-flex items-center gap-2 shrink-0 ${
                isJoined
                  ? 'bg-[#D6F5E3] text-[#0A574D] dark:bg-[#173B35] dark:text-[#57E6B1]'
                  : 'bg-[#6E44FF] text-white'
              }`}
            >
              {isJoined && <Check className="w-4 h-4" aria-hidden="true" />}
              <span>{isJoined ? t.vibe.joined : t.vibe.join}</span>
            </button>
          </div>

          {/* Community Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 gap-3 pt-2">
            <div className="rounded-xl border-2 border-[#14141F]/15 dark:border-white/15 bg-[#FAF7F2] dark:bg-[#17152B] p-3">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {t.discover.detail.membersStat}
              </p>
              <p className="font-display text-lg font-extrabold tabular-nums">
                {community.memberCount.toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-US')}
              </p>
            </div>
            <div className="rounded-xl border-2 border-[#14141F]/15 dark:border-white/15 bg-[#D6F5E3]/55 dark:bg-[#163832]/50 p-3">
              <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {t.discover.detail.activeRecentStat}
              </p>
              <p className="font-display text-lg font-extrabold tabular-nums inline-flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-[#0D7366] dark:text-[#57E6B1]" aria-hidden="true" />
                <span>{community.activeMembersRecent ?? 0}</span>
              </p>
            </div>
            <div className="rounded-xl border-2 border-[#14141F]/15 dark:border-white/15 bg-[#ECE6FF]/65 dark:bg-[#251E47]/60 p-3">
              <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {t.discover.detail.postsStat}
              </p>
              <p className="font-display text-lg font-extrabold tabular-nums">
                {recentPosts.length}
              </p>
            </div>
            <div className="rounded-xl border-2 border-[#14141F]/15 dark:border-white/15 bg-[#FFE2DB]/65 dark:bg-[#3A2029]/60 p-3">
              <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {t.discover.detail.eventsStat}
              </p>
              <p className="font-display text-lg font-extrabold tabular-nums">
                {upcomingEvents.length}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Grid: Posts Preview + Upcoming Events & Quests */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Recent Posts Preview */}
        <section className="xl:col-span-7 space-y-3">
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-[#6E44FF]" aria-hidden="true" />
            <span>{t.discover.detail.recentPostsTitle}</span>
          </h2>

          {recentPosts.length === 0 ? (
            <div className="vibe-card rounded-2xl p-6 text-sm text-slate-600 dark:text-slate-300">
              {t.discover.detail.recentPostsEmpty}
            </div>
          ) : (
            <div className="space-y-3">
              {recentPosts.map((post) => (
                <article key={post.id} className="vibe-card rounded-2xl p-4 space-y-3">
                  <div className="flex items-center gap-3">
                    <SafeImage
                      src={post.authorAvatarUrl}
                      alt={post.authorName}
                      className="w-9 h-9 rounded-full object-cover border border-[#14141F] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[#14141F] dark:text-white truncate">
                        {post.authorName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        @{post.authorUsername}
                      </p>
                    </div>
                  </div>

                  <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                    {locale === 'fr' ? post.contentFr : post.contentEn}
                  </p>

                  {post.imageUrl && (
                    <div className="rounded-xl overflow-hidden border-2 border-[#14141F]/15 dark:border-white/15">
                      <img
                        src={post.imageUrl}
                        alt={post.authorName}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full max-h-56 object-cover"
                      />
                    </div>
                  )}

                  <div className="flex items-center gap-4 pt-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Heart className="w-3.5 h-3.5 text-[#D91E6B]" aria-hidden="true" />
                      {post.reactionsCount}
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <MessageSquare className="w-3.5 h-3.5 text-[#6E44FF]" aria-hidden="true" />
                      {post.commentsCount}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Upcoming Events + Linked Quests */}
        <div className="xl:col-span-5 space-y-5">
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#FF7A59]" aria-hidden="true" />
                <span>{t.discover.detail.upcomingEventsTitle}</span>
              </h2>
              {isJoined && onOpenPublishEvent && !isGuest && (
                <button
                  type="button"
                  onClick={() => onOpenPublishEvent(community.id)}
                  className="vibe-btn-brutal min-h-[44px] px-3 rounded-xl bg-[#ECE6FF] dark:bg-[#262048] text-xs font-bold text-[#14141F] dark:text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CalendarPlus className="w-3.5 h-3.5 text-[#6E44FF] dark:text-[#C5B3FF]" aria-hidden="true" />
                  <span>{t.discover.events.publishBtn}</span>
                </button>
              )}
            </div>

            {upcomingEvents.length === 0 ? (
              <div className="vibe-card rounded-2xl p-5 text-sm text-slate-600 dark:text-slate-300">
                {t.discover.detail.upcomingEventsEmpty}
              </div>
            ) : (
              <div className="space-y-3">
                {upcomingEvents.map((ev) => {
                  const typeMeta = getEventTypeMeta(ev.eventType);
                  const { dateLabel, timeWithZoneLabel } = formatEventDateTimeWithZone({
                    startsAt: ev.startsAt,
                    endsAt: ev.endsAt,
                    timezone: ev.timezone,
                    locale,
                  });
                  return (
                    <article key={ev.id} className="vibe-card rounded-2xl overflow-hidden">
                      {ev.imageUrl && (
                        <button
                          type="button"
                          onClick={() => onOpenEventDetail?.(ev.id)}
                          className="relative block w-full h-28 border-b-2 border-[#14141F] dark:border-white/15 overflow-hidden cursor-pointer text-left"
                        >
                          <img
                            src={ev.imageUrl}
                            alt={locale === 'fr' ? ev.titleFr : ev.titleEn}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          <span
                            className={`absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-md border-2 text-[10px] font-bold ${typeMeta.badgeClass}`}
                          >
                            <Sparkles className="w-3 h-3" aria-hidden="true" />
                            <span>{t.discover.events.types[ev.eventType]}</span>
                          </span>
                        </button>
                      )}

                      <div className="p-4 space-y-3">
                        <div className="space-y-1">
                          <p className="font-mono text-[11px] font-bold text-[#6E44FF] dark:text-[#C5B3FF] capitalize">
                            {dateLabel}
                          </p>
                          <p className="text-[11px] font-semibold text-[#0D7366] dark:text-[#57E6B1] flex items-center gap-1">
                            <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>{timeWithZoneLabel}</span>
                          </p>
                          <button
                            type="button"
                            onClick={() => onOpenEventDetail?.(ev.id)}
                            className="min-h-[44px] md:min-h-0 flex items-center text-left font-display text-base font-bold text-[#14141F] dark:text-white hover:text-[#6E44FF] dark:hover:text-[#C5B3FF] cursor-pointer touch-manipulation"
                          >
                            <span>{locale === 'fr' ? ev.titleFr : ev.titleEn}</span>
                          </button>
                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                            {locale === 'fr' ? ev.descriptionFr : ev.descriptionEn}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-black/10 dark:border-white/10">
                          <div className="space-y-0.5 text-xs text-slate-600 dark:text-slate-300">
                            <p className="inline-flex items-center gap-1 font-medium">
                              <MapPin className="w-3.5 h-3.5 text-[#FF7A59]" aria-hidden="true" />
                              <span>{ev.locationLabel}</span>
                            </p>
                            <p className="inline-flex items-center gap-1 ml-3 tabular-nums">
                              <Users className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>
                                {ev.attendeesCount} {t.discover.detail.attendeesSuffix}
                              </span>
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {onOpenEventDetail && (
                              <button
                                type="button"
                                onClick={() => onOpenEventDetail(ev.id)}
                                className="min-h-[44px] px-3 rounded-xl border-2 border-[#14141F]/25 dark:border-white/20 bg-[#FAF7F2] dark:bg-[#231F3D] text-xs font-bold text-[#14141F] dark:text-white inline-flex items-center gap-1 cursor-pointer"
                              >
                                <span>{t.discover.events.viewDetailsBtn}</span>
                                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={rsvpBusyId === ev.id}
                              onClick={() => void handleToggleEventRsvp(ev.id)}
                              className={`vibe-btn-brutal min-h-[44px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 ${
                                ev.userAttending
                                  ? 'bg-[#D6F5E3] text-[#0A574D] dark:bg-[#173B35] dark:text-[#57E6B1]'
                                  : 'bg-[#FAF7F2] dark:bg-[#231F3D] text-[#14141F] dark:text-white'
                              }`}
                            >
                              {ev.userAttending && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                              <span>
                                {ev.userAttending ? t.discover.detail.rsvpGoing : t.discover.detail.rsvpJoin}
                              </span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Flame className="w-4 h-4 text-[#FF7A59]" aria-hidden="true" />
              <span>{t.discover.detail.activeQuestsTitle}</span>
            </h2>

            {activeQuests.length === 0 ? (
              <div className="vibe-card rounded-2xl p-5 text-sm text-slate-600 dark:text-slate-300">
                {t.discover.detail.activeQuestsEmpty}
              </div>
            ) : (
              <div className="space-y-2.5">
                {activeQuests.map((q) => (
                  <div key={q.id} className="vibe-card rounded-2xl p-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-display text-sm font-bold truncate">
                        {locale === 'fr' ? q.titleFr : q.titleEn}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {locale === 'fr' ? q.deadlineLabelFr : q.deadlineLabelEn} · +{q.xpReward} XP
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onOpenSidequest}
                      className="min-h-[44px] px-3 rounded-xl border-2 border-[#14141F]/25 dark:border-white/20 bg-[#ECE6FF] dark:bg-[#251E47] text-xs font-bold text-[#14141F] dark:text-white cursor-pointer shrink-0"
                    >
                      {t.discover.detail.openQuestInSidequest}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
