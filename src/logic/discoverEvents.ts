import type { AgeGroup, Locale } from '../types/vibe';
import type { DiscoverCategoryValue, DiscoverEventItem, DiscoverEventType } from './discover';
import { sanitizeUserText } from './vibeRules';

export type DiscoverEventTypeFilter = 'all' | DiscoverEventType;

export interface EventTypeMeta {
  id: DiscoverEventType;
  labelFr: string;
  labelEn: string;
  badgeClass: string;
  defaultImageUrl: string;
  defaultLocationFr: string;
  defaultLocationEn: string;
}

export const DISCOVER_EVENT_TYPES: readonly EventTypeMeta[] = [
  {
    id: 'online_event',
    labelFr: 'Événement en ligne',
    labelEn: 'Online event',
    badgeClass:
      'bg-[#D6EEFF] text-[#14141F] border-[#14141F] dark:bg-[#1D3549] dark:text-[#CBEAFF] dark:border-[#6EC1FF]/45',
    defaultImageUrl: '/src/assets/images/event_online_jam_1797152125929.jpg',
    defaultLocationFr: 'En ligne · Studio VIBE',
    defaultLocationEn: 'Online · VIBE Studio',
  },
  {
    id: 'creative_contest',
    labelFr: 'Concours créatif',
    labelEn: 'Creative contest',
    badgeClass:
      'bg-[#FFF0A6] text-[#14141F] border-[#14141F] dark:bg-[#3B3114] dark:text-[#FFEAA0] dark:border-[#FFD659]/45',
    defaultImageUrl: '/src/assets/images/event_creative_contest_1797152125682.jpg',
    defaultLocationFr: 'En ligne · Soumission Galerie VIBE',
    defaultLocationEn: 'Online · VIBE Gallery Submission',
  },
  {
    id: 'collective_challenge',
    labelFr: 'Défi collectif',
    labelEn: 'Collective challenge',
    badgeClass:
      'bg-[#ECE6FF] text-[#14141F] border-[#14141F] dark:bg-[#2A224F] dark:text-[#E2DAFF] dark:border-[#9A7BFF]/45',
    defaultImageUrl: '/src/assets/images/event_collective_challenge_1797152127113.jpg',
    defaultLocationFr: 'En ligne · Espace Équipe VIBE',
    defaultLocationEn: 'Online · VIBE Team Space',
  },
  {
    id: 'workshop',
    labelFr: 'Atelier',
    labelEn: 'Workshop',
    badgeClass:
      'bg-[#D6F5E3] text-[#14141F] border-[#14141F] dark:bg-[#143832] dark:text-[#B9F7E4] dark:border-[#57E6B1]/45',
    defaultImageUrl: '/src/assets/images/event_workshop_print_1797152126972.jpg',
    defaultLocationFr: 'En ligne · Atelier Live VIBE',
    defaultLocationEn: 'Online · VIBE Live Workshop',
  },
  {
    id: 'supervised_meetup',
    labelFr: 'Rencontre encadrée',
    labelEn: 'Supervised meetup',
    badgeClass:
      'bg-[#FFE2DB] text-[#14141F] border-[#14141F] dark:bg-[#42251A] dark:text-[#FFD6BF] dark:border-[#FF7A59]/45',
    defaultImageUrl: '/src/assets/images/event_supervised_meetup_1797152126188.jpg',
    defaultLocationFr: 'Lyon · Médiathèque publique (encadré)',
    defaultLocationEn: 'Lyon · Public Library Courtyard (supervised)',
  },
];

