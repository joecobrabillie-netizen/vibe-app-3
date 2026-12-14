import { and, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  completedQuests,
  discoverCommunities,
  discoverCommunityEvents,
  discoverCommunityPosts,
  discoverEventReminders,
  discoverEventRsvps,
  discoverSearchHistory,
  sidequestQuests,
  userBlocks,
  userCommunityMemberships,
  userFriendships,
  userNotifications,
  userProfiles,
  userSafetySettings,
  xpEvents,
} from './schema.ts';
import { ensureSeededLeaderboardData } from './leaderboard.ts';
import { awardVibePointsIdempotent } from './progression.ts';
import { withDbRetry } from '../logic/dbResilience.ts';
import { VIBE_POINT_REWARDS } from '../logic/progression.ts';
import {
  buildRecommendationSections,
  DISCOVER_PAGE_SIZE,
  filterCommunityForAge,
  MAX_DISCOVER_HISTORY_ITEMS,
  normalizeSearchTerm,
  scoreSearchMatch,
  type CommunityDetailResponse,
  type CommunityPrivacyLevel,
  type DiscoverCategory,
  type DiscoverCategoryValue,
  type DiscoverCommunityHit,
  type DiscoverCommunityItem,
  type DiscoverEventHit,
  type DiscoverEventItem,
  type DiscoverEventType,
  type DiscoverPostPreviewItem,
  type DiscoverQuestHit,
  type DiscoverQuestPreviewItem,
  type DiscoverRecommendationSectionId,
  type DiscoverRecommendationsResponse,
  type DiscoverSearchEntityKind,
  type DiscoverSearchHistoryItem,
  type DiscoverSearchResponse,
  type DiscoverSearchSuggestion,
  type DiscoverThemeHit,
  type DiscoverUserHit,
} from '../logic/discover.ts';
import {
  getEventTypeMeta,
  normalizeEventType,
  normalizeReminderLeadMinutes,
  sanitizeEventLocationLabel,
} from '../logic/discoverEvents.ts';
import type { AgeGroup } from '../types/vibe.ts';

interface SeedCommunityDef {
  id: string;
  slug: string;
  nameFr: string;
  nameEn: string;
  descriptionFr: string;
  descriptionEn: string;
  coverUrl: string;
  accentColor: 'violet' | 'mint' | 'coral';
  category: DiscoverCategoryValue;
  interestIds: string[];
  privacyLevel: CommunityPrivacyLevel;
  isMinorSafe: boolean;
  memberCountBase: number;
  activeRecentBase: number;
  daysOld: number;
}

export const DISCOVER_THEMES_CATALOG: Array<{
  id: string;
  labelFr: string;
  labelEn: string;
  category: DiscoverCategoryValue;
}> = [
  { id: 'int_music', labelFr: 'Musique & Prod', labelEn: 'Music & Prod', category: 'music' },
  { id: 'int_design', labelFr: 'Design & Art', labelEn: 'Design & Art', category: 'creative' },
  { id: 'int_photo', labelFr: 'Photo & Cinéma', labelEn: 'Photo & Film', category: 'creative' },
  { id: 'int_tech', labelFr: 'Code & IA Créative', labelEn: 'Creative Tech', category: 'tech' },
  { id: 'int_sport', labelFr: 'Sports Urbains', labelEn: 'Street Sports', category: 'sport' },
  { id: 'int_culture', labelFr: 'Débats & Société', labelEn: 'Culture & Ideas', category: 'culture' },
];

export const SEED_DISCOVER_COMMUNITIES: readonly SeedCommunityDef[] = [
  {
    id: 'comm_synth',
    slug: 'midnight-synths',
    nameFr: 'Midnight Synths',
    nameEn: 'Midnight Synths',
    descriptionFr: 'Échanges de boucles lo-fi, synthés analogiques et jams nocturnes.',
    descriptionEn: 'Lo-fi loops, analog synth patches, and late-night beatmaking sessions.',
    coverUrl: '/src/assets/images/vibe_post_studio_music_1796588027795.jpg',
    accentColor: 'violet',
    category: 'music',
    interestIds: ['int_music'],
    privacyLevel: 'public',
    isMinorSafe: true,
    memberCountBase: 1416,
    activeRecentBase: 184,
    daysOld: 180,
  },
  {
    id: 'comm_visuals',
    slug: 'atelier-print',
    nameFr: 'Atelier Print & Visuels',
    nameEn: 'Print & Visuals Lab',
    descriptionFr: 'Sérigraphie, fanzines, photo argentique et carnets de croquis.',
    descriptionEn: 'Screenprinting, zines, film photography, and shared sketchbooks.',
    coverUrl: '/src/assets/images/vibe_community_art_lab_1796588027921.jpg',
    accentColor: 'mint',
    category: 'creative',
    interestIds: ['int_design', 'int_photo'],
    privacyLevel: 'public',
    isMinorSafe: true,
    memberCountBase: 2173,
    activeRecentBase: 265,
    daysOld: 210,
  },
  {
    id: 'comm_code',
    slug: 'open-builders',
    nameFr: 'Open Builders 15-30',
    nameEn: 'Open Builders 15-30',
    descriptionFr: 'Projets web, hackathons du week-end et design systems.',
    descriptionEn: 'Weekend hackathons, creative coding, and collaborative web builds.',
    coverUrl: '/src/assets/images/comm_banner_builders_1797151368768.jpg',
    accentColor: 'coral',
    category: 'tech',
    interestIds: ['int_tech'],
    privacyLevel: 'public',
    isMinorSafe: true,
    memberCountBase: 975,
    activeRecentBase: 142,
    daysOld: 140,
  },
  {
    id: 'comm_skate',
    slug: 'bitume-horizon',
    nameFr: 'Bitume & Horizon',
    nameEn: 'Asphalt & Horizon',
    descriptionFr: 'Skate, spots urbains, vidéo 60fps et sessions photo au coucher du soleil.',
    descriptionEn: 'Street skating, local spots, 60fps edits, and golden-hour photo sessions.',
    coverUrl: '/src/assets/images/comm_banner_skate_1797151368041.jpg',
    accentColor: 'coral',
    category: 'sport',
    interestIds: ['int_sport', 'int_photo'],
    privacyLevel: 'public',
    isMinorSafe: true,
    memberCountBase: 1640,
    activeRecentBase: 218,
    daysOld: 95,
  },
  {
    id: 'comm_cinema',
    slug: 'cine-club-35mm',
    nameFr: 'Ciné-Club 35mm',
    nameEn: '35mm Cinema Club',
    descriptionFr: 'Courts-métrages indés, projections en plein air et critiques pellicule.',
    descriptionEn: 'Indie short films, rooftop screenings, and 35mm film critiques.',
    coverUrl: '/src/assets/images/comm_banner_cinema_1797151369397.jpg',
    accentColor: 'violet',
    category: 'culture',
    interestIds: ['int_photo', 'int_culture'],
    privacyLevel: 'request_to_join',
    isMinorSafe: true,
    memberCountBase: 840,
    activeRecentBase: 112,
    daysOld: 42,
  },
  {
    id: 'comm_gaming',
    slug: 'pixel-lore',
    nameFr: 'Pixel & Lore Guild',
    nameEn: 'Pixel & Lore Guild',
    descriptionFr: 'Game jams, pixel art, soundtracks chiptune et co-op bienveillante.',
    descriptionEn: 'Indie game jams, pixel art, chiptune OSTs, and cozy co-op nights.',
    coverUrl: '/src/assets/images/comm_banner_gaming_1797151371717.jpg',
    accentColor: 'mint',
    category: 'tech',
    interestIds: ['int_tech', 'int_culture'],
    privacyLevel: 'public',
    isMinorSafe: true,
    memberCountBase: 1890,
    activeRecentBase: 310,
    daysOld: 12,
  },
  {
    id: 'comm_radio',
    slug: 'frequence-locale',
    nameFr: 'Fréquence Locale',
    nameEn: 'Local Frequency',
    descriptionFr: 'Webradios étudiantes, podcasts de quartier et sélections vinyles.',
    descriptionEn: 'Youth community radio, neighborhood podcasts, and curated vinyl sets.',
    coverUrl: '/src/assets/images/comm_banner_radio_1797151369391.jpg',
    accentColor: 'coral',
    category: 'music',
    interestIds: ['int_music', 'int_culture'],
    privacyLevel: 'public',
    isMinorSafe: true,
    memberCountBase: 620,
    activeRecentBase: 94,
    daysOld: 5,
  },
  {
    id: 'comm_makers',
    slug: 'labo-papier',
    nameFr: 'Labo Papier & Objets',
    nameEn: 'Paper & Craft Lab',
    descriptionFr: 'Reliure artisanale, risographie, stickers et micro-éditions collectives.',
    descriptionEn: 'Hand bookbinding, risograph prints, stickers, and small-batch zines.',
    coverUrl: '/src/assets/images/comm_banner_makers_1797151369669.jpg',
    accentColor: 'mint',
    category: 'creative',
    interestIds: ['int_design'],
    privacyLevel: 'request_to_join',
    isMinorSafe: true,
    memberCountBase: 510,
    activeRecentBase: 76,
    daysOld: 2,
  },
  {
    id: 'comm_night_jazz',
    slug: 'afterhours-vinyl',
    nameFr: 'Afterhours Vinyl Club (18+)',
    nameEn: 'Afterhours Vinyl Club (18+)',
    descriptionFr: 'Écoutes nocturnes, jazz électronique et rencontres en salles 18-30 ans.',
    descriptionEn: 'Late-night listening bars, nu-jazz sessions, and 18-30 venue meetups.',
    coverUrl: '',
    accentColor: 'violet',
    category: 'music',
    interestIds: ['int_music', 'int_culture'],
    privacyLevel: 'private',
    isMinorSafe: false,
    memberCountBase: 1120,
    activeRecentBase: 158,
    daysOld: 60,
  },
  {
    id: 'comm_freelance',
    slug: 'studio-inde',
    nameFr: 'Studio Indé & Projets (18+)',
    nameEn: 'Indie Studio & Projects (18+)',
    descriptionFr: 'Retours portfolios, tarifs freelance créatifs et lancements de micro-studios.',
    descriptionEn: 'Portfolio reviews, creative freelance pricing, and micro-studio launches.',
    coverUrl: '',
    accentColor: 'coral',
    category: 'creative',
    interestIds: ['int_design', 'int_tech'],
    privacyLevel: 'request_to_join',
    isMinorSafe: false,
    memberCountBase: 730,
    activeRecentBase: 89,
    daysOld: 8,
  },
];

