import { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Search, Sparkles, X } from 'lucide-react';
import { useDialogAccessibility } from '../../hooks/useDialogAccessibility';
import type { TranslationDictionary } from '../../i18n/translations';
import type {
  Community,
  DirectMessageAttachment,
  Locale,
  Post,
  Profile,
} from '../../types/vibe';

interface ShareVibePostModalProps {
  isOpen: boolean;
  posts: Post[];
  profilesById: Map<string, Profile>;
  communitiesById: Map<string, Community>;
  locale: Locale;
  localize: (text: { fr: string; en: string } | string) => string;
  t: TranslationDictionary;
  onClose: () => void;
  onPickPost: (attachment: Extract<DirectMessageAttachment, { kind: 'vibe_post' }>) => void;
}

export function ShareVibePostModal({
  isOpen,
  posts,
  profilesById,
  communitiesById,
  localize,
  t,
  onClose,
  onPickPost,
}: ShareVibePostModalProps) {
  const [query, setQuery] = useState('');
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useDialogAccessibility({
    isOpen,
    onClose,
    containerRef: dialogRef,
  });

  const filteredPosts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts
      .filter((p) => p.status === 'active')
      .filter((p) => {
        if (!q) return true;
        const author = profilesById.get(p.authorId);
        const comm = communitiesById.get(p.communityId);
        const commName = comm ? localize(comm.name) : '';
        const postBody = localize(p.content);
        return (
          postBody.toLowerCase().includes(q) ||
          (author?.displayName.toLowerCase().includes(q) ?? false) ||
          commName.toLowerCase().includes(q)
        );
      })
      .slice(0, 20);
  }, [posts, profilesById, communitiesById, localize, query]);

  if (!isOpen || typeof document === 'undefined') return null;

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
        aria-label={t.messages.sharePostTitle}
        data-testid="dm-share-post-modal"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-3xl border-2 border-[#14141F] dark:border-white/20 bg-white dark:bg-[#191730] shadow-[6px_6px_0_#14141F] dark:shadow-[0_20px_50px_rgba(0,0,0,0.6)] overflow-hidden flex flex-col max-h-[84dvh]"
      >
        <div className="px-4 py-3.5 border-b-2 border-[#14141F]/12 dark:border-white/10 flex items-center justify-between gap-2 bg-[#FAF6F0] dark:bg-[#16142A]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#FF4D79] to-[#8B5CF6] text-white inline-flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </span>
            <h2 className="font-display font-extrabold text-base text-[#14141F] dark:text-white truncate">
              {t.messages.sharePostTitle}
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

        <div className="p-3 pb-2">
          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.messages.sharePostSearch}
              aria-label={t.messages.sharePostSearch}
              className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border-2 border-[#14141F] dark:border-white/15 bg-white dark:bg-[#131222] text-sm font-medium text-[#14141F] dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-2 focus:outline-[#FF4D79]"
            />
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-3 pt-1 space-y-2">
          {filteredPosts.length === 0 ? (
            <p className="py-8 text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
              {t.messages.sharePostEmpty}
            </p>
          ) : (
            filteredPosts.map((post) => {
              const author = profilesById.get(post.authorId);
              const comm = communitiesById.get(post.communityId);
              const communityName = comm ? localize(comm.name) : 'VIBE';
              const authorName = author?.displayName ?? 'VIBE';
              const authorUsername = author?.username ?? 'vibe';
              const previewImage = post.imageUrl;
              const postBody = localize(post.content);

              return (
                <button
                  key={post.id}
                  type="button"
                  data-testid={`dm-pick-post-${post.id}`}
                  onClick={() =>
                    onPickPost({
                      kind: 'vibe_post',
                      postId: post.id,
                      authorId: post.authorId,
                      authorName,
                      authorUsername,
                      communityId: post.communityId,
                      communityName,
                      excerpt: postBody.trim().slice(0, 140),
                      ...(previewImage ? { imageUrl: previewImage } : {}),
                    })
                  }
                  className="w-full text-left p-3 rounded-2xl border-2 border-[#14141F]/15 dark:border-white/12 hover:border-[#FF4D79] bg-[#FAF6F0]/70 dark:bg-[#23203E] flex items-start gap-3 cursor-pointer transition-colors"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#D92662] dark:text-[#FF7A96]">
                      <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">{communityName}</span>
                    </div>
                    <p className="text-xs font-extrabold text-[#14141F] dark:text-white">
                      {authorName}{' '}
                      <span className="font-normal text-slate-500 dark:text-slate-400">
                        @{authorUsername}
                      </span>
                    </p>
                    <p className="text-xs text-slate-700 dark:text-slate-300 line-clamp-2">
                      {postBody}
                    </p>
                  </div>
                  {previewImage && (
                    <img
                      src={previewImage}
                      alt={authorName}
                      className="w-16 h-16 rounded-xl object-cover border border-[#14141F]/25 shrink-0"
                    />
                  )}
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