export const EVENT_IMAGE_PRESETS: ReadonlyArray<{
  url: string;
  labelFr: string;
  labelEn: string;
  eventType: DiscoverEventType;
}> = [
  {
    url: '/src/assets/images/event_online_jam_1797152125929.jpg',
    labelFr: 'Studio live & audio',
    labelEn: 'Live audio studio',
    eventType: 'online_event',
  },
  {
    url: '/src/assets/images/event_creative_contest_1797152125682.jpg',
    labelFr: 'Concours fanzine & art',
    labelEn: 'Art & zine contest',
    eventType: 'creative_contest',
  },
  {
    url: '/src/assets/images/event_collective_challenge_1797152127113.jpg',
    labelFr: 'Équipe & défi collectif',
    labelEn: 'Collective team sprint',
    eventType: 'collective_challenge',
  },
  {
    url: '/src/assets/images/event_workshop_print_1797152126972.jpg',
    labelFr: 'Atelier sérigraphie & papier',
    labelEn: 'Print & craft workshop',
    eventType: 'workshop',
  },
  {
    url: '/src/assets/images/event_supervised_meetup_1797152126188.jpg',
    labelFr: 'Rencontre lieu culturel public',
    labelEn: 'Public cultural meetup',
    eventType: 'supervised_meetup',
  },
  {
    url: '/src/assets/images/comm_banner_cinema_1797151369397.jpg',
    labelFr: 'Projection & cinéma',
    labelEn: 'Film screening',
    eventType: 'supervised_meetup',
  },
  {
    url: '/src/assets/images/comm_banner_gaming_1797151371717.jpg',
    labelFr: 'Pixel art & game jam',
    labelEn: 'Pixel & game jam',
    eventType: 'collective_challenge',
  },
  {
    url: '/src/assets/images/comm_banner_builders_1797151368768.jpg',
    labelFr: 'Code & hackathon',
    labelEn: 'Code & hackathon',
    eventType: 'workshop',
  },
];

export const ALLOWED_EVENT_IMAGE_URLS = new Set(EVENT_IMAGE_PRESETS.map((p) => p.url));

export const SUPPORTED_EVENT_TIMEZONES: ReadonlyArray<{
  id: string;
  labelFr: string;
  labelEn: string;
}> = [
  { id: 'Europe/Paris', labelFr: 'Europe/Paris (CET/CEST)', labelEn: 'Europe/Paris (CET/CEST)' },
  { id: 'Europe/London', labelFr: 'Europe/London (GMT/BST)', labelEn: 'Europe/London (GMT/BST)' },
  { id: 'America/Toronto', labelFr: 'America/Toronto (EST/EDT)', labelEn: 'America/Toronto (EST/EDT)' },
  { id: 'America/New_York', labelFr: 'America/New_York (EST/EDT)', labelEn: 'America/New_York (EST/EDT)' },
  { id: 'UTC', labelFr: 'UTC (Temps universel)', labelEn: 'UTC (Coordinated Universal Time)' },
];

export const REMINDER_LEAD_OPTIONS = [15, 60, 1440] as const;
export type ReminderLeadMinutes = (typeof REMINDER_LEAD_OPTIONS)[number];

export function normalizeEventType(raw: unknown): DiscoverEventType {
  if (
    raw === 'online_event' ||
    raw === 'creative_contest' ||
    raw === 'collective_challenge' ||
    raw === 'workshop' ||
    raw === 'supervised_meetup'
  ) {
    return raw;
  }
  return 'online_event';
}

export function normalizeEventTypeFilter(raw: unknown): DiscoverEventTypeFilter {
  if (raw === 'all') return 'all';
  if (
    raw === 'online_event' ||
    raw === 'creative_contest' ||
    raw === 'collective_challenge' ||
    raw === 'workshop' ||
    raw === 'supervised_meetup'
  ) {
    return raw;
  }
  return 'all';
}

export function normalizeReminderLeadMinutes(raw: unknown): ReminderLeadMinutes {
  const n = Number(raw);
  if (n === 15 || n === 60 || n === 1440) return n;
  return 60;
}

export function getEventTypeMeta(eventType: DiscoverEventType): EventTypeMeta {
  return (
    DISCOVER_EVENT_TYPES.find((item) => item.id === eventType) ?? DISCOVER_EVENT_TYPES[0]
  );
}