const EXTRA_SEED_MEMBERSHIPS: Array<{ uid: string; communityIds: string[] }> = [
  { uid: 'demo:user_sora', communityIds: ['comm_cinema', 'comm_makers'] },
  { uid: 'demo:user_leo', communityIds: ['comm_skate', 'comm_gaming'] },
  { uid: 'seed:user_camille', communityIds: ['comm_cinema', 'comm_skate'] },
  { uid: 'seed:user_ines', communityIds: ['comm_makers', 'comm_cinema'] },
  { uid: 'seed:user_noah', communityIds: ['comm_radio', 'comm_night_jazz'] },
  { uid: 'seed:user_chloe', communityIds: ['comm_makers', 'comm_radio'] },
  { uid: 'seed:user_yanis', communityIds: ['comm_gaming', 'comm_freelance'] },
];

const SEED_USER_TAGS: Record<string, string[]> = {
  'demo:user_maya': ['Synthé', 'Lo-fi', 'Photo 35mm', 'Design sonore'],
  'demo:user_leo': ['Skate', 'Photo argentique', 'Code créatif', 'Pixel art'],
  'demo:user_sora': ['Direction artistique', 'Cinéma', 'Zines', 'Sérigraphie'],
  'seed:user_noah': ['Beatmaking', 'Vinyles', 'Radio', 'Analogique'],
  'seed:user_ines': ['Sérigraphie', 'Risographie', 'Typographie', 'Papier'],
  'seed:user_chloe': ['Illustration', 'Synthwave', 'Fanzine', 'Podcast'],
  'seed:user_yanis': ['WebGL', 'Game Jam', 'Design System', 'TypeScript'],
  'seed:user_camille': ['35mm', 'Ciné-Club', 'Skate photo', 'Carnets'],
};

interface SeedEventDef {
  id: string;
  communityId: string;
  creatorUid: string;
  creatorName: string;
  eventType: DiscoverEventType;
  titleFr: string;
  titleEn: string;
  descriptionFr: string;
  descriptionEn: string;
  imageUrl: string;
  locationLabel: string;
  timezone: string;
  supervisionLabelFr: string;
  supervisionLabelEn: string;
  hoursFromNow: number;
  durationHours: number;
  category: DiscoverCategoryValue;
  isMinorSafe: boolean;
  attendeesBase: number;
}

const SEED_DISCOVER_EVENTS: readonly SeedEventDef[] = [
  {
    id: 'evt_synth_jam',
    communityId: 'comm_synth',
    creatorUid: 'demo:user_maya',
    creatorName: 'Maya',
    eventType: 'online_event',
    titleFr: 'Jam Synthé Lo-fi & Sampling en direct',
    titleEn: 'Live Lo-fi Synth & Sampling Jam',
    descriptionFr:
      'Session collaborative de 90 minutes : apporte un patch 92 BPM ou viens écouter les créations en direct.',
    descriptionEn:
      '90-minute collaborative session: bring a 92 BPM patch or tune in to listen live.',
    imageUrl: '/src/assets/images/event_online_jam_1797152125929.jpg',
    locationLabel: 'En ligne · Studio Audio VIBE',
    timezone: 'Europe/Paris',
    supervisionLabelFr: 'Session audio modérée en ligne',
    supervisionLabelEn: 'Moderated online audio session',
    hoursFromNow: 26,
    durationHours: 2,
    category: 'music',
    isMinorSafe: true,
    attendeesBase: 64,
  },
  {
    id: 'evt_print_zine',
    communityId: 'comm_visuals',
    creatorUid: 'demo:user_sora',
    creatorName: 'Sora',
    eventType: 'workshop',
    titleFr: 'Atelier Fanzine & Sérigraphie Express',
    titleEn: 'Express Zine & Screenprint Workshop',
    descriptionFr:
      'Création d’un mini-fanzine A5 en 2 couleurs et partage des planches imprimées étape par étape.',
    descriptionEn:
      'Build a 2-color A5 mini-zine and swap printed spreads step by step with the circle.',
    imageUrl: '/src/assets/images/event_workshop_print_1797152126972.jpg',
    locationLabel: 'Lyon · Tiers-lieu Croix-Rousse & Live',
    timezone: 'Europe/Paris',
    supervisionLabelFr: 'Atelier encadré par l’équipe communautaire',
    supervisionLabelEn: 'Workshop hosted by community moderators',
    hoursFromNow: 50,
    durationHours: 3,
    category: 'creative',
    isMinorSafe: true,
    attendeesBase: 92,
  },
  {
    id: 'evt_builders_sprint',
    communityId: 'comm_code',
    creatorUid: 'demo:user_leo',
    creatorName: 'Léo',
    eventType: 'collective_challenge',
    titleFr: 'Défi Collectif · Accessibilité & Micro-Outils',
    titleEn: 'Collective Challenge · Accessibility & Micro-Tools',
    descriptionFr:
      '48h en équipe pour prototyper un outil web inclusif ou un lecteur audio très lisible.',
    descriptionEn:
      '48 hours in teams to prototype an inclusive web micro-tool or high-contrast audio player.',
    imageUrl: '/src/assets/images/event_collective_challenge_1797152127113.jpg',
    locationLabel: 'En ligne · Espace Équipe Open Builders',
    timezone: 'Europe/Paris',
    supervisionLabelFr: 'Défi encadré · Équipes bienveillantes',
    supervisionLabelEn: 'Supervised team challenge',
    hoursFromNow: 74,
    durationHours: 48,
    category: 'tech',
    isMinorSafe: true,
    attendeesBase: 51,
  },
  {
    id: 'evt_skate_golden',
    communityId: 'comm_skate',
    creatorUid: 'demo:user_leo',
    creatorName: 'Léo',
    eventType: 'supervised_meetup',
    titleFr: 'Rencontre Encadrée · Skate & Photo Heure Dorée',
    titleEn: 'Supervised Meetup · Golden Hour Skate & Photo',
    descriptionFr:
      'Rencontre encadrée dans un parc public municipal avec pellicule 400 ISO et partage photo.',
    descriptionEn:
      'Supervised meetup at a public municipal skate plaza with 400 ISO cameras and friendly swaps.',
    imageUrl: '/src/assets/images/event_supervised_meetup_1797152126188.jpg',
    locationLabel: 'Montréal · Esplanade Parc Laurier (encadré)',
    timezone: 'America/Toronto',
    supervisionLabelFr: 'Lieu public officiel · 2 encadrants vérifiés',
    supervisionLabelEn: 'Official public venue · 2 verified hosts',
    hoursFromNow: 30,
    durationHours: 2,
    category: 'sport',
    isMinorSafe: true,
    attendeesBase: 78,
  },
  {
    id: 'evt_cine_rooftop',
    communityId: 'comm_cinema',
    creatorUid: 'seed:user_camille',
    creatorName: 'Camille',
    eventType: 'supervised_meetup',
    titleFr: 'Projection Publique · Courts-Métrages 35mm',
    titleEn: 'Public Screening · 35mm Indie Shorts',
    descriptionFr:
      'Sélection de 4 courts-métrages réalisés par de jeunes créateurs, suivie d’un échange encadré.',
    descriptionEn:
      'Curated showcase of 4 indie shorts by young creators followed by a moderated Q&A.',
    imageUrl: '/src/assets/images/comm_banner_cinema_1797151369397.jpg',
    locationLabel: 'Paris · Médiathèque Canopée (encadré)',
    timezone: 'Europe/Paris',
    supervisionLabelFr: 'Salle culturelle publique · Accès encadré',
    supervisionLabelEn: 'Public cultural hall · Supervised access',
    hoursFromNow: 96,
    durationHours: 2,
    category: 'culture',
    isMinorSafe: true,
    attendeesBase: 47,
  },
  {
    id: 'evt_pixel_jam',
    communityId: 'comm_gaming',
    creatorUid: 'seed:user_yanis',
    creatorName: 'Yanis',
    eventType: 'creative_contest',
    titleFr: 'Concours Créatif · Weekend Pixel Jam Pastel',
    titleEn: 'Creative Contest · Weekend Pastel Pixel Jam',
    descriptionFr:
      'Crée une planche de sprites ou un mini-jeu jouable en 4 couleurs pastel ce week-end.',
    descriptionEn:
      'Design a sprite sheet or playable micro-game using a strict 4-pastel palette this weekend.',
    imageUrl: '/src/assets/images/event_creative_contest_1797152125682.jpg',
    locationLabel: 'En ligne · Galerie Concours VIBE',
    timezone: 'UTC',
    supervisionLabelFr: 'Vote ouvert & jury communautaire',
    supervisionLabelEn: 'Open voting & community jury',
    hoursFromNow: 44,
    durationHours: 36,
    category: 'tech',
    isMinorSafe: true,
    attendeesBase: 118,
  },
  {
    id: 'evt_radio_openmic',
    communityId: 'comm_radio',
    creatorUid: 'seed:user_chloe',
    creatorName: 'Chloé',
    eventType: 'online_event',
    titleFr: 'Antenne Libre en direct : Chroniques & Vinyles',
    titleEn: 'Live Open Airwaves: Chronicles & Vinyl',
    descriptionFr:
      'Émission participative de 60 minutes dédiée aux découvertes musicales indépendantes.',
    descriptionEn: '60-minute live community broadcast spotlighting independent bedroom producers.',
    imageUrl: '/src/assets/images/comm_banner_radio_1797151369391.jpg',
    locationLabel: 'En ligne · Webradio Fréquence Locale',
    timezone: 'Europe/Paris',
    supervisionLabelFr: 'Diffusion modérée en direct',
    supervisionLabelEn: 'Moderated live broadcast',
    hoursFromNow: 18,
    durationHours: 1,
    category: 'music',
    isMinorSafe: true,
    attendeesBase: 39,
  },
  {
    id: 'evt_makers_riso',
    communityId: 'comm_makers',
    creatorUid: 'seed:user_ines',
    creatorName: 'Inès',
    eventType: 'workshop',
    titleFr: 'Atelier Pliage Zine & Stickers Risographie',
    titleEn: 'Zine Folding & Risograph Stickers Workshop',
    descriptionFr:
      'Apprends à plier un mini-zine 8 pages sans colle et découvre les encres végétales.',
    descriptionEn: 'Learn glueless 8-page zine folding and explore soy-based riso color layering.',
    imageUrl: '/src/assets/images/comm_banner_makers_1797151369669.jpg',
    locationLabel: 'Marseille · Centre Culturel & Visio VIBE',
    timezone: 'Europe/Paris',
    supervisionLabelFr: 'Atelier pratique encadré',
    supervisionLabelEn: 'Supervised hands-on workshop',
    hoursFromNow: 68,
    durationHours: 2,
    category: 'creative',
    isMinorSafe: true,
    attendeesBase: 34,
  },
  {
    id: 'evt_night_vinyl_18',
    communityId: 'comm_night_jazz',
    creatorUid: 'seed:user_noah',
    creatorName: 'Noah',
    eventType: 'supervised_meetup',
    titleFr: 'Listening Session Nocturne Nu-Jazz (18+)',
    titleEn: 'Late-Night Nu-Jazz Listening Session (18+)',
    descriptionFr:
      'Écoute intégrale d’albums nu-jazz en salle culturelle partenaire, réservée aux 18-30 ans.',
    descriptionEn:
      'Full-album nu-jazz listening session in a partner cultural venue, reserved for 18-30 adults.',
    imageUrl: '/src/assets/images/event_online_jam_1797152125929.jpg',
    locationLabel: 'Paris · Salle Culturelle Hi-Fi (18+)',
    timezone: 'Europe/Paris',
    supervisionLabelFr: 'Établissement culturel public · 18-30 ans',
    supervisionLabelEn: 'Public cultural venue · 18-30 only',
    hoursFromNow: 120,
    durationHours: 4,
    category: 'music',
    isMinorSafe: false,
    attendeesBase: 56,
  },
];

