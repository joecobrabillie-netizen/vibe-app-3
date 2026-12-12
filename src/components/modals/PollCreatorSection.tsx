import { Eye, Lock, Plus, ShieldCheck, Trash2, Users } from 'lucide-react';
import type { TranslationDictionary } from '../../i18n/translations';
import {
  POLL_CATEGORIES,
  POLL_CONTEXT_MAX_LENGTH,
  POLL_DURATIONS,
  POLL_MAX_OPTIONS,
  POLL_MIN_OPTIONS,
  POLL_OPTION_MAX_LENGTH,
  POLL_QUESTION_MAX_LENGTH,
  formatParticipantCountLabel,
  getPollCategoryLabel,
  getPollDurationClosesLabel,
  type PollCategoryId,
  type PollDurationHours,
} from '../../logic/unfilteredPolls';
import type { Locale, Profile, SensitivityLevel } from '../../types/vibe';
import { VibeurBadge } from '../ui/VibeurBadge';

interface PollCreatorSectionProps {
  currentUser: Profile;
  locale: Locale;
  t: TranslationDictionary;
  isMinor: boolean;
  previewMode: boolean;
  onExitPreview: () => void;
  question: string;
  onQuestionChange: (value: string) => void;
  context: string;
  onContextChange: (value: string) => void;
  options: string[];
  onOptionsChange: (options: string[]) => void;
  category: PollCategoryId;
  onCategoryChange: (category: PollCategoryId) => void;
  durationHours: PollDurationHours;
  onDurationChange: (hours: PollDurationHours) => void;
  hideResultsBeforeVote: boolean;
  onHideResultsChange: (hide: boolean) => void;
  sensitivity: SensitivityLevel;
  onSensitivityChange: (sens: SensitivityLevel) => void;
  vibeurBadgeAria: string;
}