export function isValidIanaTimezone(tz: string): boolean {
  const clean = tz.trim();
  if (!clean) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: clean });
    return true;
  } catch {
    return false;
  }
}

// Strict location privacy rules: never allow street addresses, apartment numbers, access codes,
// private residences, postal codes, GPS coordinates, or private off-platform contact links.
const STREET_ADDRESS_PATTERN =
  /\b\d{1,5}\s*(?:bis|ter|quater)?\s*(?:rue|avenue|av\.?|boulevard|bd\.?|impasse|all[eé]e|chemin|route|passage|square|quai|cours|place|street|st\.?|road|rd\.?|ave\.?|lane|ln\.?|drive|dr\.?)\b/i;

const PRIVATE_HOME_OR_ACCESS_PATTERN =
  /\b(?:apt|appartement|app\.?|logement|b[aâ]timent|b[aâ]t\.?|escalier|[eé]tage|porte|digicode|interphone|code d['’]acc[eè]s|badge|sonnette|suite|chambre|chez\s+moi|chez\s+\w+|mon\s+domicile|ma\s+maison|adresse\s+priv[eé]e|mon\s+appart|private\s+home|my\s+house|my\s+apartment|my\s+place|home\s+address|passcode|mot\s+de\s+passe)\b/i;

const POSTAL_CODE_PATTERN =
  /\b(?:\d{5}|[A-Z]\d[A-Z]\s?\d[A-Z]\d)\b/i;

const GPS_COORDINATES_PATTERN =
  /(?:^|[^\d])-?\d{1,2}\.\d{3,}\s*[,;/]\s*-?\d{1,3}\.\d{3,}/;

const PRIVATE_MEETING_LINK_PATTERN =
  /(?:https?:\/\/|discord\.gg|t\.me\/|chat\.whatsapp|wa\.me|zoom\.us|meet\.google)/i;

export function validateEventLocationPrivacy(rawLocation: string): {
  safe: boolean;
  reason?: 'empty' | 'private_address' | 'coordinates' | 'postal_code' | 'external_contact';
} {
  const trimmed = rawLocation.trim();
  if (trimmed.length < 3) {
    return { safe: false, reason: 'empty' };
  }
  if (STREET_ADDRESS_PATTERN.test(trimmed) || PRIVATE_HOME_OR_ACCESS_PATTERN.test(trimmed)) {
    return { safe: false, reason: 'private_address' };
  }
  if (GPS_COORDINATES_PATTERN.test(trimmed)) {
    return { safe: false, reason: 'coordinates' };
  }
  if (POSTAL_CODE_PATTERN.test(trimmed)) {
    return { safe: false, reason: 'postal_code' };
  }
  if (PRIVATE_MEETING_LINK_PATTERN.test(trimmed) || !sanitizeUserText(trimmed).safe) {
    return { safe: false, reason: 'external_contact' };
  }
  return { safe: true };
}

export function sanitizeEventLocationLabel(
  rawLocation: string,
  eventType: DiscoverEventType,
  locale: Locale = 'fr'
): string {
  const trimmed = rawLocation.trim();
  const check = validateEventLocationPrivacy(trimmed);
  if (check.safe) {
    return trimmed.slice(0, 90);
  }
  const meta = getEventTypeMeta(eventType);
  return locale === 'fr' ? meta.defaultLocationFr : meta.defaultLocationEn;
}

export function formatEventDateTimeWithZone(params: {
  startsAt: string;
  endsAt?: string | null;
  timezone: string;
  locale: Locale;
}): {
  dateLabel: string;
  timeLabel: string;
  timezoneShort: string;
  timeWithZoneLabel: string;
  ianaZone: string;
} {
  const dateObj = new Date(params.startsAt);
  const safeDate = Number.isNaN(dateObj.getTime()) ? new Date() : dateObj;
  const ianaZone = isValidIanaTimezone(params.timezone) ? params.timezone : 'Europe/Paris';
  const langTag = params.locale === 'fr' ? 'fr-FR' : 'en-US';

  const dateLabel = new Intl.DateTimeFormat(langTag, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: ianaZone,
  }).format(safeDate);

  const timeFormatter = new Intl.DateTimeFormat(langTag, {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: ianaZone,
  });

  const startTime = timeFormatter.format(safeDate);
  let endTime = '';
  if (params.endsAt) {
    const endObj = new Date(params.endsAt);
    if (!Number.isNaN(endObj.getTime())) {
      endTime = timeFormatter.format(endObj);
    }
  }

  const zoneParts = new Intl.DateTimeFormat(langTag, {
    timeZone: ianaZone,
    timeZoneName: 'short',
  }).formatToParts(safeDate);
  const timezoneShort =
    zoneParts.find((p) => p.type === 'timeZoneName')?.value ?? ianaZone;

  const timeLabel = endTime ? `${startTime} – ${endTime}` : startTime;
  const timeWithZoneLabel = `${timeLabel} (${timezoneShort} · ${ianaZone})`;

  return {
    dateLabel,
    timeLabel,
    timezoneShort,
    timeWithZoneLabel,
    ianaZone,
  };
}

export function parseZonedDateTimeToIso(params: {
  dateStr: string;
  timeStr: string;
  timezone: string;
}): string | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(params.dateStr.trim());
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(params.timeStr.trim());
  if (!dateMatch || !timeMatch) return null;

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return null;
  }

  const tz = isValidIanaTimezone(params.timezone) ? params.timezone : 'Europe/Paris';
  const approxUtc = Date.UTC(year, month - 1, day, hour, minute, 0);

  // Measure target timezone's offset at approxUtc and shift once (sufficient & exact for standard IANA zones)
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const parts = Object.fromEntries(
    dtf.formatToParts(new Date(approxUtc)).map((p) => [p.type, p.value])
  );
  const zonedHour = Number(parts.hour) === 24 ? 0 : Number(parts.hour);
  const renderedAsUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    zonedHour,
    Number(parts.minute),
    Number(parts.second)
  );
  const offsetMs = renderedAsUtc - approxUtc;
  const corrected = new Date(approxUtc - offsetMs);
  if (Number.isNaN(corrected.getTime())) return null;
  return corrected.toISOString();
}

