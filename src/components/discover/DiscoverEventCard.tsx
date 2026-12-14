import { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BellRing,
  Calendar,
  Check,
  Clock,
  Globe,
  MapPin,
  Sparkles,
  Users,
} from 'lucide-react';
import { useVibe } from '../../context/VibeContext';
import { useCanHover } from '../../hooks/useCanHover';
import type { DiscoverEventItem } from '../../logic/discover';
import {
  formatEventDateTimeWithZone,
  getEventTypeMeta,
} from '../../logic/discoverEvents';
import { SPRING_SNAPPY, STAGGER_ITEM } from '../ui/MotionPrimitives';

interface DiscoverEventCardProps {
  event: DiscoverEventItem;
  busy?: boolean;
  onToggleRsvp: (eventId: string) => void;
  onOpenDetail: (eventId: string) => void;
  onOpenCommunity: (communityId: string) => void;
}

export function DiscoverEventCard({
  event,
  busy = false,
  onToggleRsvp,
  onOpenDetail,
  onOpenCommunity,
}: DiscoverEventCardProps) {
  const { locale, t } = useVibe();
  const canHover = useCanHover();
  const [imgError, setImgError] = useState(false);

  const title = locale === 'fr' ? event.titleFr : event.titleEn;
  const description = locale === 'fr' ? event.descriptionFr : event.descriptionEn;
  const communityName = locale === 'fr' ? event.communityNameFr : event.communityNameEn;
  const typeMeta = getEventTypeMeta(event.eventType);
  const typeLabel = t.discover.events.types[event.eventType];

  const { dateLabel, timeWithZoneLabel } = formatEventDateTimeWithZone({
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    timezone: event.timezone,
    locale,
  });

  const hasCover = Boolean(event.imageUrl) && !imgError;

  return (
    <motion.article
      variants={STAGGER_ITEM}
      whileHover={canHover ? { y: -2 } : undefined}
      transition={SPRING_SNAPPY}
      data-testid={`discover-event-card-${event.id}`}
      className="vibe-card vibe-card-interactive rounded-2xl overflow-hidden flex flex-col justify-between"
    >
      <div>
        {/* Event Cover Image */}
        <button
          type="button"
          onClick={() => onOpenDetail(event.id)}
          className="group relative block w-full h-36 sm:h-40 overflow-hidden border-b-2 border-[#14141F] dark:border-white/16 text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6E44FF]"
          aria-label={`${t.discover.events.viewDetailsBtn}: ${title}`}
        >
          {hasCover ? (
            <img
              src={event.imageUrl}
              alt={title}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#ECE6FF] via-[#D6EEFF] to-[#D6F5E3] dark:from-[#262048] dark:via-[#1D3549] dark:to-[#143832] flex items-center justify-center">
              <Calendar className="w-8 h-8 text-[#14141F]/60 dark:text-white/75" aria-hidden="true" />
            </div>
          )}

          <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border-2 text-[11px] font-bold shadow-[1px_1px_0_#14141F] ${typeMeta.badgeClass}`}
            >
              <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>{typeLabel}</span>
            </span>

            <div className="flex items-center gap-1.5">
              {event.reminderEnabled && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border-2 border-[#14141F] bg-[#FFF0A6] text-[#14141F] text-[11px] font-bold shadow-[1px_1px_0_#14141F]">
                  <BellRing className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>{t.discover.events.reminderActiveBadge}</span>
                </span>
              )}
              {!event.isMinorSafe && (
                <span className="px-2 py-0.5 rounded-md border-2 border-[#14141F] bg-[#14141F] text-white text-[11px] font-bold">
                  18+
                </span>
              )}
            </div>
          </div>
        </button>

        {/* Event Body */}
        <div className="p-4 space-y-1.5 md:space-y-2.5">
          <button
            type="button"
            onClick={() => onOpenCommunity(event.communityId)}
            className="min-h-[44px] md:min-h-0 inline-flex items-center text-left text-[11px] font-bold text-[#6E44FF] dark:text-[#C5B3FF] hover:underline cursor-pointer max-w-full touch-manipulation"
          >
            <span className="truncate">{t.discover.events.organizedByPrefix} {communityName}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenDetail(event.id)}
            className="min-h-[44px] md:min-h-0 flex items-center text-left font-display text-base font-bold text-[#14141F] dark:text-white hover:text-[#6E44FF] dark:hover:text-[#C5B3FF] transition-colors cursor-pointer touch-manipulation"
          >
            <span className="line-clamp-2">{title}</span>
          </button>

          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed line-clamp-2">
            {description}
          </p>

          <div className="rounded-xl border-2 border-[#14141F]/12 dark:border-white/12 bg-[#FAF7F2] dark:bg-[#17152B] p-2.5 space-y-1.5 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-[#14141F] dark:text-white">
              <Calendar className="w-3.5 h-3.5 text-[#6E44FF] shrink-0" aria-hidden="true" />
              <span className="capitalize">{dateLabel}</span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-medium">
              <Clock className="w-3.5 h-3.5 text-[#0D7366] dark:text-[#57E6B1] shrink-0" aria-hidden="true" />
              <span className="truncate">{timeWithZoneLabel}</span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              {event.eventType === 'supervised_meetup' ? (
                <MapPin className="w-3.5 h-3.5 text-[#FF7A59] shrink-0" aria-hidden="true" />
              ) : (
                <Globe className="w-3.5 h-3.5 text-[#6E44FF] shrink-0" aria-hidden="true" />
              )}
              <span className="truncate">{event.locationLabel}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="px-4 pb-4 pt-3 border-t-2 border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
          <Users className="w-3.5 h-3.5 text-[#6E44FF]" aria-hidden="true" />
          <span>
            {event.attendeesCount.toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-US')}{' '}
            {t.discover.events.participantsSuffix}
          </span>
        </span>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenDetail(event.id)}
            className="min-h-[44px] px-3 rounded-xl border-2 border-[#14141F]/25 dark:border-white/20 bg-[#FAF7F2] dark:bg-[#231F3D] text-xs font-bold text-[#14141F] dark:text-white hover:border-[#14141F] dark:hover:border-white/40 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer touch-manipulation transition-colors"
          >
            <span>{t.discover.events.viewDetailsBtn}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <motion.button
            type="button"
            disabled={busy}
            whileTap={{ scale: 0.95 }}
            transition={SPRING_SNAPPY}
            onClick={() => onToggleRsvp(event.id)}
            className={`vibe-btn-brutal min-h-[44px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer touch-manipulation inline-flex items-center justify-center gap-1.5 disabled:opacity-60 ${
              event.userAttending
                ? 'bg-[#D6F5E3] text-[#0A574D] dark:bg-[#173B35] dark:text-[#57E6B1]'
                : 'bg-[#6E44FF] text-white'
            }`}
          >
            {event.userAttending && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
            <span>
              {event.userAttending
                ? t.discover.events.participatingBtn
                : t.discover.events.participateBtn}
            </span>
          </motion.button>
        </div>
      </div>
    </motion.article>
  );
}
