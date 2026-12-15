import { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Forward, Search, Send, Shield, X } from 'lucide-react';
import { useDialogAccessibility } from '../../hooks/useDialogAccessibility';
import { getAttachmentPreviewLabel } from '../../logic/chatMedia';
import { canForwardMessageToPartner } from '../../logic/messages';
import { getAgeGroup } from '../../logic/vibeRules';
import type { TranslationDictionary } from '../../i18n/translations';
import type { DirectMessage, Locale, Profile } from '../../types/vibe';

interface ForwardMessageModalProps {
  message: DirectMessage | null;
  currentUser: Profile;
  profiles: Profile[];
  locale: Locale;
  t: TranslationDictionary;
  onClose: () => void;
  onForwardTo: (partnerId: string) => void;
}

export function ForwardMessageModal({
  message,
  currentUser,
  profiles,
  locale,
  t,
  onClose,
  onForwardTo,
}: ForwardMessageModalProps) {
  const [query, setQuery] = useState('');
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useDialogAccessibility({
    isOpen: Boolean(message),
    onClose,
    containerRef: dialogRef,
  });

  const eligibleRecipients = useMemo(() => {
    if (!message) return [];
    const q = query.trim().toLowerCase();
    return profiles.filter((p) => {
      if (p.id === currentUser.id) return false;
      if (!canForwardMessageToPartner(currentUser, p, message)) return false;
      if (!q) return true;
      return (
        p.displayName.toLowerCase().includes(q) ||
        p.username.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q)
      );
    });
  }, [message, profiles, currentUser, query]);

  if (!message || typeof document === 'undefined') return null;

  const previewText =
    message.body.trim() ||
    (message.attachment ? getAttachmentPreviewLabel(message.attachment, locale) : '');

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-[70] bg-[#14141F]/65 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={t.messages.forwardTitle}
        data-testid="dm-forward-modal"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl border-2 border-[#14141F] dark:border-white/20 bg-white dark:bg-[#191730] shadow-[6px_6px_0_#14141F] dark:shadow-[0_20px_50px_rgba(0,0,0,0.6)] overflow-hidden flex flex-col max-h-[82dvh]"
      >
        {/* Header */}
        <div className="px-4 py-3.5 border-b-2 border-[#14141F]/12 dark:border-white/10 flex items-center justify-between gap-2 bg-[#FAF6F0] dark:bg-[#16142A]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#FF4D79] to-[#8B5CF6] text-white inline-flex items-center justify-center shrink-0 border border-[#14141F]/20">
              <Forward className="w-4 h-4" aria-hidden="true" />
            </span>
            <h2 className="font-display font-extrabold text-base text-[#14141F] dark:text-white truncate">
              {t.messages.forwardTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.messages.closeModal}
            className="min-w-[36px] min-h-[36px] rounded-xl border-2 border-[#14141F] dark:border-white/20 bg-white dark:bg-[#23203E] text-[#14141F] dark:text-white inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Message Preview */}
        <div className="px-4 pt-3 pb-2 space-y-2.5">
          <div className="rounded-2xl border-2 border-[#14141F]/15 dark:border-white/12 bg-[#FAF6F0] dark:bg-[#23203E] p-2.5 text-xs text-[#14141F] dark:text-slate-200 line-clamp-3">
            {previewText}
          </div>

          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.messages.forwardSearchPlaceholder}
              aria-label={t.messages.forwardSearchPlaceholder}
              className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border-2 border-[#14141F] dark:border-white/15 bg-white dark:bg-[#131222] text-sm font-medium text-[#14141F] dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-2 focus:outline-[#FF4D79]"
            />
          </div>
        </div>

        {/* Eligible Recipients */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 pt-1 space-y-1.5">
          {eligibleRecipients.length === 0 ? (
            <div className="py-8 px-4 text-center space-y-1.5">
              <Shield className="w-5 h-5 mx-auto text-[#D92662] dark:text-[#FF7A96]" aria-hidden="true" />
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {t.messages.forwardEmpty}
              </p>
            </div>
          ) : (
            eligibleRecipients.map((recipient) => {
              const isMinor = getAgeGroup(recipient.birthDate).ageGroup === '15-17';
              return (
                <button
                  key={recipient.id}
                  type="button"
                  data-testid={`dm-forward-target-${recipient.id}`}
                  onClick={() => onForwardTo(recipient.id)}
                  className="w-full min-h-[52px] p-2.5 rounded-2xl border-2 border-[#14141F]/15 dark:border-white/12 hover:border-[#FF4D79] bg-white dark:bg-[#23203E] flex items-center justify-between gap-3 cursor-pointer transition-colors text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={recipient.avatarUrl}
                      alt={recipient.displayName}
                      className="w-10 h-10 rounded-xl border border-[#14141F]/30 dark:border-white/20 object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-display font-extrabold text-sm text-[#14141F] dark:text-white truncate flex items-center gap-1.5">
                        <span className="truncate">{recipient.displayName}</span>
                        {isMinor && (
                          <Shield
                            className="w-3.5 h-3.5 text-[#D92662] shrink-0"
                            aria-label={t.messages.minorShieldBadge}
                          />
                        )}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        @{recipient.username}
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-[#FF4D79] to-[#D92662] text-white text-xs font-extrabold inline-flex items-center gap-1 shrink-0">
                    <Send className="w-3 h-3" aria-hidden="true" />
                    <span>{t.messages.send}</span>
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
