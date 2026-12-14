import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { User, X } from 'lucide-react';
import { useVibe } from '../../context/VibeContext';
import { useDialogAccessibility } from '../../hooks/useDialogAccessibility';
import { RightContextRail } from '../layout/RightContextRail';
import { EASE_SMOOTH, SPRING_SHEET, SPRING_SNAPPY } from '../ui/MotionPrimitives';

export function MobileContextDrawer() {
  const {
    contextDrawerOpen,
    closeContextDrawer,
    currentUser,
    setActivePillar,
    t,
  } = useVibe();

  const sheetRef = useRef<HTMLDivElement>(null);

  useDialogAccessibility({
    isOpen: contextDrawerOpen,
    onClose: closeContextDrawer,
    containerRef: sheetRef,
  });

  const handleOpenProfile = () => {
    setActivePillar('profile');
    closeContextDrawer();
  };

  const drawerContent = (
    <AnimatePresence>
      {contextDrawerOpen && (
        <motion.div
          ref={sheetRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby="mobile-context-drawer-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: EASE_SMOOTH }}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeContextDrawer();
          }}
          className="lg:hidden fixed inset-0 z-[70] flex items-end justify-center bg-black/60 backdrop-blur-sm"
        >
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={SPRING_SHEET}
            className="w-full max-w-lg max-h-[85dvh] rounded-t-3xl bg-[#FAF7F2] dark:bg-[#16142A] border-t-2 border-x-2 border-[#14141F] dark:border-white/15 shadow-lg flex flex-col overflow-hidden"
          >
            {/* Bottom Sheet Drag Handle + Header */}
            <div className="pt-2.5 pb-3 px-4 border-b-2 border-[#14141F] dark:border-white/15 bg-white dark:bg-[#1C1A32] space-y-2.5 shrink-0">
              <div
                aria-hidden="true"
                className="w-10 h-1.5 rounded-full bg-[#14141F]/20 dark:bg-white/25 mx-auto"
              />
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="mobile-context-drawer-title"
                  className="font-display text-sm font-extrabold tracking-tight text-[#14141F] dark:text-white truncate"
                >
                  {currentUser.displayName}{' '}
                  <span className="font-sans font-normal text-xs text-slate-500 dark:text-slate-400">
                    @{currentUser.username}
                  </span>
                </h2>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleOpenProfile}
                    className="vibe-btn-brutal min-h-[44px] min-w-[44px] px-3 py-1.5 rounded-xl bg-[#DCD0FF] text-[#14141F] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation active:scale-95 transition-transform duration-100"
                  >
                    <User className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.nav.profile}</span>
                  </button>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    transition={SPRING_SNAPPY}
                    onClick={closeContextDrawer}
                    aria-label={t.pwa.close}
                    className="min-h-[44px] min-w-[44px] rounded-xl border-2 border-[#14141F]/20 dark:border-white/15 inline-flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0 touch-manipulation active:scale-95 transition-transform duration-100"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </motion.button>
                </div>
              </div>
            </div>

            {/* Scrollable Account, Demo Switcher, Notifications & PWA Content */}
            <div className="flex-1 overflow-y-auto px-3.5 sm:px-4 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
              <div className="pr-1">
                <RightContextRail onNavigate={closeContextDrawer} />
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return typeof document !== 'undefined'
    ? createPortal(drawerContent, document.body)
    : drawerContent;
}
