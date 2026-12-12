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
  getAgeGroup,
  sanitizeUserText,
  validatePostInput,
  validateQuestInput,
} from '../../logic/vibeRules';
import { QuestDifficulty, QuestScope, SensitivityLevel } from '../../types/vibe';
import { EASE_SMOOTH, SPRING_SHEET, SPRING_SNAPPY } from '../ui/MotionPrimitives';
import { PollCreatorSection } from './PollCreatorSection';

export function CreateModal() {
  const {
    createOpen,
    createInitialTab,
    state: { communities },
    currentUser,
    locale,
    t,
    localize,
    closeCreate,
    createPost,
    createQuest,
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

  const [questTitle, setQuestTitle] = useState('');
  const [questDesc, setQuestDesc] = useState('');
  const [questScope, setQuestScope] = useState<QuestScope>('daily');
  const [questDifficulty, setQuestDifficulty] = useState<QuestDifficulty>('easy');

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
  const [discSensitivity, setDiscSensitivity] = useState<SensitivityLevel>('standard');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (createOpen) {
      setTab(createInitialTab);
      setErrorMsg(null);
      setPollPreviewMode(false);
      setPollSubmitting(false);
    }
  }, [createOpen, createInitialTab]);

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
      const check = validateQuestInput(questTitle, questDesc);
      if (!check.valid && check.errorKey) {
        setErrorMsg(t.validation[check.errorKey]);
        return;
      }
      createQuest({
        title: questTitle,
        description: questDesc,
        scope: questScope,
        difficulty: questDifficulty,
        category: t.modals.defaultQuestCategory,
      });
      setQuestTitle('');
      setQuestDesc('');
      setActivePillar('sidequest');
      closeCreate();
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
      isMinor ? 'standard' : discSensitivity
    );
    if (result && !result.ok && result.errorKey) {
      setErrorMsg(t.validation[result.errorKey]);
      return;
    }
    setDiscTitle('');
    setDiscPrompt('');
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
                  <div className="space-y-1.5">
                    <label htmlFor="create-quest-title" className="block text-xs font-medium">
                      {t.modals.questTitleLabel}
                    </label>
                    <input
                      id="create-quest-title"
                      type="text"
                      value={questTitle}
                      onChange={(e) => setQuestTitle(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-black/10 dark:border-white/15 bg-[#F6F6FB] dark:bg-[#17152B] text-base sm:text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="create-quest-desc" className="block text-xs font-medium">
                      {t.modals.questDescLabel}
                    </label>
                    <textarea
                      id="create-quest-desc"
                      rows={3}
                      value={questDesc}
                      onChange={(e) => setQuestDesc(e.target.value)}
                      className="w-full p-3 rounded-xl border border-black/10 dark:border-white/15 bg-[#F6F6FB] dark:bg-[#17152B] text-base sm:text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label htmlFor="create-quest-scope" className="block text-xs font-medium">
                        {t.modals.questScopeLabel}
                      </label>
                      <select
                        id="create-quest-scope"
                        value={questScope}
                        onChange={(e) => setQuestScope(e.target.value as QuestScope)}
                        className="w-full min-h-[44px] px-3 rounded-xl border border-black/10 dark:border-white/15 bg-[#F6F6FB] dark:bg-[#17152B] text-base sm:text-sm"
                      >
                        <option value="daily">{t.sidequest.filters.daily}</option>
                        <option value="weekly">{t.sidequest.filters.weekly}</option>
                        <option value="global">{t.sidequest.filters.global}</option>
                        <option value="friend">{t.sidequest.filters.friend}</option>
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="create-quest-diff" className="block text-xs font-medium">
                        {t.modals.questDifficultyLabel}
                      </label>
                      <select
                        id="create-quest-diff"
                        value={questDifficulty}
                        onChange={(e) => setQuestDifficulty(e.target.value as QuestDifficulty)}
                        className="w-full min-h-[44px] px-3 rounded-xl border border-black/10 dark:border-white/15 bg-[#F6F6FB] dark:bg-[#17152B] text-base sm:text-sm"
                      >
                        <option value="easy">{t.sidequest.smallChallengeLabel} (+5 XP)</option>
                        <option value="medium">{t.sidequest.grandChallengeLabel} (+25 XP)</option>
                        <option value="hard">{t.sidequest.difficulty.hard} (+25 XP)</option>
                      </select>
                    </div>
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
                    disabled={tab === 'poll' && pollSubmitting}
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
