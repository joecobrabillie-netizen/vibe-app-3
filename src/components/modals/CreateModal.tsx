import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Eye, X } from 'lucide-react';
import { CreateModalTab, useVibe } from '../../context/VibeContext';
import { useDialogAccessibility } from '../../hooks/useDialogAccessibility';
import {
  validateCreatePollInput,
  type CreatePollValidationErrorKey,
  type PollCategoryId,
  type PollDurationHours,
} from '../../logic/unfilteredPolls';
import {
  DISCUSSION_CATEGORIES,
  type DiscussionCategoryId,
} from '../../logic/unfilteredDiscussions';
import {
  SIDEQUEST_CATEGORIES,
  SIDEQUEST_DIFFICULTY_META,
  SIDEQUEST_DURATION_PRESETS,
  validateCreateSidequestInput,
  type SidequestDurationPresetId,
} from '../../logic/sidequests';
import {
  COLLECTIVE_CADENCE_META,
  validateCreateCollectiveQuestInput,
} from '../../logic/collectiveQuests';
import {
  getAgeGroup,
  sanitizeUserText,
  validatePostInput,
} from '../../logic/vibeRules';
import {
  CollectiveQuestCadence,
  QuestDifficulty,
  QuestScope,
  SensitivityLevel,
} from '../../types/vibe';
import { EASE_SMOOTH, SPRING_SHEET, SPRING_SNAPPY } from '../ui/MotionPrimitives';
import { PollCreatorSection } from './PollCreatorSection';

