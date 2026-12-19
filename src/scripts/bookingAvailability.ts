import { getEventEndTimestamp } from '../lib/eventSchedule';
import { easternDate, FEED_MAX_AGE, isFreshFeed, loadPublicCalendarFeed } from '../lib/publicCalendarFeed';
import { showFeedListings } from './eventCalendar';

const root = document.querySelector<HTMLElement>('[data-booking-availability]');
if (root) void startAvailability(root);

async function startAvailability(root: HTMLElement) {
  const status = root.querySelector<HTMLElement>('[data-availability-status]')!;
  const controls = root.querySelector<HTMLElement>('[data-availability-controls]')!;
  const monthTitle = root.querySelector<HTMLElement>('[data-availability-month]')!;
  const days = root.querySelector<HTMLTableSectionElement>('[data-availability-days]')!;
  const template = root.querySelector<HTMLTemplateElement>('[data-availability-day-template]')!;
  const selectedTitle = root.querySelector<HTMLElement>('[data-availability-date]')!;
  const detail = root.querySelector<HTMLElement>('[data-availability-detail]')!;

  const fullDate = new Intl.DateTimeFormat('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC'
  });
  const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const monthName = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', timeZone: 'UTC' });

  const dateObject = (key: string) => new Date(key + 'T00:00:00Z');
  const dateKey = (date: Date) => date.toISOString().slice(0, 10);
  let selected = easternDate(Date.now());
  let focused = selected;
  let loading = true;
  let feed: Awaited<ReturnType<typeof loadPublicCalendarFeed>>;
  let freshListingsShown = false;
  let refreshTimer: number | undefined;

  function render(restoreFocus = false) {
    const now = Date.now();
    const today = easternDate(now);
    const live = feed && isFreshFeed(feed, now) ? feed : undefined;
    const coverage = live && (today > live.startDate ? today : live.startDate);
    const sourceNotice = live?.availabilitySource === 'crm-only'
      ? ' Only known DJ booking blocks from our booking records are shown. Ask about your date to confirm availability.'
      : '';
    const availabilityMessage = loading
      ? 'Checking booking availability…'
      : !feed
        ? 'Online availability is currently unavailable. Ask about your date.'
        : !live
          ? 'Online availability is out of date. Ask about your date.'
          : today > live.endDate
            ? 'Online availability does not cover upcoming dates. Ask about your date.'
            : 'Coverage (Eastern Time): ' + shortDate.format(dateObject(coverage!)) + ' through ' + shortDate.format(dateObject(live.endDate)) + '.' + sourceNotice;
    if (status.textContent !== availabilityMessage) status.textContent = availabilityMessage;

    const blockFor = (date: string) => date >= today ? live?.busyDates.get(date) : undefined;
    const selectedBlock = blockFor(selected);
    selectedTitle.textContent = fullDate.format(dateObject(selected));
    detail.textContent = selected < today
      ? 'Past date.'
      : selectedBlock === 'booked'
        ? 'Booked.'
        : selectedBlock === 'unavailable'
          ? 'Unavailable.'
          : live && selected >= live.startDate && selected <= live.endDate
            ? 'Ask about this date to confirm availability.'
            : live
              ? 'This date is outside the calendar’s coverage. Ask about availability.'
              : 'Availability for this date is unconfirmed.';

    const first = dateObject(focused.slice(0, 7) + '-01');
    const month = first.getUTCMonth();
    monthTitle.textContent = monthName.format(first);
    const cursor = new Date(first);
    cursor.setUTCDate(1 - first.getUTCDay());
    const rows = document.createDocumentFragment();
    let focusedButton: HTMLButtonElement | undefined;

    do {
      const row = document.createElement('tr');
      for (let column = 0; column < 7; column++) {
        const cell = row.insertCell();
        if (cursor.getUTCMonth() === month) {
          const key = dateKey(cursor);
          const block = blockFor(key);
          const button = template.content.firstElementChild!.cloneNode(true) as HTMLButtonElement;
          button.dataset.date = key;
          button.tabIndex = key === focused ? 0 : -1;
          button.setAttribute('aria-pressed', String(key === selected));
          if (key === today) button.setAttribute('aria-current', 'date');
          const label = fullDate.format(cursor);
          button.setAttribute('aria-label', block ? label + ', ' + block : label);
          button.querySelector('[data-day-number]')!.textContent = String(cursor.getUTCDate());
          if (block) {
            const mark = button.querySelector<HTMLElement>('[data-day-mark]')!;
            mark.dataset.block = block;
            mark.textContent = block === 'booked' ? 'B' : 'U';
          }
          cell.append(button);
          if (key === focused) focusedButton = button;
        }
        cursor.setUTCDate(cursor.getUTCDate() + 1);
      }
      rows.append(row);
    } while (cursor.getUTCMonth() === month);

    days.replaceChildren(rows);
    if (restoreFocus) focusedButton?.focus();

    if (Boolean(live) !== freshListingsShown) {
      showFeedListings(live?.listings ?? []);
      freshListingsShown = Boolean(live);
    }

    // Reassess an open tab when coverage becomes past or the snapshot becomes stale.
    window.clearTimeout(refreshTimer);
    const midnight = getEventEndTimestamp({ date: today, startTime: '00:00' });
    const expiresAt = live ? Math.min(midnight, live.generatedAt + FEED_MAX_AGE) : midnight;
    refreshTimer = window.setTimeout(refresh, Math.max(1, expiresAt - now));
  }

  function refresh() {
    render(days.contains(document.activeElement));
  }

  function shiftMonth(date: Date, offset: number) {
    const day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + offset + 1, 0);
    date.setUTCDate(Math.min(day, date.getUTCDate()));
  }

  function selectMonth(offset: number) {
    const date = dateObject(focused);
    shiftMonth(date, offset);
    if (date.getUTCFullYear() < 1000 || date.getUTCFullYear() > 9999) return;
    selected = focused = dateKey(date);
    render();
  }

  root.querySelector('[data-availability-prev]')!.addEventListener('click', () => selectMonth(-1));
  root.querySelector('[data-availability-next]')!.addEventListener('click', () => selectMonth(1));

  days.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>('[data-date]');
    if (!button?.dataset.date) return;
    selected = focused = button.dataset.date;
    render(true);
  });

  days.addEventListener('keydown', (event) => {
    const date = dateObject(focused);
    switch (event.key) {
      case 'ArrowLeft': date.setUTCDate(date.getUTCDate() - 1); break;
      case 'ArrowRight': date.setUTCDate(date.getUTCDate() + 1); break;
      case 'ArrowUp': date.setUTCDate(date.getUTCDate() - 7); break;
      case 'ArrowDown': date.setUTCDate(date.getUTCDate() + 7); break;
      case 'Home': date.setUTCDate(date.getUTCDate() - date.getUTCDay()); break;
      case 'End': date.setUTCDate(date.getUTCDate() + 6 - date.getUTCDay()); break;
      case 'PageUp': shiftMonth(date, event.shiftKey ? -12 : -1); break;
      case 'PageDown': shiftMonth(date, event.shiftKey ? 12 : 1); break;
      default: return;
    }
    event.preventDefault();
    if (date.getUTCFullYear() < 1000 || date.getUTCFullYear() > 9999) return;
    focused = dateKey(date);
    render(true);
  });

  status.hidden = false;
  controls.hidden = false;
  render();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  window.addEventListener('pageshow', refresh);

  feed = await loadPublicCalendarFeed();
  loading = false;
  refresh();
}
