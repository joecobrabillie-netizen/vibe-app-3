import crypto from 'node:crypto';
import { and, asc, desc, eq, inArray, or } from 'drizzle-orm';
import { db } from './index.ts';
import {
  discoverCommunities,
  discoverCommunityEvents,
  discoverEventReminders,
  discoverEventRsvps,
  userBlocks,
  userCommunityMemberships,
  userNotifications,
  userProfiles,
  userSafetySettings,
} from './schema.ts';
import { ensureSeededDiscoverData } from './discover.ts';
import { withDbRetry } from '../logic/dbResilience.ts';
import {
  filterCommunityForAge,
  normalizeDiscoverCategory,
  paginateItems,
  type DiscoverCategory,
  type DiscoverCommunityItem,
  type DiscoverEventItem,
} from '../logic/discover.ts';
import {
  computeReminderSchedule,
  getEventTypeMeta,
  normalizeEventType,
  normalizeEventTypeFilter,
  normalizeReminderLeadMinutes,
  sanitizeEventLocationLabel,
  validatePublishEventInput,
  type DiscoverEventTypeFilter,
  type PublishEventErrorKey,
  type PublishEventInput,
  type ReminderLeadMinutes,
} from '../logic/discoverEvents.ts';
import { getAgeGroup } from '../logic/vibeRules.ts';
import type { AgeGroup } from '../types/vibe.ts';

export interface DiscoverEventsFeedResponse {
  items: DiscoverEventItem[];
  total: number;
  hasMore: boolean;
  offset: number;
  limit: number;
  activeEventType: DiscoverEventTypeFilter;
  typeCounts: Record<DiscoverEventTypeFilter, number>;
  activeReminders: Array<{
    eventId: string;
    titleFr: string;
    titleEn: string;
    startsAt: string;
    timezone: string;
    leadMinutes: ReminderLeadMinutes;
    remindAtIso: string;
    isDue: boolean;
    minutesUntilStart: number;
  }>;
  eventNotifications: Array<{
    id: string;
    eventId: string;
    communityId: string;
    type: 'event_reminder' | 'event_published';
    messageFr: string;
    messageEn: string;
    read: boolean;
    createdAt: string;
  }>;
  viewerAgeGroup: AgeGroup;
}

export interface DiscoverEventAttendeeItem {
  profileId: string;
  displayName: string;
  username: string;
  avatarUrl: string;
}

export interface DiscoverEventDetailResponse {
  event: DiscoverEventItem;
  community: DiscoverCommunityItem;
  isCommunityMember: boolean;
  attendees: DiscoverEventAttendeeItem[];
  reminder: {
    enabled: boolean;
    leadMinutes: ReminderLeadMinutes;
    remindAtIso: string;
    isDue: boolean;
    minutesUntilStart: number;
    notifiedAt: string | null;
  };
  notifications: Array<{
    id: string;
    type: 'event_reminder' | 'event_published';
    messageFr: string;
    messageEn: string;
    read: boolean;
    createdAt: string;
  }>;
}

