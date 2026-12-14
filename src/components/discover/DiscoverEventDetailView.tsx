import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BellRing,
  Calendar,
  Check,
  Clock,
  Compass,
  Globe,
  MapPin,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { useVibe } from '../../context/VibeContext';
import {
  fetchDiscoverEventDetailApi,
  toggleDiscoverEventRsvpApi,
  updateEventReminderApi,
  type DiscoverEventDetailClientResponse,
} from '../../services/discoverApi';
import {
  REMINDER_LEAD_OPTIONS,
  formatEventDateTimeWithZone,
  getEventTypeMeta,
  type ReminderLeadMinutes,
} from '../../logic/discoverEvents';
import { formatRelativeTime } from '../../logic/vibeRules';
import { SafeImage } from '../ui/SafeImage';

interface DiscoverEventDetailViewProps {
  eventId: string;
  backLabel?: string;
  onBack: () => void;
  onOpenCommunity: (communityId: string) => void;
  onEventUpdated?: () => void;
}

export function DiscoverEventDetailView({
  eventId,
  backLabel,
  onBack,
  onOpenCommunity,
  onEventUpdated,
}: DiscoverEventDetailViewProps) {
  const {
    authStatus,
    firebaseUser,
    needsCloudOnboarding,
    currentUser,
    locale,
    t,
    showToast,
    refreshDbNotifications,
    refreshProgression,
  } = useVibe();

  const isGuest = authStatus === 'guest';
  const activeFirebaseUser = !isGuest && firebaseUser && !needsCloudOnboarding ? firebaseUser : null;

  const [detail, setDetail] = useState<DiscoverEventDetailClientResponse | null>(null);
  const [errorCode, setErrorCode] = useState<'not_found' | 'forbidden_minor' | null>(null);
  const [loading, setLoading] = useState(true);
  const [coverError, setCoverError] = useState(false);
  const [rsvpBusy, setRsvpBusy] = useState(false);
  const [reminderBusy, setReminderBusy] = useState(false);

  const loadDetail = useCallback(async () => {
    const res = await fetchDiscoverEventDetailApi({
      firebaseUser: activeFirebaseUser,
      profileId: currentUser.id,
      isGuest,
      eventId,
    });
    if (res.ok && res.detail) {
      setDetail(res.detail);
      setErrorCode(null);
    } else {
      setDetail(null);
      setErrorCode(res.code ?? 'not_found');
    }
    setLoading(false);
  }, [activeFirebaseUser, currentUser.id, isGuest, eventId]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setCoverError(false);

    void fetchDiscoverEventDetailApi({
      firebaseUser: activeFirebaseUser,
      profileId: currentUser.id,
      isGuest,
      eventId,
    }).then((res) => {
      if (cancelled) return;
      if (res.ok && res.detail) {
        setDetail(res.detail);
        setErrorCode(null);
      } else {
        setDetail(null);
        setErrorCode(res.code ?? 'not_found');
      }
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [activeFirebaseUser, currentUser.id, isGuest, eventId]);

  const handleToggleRsvp = async () => {
    if (isGuest) {
      showToast(t.discover.detail.rsvpSignInHint);
      return;
    }
    if (rsvpBusy || !detail) return;
    setRsvpBusy(true);
    try {
      const res = await toggleDiscoverEventRsvpApi({
        firebaseUser: activeFirebaseUser,
        profileId: currentUser.id,
        eventId: detail.event.id,
      });
      if (res.ok) {
        await loadDetail();
        await refreshDbNotifications();
        void refreshProgression();
        onEventUpdated?.();
      }
    } finally {
      setRsvpBusy(false);
    }
  };

  const handleUpdateReminder = async (params: {
    enabled: boolean;
    leadMinutes: ReminderLeadMinutes;
    sendReminderAlertNow?: boolean;
  }) => {
    if (isGuest) {
      showToast(t.discover.events.detail.signInReminderHint);
      return;
    }
    if (reminderBusy || !detail) return;
    setReminderBusy(true);
    try {
      const res = await updateEventReminderApi({
        firebaseUser: activeFirebaseUser,
        profileId: currentUser.id,
        eventId: detail.event.id,
        enabled: params.enabled,
        leadMinutes: params.leadMinutes,
        sendReminderAlertNow: params.sendReminderAlertNow,
      });
      if (res.ok) {
        await loadDetail();
        await refreshDbNotifications();
        onEventUpdated?.();
        showToast(
          params.sendReminderAlertNow
            ? t.discover.events.detail.reminderSentToast
            : t.discover.events.detail.reminderSavedToast
        );
      }
    } finally {
      setReminderBusy(false);
    }
  };

  const resolvedBackLabel = backLabel ?? t.discover.events.detail.backToDiscover;

  if (loading) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="vibe-btn-brutal min-h-[44px] px-4 rounded-xl bg-white dark:bg-[#19162E] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{resolvedBackLabel}</span>
        </button>
        <div className="vibe-card rounded-2xl p-8 text-center text-sm font-medium text-slate-600 dark:text-slate-300">
          {t.discover.events.detail.loading}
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
          <span>{resolvedBackLabel}</span>
        </button>
        <div className="vibe-card rounded-2xl p-8 text-center space-y-2">
          <ShieldAlert className="w-8 h-8 mx-auto text-[#C81E4B]" aria-hidden="true" />
          <h2 className="font-display text-lg font-bold">
            {isForbidden
              ? t.discover.events.detail.forbiddenMinorTitle
              : t.discover.events.detail.notFoundTitle}
          </h2>
          {isForbidden && (
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
              {t.discover.events.detail.forbiddenMinorDesc}
            </p>
          )}
        </div>
      </div>
    );
  }

  const { event, community, isCommunityMember, attendees, reminder, notifications } = detail;
  const title = locale === 'fr' ? event.titleFr : event.titleEn;
  const description = locale === 'fr' ? event.descriptionFr : event.descriptionEn;
  const communityName = locale === 'fr' ? community.nameFr : community.nameEn;
  const supervisionText =
    locale === 'fr'
      ? event.supervisionLabelFr || 'Encadrement communautaire VIBE'
      : event.supervisionLabelEn || 'VIBE Community Supervision';
  const typeMeta = getEventTypeMeta(event.eventType);
  const typeLabel = t.discover.events.types[event.eventType];

  const { dateLabel, timeLabel, timezoneShort, ianaZone } = formatEventDateTimeWithZone({
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    timezone: event.timezone,
    locale,
  });

  const reminderScheduleFormatted = formatEventDateTimeWithZone({
    startsAt: reminder.remindAtIso,
    timezone: event.timezone,
    locale,
  });

  const leadLabels: Record<ReminderLeadMinutes, string> = {
    15: t.discover.events.reminderLeadOptions.m15,
    60: t.discover.events.reminderLeadOptions.h1,
    1440: t.discover.events.reminderLeadOptions.h24,
  };

  const hasCover = Boolean(event.imageUrl) && !coverError;

  return (
    <div className="space-y-6" data-testid="discover-event-detail-view">
      {/* Top Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="vibe-btn-brutal min-h-[44px] px-4 rounded-xl bg-white dark:bg-[#19162E] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{resolvedBackLabel}</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenCommunity(community.id)}
          className="vibe-btn-brutal min-h-[44px] px-4 rounded-xl bg-[#ECE6FF] dark:bg-[#262048] text-xs font-bold text-[#14141F] dark:text-white inline-flex items-center gap-2 cursor-pointer"
        >
          <Compass className="w-4 h-4 text-[#6E44FF] dark:text-[#C5B3FF]" aria-hidden="true" />
          <span>{communityName}</span>
        </button>
      </div>

      {/* Hero Card */}
      <section className="vibe-card rounded-2xl overflow-hidden">
        <div className="relative h-48 sm:h-64 border-b-2 border-[#14141F] dark:border-white/16 overflow-hidden">
          {hasCover ? (
            <img
              src={event.imageUrl}
              alt={title}
              loading="eager"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setCoverError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#ECE6FF] via-[#D6EEFF] to-[#D6F5E3] dark:from-[#262048] dark:via-[#1D3549] dark:to-[#143832] flex items-center justify-center">
              <Calendar className="w-12 h-12 text-[#14141F]/60 dark:text-white/75" aria-hidden="true" />
            </div>
          )}

          <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border-2 text-xs font-bold shadow-[2px_2px_0_#14141F] ${typeMeta.badgeClass}`}
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{typeLabel}</span>
            </span>

            <span className="px-2.5 py-1 rounded-lg border-2 border-[#14141F] bg-white dark:bg-[#19162E] dark:border-white/25 text-xs font-bold text-[#14141F] dark:text-white">
              {event.isMinorSafe
                ? t.admin.communitySafety.minorSafe
                : t.admin.communitySafety.adultOnly}
            </span>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2 min-w-0 flex-1">
              <button
                type="button"
                onClick={() => onOpenCommunity(community.id)}
                className="min-h-[44px] md:min-h-0 inline-flex items-center text-left text-xs font-bold text-[#6E44FF] dark:text-[#C5B3FF] hover:underline cursor-pointer touch-manipulation"
              >
                <span>
                  {t.discover.events.organizedByPrefix} {communityName}
                  {event.creatorName ? ` · ${event.creatorName}` : ''}
                </span>
              </button>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#14141F] dark:text-white">
                {title}
              </h1>
              <p className="text-sm text-slate-700 dark:text-slate-300 max-w-2xl leading-relaxed">
                {description}
              </p>
            </div>

            <button
              type="button"
              disabled={rsvpBusy}
              onClick={() => void handleToggleRsvp()}
              className={`vibe-btn-brutal min-h-[44px] px-5 rounded-xl text-sm font-bold cursor-pointer inline-flex items-center gap-2 shrink-0 disabled:opacity-60 ${
                event.userAttending
                  ? 'bg-[#D6F5E3] text-[#0A574D] dark:bg-[#173B35] dark:text-[#57E6B1]'
                  : 'bg-[#6E44FF] text-white'
              }`}
            >
              {event.userAttending && <Check className="w-4 h-4" aria-hidden="true" />}
              <span>
                {event.userAttending
                  ? t.discover.events.participatingBtn
                  : t.discover.events.participateBtn}
              </span>
            </button>
          </div>

          {/* Schedule, Timezone & Safety Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3 gap-3">
            <div className="rounded-xl border-2 border-[#14141F]/15 dark:border-white/15 bg-[#FAF7F2] dark:bg-[#17152B] p-3.5 space-y-1">
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#6E44FF]" aria-hidden="true" />
                <span>{t.discover.events.detail.dateAndTimeTitle}</span>
              </p>
              <p className="font-display text-sm font-extrabold text-[#14141F] dark:text-white capitalize">
                {dateLabel}
              </p>
              <p className="text-xs font-bold text-[#0D7366] dark:text-[#57E6B1] flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {timeLabel} ({timezoneShort} · {ianaZone})
                </span>
              </p>
            </div>

            <div className="rounded-xl border-2 border-[#14141F]/15 dark:border-white/15 bg-[#D6EEFF]/45 dark:bg-[#1D3549]/55 p-3.5 space-y-1">
              <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                {event.eventType === 'supervised_meetup' ? (
                  <MapPin className="w-3.5 h-3.5 text-[#FF7A59]" aria-hidden="true" />
                ) : (
                  <Globe className="w-3.5 h-3.5 text-[#6E44FF]" aria-hidden="true" />
                )}
                <span>{t.discover.events.detail.safeLocationTitle}</span>
              </p>
              <p className="font-display text-sm font-extrabold text-[#14141F] dark:text-white">
                {event.locationLabel}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                {t.discover.events.detail.timezoneExplicitLabel}: <span className="font-mono font-bold">{ianaZone}</span>
              </p>
            </div>

            <div className="rounded-xl border-2 border-[#14141F]/15 dark:border-white/15 bg-[#D6F5E3]/45 dark:bg-[#143832]/55 p-3.5 space-y-1">
              <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0D7366] dark:text-[#57E6B1]" aria-hidden="true" />
                <span>{t.discover.events.detail.supervisionTitle}</span>
              </p>
              <p className="font-display text-sm font-extrabold text-[#14141F] dark:text-white">
                {supervisionText}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                {t.discover.events.privacyNoticeShort}
              </p>
            </div>
          </div>

          <p className="text-xs font-medium text-[#0D7366] dark:text-[#57E6B1] bg-[#D6F5E3]/45 dark:bg-[#143832]/45 border border-[#0D7366]/25 rounded-xl px-3.5 py-2.5 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{t.discover.events.detail.privacyGuardNotice}</span>
          </p>
        </div>
      </section>

      {/* Reminders & Participants Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Reminders & Notifications Panel */}
        <section className="xl:col-span-7 vibe-card rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold flex items-center gap-2 text-[#14141F] dark:text-white">
                <BellRing className="w-4 h-4 text-[#6E44FF]" aria-hidden="true" />
                <span>{t.discover.events.detail.remindersTitle}</span>
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {t.discover.events.detail.remindersDesc}
              </p>
            </div>

            {reminder.enabled && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border-2 border-[#14141F] bg-[#FFF0A6] text-[#14141F] text-xs font-bold">
                <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.discover.events.reminderActiveBadge}</span>
              </span>
            )}
          </div>

          <div className="rounded-xl border-2 border-[#14141F]/15 dark:border-white/15 bg-[#FAF7F2] dark:bg-[#17152B] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm font-bold text-[#14141F] dark:text-white">
                {t.discover.events.detail.reminderToggleLabel}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={reminder.enabled}
                disabled={reminderBusy}
                onClick={() =>
                  void handleUpdateReminder({
                    enabled: !reminder.enabled,
                    leadMinutes: reminder.leadMinutes,
                  })
                }
                className={`vibe-btn-brutal min-h-[44px] px-4 rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-60 ${
                  reminder.enabled
                    ? 'bg-[#D6F5E3] text-[#0A574D] dark:bg-[#173B35] dark:text-[#57E6B1]'
                    : 'bg-white dark:bg-[#231F3D] text-[#14141F] dark:text-white'
                }`}
              >
                {reminder.enabled && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                <span>
                  {reminder.enabled ? t.discover.events.reminderActiveBadge : t.discover.events.detail.reminderToggleLabel}
                </span>
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                {t.discover.events.detail.reminderLeadLabel}
              </p>
              <div className="flex flex-wrap gap-2">
                {REMINDER_LEAD_OPTIONS.map((lead) => {
                  const selected = reminder.leadMinutes === lead;
                  return (
                    <button
                      key={lead}
                      type="button"
                      disabled={reminderBusy}
                      aria-pressed={selected}
                      onClick={() =>
                        void handleUpdateReminder({
                          enabled: true,
                          leadMinutes: lead,
                        })
                      }
                      className={`min-h-[44px] px-3.5 rounded-xl border-2 text-xs font-bold cursor-pointer transition-colors disabled:opacity-60 ${
                        selected
                          ? 'bg-[#6E44FF] text-white border-[#14141F] shadow-[2px_2px_0_#14141F]'
                          : 'bg-white dark:bg-[#231F3D] text-[#14141F] dark:text-white border-[#14141F]/20 dark:border-white/20 hover:border-[#14141F]'
                      }`}
                    >
                      {leadLabels[lead]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-black/10 dark:border-white/10">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {t.discover.events.detail.reminderScheduledPrefix}{' '}
                <span className="font-bold text-[#14141F] dark:text-white">
                  {reminderScheduleFormatted.dateLabel} · {reminderScheduleFormatted.timeWithZoneLabel}
                </span>
              </p>

              <button
                type="button"
                disabled={reminderBusy}
                onClick={() =>
                  void handleUpdateReminder({
                    enabled: true,
                    leadMinutes: reminder.leadMinutes,
                    sendReminderAlertNow: true,
                  })
                }
                className="vibe-btn-brutal min-h-[44px] px-3.5 rounded-xl bg-[#FFF0A6] text-[#14141F] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.discover.events.detail.reminderSendTestBtn}</span>
              </button>
            </div>
          </div>

          {/* Event Notifications History */}
          <div className="space-y-2.5 pt-1">
            <h3 className="font-display text-sm font-bold text-[#14141F] dark:text-white flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-[#FF7A59]" aria-hidden="true" />
              <span>{t.discover.events.detail.notificationsTitle}</span>
            </h3>
            {notifications.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t.discover.events.detail.notificationsEmpty}
              </p>
            ) : (
              <ul className="space-y-2">
                {notifications.map((notif) => (
                  <li
                    key={notif.id}
                    className="rounded-xl border border-[#14141F]/15 dark:border-white/15 bg-white dark:bg-[#19162E] p-3 flex items-start justify-between gap-3 text-xs"
                  >
                    <p className="font-medium text-[#14141F] dark:text-slate-100 leading-relaxed">
                      {locale === 'fr' ? notif.messageFr : notif.messageEn}
                    </p>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                      {formatRelativeTime(notif.createdAt, locale)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Participants & Organizing Community */}
        <div className="xl:col-span-5 space-y-5">
          <section className="vibe-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold flex items-center gap-2 text-[#14141F] dark:text-white">
                <Users className="w-4 h-4 text-[#6E44FF]" aria-hidden="true" />
                <span>{t.discover.events.detail.attendeesTitle}</span>
              </h2>
              <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-md border border-[#14141F]/20 bg-[#FAF7F2] dark:bg-[#17152B] tabular-nums">
                {event.attendeesCount}
              </span>
            </div>

            {attendees.length === 0 ? (
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {t.discover.events.detail.noAttendeesYet}
              </p>
            ) : (
              <ul className="space-y-2.5">
                {attendees.map((att) => (
                  <li
                    key={att.profileId}
                    className="flex items-center gap-3 p-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#17152B] border border-[#14141F]/15 dark:border-white/15"
                  >
                    <SafeImage
                      src={att.avatarUrl}
                      alt={att.displayName}
                      className="w-9 h-9 rounded-full object-cover border border-[#14141F] shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-display text-xs font-bold text-[#14141F] dark:text-white truncate">
                        {att.displayName}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        @{att.username}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="vibe-card rounded-2xl p-5 space-y-3">
            <h2 className="font-display text-base font-bold flex items-center gap-2 text-[#14141F] dark:text-white">
              <Compass className="w-4 h-4 text-[#FF7A59]" aria-hidden="true" />
              <span>{t.discover.events.detail.organizerTitle}</span>
            </h2>
            <p className="font-display text-sm font-extrabold text-[#14141F] dark:text-white">
              {communityName}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {locale === 'fr' ? community.descriptionFr : community.descriptionEn}
            </p>
            {!isCommunityMember && (
              <p className="text-xs font-medium text-[#5A35E0] dark:text-[#C5B3FF]">
                {t.discover.events.detail.joinCommunityNotice}
              </p>
            )}
            <button
              type="button"
              onClick={() => onOpenCommunity(community.id)}
              className="vibe-btn-brutal min-h-[44px] w-full px-4 rounded-xl bg-[#ECE6FF] dark:bg-[#262048] text-xs font-bold text-[#14141F] dark:text-white cursor-pointer"
            >
              {t.discover.events.detail.openCommunityBtn}
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
