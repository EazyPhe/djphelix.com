import { getEventVisibility } from '../lib/eventSchedule';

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
let refreshTimer: number | undefined;

const refreshEvents = () => {
  window.clearTimeout(refreshTimer);
  const now = Date.now();
  const { total, visible, nextExpiry } = getEventVisibility(events, activeTags, now, period);
  const visibleElements = new Set(visible.map((event) => event.element));
  events.forEach(({ element }) => { element.hidden = !visibleElements.has(element); });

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
