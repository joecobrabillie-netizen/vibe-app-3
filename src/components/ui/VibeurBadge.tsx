import { useId } from 'react';
import { Award, Crown, Diamond, Shield, Sparkles, Star } from 'lucide-react';
import { RankTier, VIBEUR_CERTIFICATION_XP } from '../../logic/vibeRules';

export const VIB_CREST_IMAGE =
  '/assets/aistudio/daea1ce3-9f7c-49bf-9412-077b6ba4dc4b_f9345c26.webp';

interface VibeurBadgeProps {
  xp?: number;
  certified?: boolean;
  label?: string;
  showLabel?: boolean;
  size?: 'sm' | 'md' | 'lg';
  ariaLabel?: string;
}

export function VibeurBadge({
  xp = 0,
  certified,
  label = 'VIBEUR',
  showLabel = false,
  size = 'sm',
  ariaLabel = 'Certifié VIBEUR',
}: VibeurBadgeProps) {
  const isCertified = certified ?? xp >= VIBEUR_CERTIFICATION_XP;
  const gradientId = useId();

  if (!isCertified) return null;

  const iconSize =
    size === 'lg' ? 'w-6 h-6' : size === 'md' ? 'w-5 h-5' : 'w-4 h-4';

  return (
    <span
      className="inline-flex items-center gap-1.5 align-middle shrink-0"
      title={ariaLabel}
      aria-label={ariaLabel}
    >
      <span
        className={`relative inline-flex items-center justify-center ${iconSize} rounded-full shadow-none md:shadow-[0_0_12px_rgba(255,77,141,0.75),0_0_20px_rgba(255,138,43,0.45)]`}
      >
        <svg
          viewBox="0 0 24 24"
          className="w-full h-full"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FF3E8A" />
              <stop offset="55%" stopColor="#FF6B5A" />
              <stop offset="100%" stopColor="#FF962E" />
            </linearGradient>
          </defs>
          <path
            d="M12 1.8L14.8 3.5L18.1 3.4L19.6 6.4L22.4 8.3L21.9 11.6L23.2 14.7L20.9 17.1L20.6 20.4L17.4 21.3L15.1 23.6L12 22.3L8.9 23.6L6.6 21.3L3.4 20.4L3.1 17.1L0.8 14.7L2.1 11.6L1.6 8.3L4.4 6.4L5.9 3.4L9.2 3.5L12 1.8Z"
            fill={`url(#${gradientId})`}
            stroke="#14141F"
            strokeWidth="1.2"
          />
          <path
            d="M8.3 12.2L10.8 14.7L15.9 9.4"
            stroke="#FFFFFF"
            strokeWidth="2.35"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      {showLabel && (
        <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#FF3E8A] via-[#FF6B5A] to-[#FF962E] text-white text-[10px] font-extrabold tracking-wider uppercase shadow-[0_2px_10px_rgba(255,77,141,0.35)] border border-[#14141F]">
          {label}
        </span>
      )}
    </span>
  );
}

export function getTierColors(tier: RankTier): {
  bg: string;
  border: string;
  text: string;
  accent: string;
  dotHex: string;
} {
  switch (tier) {
    case 'bronze':
      return {
        bg: 'bg-[#F8ECE1] dark:bg-[#2C1F17]',
        border: 'border-[#B46936]',
        text: 'text-[#844318] dark:text-[#F4B183]',
        accent: 'from-[#CD7F32] to-[#9A5322]',
        dotHex: '#B46936',
      };
    case 'silver':
      return {
        bg: 'bg-[#EEF2F6] dark:bg-[#1E2533]',
        border: 'border-[#64748B]',
        text: 'text-[#334155] dark:text-[#D5DFEE]',
        accent: 'from-[#94A3B8] to-[#475569]',
        dotHex: '#64748B',
      };
    case 'gold':
      return {
        bg: 'bg-[#FFF6D6] dark:bg-[#2D2311]',
        border: 'border-[#D97706]',
        text: 'text-[#854D0E] dark:text-[#FDE047]',
        accent: 'from-[#FACC15] to-[#D97706]',
        dotHex: '#D97706',
      };
    case 'platinum':
      return {
        bg: 'bg-[#E4FAF4] dark:bg-[#142A2C]',
        border: 'border-[#0D9488]',
        text: 'text-[#0F524B] dark:text-[#5EEAD4]',
        accent: 'from-[#2DD4BF] to-[#0284C7]',
        dotHex: '#0D9488',
      };
    case 'diamond':
      return {
        bg: 'bg-[#EAE8FF] dark:bg-[#1F1D3D]',
        border: 'border-[#4F46E5]',
        text: 'text-[#3730A3] dark:text-[#A5B4FC]',
        accent: 'from-[#38BDF8] via-[#4F46E5] to-[#6366F1]',
        dotHex: '#4F46E5',
      };
    case 'master':
      return {
        bg: 'bg-[#F3E8FF] dark:bg-[#2A1940]',
        border: 'border-[#9333EA]',
        text: 'text-[#6B21A8] dark:text-[#E9D5FF]',
        accent: 'from-[#A855F7] via-[#9333EA] to-[#6B21A8]',
        dotHex: '#9333EA',
      };
    case 'vibeur':
      return {
        bg: 'bg-[#FFE4F0] dark:bg-[#33162D]',
        border: 'border-[#FF3E8A]',
        text: 'text-[#B91C5C] dark:text-[#FF9AC4]',
        accent: 'from-[#FF3E8A] via-[#FF6B5A] to-[#FF962E]',
        dotHex: '#FF3E8A',
      };
  }
}

export function RankTierInsignia({
  tier,
  size = 'md',
}: {
  tier: RankTier;
  size?: 'sm' | 'md' | 'lg';
}) {
  const colors = getTierColors(tier);
  const dim =
    size === 'lg'
      ? 'w-14 h-14'
      : size === 'md'
      ? 'w-10 h-10'
      : 'w-8 h-8';

  if (tier === 'vibeur') {
    return (
      <span
        className={`relative inline-flex items-center justify-center ${dim} rounded-2xl overflow-hidden border-2 border-[#FF3E8A] bg-[#14141F] shadow-[2px_2px_0_#14141F] shrink-0`}
      >
        <img
          src={VIB_CREST_IMAGE}
          alt="VIBEUR"
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover scale-110"
        />
      </span>
    );
  }

  const iconClass =
    size === 'lg' ? 'w-7 h-7' : size === 'md' ? 'w-5 h-5' : 'w-4 h-4';

  return (
    <span
      className={`inline-flex items-center justify-center ${dim} rounded-2xl bg-gradient-to-br ${colors.accent} text-white border-2 border-[#14141F] shadow-[2px_2px_0_#14141F] shrink-0`}
      aria-hidden="true"
    >
      {tier === 'master' ? (
        <Star className={iconClass} />
      ) : tier === 'diamond' ? (
        <Diamond className={iconClass} />
      ) : tier === 'platinum' ? (
        <Sparkles className={iconClass} />
      ) : tier === 'gold' ? (
        <Crown className={iconClass} />
      ) : tier === 'silver' ? (
        <Award className={iconClass} />
      ) : (
        <Shield className={iconClass} />
      )}
    </span>
  );
}

