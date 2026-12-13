import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeReminderSchedule,
  filterDiscoverEvents,
  formatEventDateTimeWithZone,
  parseZonedDateTimeToIso,
  sanitizeEventLocationLabel,
  validateEventLocationPrivacy,
  validatePublishEventInput,
} from './discoverEvents.ts';
import type { DiscoverEventItem } from './discover.ts';

describe('Discover Events — Location Privacy & Publishing Validation', () => {
  it('blocks private street addresses, apartment numbers, access codes, GPS coordinates, and contact handles', () => {
    assert.equal(validateEventLocationPrivacy('14 rue de Rivoli, Paris').safe, false);
    assert.equal(validateEventLocationPrivacy('42 Avenue Jean Jaurès').safe, false);
    assert.equal(validateEventLocationPrivacy('Chez moi, Apt 4B').safe, false);
    assert.equal(validateEventLocationPrivacy('Lyon 69001 digicode 4521').safe, false);
    assert.equal(validateEventLocationPrivacy('45.7640, 4.8357').safe, false);
    assert.equal(validateEventLocationPrivacy('https://discord.gg/private123').safe, false);
    assert.equal(validateEventLocationPrivacy('Contact 0612345678').safe, false);

    assert.equal(validateEventLocationPrivacy('En ligne · Studio Audio VIBE').safe, true);
    assert.equal(
      validateEventLocationPrivacy('Lyon · Médiathèque Part-Dieu (encadré)').safe,
      true
    );
    assert.equal(
      validateEventLocationPrivacy('Montréal · Parc Laurier (espace public encadré)').safe,
      true
    );
  });

  it('scrubs unsafe location strings defensively with safe fallback labels', () => {
    const scrubbed = sanitizeEventLocationLabel(
      '12 bis rue des Lilas, digicode 1234',
      'supervised_meetup',
      'fr'
    );
    assert.ok(!scrubbed.includes('Lilas'));
    assert.ok(!scrubbed.includes('1234'));
    assert.equal(scrubbed, 'Lyon · Médiathèque publique (encadré)');
  });

  it('validates event publish inputs, enforces future time, IANA timezone, and minor restriction', () => {
    const nowMs = Date.parse('2026-12-13T10:00:00.000Z');

    // Past date rejected
    const pastCheck = validatePublishEventInput(
      {
        communityId: 'comm_synth',
        eventType: 'online_event',
        title: 'Jam Synthé Past',
        description: 'Une description suffisamment longue pour être valide.',
        dateStr: '2026-12-12',
        timeStr: '12:00',
        timezone: 'Europe/Paris',
        durationHours: 2,
        locationLabel: 'En ligne · Studio VIBE',
        isMinorSafe: true,
      },
      '18-30',
      nowMs
    );
    assert.equal(pastCheck.ok, false);
    assert.equal(pastCheck.errorKey, 'eventInPast');

    // Minor cannot publish 18+ event
    const minorAdultCheck = validatePublishEventInput(
      {
        communityId: 'comm_synth',
        eventType: 'workshop',
        title: 'Atelier Nocturne 18+',
        description: 'Une description suffisamment longue pour être valide.',
        dateStr: '2026-12-20',
        timeStr: '20:00',
        timezone: 'Europe/Paris',
        durationHours: 2,
        locationLabel: 'En ligne · Studio VIBE',
        isMinorSafe: false,
      },
      '15-17',
      nowMs
    );
    assert.equal(minorAdultCheck.ok, false);
    assert.equal(minorAdultCheck.errorKey, 'minorCannotPublish18Plus');

    // Private address rejected
    const privateLocCheck = validatePublishEventInput(
      {
        communityId: 'comm_synth',
        eventType: 'supervised_meetup',
        title: 'Rencontre créative',
        description: 'Une description suffisamment longue pour être valide.',
        dateStr: '2026-12-20',
        timeStr: '15:00',
        timezone: 'Europe/Paris',
        durationHours: 2,
        locationLabel: '88 boulevard Voltaire, étage 3',
        isMinorSafe: true,
      },
      '18-30',
      nowMs
    );
    assert.equal(privateLocCheck.ok, false);
    assert.equal(privateLocCheck.errorKey, 'unsafePrivateLocation');

    // Valid event succeeds with zoned ISO conversion
    const valid = validatePublishEventInput(
      {
        communityId: 'comm_synth',
        eventType: 'creative_contest',
        title: 'Concours Boucle Lo-Fi 90s',
        description: 'Compose un extrait de 45 secondes avec un synthé analogique ou logiciel.',
        dateStr: '2026-12-20',
        timeStr: '19:30',
        timezone: 'Europe/Paris',
        durationHours: 3,
        locationLabel: 'En ligne · Galerie & Studio VIBE',
        isMinorSafe: true,
      },
      '18-30',
      nowMs
    );
    assert.equal(valid.ok, true);
    assert.ok(valid.startsAtIso);
    assert.ok(valid.endsAtIso);
    assert.equal(Date.parse(valid.endsAtIso!) - Date.parse(valid.startsAtIso!), 3 * 3_600_000);
  });

  it('formats date and time with explicit timezone and parses zoned timestamps accurately', () => {
    const iso = parseZonedDateTimeToIso({
      dateStr: '2026-12-20',
      timeStr: '19:30',
      timezone: 'Europe/Paris',
    });
    assert.ok(iso);
    // In winter, Europe/Paris is UTC+1 -> 19:30 Paris = 18:30Z
    assert.equal(iso, '2026-12-20T18:30:00.000Z');

    const formatted = formatEventDateTimeWithZone({
      startsAt: iso!,
      timezone: 'Europe/Paris',
      locale: 'fr',
    });
    assert.ok(formatted.timeWithZoneLabel.includes('19:30'));
    assert.ok(formatted.timeWithZoneLabel.includes('Europe/Paris'));
  });

  it('computes reminder schedules and filters events by type cleanly', () => {
    const nowMs = Date.parse('2026-12-20T18:00:00.000Z');
    const schedDue = computeReminderSchedule({
      eventId: 'evt_1',
      startsAtIso: '2026-12-20T18:30:00.000Z',
      leadMinutes: 60,
      nowMs,
    });
    assert.equal(schedDue.isDue, true);
    assert.equal(schedDue.minutesUntilStart, 30);

    const schedFuture = computeReminderSchedule({
      eventId: 'evt_2',
      startsAtIso: '2026-12-21T18:30:00.000Z',
      leadMinutes: 60,
      nowMs,
    });
    assert.equal(schedFuture.isDue, false);

    const sample: DiscoverEventItem[] = [
      {
        id: 'evt_a',
        communityId: 'comm_synth',
        communityNameFr: 'Midnight Synths',
        communityNameEn: 'Midnight Synths',
        eventType: 'workshop',
        titleFr: 'Atelier Synth',
        titleEn: 'Synth Workshop',
        descriptionFr: 'Desc',
        descriptionEn: 'Desc',
        imageUrl: '',
        locationLabel: 'En ligne · VIBE',
        timezone: 'Europe/Paris',
        startsAt: '2026-12-22T18:00:00.000Z',
        endsAt: null,
        category: 'music',
        isMinorSafe: true,
        attendeesCount: 20,
        userAttending: true,
      },
      {
        id: 'evt_b',
        communityId: 'comm_visuals',
        communityNameFr: 'Atelier Print',
        communityNameEn: 'Print Lab',
        eventType: 'creative_contest',
        titleFr: 'Concours Poster',
        titleEn: 'Poster Contest',
        descriptionFr: 'Desc',
        descriptionEn: 'Desc',
        imageUrl: '',
        locationLabel: 'En ligne · VIBE',
        timezone: 'Europe/Paris',
        startsAt: '2026-12-21T18:00:00.000Z',
        endsAt: null,
        category: 'creative',
        isMinorSafe: true,
        attendeesCount: 35,
        userAttending: false,
      },
    ];

    const filtered = filterDiscoverEvents({ events: sample, eventType: 'creative_contest' });
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0].id, 'evt_b');

    const sortedAll = filterDiscoverEvents({ events: sample, eventType: 'all' });
    assert.deepEqual(
      sortedAll.map((e) => e.id),
      ['evt_b', 'evt_a']
    );
  });
});
