import { EVENT_TIME_ZONE } from './eventSchedule.ts';
import type { PublicThumbnail } from './publicCalendarFeed.ts';

const calendarDate = new Intl.DateTimeFormat('en-US', {
  weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'
});
const clockOptions = { hour: 'numeric', minute: '2-digit' } as const;
const wallClock = new Intl.DateTimeFormat('en-US', { ...clockOptions, timeZone: 'UTC' });
const easternClock = new Intl.DateTimeFormat('en-US', { ...clockOptions, timeZone: EVENT_TIME_ZONE });

export function formatEventDate(date: string) {
  return calendarDate.format(new Date(date + 'T12:00:00Z'));
}

export function formatSiteEventTime(start: string, end?: string) {
  const format = (time: string) => wallClock.format(new Date('2000-01-01T' + time + ':00Z'));
  return end ? format(start) + ' – ' + format(end) : format(start);
}

export function formatFeedEventTime(start: number, end?: number) {
  const time = easternClock.format(start);
  return end === undefined ? time : time + ' – ' + easternClock.format(end);
}

export function eventDetailsHref(source: 'feed' | 'site', event: string) {
  return '/events/details/?' + new URLSearchParams({ source, event });
}

export function directionsHref(address: string) {
  return 'https://www.google.com/maps/dir/?' + new URLSearchParams({ api: '1', destination: address });
}

export function displayEventThumbnail(image: HTMLImageElement, thumbnail?: PublicThumbnail) {
  if (!thumbnail) return;
  image.alt = thumbnail.alt ?? '';
  image.addEventListener('error', () => { image.hidden = true; }, { once: true });
  image.src = thumbnail.path;
  image.hidden = false;
}

// The static catalogue has both street addresses and city-only locations.
export function siteEventAddress(location: string) {
  return /^\d+\s/.test(location) ? location : undefined;
}

export function displayEventVenue(container: HTMLElement, venue: {
  name?: string; address?: string; website?: string; location?: string
}) {
  const { name, address, website, location } = venue;
  const label = container.querySelector<HTMLElement>('[data-venue-name]')!;
  const venueLink = container.querySelector<HTMLAnchorElement>('[data-venue-link]')!;
  const directions = container.querySelector<HTMLAnchorElement>('[data-venue-directions]')!;
  const locality = container.querySelector<HTMLElement>('[data-venue-location]')!;

  label.textContent = name ?? '';
  label.hidden = !name || Boolean(website);
  venueLink.textContent = name || 'Venue website';
  if (website) venueLink.href = website;
  venueLink.hidden = !website;
  directions.textContent = address ?? '';
  if (address) {
    directions.href = directionsHref(address);
    directions.setAttribute('aria-label', 'Directions to ' + address);
  }
  directions.hidden = !address;
  locality.textContent = location ?? '';
  locality.hidden = !location || Boolean(address);
  container.hidden = !name && !address && !website && !location;
}
