import { useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Bell, ChevronDown, ChevronUp, SlidersHorizontal } from 'lucide-react';
import { AdminView } from './components/admin/AdminView';
import { WelcomeAuthScreen } from './components/auth/WelcomeAuthScreen';
import { LeftLiquidDock } from './components/layout/LeftLiquidDock';
import { RightContextRail } from './components/layout/RightContextRail';
import { TopNav } from './components/layout/TopNav';
import { CreateModal } from './components/modals/CreateModal';
import { MobileContextDrawer } from './components/modals/MobileContextDrawer';
import { ReportModal } from './components/modals/ReportModal';
import { VibeurCelebrationModal } from './components/modals/VibeurCelebrationModal';
import { DiscoverView } from './components/pillars/DiscoverView';
import { MessagesView } from './components/pillars/MessagesView';
import { SidequestView } from './components/pillars/SidequestView';
import { UnfilteredView } from './components/pillars/UnfilteredView';
import { VibeFeedView } from './components/pillars/VibeFeedView';
import { ProfileView } from './components/profile/ProfileView';
import { OfflineBanner } from './components/pwa/OfflineBanner';
import { PWAInstallPrompt } from './components/pwa/PWAInstallPrompt';
import { AnimatedPillarView, SPRING_SNAPPY } from './components/ui/MotionPrimitives';
import { SafeImage } from './components/ui/SafeImage';
import { useVibe, VibeProvider } from './context/VibeContext';

function AppShell() {
  const {
    activePillar,
    authStatus,
    toastMessage,
    currentUser,
    state: { notifications },
    centralizedProgression,
    t,
    locale,
    localize,
  } = useVibe();
  const [mobileRailExpanded, setMobileRailExpanded] = useState(false);

  if (authStatus === 'welcome') {
    return (
      <MotionConfig reducedMotion="user">
        <WelcomeAuthScreen />
        <OfflineBanner />
      </MotionConfig>
    );
  }

  const unreadCount = notifications.filter((n) => !n.read).length;
  const numLocale = locale === 'fr' ? 'fr-FR' : 'en-US';

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative isolate min-h-[100dvh] bg-[#FAF6F0] text-[#14141F] dark:bg-[#131222] dark:text-[#F4F4FA] pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-12 transition-colors duration-200 overflow-x-clip">
        <TopNav />
        <LeftLiquidDock />

        <div className="pl-0 pr-0 md:pl-[92px]">
          <main className="relative z-10 max-w-[1360px] mx-auto px-3 sm:px-4 md:px-6 pt-4 md:pt-6">
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px] xl:grid-cols-[minmax(0,1fr)_320px] gap-4 md:gap-6 items-start">
            <div className="min-w-0 space-y-4">
              <PWAInstallPrompt />

              {/* Accessible Inline Side Panel Section on Mobile & Tablet (< 1024px) */}
              <section
                aria-label={t.controls.sidePanelLabel}
                data-testid="mobile-accessible-side-panel"
                className="lg:hidden space-y-3"
              >
                <div className="vibe-card rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <SafeImage
                      src={currentUser.avatarUrl}
                      alt={currentUser.displayName}
                      className="w-9 h-9 rounded-full object-cover border-2 border-[#14141F] dark:border-white/25 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-display text-xs sm:text-sm font-extrabold truncate text-[#14141F] dark:text-white">
                        {currentUser.displayName} ·{' '}
                        <span className="font-mono">
                          {centralizedProgression.xp.toLocaleString(numLocale)} XP
                        </span>
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate flex items-center gap-1.5">
                        <span>{localize(centralizedProgression.rankStatus.currentRank.label)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <Bell className="w-3 h-3 text-[#6E44FF] dark:text-[#57E6B1]" aria-hidden="true" />
                          <span>
                            {t.controls.notifications} ({unreadCount})
                          </span>
                        </span>
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    aria-expanded={mobileRailExpanded}
                    aria-controls="mobile-inline-side-panel-content"
                    data-testid="toggle-inline-side-panel"
                    onClick={() => setMobileRailExpanded((prev) => !prev)}
                    className="vibe-btn-brutal min-h-[44px] min-w-[44px] px-3 py-1.5 rounded-xl bg-[#EFEAFF] dark:bg-[#262048] text-[#14141F] dark:text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer touch-manipulation active:scale-95 transition-transform duration-100"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#6E44FF] dark:text-[#57E6B1]" aria-hidden="true" />
                    <span className="hidden xs:inline sm:inline">{t.controls.sidePanelShort}</span>
                    {mobileRailExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>

                {mobileRailExpanded && (
                  <div
                    id="mobile-inline-side-panel-content"
                    data-testid="mobile-inline-side-panel-content"
                    className="pr-1 pb-1"
                  >
                    <RightContextRail onNavigate={() => setMobileRailExpanded(false)} />
                  </div>
                )}
              </section>

              <div className="min-w-0">
              {activePillar === 'sidequest' && (
                <AnimatedPillarView key="sidequest">
                  <SidequestView />
                </AnimatedPillarView>
              )}
              {activePillar === 'vibe' && (
                <AnimatedPillarView key="vibe">
                  <VibeFeedView />
                </AnimatedPillarView>
              )}
              {activePillar === 'discover' && (
                <AnimatedPillarView key="discover">
                  <DiscoverView />
                </AnimatedPillarView>
              )}
              {activePillar === 'messages' && (
                <AnimatedPillarView key="messages">
                  <MessagesView />
                </AnimatedPillarView>
              )}
              {activePillar === 'unfiltered' && (
                <AnimatedPillarView key="unfiltered">
                  <UnfilteredView />
                </AnimatedPillarView>
              )}
              {activePillar === 'profile' && (
                <AnimatedPillarView key="profile">
                  <ProfileView />
                </AnimatedPillarView>
              )}
              {activePillar === 'admin' && (
                <AnimatedPillarView key="admin">
                  <AdminView />
                </AnimatedPillarView>
              )}
              </div>
            </div>

            <div className="hidden lg:block sticky top-20 min-w-0 pr-1 pb-1">
              <RightContextRail />
            </div>
          </div>
          </main>
        </div>

        <div id="vibe-mobile-chat-root" />

        <CreateModal />
        <ReportModal />
        <VibeurCelebrationModal />
        <MobileContextDrawer />

        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className={
            toastMessage
              ? 'fixed bottom-[calc(6rem+env(safe-area-inset-bottom))] md:bottom-6 right-4 md:right-6 z-50 pointer-events-none'
              : 'sr-only'
          }
        >
          <AnimatePresence>
            {toastMessage && (
              <motion.div
                key={toastMessage}
                initial={{ opacity: 0, y: 14, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.96 }}
                transition={SPRING_SNAPPY}
                className="rounded-xl bg-[#17152B] dark:bg-white text-white dark:text-[#17152B] px-4 py-3 text-xs font-medium shadow-xl border border-white/10"
              >
                {toastMessage}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <OfflineBanner />
      </div>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <VibeProvider>
      <AppShell />
    </VibeProvider>
  );
}
