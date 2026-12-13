import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Globe, LogOut, Moon, ShieldCheck, Sun, Zap } from 'lucide-react';
import { useVibe } from '../../context/VibeContext';
import { useCanHover } from '../../hooks/useCanHover';
import { ProfileCustomizationDraft } from '../../logic/profileCustomization';
import type { ProfileSectionTab } from '../../logic/profileSections';
import { getAgeGroup, getRankFromXP } from '../../logic/vibeRules';
import { PWAInstallCard } from '../pwa/PWAInstallCard';
import { SPRING_SNAPPY } from '../ui/MotionPrimitives';
import { ProfileCustomizeModal } from './ProfileCustomizeModal';
import { ProfileIdentityCard } from './ProfileIdentityCard';
import { ProfileProgressionSection } from './ProfileProgressionSection';
import { ProfileSafetySection } from './ProfileSafetySection';
import { ProfileTabsSection } from './ProfileTabsSection';

export function ProfileView() {
  const {
    currentUser,
    state: { profiles: allProfiles, interests },
    completedQuestsCount,
    theme,
    locale,
    t,
    localize,
    toggleInterest,
    toggleTheme,
    toggleLocale,
    switchDemoProfile,
    setActivePillar,
    pendingReportsCount,
    signOutToWelcome,
    grantDemoXp,
    isCloudConnected,
    rankThresholds,
  } = useVibe();

  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ProfileSectionTab>('publications');

  const rankStatus = getRankFromXP(currentUser.xp, rankThresholds);
  const canHover = useCanHover();
  const { age: currentAge } = getAgeGroup(currentUser.birthDate);

  const effectiveLocation =
    currentUser.locationLabel !== undefined ? currentUser.locationLabel : currentUser.city;

  const effectiveInterestTags = useMemo(() => {
    if (currentUser.interestTags !== undefined) {
      return currentUser.interestTags;
    }
    return currentUser.interests
      .map((id) => interests.find((item) => item.id === id))
      .filter((item): item is (typeof interests)[number] => Boolean(item))
      .map((item) => localize(item.label));
  }, [currentUser.interestTags, currentUser.interests, interests, localize]);

  const initialDraft: ProfileCustomizationDraft = useMemo(
    () => ({
      username: currentUser.username,
      displayName: currentUser.displayName,
      bio: localize(currentUser.bio),
      avatarUrl: currentUser.avatarUrl,
      bannerUrl: currentUser.bannerUrl ?? '',
      bannerPreset: currentUser.bannerPreset ?? 'peach-fizz',
      locationLabel: effectiveLocation,
      interestTags: effectiveInterestTags,
    }),
    [
      currentUser.username,
      currentUser.displayName,
      currentUser.bio,
      currentUser.avatarUrl,
      currentUser.bannerUrl,
      currentUser.bannerPreset,
      effectiveLocation,
      effectiveInterestTags,
      localize,
    ]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight">
            {t.profile.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">{t.profile.subtitle}</p>
        </div>

        <motion.button
          type="button"
          whileHover={canHover ? { y: -1 } : undefined}
          whileTap={{ scale: 0.96 }}
          transition={SPRING_SNAPPY}
          onClick={signOutToWelcome}
          className="min-h-[44px] min-w-[44px] px-4 py-2 rounded-xl border border-[#FF6688]/30 bg-[#FF6688]/10 hover:bg-[#FF6688]/18 text-xs sm:text-sm font-semibold text-[#C81E4B] dark:text-[#FF7A96] inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-[color,background-color,border-color,transform] duration-100 cursor-pointer touch-manipulation active:scale-95"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          <span>{t.auth.signOutBtn}</span>
        </motion.button>
      </div>

      {/* Mobile Quick Controls (since RightContextRail is hidden below lg) */}
      <section className="lg:hidden vibe-card rounded-2xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={SPRING_SNAPPY}
            onClick={toggleTheme}
            className="min-h-[44px] min-w-[44px] flex-1 px-3 rounded-xl border border-black/10 dark:border-white/10 bg-[#F6F6FB] dark:bg-[#17152B] text-xs font-medium inline-flex items-center justify-center gap-2 cursor-pointer touch-manipulation active:scale-95 transition-transform duration-100"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-[#20C9B5]" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4 text-[#6241E8]" aria-hidden="true" />
            )}
            <span>{theme === 'dark' ? t.controls.lightMode : t.controls.darkMode}</span>
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={SPRING_SNAPPY}
            onClick={toggleLocale}
            className="min-h-[44px] min-w-[44px] px-4 rounded-xl border border-black/10 dark:border-white/10 bg-[#F6F6FB] dark:bg-[#17152B] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation active:scale-95 transition-transform duration-100"
          >
            <Globe className="w-4 h-4" aria-hidden="true" />
            <span className="font-mono uppercase">{locale}</span>
          </motion.button>
        </div>

        {!isCloudConnected && (
          <div className="flex flex-wrap gap-1.5">
            {allProfiles.map((p) => {
              const { age } = getAgeGroup(p.birthDate);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => switchDemoProfile(p.id)}
                  className={`min-h-[44px] min-w-[44px] px-3 rounded-lg text-xs font-medium cursor-pointer transition-[color,background-color,border-color,transform] duration-100 touch-manipulation active:scale-95 ${
                    p.id === currentUser.id
                      ? 'bg-[#7657F6] text-white'
                      : 'bg-[#F6F6FB] dark:bg-[#17152B] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {p.displayName} ({age})
                </button>
              );
            })}
          </div>
        )}

        {(currentUser.role === 'admin' || currentUser.role === 'moderator') && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={SPRING_SNAPPY}
            onClick={() => setActivePillar('admin')}
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-black/10 dark:border-white/10 bg-[#F6F6FB] dark:bg-[#17152B] text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer touch-manipulation active:scale-95 transition-transform duration-100"
          >
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#C81E5A] dark:text-[#FF7A96]" aria-hidden="true" />
              <span>{t.profile.openAdminPanel}</span>
            </span>
            {pendingReportsCount > 0 && (
              <span className="font-mono text-xs tabular-nums text-[#C81E4B] dark:text-[#FF8C42]">
                ({pendingReportsCount})
              </span>
            )}
          </motion.button>
        )}

        <button
          type="button"
          onClick={() => grantDemoXp(1000)}
          className="w-full min-h-[44px] px-3 py-1.5 rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-gradient-to-r from-[#FF3E8A]/15 via-[#FF6B5A]/15 to-[#FF962E]/20 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation active:scale-95 transition-transform duration-100"
        >
          <Zap className="w-3.5 h-3.5 text-[#FF4D8D]" aria-hidden="true" />
          <span>{t.controls.demoAddXp}</span>
        </button>
      </section>

      <div className="lg:hidden">
        <PWAInstallCard />
      </div>

      {/* Identity Card with Customizable Banner, Avatar, Broad Location & Colorful Interest Tags */}
      <ProfileIdentityCard
        displayName={currentUser.displayName}
        username={currentUser.username}
        bio={localize(currentUser.bio)}
        avatarUrl={currentUser.avatarUrl}
        bannerUrl={currentUser.bannerUrl}
        bannerPreset={currentUser.bannerPreset ?? 'peach-fizz'}
        locationLabel={effectiveLocation}
        interestTags={effectiveInterestTags}
        age={currentAge}
        yearsOldLabel={t.common.yearsOld}
        rankLabel={localize(rankStatus.currentRank.label)}
        isCertified={rankStatus.isCertified}
        vibeurCertifiedLabel={t.sidequest.vibeurCertifiedBadge}
        vibeurBadgeAria={t.sidequest.vibeurBadgeAria}
        editButtonLabel={t.profile.editProfileBtn}
        onEditClick={() => setCustomizeOpen(true)}
        canHover={canHover}
        footer={
          <div className="relative grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 pt-4 border-t-2 border-[#14141F]/10 dark:border-white/10">
            <div className="flex sm:block items-center justify-between">
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                {t.profile.statsXp}
              </span>
              <span className="font-display text-xl font-bold tabular-nums">{currentUser.xp}</span>
            </div>
            <div className="flex sm:block items-center justify-between">
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                {t.profile.statsQuests}
              </span>
              <span className="font-display text-xl font-bold tabular-nums">
                {completedQuestsCount}
              </span>
            </div>
            <div className="flex sm:block items-center justify-between">
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                {t.profile.statsCommunities}
              </span>
              <span className="font-display text-xl font-bold tabular-nums">
                {currentUser.joinedCommunityIds.length}
              </span>
            </div>
          </div>
        }
      />

      {/* Level Progress Bar & Exact XP Needed for Next Level */}
      <ProfileProgressionSection section="level" />

      {/* Internal Profile Navigation: Publications, Activités, Badges, Communautés */}
      <ProfileTabsSection activeTab={activeTab} onTabChange={setActiveTab} />

      {/* Server-Enforced Safety, Minor Protection, Notifications, Blocks & Reporting */}
      <ProfileSafetySection />

      {/* Interests Picker */}
      <section className="vibe-card rounded-2xl p-5 space-y-3">
        <div className="space-y-0.5">
          <h2 className="font-display text-base font-semibold">{t.profile.interestsTitle}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.profile.interestsHint}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-2.5 pt-1">
          {interests.map((interest) => {
            const active = currentUser.interests.includes(interest.id);
            return (
              <motion.button
                key={interest.id}
                type="button"
                aria-pressed={active}
                whileTap={{ scale: 0.96 }}
                transition={SPRING_SNAPPY}
                onClick={() => toggleInterest(interest.id)}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 transition-[color,background-color,border-color,transform] duration-100 cursor-pointer touch-manipulation active:scale-95 ${
                  active
                    ? 'border-[#7657F6] bg-[#7657F6]/12 text-[#6241E8] dark:border-[#20C9B5] dark:bg-[#20C9B5]/15 dark:text-[#20C9B5]'
                    : 'border-black/10 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-[#7657F6]/40'
                }`}
              >
                <span className="truncate">{localize(interest.label)}</span>
                {active && (
                  <motion.span
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={SPRING_SNAPPY}
                    className="shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  </motion.span>
                )}
              </motion.button>
            );
          })}
        </div>
      </section>

      <ProfileCustomizeModal
        open={customizeOpen}
        onClose={() => setCustomizeOpen(false)}
        initialDraft={initialDraft}
        age={currentAge}
        rankLabel={localize(rankStatus.currentRank.label)}
        isCertified={rankStatus.isCertified}
      />
    </div>
  );
}