export function PollCreatorSection({
  currentUser,
  locale,
  t,
  isMinor,
  previewMode,
  onExitPreview,
  question,
  onQuestionChange,
  context,
  onContextChange,
  options,
  onOptionsChange,
  category,
  onCategoryChange,
  durationHours,
  onDurationChange,
  hideResultsBeforeVote,
  onHideResultsChange,
  sensitivity,
  onSensitivityChange,
  vibeurBadgeAria,
}: PollCreatorSectionProps) {
  const handleOptionEdit = (index: number, value: string) => {
    const next = [...options];
    next[index] = value;
    onOptionsChange(next);
  };

  const handleAddOption = () => {
    if (options.length >= POLL_MAX_OPTIONS) return;
    onOptionsChange([...options, '']);
  };

  const handleRemoveOption = (index: number) => {
    if (options.length <= POLL_MIN_OPTIONS) return;
    onOptionsChange(options.filter((_, idx) => idx !== index));
  };

  if (previewMode) {
    const cleanOptions = options.map((o) => o.trim()).filter(Boolean);
    const closesLabel = getPollDurationClosesLabel(durationHours)[locale];
    const categoryLabel = getPollCategoryLabel(category, locale);

    return (
      <div className="space-y-4" data-testid="poll-preview-panel">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[#14141F] dark:border-white/20 bg-[#FFD659]/35 dark:bg-[#FFD659]/15 px-3.5 py-2.5">
          <span className="text-xs font-bold text-[#14141F] dark:text-[#FFD659]">
            {t.modals.pollPreviewBanner}
          </span>
          <button
            type="button"
            onClick={onExitPreview}
            className="text-xs font-bold underline underline-offset-2 text-[#14141F] dark:text-white cursor-pointer"
          >
            {t.modals.editPoll}
          </button>
        </div>

        <article className="vibe-card rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5 font-bold">
              <span className="text-[#5432D3] dark:text-[#57E6B1]">
                {t.unfiltered.activePollTag}
              </span>
              <span aria-hidden="true" className="text-slate-400">
                ·
              </span>
              <span className="text-[#14141F] dark:text-slate-200">{categoryLabel}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1 font-mono font-semibold tabular-nums">
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{formatParticipantCountLabel(0, locale)}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>{closesLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span className="font-semibold text-[#14141F] dark:text-white inline-flex items-center gap-1">
              <span>
                {t.unfiltered.byCreator} {currentUser.displayName}
              </span>
              <VibeurBadge xp={currentUser.xp} size="sm" ariaLabel={vibeurBadgeAria} />
            </span>
            <span className="font-mono opacity-80">@{currentUser.username}</span>
          </div>

          <div className="space-y-1">
            <h3 className="font-display text-lg font-bold leading-snug text-[#14141F] dark:text-white">
              {question.trim()}
            </h3>
            {context.trim() && (
              <p className="text-xs text-slate-600 dark:text-slate-300">{context.trim()}</p>
            )}
          </div>

          {hideResultsBeforeVote && (
            <div className="rounded-xl border-2 border-[#14141F]/15 dark:border-white/15 bg-[#F4F0FF] dark:bg-[#1E1A36] px-3.5 py-2.5 flex items-center gap-2 text-xs font-medium text-[#14141F] dark:text-slate-200">
              <Lock className="w-3.5 h-3.5 text-[#6E44FF] dark:text-[#A992FF] shrink-0" aria-hidden="true" />
              <span>{t.unfiltered.hiddenResultsNotice}</span>
            </div>
          )}

          <div className="space-y-2">
            {cleanOptions.map((label, idx) => (
              <div
                key={`${idx}-${label}`}
                className="relative w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border-2 border-[#14141F] dark:border-white/25 bg-white dark:bg-[#19172B] flex items-center justify-between gap-3"
              >
                <span className="text-sm font-semibold inline-flex items-center gap-2.5 text-[#14141F] dark:text-white">
                  <span
                    aria-hidden="true"
                    className="w-4 h-4 rounded border-2 border-[#14141F]/50 dark:border-white/30 shrink-0"
                  />
                  <span>{label}</span>
                </span>
                {hideResultsBeforeVote ? (
                  <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                ) : (
                  <span className="font-mono text-xs font-bold tabular-nums text-slate-600 dark:text-slate-300">
                    0%
                  </span>
                )}
              </div>
            ))}
          </div>

          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
            {hideResultsBeforeVote ? t.unfiltered.votePrompt : t.unfiltered.openResultsNotice}
          </p>
        </article>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Creator Attribution Strip */}
      <div className="flex items-center justify-between gap-2 rounded-xl border-2 border-[#14141F]/15 dark:border-white/15 bg-[#FAF6F0] dark:bg-[#17152B] px-3 py-2 text-xs">
        <span className="text-slate-600 dark:text-slate-300">
          {t.modals.pollCreatorAttribution}{' '}
          <strong className="text-[#14141F] dark:text-white inline-flex items-center gap-1">
            <span>{currentUser.displayName}</span>
            <VibeurBadge xp={currentUser.xp} size="sm" ariaLabel={vibeurBadgeAria} />
          </strong>{' '}
          <span className="font-mono opacity-80">@{currentUser.username}</span>
        </span>
      </div>

      {/* Question */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="create-poll-question" className="block text-xs font-bold">
            {t.modals.pollQuestionLabel}
          </label>
          <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
            {question.length}/{POLL_QUESTION_MAX_LENGTH}
          </span>
        </div>
        <textarea
          id="create-poll-question"
          rows={2}
          maxLength={POLL_QUESTION_MAX_LENGTH}
          value={question}
          onChange={(e) => onQuestionChange(e.target.value)}
          placeholder={t.modals.pollQuestionPlaceholder}
          className="w-full p-3 rounded-xl border-2 border-[#14141F] dark:border-white/20 bg-white dark:bg-[#17152B] text-base sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#6E44FF]"
        />
      </div>

      {/* Optional Context */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="create-poll-context" className="block text-xs font-bold">
            {t.modals.pollContextLabel}
          </label>
          <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
            {context.length}/{POLL_CONTEXT_MAX_LENGTH}
          </span>
        </div>
        <input
          id="create-poll-context"
          type="text"
          maxLength={POLL_CONTEXT_MAX_LENGTH}
          value={context}
          onChange={(e) => onContextChange(e.target.value)}
          placeholder={t.modals.pollContextPlaceholder}
          className="w-full min-h-[44px] px-3 rounded-xl border-2 border-[#14141F]/25 dark:border-white/15 bg-[#FAF6F0] dark:bg-[#17152B] text-base sm:text-sm focus:outline-none focus:border-[#14141F] dark:focus:border-[#57E6B1]"
        />
      </div>

      {/* Answer Options (2 to 6) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold">{t.modals.pollOptionsLabel}</span>
          <span className="font-mono text-[11px] font-semibold tabular-nums text-slate-600 dark:text-slate-300">
            {options.length}/{POLL_MAX_OPTIONS}
          </span>
        </div>

        <div className="space-y-2">
          {options.map((opt, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="w-7 h-7 rounded-lg border-2 border-[#14141F] dark:border-white/25 bg-[#FFD659]/55 dark:bg-[#25223C] text-xs font-mono font-bold inline-flex items-center justify-center shrink-0"
              >
                {idx + 1}
              </span>
              <label htmlFor={`create-poll-option-${idx}`} className="sr-only">
                {t.modals.pollOptionPlaceholder} {idx + 1}
              </label>
              <input
                id={`create-poll-option-${idx}`}
                type="text"
                maxLength={POLL_OPTION_MAX_LENGTH}
                value={opt}
                onChange={(e) => handleOptionEdit(idx, e.target.value)}
                placeholder={`${t.modals.pollOptionPlaceholder} ${idx + 1}`}
                className="flex-1 min-h-[44px] px-3 rounded-xl border-2 border-[#14141F] dark:border-white/20 bg-white dark:bg-[#17152B] text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#6E44FF]"
              />
              {options.length > POLL_MIN_OPTIONS && (
                <button
                  type="button"
                  onClick={() => handleRemoveOption(idx)}
                  aria-label={`${t.modals.removePollOption} ${idx + 1}`}
                  className="min-h-[44px] min-w-[44px] rounded-xl border-2 border-[#14141F]/25 dark:border-white/20 inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-[#FFE5EA] hover:text-[#C81E4B] hover:border-[#C81E4B] transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
        </div>

        <button
          type="button"
          disabled={options.length >= POLL_MAX_OPTIONS}
          onClick={handleAddOption}
          className="min-h-[44px] px-3.5 py-2 rounded-xl border-2 border-dashed border-[#14141F]/40 dark:border-white/25 text-xs font-bold inline-flex items-center gap-1.5 text-[#14141F] dark:text-slate-200 hover:bg-[#FAF6F0] dark:hover:bg-[#25223C] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t.modals.addPollOption}</span>
        </button>
      </div>

      {/* Category & Duration */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label htmlFor="create-poll-category" className="block text-xs font-bold">
            {t.modals.pollCategoryLabel}
          </label>
          <select
            id="create-poll-category"
            value={category}
            onChange={(e) => onCategoryChange(e.target.value as PollCategoryId)}
            className="w-full min-h-[44px] px-3 rounded-xl border-2 border-[#14141F] dark:border-white/20 bg-white dark:bg-[#17152B] text-base sm:text-sm font-medium"
          >
            {POLL_CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.label[locale]}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="create-poll-duration" className="block text-xs font-bold">
            {t.modals.pollDurationLabel}
          </label>
          <select
            id="create-poll-duration"
            value={durationHours}
            onChange={(e) => onDurationChange(Number(e.target.value) as PollDurationHours)}
            className="w-full min-h-[44px] px-3 rounded-xl border-2 border-[#14141F] dark:border-white/20 bg-white dark:bg-[#17152B] text-base sm:text-sm font-medium"
          >
            {POLL_DURATIONS.map((dur) => (
              <option key={dur.hours} value={dur.hours}>
                {dur.label[locale]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Results Visibility Setting */}
      <div className="space-y-1.5">
        <span className="block text-xs font-bold">{t.modals.pollVisibilityLabel}</span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            aria-pressed={hideResultsBeforeVote}
            onClick={() => onHideResultsChange(true)}
            className={`min-h-[52px] p-3 rounded-xl border-2 text-left transition-[background-color,border-color,box-shadow] duration-150 cursor-pointer ${
              hideResultsBeforeVote
                ? 'bg-[#F4F0FF] dark:bg-[#241F45] border-[#14141F] dark:border-[#A992FF] shadow-[2px_2px_0_#14141F]'
                : 'bg-white dark:bg-[#17152B] border-[#14141F]/25 dark:border-white/15 hover:border-[#14141F]/60'
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#14141F] dark:text-white">
              <Lock className="w-3.5 h-3.5 text-[#6E44FF] dark:text-[#A992FF]" aria-hidden="true" />
              <span>{t.modals.pollVisibilityAfterVote}</span>
            </div>
            <p className="mt-1 text-[11px] leading-snug text-slate-600 dark:text-slate-300">
              {t.modals.pollVisibilityAfterVoteHint}
            </p>
          </button>

          <button
            type="button"
            aria-pressed={!hideResultsBeforeVote}
            onClick={() => onHideResultsChange(false)}
            className={`min-h-[52px] p-3 rounded-xl border-2 text-left transition-[background-color,border-color,box-shadow] duration-150 cursor-pointer ${
              !hideResultsBeforeVote
                ? 'bg-[#ECFFF7] dark:bg-[#172C29] border-[#14141F] dark:border-[#57E6B1] shadow-[2px_2px_0_#14141F]'
                : 'bg-white dark:bg-[#17152B] border-[#14141F]/25 dark:border-white/15 hover:border-[#14141F]/60'
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#14141F] dark:text-white">
              <Eye className="w-3.5 h-3.5 text-[#0D7366] dark:text-[#57E6B1]" aria-hidden="true" />
              <span>{t.modals.pollVisibilityImmediate}</span>
            </div>
            <p className="mt-1 text-[11px] leading-snug text-slate-600 dark:text-slate-300">
              {t.modals.pollVisibilityImmediateHint}
            </p>
          </button>
        </div>
      </div>

      {/* Sensitivity (18-30 only) */}
      {!isMinor && (
        <div className="space-y-1.5">
          <label htmlFor="create-poll-sens" className="block text-xs font-bold">
            {t.modals.sensitivityLabel}
          </label>
          <select
            id="create-poll-sens"
            value={sensitivity}
            onChange={(e) => onSensitivityChange(e.target.value as SensitivityLevel)}
            className="w-full min-h-[44px] px-3 rounded-xl border-2 border-[#14141F]/25 dark:border-white/15 bg-[#FAF6F0] dark:bg-[#17152B] text-base sm:text-sm"
          >
            <option value="standard">{t.modals.sensitivityStandard}</option>
            <option value="mature_18_plus">{t.modals.sensitivityMature}</option>
          </select>
        </div>
      )}

      <div className="flex items-center gap-2 text-[11px] font-medium text-slate-600 dark:text-slate-300 pt-0.5">
        <ShieldCheck className="w-3.5 h-3.5 text-[#0D7366] dark:text-[#57E6B1] shrink-0" aria-hidden="true" />
        <span>{t.modals.pollAntiAbuseHint}</span>
      </div>
    </div>
  );
}