export function CreateModal() {
  const {
    createOpen,
    createInitialTab,
    state: { communities },
    currentUser,
    communityDirectory,
    locale,
    t,
    localize,
    closeCreate,
    createPost,
    createQuest,
    createCollectiveQuest,
    createPoll,
    createDiscussion,
    setActivePillar,
  } = useVibe();

  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogAccessibility({
    isOpen: createOpen,
    onClose: closeCreate,
    containerRef: dialogRef,
  });

  const isMinor = getAgeGroup(currentUser.birthDate).ageGroup === '15-17';

  const [tab, setTab] = useState<CreateModalTab>(createInitialTab);
  const [postBody, setPostBody] = useState('');
  const [communityId, setCommunityId] = useState(communities[0]?.id || '');
  const [postSensitivity, setPostSensitivity] = useState<SensitivityLevel>('standard');

  const defaultCommunityId = currentUser.joinedCommunityIds[0] || communities[0]?.id || '';
  const [questMode, setQuestMode] = useState<'solo' | 'collective'>('solo');
  const [questTitle, setQuestTitle] = useState('');
  const [questDesc, setQuestDesc] = useState('');
  const [questDetailedDesc, setQuestDetailedDesc] = useState('');
  const [questScope, setQuestScope] = useState<QuestScope>('daily');
  const [collectiveCadence, setCollectiveCadence] = useState<CollectiveQuestCadence>('weekly');
  const [collectiveCommunityId, setCollectiveCommunityId] = useState<string>(defaultCommunityId);
  const [collectiveTeamName, setCollectiveTeamName] = useState('');
  const [collectiveInvitedIds, setCollectiveInvitedIds] = useState<string[]>([]);
  const [questDifficulty, setQuestDifficulty] = useState<QuestDifficulty>('easy');
  const [questCategory, setQuestCategory] = useState<string>(SIDEQUEST_CATEGORIES[0]);
  const [questDurationPreset, setQuestDurationPreset] =
    useState<SidequestDurationPresetId>('48h');
  const [questObjective, setQuestObjective] = useState('');
  const [questTargetSteps, setQuestTargetSteps] = useState<number>(1);
  const [questConditionsText, setQuestConditionsText] = useState('');
  const [questSubmitting, setQuestSubmitting] = useState(false);

  const [pollQuestion, setPollQuestion] = useState('');
  const [pollContext, setPollContext] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [pollCategory, setPollCategory] = useState<PollCategoryId>('society');
  const [pollDurationHours, setPollDurationHours] = useState<PollDurationHours>(24);
  const [pollHideResultsBeforeVote, setPollHideResultsBeforeVote] = useState(true);
  const [pollSensitivity, setPollSensitivity] = useState<SensitivityLevel>('standard');
  const [pollPreviewMode, setPollPreviewMode] = useState(false);
  const [pollSubmitting, setPollSubmitting] = useState(false);

  const [discTitle, setDiscTitle] = useState('');
  const [discPrompt, setDiscPrompt] = useState('');
  const [discCategory, setDiscCategory] = useState<DiscussionCategoryId>('general');
  const [discSensitivity, setDiscSensitivity] = useState<SensitivityLevel>('standard');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (createOpen) {
      setTab(createInitialTab);
      setErrorMsg(null);
      setPollPreviewMode(false);
      setPollSubmitting(false);
      setQuestSubmitting(false);
      if (!collectiveCommunityId && defaultCommunityId) {
        setCollectiveCommunityId(defaultCommunityId);
      }
    }
  }, [createOpen, createInitialTab, collectiveCommunityId, defaultCommunityId]);

  const mapPollErrorKey = (key: CreatePollValidationErrorKey): string => {
    switch (key) {
      case 'questionRequired':
        return t.validation.pollQuestionRequired;
      case 'questionTooShort':
        return t.validation.pollQuestionTooShort;
      case 'questionTooLong':
        return t.validation.pollQuestionTooLong;
      case 'contextTooLong':
        return t.validation.pollContextTooLong;
      case 'optionsCountInvalid':
        return t.validation.pollOptionsCountInvalid;
      case 'optionEmpty':
        return t.validation.pollOptionEmpty;
      case 'optionTooLong':
        return t.validation.pollOptionTooLong;
      case 'duplicateOptions':
        return t.validation.pollDuplicateOptions;
      case 'invalidCategory':
        return t.validation.pollInvalidCategory;
      case 'invalidDuration':
        return t.validation.pollInvalidDuration;
      case 'unsafeContactInfo':
        return t.validation.unsafeContactInfo;
      case 'abusiveContent':
        return t.validation.pollAbusiveContent;
    }
  };

  const handleOpenPollPreview = () => {
    setErrorMsg(null);
    const check = validateCreatePollInput(
      {
        question: pollQuestion,
        context: pollContext,
        options: pollOptions,
        category: pollCategory,
        durationHours: pollDurationHours,
        hideResultsBeforeVote: pollHideResultsBeforeVote,
        sensitivity: isMinor ? 'standard' : pollSensitivity,
      },
      { forceStandardSensitivity: isMinor }
    );
    if (!check.ok) {
      setErrorMsg(mapPollErrorKey(check.errorKey));
      return;
    }
    setPollPreviewMode(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (tab === 'post') {
      const check = validatePostInput(postBody, communityId);
      if (!check.valid && check.errorKey) {
        setErrorMsg(t.validation[check.errorKey]);
        return;
      }
      if (!sanitizeUserText(postBody).safe) {
        setErrorMsg(t.validation.unsafeContactInfo);
        return;
      }
      const result = createPost(
        postBody,
        communityId,
        isMinor ? 'standard' : postSensitivity
      );
      if (result && !result.ok && result.errorKey) {
        setErrorMsg(t.validation[result.errorKey]);
        return;
      }
      setPostBody('');
      setPostSensitivity('standard');
      setActivePillar('vibe');
      closeCreate();
      return;
    }

    if (tab === 'quest') {
      if (questSubmitting) return;
      const conditions = questConditionsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

      if (questMode === 'collective') {
        const collectivePayload = {
          title: questTitle,
          description: questDesc,
          detailedDescription: questDetailedDesc.trim() || questDesc,
          cadence: collectiveCadence,
          difficulty: questDifficulty,
          category: questCategory,
          communityId: collectiveCommunityId,
          teamName: collectiveTeamName,
          durationPreset: questDurationPreset,
          objectiveLabel: questObjective,
          targetSteps: Math.max(2, questTargetSteps),
          conditions,
          invitedProfileIds: collectiveInvitedIds,
        };
        const check = validateCreateCollectiveQuestInput(collectivePayload);
        if (!check.ok) {
          setErrorMsg(t.validation[check.errorKey] ?? t.validation.requiredText);
          return;
        }
        setQuestSubmitting(true);
        try {
          const res = await createCollectiveQuest(collectivePayload);
          if (!res.ok) {
            setErrorMsg(
              (res.errorKey && t.validation[res.errorKey]) || t.validation.requiredText
            );
            return;
          }
          setQuestMode('solo');
          setQuestTitle('');
          setQuestDesc('');
          setQuestDetailedDesc('');
          setQuestScope('daily');
          setCollectiveCadence('weekly');
          setCollectiveCommunityId(defaultCommunityId);
          setCollectiveTeamName('');
          setCollectiveInvitedIds([]);
          setQuestDifficulty('easy');
          setQuestCategory(SIDEQUEST_CATEGORIES[0]);
          setQuestDurationPreset('48h');
          setQuestObjective('');
          setQuestTargetSteps(1);
          setQuestConditionsText('');
          setActivePillar('sidequest');
          closeCreate();
        } finally {
          setQuestSubmitting(false);
        }
        return;
      }

      const questPayload = {
        title: questTitle,
        description: questDesc,
        detailedDescription: questDetailedDesc.trim() || questDesc,
        scope: questScope,
        difficulty: questDifficulty,
        category: questCategory,
        durationPreset: questDurationPreset,
        objectiveLabel: questObjective,
        targetSteps: questTargetSteps,
        conditions,
      };
      const check = validateCreateSidequestInput(questPayload);
      if (!check.ok) {
        setErrorMsg(t.validation[check.errorKey] ?? t.validation.requiredText);
        return;
      }

      setQuestSubmitting(true);
      try {
        const res = await createQuest(questPayload);
        if (!res.ok) {
          setErrorMsg(
            (res.errorKey && t.validation[res.errorKey]) || t.validation.requiredText
          );
          return;
        }
        setQuestTitle('');
        setQuestDesc('');
        setQuestDetailedDesc('');
        setQuestScope('daily');
        setQuestDifficulty('easy');
        setQuestCategory(SIDEQUEST_CATEGORIES[0]);
        setQuestDurationPreset('48h');
        setQuestObjective('');
        setQuestTargetSteps(1);
        setQuestConditionsText('');
        setActivePillar('sidequest');
        closeCreate();
      } finally {
        setQuestSubmitting(false);
      }
      return;
    }

    if (tab === 'poll') {
      if (pollSubmitting) return;
      const check = validateCreatePollInput(
        {
          question: pollQuestion,
          context: pollContext,
          options: pollOptions,
          category: pollCategory,
          durationHours: pollDurationHours,
          hideResultsBeforeVote: pollHideResultsBeforeVote,
          sensitivity: isMinor ? 'standard' : pollSensitivity,
        },
        { forceStandardSensitivity: isMinor }
      );
      if (!check.ok) {
        setErrorMsg(mapPollErrorKey(check.errorKey));
        return;
      }

      setPollSubmitting(true);
      try {
        const result = await createPoll({
          question: pollQuestion,
          context: pollContext,
          options: pollOptions,
          category: pollCategory,
          durationHours: pollDurationHours,
          hideResultsBeforeVote: pollHideResultsBeforeVote,
          sensitivity: isMinor ? 'standard' : pollSensitivity,
        });
        if (!result.ok) {
          setErrorMsg(result.errorMessage || t.validation.requiredText);
          return;
        }
        setPollQuestion('');
        setPollContext('');
        setPollOptions(['', '']);
        setPollCategory('society');
        setPollDurationHours(24);
        setPollHideResultsBeforeVote(true);
        setPollSensitivity('standard');
        setPollPreviewMode(false);
        setActivePillar('unfiltered');
        closeCreate();
      } finally {
        setPollSubmitting(false);
      }
      return;
    }

    if (!discTitle.trim() || !discPrompt.trim()) {
      setErrorMsg(t.validation.requiredText);
      return;
    }
    if (discTitle.trim().length < 5 || discPrompt.trim().length < 8) {
      setErrorMsg(t.validation.minLength);
      return;
    }
    if (!sanitizeUserText(discTitle).safe || !sanitizeUserText(discPrompt).safe) {
      setErrorMsg(t.validation.unsafeContactInfo);
      return;
    }
    const result = await createDiscussion(
      discTitle,
      discPrompt,
      isMinor ? 'standard' : discSensitivity,
      discCategory
    );
    if (result && !result.ok && result.errorKey) {
      setErrorMsg(t.validation[result.errorKey] ?? t.validation.requiredText);
      return;
    }
    setDiscTitle('');
    setDiscPrompt('');
    setDiscCategory('general');
    setDiscSensitivity('standard');
    setActivePillar('unfiltered');
    closeCreate();
  };

  return (
    <AnimatePresence>
      {createOpen && (
        <motion.div
          ref={dialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-modal-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: EASE_SMOOTH }}
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/60 backdrop-blur-sm p-0 md:p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={SPRING_SHEET}
            className="w-full md:max-w-xl max-h-[88dvh] flex flex-col overflow-hidden rounded-t-3xl md:rounded-2xl bg-white dark:bg-[#201D3A] border-2 border-[#14141F] dark:border-white/20 shadow-[0_-4px_24px_rgba(0,0,0,0.2)] md:shadow-[6px_6px_0_#14141F]"
          >
            <div className="shrink-0 px-5 pt-4 pb-3 sm:px-6 sm:pt-5 sm:pb-3.5 space-y-3 border-b-2 border-[#14141F]/10 dark:border-white/10">
              <div className="flex items-center justify-between gap-4">
                <h2 id="create-modal-title" className="font-display text-lg font-bold">
                  {tab === 'poll' ? t.modals.pollCreatorTitle : t.modals.createTitle}
                </h2>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  transition={SPRING_SNAPPY}
                  onClick={closeCreate}
                  aria-label={t.pwa.close}
                  className="min-h-[44px] min-w-[44px] rounded-xl inline-flex items-center justify-center hover:bg-slate-100 dark:hover:bg-[#282447] cursor-pointer touch-manipulation active:scale-95 transition-transform duration-100"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </motion.button>
              </div>

              {/* Segmented Type Selector */}
              <div className="flex sm:grid sm:grid-cols-4 gap-1 p-1 rounded-xl border-2 border-[#14141F]/15 dark:border-white/15 bg-[#FAF6F0] dark:bg-[#17152B] overflow-x-auto flex-nowrap scrollbar-none">
                {(
                  [
                    { id: 'post', label: t.modals.tabPost },
                    { id: 'quest', label: t.modals.tabQuest },
                    { id: 'poll', label: t.modals.tabPoll },
                    { id: 'discussion', label: t.modals.tabDiscussion },
                  ] as const
                ).map((item) => {
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setTab(item.id);
                        setErrorMsg(null);
                        setPollPreviewMode(false);
                      }}
                      className={`relative min-h-[44px] min-w-[44px] shrink-0 sm:shrink px-3 sm:px-2 py-1.5 rounded-lg text-xs font-bold transition-[color,background-color,border-color,transform] duration-100 cursor-pointer whitespace-nowrap touch-manipulation active:scale-95 ${
                        active
                          ? 'text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:text-[#17152B] dark:hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="create-tab-pill"
                          transition={SPRING_SNAPPY}
                          aria-hidden="true"
                          className="absolute inset-0 rounded-lg bg-[#14141F] dark:bg-[#6E44FF]"
                        />
                      )}
                      <span className="relative z-10">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
              <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6 space-y-4">
              {tab === 'post' && (
                <>
                  <div className="space-y-1.5">
                    <label htmlFor="create-post-community" className="block text-xs font-medium">
                      {t.vibe.selectCommunity}
                    </label>
                    <select
                      id="create-post-community"
                      value={communityId}
                      onChange={(e) => setCommunityId(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-black/10 dark:border-white/15 bg-[#F6F6FB] dark:bg-[#17152B] text-base sm:text-sm"
                    >
                      {communities.map((c) => (
                        <option key={c.id} value={c.id}>
                          {localize(c.name)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="create-post-body" className="block text-xs font-medium">
                      {t.modals.tabPost}
                    </label>
                    <textarea
                      id="create-post-body"
                      rows={4}
                      value={postBody}
                      onChange={(e) => setPostBody(e.target.value)}
                      placeholder={t.vibe.composerPlaceholder}
                      className="w-full p-3 rounded-xl border border-black/10 dark:border-white/15 bg-[#F6F6FB] dark:bg-[#17152B] text-base sm:text-sm"
                    />
                  </div>
                  {!isMinor && (
                    <div className="space-y-1.5">
                      <label htmlFor="create-post-sens" className="block text-xs font-medium">
                        {t.modals.sensitivityLabel}
                      </label>
                      <select
                        id="create-post-sens"
                        value={postSensitivity}
                        onChange={(e) => setPostSensitivity(e.target.value as SensitivityLevel)}
                        className="w-full min-h-[44px] px-3 rounded-xl border border-black/10 dark:border-white/15 bg-[#F6F6FB] dark:bg-[#17152B] text-base sm:text-sm"
                      >
                        <option value="standard">{t.modals.sensitivityStandard}</option>
                        <option value="mature_18_plus">{t.modals.sensitivityMature}</option>
                      </select>
                    </div>
                  )}
                </>
              )}

              {tab === 'quest' && (
                <>
                  {/* Solo vs Collective Mission Format */}
                  <div className="space-y-1.5">
                    <span className="block text-xs font-bold">{t.modals.questModeLabel}</span>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: 'solo', label: t.modals.questModeSolo },
                          { id: 'collective', label: t.modals.questModeCollective },
                        ] as const
                      ).map((opt) => {
                        const active = questMode === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setQuestMode(opt.id);
                              setErrorMsg(null);
                              if (opt.id === 'collective') {
                                if (questTargetSteps < 2) setQuestTargetSteps(3);
                                setQuestDurationPreset(
                                  COLLECTIVE_CADENCE_META[collectiveCadence].defaultDurationPreset
                                );
                              }
                            }}
                            className={`min-h-[44px] px-3 rounded-xl border-2 text-xs font-bold cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#14141F] text-white border-[#14141F] dark:bg-[#6E44FF] dark:border-white/30 shadow-[2px_2px_0_#FF7A59]'
                                : 'bg-[#FAF6F0] dark:bg-[#17152B] text-[#14141F] dark:text-slate-200 border-[#14141F]/20 dark:border-white/20 hover:border-[#14141F]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {questMode === 'collective' && (
                    <div className="rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-[#F4F0FF] dark:bg-[#2A2550] p-3.5 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label
                            htmlFor="create-collective-community"
                            className="block text-xs font-bold"
                          >
                            {t.modals.collectiveCommunityLabel}
                          </label>
                          <select
                            id="create-collective-community"
                            value={collectiveCommunityId}
                            onChange={(e) => setCollectiveCommunityId(e.target.value)}
                            className="w-full min-h-[44px] px-3 rounded-xl border-2 border-[#14141F]/20 dark:border-white/20 bg-white dark:bg-[#17152B] text-base sm:text-sm font-medium"
                          >
                            {communities.map((c) => (
                              <option key={c.id} value={c.id}>
                                {localize(c.name)}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-1.5">
                          <label
                            htmlFor="create-collective-team-name"
                            className="block text-xs font-bold"
                          >
                            {t.modals.collectiveTeamNameLabel}
                          </label>
                          <input
                            id="create-collective-team-name"
                            type="text"
                            value={collectiveTeamName}
                            onChange={(e) => setCollectiveTeamName(e.target.value)}
                            placeholder={t.modals.collectiveTeamNamePlaceholder}
                            className="w-full min-h-[44px] px-3 rounded-xl border-2 border-[#14141F]/20 dark:border-white/20 bg-white dark:bg-[#17152B] text-base sm:text-sm"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <span className="block text-xs font-bold">
                          {t.modals.collectiveInvitesLabel}
                        </span>
                        {communityDirectory.length === 0 ? (
                          <p className="text-xs text-slate-600 dark:text-slate-300">
                            {t.modals.collectiveNoMembersHint}
                          </p>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto pr-1">
                            {[...communityDirectory]
                              .sort((a, b) => {
                                const aIn = a.communityIds.includes(collectiveCommunityId) ? 0 : 1;
                                const bIn = b.communityIds.includes(collectiveCommunityId) ? 0 : 1;
                                return aIn - bIn;
                              })
                              .map((member) => {
                                const checked = collectiveInvitedIds.includes(member.profileId);
                                const sharesCommunity = member.communityIds.includes(
                                  collectiveCommunityId
                                );
                                return (
                                  <label
                                    key={member.uid}
                                    className={`flex items-center gap-2.5 p-2 rounded-xl border-2 cursor-pointer transition-colors ${
                                      checked
                                        ? 'bg-[#D6F5E3] dark:bg-[#1E3B2E] border-[#14141F]'
                                        : 'bg-white dark:bg-[#17152B] border-[#14141F]/20 dark:border-white/15 hover:border-[#14141F]/60'
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => {
                                        setCollectiveInvitedIds((prev) =>
                                          prev.includes(member.profileId)
                                            ? prev.filter((id) => id !== member.profileId)
                                            : [...prev, member.profileId]
                                        );
                                      }}
                                      className="h-4 w-4 accent-[#14141F]"
                                    />
                                    <img
                                      src={member.avatarUrl}
                                      alt=""
                                      className="w-7 h-7 rounded-full border border-[#14141F] object-cover shrink-0"
                                    />
                                    <div className="min-w-0 flex-1">
                                      <p className="text-xs font-bold truncate">
                                        {member.displayName}
                                      </p>
                                      <p className="text-[11px] text-slate-500 dark:text-slate-300 truncate">
                                        @{member.username}
                                        {sharesCommunity
                                          ? locale === 'fr'
                                            ? ' · Communauté'
                                            : ' · Community'
                                          : ''}
                                      </p>
                                    </div>
                                  </label>
                                );
                              })}
                          </div>
                        )}
                        <p className="text-[11px] text-slate-600 dark:text-slate-300">
                          {t.modals.collectiveCreateHint}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label htmlFor="create-quest-title" className="block text-xs font-bold">
                      {t.modals.questTitleLabel}
                    </label>
                    <input
                      id="create-quest-title"
                      type="text"
                      value={questTitle}
                      onChange={(e) => setQuestTitle(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border-2 border-[#14141F]/15 dark:border-white/20 bg-[#F6F6FB] dark:bg-[#17152B] text-base sm:text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="create-quest-desc" className="block text-xs font-bold">
                      {t.modals.questDescLabel}
                    </label>
                    <textarea
                      id="create-quest-desc"
                      rows={2}
                      value={questDesc}
                      onChange={(e) => setQuestDesc(e.target.value)}
                      className="w-full p-3 rounded-xl border-2 border-[#14141F]/15 dark:border-white/20 bg-[#F6F6FB] dark:bg-[#17152B] text-base sm:text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="create-quest-detailed-desc"
                      className="block text-xs font-bold"
                    >
                      {t.modals.questDetailedDescLabel}
                    </label>
                    <textarea
                      id="create-quest-detailed-desc"
                      rows={2}
                      value={questDetailedDesc}
                      onChange={(e) => setQuestDetailedDesc(e.target.value)}
                      placeholder={t.modals.questDetailedDescPlaceholder}
                      className="w-full p-3 rounded-xl border-2 border-[#14141F]/15 dark:border-white/20 bg-[#F6F6FB] dark:bg-[#17152B] text-base sm:text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label htmlFor="create-quest-category" className="block text-xs font-bold">
                        {t.modals.questCategoryLabel}
                      </label>
                      <select
                        id="create-quest-category"
                        value={questCategory}
                        onChange={(e) => setQuestCategory(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl border-2 border-[#14141F]/15 dark:border-white/20 bg-[#F6F6FB] dark:bg-[#17152B] text-base sm:text-sm font-medium"
                      >
                        {SIDEQUEST_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="create-quest-duration" className="block text-xs font-bold">
                        {t.modals.questDurationLabel}
                      </label>
                      <select
                        id="create-quest-duration"
                        value={questDurationPreset}
                        onChange={(e) =>
                          setQuestDurationPreset(e.target.value as SidequestDurationPresetId)
                        }
                        className="w-full min-h-[44px] px-3 rounded-xl border-2 border-[#14141F]/15 dark:border-white/20 bg-[#F6F6FB] dark:bg-[#17152B] text-base sm:text-sm font-medium"
                      >
                        {SIDEQUEST_DURATION_PRESETS.map((preset) => (
                          <option key={preset.id} value={preset.id}>
                            {locale === 'fr' ? preset.labelFr : preset.labelEn}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {questMode === 'collective' ? (
                      <div className="space-y-1.5">
                        <label
                          htmlFor="create-collective-cadence"
                          className="block text-xs font-bold"
                        >
                          {t.modals.collectiveCadenceLabel}
                        </label>
                        <select
                          id="create-collective-cadence"
                          value={collectiveCadence}
                          onChange={(e) => {
                            const next = e.target.value as CollectiveQuestCadence;
                            setCollectiveCadence(next);
                            setQuestDurationPreset(
                              COLLECTIVE_CADENCE_META[next].defaultDurationPreset
                            );
                          }}
                          className="w-full min-h-[44px] px-3 rounded-xl border-2 border-[#14141F]/15 dark:border-white/20 bg-[#F6F6FB] dark:bg-[#17152B] text-base sm:text-sm font-medium"
                        >
                          {(['daily', 'weekly', 'event'] as const).map((cadenceId) => (
                            <option key={cadenceId} value={cadenceId}>
                              {t.sidequest.collective.cadences[cadenceId]}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <label htmlFor="create-quest-scope" className="block text-xs font-bold">
                          {t.modals.questScopeLabel}
                        </label>
                        <select
                          id="create-quest-scope"
                          value={questScope}
                          onChange={(e) => setQuestScope(e.target.value as QuestScope)}
                          className="w-full min-h-[44px] px-3 rounded-xl border-2 border-[#14141F]/15 dark:border-white/20 bg-[#F6F6FB] dark:bg-[#17152B] text-base sm:text-sm font-medium"
                        >
                          <option value="daily">{t.sidequest.filters.daily}</option>
                          <option value="weekly">{t.sidequest.filters.weekly}</option>
                          <option value="global">{t.sidequest.filters.global}</option>
                          <option value="friend">{t.sidequest.filters.friend}</option>
                        </select>
                      </div>
                    )}
                    <div className="space-y-1.5">
                      <label htmlFor="create-quest-diff" className="block text-xs font-bold">
                        {t.modals.questDifficultyLabel}
                      </label>
                      <select
                        id="create-quest-diff"
                        value={questDifficulty}
                        onChange={(e) => setQuestDifficulty(e.target.value as QuestDifficulty)}
                        className="w-full min-h-[44px] px-3 rounded-xl border-2 border-[#14141F]/15 dark:border-white/20 bg-[#F6F6FB] dark:bg-[#17152B] text-base sm:text-sm font-medium"
                      >
                        {(['easy', 'medium', 'hard', 'extreme'] as const).map((diffId) => {
                          const meta = SIDEQUEST_DIFFICULTY_META[diffId];
                          const label = locale === 'fr' ? meta.labelFr : meta.labelEn;
                          return (
                            <option key={diffId} value={diffId}>
                              {label} (+{meta.xpReward} XP)
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_130px] gap-3">
                    <div className="space-y-1.5">
                      <label htmlFor="create-quest-objective" className="block text-xs font-bold">
                        {t.modals.questObjectiveLabel}
                      </label>
                      <input
                        id="create-quest-objective"
                        type="text"
                        value={questObjective}
                        onChange={(e) => setQuestObjective(e.target.value)}
                        placeholder={t.modals.questObjectivePlaceholder}
                        className="w-full min-h-[44px] px-3 rounded-xl border-2 border-[#14141F]/15 dark:border-white/20 bg-[#F6F6FB] dark:bg-[#17152B] text-base sm:text-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="create-quest-steps" className="block text-xs font-bold">
                        {t.modals.questTargetStepsLabel}
                      </label>
                      <select
                        id="create-quest-steps"
                        value={questMode === 'collective' ? Math.max(2, questTargetSteps) : questTargetSteps}
                        onChange={(e) => setQuestTargetSteps(Number(e.target.value))}
                        className="w-full min-h-[44px] px-3 rounded-xl border-2 border-[#14141F]/15 dark:border-white/20 bg-[#F6F6FB] dark:bg-[#17152B] text-base sm:text-sm font-medium"
                      >
                        {(questMode === 'collective'
                          ? [2, 3, 4, 5, 7, 10]
                          : [1, 2, 3, 4, 5, 7, 10]
                        ).map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="create-quest-conditions" className="block text-xs font-bold">
                      {t.modals.questConditionsLabel}
                    </label>
                    <textarea
                      id="create-quest-conditions"
                      rows={3}
                      value={questConditionsText}
                      onChange={(e) => setQuestConditionsText(e.target.value)}
                      placeholder={t.modals.questConditionsPlaceholder}
                      className="w-full p-3 rounded-xl border-2 border-[#14141F]/15 dark:border-white/20 bg-[#F6F6FB] dark:bg-[#17152B] text-base sm:text-sm"
                    />
                  </div>
                </>
              )}

              {tab === 'poll' && (
                <PollCreatorSection
                  currentUser={currentUser}
                  locale={locale}
                  t={t}
                  isMinor={isMinor}
                  previewMode={pollPreviewMode}
                  onExitPreview={() => setPollPreviewMode(false)}
                  question={pollQuestion}
                  onQuestionChange={(v) => {
                    setPollQuestion(v);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  context={pollContext}
                  onContextChange={(v) => {
                    setPollContext(v);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  options={pollOptions}
                  onOptionsChange={(opts) => {
                    setPollOptions(opts);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  category={pollCategory}
                  onCategoryChange={setPollCategory}
                  durationHours={pollDurationHours}
                  onDurationChange={setPollDurationHours}
                  hideResultsBeforeVote={pollHideResultsBeforeVote}
                  onHideResultsChange={setPollHideResultsBeforeVote}
                  sensitivity={pollSensitivity}
                  onSensitivityChange={setPollSensitivity}
                  vibeurBadgeAria={t.sidequest.vibeurBadgeAria}
                />
              )}

              {tab === 'discussion' && (
                <>
                  <div className="space-y-1.5">
                    <label htmlFor="create-disc-category" className="block text-xs font-medium">
                      {t.modals.discussionCategoryLabel}
                    </label>
                    <select
                      id="create-disc-category"
                      value={discCategory}
                      onChange={(e) => setDiscCategory(e.target.value as DiscussionCategoryId)}
                      className="w-full min-h-[44px] px-3 rounded-xl border-2 border-[#14141F]/15 dark:border-white/20 bg-[#F6F6FB] dark:bg-[#17152B] text-base sm:text-sm font-medium"
                    >
                      {DISCUSSION_CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.label[locale]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="create-disc-title" className="block text-xs font-medium">
                      {t.modals.discussionTitleLabel}
                    </label>
                    <input
                      id="create-disc-title"
                      type="text"
                      value={discTitle}
                      onChange={(e) => setDiscTitle(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-black/10 dark:border-white/15 bg-[#F6F6FB] dark:bg-[#17152B] text-base sm:text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="create-disc-prompt" className="block text-xs font-medium">
                      {t.modals.discussionPromptLabel}
                    </label>
                    <textarea
                      id="create-disc-prompt"
                      rows={3}
                      value={discPrompt}
                      onChange={(e) => setDiscPrompt(e.target.value)}
                      className="w-full p-3 rounded-xl border border-black/10 dark:border-white/15 bg-[#F6F6FB] dark:bg-[#17152B] text-base sm:text-sm"
                    />
                  </div>
                  {!isMinor && (
                    <div className="space-y-1.5">
                      <label htmlFor="create-disc-sens" className="block text-xs font-medium">
                        {t.modals.sensitivityLabel}
                      </label>
                      <select
                        id="create-disc-sens"
                        value={discSensitivity}
                        onChange={(e) => setDiscSensitivity(e.target.value as SensitivityLevel)}
                        className="w-full min-h-[44px] px-3 rounded-xl border border-black/10 dark:border-white/15 bg-[#F6F6FB] dark:bg-[#17152B] text-base sm:text-sm"
                      >
                        <option value="standard">{t.modals.sensitivityStandard}</option>
                        <option value="mature_18_plus">{t.modals.sensitivityMature}</option>
                      </select>
                    </div>
                  )}
                </>
              )}

              </div>

              <div className="shrink-0 px-5 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-4 border-t-2 border-[#14141F]/10 dark:border-white/10 bg-white dark:bg-[#201D3A] space-y-2.5">
                {errorMsg && (
                  <p
                    role="alert"
                    className="rounded-xl border-2 border-[#C81E4B] bg-[#FFF0F3] dark:bg-[#3A1624] px-3.5 py-2.5 text-xs font-semibold text-[#C81E4B] dark:text-[#FF7A96]"
                  >
                    {errorMsg}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={closeCreate}
                    className="min-h-[44px] min-w-[44px] px-4 py-2 rounded-xl border-2 border-[#14141F]/25 dark:border-white/20 text-sm font-semibold cursor-pointer touch-manipulation active:scale-95 transition-transform duration-100"
                  >
                    {t.modals.cancel}
                  </button>

                  {tab === 'poll' && (
                    <button
                      type="button"
                      onClick={() =>
                        pollPreviewMode ? setPollPreviewMode(false) : handleOpenPollPreview()
                      }
                      className="min-h-[44px] min-w-[44px] px-4 py-2 rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-[#FFD659] hover:bg-[#FCCB3B] text-[#14141F] text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer touch-manipulation shadow-[2px_2px_0_#14141F] active:scale-95 transition-transform duration-100"
                    >
                      <Eye className="w-4 h-4" aria-hidden="true" />
                      <span>{pollPreviewMode ? t.modals.editPoll : t.modals.previewPoll}</span>
                    </button>
                  )}

                  <motion.button
                    type="submit"
                    disabled={
                      (tab === 'poll' && pollSubmitting) || (tab === 'quest' && questSubmitting)
                    }
                    whileTap={{ scale: 0.97 }}
                    transition={SPRING_SNAPPY}
                    className="vibe-btn-brutal min-h-[44px] min-w-[44px] px-5 py-2 rounded-xl bg-[#FF7A59] hover:bg-[#F26644] text-[#14141F] text-sm font-bold cursor-pointer touch-manipulation disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {tab === 'poll'
                      ? pollSubmitting
                        ? t.modals.publishingPoll
                        : t.modals.publishPoll
                      : t.modals.submit}
                  </motion.button>
                </div>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