async function getBlockedUids(viewerUid: string | null): Promise<Set<string>> {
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

async function dispatchDueEventReminders(viewerUid: string | null): Promise<void> {
  if (!viewerUid) return;

  const [safetyRows, reminderRows] = await withDbRetry(() =>
    Promise.all([
      db
        .select({ notifyCommunity: userSafetySettings.notifyCommunity })
        .from(userSafetySettings)
        .where(eq(userSafetySettings.uid, viewerUid))
        .limit(1),
      db
        .select({
          reminder: discoverEventReminders,
          event: discoverCommunityEvents,
        })
        .from(discoverEventReminders)
        .innerJoin(
          discoverCommunityEvents,
          eq(discoverEventReminders.eventId, discoverCommunityEvents.id)
        )
        .where(
          and(
            eq(discoverEventReminders.uid, viewerUid),
            eq(discoverEventReminders.enabled, true)
          )
        ),
    ])
  );

  if (safetyRows[0]?.notifyCommunity === false) return;

  const nowMs = Date.now();
  for (const row of reminderRows) {
    if (row.reminder.notifiedAt) continue;
    const sched = computeReminderSchedule({
      eventId: row.event.id,
      startsAtIso: row.event.startsAt.toISOString(),
      leadMinutes: row.reminder.leadMinutes,
      nowMs,
    });
    if (!sched.isDue) continue;

    await withDbRetry(async () => {
      await db
        .update(discoverEventReminders)
        .set({ notifiedAt: new Date(nowMs), updatedAt: new Date(nowMs) })
        .where(eq(discoverEventReminders.id, row.reminder.id));

      await db.insert(userNotifications).values({
        id: `unotif_evtdue_${crypto.randomUUID().slice(0, 12)}`,
        recipientUid: viewerUid,
        type: 'event_reminder',
        discussionId: row.event.communityId,
        commentId: row.event.id,
        actorUid: row.event.creatorUid,
        actorName: row.event.creatorName,
        messageFr: `Rappel : « ${row.event.titleFr} » commence bientôt (${sched.minutesUntilStart} min).`,
        messageEn: `Reminder: "${row.event.titleEn}" starts soon (${sched.minutesUntilStart} min).`,
        read: false,
      });
    });
  }
}

export async function listDiscoverEventsInDb(params: {
  viewerUid: string | null;
  viewerAgeGroup: AgeGroup;
  eventType?: DiscoverEventTypeFilter;
  category?: DiscoverCategory;
  offset?: number;
  limit?: number;
}): Promise<DiscoverEventsFeedResponse> {
  await ensureSeededDiscoverData();
  await dispatchDueEventReminders(params.viewerUid);

  const eventTypeFilter = normalizeEventTypeFilter(params.eventType);
  const categoryFilter = normalizeDiscoverCategory(params.category);
  const limit = Math.max(1, Math.min(24, Math.floor(params.limit ?? 6)));
  const offset = Math.max(0, Math.floor(params.offset ?? 0));

  const [eventRows, commRows, rsvpCountRows, viewerRsvpRows, viewerReminderRows, eventNotifRows] =
    await withDbRetry(() =>
      Promise.all([
        db
          .select()
          .from(discoverCommunityEvents)
          .where(
            params.viewerAgeGroup === '15-17'
              ? eq(discoverCommunityEvents.isMinorSafe, true)
              : undefined
          )
          .orderBy(asc(discoverCommunityEvents.startsAt)),
        db.select().from(discoverCommunities),
        db
          .select({
            eventId: discoverEventRsvps.eventId,
            count: sqlIntCount(discoverEventRsvps.eventId),
          })
          .from(discoverEventRsvps)
          .groupBy(discoverEventRsvps.eventId),
        params.viewerUid
          ? db
              .select({ eventId: discoverEventRsvps.eventId })
              .from(discoverEventRsvps)
              .where(eq(discoverEventRsvps.uid, params.viewerUid))
          : Promise.resolve([]),
        params.viewerUid
          ? db
              .select()
              .from(discoverEventReminders)
              .where(eq(discoverEventReminders.uid, params.viewerUid))
          : Promise.resolve([]),
        params.viewerUid
          ? db
              .select()
              .from(userNotifications)
              .where(
                and(
                  eq(userNotifications.recipientUid, params.viewerUid),
                  inArray(userNotifications.type, ['event_reminder', 'event_published'])
                )
              )
              .orderBy(desc(userNotifications.createdAt))
              .limit(10)
          : Promise.resolve([]),
      ])
    );

  const commMap = new Map(commRows.map((c) => [c.id, c]));
  const rsvpCountMap = new Map(rsvpCountRows.map((r) => [r.eventId, Number(r.count) || 0]));
  const viewerRsvpSet = new Set(viewerRsvpRows.map((r) => r.eventId));
  const viewerReminderMap = new Map(viewerReminderRows.map((r) => [r.eventId, r]));

  const ageSafeEvents: DiscoverEventItem[] = eventRows
    .filter((e) => filterCommunityForAge({ isMinorSafe: e.isMinorSafe }, params.viewerAgeGroup))
    .map((e) => {
      const comm = commMap.get(e.communityId);
      const eventType = normalizeEventType(e.eventType);
      const rem = viewerReminderMap.get(e.id);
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

  const categoryFiltered =
    categoryFilter === 'all'
      ? ageSafeEvents
      : ageSafeEvents.filter((e) => e.category === categoryFilter);

  const typeCounts: Record<DiscoverEventTypeFilter, number> = {
    all: categoryFiltered.length,
    online_event: 0,
    creative_contest: 0,
    collective_challenge: 0,
    workshop: 0,
    supervised_meetup: 0,
  };
  for (const ev of categoryFiltered) {
    typeCounts[ev.eventType] = (typeCounts[ev.eventType] ?? 0) + 1;
  }

  const finalList =
    eventTypeFilter === 'all'
      ? categoryFiltered
      : categoryFiltered.filter((e) => e.eventType === eventTypeFilter);

  const page = paginateItems(finalList, offset, limit);

  const nowMs = Date.now();
  const activeReminders = ageSafeEvents
    .filter((ev) => ev.reminderEnabled)
    .map((ev) => {
      const lead = normalizeReminderLeadMinutes(ev.reminderLeadMinutes);
      const sched = computeReminderSchedule({
        eventId: ev.id,
        startsAtIso: ev.startsAt,
        leadMinutes: lead,
        nowMs,
      });
      return {
        eventId: ev.id,
        titleFr: ev.titleFr,
        titleEn: ev.titleEn,
        startsAt: ev.startsAt,
        timezone: ev.timezone,
        leadMinutes: lead,
        remindAtIso: sched.remindAtIso,
        isDue: sched.isDue,
        minutesUntilStart: sched.minutesUntilStart,
      };
    })
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));

  const eventNotifications = eventNotifRows.map((n) => ({
    id: n.id,
    eventId: n.commentId,
    communityId: n.discussionId,
    type: (n.type === 'event_published' ? 'event_published' : 'event_reminder') as
      | 'event_reminder'
      | 'event_published',
    messageFr: n.messageFr,
    messageEn: n.messageEn,
    read: n.read,
    createdAt: n.createdAt.toISOString(),
  }));

  return {
    items: page.items,
    total: page.total,
    hasMore: page.hasMore,
    offset: page.offset,
    limit: page.limit,
    activeEventType: eventTypeFilter,
    typeCounts,
    activeReminders,
    eventNotifications,
    viewerAgeGroup: params.viewerAgeGroup,
  };
}

function sqlIntCount(col: typeof discoverEventRsvps.eventId) {
  return eqCountSql(col);
}

import { sql } from 'drizzle-orm';
function eqCountSql(_col: unknown) {
  return sql<number>`count(*)::int`;
}

export async function getDiscoverEventDetailInDb(params: {
  eventId: string;
  viewerUid: string | null;
  viewerAgeGroup: AgeGroup;
}): Promise<
  | { ok: true; detail: DiscoverEventDetailResponse }
  | { ok: false; code: 'not_found' | 'forbidden_minor'; error: string }
> {
  await ensureSeededDiscoverData();
  await dispatchDueEventReminders(params.viewerUid);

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
    return {
      ok: false,
      code: 'forbidden_minor',
      error: 'This 18+ event is restricted under 15-17 minor protection.',
    };
  }

  const blockedUids = await getBlockedUids(params.viewerUid);

  const [commRows, rsvpRows, dbMembersCountRows, viewerMembershipRows, reminderRows, notifRows] =
    await withDbRetry(() =>
      Promise.all([
        db
          .select()
          .from(discoverCommunities)
          .where(eq(discoverCommunities.id, evt.communityId))
          .limit(1),
        db
          .select()
          .from(discoverEventRsvps)
          .where(eq(discoverEventRsvps.eventId, evt.id))
          .orderBy(desc(discoverEventRsvps.createdAt)),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(userCommunityMemberships)
          .where(eq(userCommunityMemberships.communityId, evt.communityId)),
        params.viewerUid
          ? db
              .select({ id: userCommunityMemberships.id })
              .from(userCommunityMemberships)
              .where(
                and(
                  eq(userCommunityMemberships.uid, params.viewerUid),
                  eq(userCommunityMemberships.communityId, evt.communityId)
                )
              )
              .limit(1)
          : Promise.resolve([]),
        params.viewerUid
          ? db
              .select()
              .from(discoverEventReminders)
              .where(
                and(
                  eq(discoverEventReminders.eventId, evt.id),
                  eq(discoverEventReminders.uid, params.viewerUid)
                )
              )
              .limit(1)
          : Promise.resolve([]),
        params.viewerUid
          ? db
              .select()
              .from(userNotifications)
              .where(
                and(
                  eq(userNotifications.recipientUid, params.viewerUid),
                  eq(userNotifications.commentId, evt.id),
                  inArray(userNotifications.type, ['event_reminder', 'event_published'])
                )
              )
              .orderBy(desc(userNotifications.createdAt))
              .limit(6)
          : Promise.resolve([]),
      ])
    );

  const comm = commRows[0];
  const attendeeUids = rsvpRows
    .map((r) => r.uid)
    .filter((uid) => !blockedUids.has(uid))
    .slice(0, 10);

  const attendeeProfiles =
    attendeeUids.length > 0
      ? await withDbRetry(() =>
          db
            .select({
              uid: userProfiles.uid,
              displayName: userProfiles.displayName,
              username: userProfiles.username,
              avatarUrl: userProfiles.avatarUrl,
            })
            .from(userProfiles)
            .where(inArray(userProfiles.uid, attendeeUids))
        )
      : [];

  const profileByUid = new Map(attendeeProfiles.map((p) => [p.uid, p]));
  const attendees: DiscoverEventAttendeeItem[] = attendeeUids
    .map((uid) => {
      const p = profileByUid.get(uid);
      if (!p) return null;
      return {
        profileId: uid.replace(/^(demo|seed):/, ''),
        displayName: p.displayName,
        username: p.username,
        avatarUrl: p.avatarUrl || '/src/assets/images/avatar_maya_1796588028028.jpg',
      };
    })
    .filter((x): x is DiscoverEventAttendeeItem => Boolean(x));

  const eventType = normalizeEventType(evt.eventType);
  const rem = reminderRows[0];
  const leadMinutes = rem ? normalizeReminderLeadMinutes(rem.leadMinutes) : 60;
  const sched = computeReminderSchedule({
    eventId: evt.id,
    startsAtIso: evt.startsAt.toISOString(),
    leadMinutes,
  });

  const eventItem: DiscoverEventItem = {
    id: evt.id,
    communityId: evt.communityId,
    communityNameFr: comm?.nameFr ?? 'VIBE',
    communityNameEn: comm?.nameEn ?? 'VIBE',
    eventType,
    titleFr: evt.titleFr,
    titleEn: evt.titleEn,
    descriptionFr: evt.descriptionFr,
    descriptionEn: evt.descriptionEn,
    imageUrl: evt.imageUrl || getEventTypeMeta(eventType).defaultImageUrl,
    locationLabel: sanitizeEventLocationLabel(evt.locationLabel, eventType, 'fr'),
    timezone: evt.timezone || 'Europe/Paris',
    creatorName: evt.creatorName,
    supervisionLabelFr: evt.supervisionLabelFr,
    supervisionLabelEn: evt.supervisionLabelEn,
    startsAt: evt.startsAt.toISOString(),
    endsAt: evt.endsAt ? evt.endsAt.toISOString() : null,
    category: evt.category,
    isMinorSafe: evt.isMinorSafe,
    attendeesCount: evt.attendeesBase + rsvpRows.length,
    userAttending: Boolean(
      params.viewerUid && rsvpRows.some((r) => r.uid === params.viewerUid)
    ),
    reminderEnabled: Boolean(rem?.enabled),
    reminderLeadMinutes: leadMinutes,
  };

  const communityItem: DiscoverCommunityItem = {
    id: comm?.id ?? evt.communityId,
    slug: comm?.slug ?? 'vibe',
    nameFr: comm?.nameFr ?? 'VIBE',
    nameEn: comm?.nameEn ?? 'VIBE',
    descriptionFr: comm?.descriptionFr ?? '',
    descriptionEn: comm?.descriptionEn ?? '',
    coverUrl: comm?.coverUrl ?? '',
    accentColor:
      comm?.accentColor === 'mint' || comm?.accentColor === 'coral'
        ? comm.accentColor
        : 'violet',
    category: (comm?.category ?? 'creative') as DiscoverCommunityItem['category'],
    interestIds: Array.isArray(comm?.interestIdsJson) ? comm.interestIdsJson : [],
    privacyLevel:
      comm?.privacyLevel === 'request_to_join' || comm?.privacyLevel === 'private'
        ? comm.privacyLevel
        : 'public',
    isMinorSafe: comm?.isMinorSafe ?? evt.isMinorSafe,
    memberCount: (comm?.memberCountBase ?? 120) + (Number(dbMembersCountRows[0]?.count) || 0),
    activeMembersRecent: comm?.activeRecentBase ?? 24,
    recentPostsCount: 0,
    upcomingEventsCount: 1,
    createdAt: comm?.createdAt.toISOString() ?? new Date().toISOString(),
  };

  return {
    ok: true,
    detail: {
      event: eventItem,
      community: communityItem,
      isCommunityMember: viewerMembershipRows.length > 0,
      attendees,
      reminder: {
        enabled: Boolean(rem?.enabled),
        leadMinutes,
        remindAtIso: sched.remindAtIso,
        isDue: sched.isDue,
        minutesUntilStart: sched.minutesUntilStart,
        notifiedAt: rem?.notifiedAt ? rem.notifiedAt.toISOString() : null,
      },
      notifications: notifRows.map((n) => ({
        id: n.id,
        type: (n.type === 'event_published' ? 'event_published' : 'event_reminder') as
          | 'event_reminder'
          | 'event_published',
        messageFr: n.messageFr,
        messageEn: n.messageEn,
        read: n.read,
        createdAt: n.createdAt.toISOString(),
      })),
    },
  };
}