interface SeedPostDef {
  id: string;
  communityId: string;
  authorUid: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatarUrl: string;
  contentFr: string;
  contentEn: string;
  imageUrl: string;
  reactionsCount: number;
  commentsCount: number;
  sensitivity: 'standard' | 'mature_18_plus';
  hoursAgo: number;
}

const SEED_DISCOVER_POSTS: readonly SeedPostDef[] = [
  {
    id: 'dpost_synth_1',
    communityId: 'comm_synth',
    authorUid: 'demo:user_maya',
    authorId: 'user_maya',
    authorName: 'Maya',
    authorUsername: 'maya.studio',
    authorAvatarUrl: '/src/assets/images/avatar_maya_1796588028028.jpg',
    contentFr: 'Session tardive sur un patch ambient à 92 BPM. Qui veut poser une ligne de basse dessus ce week-end ?',
    contentEn: 'Late session building a 92 BPM ambient synth patch. Anyone up for adding bass this weekend?',
    imageUrl: '/src/assets/images/vibe_post_studio_music_1796588027795.jpg',
    reactionsCount: 64,
    commentsCount: 11,
    sensitivity: 'standard',
    hoursAgo: 2,
  },
  {
    id: 'dpost_synth_2',
    communityId: 'comm_synth',
    authorUid: 'seed:user_noah',
    authorId: 'user_noah',
    authorName: 'Noah',
    authorUsername: 'noah.bpm',
    authorAvatarUrl: '/assets/avatars/avatar_noah.svg',
    contentFr: 'Pack de 12 boucles batterie passées sur cassette TDK mis à disposition pour la jam de demain.',
    contentEn: 'Dropped a pack of 12 tape-saturated drum loops for tomorrow night’s jam.',
    imageUrl: '',
    reactionsCount: 41,
    commentsCount: 7,
    sensitivity: 'standard',
    hoursAgo: 9,
  },
  {
    id: 'dpost_visuals_1',
    communityId: 'comm_visuals',
    authorUid: 'demo:user_sora',
    authorId: 'user_sora',
    authorName: 'Sora',
    authorUsername: 'sora.mod',
    authorAvatarUrl: '/src/assets/images/avatar_sora_1796588028564.jpg',
    contentFr: 'On prépare un fanzine collectif sur les tiers-lieux créatifs. Envoyez vos planches avant vendredi !',
    contentEn: 'Curating a collaborative zine on youth-run creative third places. Send spreads before Friday!',
    imageUrl: '/src/assets/images/vibe_community_art_lab_1796588027921.jpg',
    reactionsCount: 89,
    commentsCount: 15,
    sensitivity: 'standard',
    hoursAgo: 5,
  },
  {
    id: 'dpost_code_1',
    communityId: 'comm_code',
    authorUid: 'demo:user_leo',
    authorId: 'user_leo',
    authorName: 'Léo',
    authorUsername: 'leo.skates',
    authorAvatarUrl: '/src/assets/images/avatar_leo_1796588028238.jpg',
    contentFr: 'Premier prototype de lecteur audio minimaliste à gros contraste codé après les cours.',
    contentEn: 'First prototype of a high-contrast minimalist audio player coded after school.',
    imageUrl: '/src/assets/images/comm_banner_builders_1797151368768.jpg',
    reactionsCount: 45,
    commentsCount: 9,
    sensitivity: 'standard',
    hoursAgo: 7,
  },
  {
    id: 'dpost_skate_1',
    communityId: 'comm_skate',
    authorUid: 'demo:user_leo',
    authorId: 'user_leo',
    authorName: 'Léo',
    authorUsername: 'leo.skates',
    authorAvatarUrl: '/src/assets/images/avatar_leo_1796588028238.jpg',
    contentFr: 'Lumière dorée incroyable au bowl ce soir — j’ai shooté toute une pellicule Ilford HP5.',
    contentEn: 'Incredible golden-hour light at the concrete bowl tonight — shot a whole roll of Ilford HP5.',
    imageUrl: '/src/assets/images/comm_banner_skate_1797151368041.jpg',
    reactionsCount: 73,
    commentsCount: 14,
    sensitivity: 'standard',
    hoursAgo: 4,
  },
  {
    id: 'dpost_cinema_1',
    communityId: 'comm_cinema',
    authorUid: 'seed:user_camille',
    authorId: 'user_camille',
    authorName: 'Camille',
    authorUsername: 'camille.film',
    authorAvatarUrl: '/assets/avatars/avatar_camille.svg',
    contentFr: 'Liste des 5 plans d’ouverture les plus marquants du cinéma indépendant européen cette décennie.',
    contentEn: 'Top 5 most memorable opening shots in European indie cinema this decade.',
    imageUrl: '/src/assets/images/comm_banner_cinema_1797151369397.jpg',
    reactionsCount: 52,
    commentsCount: 12,
    sensitivity: 'standard',
    hoursAgo: 6,
  },
  {
    id: 'dpost_gaming_1',
    communityId: 'comm_gaming',
    authorUid: 'seed:user_yanis',
    authorId: 'user_yanis',
    authorName: 'Yanis',
    authorUsername: 'yanis.dev',
    authorAvatarUrl: '/assets/avatars/avatar_yanis.svg',
    contentFr: 'Nouveau shader CRT pastel prêt pour la Pixel Jam de samedi — zéro flou, 60 FPS garantis.',
    contentEn: 'New pastel CRT shader ready for Saturday’s Pixel Jam — crisp scanlines at 60 FPS.',
    imageUrl: '/src/assets/images/comm_banner_gaming_1797151371717.jpg',
    reactionsCount: 98,
    commentsCount: 19,
    sensitivity: 'standard',
    hoursAgo: 1,
  },
  {
    id: 'dpost_radio_1',
    communityId: 'comm_radio',
    authorUid: 'seed:user_chloe',
    authorId: 'user_chloe',
    authorName: 'Chloé',
    authorUsername: 'chloe.zine',
    authorAvatarUrl: '/assets/avatars/avatar_chloe.svg',
    contentFr: 'Replay de l’émission de mardi dispo : 8 artistes de la communauté mis à l’honneur !',
    contentEn: 'Tuesday’s community broadcast replay is up — spotlighting 8 bedroom producers!',
    imageUrl: '/src/assets/images/comm_banner_radio_1797151369391.jpg',
    reactionsCount: 37,
    commentsCount: 6,
    sensitivity: 'standard',
    hoursAgo: 11,
  },
  {
    id: 'dpost_makers_1',
    communityId: 'comm_makers',
    authorUid: 'seed:user_ines',
    authorId: 'user_ines',
    authorName: 'Inès',
    authorUsername: 'ines.print',
    authorAvatarUrl: '/assets/avatars/avatar_ines.svg',
    contentFr: 'Nouveaux rouleaux menthe & corail testés sur papier recyclé 250g, le rendu mat est parfait.',
    contentEn: 'Tested mint and coral riso inks on 250gsm recycled stock — crisp matte finish.',
    imageUrl: '/src/assets/images/comm_banner_makers_1797151369669.jpg',
    reactionsCount: 49,
    commentsCount: 8,
    sensitivity: 'standard',
    hoursAgo: 3,
  },
  {
    id: 'dpost_night_1',
    communityId: 'comm_night_jazz',
    authorUid: 'seed:user_noah',
    authorId: 'user_noah',
    authorName: 'Noah',
    authorUsername: 'noah.bpm',
    authorAvatarUrl: '/assets/avatars/avatar_noah.svg',
    contentFr: 'Sélection tardive 18-30 : trois pressages japonais à découvrir ce vendredi soir.',
    contentEn: 'Late 18-30 listening pick: three Japanese jazz pressings for Friday night.',
    imageUrl: '',
    reactionsCount: 33,
    commentsCount: 5,
    sensitivity: 'mature_18_plus',
    hoursAgo: 8,
  },
];

