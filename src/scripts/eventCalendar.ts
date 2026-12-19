import { EVENT_TIME_ZONE, getEventVisibility } from '../lib/eventSchedule';
import type { PublicListing } from '../lib/publicCalendarFeed';

const period = document.querySelector<HTMLElement>('[data-event-period]')?.dataset.eventPeriod === 'past' ? 'past' : 'upcoming';
const filterButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-filter-tag]'));
const resetButton = document.querySelector<HTMLButtonElement>('[data-filter-reset]');
const filterPanel = document.querySelector<HTMLElement>('[data-event-filters]');
const grid = document.querySelector<HTMLElement>('[data-event-grid]');
const status = document.querySelector<HTMLElement>('[data-filter-status]');
const noFilterResults = document.querySelector<HTMLElement>('[data-no-filter-results]');
const noPublicEvents = document.querySelector<HTMLElement>('[data-no-public-events]');
const events = Array.from(document.querySelectorAll<HTMLElement>('[data-event-card]')).map((element) => ({
  element,
  endsAt: Number(element.dataset.endsAt),
  tags: (element.dataset.tags || '').split('|').filter(Boolean)
}));
const activeTags = new Set<string>();
let feedEvents: typeof events = [];
let refreshTimer: number | undefined;

const refreshEvents = () => {
  window.clearTimeout(refreshTimer);
  const now = Date.now();
  const allEvents = [...events, ...feedEvents];
  const { total, visible, nextExpiry } = getEventVisibility(allEvents, activeTags, now, period);
  const visibleElements = new Set(visible.map((event) => event.element));
  allEvents.forEach(({ element }) => { element.hidden = !visibleElements.has(element); });

  const message = activeTags.size && total > 0
    ? `${visible.length} of ${total} ${period} ${total === 1 ? 'event' : 'events'} shown`
    : `${total} ${period} ${total === 1 ? 'event' : 'events'}`;
  if (status && status.textContent !== message) status.textContent = message;
  if (filterPanel) filterPanel.hidden = total === 0;
  if (grid) grid.hidden = visible.length === 0;
  if (noPublicEvents) noPublicEvents.hidden = total > 0;
  if (noFilterResults) noFilterResults.hidden = total === 0 || visible.length > 0;
  resetButton?.classList.toggle('is-active', activeTags.size === 0);

  // Switch date periods at the actual end time even if the page stays open. The one-minute
  // cap also corrects clock changes; resume/back navigation rechecks below.
  if (Number.isFinite(nextExpiry)) {
    refreshTimer = window.setTimeout(refreshEvents, Math.min(60_000, Math.max(1, nextExpiry - now)));
  }
};

export function showFeedListings(listings: readonly PublicListing[]) {
  const template = document.querySelector<HTMLTemplateElement>('[data-public-listing-template]');
  if (!grid || !template || period !== 'upcoming') return;

  const listingDate = new Intl.DateTimeFormat('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: EVENT_TIME_ZONE
  });
  const listingTime = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric', minute: '2-digit', timeZone: EVENT_TIME_ZONE
  });
  const existingKeys = new Set(events.map(({ element }) => element.dataset.eventKey));
  const existingSlugs = new Set(events.map(({ element }) => element.dataset.eventSlug));
  const now = Date.now();
  feedEvents.forEach(({ element }) => element.remove());
  feedEvents = [];

  for (const listing of listings) {
    if (listing.endsAt <= now || existingKeys.has(listing.key) || existingSlugs.has(listing.id)) continue;
    const element = template.content.firstElementChild!.cloneNode(true) as HTMLElement;
    element.dataset.eventStart = listing.date + 'T' + listing.localStart;
    const date = element.querySelector('time')!;
    date.dateTime = listing.date;
    date.textContent = listingDate.format(listing.startsAt);
    element.querySelector('[data-listing-time]')!.textContent = listing.displayEnd === undefined
      ? listingTime.format(listing.startsAt)
      : listingTime.format(listing.startsAt) + ' – ' + listingTime.format(listing.displayEnd);
    element.querySelector('h2')!.textContent = listing.title;
    const location = element.querySelector<HTMLElement>('.event-location')!;
    if (listing.venue) {
      location.textContent = listing.venue;
      location.hidden = false;
    }
    const link = element.querySelector<HTMLAnchorElement>('.event-link')!;
    if (listing.url) {
      link.href = listing.url;
      link.hidden = false;
    }
    feedEvents.push({ element, endsAt: listing.endsAt, tags: [] });
  }

  // Insert into the existing start-time order while leaving the static cards in place.
  for (const { element } of feedEvents) {
    const next = Array.from(grid.children).find((card) =>
      (card as HTMLElement).dataset.eventStart! > element.dataset.eventStart!);
    grid.insertBefore(element, next ?? null);
  }
  refreshEvents();
}

filterButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const tag = button.dataset.filterTag;
    if (!tag) return;
    if (activeTags.has(tag)) activeTags.delete(tag);
    else activeTags.add(tag);
    button.setAttribute('aria-pressed', String(activeTags.has(tag)));
    refreshEvents();
  });
});

resetButton?.addEventListener('click', () => {
  activeTags.clear();
  filterButtons.forEach((button) => button.setAttribute('aria-pressed', 'false'));
  refreshEvents();
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshEvents(); });
window.addEventListener('pageshow', refreshEvents);
refreshEvents();
