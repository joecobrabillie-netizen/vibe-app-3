import { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Compass,
  Globe,
  Lock,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { useVibe } from '../../context/VibeContext';
import { useCanHover } from '../../hooks/useCanHover';
import {
  getDiscoverThemeDisplay,
  type CommunityPrivacyLevel,
  type DiscoverCommunityItem,
} from '../../logic/discover';
import { SPRING_SNAPPY, STAGGER_ITEM } from '../ui/MotionPrimitives';

interface DiscoverCommunityCardProps {
  community: DiscoverCommunityItem;
  isJoined: boolean;
  onToggleJoin: (communityId: string) => void;
  onOpenDetail: (communityId: string) => void;
  showRecommendationHint?: boolean;
}

const ACCENT_BANNER_CLASSES: Record<'violet' | 'mint' | 'coral', string> = {
  violet:
    'from-[#ECE6FF] via-[#DFD4FF] to-[#D1C1FF] dark:from-[#2C2254] dark:via-[#221A44] dark:to-[#191534]',
  mint: 'from-[#D6F5E3] via-[#C3EED6] to-[#ADE5C7] dark:from-[#163832] dark:via-[#142D2E] dark:to-[#12222C]',
  coral:
    'from-[#FFE2DB] via-[#FFD4C9] to-[#FFC2B3] dark:from-[#40222A] dark:via-[#311B26] dark:to-[#221728]',
};

function PrivacyBadge({ level, label }: { level: CommunityPrivacyLevel; label: string }) {
  const Icon = level === 'public' ? Globe : level === 'request_to_join' ? UserCheck : Lock;
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border-2 border-[#14141F] bg-white/95 dark:bg-[#19162E]/95 dark:border-white/25 text-[11px] font-bold text-[#14141F] dark:text-white shadow-[1px_1px_0_#14141F]">
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function DiscoverCommunityCard({
  community,
  isJoined,
  onToggleJoin,
  onOpenDetail,
  showRecommendationHint = false,
}: DiscoverCommunityCardProps) {
  const { locale, t } = useVibe();
  const canHover = useCanHover();
  const [imgError, setImgError] = useState(false);

  const name = locale === 'fr' ? community.nameFr : community.nameEn;
  const description = locale === 'fr' ? community.descriptionFr : community.descriptionEn;
  const themeLabels = community.interestIds
    .slice(0, 2)
    .map((id) => getDiscoverThemeDisplay(id, locale))
    .join(' · ');

  const primaryReason = community.recommendationReasons?.[0];
  const friendNames = community.friendMemberNames ?? [];
  const hasBannerImage = Boolean(community.coverUrl) && !imgError;

  return (
    <motion.article
      variants={STAGGER_ITEM}
      whileHover={canHover ? { y: -2 } : undefined}
      transition={SPRING_SNAPPY}
      className="vibe-card vibe-card-interactive rounded-2xl overflow-hidden flex flex-col justify-between"
    >
      <div>
        {/* Clickable Banner */}
        <button
          type="button"
          onClick={() => onOpenDetail(community.id)}
          className="group relative block w-full h-32 sm:h-36 overflow-hidden border-b-2 border-[#14141F] dark:border-white/16 text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6E44FF]"
          aria-label={`${t.discover.viewCommunity}: ${name}`}
        >
          {hasBannerImage ? (
            <img
              src={community.coverUrl}
              alt={name}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div
              className={`w-full h-full bg-gradient-to-br ${ACCENT_BANNER_CLASSES[community.accentColor]} flex items-center justify-center`}
            >
              <div className="flex flex-col items-center gap-1 text-[#14141F]/80 dark:text-white/85">
                <Compass className="w-7 h-7" aria-hidden="true" />
                <span className="font-mono text-xs font-semibold">/{community.slug}</span>
              </div>
            </div>
          )}

          <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
            <PrivacyBadge
              level={community.privacyLevel}
              label={t.discover.privacy[community.privacyLevel]}
            />
            {!community.isMinorSafe && (
              <span className="px-2 py-0.5 rounded-md border-2 border-[#14141F] bg-[#14141F] text-white text-[11px] font-bold">
                18+
              </span>
            )}
          </div>
        </button>

        {/* Body */}
        <div className="p-4 space-y-2.5">
          {showRecommendationHint && (friendNames.length > 0 || primaryReason) && (
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#5A35E0] dark:text-[#C5B3FF]">
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {friendNames.length > 0
                  ? `${t.discover.friendsJoinedPrefix} ${friendNames.slice(0, 2).join(', ')}`
                  : primaryReason
                    ? t.discover.reasons[primaryReason]
                    : ''}
              </span>
            </div>
          )}

          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <button
                type="button"
                onClick={() => onOpenDetail(community.id)}
                className="min-h-[44px] md:min-h-0 flex items-center text-left font-display text-base font-bold text-[#14141F] dark:text-white hover:text-[#6E44FF] dark:hover:text-[#C5B3FF] transition-colors cursor-pointer touch-manipulation"
              >
                <span className="line-clamp-1">{name}</span>
              </button>
              <p className="font-mono text-xs text-slate-500 dark:text-slate-400 truncate">
                /{community.slug}
              </p>
            </div>
          </div>

          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed line-clamp-2">
            {description}
          </p>

          <div className="pt-1 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1 font-semibold tabular-nums">
                <Users className="w-3.5 h-3.5 text-[#6E44FF]" aria-hidden="true" />
                {community.memberCount.toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-US')}{' '}
                {t.vibe.members}
              </span>
              {community.activeMembersRecent !== null && community.activeMembersRecent > 0 && (
                <span className="inline-flex items-center gap-1 text-[#0D7366] dark:text-[#57E6B1] font-medium tabular-nums">
                  · {community.activeMembersRecent} {t.discover.activeRecentSuffix}
                </span>
              )}
            </div>

            {themeLabels && (
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                {themeLabels}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="px-4 pb-4 pt-3 border-t-2 border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onOpenDetail(community.id)}
          className="min-h-[44px] px-3 rounded-xl border-2 border-[#14141F]/25 dark:border-white/20 bg-[#FAF7F2] dark:bg-[#231F3D] text-xs font-bold text-[#14141F] dark:text-white hover:border-[#14141F] dark:hover:border-white/40 inline-flex items-center gap-1.5 cursor-pointer touch-manipulation transition-colors"
        >
          <span>{t.discover.viewCommunity}</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.95 }}
          transition={SPRING_SNAPPY}
          onClick={(e) => {
            e.stopPropagation();
            onToggleJoin(community.id);
          }}
          className={`vibe-btn-brutal min-h-[44px] px-4 rounded-xl text-xs font-bold cursor-pointer touch-manipulation inline-flex items-center justify-center shrink-0 ${
            isJoined
              ? 'bg-[#D6F5E3] text-[#0A574D] dark:bg-[#173B35] dark:text-[#57E6B1]'
              : 'bg-[#6E44FF] text-white'
          }`}
        >
          {isJoined ? t.vibe.joined : t.vibe.join}
        </motion.button>
      </div>
    </motion.article>
  );
}