export interface PublishEventInput {
  communityId: string;
  eventType: DiscoverEventType;
  title: string;
  description: string;
  dateStr: string;
  timeStr: string;
  timezone: string;
  durationHours: number;
  locationLabel: string;
  imageUrl?: string;
  isMinorSafe: boolean;
}

export type PublishEventErrorKey =
  | 'communityRequired'
  | 'titleRequired'
  | 'titleTooShort'
  | 'descriptionRequired'
  | 'descriptionTooShort'
  | 'unsafeContactInfo'
  | 'invalidDateTime'
  | 'eventInPast'
  | 'invalidTimezone'
  | 'locationRequired'
  | 'unsafePrivateLocation'
  | 'invalidImage'
  | 'minorCannotPublish18Plus';

export function validatePublishEventInput(
  input: PublishEventInput,
  authorAgeGroup: AgeGroup,
  nowMs: number = Date.now()
): {
  ok: boolean;
  errorKey?: PublishEventErrorKey;
  startsAtIso?: string;
  endsAtIso?: string;
  resolvedImageUrl?: string;
} {
  if (!input.communityId.trim()) {
    return { ok: false, errorKey: 'communityRequired' };
  }
  const title = input.title.trim();
  if (!title) {
    return { ok: false, errorKey: 'titleRequired' };
  }
  if (title.length < 5 || title.length > 110) {
    return { ok: false, errorKey: 'titleTooShort' };
  }
  if (!sanitizeUserText(title).safe) {
    return { ok: false, errorKey: 'unsafeContactInfo' };
  }

  const description = input.description.trim();
  if (!description) {
    return { ok: false, errorKey: 'descriptionRequired' };
  }
  if (description.length < 15 || description.length > 600) {
    return { ok: false, errorKey: 'descriptionTooShort' };
  }
  if (!sanitizeUserText(description).safe) {
    return { ok: false, errorKey: 'unsafeContactInfo' };
  }

  if (!isValidIanaTimezone(input.timezone)) {
    return { ok: false, errorKey: 'invalidTimezone' };
  }

  const startsAtIso = parseZonedDateTimeToIso({
    dateStr: input.dateStr,
    timeStr: input.timeStr,
    timezone: input.timezone,
  });
  if (!startsAtIso) {
    return { ok: false, errorKey: 'invalidDateTime' };
  }

  const startsMs = Date.parse(startsAtIso);
  if (startsMs <= nowMs - 60_000) {
    return { ok: false, errorKey: 'eventInPast' };
  }

  const locationCheck = validateEventLocationPrivacy(input.locationLabel);
  if (!locationCheck.safe) {
    return {
      ok: false,
      errorKey: locationCheck.reason === 'empty' ? 'locationRequired' : 'unsafePrivateLocation',
    };
  }

  if (authorAgeGroup === '15-17' && !input.isMinorSafe) {
    return { ok: false, errorKey: 'minorCannotPublish18Plus' };
  }

  const safeType = normalizeEventType(input.eventType);
  const rawImage = input.imageUrl?.trim() ?? '';
  const resolvedImageUrl = rawImage || getEventTypeMeta(safeType).defaultImageUrl;
  if (!ALLOWED_EVENT_IMAGE_URLS.has(resolvedImageUrl)) {
    return { ok: false, errorKey: 'invalidImage' };
  }

  const safeDurationHours = Math.max(1, Math.min(72, Math.round(Number(input.durationHours) || 2)));
  const endsAtIso = new Date(startsMs + safeDurationHours * 3_600_000).toISOString();

  return {
    ok: true,
    startsAtIso,
    endsAtIso,
    resolvedImageUrl,
  };
}

