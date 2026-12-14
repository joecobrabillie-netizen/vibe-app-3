import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  CheckCircle2,
  Crown,
  Lock,
  MessageSquare,
  Send,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import { useVibe } from '../../context/VibeContext';
import {
  canValidateCollectiveTeam,
  COLLECTIVE_CADENCE_META,
  computeCollectiveProgress,
  type CollectiveProofType,
  type CollectiveTeamSummary,
} from '../../logic/collectiveQuests';
import { isQuestExpired } from '../../logic/sidequests';
import { sanitizeUserText } from '../../logic/vibeRules';
import type { Quest } from '../../types/vibe';
import { SafeImage } from '../ui/SafeImage';
import { SPRING_ORGANIC, SPRING_SNAPPY } from '../ui/MotionPrimitives';

interface CollectiveTeamPanelProps {
  quest: Quest;
  team: CollectiveTeamSummary;
  onValidated?: (questId: string, xpAmount: number) => void;
}

export function CollectiveTeamPanel({
  quest,
  team,
  onValidated,
}: CollectiveTeamPanelProps) {
  const {
    currentUser,
    firebaseUser,
    isCloudConnected,
    authStatus,
    state: { communities },
    communityDirectory,
    locale,
    t,
    localize,
    joinCollectiveTeam,
    inviteCollectiveMembers,
    submitCollectiveContribution,
    postCollectiveMessage,
    validateCollectiveQuest,
  } = useVibe();

  const [proofType, setProofType] = useState<CollectiveProofType>('milestone_log');
  const [proofSummary, setProofSummary] = useState('');
  const [stepsDelta, setStepsDelta] = useState<number>(1);
  const [contribError, setContribError] = useState<string | null>(null);
  const [selectedInviteUid, setSelectedInviteUid] = useState('');
  const [messageBody, setMessageBody] = useState('');
  const [messageError, setMessageError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<
    'join' | 'invite' | 'contribute' | 'message' | 'validate' | null
  >(null);

  const effectiveViewerUid =
    authStatus === 'guest'
      ? null
      : isCloudConnected && firebaseUser
        ? firebaseUser.uid
        : `demo:${currentUser.id}`;

  const expired = isQuestExpired(quest.expiresAt);
  const progress = computeCollectiveProgress({
    collectiveSteps: team.collectiveSteps,
    targetSteps: team.targetSteps,
    status: team.status,
    rewardDistributed: team.rewardDistributed,
  });

  const isTeamMember = Boolean(
    effectiveViewerUid && team.members.some((m) => m.uid === effectiveViewerUid)
  );

  const validationCheck = canValidateCollectiveTeam({
    viewerUid: effectiveViewerUid,
    team,
    expiresAt: quest.expiresAt,
  });

  const community = useMemo(
    () => communities.find((c) => c.id === (team.communityId ?? quest.communityId)),
    [communities, team.communityId, quest.communityId]
  );

  const cadenceKey = quest.collectiveCadence ?? 'weekly';
  const cadenceMeta = COLLECTIVE_CADENCE_META[cadenceKey];

  const memberUidSet = useMemo(() => new Set(team.members.map((m) => m.uid)), [team.members]);
  const pendingInviteUidSet = useMemo(
    () =>
      new Set(
        team.invites.filter((inv) => inv.status === 'pending').map((inv) => inv.inviteeUid)
      ),
    [team.invites]
  );

  const inviteCandidates = useMemo(() => {
    return communityDirectory.filter(
      (cand) => !memberUidSet.has(cand.uid) && !pendingInviteUidSet.has(cand.uid)
    );
  }, [communityDirectory, memberUidSet, pendingInviteUidSet]);

  const effectiveInviteSelection =
    inviteCandidates.find((c) => c.profileId === selectedInviteUid || c.uid === selectedInviteUid)
      ?.profileId ??
    inviteCandidates[0]?.profileId ??
    '';

  const handleJoinTeam = async () => {
    if (busyAction || expired || team.rewardDistributed) return;
    setBusyAction('join');
    try {
      await joinCollectiveTeam(quest.id);
    } finally {
      setBusyAction(null);
    }
  };

  const handleInviteMember = async () => {
    if (busyAction || !effectiveInviteSelection) return;
    setBusyAction('invite');
    try {
      const res = await inviteCollectiveMembers(quest.id, [effectiveInviteSelection]);
      if (res.ok) {
        setSelectedInviteUid('');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleSubmitContribution = async (e: React.FormEvent) => {
    e.preventDefault();
    setContribError(null);
    const trimmed = proofSummary.trim();
    if (trimmed.length < 8) {
      setContribError(t.validation.contributionSummaryShort);
      return;
    }
    if (!sanitizeUserText(trimmed).safe) {
      setContribError(t.validation.unsafeContactInfo);
      return;
    }
    if (busyAction) return;
    setBusyAction('contribute');
    try {
      const res = await submitCollectiveContribution({
        questId: quest.id,
        proofType,
        proofSummary: trimmed,
        stepsDelta,
      });
      if (!res.ok) {
        if (res.errorKey === 'unsafeContactInfo') {
          setContribError(t.validation.unsafeContactInfo);
        } else if (res.errorKey === 'contributionSummaryShort') {
          setContribError(t.validation.contributionSummaryShort);
        } else if (res.errorKey === 'rewards_already_distributed') {
          setContribError(t.sidequest.collective.rewardsAlreadyLocked);
        } else {
          setContribError(t.validation.requiredText);
        }
        return;
      }
      setProofSummary('');
      setStepsDelta(1);
    } finally {
      setBusyAction(null);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessageError(null);
    const trimmed = messageBody.trim();
    if (trimmed.length < 2) {
      setMessageError(t.validation.missionMessageShort);
      return;
    }
    if (!sanitizeUserText(trimmed).safe) {
      setMessageError(t.validation.unsafeContactInfo);
      return;
    }
    if (busyAction) return;
    setBusyAction('message');
    try {
      const res = await postCollectiveMessage(quest.id, trimmed);
      if (!res.ok) {
        if (res.errorKey === 'unsafeContactInfo') {
          setMessageError(t.validation.unsafeContactInfo);
        } else {
          setMessageError(t.validation.missionMessageShort);
        }
        return;
      }
      setMessageBody('');
    } finally {
      setBusyAction(null);
    }
  };

  const handleValidateMission = async () => {
    if (busyAction || !validationCheck.canValidate) return;
    setBusyAction('validate');
    try {
      const res = await validateCollectiveQuest(quest.id);
      if (res.ok) {
        onValidated?.(quest.id, quest.xpReward);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const pendingInvitesList = team.invites.filter((i) => i.status === 'pending');

  return (
    <div className="space-y-5">
      {/* Collective Team Banner & Aggregate Progress */}
      <section className="rounded-2xl border-2 border-[#14141F] dark:border-white/20 bg-[#FAF7F2] dark:bg-[#151328] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`px-3 py-1 rounded-full border-2 text-xs font-extrabold shadow-[2px_2px_0_#14141F] ${cadenceMeta.pillClass}`}
            >
              {t.sidequest.collective.cadences[cadenceKey]}
            </span>

            <span className="px-3 py-1 rounded-full border-2 border-[#14141F] bg-white dark:bg-[#201D3A] text-xs font-extrabold text-[#14141F] dark:text-white inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#6E44FF] dark:text-[#57E6B1]" aria-hidden="true" />
              <span>
                {t.sidequest.collective.teamNameLabel}: {team.teamName}
              </span>
            </span>

            {community && (
              <span className="px-2.5 py-1 rounded-full border border-[#14141F]/25 dark:border-white/20 bg-[#EEF8F2] dark:bg-[#192826] text-[11px] font-bold text-[#0D7366] dark:text-[#57E6B1]">
                {localize(community.name)}
              </span>
            )}
          </div>

          {!isTeamMember && !team.rewardDistributed && !expired && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={SPRING_SNAPPY}
              disabled={busyAction !== null}
              onClick={() => void handleJoinTeam()}
              className="vibe-btn-brutal min-h-[44px] px-4 py-2 rounded-xl bg-[#6E44FF] hover:bg-[#5b33e8] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer touch-manipulation disabled:opacity-60"
            >
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              <span>{t.sidequest.collective.joinTeam}</span>
            </motion.button>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs font-bold">
            <span className="text-slate-700 dark:text-slate-200 uppercase tracking-wider">
              {t.sidequest.collective.collectiveProgressLabel}
            </span>
            <span className="font-mono tabular-nums px-2.5 py-0.5 rounded-full border border-[#14141F]/25 dark:border-white/20 bg-white dark:bg-[#201D3A]">
              {progress.current} / {progress.target} {t.sidequest.stepsUnit} · {progress.percent}%
            </span>
          </div>

          <div
            role="progressbar"
            aria-label={t.sidequest.collective.collectiveProgressLabel}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress.percent}
            className="h-4 w-full rounded-full bg-white dark:bg-[#121024] border-2 border-[#14141F] dark:border-white/20 overflow-hidden"
          >
            <motion.div
              className={`h-full origin-left rounded-full ${
                team.rewardDistributed
                  ? 'bg-[#57E6B1]'
                  : expired
                    ? 'bg-[#DF5763]'
                    : 'bg-gradient-to-r from-[#38BDF8] via-[#6E44FF] to-[#D946EF]'
              }`}
              initial={false}
              animate={{
                scaleX:
                  progress.percent === 0 ? 0.02 : Math.min(1, progress.percent / 100),
              }}
              transition={SPRING_ORGANIC}
            />
          </div>
        </div>
      </section>

      {/* Two-Column Team Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        {/* Left: Team Roster, Community Invites, Verified Contributions Log */}
        <div className="space-y-4">
          {/* Team Roster */}
          <section className="rounded-2xl border-2 border-[#14141F] dark:border-white/20 bg-white dark:bg-[#19162E] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-extrabold flex items-center gap-2">
                <Users className="w-4 h-4 text-[#6E44FF] dark:text-[#57E6B1]" aria-hidden="true" />
                <span>{t.sidequest.collective.participantsTitle}</span>
              </h3>
              <span className="px-2.5 py-0.5 rounded-full border border-[#14141F]/20 dark:border-white/20 bg-[#FAF7F2] dark:bg-[#151328] font-mono text-xs font-extrabold tabular-nums">
                {team.members.length}
              </span>
            </div>

            <ul className="space-y-2">
              {team.members.map((member) => (
                <li
                  key={member.uid}
                  className="rounded-xl border border-[#14141F]/15 dark:border-white/15 bg-[#FAF7F2] dark:bg-[#151328] p-2.5 flex items-center justify-between gap-2.5 flex-wrap"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <SafeImage
                      src={member.avatarUrl}
                      alt={member.displayName}
                      className="w-9 h-9 rounded-full object-cover border-2 border-[#14141F] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-display text-sm font-bold truncate">
                          {member.displayName}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold inline-flex items-center gap-1 ${
                            member.role === 'leader'
                              ? 'border-[#14141F] bg-[#FFF0A6] text-[#14141F]'
                              : 'border-[#14141F]/20 bg-white dark:bg-[#201D3A] text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {member.role === 'leader' && (
                            <Crown className="w-2.5 h-2.5" aria-hidden="true" />
                          )}
                          <span>
                            {member.role === 'leader'
                              ? t.sidequest.collective.captainRole
                              : t.sidequest.collective.memberRole}
                          </span>
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        @{member.username} · {member.contributionsCount}{' '}
                        {t.sidequest.collective.contributionsCountSuffix} ({member.stepsContributed}{' '}
                        {t.sidequest.stepsUnit})
                      </p>
                    </div>
                  </div>

                  {member.rewardedAt ? (
                    <span className="px-2 py-0.5 rounded-full border border-[#0D7366] bg-[#57E6B1] text-[#14141F] text-[10px] font-extrabold">
                      +{quest.xpReward} XP · {t.sidequest.collective.rewardedBadge}
                    </span>
                  ) : member.eligibleForReward ? (
                    <span className="px-2 py-0.5 rounded-full border border-[#0D7366]/40 bg-[#EEF8F2] dark:bg-[#192826] text-[#0D7366] dark:text-[#57E6B1] text-[10px] font-extrabold">
                      {t.sidequest.collective.eligibleBadge}
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full border border-slate-300 dark:border-white/15 bg-white dark:bg-[#201D3A] text-slate-500 dark:text-slate-400 text-[10px] font-bold">
                      {t.sidequest.collective.needsContributionBadge}
                    </span>
                  )}
                </li>
              ))}
            </ul>

            {/* Invite Community Members */}
            {isTeamMember && !team.rewardDistributed && !expired && (
              <div className="pt-3 border-t border-[#14141F]/10 dark:border-white/10 space-y-2.5">
                <p className="text-xs font-extrabold flex items-center gap-1.5">
                  <UserPlus className="w-3.5 h-3.5 text-[#6E44FF] dark:text-[#57E6B1]" aria-hidden="true" />
                  <span>{t.sidequest.collective.inviteSectionTitle}</span>
                </p>

                {inviteCandidates.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t.sidequest.collective.noEligibleCandidates}
                  </p>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={t.sidequest.collective.inviteSectionTitle}
                      value={effectiveInviteSelection}
                      onChange={(e) => setSelectedInviteUid(e.target.value)}
                      className="flex-1 min-w-[160px] min-h-[44px] px-3 rounded-xl border-2 border-[#14141F]/15 dark:border-white/20 bg-[#FAF7F2] dark:bg-[#151328] text-base sm:text-sm font-medium"
                    >
                      {inviteCandidates.map((cand) => (
                        <option key={cand.uid} value={cand.profileId}>
                          {cand.displayName} (@{cand.username})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={busyAction !== null || !effectiveInviteSelection}
                      onClick={() => void handleInviteMember()}
                      className="vibe-btn-brutal min-h-[44px] px-3.5 py-2 rounded-xl bg-[#DCD0FF] hover:bg-[#cbb8ff] text-[#14141F] text-xs font-extrabold cursor-pointer touch-manipulation disabled:opacity-50"
                    >
                      {t.sidequest.collective.inviteButton}
                    </button>
                  </div>
                )}

                {pendingInvitesList.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {pendingInvitesList.map((inv) => (
                      <span
                        key={inv.id}
                        className="px-2.5 py-0.5 rounded-full border border-[#14141F]/25 bg-[#FFF0A6] text-[#14141F] text-[11px] font-bold"
                      >
                        {inv.inviteeName} · {t.sidequest.collective.pendingInviteTag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Verified Contributions Ledger */}
          <section className="rounded-2xl border-2 border-[#14141F] dark:border-white/20 bg-white dark:bg-[#19162E] p-4 space-y-3">
            <h3 className="font-display text-base font-extrabold flex items-center gap-2">
              <ShieldCheck
                className="w-4 h-4 text-[#0D7366] dark:text-[#57E6B1]"
                aria-hidden="true"
              />
              <span>{t.sidequest.collective.verifiedLogTitle}</span>
            </h3>

            {team.contributions.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t.sidequest.collective.verifiedLogEmpty}
              </p>
            ) : (
              <ul className="space-y-2.5">
                {team.contributions.map((contrib) => (
                  <li
                    key={contrib.id}
                    className="rounded-xl border border-[#14141F]/15 dark:border-white/15 bg-[#FAF7F2] dark:bg-[#151328] p-3 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-display text-xs font-extrabold">
                          {contrib.contributorName}
                        </span>
                        <span className="px-2 py-0.5 rounded-full border border-[#14141F]/20 bg-[#DCD0FF] text-[#14141F] text-[10px] font-extrabold">
                          {t.sidequest.collective.proofTypes[contrib.proofType]}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-md bg-white dark:bg-[#201D3A] border border-[#14141F]/20 text-slate-600 dark:text-slate-300">
                          {t.sidequest.collective.verificationCodePrefix}: {contrib.verificationCode}
                        </span>
                        <span className="font-mono text-[11px] font-extrabold text-[#0D7366] dark:text-[#57E6B1]">
                          +{contrib.stepsDelta}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                      {contrib.proofSummary}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right: Verifiable Contribution Form, Single-Reward Validation, Mission Chat */}
        <div className="space-y-4">
          {/* Contribute Form & Atomic Reward Validation */}
          <section className="rounded-2xl border-2 border-[#14141F] dark:border-white/20 bg-white dark:bg-[#19162E] p-4 space-y-4">
            {team.rewardDistributed ? (
              <div className="rounded-xl border-2 border-[#0D7366] bg-[#EEF8F2] dark:bg-[#192826] p-3.5 flex items-start gap-2.5">
                <CheckCircle2
                  className="w-5 h-5 shrink-0 text-[#0D7366] dark:text-[#57E6B1] mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-0.5">
                  <p className="text-xs sm:text-sm font-extrabold text-[#0D7366] dark:text-[#57E6B1]">
                    {t.sidequest.collective.rewardsDistributedToast}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {t.sidequest.collective.rewardsAlreadyLocked}
                  </p>
                </div>
              </div>
            ) : !isTeamMember ? (
              <div className="rounded-xl border border-[#14141F]/20 bg-[#FAF7F2] dark:bg-[#151328] p-3.5 flex items-start gap-2.5">
                <Lock className="w-4 h-4 shrink-0 text-[#6E44FF] dark:text-[#57E6B1] mt-0.5" aria-hidden="true" />
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {t.sidequest.collective.joinToParticipateHint}
                </p>
              </div>
            ) : (
              <>
                <form onSubmit={(e) => void handleSubmitContribution(e)} className="space-y-3">
                  <div className="space-y-0.5">
                    <h3 className="font-display text-base font-extrabold flex items-center gap-2">
                      <Sparkles
                        className="w-4 h-4 text-[#6E44FF] dark:text-[#57E6B1]"
                        aria-hidden="true"
                      />
                      <span>{t.sidequest.collective.contributeTitle}</span>
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {t.sidequest.collective.contributeSubtitle}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_110px] gap-2.5">
                    <div className="space-y-1">
                      <label htmlFor="contrib-proof-type" className="block text-xs font-bold">
                        {t.sidequest.collective.proofTypeLabel}
                      </label>
                      <select
                        id="contrib-proof-type"
                        value={proofType}
                        onChange={(e) => setProofType(e.target.value as CollectiveProofType)}
                        className="w-full min-h-[44px] px-3 rounded-xl border-2 border-[#14141F]/15 dark:border-white/20 bg-[#FAF7F2] dark:bg-[#151328] text-base sm:text-sm font-medium"
                      >
                        <option value="milestone_log">
                          {t.sidequest.collective.proofTypes.milestone_log}
                        </option>
                        <option value="creative_note">
                          {t.sidequest.collective.proofTypes.creative_note}
                        </option>
                        <option value="community_post">
                          {t.sidequest.collective.proofTypes.community_post}
                        </option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="contrib-steps-delta" className="block text-xs font-bold">
                        {t.sidequest.collective.stepsDeltaLabel}
                      </label>
                      <select
                        id="contrib-steps-delta"
                        value={stepsDelta}
                        onChange={(e) => setStepsDelta(Number(e.target.value))}
                        className="w-full min-h-[44px] px-3 rounded-xl border-2 border-[#14141F]/15 dark:border-white/20 bg-[#FAF7F2] dark:bg-[#151328] text-base sm:text-sm font-mono font-bold"
                      >
                        <option value={1}>+1</option>
                        <option value={2}>+2</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="contrib-proof-summary" className="block text-xs font-bold">
                      {t.sidequest.collective.proofSummaryLabel}
                    </label>
                    <textarea
                      id="contrib-proof-summary"
                      rows={2}
                      value={proofSummary}
                      onChange={(e) => {
                        setProofSummary(e.target.value);
                        if (contribError) setContribError(null);
                      }}
                      placeholder={t.sidequest.collective.proofSummaryPlaceholder}
                      className="w-full p-3 rounded-xl border-2 border-[#14141F]/15 dark:border-white/20 bg-[#FAF7F2] dark:bg-[#151328] text-base sm:text-sm"
                    />
                  </div>

                  {contribError && (
                    <p
                      role="alert"
                      className="rounded-xl border border-[#C81E4B] bg-[#FFF0F3] dark:bg-[#3A1624] px-3 py-2 text-xs font-semibold text-[#C81E4B] dark:text-[#FF7A96]"
                    >
                      {contribError}
                    </p>
                  )}

                  <motion.button
                    type="submit"
                    whileTap={{ scale: 0.97 }}
                    transition={SPRING_SNAPPY}
                    disabled={busyAction !== null || expired}
                    className="vibe-btn-brutal w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#FFF0A6] hover:bg-[#ffe770] text-[#14141F] text-xs sm:text-sm font-extrabold cursor-pointer touch-manipulation disabled:opacity-50"
                  >
                    {t.sidequest.collective.submitContribution}
                  </motion.button>
                </form>

                {/* Validate & Distribute Single XP Reward */}
                <div className="pt-3 border-t-2 border-[#14141F]/10 dark:border-white/10 space-y-2">
                  {!validationCheck.canValidate && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                      {validationCheck.reason === 'quest_expired'
                        ? t.sidequest.expiredHint
                        : validationCheck.reason === 'no_verified_contributions'
                          ? t.sidequest.collective.noVerifiedContributorsLock
                          : t.sidequest.collective.objectiveIncompleteLock}
                    </p>
                  )}
                  <motion.button
                    type="button"
                    whileTap={validationCheck.canValidate ? { scale: 0.97 } : undefined}
                    transition={SPRING_SNAPPY}
                    disabled={!validationCheck.canValidate || busyAction !== null}
                    onClick={() => void handleValidateMission()}
                    className="vibe-btn-brutal w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#57E6B1] hover:bg-[#41d89f] text-[#14141F] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer touch-manipulation disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {t.sidequest.collective.validateTeamBtn} (+{quest.xpReward} XP)
                    </span>
                  </motion.button>
                </div>
              </>
            )}
          </section>

          {/* Mission Discussion Space */}
          <section className="rounded-2xl border-2 border-[#14141F] dark:border-white/20 bg-white dark:bg-[#19162E] p-4 space-y-3">
            <div className="space-y-0.5">
              <h3 className="font-display text-base font-extrabold flex items-center gap-2">
                <MessageSquare
                  className="w-4 h-4 text-[#6E44FF] dark:text-[#57E6B1]"
                  aria-hidden="true"
                />
                <span>{t.sidequest.collective.discussionTitle}</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t.sidequest.collective.discussionSubtitle}
              </p>
            </div>

            <div className="max-h-64 overflow-y-auto space-y-2.5 pr-1">
              {team.messages.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                  {t.sidequest.collective.discussionEmpty}
                </p>
              ) : (
                team.messages.map((msg) => (
                  <div
                    key={msg.id}
                    className="rounded-xl border border-[#14141F]/15 dark:border-white/15 bg-[#FAF7F2] dark:bg-[#151328] p-2.5 flex items-start gap-2.5"
                  >
                    <SafeImage
                      src={msg.authorAvatarUrl}
                      alt={msg.authorName}
                      className="w-7 h-7 rounded-full object-cover border border-[#14141F] shrink-0 mt-0.5"
                    />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-xs font-extrabold">
                          {msg.authorName}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">
                          {new Date(msg.createdAt).toLocaleTimeString(
                            locale === 'fr' ? 'fr-FR' : 'en-US',
                            { hour: '2-digit', minute: '2-digit' }
                          )}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                        {msg.body}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>

            {isTeamMember && (
              <form onSubmit={(e) => void handleSendMessage(e)} className="space-y-2 pt-2 border-t border-[#14141F]/10 dark:border-white/10">
                {messageError && (
                  <p
                    role="alert"
                    className="text-xs font-semibold text-[#C81E4B] dark:text-[#FF7A96]"
                  >
                    {messageError}
                  </p>
                )}
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    aria-label={t.sidequest.collective.discussionTitle}
                    value={messageBody}
                    onChange={(e) => {
                      setMessageBody(e.target.value);
                      if (messageError) setMessageError(null);
                    }}
                    placeholder={t.sidequest.collective.discussionPlaceholder}
                    className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl border-2 border-[#14141F]/15 dark:border-white/20 bg-[#FAF7F2] dark:bg-[#151328] text-base sm:text-sm"
                  />
                  <button
                    type="submit"
                    disabled={busyAction !== null}
                    className="vibe-btn-brutal min-h-[44px] px-3.5 py-2 rounded-xl bg-[#6E44FF] hover:bg-[#5b33e8] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer touch-manipulation disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.sidequest.collective.sendMessageBtn}</span>
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
