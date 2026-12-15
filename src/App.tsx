import { AnimatePresence, MotionConfig, motion } from 'motion/react';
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
import { useVibe, VibeProvider } from './context/VibeContext';

function AppShell() {
  const { activePillar, authStatus, toastMessage } = useVibe();

  if (authStatus === 'welcome') {
    return (
      <MotionConfig reducedMotion="user">
        <WelcomeAuthScreen />
        <OfflineBanner />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative isolate min-h-[100dvh] bg-[#FAF6F0] text-[#14141F] dark:bg-[#131222] dark:text-[#F4F4FA] pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-12 transition-colors duration-200 overflow-x-clip">
        <TopNav />
        <LeftLiquidDock />

        <div className="pl-0 pr-0 md:pl-[92px]">
          <main className="relative z-10 max-w-[1360px] mx-auto px-4 md:px-6 pt-4 md:pt-6">
          <div
            className={`grid grid-cols-1 gap-3 md:gap-6 items-start ${
              activePillar === 'profile' ? 'lg:grid-cols-[minmax(0,1fr)_320px]' : ''
            }`}
          >
            <div className="min-w-0">
              <PWAInstallPrompt />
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

            {activePillar === 'profile' && (
              <div className="hidden lg:block sticky top-20">
                <RightContextRail />
              </div>
            )}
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
