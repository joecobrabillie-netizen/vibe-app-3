import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronRight, Lock, X } from 'lucide-react';
import { useVibe } from '../../context/VibeContext';
import { useDialogAccessibility } from '../../hooks/useDialogAccessibility';
import { buildVibeRanks, getRankFromXP } from '../../logic/vibeRules';
import { EASE_SMOOTH, SPRING_SHEET, SPRING_SNAPPY } from '../ui/MotionPrimitives';
import { getTierColors, RankTierInsignia, VIB_CREST_IMAGE, VibeurBadge } from '../ui/VibeurBadge';

interface RanksDrawerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenFullPage?: () => void;
}

export function RanksDrawerModal({
  isOpen,
  onClose,
  onOpenFullPage,
}: RanksDrawerModalProps) {
  const { currentUser, rankThresholds, t, localize } = useVibe();
  const drawerRef = useRef<HTMLDivElement>(null);

  useDialogAccessibility({
    isOpen,
    onClose,
    containerRef: drawerRef,
  });

  const ranks = buildVibeRanks(rankThresholds);
  const rankStatus = getRankFromXP(currentUser.xp, rankThresholds);

  const drawerContent = (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={drawerRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby="ranks-drawer-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: EASE_SMOOTH }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-[70] flex justify-end bg-black/60 backdrop-blur-sm"
        >
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={SPRING_SHEET}
            className="w-full max-w-md h-full bg-[#FAF7F2] dark:bg-[#16142A] border-l-2 border-[#14141F] dark:border-white/15 shadow-lg md:shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="p-5 border-b-2 border-[#14141F] dark:border-white/15 bg-white dark:bg-[#1C1A32] flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h2
                  id="ranks-drawer-title"
                  className="font-display text-lg font-extrabold tracking-tight"
                >
                  {t.sidequest.ranksDrawerTitle}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {t.sidequest.ranksDrawerSubtitle}
                </p>
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                transition={SPRING_SNAPPY}
                onClick={onClose}
                aria-label={t.pwa.close}
                className="min-h-[44px] min-w-[44px] rounded-xl border-2 border-[#14141F]/20 dark:border-white/15 inline-flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0 touch-manipulation active:scale-95 transition-transform duration-100"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </motion.button>
            </div>

            {/* Summary Header Banner */}
            <div className="px-5 py-3.5 bg-[#14141F] text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <RankTierInsignia tier={rankStatus.currentRank.tier} size="sm" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-display text-sm font-extrabold truncate">
                      {localize(rankStatus.currentRank.label)}
                    </span>
                    <VibeurBadge
                      certified={rankStatus.isCertified}
                      ariaLabel={t.sidequest.vibeurBadgeAria}
                      size="sm"
                    />
                  </div>
                  <p className="text-[11px] font-mono text-slate-300 tabular-nums">
                    {rankStatus.xp.toLocaleString()} / {rankStatus.vibeurThreshold.toLocaleString()} XP
                  </p>
                </div>
              </div>
              <span className="font-mono text-xs font-extrabold px-2.5 py-1 rounded-full bg-gradient-to-r from-[#FF3E8A] to-[#FF962E] text-white shrink-0">
                {rankStatus.percentToVibeur}%
              </span>
            </div>

            {/* Scrollable 7 Ranks List */}
            <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
              {ranks.map((rank) => {
                const isCurrent = rank.index === rankStatus.currentRank.index;
                const isReached = rankStatus.xp >= rank.minXp;
                const colors = getTierColors(rank.tier);
                const rangeLabel =
                  rank.maxXp === null
                    ? `${rank.minXp.toLocaleString()} XP ${t.sidequest.xpThresholdPlus}`
                    : `${rank.minXp.toLocaleString()} – ${rank.maxXp.toLocaleString()} XP`;

                return (
                  <div
                    key={rank.tier}
                    className={`rounded-2xl border-2 p-3.5 flex items-start justify-between gap-3 transition-all ${
                      isCurrent
                        ? `${colors.bg} ${colors.border} shadow-[3px_3px_0_#14141F] dark:shadow-[3px_3px_0_rgba(0,0,0,0.65)]`
                        : isReached
                        ? 'bg-white dark:bg-[#1F1C38] border-[#14141F]/25 dark:border-white/15'
                        : 'bg-white/60 dark:bg-[#17152B]/60 border-black/10 dark:border-white/10 opacity-85'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <RankTierInsignia tier={rank.tier} size="sm" />
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-display text-sm font-extrabold">
                            {localize(rank.label)}
                          </span>
                          {rank.tier === 'vibeur' && (
                            <VibeurBadge
                              certified
                              ariaLabel={t.sidequest.vibeurBadgeAria}
                              size="sm"
                            />
                          )}
                          {isCurrent && (
                            <span className="px-2 py-0.5 rounded-full bg-[#14141F] text-white dark:bg-white dark:text-[#14141F] text-[10px] font-bold">
                              {t.sidequest.currentRankTag}
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                          {rangeLabel}
                        </p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                          {localize(rank.description)}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isReached ? (
                        <span
                          className="w-7 h-7 rounded-full bg-[#57E6B1] text-[#14141F] border border-[#14141F] inline-flex items-center justify-center"
                          aria-label={t.sidequest.reachedRankTag}
                        >
                          <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                        </span>
                      ) : (
                        <span
                          className="w-7 h-7 rounded-full bg-slate-200 dark:bg-white/10 text-slate-500 dark:text-slate-400 inline-flex items-center justify-center"
                          aria-label={t.sidequest.locked}
                        >
                          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Official VIBEUR Crest Showcase Footer */}
              <div className="mt-4 rounded-2xl border-2 border-[#FF4D8D] bg-[#14141F] p-4 text-white flex items-center gap-4">
                <img
                  src={VIB_CREST_IMAGE}
                  alt="VIBEUR Certifié"
                  loading="lazy"
                  decoding="async"
                  className="w-16 h-16 rounded-xl object-cover shrink-0 border border-[#FF962E]/60"
                />
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-display text-sm font-extrabold text-white">
                      {t.sidequest.vibeurCertifiedBadge}
                    </span>
                    <VibeurBadge certified size="sm" ariaLabel={t.sidequest.vibeurBadgeAria} />
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {t.sidequest.celebrationBadgeNotice}
                  </p>
                </div>
              </div>
            </div>

            {onOpenFullPage && (
              <div className="p-4 border-t-2 border-[#14141F] dark:border-white/15 bg-white dark:bg-[#1C1A32]">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenFullPage();
                  }}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border-2 border-[#14141F] bg-[#FFF0A6] hover:bg-[#ffe770] text-[#14141F] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-[2px_2px_0_#14141F] cursor-pointer"
                >
                  <span>{t.sidequest.openRanksPage}</span>
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return typeof document !== 'undefined'
    ? createPortal(drawerContent, document.body)
    : drawerContent;
}