export interface EventReminderSchedule {
  eventId: string;
  remindAtIso: string;
  leadMinutes: ReminderLeadMinutes;
  isDue: boolean;
  minutesUntilStart: number;
}

export function computeReminderSchedule(params: {
  eventId: string;
  startsAtIso: string;
  leadMinutes: number;
  nowMs?: number;
}): EventReminderSchedule {
  const nowMs = params.nowMs ?? Date.now();
  const startsMs = Date.parse(params.startsAtIso);
  const safeLead = normalizeReminderLeadMinutes(params.leadMinutes);
  const remindAtMs = Number.isNaN(startsMs) ? nowMs : startsMs - safeLead * 60_000;
  const minutesUntilStart = Number.isNaN(startsMs)
    ? 0
    : Math.max(0, Math.round((startsMs - nowMs) / 60_000));

  return {
    eventId: params.eventId,
    remindAtIso: new Date(remindAtMs).toISOString(),
    leadMinutes: safeLead,
    isDue: !Number.isNaN(startsMs) && nowMs >= remindAtMs && nowMs < startsMs,
    minutesUntilStart,
  };
}

export function filterDiscoverEvents(params: {
  events: readonly DiscoverEventItem[];
  eventType?: DiscoverEventTypeFilter;
  category?: DiscoverCategoryValue | 'all';
  onlyAttending?: boolean;
}): DiscoverEventItem[] {
  const typeFilter = params.eventType ?? 'all';
  const catFilter = params.category ?? 'all';

  return params.events
    .filter((ev) => (typeFilter === 'all' ? true : ev.eventType === typeFilter))
    .filter((ev) => (catFilter === 'all' ? true : ev.category === catFilter))
    .filter((ev) => (params.onlyAttending ? ev.userAttending : true))
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
}
