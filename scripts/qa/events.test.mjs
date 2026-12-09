import assert from 'node:assert/strict';
import test from 'node:test';
import { getEventEndTimestamp, getEventVisibility } from '../../src/lib/eventSchedule.ts';
import { upcomingEvents } from '../../src/data/events.ts';

const end = (date, startTime, endTime) => getEventEndTimestamp({ date, startTime, endTime });
const at = (iso) => Date.parse(iso);

test('Eastern summer and winter end times use their correct UTC offsets', () => {
  assert.equal(end('2026-10-10', '18:00', '21:00'), at('2026-10-11T01:00:00Z'));
  assert.equal(end('2026-12-10', '18:00', '21:00'), at('2026-12-11T02:00:00Z'));
});

test('events disappear exactly at their end, not at UTC midnight or their start', () => {
  const events = [{ endsAt: end('2026-10-10', '18:00', '21:00'), tags: ['Free'] }];
  assert.equal(getEventVisibility(events, new Set(), at('2026-10-11T00:30:00Z')).visible.length, 1);
  assert.equal(getEventVisibility(events, new Set(), events[0].endsAt - 1).visible.length, 1);
  assert.equal(getEventVisibility(events, new Set(), events[0].endsAt).visible.length, 0);
});

test('overnight events and unspecified ends expire on the correct Eastern date', () => {
  assert.equal(end('2026-12-31', '22:00', '02:00'), at('2027-01-01T07:00:00Z'));
  assert.equal(end('2026-12-31', '18:00'), at('2027-01-01T05:00:00Z'));
});

test('daylight-saving transitions and the repeated fall hour are deterministic', () => {
  assert.equal(end('2026-03-07', '22:00', '03:00'), at('2026-03-08T07:00:00Z'));
  assert.equal(end('2026-10-31', '22:00', '03:00'), at('2026-11-01T08:00:00Z'));
  assert.equal(end('2026-11-01', '00:30', '01:30'), at('2026-11-01T06:30:00Z'));
  assert.throws(() => end('2026-03-08', '01:00', '02:30'), /does not exist/);
});

test('invalid source dates and times fail the build instead of retaining bad listings', () => {
  for (const args of [['2026-02-30', '18:00', '21:00'], ['2026-12-10', '25:00', '21:00'], ['2026-12-10', '18:00', 'noon']]) {
    assert.throws(() => end(...args), /Invalid event/);
  }
});

test('counts and combined tags include only unexpired events', () => {
  const events = [
    { id: 'past', endsAt: 100, tags: ['Free', 'Outdoor'] },
    { id: 'both', endsAt: 300, tags: ['Free', 'Outdoor'] },
    { id: 'one', endsAt: 400, tags: ['Free'] },
    { id: 'invalid', endsAt: NaN, tags: ['Free', 'Outdoor'] }
  ];
  const selected = getEventVisibility(events, new Set(['Free', 'Outdoor']), 200);
  assert.equal(selected.upcoming.length, 2);
  assert.deepEqual(selected.visible.map((event) => event.id), ['both']);
  assert.equal(selected.nextExpiry, 300);
  assert.equal(getEventVisibility(events, new Set(['Ticketed']), 200).visible.length, 0);
  assert.equal(getEventVisibility(events, new Set(), 200).visible.length, 2);
  const expired = getEventVisibility(events, new Set(['Free']), 400);
  assert.equal(expired.upcoming.length, 0);
  assert.equal(expired.visible.length, 0);
  assert.equal(expired.nextExpiry, Infinity);
});

test('all 13 historical records remain intact and none is upcoming on review day', () => {
  assert.equal(upcomingEvents.length, 13);
  const events = upcomingEvents.map((event) => ({ ...event, endsAt: getEventEndTimestamp(event) }));
  assert.equal(getEventVisibility(events, new Set(), at('2026-12-09T09:00:00Z')).upcoming.length, 0);
  // On October 10 after the afternoon show, only the bonfire and next day remain.
  const then = getEventVisibility(events, new Set(), at('2026-10-10T21:30:00Z'));
  assert.deepEqual(then.upcoming.map((event) => event.slug).sort(), [
    'sailing-cow-2026-10-11', 'yarmouth-seaside-festival-bonfire-2026-10-10'
  ]);
});