let discoverSeedPromise: Promise<void> | null = null;

export async function ensureSeededDiscoverData(): Promise<void> {
  if (!discoverSeedPromise) {
    discoverSeedPromise = (async () => {
      await ensureSeededLeaderboardData();

      await withDbRetry(async () => {
        const nowMs = Date.now();

        for (const c of SEED_DISCOVER_COMMUNITIES) {
          const createdAt = new Date(nowMs - c.daysOld * 86_400_000);
          await db
            .insert(discoverCommunities)
            .values({
              id: c.id,
              slug: c.slug,
              nameFr: c.nameFr,
              nameEn: c.nameEn,
              descriptionFr: c.descriptionFr,
              descriptionEn: c.descriptionEn,
              coverUrl: c.coverUrl,
              accentColor: c.accentColor,
              category: c.category,
              interestIdsJson: c.interestIds,
              privacyLevel: c.privacyLevel,
              isMinorSafe: c.isMinorSafe,
              memberCountBase: c.memberCountBase,
              activeRecentBase: c.activeRecentBase,
              createdAt,
              updatedAt: createdAt,
            })
            .onConflictDoNothing({ target: discoverCommunities.id });
        }

        for (const extra of EXTRA_SEED_MEMBERSHIPS) {
          for (const communityId of extra.communityIds) {
            await db
              .insert(userCommunityMemberships)
              .values({ uid: extra.uid, communityId })
              .onConflictDoNothing({
                target: [userCommunityMemberships.uid, userCommunityMemberships.communityId],
              });
          }
        }

        for (const [uid, tags] of Object.entries(SEED_USER_TAGS)) {
          await db
            .update(userProfiles)
            .set({ interestTags: tags })
            .where(
              and(
                eq(userProfiles.uid, uid),
                sql`jsonb_array_length(${userProfiles.interestTags}) = 0`
              )
            );
        }

        for (const evt of SEED_DISCOVER_EVENTS) {
          const startsAt = new Date(nowMs + evt.hoursFromNow * 3_600_000);
          const endsAt = new Date(startsAt.getTime() + evt.durationHours * 3_600_000);
          await db
            .insert(discoverCommunityEvents)
            .values({
              id: evt.id,
              communityId: evt.communityId,
              creatorUid: evt.creatorUid,
              creatorName: evt.creatorName,
              eventType: evt.eventType,
              titleFr: evt.titleFr,
              titleEn: evt.titleEn,
              descriptionFr: evt.descriptionFr,
              descriptionEn: evt.descriptionEn,
              imageUrl: evt.imageUrl,
              locationLabel: evt.locationLabel,
              timezone: evt.timezone,
              supervisionLabelFr: evt.supervisionLabelFr,
              supervisionLabelEn: evt.supervisionLabelEn,
              startsAt,
              endsAt,
              category: evt.category,
              isMinorSafe: evt.isMinorSafe,
              attendeesBase: evt.attendeesBase,
            })
            .onConflictDoUpdate({
              target: discoverCommunityEvents.id,
              set: {
                creatorUid: evt.creatorUid,
                creatorName: evt.creatorName,
                eventType: evt.eventType,
                titleFr: evt.titleFr,
                titleEn: evt.titleEn,
                descriptionFr: evt.descriptionFr,
                descriptionEn: evt.descriptionEn,
                imageUrl: evt.imageUrl,
                locationLabel: evt.locationLabel,
                timezone: evt.timezone,
                supervisionLabelFr: evt.supervisionLabelFr,
                supervisionLabelEn: evt.supervisionLabelEn,
              },
            });
        }

        for (const post of SEED_DISCOVER_POSTS) {
          const createdAt = new Date(nowMs - post.hoursAgo * 3_600_000);
          await db
            .insert(discoverCommunityPosts)
            .values({
              id: post.id,
              communityId: post.communityId,
              authorUid: post.authorUid,
              authorId: post.authorId,
              authorName: post.authorName,
              authorUsername: post.authorUsername,
              authorAvatarUrl: post.authorAvatarUrl,
              contentFr: post.contentFr,
              contentEn: post.contentEn,
              imageUrl: post.imageUrl,
              reactionsCount: post.reactionsCount,
              commentsCount: post.commentsCount,
              sensitivity: post.sensitivity,
              createdAt,
            })
            .onConflictDoNothing({ target: discoverCommunityPosts.id });
        }
      });
    })().catch((err) => {
      discoverSeedPromise = null;
      throw err;
    });
  }
  return discoverSeedPromise;
}

function normalizeDisplayProfileId(uid: string): string {
  if (uid.startsWith('demo:')) return uid.slice(5);
  if (uid.startsWith('seed:')) return uid.slice(5);
  return uid;
}

async function getBlockedUidsForViewer(viewerUid: string | null): Promise<Set<string>> {
  if (!viewerUid) return new Set();
  const rows = await withDbRetry(() =>
    db
      .select({ uid: userBlocks.uid, blockedUserId: userBlocks.blockedUserId })
      .from(userBlocks)
      .where(or(eq(userBlocks.uid, viewerUid), eq(userBlocks.blockedUserId, viewerUid)))
  );
  const blocked = new Set<string>();
  for (const r of rows) {
    if (r.uid === viewerUid) blocked.add(r.blockedUserId);
    if (r.blockedUserId === viewerUid) blocked.add(r.uid);
  }
  return blocked;
}

