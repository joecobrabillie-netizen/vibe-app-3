import { motion } from 'motion/react';
import { Globe, MessageSquare, Moon, Plus, Sun } from 'lucide-react';
import { useVibe } from '../../context/VibeContext';
import { useCanHover } from '../../hooks/useCanHover';
import { SPRING_ORGANIC } from '../ui/MotionPrimitives';
import { SafeImage } from '../ui/SafeImage';
import { VibeurBadge } from '../ui/VibeurBadge';
import { VibeLogoMark } from '../ui/VibeLogoMark';

export function TopNav() {
  const {
    activePillar,
    setActivePillar,
    setSelectedCommunityId,
    currentUser,
    state: { notifications },
    openCreateFor,
    contextDrawerOpen,
    openContextDrawer,
    t,
    locale,
    toggleLocale,
    theme,
    toggleTheme,
    localize,
    unreadDmCount,
    centralizedProgression,
  } = useVibe();

  const canHover = useCanHover();
  const { rankStatus, xp: progressionXp } = centralizedProgression;
  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;

  const handleOpenCreate = () => {
    openCreateFor(
      activePillar === 'sidequest'
        ? 'quest'
        : activePillar === 'unfiltered'
        ? 'poll'
        : 'post'
    );
  };

  return (
    <header className="sticky top-0 z-40 pt-[env(safe-area-inset-top)] border-b-2 border-[#14141F] dark:border-white/15 bg-[#FAF6F0]/95 dark:bg-[#131222]/95 backdrop-blur-sm md:backdrop-blur-md">
      <div className="w-full h-14 px-3 sm:px-5 flex items-center justify-between gap-2">
        {/* Left: VIBE. Brand Mark */}
        <motion.button
          type="button"
          whileHover={canHover ? { scale: 1.02 } : undefined}
          whileTap={{ scale: 0.97 }}
          transition={SPRING_ORGANIC}
          onClick={() => {
            setSelectedCommunityId('all');
            setActivePillar('vibe');
          }}
          aria-label={t.brand.name}
          className="min-h-[44px] min-w-[44px] inline-flex items-center gap-1.5 sm:gap-2 font-display text-lg sm:text-xl font-extrabold tracking-tight text-[#14141F] dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FF7A59] cursor-pointer touch-manipulation active:scale-95 transition-transform duration-100"
        >
          <VibeLogoMark className="w-7 h-7 sm:w-8 sm:h-8" />
          <span>
            {t.brand.name}
            <span aria-hidden="true" className="text-[#FF6B8B]">
              .
            </span>
          </span>
        </motion.button>

        {/* Right: Theme, Language, Direct Messages, Create CTA & User Level Summary */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? t.controls.lightMode : t.controls.darkMode}
            className="hidden lg:inline-flex min-h-[38px] px-3 py-1.5 rounded-xl border-2 border-[#14141F] dark:border-white/20 bg-[#14141F] text-white dark:bg-white dark:text-[#14141F] text-xs font-bold items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer touch-manipulation active:scale-95 transition-transform duration-100"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5 text-[#F59E0B]" aria-hidden="true" />
                <span>{t.controls.lightMode}</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-[#DCD0FF]" aria-hidden="true" />
                <span>{t.controls.darkMode}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={toggleLocale}
            aria-label={`${t.controls.language}: ${locale.toUpperCase()}`}
            className="hidden lg:inline-flex min-h-[38px] px-2.5 py-1.5 rounded-xl border-2 border-[#14141F]/20 dark:border-white/15 bg-white/80 dark:bg-[#1C1A32] text-[#14141F] dark:text-slate-200 hover:border-[#14141F] text-xs font-bold items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer touch-manipulation active:scale-95 transition-transform duration-100"
          >
            <Globe className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="font-mono uppercase">{locale}</span>
          </button>

          <button
            type="button"
            onClick={() => setActivePillar('messages')}
            aria-label={
              unreadDmCount > 0 ? `${t.nav.messages} (${unreadDmCount})` : t.nav.messages
            }
            aria-current={activePillar === 'messages' ? 'page' : undefined}
            className={`min-h-[44px] min-w-[44px] md:min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl border-2 text-xs font-bold inline-flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 transition-[color,background-color,border-color,transform] duration-100 cursor-pointer touch-manipulation active:scale-95 ${
              activePillar === 'messages'
                ? 'border-[#14141F] bg-[#DCD0FF] text-[#14141F]'
                : 'border-[#14141F]/20 dark:border-white/15 bg-white/80 dark:bg-[#1C1A32] text-[#14141F] dark:text-slate-200 hover:border-[#14141F]'
            }`}
          >
            <MessageSquare className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
            <span className="hidden sm:inline">{t.nav.messages}</span>
            {unreadDmCount > 0 && (
              <span className="font-mono text-[11px] tabular-nums text-[#C81E4B] dark:text-[#FF8C42]">
                ({unreadDmCount})
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="vibe-btn-brutal min-h-[44px] min-w-[44px] md:min-h-[38px] px-3 sm:px-3.5 py-1.5 rounded-xl bg-[#FF7A59] hover:bg-[#FF6842] text-[#14141F] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 cursor-pointer touch-manipulation active:scale-95 transition-transform duration-100"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
            <span>{t.nav.create}</span>
          </button>

          {/* Mobile / Tablet (< 1024px): Open Profile & Notifications Bottom Sheet */}
          <button
            type="button"
            onClick={openContextDrawer}
            aria-label={
              unreadNotificationsCount > 0
                ? `${t.controls.demoAccount} & ${t.controls.notifications} (${unreadNotificationsCount})`
                : `${t.controls.demoAccount} & ${t.controls.notifications}`
            }
            aria-expanded={contextDrawerOpen}
            aria-haspopup="dialog"
            className="relative flex lg:hidden min-h-[44px] min-w-[44px] items-center justify-center gap-2 text-left rounded-xl p-1 sm:px-2 sm:py-1 border-2 border-[#14141F]/15 dark:border-white/15 bg-white/80 dark:bg-[#1C1A32] hover:border-[#14141F] transition-[color,background-color,border-color,transform] duration-100 cursor-pointer shrink-0 touch-manipulation active:scale-95"
          >
            <span className="relative shrink-0">
              <SafeImage
                src={currentUser.avatarUrl}
                alt={currentUser.displayName}
                className="w-8 h-8 rounded-full object-cover border-2 border-[#14141F] dark:border-white/25 shrink-0"
              />
              {unreadNotificationsCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#FF4D8D] border-2 border-[#FAF6F0] dark:border-[#131222]"
                />
              )}
            </span>
            <div className="hidden sm:block leading-tight min-w-0">
              <p className="font-display text-xs font-bold text-[#14141F] dark:text-white flex items-center gap-1">
                <span className="truncate max-w-[100px]">{currentUser.displayName}</span>
                <VibeurBadge
                  certified={rankStatus.isCertified}
                  size="sm"
                  ariaLabel={t.sidequest.vibeurBadgeAria}
                />
              </p>
              <p className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                {localize(rankStatus.currentRank.label)} ({progressionXp.toLocaleString()} XP)
              </p>
            </div>
          </button>

          {/* Desktop (>= 1024px): Navigate directly to Profile (RightContextRail is visible) */}
          <button
            type="button"
            onClick={() => setActivePillar('profile')}
            aria-label={`${t.nav.profile}: ${currentUser.displayName}`}
            aria-current={activePillar === 'profile' ? 'page' : undefined}
            className="hidden lg:flex min-h-[44px] items-center gap-2 text-left rounded-xl p-0.5 sm:px-1.5 sm:py-1 hover:bg-black/5 dark:hover:bg-white/5 transition-[color,background-color,border-color,transform] duration-100 cursor-pointer shrink-0 touch-manipulation active:scale-95"
          >
            <SafeImage
              src={currentUser.avatarUrl}
              alt={currentUser.displayName}
              className="w-8 h-8 rounded-full object-cover border-2 border-[#14141F] dark:border-white/25 shrink-0"
            />
            <div className="hidden sm:block leading-tight min-w-0">
              <p className="font-display text-xs font-bold text-[#14141F] dark:text-white flex items-center gap-1">
                <span className="truncate max-w-[100px]">{currentUser.displayName}</span>
                <VibeurBadge
                  certified={rankStatus.isCertified}
                  size="sm"
                  ariaLabel={t.sidequest.vibeurBadgeAria}
                />
              </p>
              <p className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                {localize(rankStatus.currentRank.label)} ({progressionXp.toLocaleString()} XP)
              </p>
            </div>
          </button>
        </div>
      </div>
    </header>
  );
}