export async function publishCommunityEventInDb(params: {
  actorUid: string;
  actorName: string;
  actorAgeGroup: AgeGroup;
  input: PublishEventInput;
}): Promise<
  | { ok: true; event: DiscoverEventItem; notifiedMembersCount: number }
  | {
      ok: false;
      statusCode: 400 | 403 | 404;
      error: string;
      errorKey: PublishEventErrorKey | 'notCommunityMember' | 'forbiddenMinor' | 'notFound';
    }
> {
  await ensureSeededDiscoverData();

  const validation = validatePublishEventInput(params.input, params.actorAgeGroup);
  if (!validation.ok || !validation.startsAtIso || !validation.resolvedImageUrl) {
    return {
      ok: false,
      statusCode: 400,
      error: 'Invalid event payload or private location detected.',
      errorKey: validation.errorKey ?? 'unsafePrivateLocation',
    };
  }

  const [commRows, membershipRows] = await withDbRetry(() =>
    Promise.all([
      db
        .select()
        .from(discoverCommunities)
        .where(eq(discoverCommunities.id, params.input.communityId.trim()))
        .limit(1),
      db
        .select({ id: userCommunityMemberships.id })
        .from(userCommunityMemberships)
        .where(
          and(
            eq(userCommunityMemberships.uid, params.actorUid),
            eq(userCommunityMemberships.communityId, params.input.communityId.trim())
          )
        )
        .limit(1),
    ])
  );

  const comm = commRows[0];
  if (!comm) {
    return {
      ok: false,
      statusCode: 404,
      error: 'Organizing community not found.',
      errorKey: 'notFound',
    };
  }
  if (!filterCommunityForAge({ isMinorSafe: comm.isMinorSafe }, params.actorAgeGroup)) {
    return {
      ok: false,
      statusCode: 403,
      error: '18+ community restricted under minor protection.',
      errorKey: 'forbiddenMinor',
    };
  }
  if (membershipRows.length === 0) {
    return {
      ok: false,
      statusCode: 403,
      error: 'Only joined members of the community can publish an event.',
      errorKey: 'notCommunityMember',
    };
  }

  const effectiveMinorSafe = comm.isMinorSafe ? params.input.isMinorSafe : false;
  if (params.actorAgeGroup === '15-17' && !effectiveMinorSafe) {
    return {
      ok: false,
      statusCode: 403,
      error: 'Minors cannot publish 18+ events.',
      errorKey: 'minorCannotPublish18Plus',
    };
  }

  const safeType = normalizeEventType(params.input.eventType);
  const safeTitle = params.input.title.trim();
  const safeDescription = params.input.description.trim();
  const safeLocation = sanitizeEventLocationLabel(params.input.locationLabel, safeType, 'fr');
  const eventId = `evt_${crypto.randomUUID().slice(0, 10)}`;

  const supervisionLabelFr =
    safeType === 'supervised_meetup'
      ? 'Lieu public vérifié · Rencontre encadrée'
      : safeType === 'workshop'
      ? 'Atelier animé par la communauté'
      : safeType === 'creative_contest'
      ? 'Concours créatif communautaire'
      : safeType === 'collective_challenge'
      ? 'Défi collectif communautaire'
      : 'Session en ligne modérée';

  const supervisionLabelEn =
    safeType === 'supervised_meetup'
      ? 'Verified public venue · Supervised meetup'
      : safeType === 'workshop'
      ? 'Community-hosted workshop'
      : safeType === 'creative_contest'
      ? 'Community creative contest'
      : safeType === 'collective_challenge'
      ? 'Community collective challenge'
      : 'Moderated online session';

  const startsAt = new Date(validation.startsAtIso);
  const endsAt = validation.endsAtIso ? new Date(validation.endsAtIso) : null;

  await withDbRetry(async () => {
    await db.insert(discoverCommunityEvents).values({
      id: eventId,
      communityId: comm.id,
      creatorUid: params.actorUid,
      creatorName: params.actorName,
      eventType: safeType,
      titleFr: safeTitle,
      titleEn: safeTitle,
      descriptionFr: safeDescription,
      descriptionEn: safeDescription,
      imageUrl: validation.resolvedImageUrl!,
      locationLabel: safeLocation,
      timezone: params.input.timezone.trim(),
      supervisionLabelFr,
      supervisionLabelEn,
      startsAt,
      endsAt,
      category: comm.category,
      isMinorSafe: effectiveMinorSafe,
      attendeesBase: 0,
    });

    // Creator automatically participates & has a 60m reminder armed
    await db
      .insert(discoverEventRsvps)
      .values({ eventId, uid: params.actorUid })
      .onConflictDoNothing({
        target: [discoverEventRsvps.eventId, discoverEventRsvps.uid],
      });

    await db
      .insert(discoverEventReminders)
      .values({
        eventId,
        uid: params.actorUid,
        leadMinutes: 60,
        enabled: true,
      })
      .onConflictDoNothing({
        target: [discoverEventReminders.eventId, discoverEventReminders.uid],
      });
  });

  // Notify community members who have community notifications enabled (and respect minor protection + blocks)
  const blockedUids = await getBlockedUids(params.actorUid);
  const memberRows = await withDbRetry(() =>
    db
      .select({ uid: userCommunityMemberships.uid })
      .from(userCommunityMemberships)
      .where(eq(userCommunityMemberships.communityId, comm.id))
  );

  const candidateUids = memberRows
    .map((m) => m.uid)
    .filter((u) => u !== params.actorUid && !blockedUids.has(u));

  let notifiedMembersCount = 0;
  if (candidateUids.length > 0) {
    const safetyRows = await withDbRetry(() =>
      db
        .select({
          uid: userSafetySettings.uid,
          birthDate: userSafetySettings.birthDate,
          notifyCommunity: userSafetySettings.notifyCommunity,
        })
        .from(userSafetySettings)
        .where(inArray(userSafetySettings.uid, candidateUids))
    );
    const safetyMap = new Map(safetyRows.map((s) => [s.uid, s]));

    const notificationsToInsert: Array<typeof userNotifications.$inferInsert> = [];
    for (const memberUid of candidateUids) {
      const s = safetyMap.get(memberUid);
      if (s?.notifyCommunity === false) continue;
      if (!effectiveMinorSafe) {
        const memberAgeGroup = s?.birthDate ? getAgeGroup(s.birthDate).ageGroup : '15-17';
        if (memberAgeGroup === '15-17') continue;
      }
      notificationsToInsert.push({
        id: `unotif_evtpub_${crypto.randomUUID().slice(0, 12)}`,
        recipientUid: memberUid,
        type: 'event_published',
        discussionId: comm.id,
        commentId: eventId,
        actorUid: params.actorUid,
        actorName: params.actorName,
        messageFr: `${comm.nameFr} a publié un nouvel événement : « ${safeTitle} ».`,
        messageEn: `${comm.nameEn} published a new event: "${safeTitle}".`,
        read: false,
      });
    }

    if (notificationsToInsert.length > 0) {
      await withDbRetry(() => db.insert(userNotifications).values(notificationsToInsert));
      notifiedMembersCount = notificationsToInsert.length;
    }
  }

  return {
    ok: true,
    notifiedMembersCount,
    event: {
      id: eventId,
      communityId: comm.id,
      communityNameFr: comm.nameFr,
      communityNameEn: comm.nameEn,
      eventType: safeType,
      titleFr: safeTitle,
      titleEn: safeTitle,
      descriptionFr: safeDescription,
      descriptionEn: safeDescription,
      imageUrl: validation.resolvedImageUrl,
      locationLabel: safeLocation,
      timezone: params.input.timezone.trim(),
      creatorName: params.actorName,
      supervisionLabelFr,
      supervisionLabelEn,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt ? endsAt.toISOString() : null,
      category: comm.category,
      isMinorSafe: effectiveMinorSafe,
      attendeesCount: 1,
      userAttending: true,
      reminderEnabled: true,
      reminderLeadMinutes: 60,
    },
  };
}

