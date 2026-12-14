import { motion } from 'motion/react';
import { Bell, Globe, LogOut, MessageSquare, Moon, RotateCcw, Shield, Sun } from 'lucide-react';
import { useVibe } from '../../context/VibeContext';
import { formatRelativeTime, getAgeGroup } from '../../logic/vibeRules';
import { SafeImage } from '../ui/SafeImage';
import { SPRING_ORGANIC } from '../ui/MotionPrimitives';
import { PWAInstallCard } from '../pwa/PWAInstallCard';
import { VibeurBadge } from '../ui/VibeurBadge';

export function RightContextRail({ onNavigate }: { onNavigate?: () => void } = {}) {
  const {
    currentUser,
    state: { profiles: allProfiles, notifications },
    authStatus,
    isCloudConnected,
    theme,
    locale,
    t,
    localize,
    toggleTheme,
    toggleLocale,
    switchDemoProfile,
    setActivePillar,
    markNotificationsRead,
    resetDemoData,
    signOutToWelcome,
    rankThresholds,
    centralizedProgression,
  } = useVibe();

  const { rankStatus, xp: progressionXp, vibePoints } = centralizedProgression;
  const { ageGroup: currentAgeGroup } = getAgeGroup(currentUser.birthDate);
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <aside data-testid="right-context-rail" className="space-y-4 min-w-0 w-full">
      {/* Top Right Utility Controls Row (Theme + Language) */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? t.controls.lightMode : t.controls.darkMode}
          className="vibe-btn-brutal min-h-[44px] lg:min-h-[38px] min-w-[44px] px-3 py-1.5 rounded-xl bg-[#14141F] text-white dark:bg-white dark:text-[#14141F] text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer touch-manipulation active:scale-95 transition-transform duration-100"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-3.5 h-3.5 text-[#FFF0A6]" aria-hidden="true" />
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
          className="vibe-btn-brutal min-h-[44px] lg:min-h-[38px] min-w-[44px] px-3 py-1.5 rounded-xl bg-[#14141F] text-white dark:bg-white dark:text-[#14141F] text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer touch-manipulation active:scale-95 transition-transform duration-100"
        >
          <Globe className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="font-mono uppercase">{locale}</span>
        </button>
      </div>

      {/* Active Account & Demo Switcher Card */}
      <section className="vibe-card rounded-2xl p-4 space-y-4 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-xs font-extrabold tracking-wide text-[#14141F] dark:text-slate-200">
            {isCloudConnected ? t.controls.cloudAccount : t.controls.demoAccount}
          </h2>
          {!isCloudConnected && (
            <button
              type="button"
              onClick={resetDemoData}
              title={t.controls.resetDemoTitle}
              aria-label={t.controls.resetDemoTitle}
              className="min-h-[44px] min-w-[44px] lg:min-h-[28px] px-2.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10 inline-flex items-center justify-center gap-1 transition-[color,background-color,border-color,transform] duration-100 cursor-pointer touch-manipulation active:scale-95"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.controls.resetDemo}</span>
            </button>
          )}
        </div>

        <motion.div
          key={currentUser.id}
          initial={{ opacity: 0.75, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={SPRING_ORGANIC}
          className="flex items-center gap-3"
        >
          <SafeImage
            src={currentUser.avatarUrl}
            alt={currentUser.displayName}
            className="w-11 h-11 rounded-full object-cover shrink-0 border-2 border-[#14141F] dark:border-white/30"
          />
          <div className="min-w-0">
            <p className="font-display font-bold text-sm flex items-center gap-1.5 flex-wrap">
              <span className="truncate">{currentUser.displayName}</span>
              <VibeurBadge
                certified={rankStatus.isCertified}
                size="sm"
                ariaLabel={t.sidequest.vibeurBadgeAria}
              />
              <span className="font-sans font-normal text-slate-600 dark:text-slate-400">
                @{currentUser.username}
              </span>
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
              {currentAgeGroup === '15-17' && (
                <Shield
                  className="w-3.5 h-3.5 text-[#0D7366] dark:text-[#57E6B1] shrink-0"
                  aria-hidden="true"
                />
              )}
              <span>
                {currentUser.role === 'admin'
                  ? t.controls.adminTag
                  : currentAgeGroup === '15-17'
                  ? t.controls.minorProtectedTag
                  : t.controls.adultTag}
              </span>
            </p>
          </div>
        </motion.div>

        {/* Official Rank Progress Bar + Persisted Points VIBE Summary */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold gap-2">
            <span className="truncate">{localize(rankStatus.currentRank.label)}</span>
            <span className="font-mono tabular-nums shrink-0">
              {progressionXp.toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-US')} XP
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-[#FAF7F2] dark:bg-[#121024] border border-[#14141F] dark:border-white/20 overflow-hidden">
            <motion.div
              className="h-full origin-left rounded-full bg-gradient-to-r from-[#38BDF8] via-[#6E44FF] to-[#FF4D8D]"
              initial={false}
              animate={{ scaleX: Math.max(0.05, rankStatus.percentToNext / 100) }}
              transition={SPRING_ORGANIC}
            />
          </div>
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#14141F]/15 dark:border-white/15 bg-[#FAF7F2] dark:bg-[#16142A] px-3 py-1.5 text-xs">
            <span className="font-semibold text-slate-600 dark:text-slate-300 truncate">
              {t.sidequest.vibePointsLabel}
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono font-extrabold tabular-nums text-[#14141F] dark:text-white shrink-0">
              <span>{vibePoints.toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-US')}</span>
              <span
                aria-hidden="true"
                className="w-4 h-4 rounded-full bg-[#D4AF37] text-[#14141F] text-[10px] font-extrabold inline-flex items-center justify-center border border-[#14141F]"
              >
                V
              </span>
            </span>
          </div>
        </div>

        {/* Demo Persona Switcher & Quick DM */}
        {!isCloudConnected && (
          <div className="space-y-1.5 pt-1">
            {allProfiles.map((profile) => {
              const selected = profile.id === currentUser.id;
              const { age, ageGroup } = getAgeGroup(profile.birthDate);
              const isSelf = profile.id === currentUser.id;

              return (
                <div
                  key={profile.id}
                  className={`rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2 transition-colors ${
                    selected
                      ? 'bg-[#FAF7F2] dark:bg-[#6E44FF]/25 border border-[#14141F]/25 dark:border-white/20'
                      : 'hover:bg-[#FAF7F2]/80 dark:hover:bg-white/5'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => switchDemoProfile(profile.id)}
                    className="flex-1 min-w-0 min-h-[44px] lg:min-h-0 text-left text-xs flex items-center justify-between gap-2 py-1 cursor-pointer touch-manipulation active:scale-95 transition-transform duration-100"
                  >
                    <span className={`truncate inline-flex items-center gap-1 ${selected ? 'font-bold' : 'font-medium'}`}>
                      <span>{profile.displayName} ({age})</span>
                      <VibeurBadge
                        certified={profile.xp >= rankThresholds.vibeur}
                        size="sm"
                        ariaLabel={t.sidequest.vibeurBadgeAria}
                      />
                    </span>
                    <span
                      className={`font-mono text-[11px] shrink-0 px-2 py-0.5 rounded-md ${
                        selected
                          ? 'bg-white dark:bg-[#141226] border border-[#14141F]/20 font-bold'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {profile.role === 'admin' ? t.controls.roles.admin : ageGroup}
                    </span>
                  </button>

                  {!isSelf && (
                    <button
                      type="button"
                      onClick={() => {
                        setActivePillar('messages');
                        onNavigate?.();
                      }}
                      aria-label={`${t.controls.messageMember} ${profile.displayName}`}
                      title={`${t.controls.messageMember} ${profile.displayName}`}
                      className="min-w-[44px] min-h-[44px] lg:min-w-[28px] lg:min-h-[28px] lg:w-7 lg:h-7 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-[#DCD0FF] hover:text-[#14141F] inline-flex items-center justify-center shrink-0 cursor-pointer touch-manipulation active:scale-95 transition-[color,background-color,border-color,transform] duration-100"
                    >
                      <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="pt-2 border-t border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-slate-600 dark:text-slate-400">
            {isCloudConnected
              ? t.auth.cloudSyncedTag
              : `${authStatus === 'guest' ? `${t.auth.guestModeTag} · ` : ''}${t.brand.demoBanner}`}
          </p>
          <button
            type="button"
            onClick={() => {
              onNavigate?.();
              signOutToWelcome();
            }}
            className="min-h-[44px] lg:min-h-[28px] px-2.5 rounded-lg text-xs font-bold text-[#C81E4B] dark:text-[#FF7A96] hover:bg-[#FF6688]/10 inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-[color,background-color,border-color,transform] duration-100 cursor-pointer touch-manipulation active:scale-95"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.auth.signOutBtn}</span>
          </button>
        </div>
      </section>

      {/* Notifications Card */}
      <section className="vibe-card rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-xs font-extrabold tracking-wide text-[#14141F] dark:text-slate-200 inline-flex items-center gap-1.5">
            <Bell className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {t.controls.notifications}
              {unreadCount > 0 ? ` (${unreadCount})` : ''}
            </span>
          </h2>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markNotificationsRead}
              className="min-h-[44px] min-w-[44px] lg:min-h-[30px] px-3 py-1 rounded-lg border-2 border-[#14141F] dark:border-white/25 bg-white dark:bg-[#141226] text-[11px] font-bold hover:bg-[#FAF7F2] cursor-pointer touch-manipulation active:scale-95 transition-[color,background-color,border-color,transform] duration-100"
            >
              {t.controls.markAllRead}
            </button>
          )}
        </div>

        {notifications.length === 0 ? (
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {t.controls.noNotifications}
          </p>
        ) : (
          <ul className="space-y-2.5">
            {notifications.slice(0, 3).map((notif) => (
              <li
                key={notif.id}
                className={`text-xs leading-relaxed pb-2 border-b last:border-b-0 last:pb-0 border-black/10 dark:border-white/10 ${
                  notif.read
                    ? 'text-slate-500 dark:text-slate-400'
                    : 'text-[#14141F] dark:text-slate-100 font-semibold'
                }`}
              >
                <p>{localize(notif.message)}</p>
                <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                  {formatRelativeTime(notif.createdAt, locale)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <PWAInstallCard />
    </aside>
  );
}
