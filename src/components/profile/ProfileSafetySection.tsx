import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Bell,
  Eye,
  Flag,
  Lock,
  MessageCircle,
  MessageSquare,
  Shield,
  ShieldAlert,
  UserMinus,
  Users,
  UserX,
} from 'lucide-react';
import { useVibe } from '../../context/VibeContext';
import type {
  CommentPolicy,
  CommunitiesVisibility,
  DmPolicy,
  NotificationPreferences,
  ProfileVisibility,
} from '../../logic/safetyPolicy';
import { getAgeGroup } from '../../logic/vibeRules';
import { SPRING_SNAPPY } from '../ui/MotionPrimitives';

interface PolicyOption<T extends string> {
  value: T;
  label: string;
  lockedForMinor?: boolean;
}

export function ProfileSafetySection() {
  const {
    currentUser,
    state: { profiles: allProfiles },
    safetySettings,
    safetySaving,
    safetyReportsCount,
    updateSafetySettings,
    blockUser,
    unblockUser,
    setReportTarget,
    showToast,
    t,
  } = useVibe();

  const { ageGroup } = getAgeGroup(currentUser.birthDate);
  const isMinor = ageGroup === '15-17';
  const s = t.profile.safety;

  const [selectedBlockId, setSelectedBlockId] = useState<string>('');
  const [selectedReportId, setSelectedReportId] = useState<string>('general');

  const blockedProfiles = useMemo(
    () => allProfiles.filter((p) => currentUser.blockedUserIds.includes(p.id)),
    [allProfiles, currentUser.blockedUserIds]
  );

  const blockableProfiles = useMemo(
    () =>
      allProfiles.filter(
        (p) => p.id !== currentUser.id && !currentUser.blockedUserIds.includes(p.id)
      ),
    [allProfiles, currentUser.id, currentUser.blockedUserIds]
  );

  const reportableProfiles = useMemo(
    () => allProfiles.filter((p) => p.id !== currentUser.id),
    [allProfiles, currentUser.id]
  );

  const profileVisibilityOptions: PolicyOption<ProfileVisibility>[] = [
    { value: 'public', label: s.options.public, lockedForMinor: true },
    { value: 'community_members', label: s.options.community_members },
    { value: 'mutuals_only', label: s.options.mutuals_only },
    { value: 'private', label: s.options.private },
  ];

  const dmPolicyOptions: PolicyOption<DmPolicy>[] = isMinor
    ? [
        { value: 'restricted_minor', label: s.options.restricted_minor },
        { value: 'nobody', label: s.options.nobody },
        { value: 'community_members', label: s.options.community_members, lockedForMinor: true },
        { value: 'mutuals_only', label: s.options.mutuals_only, lockedForMinor: true },
      ]
    : [
        { value: 'community_members', label: s.options.community_members },
        { value: 'mutuals_only', label: s.options.mutuals_only },
        { value: 'nobody', label: s.options.nobody },
      ];

  const commentPolicyOptions: PolicyOption<CommentPolicy>[] = [
    { value: 'everyone', label: s.options.everyone, lockedForMinor: true },
    { value: 'community_members', label: s.options.community_members },
    { value: 'mutuals_only', label: s.options.mutuals_only },
    { value: 'nobody', label: s.options.nobody },
  ];

  const communitiesVisibilityOptions: PolicyOption<CommunitiesVisibility>[] = [
    { value: 'public', label: s.options.public, lockedForMinor: true },
    { value: 'community_members', label: s.options.community_members },
    { value: 'mutuals_only', label: s.options.mutuals_only },
    { value: 'private', label: s.options.private },
  ];

  const handleSavePatch = async (patch: Parameters<typeof updateSafetySettings>[0]) => {
    const res = await updateSafetySettings(patch);
    if (res.ok) {
      showToast(s.savedToast);
    } else if (res.code === 'minor_restriction_violation') {
      showToast(s.minorBlockedToast);
    } else {
      showToast(s.errorToast);
    }
  };

  const handleToggleNotification = (key: keyof NotificationPreferences) => {
    void handleSavePatch({
      notifications: {
        ...safetySettings.notifications,
        [key]: !safetySettings.notifications[key],
      },
    });
  };

  const handleBlockSelected = () => {
    const targetId = selectedBlockId || blockableProfiles[0]?.id;
    if (!targetId) return;
    blockUser(targetId);
    setSelectedBlockId('');
    showToast(s.blockedToast);
  };

  const handleUnblock = (userId: string) => {
    unblockUser(userId);
    showToast(s.unblockedToast);
  };

  const handleOpenReport = () => {
    const chosen = reportableProfiles.find((p) => p.id === selectedReportId);
    if (chosen) {
      setReportTarget({
        targetId: chosen.id,
        targetType: 'user',
        targetAuthorId: chosen.id,
        targetExcerpt: `${chosen.displayName} (@${chosen.username})`,
      });
    } else {
      setReportTarget({
        targetId: `safety_${currentUser.id}`,
        targetType: 'user',
        targetAuthorId: currentUser.id,
        targetExcerpt: s.reportGeneralOption,
      });
    }
  };

  const notificationItems: {
    key: keyof NotificationPreferences;
    label: string;
    desc: string;
  }[] = [
    { key: 'messages', label: s.notifMessagesLabel, desc: s.notifMessagesDesc },
    { key: 'comments', label: s.notifCommentsLabel, desc: s.notifCommentsDesc },
    { key: 'quests', label: s.notifQuestsLabel, desc: s.notifQuestsDesc },
    { key: 'community', label: s.notifCommunityLabel, desc: s.notifCommunityDesc },
  ];

  const renderPolicyGroup = <T extends string>(params: {
    testId: string;
    icon: typeof Eye;
    title: string;
    hint: string;
    currentValue: T;
    options: PolicyOption<T>[];
    onSelect: (value: T) => void;
  }) => {
    const Icon = params.icon;
    return (
      <div
        data-testid={params.testId}
        className="rounded-2xl border-2 border-[#14141F] dark:border-white/20 bg-[#FAF6F0] dark:bg-[#17152B] p-4 space-y-3"
      >
        <div className="flex items-start gap-2.5">
          <span className="w-8 h-8 rounded-xl border-2 border-[#14141F] dark:border-white/20 bg-[#FFFDF9] dark:bg-[#232042] inline-flex items-center justify-center shrink-0">
            <Icon className="w-4 h-4 text-[#6241E8] dark:text-[#B3A1FF]" aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-0.5">
            <h4 className="text-sm font-bold text-[#14141F] dark:text-white leading-snug">
              {params.title}
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {params.hint}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={params.title}>
          {params.options.map((option) => {
            const isLocked = Boolean(isMinor && option.lockedForMinor);
            const isSelected = params.currentValue === option.value;
            return (
              <motion.button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={isLocked || safetySaving}
                whileTap={!isLocked ? { scale: 0.96 } : undefined}
                transition={SPRING_SNAPPY}
                onClick={() => {
                  if (isLocked || isSelected) return;
                  params.onSelect(option.value);
                }}
                data-testid={`${params.testId}-${option.value}`}
                className={`min-h-[44px] max-w-full px-3.5 py-2 rounded-xl border-2 text-xs font-bold text-left inline-flex flex-wrap items-center gap-1.5 transition-[color,background-color,border-color,transform,box-shadow] duration-100 touch-manipulation ${
                  isLocked
                    ? 'border-[#14141F]/25 dark:border-white/15 bg-slate-200/70 dark:bg-white/5 text-slate-500 dark:text-slate-400 cursor-not-allowed opacity-75'
                    : isSelected
                    ? 'border-[#14141F] dark:border-white/40 bg-[#7657F6] text-white shadow-[2px_2px_0_#14141F] dark:shadow-[2px_2px_0_rgba(255,255,255,0.2)] cursor-pointer'
                    : 'border-[#14141F]/30 dark:border-white/20 bg-[#FFFDF9] dark:bg-[#232042] text-[#14141F] dark:text-slate-200 hover:border-[#14141F] dark:hover:border-white/40 cursor-pointer active:scale-95'
                }`}
              >
                {isLocked && <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                <span>{option.label}</span>
                {isLocked && (
                  <span className="text-[10px] font-semibold uppercase tracking-wide opacity-80">
                    ({s.lockedForMinors})
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <section
      data-testid="profile-safety-section"
      className="vibe-card rounded-2xl p-5 sm:p-6 space-y-6"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <span
            className={`w-10 h-10 rounded-xl border-2 border-[#14141F] dark:border-white/25 shadow-[2px_2px_0_#14141F] inline-flex items-center justify-center shrink-0 ${
              isMinor
                ? 'bg-[#DDF7EF] text-[#0D7366] dark:bg-[#0D7366]/30 dark:text-[#20C9B5]'
                : 'bg-[#EFEAFF] text-[#6241E8] dark:bg-[#6241E8]/30 dark:text-[#C5B7FF]'
            }`}
          >
            <Shield className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="space-y-1 min-w-0">
            <h2 className="font-display text-lg font-bold tracking-tight text-[#14141F] dark:text-white">
              {s.sectionTitle}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {s.sectionSubtitle}
            </p>
          </div>
        </div>

        <span
          className={`px-3 py-1.5 rounded-xl border-2 border-[#14141F] dark:border-white/25 text-xs font-extrabold whitespace-nowrap shrink-0 ${
            isMinor
              ? 'bg-[#DDF7EF] text-[#0D7366] dark:bg-[#0D7366]/35 dark:text-[#5EF2DF]'
              : 'bg-[#FFE8DA] text-[#9A3412] dark:bg-[#FF8C42]/20 dark:text-[#FFB37B]'
          }`}
        >
          {isMinor ? s.minorProtectionBadge : s.adultProtectionBadge}
        </span>
      </div>

      {/* Minor Protection Lock Banner (15-17) or Cross-Age Rule Banner (18-30) */}
      {isMinor ? (
        <div
          data-testid="safety-minor-banner"
          className="rounded-2xl border-2 border-[#14141F] dark:border-[#20C9B5]/50 bg-[#DDF7EF] dark:bg-[#0D7366]/25 p-4 shadow-[3px_3px_0_#14141F] dark:shadow-none flex items-start gap-3"
        >
          <ShieldAlert
            className="w-5 h-5 shrink-0 mt-0.5 text-[#0D7366] dark:text-[#5EF2DF]"
            aria-hidden="true"
          />
          <div className="space-y-1 text-xs">
            <p className="font-extrabold text-[#0B4F46] dark:text-[#9CF7EC]">
              {s.minorBannerTitle}
            </p>
            <p className="text-[#115E54] dark:text-slate-200 leading-relaxed">
              {s.minorBannerDesc}
            </p>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border-2 border-[#14141F]/20 dark:border-white/15 bg-[#EFEAFF]/70 dark:bg-[#232042] px-4 py-3 flex items-start gap-2.5 text-xs text-[#2D1F69] dark:text-slate-200">
          <Lock className="w-4 h-4 shrink-0 mt-0.5 text-[#6241E8] dark:text-[#B3A1FF]" aria-hidden="true" />
          <p className="leading-relaxed font-medium">{s.crossAgeRuleNote}</p>
        </div>
      )}

      {/* Privacy & Interactions Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-sm font-extrabold uppercase tracking-wide text-slate-600 dark:text-slate-300">
            {s.privacyGroupTitle}
          </h3>
          {safetySaving && (
            <span className="text-xs font-semibold text-[#6241E8] dark:text-[#B3A1FF]">
              {s.savingLabel}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3.5">
          {renderPolicyGroup({
            testId: 'safety-profile-visibility',
            icon: Eye,
            title: s.profileVisibilityLabel,
            hint: s.profileVisibilityHint,
            currentValue: safetySettings.profileVisibility,
            options: profileVisibilityOptions,
            onSelect: (value) => void handleSavePatch({ profileVisibility: value }),
          })}

          {renderPolicyGroup({
            testId: 'safety-dm-policy',
            icon: MessageCircle,
            title: s.dmPolicyLabel,
            hint: s.dmPolicyHint,
            currentValue: safetySettings.dmPolicy,
            options: dmPolicyOptions,
            onSelect: (value) => void handleSavePatch({ dmPolicy: value }),
          })}

          {renderPolicyGroup({
            testId: 'safety-comment-policy',
            icon: MessageSquare,
            title: s.commentPolicyLabel,
            hint: s.commentPolicyHint,
            currentValue: safetySettings.commentPolicy,
            options: commentPolicyOptions,
            onSelect: (value) => void handleSavePatch({ commentPolicy: value }),
          })}

          {renderPolicyGroup({
            testId: 'safety-communities-visibility',
            icon: Users,
            title: s.communitiesVisibilityLabel,
            hint: s.communitiesVisibilityHint,
            currentValue: safetySettings.communitiesVisibility,
            options: communitiesVisibilityOptions,
            onSelect: (value) => void handleSavePatch({ communitiesVisibility: value }),
          })}
        </div>
      </div>

      {/* Notification Preferences */}
      <div className="rounded-2xl border-2 border-[#14141F] dark:border-white/20 bg-[#FAF6F0] dark:bg-[#17152B] p-4 space-y-3.5">
        <div className="flex items-start gap-2.5">
          <span className="w-8 h-8 rounded-xl border-2 border-[#14141F] dark:border-white/20 bg-[#FFE8DA] dark:bg-[#FF8C42]/20 inline-flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4 text-[#C2410C] dark:text-[#FFB37B]" aria-hidden="true" />
          </span>
          <div className="space-y-0.5">
            <h3 className="text-sm font-bold text-[#14141F] dark:text-white">
              {s.notificationsTitle}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {s.notificationsSubtitle}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-2.5">
          {notificationItems.map((item) => {
            const enabled = safetySettings.notifications[item.key];
            return (
              <div
                key={item.key}
                className="rounded-xl border-2 border-[#14141F]/15 dark:border-white/15 bg-[#FFFDF9] dark:bg-[#232042] px-3.5 py-2.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#14141F] dark:text-white leading-tight">
                    {item.label}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-300 leading-snug mt-0.5">
                    {item.desc}
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={item.label}
                  disabled={safetySaving}
                  data-testid={`safety-notif-${item.key}`}
                  onClick={() => handleToggleNotification(item.key)}
                  className={`relative shrink-0 min-h-[44px] min-w-[52px] inline-flex items-center justify-center cursor-pointer touch-manipulation ${
                    safetySaving ? 'opacity-60' : ''
                  }`}
                >
                  <span
                    className={`w-12 h-7 rounded-full border-2 border-[#14141F] dark:border-white/30 transition-colors duration-150 flex items-center px-0.5 ${
                      enabled
                        ? 'bg-[#20C9B5] justify-end'
                        : 'bg-slate-200 dark:bg-slate-700 justify-start'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-[#FFFDF9] border-2 border-[#14141F] shadow-sm block" />
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Block / Unblock Users + Blocked Users List */}
      <div
        data-testid="safety-blocked-list"
        className="rounded-2xl border-2 border-[#14141F] dark:border-white/20 bg-[#FAF6F0] dark:bg-[#17152B] p-4 space-y-4"
      >
        <div className="flex items-start gap-2.5">
          <span className="w-8 h-8 rounded-xl border-2 border-[#14141F] dark:border-white/20 bg-[#FFE4EC] dark:bg-[#FF6688]/20 inline-flex items-center justify-center shrink-0">
            <UserX className="w-4 h-4 text-[#C81E4B] dark:text-[#FF7A96]" aria-hidden="true" />
          </span>
          <div className="space-y-0.5">
            <h3 className="text-sm font-bold text-[#14141F] dark:text-white">
              {s.blockedSectionTitle} ({blockedProfiles.length})
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {s.blockedSectionSubtitle}
            </p>
          </div>
        </div>

        {/* Block a user control */}
        {blockableProfiles.length > 0 ? (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2.5">
            <div className="flex-1 min-w-0 space-y-1">
              <label
                htmlFor="safety-block-picker"
                className="block text-xs font-bold text-slate-600 dark:text-slate-300"
              >
                {s.blockPickerLabel}
              </label>
              <select
                id="safety-block-picker"
                data-testid="safety-block-select"
                value={selectedBlockId || blockableProfiles[0]?.id || ''}
                onChange={(e) => setSelectedBlockId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-[#FFFDF9] dark:bg-[#232042] text-base sm:text-sm font-medium text-[#14141F] dark:text-white"
              >
                {blockableProfiles.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.displayName} (@{member.username})
                  </option>
                ))}
              </select>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={SPRING_SNAPPY}
              onClick={handleBlockSelected}
              data-testid="safety-block-btn"
              className="min-h-[44px] px-4 py-2 rounded-xl border-2 border-[#14141F] dark:border-white/30 bg-[#FFE4EC] hover:bg-[#FFD0DF] dark:bg-[#C81E4B]/30 dark:hover:bg-[#C81E4B]/45 text-[#9F1239] dark:text-[#FFA3B5] text-xs font-extrabold shadow-[2px_2px_0_#14141F] dark:shadow-none inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer touch-manipulation active:scale-95"
            >
              <UserMinus className="w-4 h-4" aria-hidden="true" />
              <span>{s.blockUserBtn}</span>
            </motion.button>
          </div>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400">{s.noMoreMembersToBlock}</p>
        )}

        {/* Blocked Users List */}
        {blockedProfiles.length === 0 ? (
          <div className="rounded-xl border-2 border-dashed border-[#14141F]/20 dark:border-white/15 bg-[#FFFDF9]/80 dark:bg-[#232042]/60 px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
            {t.profile.noBlockedUsers}
          </div>
        ) : (
          <div className="space-y-2">
            {blockedProfiles.map((bp) => (
              <div
                key={bp.id}
                data-testid={`blocked-user-row-${bp.id}`}
                className="rounded-xl border-2 border-[#14141F]/20 dark:border-white/15 bg-[#FFFDF9] dark:bg-[#232042] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={bp.avatarUrl}
                    alt={bp.displayName}
                    className="w-9 h-9 rounded-xl object-cover border-2 border-[#14141F] dark:border-white/25 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#14141F] dark:text-white truncate">
                      {bp.displayName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      @{bp.username}
                    </p>
                  </div>
                </div>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  transition={SPRING_SNAPPY}
                  onClick={() => handleUnblock(bp.id)}
                  data-testid={`unblock-user-btn-${bp.id}`}
                  className="min-h-[44px] min-w-[44px] px-3.5 rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-[#FAF6F0] hover:bg-[#EFEAFF] dark:bg-[#17152B] dark:hover:bg-[#2A2650] text-xs font-bold cursor-pointer touch-manipulation active:scale-95 shrink-0"
                >
                  {t.profile.unblockUser}
                </motion.button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Report Option */}
      <div className="rounded-2xl border-2 border-[#14141F] dark:border-white/20 bg-[#FFE4EC]/60 dark:bg-[#2A1B2B] p-4 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-[#FFFDF9] dark:bg-[#3A233B] inline-flex items-center justify-center shrink-0">
              <Flag className="w-4 h-4 text-[#C81E4B] dark:text-[#FF7A96]" aria-hidden="true" />
            </span>
            <div className="space-y-0.5 min-w-0">
              <h3 className="text-sm font-bold text-[#14141F] dark:text-white">
                {s.reportSectionTitle}
              </h3>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {s.reportSectionSubtitle}
              </p>
            </div>
          </div>

          {safetyReportsCount > 0 && (
            <span className="px-2.5 py-1 rounded-lg border border-[#14141F]/25 dark:border-white/20 bg-[#FFFDF9] dark:bg-[#232042] text-[11px] font-bold tabular-nums shrink-0">
              {safetyReportsCount} {s.reportsSubmittedLabel}
            </span>
          )}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2.5">
          <div className="flex-1 min-w-0 space-y-1">
            <label
              htmlFor="safety-report-target"
              className="block text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              {s.reportTargetLabel}
            </label>
            <select
              id="safety-report-target"
              value={selectedReportId}
              onChange={(e) => setSelectedReportId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-[#FFFDF9] dark:bg-[#232042] text-base sm:text-sm font-medium text-[#14141F] dark:text-white"
            >
              <option value="general">{s.reportGeneralOption}</option>
              {reportableProfiles.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.displayName} (@{member.username})
                </option>
              ))}
            </select>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={SPRING_SNAPPY}
            onClick={handleOpenReport}
            data-testid="safety-report-trigger"
            className="min-h-[44px] px-4 py-2 rounded-xl border-2 border-[#14141F] dark:border-white/30 bg-[#C9214D] hover:bg-[#B01B42] text-white text-xs font-extrabold shadow-[2px_2px_0_#14141F] dark:shadow-none inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer touch-manipulation active:scale-95"
          >
            <Flag className="w-4 h-4" aria-hidden="true" />
            <span>{s.reportActionBtn}</span>
          </motion.button>
        </div>
      </div>
    </section>
  );
}