function mapCommunityRowToItem(
  row: typeof discoverCommunities.$inferSelect,
  extra: {
    dbMembersCount: number;
    recentPostsCount: number;
    upcomingEventsCount: number;
  }
): DiscoverCommunityItem {
  return {
    id: row.id,
    slug: row.slug,
    nameFr: row.nameFr,
    nameEn: row.nameEn,
    descriptionFr: row.descriptionFr,
    descriptionEn: row.descriptionEn,
    coverUrl: row.coverUrl,
    accentColor:
      row.accentColor === 'mint' || row.accentColor === 'coral' ? row.accentColor : 'violet',
    category: (['creative', 'music', 'tech', 'sport', 'culture'].includes(row.category)
      ? row.category
      : 'creative') as DiscoverCategoryValue,
    interestIds: Array.isArray(row.interestIdsJson) ? row.interestIdsJson : [],
    privacyLevel:
      row.privacyLevel === 'request_to_join' || row.privacyLevel === 'private'
        ? row.privacyLevel
        : 'public',
    isMinorSafe: row.isMinorSafe,
    memberCount: row.memberCountBase + extra.dbMembersCount,
    activeMembersRecent: row.activeRecentBase + extra.recentPostsCount * 2,
    recentPostsCount: extra.recentPostsCount,
    upcomingEventsCount: extra.upcomingEventsCount,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listDiscoverCommunitiesFromDb(
  viewerAgeGroup: AgeGroup
): Promise<DiscoverCommunityItem[]> {
  await ensureSeededDiscoverData();
  const [commRows, membershipCounts, postCounts, eventCounts] = await withDbRetry(() =>
    Promise.all([
      db
        .select()
        .from(discoverCommunities)
        .where(viewerAgeGroup === '15-17' ? eq(discoverCommunities.isMinorSafe, true) : undefined),
      db
        .select({
          communityId: userCommunityMemberships.communityId,
          count: sql<number>`count(*)::int`,
        })
        .from(userCommunityMemberships)
        .groupBy(userCommunityMemberships.communityId),
      db
        .select({
          communityId: discoverCommunityPosts.communityId,
          count: sql<number>`count(*)::int`,
        })
        .from(discoverCommunityPosts)
        .groupBy(discoverCommunityPosts.communityId),
      db
        .select({
          communityId: discoverCommunityEvents.communityId,
          count: sql<number>`count(*)::int`,
        })
        .from(discoverCommunityEvents)
        .groupBy(discoverCommunityEvents.communityId),
    ])
  );

  const memberCountMap = new Map(membershipCounts.map((r) => [r.communityId, Number(r.count) || 0]));
  const postCountMap = new Map(postCounts.map((r) => [r.communityId, Number(r.count) || 0]));
  const eventCountMap = new Map(eventCounts.map((r) => [r.communityId, Number(r.count) || 0]));

  return commRows
    .filter((row) => filterCommunityForAge({ isMinorSafe: row.isMinorSafe }, viewerAgeGroup))
    .map((row) =>
      mapCommunityRowToItem(row, {
        dbMembersCount: memberCountMap.get(row.id) ?? 0,
        recentPostsCount: postCountMap.get(row.id) ?? 0,
        upcomingEventsCount: eventCountMap.get(row.id) ?? 0,
      })
    );
}

export async function searchDiscoverInDb(params: {
  viewerUid: string | null;
  viewerAgeGroup: AgeGroup;
  rawQuery: string;
  category?: DiscoverCategory;
  limitPerType?: number;
}): Promise<DiscoverSearchResponse> {
  await ensureSeededDiscoverData();

  const rawQuery = params.rawQuery.trim();
  const normQuery = normalizeSearchTerm(rawQuery);
  const limitPerType = Math.max(1, Math.min(12, params.limitPerType ?? 6));

  if (!normQuery) {
    return {
      query: rawQuery,
      totalCount: 0,
      suggestions: [],
      communities: [],
      users: [],
      themes: [],
      quests: [],
      events: [],
    };
  }

  const pattern = `%${rawQuery}%`;
  const normPattern = `%${normQuery}%`;
  const blockedUids = await getBlockedUidsForViewer(params.viewerUid);

  // Bounded parameterized SQL queries — never loads entire tables on keystrokes
  const [commRows, userRows, questRows, eventRows] = await withDbRetry(() =>
    Promise.all([
      db
        .select()
        .from(discoverCommunities)
        .where(
          and(
            params.viewerAgeGroup === '15-17'
              ? eq(discoverCommunities.isMinorSafe, true)
              : undefined,
            params.category && params.category !== 'all'
              ? eq(discoverCommunities.category, params.category)
              : undefined,
            or(
              ilike(discoverCommunities.nameFr, pattern),
              ilike(discoverCommunities.nameEn, pattern),
              ilike(discoverCommunities.slug, normPattern),
              ilike(discoverCommunities.descriptionFr, pattern),
              ilike(discoverCommunities.descriptionEn, pattern),
              ilike(discoverCommunities.category, normPattern)
            )
          )
        )
        .limit(12),
      db
        .select({
          uid: userProfiles.uid,
          username: userProfiles.username,
          displayName: userProfiles.displayName,
          bio: userProfiles.bio,
          avatarUrl: userProfiles.avatarUrl,
          locationLabel: userProfiles.locationLabel,
          interestTags: userProfiles.interestTags,
        })
        .from(userProfiles)
        .where(
          or(
            ilike(userProfiles.displayName, pattern),
            ilike(userProfiles.username, normPattern),
            ilike(userProfiles.bio, pattern),
            ilike(userProfiles.locationLabel, pattern),
            sql`${userProfiles.interestTags}::text ILIKE ${pattern}`
          )
        )
        .limit(12),
      db
        .select()
        .from(sidequestQuests)
        .where(
          and(
            eq(sidequestQuests.isArchived, false),
            or(
              ilike(sidequestQuests.titleFr, pattern),
              ilike(sidequestQuests.titleEn, pattern),
              ilike(sidequestQuests.descriptionFr, pattern),
              ilike(sidequestQuests.descriptionEn, pattern),
              ilike(sidequestQuests.category, pattern)
            )
          )
        )
        .limit(12),
      db
        .select()
        .from(discoverCommunityEvents)
        .where(
          and(
            params.viewerAgeGroup === '15-17'
              ? eq(discoverCommunityEvents.isMinorSafe, true)
              : undefined,
            params.category && params.category !== 'all'
              ? eq(discoverCommunityEvents.category, params.category)
              : undefined,
            or(
              ilike(discoverCommunityEvents.titleFr, pattern),
              ilike(discoverCommunityEvents.titleEn, pattern),
              ilike(discoverCommunityEvents.descriptionFr, pattern),
              ilike(discoverCommunityEvents.descriptionEn, pattern),
              ilike(discoverCommunityEvents.locationLabel, pattern)
            )
          )
        )
        .limit(12),
    ])
  );

  // Enrich only matched communities, users, and events with small aggregate queries
  const matchedCommIds = Array.from(
    new Set([
      ...commRows.map((c) => c.id),
      ...eventRows.map((e) => e.communityId),
    ])
  );
  const matchedUserUids = userRows.map((u) => u.uid);
  const matchedEventIds = eventRows.map((e) => e.id);

  const [commLookupRows, memberCounts, postCounts, eventCounts, userXpRows, rsvpCounts, viewerRsvps] =
    await withDbRetry(() =>
      Promise.all([
        matchedCommIds.length > 0
          ? db
              .select({
                id: discoverCommunities.id,
                nameFr: discoverCommunities.nameFr,
                nameEn: discoverCommunities.nameEn,
              })
              .from(discoverCommunities)
              .where(inArray(discoverCommunities.id, matchedCommIds))
          : Promise.resolve([]),
        commRows.length > 0
          ? db
              .select({
                communityId: userCommunityMemberships.communityId,
                count: sql<number>`count(*)::int`,
              })
              .from(userCommunityMemberships)
              .where(inArray(userCommunityMemberships.communityId, commRows.map((c) => c.id)))
              .groupBy(userCommunityMemberships.communityId)
          : Promise.resolve([]),
        commRows.length > 0
          ? db
              .select({
                communityId: discoverCommunityPosts.communityId,
                count: sql<number>`count(*)::int`,
              })
              .from(discoverCommunityPosts)
              .where(inArray(discoverCommunityPosts.communityId, commRows.map((c) => c.id)))
              .groupBy(discoverCommunityPosts.communityId)
          : Promise.resolve([]),
        commRows.length > 0
          ? db
              .select({
                communityId: discoverCommunityEvents.communityId,
                count: sql<number>`count(*)::int`,
              })
              .from(discoverCommunityEvents)
              .where(inArray(discoverCommunityEvents.communityId, commRows.map((c) => c.id)))
              .groupBy(discoverCommunityEvents.communityId)
          : Promise.resolve([]),
        matchedUserUids.length > 0
          ? db
              .select({
                uid: xpEvents.uid,
                totalXp: sql<number>`coalesce(sum(${xpEvents.xpAmount}), 0)::int`,
              })
              .from(xpEvents)
              .where(inArray(xpEvents.uid, matchedUserUids))
              .groupBy(xpEvents.uid)
          : Promise.resolve([]),
        matchedEventIds.length > 0
          ? db
              .select({
                eventId: discoverEventRsvps.eventId,
                count: sql<number>`count(*)::int`,
              })
              .from(discoverEventRsvps)
              .where(inArray(discoverEventRsvps.eventId, matchedEventIds))
              .groupBy(discoverEventRsvps.eventId)
          : Promise.resolve([]),
        params.viewerUid && matchedEventIds.length > 0
          ? db
              .select({ eventId: discoverEventRsvps.eventId })
              .from(discoverEventRsvps)
              .where(
                and(
                  eq(discoverEventRsvps.uid, params.viewerUid),
                  inArray(discoverEventRsvps.eventId, matchedEventIds)
                )
              )
          : Promise.resolve([]),
      ])
    );

  const commNamesMap = new Map(commLookupRows.map((r) => [r.id, r]));
  const memberCountMap = new Map(memberCounts.map((r) => [r.communityId, Number(r.count) || 0]));
  const postCountMap = new Map(postCounts.map((r) => [r.communityId, Number(r.count) || 0]));
  const eventCountMap = new Map(eventCounts.map((r) => [r.communityId, Number(r.count) || 0]));
  const userXpMap = new Map(userXpRows.map((r) => [r.uid, Number(r.totalXp) || 0]));
  const rsvpCountMap = new Map(rsvpCounts.map((r) => [r.eventId, Number(r.count) || 0]));
  const viewerRsvpSet = new Set(viewerRsvps.map((r) => r.eventId));

  // Score & rank Communities
  const communities: DiscoverCommunityHit[] = commRows
    .filter((row) => filterCommunityForAge({ isMinorSafe: row.isMinorSafe }, params.viewerAgeGroup))
    .map((row) => {
      const item = mapCommunityRowToItem(row, {
        dbMembersCount: memberCountMap.get(row.id) ?? 0,
        recentPostsCount: postCountMap.get(row.id) ?? 0,
        upcomingEventsCount: eventCountMap.get(row.id) ?? 0,
      });
      const score = scoreSearchMatch(rawQuery, [
        { value: row.nameFr, weight: 3.4 },
        { value: row.nameEn, weight: 3.4 },
        { value: row.slug, weight: 3.0 },
        { value: row.category, weight: 1.8 },
        { value: row.descriptionFr, weight: 1.2 },
        { value: row.descriptionEn, weight: 1.2 },
      ]);
      return { ...item, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || b.memberCount - a.memberCount)
    .slice(0, limitPerType);

  // Score & rank Users (excluding blocked profiles)
  const users: DiscoverUserHit[] = userRows
    .filter((row) => {
      const pid = normalizeDisplayProfileId(row.uid);
      return !blockedUids.has(row.uid) && !blockedUids.has(pid);
    })
    .map((row) => {
      const tags = Array.isArray(row.interestTags) ? row.interestTags : [];
      const score = scoreSearchMatch(rawQuery, [
        { value: row.displayName, weight: 3.5 },
        { value: row.username, weight: 3.2 },
        { value: tags.join(' '), weight: 2.0 },
        { value: row.locationLabel, weight: 1.5 },
        { value: row.bio, weight: 1.1 },
      ]);
      return {
        uid: row.uid,
        profileId: normalizeDisplayProfileId(row.uid),
        username: row.username,
        displayName: row.displayName,
        bio: row.bio,
        avatarUrl: row.avatarUrl || '/src/assets/images/avatar_maya_1796588028028.jpg',
        locationLabel: row.locationLabel,
        xp: userXpMap.get(row.uid) ?? 0,
        interestTags: tags,
        score,
      };
    })
    .filter((u) => u.score > 0)
    .sort((a, b) => b.score - a.score || b.xp - a.xp)
    .slice(0, limitPerType);

  // Score & rank Themes (with live age-safe community count per theme)
  const safeAllComms = await withDbRetry(() =>
    db
      .select({
        interestIdsJson: discoverCommunities.interestIdsJson,
        isMinorSafe: discoverCommunities.isMinorSafe,
      })
      .from(discoverCommunities)
      .where(
        params.viewerAgeGroup === '15-17' ? eq(discoverCommunities.isMinorSafe, true) : undefined
      )
  );
  const themes: DiscoverThemeHit[] = DISCOVER_THEMES_CATALOG.filter((th) =>
    params.category && params.category !== 'all' ? th.category === params.category : true
  )
    .map((th) => {
      const score = scoreSearchMatch(rawQuery, [
        { value: th.labelFr, weight: 3.3 },
        { value: th.labelEn, weight: 3.3 },
        { value: th.category, weight: 2.4 },
      ]);
      const communitiesCount = safeAllComms.filter((c) =>
        Array.isArray(c.interestIdsJson) && c.interestIdsJson.includes(th.id)
      ).length;
      return {
        id: th.id,
        labelFr: th.labelFr,
        labelEn: th.labelEn,
        category: th.category,
        communitiesCount,
        score,
      };
    })
    .filter((t) => t.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limitPerType);

  // Score & rank Quests
  const quests: DiscoverQuestHit[] = questRows
    .map((q) => {
      const score = scoreSearchMatch(rawQuery, [
        { value: q.titleFr, weight: 3.2 },
        { value: q.titleEn, weight: 3.2 },
        { value: q.category, weight: 2.0 },
        { value: q.descriptionFr, weight: 1.1 },
        { value: q.descriptionEn, weight: 1.1 },
      ]);
      return {
        id: q.id,
        titleFr: q.titleFr,
        titleEn: q.titleEn,
        descriptionFr: q.descriptionFr,
        descriptionEn: q.descriptionEn,
        category: q.category,
        difficulty: q.difficulty,
        xpReward: q.xpReward,
        participantsCount: q.participantsBase,
        communityId: q.communityId ?? null,
        score,
      };
    })
    .filter((q) => q.score > 0)
    .sort((a, b) => b.score - a.score || b.xpReward - a.xpReward)
    .slice(0, limitPerType);

  // Score & rank Events
  const events: DiscoverEventHit[] = eventRows
    .filter((e) => filterCommunityForAge({ isMinorSafe: e.isMinorSafe }, params.viewerAgeGroup))
    .map((e) => {
      const comm = commNamesMap.get(e.communityId);
      const eventType = normalizeEventType(e.eventType);
      const safeLocation = sanitizeEventLocationLabel(e.locationLabel, eventType, 'fr');
      const score = scoreSearchMatch(rawQuery, [
        { value: e.titleFr, weight: 3.3 },
        { value: e.titleEn, weight: 3.3 },
        { value: safeLocation, weight: 2.0 },
        { value: e.category, weight: 1.8 },
        { value: e.descriptionFr, weight: 1.1 },
        { value: e.descriptionEn, weight: 1.1 },
      ]);
      return {
        id: e.id,
        communityId: e.communityId,
        communityNameFr: comm?.nameFr ?? 'VIBE',
        communityNameEn: comm?.nameEn ?? 'VIBE',
        eventType,
        titleFr: e.titleFr,
        titleEn: e.titleEn,
        descriptionFr: e.descriptionFr,
        descriptionEn: e.descriptionEn,
        imageUrl: e.imageUrl || getEventTypeMeta(eventType).defaultImageUrl,
        locationLabel: safeLocation,
        timezone: e.timezone || 'Europe/Paris',
        creatorName: e.creatorName,
        supervisionLabelFr: e.supervisionLabelFr,
        supervisionLabelEn: e.supervisionLabelEn,
        startsAt: e.startsAt.toISOString(),
        endsAt: e.endsAt ? e.endsAt.toISOString() : null,
        category: e.category,
        isMinorSafe: e.isMinorSafe,
        attendeesCount: e.attendeesBase + (rsvpCountMap.get(e.id) ?? 0),
        userAttending: viewerRsvpSet.has(e.id),
        score,
      };
    })
    .filter((e) => e.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limitPerType);

  // Build top 8 cross-entity live typing suggestions sorted by relevance
  const suggestions: DiscoverSearchSuggestion[] = [
    ...communities.map((c) => ({
      id: c.id,
      kind: 'community' as const,
      titleFr: c.nameFr,
      titleEn: c.nameEn,
      subtitleFr: `/${c.slug} · ${c.memberCount} membres`,
      subtitleEn: `/${c.slug} · ${c.memberCount} members`,
      badgeFr: 'Communauté',
      badgeEn: 'Community',
      imageUrl: c.coverUrl || undefined,
      communityId: c.id,
      score: c.score,
    })),
    ...users.map((u) => ({
      id: u.profileId,
      kind: 'user' as const,
      titleFr: u.displayName,
      titleEn: u.displayName,
      subtitleFr: `@${u.username}${u.locationLabel ? ` · ${u.locationLabel}` : ''}`,
      subtitleEn: `@${u.username}${u.locationLabel ? ` · ${u.locationLabel}` : ''}`,
      badgeFr: 'Membre',
      badgeEn: 'Member',
      imageUrl: u.avatarUrl,
      score: u.score,
    })),
    ...themes.map((th) => ({
      id: th.id,
      kind: 'theme' as const,
      titleFr: th.labelFr,
      titleEn: th.labelEn,
      subtitleFr: `${th.communitiesCount} communautés associées`,
      subtitleEn: `${th.communitiesCount} related communities`,
      badgeFr: 'Thème',
      badgeEn: 'Topic',
      score: th.score,
    })),
    ...quests.map((q) => ({
      id: q.id,
      kind: 'quest' as const,
      titleFr: q.titleFr,
      titleEn: q.titleEn,
      subtitleFr: `${q.category} · +${q.xpReward} XP`,
      subtitleEn: `${q.category} · +${q.xpReward} XP`,
      badgeFr: 'Quête',
      badgeEn: 'Quest',
      communityId: q.communityId ?? undefined,
      score: q.score,
    })),
    ...events.map((e) => ({
      id: e.id,
      kind: 'event' as const,
      titleFr: e.titleFr,
      titleEn: e.titleEn,
      subtitleFr: `${e.communityNameFr} · ${e.locationLabel}`,
      subtitleEn: `${e.communityNameEn} · ${e.locationLabel}`,
      badgeFr: 'Événement',
      badgeEn: 'Event',
      communityId: e.communityId,
      score: e.score,
    })),
  ]
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);

  const totalCount =
    communities.length + users.length + themes.length + quests.length + events.length;

  return {
    query: rawQuery,
    totalCount,
    suggestions,
    communities,
    users,
    themes,
    quests,
    events,
  };
}

export async function getDiscoverSearchHistoryInDb(
  uid: string
): Promise<DiscoverSearchHistoryItem[]> {
  await ensureSeededDiscoverData();
  const rows = await withDbRetry(() =>
    db
      .select()
      .from(discoverSearchHistory)
      .where(eq(discoverSearchHistory.uid, uid))
      .orderBy(desc(discoverSearchHistory.createdAt), desc(discoverSearchHistory.id))
      .limit(MAX_DISCOVER_HISTORY_ITEMS)
  );
  return rows.map((r) => ({
    id: r.id,
    query: r.query,
    kind: (['community', 'user', 'theme', 'quest', 'event'].includes(r.kind)
      ? r.kind
      : 'query') as DiscoverSearchEntityKind | 'query',
    targetId: r.targetId ?? null,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function recordDiscoverSearchHistoryInDb(params: {
  uid: string;
  query: string;
  kind?: DiscoverSearchEntityKind | 'query';
  targetId?: string | null;
}): Promise<DiscoverSearchHistoryItem[]> {
  await ensureSeededDiscoverData();
  const cleanQuery = params.query.trim().slice(0, 80);
  const norm = normalizeSearchTerm(cleanQuery);
  if (norm.length < 2) {
    return getDiscoverSearchHistoryInDb(params.uid);
  }
  const safeKind = ['community', 'user', 'theme', 'quest', 'event'].includes(
    String(params.kind)
  )
    ? String(params.kind)
    : 'query';

  await withDbRetry(async () => {
    await db
      .delete(discoverSearchHistory)
      .where(
        and(
          eq(discoverSearchHistory.uid, params.uid),
          eq(discoverSearchHistory.normalizedQuery, norm)
        )
      );

    await db.insert(discoverSearchHistory).values({
      uid: params.uid,
      query: cleanQuery,
      normalizedQuery: norm,
      kind: safeKind,
      targetId: params.targetId ? params.targetId.slice(0, 120) : null,
    });
  });

  return getDiscoverSearchHistoryInDb(params.uid);
}

export async function deleteDiscoverSearchHistoryInDb(
  uid: string,
  entryId: number | 'all'
): Promise<DiscoverSearchHistoryItem[]> {
  await ensureSeededDiscoverData();
  await withDbRetry(async () => {
    if (entryId === 'all') {
      await db.delete(discoverSearchHistory).where(eq(discoverSearchHistory.uid, uid));
    } else {
      await db
        .delete(discoverSearchHistory)
        .where(
          and(eq(discoverSearchHistory.uid, uid), eq(discoverSearchHistory.id, entryId))
        );
    }
  });
  return getDiscoverSearchHistoryInDb(uid);
}

function mapCategoryLabelToDiscoverCategory(rawCat: string): DiscoverCategoryValue {
  const norm = normalizeSearchTerm(rawCat);
  if (norm.includes('musiq') || norm.includes('music') || norm.includes('son')) return 'music';
  if (norm.includes('photo') || norm.includes('design') || norm.includes('crea') || norm.includes('art')) {
    return 'creative';
  }
  if (norm.includes('tech') || norm.includes('code') || norm.includes('dev') || norm.includes('game')) {
    return 'tech';
  }
  if (norm.includes('sport') || norm.includes('skate')) return 'sport';
  return 'culture';
}

export async function getDiscoverRecommendationsInDb(params: {
  viewerUid: string | null;
  viewerAgeGroup: AgeGroup;
  fallbackInterestIds?: string[];
  category?: DiscoverCategory;
  refreshSeed?: number;
  sectionOffsets?: Partial<Record<DiscoverRecommendationSectionId, number>>;
  limit?: number;
}): Promise<DiscoverRecommendationsResponse> {
  await ensureSeededDiscoverData();

  const communities = await listDiscoverCommunitiesFromDb(params.viewerAgeGroup);
  const commCategoryMap = new Map(communities.map((c) => [c.id, c.category]));

  let viewerJoinedIds: string[] = [];
  const viewerInterestIds = new Set<string>(params.fallbackInterestIds ?? []);
  const interactedCategories: Record<string, number> = {};
  const friendsByCommunityId: Record<string, string[]> = {};

  if (params.viewerUid) {
    const blockedUids = await getBlockedUidsForViewer(params.viewerUid);
    const [viewerMemberships, viewerProfileRows, viewerFriendRows, viewerXpRows, viewerQuestRows, viewerRsvpRows] =
      await withDbRetry(() =>
        Promise.all([
          db
            .select({ communityId: userCommunityMemberships.communityId })
            .from(userCommunityMemberships)
            .where(eq(userCommunityMemberships.uid, params.viewerUid!)),
          db
            .select({ interestTags: userProfiles.interestTags })
            .from(userProfiles)
            .where(eq(userProfiles.uid, params.viewerUid!))
            .limit(1),
          db
            .select({ uid: userFriendships.uid, friendUid: userFriendships.friendUid })
            .from(userFriendships)
            .where(
              or(
                eq(userFriendships.uid, params.viewerUid!),
                eq(userFriendships.friendUid, params.viewerUid!)
              )
            ),
          db
            .select({ actionType: xpEvents.actionType, labelFr: xpEvents.labelFr })
            .from(xpEvents)
            .where(eq(xpEvents.uid, params.viewerUid!))
            .limit(30),
          db
            .select({ category: completedQuests.category })
            .from(completedQuests)
            .where(eq(completedQuests.uid, params.viewerUid!))
            .limit(30),
          db
            .select({
              category: discoverCommunityEvents.category,
            })
            .from(discoverEventRsvps)
            .innerJoin(
              discoverCommunityEvents,
              eq(discoverEventRsvps.eventId, discoverCommunityEvents.id)
            )
            .where(eq(discoverEventRsvps.uid, params.viewerUid!)),
        ])
      );

    viewerJoinedIds = viewerMemberships.map((r) => r.communityId);

    // Derive interaction category affinity from joined communities, completed quests, XP actions & event RSVPs
    for (const cid of viewerJoinedIds) {
      const cat = commCategoryMap.get(cid);
      if (cat) interactedCategories[cat] = (interactedCategories[cat] ?? 0) + 1;
    }
    for (const q of viewerQuestRows) {
      if (q.category) {
        const cat = mapCategoryLabelToDiscoverCategory(q.category);
        interactedCategories[cat] = (interactedCategories[cat] ?? 0) + 1;
      }
    }
    for (const ev of viewerRsvpRows) {
      const cat = mapCategoryLabelToDiscoverCategory(ev.category);
      interactedCategories[cat] = (interactedCategories[cat] ?? 0) + 2;
    }
    for (const xp of viewerXpRows) {
      if (xp.labelFr) {
        const cat = mapCategoryLabelToDiscoverCategory(xp.labelFr);
        interactedCategories[cat] = (interactedCategories[cat] ?? 0) + 1;
      }
    }

    // Match interest tags to theme IDs when DB profile tags exist
    const dbTags = viewerProfileRows[0]?.interestTags ?? [];
    for (const tag of dbTags) {
      const norm = normalizeSearchTerm(tag);
      for (const theme of DISCOVER_THEMES_CATALOG) {
        if (
          normalizeSearchTerm(theme.labelFr).includes(norm) ||
          norm.includes(theme.category) ||
          (theme.id === 'int_music' && (norm.includes('synth') || norm.includes('son') || norm.includes('lofi'))) ||
          (theme.id === 'int_photo' && (norm.includes('photo') || norm.includes('35mm') || norm.includes('cine'))) ||
          (theme.id === 'int_design' && (norm.includes('design') || norm.includes('art') || norm.includes('print') || norm.includes('zine'))) ||
          (theme.id === 'int_tech' && (norm.includes('code') || norm.includes('web') || norm.includes('pixel') || norm.includes('ia'))) ||
          (theme.id === 'int_sport' && (norm.includes('skate') || norm.includes('sport')))
        ) {
          viewerInterestIds.add(theme.id);
        }
      }
    }

    // Resolve non-blocked friend community memberships
    const friendUids = Array.from(
      new Set(
        viewerFriendRows
          .map((r) => (r.uid === params.viewerUid ? r.friendUid : r.uid))
          .filter(
            (fUid) =>
              fUid !== params.viewerUid &&
              !blockedUids.has(fUid) &&
              !blockedUids.has(normalizeDisplayProfileId(fUid))
          )
      )
    );

    if (friendUids.length > 0) {
      const [friendMemberships, friendProfiles] = await withDbRetry(() =>
        Promise.all([
          db
            .select({
              uid: userCommunityMemberships.uid,
              communityId: userCommunityMemberships.communityId,
            })
            .from(userCommunityMemberships)
            .where(inArray(userCommunityMemberships.uid, friendUids)),
          db
            .select({ uid: userProfiles.uid, displayName: userProfiles.displayName })
            .from(userProfiles)
            .where(inArray(userProfiles.uid, friendUids)),
        ])
      );

      const nameByUid = new Map(friendProfiles.map((p) => [p.uid, p.displayName]));
      for (const fm of friendMemberships) {
        const friendName = nameByUid.get(fm.uid);
        if (!friendName) continue;
        const arr = friendsByCommunityId[fm.communityId] ?? [];
        if (!arr.includes(friendName)) {
          arr.push(friendName);
          friendsByCommunityId[fm.communityId] = arr;
        }
      }
    }
  }

  const viewerInterestCategories = Array.from(
    new Set(
      DISCOVER_THEMES_CATALOG.filter((th) => viewerInterestIds.has(th.id)).map(
        (th) => th.category
      )
    )
  );

  return buildRecommendationSections({
    communities,
    viewerAgeGroup: params.viewerAgeGroup,
    viewerJoinedCommunityIds: viewerJoinedIds,
    viewerInterestIds: Array.from(viewerInterestIds),
    viewerInterestCategories,
    viewerInteractedCategories: interactedCategories,
    friendsByCommunityId,
    category: params.category ?? 'all',
    refreshSeed: params.refreshSeed ?? 1,
    sectionOffsets: params.sectionOffsets,
    limit: params.limit ?? DISCOVER_PAGE_SIZE,
  });
}

export async function getCommunityDetailInDb(params: {
  communityId: string;
  viewerUid: string | null;
  viewerAgeGroup: AgeGroup;
}): Promise<
  | { ok: true; detail: CommunityDetailResponse }
  | { ok: false; code: 'not_found' | 'forbidden_minor'; error: string }
> {
  await ensureSeededDiscoverData();

  const commRows = await withDbRetry(() =>
    db
      .select()
      .from(discoverCommunities)
      .where(eq(discoverCommunities.id, params.communityId))
      .limit(1)
  );
  const row = commRows[0];
  if (!row) {
    return { ok: false, code: 'not_found', error: 'Community not found.' };
  }
  if (!filterCommunityForAge({ isMinorSafe: row.isMinorSafe }, params.viewerAgeGroup)) {
    return {
      ok: false,
      code: 'forbidden_minor',
      error: 'This 18+ community is restricted under 15-17 minor protection.',
    };
  }

  const blockedUids = await getBlockedUidsForViewer(params.viewerUid);

  const [dbMemberCountRows, postRows, eventRows, questRows, membershipRows] = await withDbRetry(
    () =>
      Promise.all([
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(userCommunityMemberships)
          .where(eq(userCommunityMemberships.communityId, row.id)),
        db
          .select()
          .from(discoverCommunityPosts)
          .where(eq(discoverCommunityPosts.communityId, row.id))
          .orderBy(desc(discoverCommunityPosts.createdAt))
          .limit(8),
        db
          .select()
          .from(discoverCommunityEvents)
          .where(eq(discoverCommunityEvents.communityId, row.id))
          .orderBy(discoverCommunityEvents.startsAt)
          .limit(8),
        db
          .select()
          .from(sidequestQuests)
          .where(
            and(
              eq(sidequestQuests.isArchived, false),
              or(
                eq(sidequestQuests.communityId, row.id),
                ilike(sidequestQuests.category, `%${row.category}%`)
              )
            )
          )
          .limit(4),
        params.viewerUid
          ? db
              .select({ communityId: userCommunityMemberships.communityId })
              .from(userCommunityMemberships)
              .where(
                and(
                  eq(userCommunityMemberships.uid, params.viewerUid),
                  eq(userCommunityMemberships.communityId, row.id)
                )
              )
              .limit(1)
          : Promise.resolve([]),
      ])
  );

  const eventIds = eventRows.map((e) => e.id);
  const [rsvpCountRows, viewerRsvpRows, viewerReminderRows] = await withDbRetry(() =>
    Promise.all([
      eventIds.length > 0
        ? db
            .select({
              eventId: discoverEventRsvps.eventId,
              count: sql<number>`count(*)::int`,
            })
            .from(discoverEventRsvps)
            .where(inArray(discoverEventRsvps.eventId, eventIds))
            .groupBy(discoverEventRsvps.eventId)
        : Promise.resolve([]),
      params.viewerUid && eventIds.length > 0
        ? db
            .select({ eventId: discoverEventRsvps.eventId })
            .from(discoverEventRsvps)
            .where(
              and(
                eq(discoverEventRsvps.uid, params.viewerUid),
                inArray(discoverEventRsvps.eventId, eventIds)
              )
            )
        : Promise.resolve([]),
      params.viewerUid && eventIds.length > 0
        ? db
            .select({
              eventId: discoverEventReminders.eventId,
              enabled: discoverEventReminders.enabled,
              leadMinutes: discoverEventReminders.leadMinutes,
            })
            .from(discoverEventReminders)
            .where(
              and(
                eq(discoverEventReminders.uid, params.viewerUid),
                inArray(discoverEventReminders.eventId, eventIds)
              )
            )
        : Promise.resolve([]),
    ])
  );

  const rsvpCountMap = new Map(rsvpCountRows.map((r) => [r.eventId, Number(r.count) || 0]));
  const viewerRsvpSet = new Set(viewerRsvpRows.map((r) => r.eventId));
  const viewerReminderMap = new Map(viewerReminderRows.map((r) => [r.eventId, r]));

  const recentPosts: DiscoverPostPreviewItem[] = postRows
    .filter((p) => {
      if (params.viewerAgeGroup === '15-17' && p.sensitivity === 'mature_18_plus') return false;
      if (blockedUids.has(p.authorUid) || blockedUids.has(p.authorId)) return false;
      return true;
    })
    .map((p) => ({
      id: p.id,
      communityId: p.communityId,
      authorId: p.authorId,
      authorName: p.authorName,
      authorUsername: p.authorUsername,
      authorAvatarUrl: p.authorAvatarUrl || '/src/assets/images/avatar_maya_1796588028028.jpg',
      contentFr: p.contentFr,
      contentEn: p.contentEn,
      imageUrl: p.imageUrl,
      reactionsCount: p.reactionsCount,
      commentsCount: p.commentsCount,
      sensitivity: p.sensitivity === 'mature_18_plus' ? 'mature_18_plus' : 'standard',
      createdAt: p.createdAt.toISOString(),
    }));

  const upcomingEvents: DiscoverEventItem[] = eventRows
    .filter((e) => filterCommunityForAge({ isMinorSafe: e.isMinorSafe }, params.viewerAgeGroup))
    .map((e) => {
      const eventType = normalizeEventType(e.eventType);
      const rem = viewerReminderMap.get(e.id);
      return {
        id: e.id,
        communityId: e.communityId,
        communityNameFr: row.nameFr,
        communityNameEn: row.nameEn,
        eventType,
        titleFr: e.titleFr,
        titleEn: e.titleEn,
        descriptionFr: e.descriptionFr,
        descriptionEn: e.descriptionEn,
        imageUrl: e.imageUrl || getEventTypeMeta(eventType).defaultImageUrl,
        locationLabel: sanitizeEventLocationLabel(e.locationLabel, eventType, 'fr'),
        timezone: e.timezone || 'Europe/Paris',
        creatorName: e.creatorName,
        supervisionLabelFr: e.supervisionLabelFr,
        supervisionLabelEn: e.supervisionLabelEn,
        startsAt: e.startsAt.toISOString(),
        endsAt: e.endsAt ? e.endsAt.toISOString() : null,
        category: e.category,
        isMinorSafe: e.isMinorSafe,
        attendeesCount: e.attendeesBase + (rsvpCountMap.get(e.id) ?? 0),
        userAttending: viewerRsvpSet.has(e.id),
        reminderEnabled: Boolean(rem?.enabled),
        reminderLeadMinutes: rem ? normalizeReminderLeadMinutes(rem.leadMinutes) : 60,
      };
    });

  const activeQuests: DiscoverQuestPreviewItem[] = questRows.map((q) => ({
    id: q.id,
    communityId: q.communityId ?? null,
    titleFr: q.titleFr,
    titleEn: q.titleEn,
    difficulty: q.difficulty,
    xpReward: q.xpReward,
    participantsCount: q.participantsBase,
    deadlineLabelFr: q.deadlineLabelFr,
    deadlineLabelEn: q.deadlineLabelEn,
  }));

  const community = mapCommunityRowToItem(row, {
    dbMembersCount: Number(dbMemberCountRows[0]?.count) || 0,
    recentPostsCount: recentPosts.length,
    upcomingEventsCount: upcomingEvents.length,
  });

  return {
    ok: true,
    detail: {
      community,
      isJoined: membershipRows.length > 0,
      recentPosts,
      upcomingEvents,
      activeQuests,
    },
  };
}

export async function toggleCommunityEventRsvpInDb(params: {
  eventId: string;
  uid: string;
  viewerAgeGroup: AgeGroup;
}): Promise<
  | { ok: true; attendeesCount: number; userAttending: boolean }
  | { ok: false; code: 'not_found' | 'forbidden_minor'; error: string }
> {
  await ensureSeededDiscoverData();
  const evtRows = await withDbRetry(() =>
    db
      .select()
      .from(discoverCommunityEvents)
      .where(eq(discoverCommunityEvents.id, params.eventId))
      .limit(1)
  );
  const evt = evtRows[0];
  if (!evt) {
    return { ok: false, code: 'not_found', error: 'Event not found.' };
  }
  if (!filterCommunityForAge({ isMinorSafe: evt.isMinorSafe }, params.viewerAgeGroup)) {
    return { ok: false, code: 'forbidden_minor', error: 'Event restricted for minors.' };
  }

  const existing = await withDbRetry(() =>
    db
      .select({ id: discoverEventRsvps.id })
      .from(discoverEventRsvps)
      .where(
        and(
          eq(discoverEventRsvps.eventId, params.eventId),
          eq(discoverEventRsvps.uid, params.uid)
        )
      )
      .limit(1)
  );

  let userAttending = false;
  await withDbRetry(async () => {
    if (existing.length > 0) {
      await db
        .delete(discoverEventRsvps)
        .where(
          and(
            eq(discoverEventRsvps.eventId, params.eventId),
            eq(discoverEventRsvps.uid, params.uid)
          )
        );
      await db
        .update(discoverEventReminders)
        .set({ enabled: false, updatedAt: new Date() })
        .where(
          and(
            eq(discoverEventReminders.eventId, params.eventId),
            eq(discoverEventReminders.uid, params.uid)
          )
        );
      userAttending = false;
    } else {
      await db
        .insert(discoverEventRsvps)
        .values({ eventId: params.eventId, uid: params.uid })
        .onConflictDoNothing({
          target: [discoverEventRsvps.eventId, discoverEventRsvps.uid],
        });
      // Automatically arm a 60-minute reminder & save confirmation notification unless user disabled community alerts
      await db
        .insert(discoverEventReminders)
        .values({
          eventId: params.eventId,
          uid: params.uid,
          leadMinutes: 60,
          enabled: true,
        })
        .onConflictDoUpdate({
          target: [discoverEventReminders.eventId, discoverEventReminders.uid],
          set: { enabled: true, updatedAt: new Date() },
        });
      const safetyRows = await db
        .select({ notifyCommunity: userSafetySettings.notifyCommunity })
        .from(userSafetySettings)
        .where(eq(userSafetySettings.uid, params.uid))
        .limit(1);
      if (safetyRows[0]?.notifyCommunity !== false) {
        await db.insert(userNotifications).values({
          id: `unotif_evtrsvp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          recipientUid: params.uid,
          type: 'event_reminder',
          discussionId: evt.communityId,
          commentId: evt.id,
          actorUid: evt.creatorUid,
          actorName: evt.creatorName,
          messageFr: `Inscription confirmée pour « ${evt.titleFr} » — rappel programmé 1 h avant.`,
          messageEn: `RSVP confirmed for "${evt.titleEn}" — reminder scheduled 1 hour before start.`,
          read: false,
        });
      }
      userAttending = true;
    }
  });

  if (userAttending) {
    await awardVibePointsIdempotent({
      uid: params.uid,
      actionType: 'event_rsvp',
      sourceId: params.eventId,
      labelFr: evt.titleFr,
      labelEn: evt.titleEn,
      pointsAmount: VIBE_POINT_REWARDS.eventRsvp,
    }).catch((err) => {
      console.warn('Non-blocking event RSVP VIBE points warning:', err);
    });
  }

  const countRows = await withDbRetry(() =>
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(discoverEventRsvps)
      .where(eq(discoverEventRsvps.eventId, params.eventId))
  );
  const attendeesCount = evt.attendeesBase + (Number(countRows[0]?.count) || 0);
  return { ok: true, attendeesCount, userAttending };
}
