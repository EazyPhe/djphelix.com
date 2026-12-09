import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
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
  // Future appearances can be added without changing this historical regression.
  const historical = upcomingEvents.filter((event) => event.date >= '2026-09-05' && event.date <= '2026-10-11');
  assert.equal(historical.length, 13);
  const events = historical.map((event) => ({ ...event, endsAt: getEventEndTimestamp(event) }));
  assert.equal(getEventVisibility(events, new Set(), at('2026-12-09T09:00:00Z')).upcoming.length, 0);
  // On October 10 after the afternoon show, only the bonfire and next day remain.
  const then = getEventVisibility(events, new Set(), at('2026-10-10T21:30:00Z'));
  assert.deepEqual(then.upcoming.map((event) => event.slug).sort(), [
    'sailing-cow-2026-10-11', 'yarmouth-seaside-festival-bonfire-2026-10-10'
  ]);
});

// Exercise the actual client controller with deterministic DOM and clock seams.
// Browser layout is checked separately; these tests prove expiry/resume behavior.
function calendarHarness(records, initialNow = 200) {
  let now = initialNow;
  let timerId = 0;
  const timers = new Map();
  const documentListeners = new Map();
  const windowListeners = new Map();
  const element = (dataset = {}) => ({
    dataset, hidden: true, textContent: '', attributes: {}, listeners: new Map(),
    classList: { toggle() {} },
    setAttribute(name, value) { this.attributes[name] = value; },
    addEventListener(name, callback) { this.listeners.set(name, callback); }
  });
  const cards = records.map((record) => element({ endsAt: String(record.endsAt), tags: record.tags.join('|') }));
  const buttons = ['Free', 'Outdoor', 'Ticketed'].map((tag) => element({ filterTag: tag }));
  const nodes = Object.fromEntries(['filter-reset', 'event-filters', 'event-grid', 'filter-status', 'no-filter-results', 'no-public-events']
    .map((name) => [`[data-${name}]`, element()]));
  const document = {
    hidden: false,
    querySelector: (selector) => nodes[selector],
    querySelectorAll: (selector) => selector === '[data-filter-tag]' ? buttons : cards,
    addEventListener: (name, callback) => documentListeners.set(name, callback)
  };
  const window = {
    setTimeout(callback, delay) { timers.set(++timerId, { callback, at: now + delay }); return timerId; },
    clearTimeout: (id) => timers.delete(id),
    addEventListener: (name, callback) => windowListeners.set(name, callback)
  };
  const source = readFileSync(new URL('../../src/scripts/upcomingEvents.ts', import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  vm.runInNewContext(outputText, {
    document, window, exports: {}, Date: class extends Date { static now() { return now; } },
    require: (path) => { assert.equal(path, '../lib/eventSchedule'); return { getEventVisibility }; }
  });
  return {
    cards, buttons, nodes, timers, document,
    click(tag) { (tag ? buttons.find((button) => button.dataset.filterTag === tag) : nodes['[data-filter-reset]']).listeners.get('click')(); },
    advanceTo(value) {
      for (;;) {
        const next = [...timers.entries()].filter(([, timer]) => timer.at <= value).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        now = next[1].at; timers.delete(next[0]); next[1].callback();
      }
      now = value;
    },
    resumeAt(value, event = 'visibilitychange') {
      now = value;
      (event === 'pageshow' ? windowListeners : documentListeners).get(event)();
    }
  };
}

test('client counts, filters, reset, and exact timer expiry stay synchronized', () => {
  const view = calendarHarness([
    { endsAt: 100, tags: ['Free'] },
    { endsAt: 300, tags: ['Free', 'Outdoor'] },
    { endsAt: 400, tags: ['Free'] }
  ]);
  const node = (name) => view.nodes[`[data-${name}]`];
  assert.equal(node('filter-status').textContent, '2 upcoming events');
  assert.deepEqual(view.cards.map((card) => card.hidden), [true, false, false]);
  view.click('Outdoor');
  assert.equal(view.buttons[1].attributes['aria-pressed'], 'true');
  assert.equal(node('filter-status').textContent, '1 of 2 upcoming events shown');
  view.click('Ticketed');
  assert.equal(node('no-filter-results').hidden, false);
  assert.equal(node('no-public-events').hidden, true);
  view.click();
  assert.equal(node('filter-status').textContent, '2 upcoming events');
  assert.ok(view.buttons.every((button) => button.attributes['aria-pressed'] === 'false'));
  view.advanceTo(300);
  assert.equal(node('filter-status').textContent, '1 upcoming event');
  assert.deepEqual(view.cards.map((card) => card.hidden), [true, true, false]);
  view.advanceTo(400);
  assert.equal(node('filter-status').textContent, '0 upcoming events');
  assert.equal(node('no-public-events').hidden, false);
  assert.equal(node('no-filter-results').hidden, true);
  assert.equal(node('event-filters').hidden, true);
  assert.equal(node('event-grid').hidden, true);
  assert.equal(view.timers.size, 0);
});

test('returning from a suspended tab or browser history expires stale cards', () => {
  for (const event of ['visibilitychange', 'pageshow']) {
    const view = calendarHarness([{ endsAt: 300, tags: ['Free'] }]);
    view.resumeAt(400, event);
    assert.equal(view.cards[0].hidden, true);
    assert.equal(view.nodes['[data-no-public-events]'].hidden, false);
    assert.equal(view.nodes['[data-filter-status]'].textContent, '0 upcoming events');
  }
});