export async function upsertEventReminderInDb(params: {
  eventId: string;
  uid: string;
  viewerAgeGroup: AgeGroup;
  enabled: boolean;
  leadMinutes: number;
  sendReminderAlertNow?: boolean;
}): Promise<
  | {
      ok: true;
      reminder: {
        enabled: boolean;
        leadMinutes: ReminderLeadMinutes;
        remindAtIso: string;
        isDue: boolean;
        minutesUntilStart: number;
        notifiedAt: string | null;
      };
    }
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

  const leadMinutes = normalizeReminderLeadMinutes(params.leadMinutes);
  const now = new Date();
  const sched = computeReminderSchedule({
    eventId: evt.id,
    startsAtIso: evt.startsAt.toISOString(),
    leadMinutes,
    nowMs: now.getTime(),
  });

  const shouldSendNotif =
    params.enabled && (params.sendReminderAlertNow || sched.isDue);

  await withDbRetry(async () => {
    await db
      .insert(discoverEventReminders)
      .values({
        eventId: evt.id,
        uid: params.uid,
        leadMinutes,
        enabled: params.enabled,
        notifiedAt: shouldSendNotif ? now : null,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [discoverEventReminders.eventId, discoverEventReminders.uid],
        set: {
          leadMinutes,
          enabled: params.enabled,
          notifiedAt: shouldSendNotif ? now : null,
          updatedAt: now,
        },
      });

    if (params.enabled) {
      const safetyRows = await db
        .select({ notifyCommunity: userSafetySettings.notifyCommunity })
        .from(userSafetySettings)
        .where(eq(userSafetySettings.uid, params.uid))
        .limit(1);

      if (safetyRows[0]?.notifyCommunity !== false) {
        const leadLabelFr =
          leadMinutes === 15 ? '15 min' : leadMinutes === 1440 ? '24 h' : '1 h';
        const leadLabelEn =
          leadMinutes === 15 ? '15 min' : leadMinutes === 1440 ? '24h' : '1h';

        await db.insert(userNotifications).values({
          id: `unotif_evtrem_${crypto.randomUUID().slice(0, 12)}`,
          recipientUid: params.uid,
          type: 'event_reminder',
          discussionId: evt.communityId,
          commentId: evt.id,
          actorUid: evt.creatorUid,
          actorName: evt.creatorName,
          messageFr: params.sendReminderAlertNow
            ? `Rappel immédiat pour « ${evt.titleFr} » (${evt.locationLabel}).`
            : `Rappel activé (${leadLabelFr} avant) pour « ${evt.titleFr} ».`,
          messageEn: params.sendReminderAlertNow
            ? `Instant reminder for "${evt.titleEn}" (${evt.locationLabel}).`
            : `Reminder set (${leadLabelEn} before) for "${evt.titleEn}".`,
          read: false,
        });
      }
    }
  });

  return {
    ok: true,
    reminder: {
      enabled: params.enabled,
      leadMinutes,
      remindAtIso: sched.remindAtIso,
      isDue: sched.isDue,
      minutesUntilStart: sched.minutesUntilStart,
      notifiedAt: shouldSendNotif ? now.toISOString() : null,
    },
  };
}
