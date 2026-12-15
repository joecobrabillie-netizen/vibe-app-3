import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { Flag, MapPin, Shield, Sparkles, X } from 'lucide-react';
import { useDialogAccessibility } from '../../hooks/useDialogAccessibility';
import { formatMessageClock } from '../../logic/messages';
import { getBannerPresetClass, getTagClassName } from '../profile/ProfileIdentityCard';
import { getAgeGroup, getRankFromXP, type RankThresholdsMap } from '../../logic/vibeRules';
import type { TranslationDictionary } from '../../i18n/translations';
import type {
  Community,
  DmPresenceInfo,
  Interest,
  Locale,
  Profile,
} from '../../types/vibe';

interface PartnerProfileModalProps {
  partner: Profile | null;
  presence: DmPresenceInfo | null;
  canViewFullProfile: boolean;
  rankThresholds: RankThresholdsMap;
  interestsById: Map<string, Interest>;
  communitiesById: Map<string, Community>;
  locale: Locale;
  localize: (text: { fr: string; en: string } | string) => string;
  t: TranslationDictionary;
  onClose: () => void;
  onReportPartner: () => void;
}

export function PartnerProfileModal({
  partner,
  presence,
  canViewFullProfile,
  rankThresholds,
  interestsById,
  communitiesById,
  locale,
  localize,
  t,
  onClose,
  onReportPartner,
}: PartnerProfileModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useDialogAccessibility({
    isOpen: Boolean(partner),
    onClose,
    containerRef: dialogRef,
  });

  if (!partner || typeof document === 'undefined') return null;

  const isMinor = getAgeGroup(partner.birthDate).ageGroup === '15-17';
  const rank = getRankFromXP(partner.xp, rankThresholds);
  const presetVisual = getBannerPresetClass(partner.bannerPreset);
  const bioText = localize(partner.bio);

  const interestLabels = [
    ...(partner.interestTags ?? []),
    ...partner.interests
      .map((id) => {
        const item = interestsById.get(id);
        return item ? localize(item.label) : null;
      })
      .filter((v): v is string => Boolean(v)),
  ].slice(0, 8);

  const joinedCommunities = partner.joinedCommunityIds
    .map((id) => communitiesById.get(id))
    .filter((c): c is Community => Boolean(c));

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-[70] bg-[#14141F]/65 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={`${partner.displayName} (@${partner.username})`}
        data-testid="dm-partner-profile-modal"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl border-2 border-[#14141F] dark:border-white/20 bg-white dark:bg-[#191730] shadow-[6px_6px_0_#14141F] dark:shadow-[0_20px_50px_rgba(0,0,0,0.6)] overflow-hidden flex flex-col max-h-[86dvh]"
      >
        {/* Banner Header */}
        <div
          className={`relative h-28 w-full border-b-2 border-[#14141F] dark:border-white/15 ${
            partner.bannerUrl ? 'bg-[#FAF6F0] dark:bg-[#1D1B2E]' : presetVisual.bg
          }`}
        >
          {partner.bannerUrl && (
            <img
              src={partner.bannerUrl}
              alt=""
              className="w-full h-full object-cover"
            />
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={t.messages.closeModal}
            className="absolute top-3 right-3 min-w-[36px] min-h-[36px] rounded-xl border-2 border-[#14141F] bg-white/90 text-[#14141F] inline-flex items-center justify-center cursor-pointer shadow-[2px_2px_0_#14141F]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 pt-0 -mt-10 space-y-4 overflow-y-auto">
          <div className="flex items-end justify-between gap-3">
            <div className="relative">
              <img
                src={partner.avatarUrl}
                alt={partner.displayName}
                className="w-20 h-20 rounded-2xl border-2 border-[#14141F] dark:border-white/25 object-cover bg-white dark:bg-[#23203E] shadow-[3px_3px_0_#14141F]"
              />
              {canViewFullProfile && presence?.isOnline && (
                <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#34D399] border-2 border-white dark:border-[#191730]" />
              )}
            </div>

            <div className="flex items-center gap-1.5 flex-wrap justify-end pb-1">
              {rank.isCertified && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-[#FF4D79] to-[#8B5CF6] text-white text-[11px] font-extrabold">
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  VIBEUR
                </span>
              )}
              {isMinor && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-[#14141F]/30 bg-[#FCE8F2] dark:bg-[#3A2246] text-[11px] font-extrabold text-[#14141F] dark:text-[#FF9EBB]">
                  <Shield className="w-3 h-3" aria-hidden="true" />
                  15-17
                </span>
              )}
            </div>
          </div>

          <div>
            <h2 className="font-display font-extrabold text-xl text-[#14141F] dark:text-white">
              {partner.displayName}
            </h2>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
              <span>@{partner.username}</span>
              {canViewFullProfile && presence && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      presence.isOnline
                        ? 'text-[#15803D] dark:text-[#57E6B1] font-bold'
                        : ''
                    }
                  >
                    {presence.isOnline
                      ? t.messages.onlineStatus
                      : presence.lastActiveAt
                      ? `${t.messages.lastSeenPrefix} ${formatMessageClock(presence.lastActiveAt, locale)}`
                      : t.messages.offlineStatus}
                  </span>
                </>
              )}
            </p>
          </div>

          {!canViewFullProfile ? (
            <div className="rounded-2xl border-2 border-[#14141F]/20 dark:border-white/15 bg-[#FAF6F0] dark:bg-[#23203E] p-3 flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200">
              <Shield className="w-4 h-4 text-[#D92662] dark:text-[#FF7A96] shrink-0 mt-0.5" aria-hidden="true" />
              <span>{t.messages.profileRestrictedNotice}</span>
            </div>
          ) : (
            <>
              {bioText && (
                <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                  {bioText}
                </p>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-2xl border-2 border-[#14141F]/15 dark:border-white/12 bg-[#FAF6F0] dark:bg-[#23203E] p-2.5">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    SIDEQUEST
                  </p>
                  <p className="font-display font-extrabold text-sm text-[#14141F] dark:text-white mt-0.5">
                    {localize(rank.currentRank.label)} · {partner.xp} XP
                  </p>
                </div>

                <div className="rounded-2xl border-2 border-[#14141F]/15 dark:border-white/12 bg-[#FAF6F0] dark:bg-[#23203E] p-2.5">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t.messages.memberSince}
                  </p>
                  <p className="font-display font-extrabold text-sm text-[#14141F] dark:text-white mt-0.5 flex items-center gap-1 truncate">
                    <MapPin className="w-3.5 h-3.5 shrink-0 text-[#D92662]" aria-hidden="true" />
                    <span className="truncate">{partner.locationLabel || partner.city}</span>
                  </p>
                </div>
              </div>

              {interestLabels.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t.messages.interestsLabel}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {interestLabels.map((tag, i) => (
                      <span
                        key={`${tag}-${i}`}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold border border-[#14141F]/20 dark:border-white/10 ${getTagClassName(
                          tag,
                          i
                        )}`}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {joinedCommunities.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t.messages.communitiesLabel}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {joinedCommunities.map((comm) => (
                      <span
                        key={comm.id}
                        className="px-2.5 py-1 rounded-xl border border-[#14141F]/20 dark:border-white/15 bg-[#EFE8FF] dark:bg-[#282247] text-[11px] font-bold text-[#14141F] dark:text-white"
                      >
                        {localize(comm.name)}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* Footer Actions */}
          <div className="pt-2 border-t border-[#14141F]/10 dark:border-white/10 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onReportPartner}
              className="min-h-[40px] px-3.5 rounded-xl border-2 border-[#C81E4B]/40 bg-[#FFE8EE] dark:bg-[#3A2246] text-xs font-extrabold text-[#9F1239] dark:text-[#FF9EBB] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.messages.reportUser}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 rounded-xl border-2 border-[#14141F] dark:border-white/20 bg-[#14141F] dark:bg-white text-white dark:text-[#14141F] text-xs font-extrabold cursor-pointer"
            >
              {t.messages.closeModal}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
