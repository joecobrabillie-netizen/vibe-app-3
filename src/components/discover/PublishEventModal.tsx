import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CalendarPlus, ShieldCheck, X } from 'lucide-react';
import { useVibe } from '../../context/VibeContext';
import { useDialogAccessibility } from '../../hooks/useDialogAccessibility';
import type { DiscoverEventItem, DiscoverEventType } from '../../logic/discover';
import {
  DISCOVER_EVENT_TYPES,
  EVENT_IMAGE_PRESETS,
  SUPPORTED_EVENT_TIMEZONES,
  getEventTypeMeta,
  validatePublishEventInput,
} from '../../logic/discoverEvents';
import { getAgeGroup } from '../../logic/vibeRules';
import { publishCommunityEventApi } from '../../services/discoverApi';
import { EASE_SMOOTH, SPRING_SHEET, SPRING_SNAPPY } from '../ui/MotionPrimitives';

interface PublishEventModalProps {
  isOpen: boolean;
  initialCommunityId?: string | null;
  onClose: () => void;
  onPublished: (event: DiscoverEventItem) => void;
}

function getDefaultTomorrowDateStr(): string {
  const d = new Date(Date.now() + 86_400_000);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function PublishEventModal({
  isOpen,
  initialCommunityId = null,
  onClose,
  onPublished,
}: PublishEventModalProps) {
  const {
    authStatus,
    firebaseUser,
    needsCloudOnboarding,
    currentUser,
    state: { communities },
    locale,
    t,
    localize,
    showToast,
    refreshDbNotifications,
    triggerDiscoverRefresh,
  } = useVibe();

  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogAccessibility({
    isOpen,
    onClose,
    containerRef: dialogRef,
  });

  const isGuest = authStatus === 'guest';
  const activeFirebaseUser = !isGuest && firebaseUser && !needsCloudOnboarding ? firebaseUser : null;
  const ageGroup = getAgeGroup(currentUser.birthDate).ageGroup;
  const isMinor = ageGroup === '15-17';

  // Communities the user has joined (and eligible under minor protection)
  const joinedCommunities = useMemo(() => {
    const joinedSet = new Set(currentUser.joinedCommunityIds);
    return communities.filter(
      (c) => joinedSet.has(c.id) && (!isMinor || c.isMinorSafe)
    );
  }, [communities, currentUser.joinedCommunityIds, isMinor]);

  const [communityId, setCommunityId] = useState('');
  const [eventType, setEventType] = useState<DiscoverEventType>('online_event');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dateStr, setDateStr] = useState(getDefaultTomorrowDateStr);
  const [timeStr, setTimeStr] = useState('19:00');
  const [timezone, setTimezone] = useState('Europe/Paris');
  const [durationHours, setDurationHours] = useState(2);
  const [locationLabel, setLocationLabel] = useState('');
  const [locationTouched, setLocationTouched] = useState(false);
  const [imageUrl, setImageUrl] = useState(DISCOVER_EVENT_TYPES[0].defaultImageUrl);
  const [imageTouched, setImageTouched] = useState(false);
  const [adultOnly, setAdultOnly] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const preferredCommunity =
      initialCommunityId && joinedCommunities.some((c) => c.id === initialCommunityId)
        ? initialCommunityId
        : joinedCommunities[0]?.id ?? '';
    setCommunityId(preferredCommunity);
    setEventType('online_event');
    setTitle('');
    setDescription('');
    setDateStr(getDefaultTomorrowDateStr());
    setTimeStr('19:00');
    setTimezone('Europe/Paris');
    setDurationHours(2);
    const meta = getEventTypeMeta('online_event');
    setLocationLabel(locale === 'fr' ? meta.defaultLocationFr : meta.defaultLocationEn);
    setLocationTouched(false);
    setImageUrl(meta.defaultImageUrl);
    setImageTouched(false);
    setAdultOnly(false);
    setSubmitting(false);
    setErrorMessage(null);
  }, [isOpen, initialCommunityId, joinedCommunities, locale]);

  const handleEventTypeChange = (nextType: DiscoverEventType) => {
    setEventType(nextType);
    const meta = getEventTypeMeta(nextType);
    if (!locationTouched) {
      setLocationLabel(locale === 'fr' ? meta.defaultLocationFr : meta.defaultLocationEn);
    }
    if (!imageTouched) {
      setImageUrl(meta.defaultImageUrl);
    }
  };

  const resolveErrorText = (key?: string): string => {
    const errors = t.discover.events.publishModal.errors;
    if (key && key in errors) {
      return errors[key as keyof typeof errors];
    }
    return errors.generic;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMessage(null);

    const payload = {
      communityId,
      eventType,
      title,
      description,
      dateStr,
      timeStr,
      timezone,
      durationHours,
      locationLabel,
      imageUrl,
      isMinorSafe: isMinor ? true : !adultOnly,
    };

    const validation = validatePublishEventInput(payload, ageGroup);
    if (!validation.ok) {
      setErrorMessage(resolveErrorText(validation.errorKey));
      return;
    }

    setSubmitting(true);
    try {
      const res = await publishCommunityEventApi({
        firebaseUser: activeFirebaseUser,
        profileId: currentUser.id,
        input: payload,
      });

      if (!res.ok || !res.event) {
        setErrorMessage(resolveErrorText(res.errorKey));
        return;
      }

      await refreshDbNotifications();
      triggerDiscoverRefresh();
      showToast(t.discover.events.publishModal.publishedToast);
      onPublished(res.event);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: EASE_SMOOTH }}
          onClick={onClose}
        >
          <motion.div
            ref={dialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="publish-event-modal-title"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={SPRING_SHEET}
            onClick={(e) => e.stopPropagation()}
            className="vibe-card w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl p-6 space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h2
                  id="publish-event-modal-title"
                  className="font-display text-lg font-extrabold flex items-center gap-2 text-[#14141F] dark:text-white"
                >
                  <CalendarPlus className="w-5 h-5 text-[#6E44FF]" aria-hidden="true" />
                  <span>{t.discover.events.publishModal.title}</span>
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {t.discover.events.publishModal.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={t.discover.events.publishModal.closeAria}
                className="min-h-[44px] min-w-[44px] rounded-xl border-2 border-[#14141F] dark:border-white/25 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {joinedCommunities.length === 0 ? (
              <div className="rounded-xl border-2 border-[#14141F]/20 bg-[#FAF7F2] dark:bg-[#17152B] p-5 text-center space-y-2">
                <p className="font-display text-base font-bold text-[#14141F] dark:text-white">
                  {t.discover.events.publishModal.noCommunityJoinedTitle}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {t.discover.events.publishModal.noCommunityJoinedDesc}
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="vibe-btn-brutal min-h-[44px] px-4 rounded-xl bg-[#ECE6FF] dark:bg-[#262048] text-xs font-bold cursor-pointer mt-2"
                >
                  {t.discover.events.publishModal.cancelBtn}
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1.5 text-xs font-bold">
                    <span>{t.discover.events.publishModal.communityLabel}</span>
                    <select
                      value={communityId}
                      onChange={(e) => setCommunityId(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-[#FAF7F2] dark:bg-[#141226] px-3 text-sm font-medium"
                    >
                      {joinedCommunities.map((c) => (
                        <option key={c.id} value={c.id}>
                          {localize(c.name)}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1.5 text-xs font-bold">
                    <span>{t.discover.events.publishModal.eventTypeLabel}</span>
                    <select
                      value={eventType}
                      onChange={(e) => handleEventTypeChange(e.target.value as DiscoverEventType)}
                      className="w-full min-h-[44px] rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-[#FAF7F2] dark:bg-[#141226] px-3 text-sm font-medium"
                    >
                      {DISCOVER_EVENT_TYPES.map((item) => (
                        <option key={item.id} value={item.id}>
                          {t.discover.events.types[item.id]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block space-y-1.5 text-xs font-bold">
                  <span>{t.discover.events.publishModal.titleLabel}</span>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={t.discover.events.publishModal.titlePlaceholder}
                    maxLength={110}
                    className="w-full min-h-[44px] rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-[#FAF7F2] dark:bg-[#141226] px-3 text-sm font-medium"
                  />
                </label>

                <label className="block space-y-1.5 text-xs font-bold">
                  <span>{t.discover.events.publishModal.descriptionLabel}</span>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={t.discover.events.publishModal.descriptionPlaceholder}
                    rows={3}
                    maxLength={600}
                    className="w-full rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-[#FAF7F2] dark:bg-[#141226] p-3 text-sm font-medium"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1.5 text-xs font-bold">
                    <span>{t.discover.events.publishModal.dateLabel}</span>
                    <input
                      type="date"
                      value={dateStr}
                      onChange={(e) => setDateStr(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-[#FAF7F2] dark:bg-[#141226] px-3 text-sm font-medium"
                    />
                  </label>

                  <label className="block space-y-1.5 text-xs font-bold">
                    <span>{t.discover.events.publishModal.timeLabel}</span>
                    <input
                      type="time"
                      value={timeStr}
                      onChange={(e) => setTimeStr(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-[#FAF7F2] dark:bg-[#141226] px-3 text-sm font-medium"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1.5 text-xs font-bold">
                    <span>{t.discover.events.publishModal.timezoneLabel}</span>
                    <select
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-[#FAF7F2] dark:bg-[#141226] px-3 text-sm font-medium"
                    >
                      {SUPPORTED_EVENT_TIMEZONES.map((tz) => (
                        <option key={tz.id} value={tz.id}>
                          {locale === 'fr' ? tz.labelFr : tz.labelEn}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1.5 text-xs font-bold">
                    <span>{t.discover.events.publishModal.durationLabel}</span>
                    <select
                      value={durationHours}
                      onChange={(e) => setDurationHours(Number(e.target.value))}
                      className="w-full min-h-[44px] rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-[#FAF7F2] dark:bg-[#141226] px-3 text-sm font-medium"
                    >
                      {[1, 2, 3, 4, 6, 12, 24].map((h) => (
                        <option key={h} value={h}>
                          {h} {t.discover.events.publishModal.durationHoursSuffix}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {/* Strict Privacy-Checked Location */}
                <div className="space-y-1.5">
                  <label className="block space-y-1.5 text-xs font-bold">
                    <span>{t.discover.events.publishModal.locationLabel}</span>
                    <input
                      type="text"
                      value={locationLabel}
                      onChange={(e) => {
                        setLocationTouched(true);
                        setLocationLabel(e.target.value);
                      }}
                      placeholder={t.discover.events.publishModal.locationPlaceholder}
                      maxLength={90}
                      className="w-full min-h-[44px] rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-[#FAF7F2] dark:bg-[#141226] px-3 text-sm font-medium"
                    />
                  </label>
                  <p className="text-[11px] font-medium text-[#0D7366] dark:text-[#57E6B1] flex items-start gap-1.5 leading-snug">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{t.discover.events.publishModal.locationPrivacyHint}</span>
                  </p>
                </div>

                {/* Curated Cover Image Selector */}
                <div className="space-y-2">
                  <p className="text-xs font-bold">{t.discover.events.publishModal.coverLabel}</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {EVENT_IMAGE_PRESETS.map((preset) => {
                      const selected = imageUrl === preset.url;
                      const label = locale === 'fr' ? preset.labelFr : preset.labelEn;
                      return (
                        <button
                          key={preset.url}
                          type="button"
                          onClick={() => {
                            setImageTouched(true);
                            setImageUrl(preset.url);
                          }}
                          className={`rounded-xl border-2 overflow-hidden text-left cursor-pointer transition-all ${
                            selected
                              ? 'border-[#6E44FF] ring-2 ring-[#6E44FF] shadow-[2px_2px_0_#14141F]'
                              : 'border-[#14141F]/20 dark:border-white/20 opacity-85 hover:opacity-100'
                          }`}
                        >
                          <img
                            src={preset.url}
                            alt={label}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="w-full h-14 object-cover"
                          />
                          <p className="px-2 py-1 text-[10px] font-bold truncate bg-white dark:bg-[#19162E]">
                            {label}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {!isMinor && (
                  <label className="flex items-start gap-2.5 p-3 rounded-xl border border-[#14141F]/15 dark:border-white/15 bg-[#FAF7F2] dark:bg-[#17152B] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={adultOnly}
                      onChange={(e) => setAdultOnly(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-[#6E44FF]"
                    />
                    <span className="text-xs">
                      <span className="font-bold block text-[#14141F] dark:text-white">
                        {t.discover.events.publishModal.adultOnlyLabel}
                      </span>
                      <span className="text-[11px] text-slate-600 dark:text-slate-300">
                        {t.discover.events.publishModal.adultOnlyHint}
                      </span>
                    </span>
                  </label>
                )}

                {errorMessage && (
                  <div
                    role="alert"
                    aria-live="polite"
                    className="rounded-xl border-2 border-[#C81E4B] bg-[#FFE4EC] dark:bg-[#3A1624] text-[#9A1035] dark:text-[#FF9EB5] px-3.5 py-2.5 text-xs font-bold"
                  >
                    {errorMessage}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="vibe-btn-brutal min-h-[44px] px-4 rounded-xl bg-white dark:bg-[#231F3D] text-xs font-bold cursor-pointer"
                  >
                    {t.discover.events.publishModal.cancelBtn}
                  </button>
                  <motion.button
                    type="submit"
                    disabled={submitting}
                    whileTap={{ scale: 0.96 }}
                    transition={SPRING_SNAPPY}
                    className="vibe-btn-brutal min-h-[44px] px-5 rounded-xl bg-[#6E44FF] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {submitting
                      ? t.discover.events.publishModal.submittingBtn
                      : t.discover.events.publishModal.submitBtn}
                  </motion.button>
                </div>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
