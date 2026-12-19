import { upcomingEvents } from '../data/events';
import { getEventEndTimestamp, getEventStartTimestamp } from '../lib/eventSchedule';
import { eventCalendarFile } from '../lib/eventCalendarFile';
import {
  displayEventThumbnail, displayEventVenue, eventDetailsHref, formatEventDate, formatFeedEventTime, formatSiteEventTime, siteEventAddress
} from '../lib/eventPresentation';
import { isFreshFeed, loadPublicCalendarFeed, publicHttpsLink } from '../lib/publicCalendarFeed';
import { showEventResponses } from './eventResponses';

const root = document.querySelector<HTMLElement>('[data-event-detail]');
if (root) void showEventDetails(root);

async function showEventDetails(root: HTMLElement) {
  const search = new URLSearchParams(window.location.search);
  const id = search.get('event');
  const source = search.get('source');
  if (!id || id.length > 128 || (source !== 'site' && source !== 'feed')) return;

  const title = root.querySelector<HTMLElement>('[data-event-title]')!;
  const status = root.querySelector<HTMLElement>('[data-event-status]')!;
  const content = root.querySelector<HTMLElement>('[data-event-content]')!;
  const date = root.querySelector<HTMLTimeElement>('[data-event-date]')!;
  const time = root.querySelector<HTMLElement>('[data-event-time]')!;
  const venue = root.querySelector<HTMLElement>('[data-event-venue]')!;
  const description = root.querySelector<HTMLElement>('[data-event-description]')!;
  const website = root.querySelector<HTMLAnchorElement>('[data-event-website]')!;
  const back = root.querySelector<HTMLAnchorElement>('[data-event-back]')!;

  status.textContent = 'Loading event details…';
  const siteEvent = source === 'site' ? upcomingEvents.find((candidate) => candidate.slug === id) : undefined;
  const feed = source === 'feed' ? await loadPublicCalendarFeed() : undefined;
  const now = Date.now();
  if (source === 'feed' && (!feed || !isFreshFeed(feed, now))) {
    status.textContent = 'Current public event details are unavailable. Try again later or return to upcoming events.';
    return;
  }

  const feedEvent = feed?.listings.find((candidate) => candidate.id === id && candidate.endsAt > now);
  const event = siteEvent ?? feedEvent;
  if (!event) {
    status.textContent = 'This event is no longer listed. Return to upcoming events to find other appearances.';
    return;
  }

  title.textContent = event.title;
  document.title = event.title + ' | DJ Phelix';
  date.dateTime = event.date;
  date.textContent = formatEventDate(event.date);
  const hours = siteEvent
    ? formatSiteEventTime(siteEvent.startTime, siteEvent.endTime)
    : formatFeedEventTime(feedEvent!.startsAt, feedEvent!.displayEnd);
  time.textContent = hours + ' Eastern Time';
  const address = siteEvent ? siteEventAddress(siteEvent.location) : feedEvent?.venueAddress;
  displayEventVenue(venue, {
    name: event.venue, address, website: feedEvent?.venueUrl, location: siteEvent?.location
  });
  displayEventThumbnail(root.querySelector<HTMLImageElement>('[data-event-thumbnail]')!, feedEvent?.thumbnail);
  if (siteEvent?.description) {
    description.textContent = siteEvent.description;
    description.hidden = false;
  }
  const link = publicHttpsLink(siteEvent?.infoUrl ?? feedEvent?.url);
  if (link) {
    website.href = link;
    website.hidden = false;
  }
  const siteEnd = siteEvent && getEventEndTimestamp(siteEvent);
  if (siteEnd !== undefined && siteEnd <= now) {
    status.textContent = 'This event has ended.';
    back.href = '/events/past/';
    back.textContent = '← Back to past events';
  } else {
    status.hidden = true;
    const addToCalendar = root.querySelector<HTMLAnchorElement>('[data-add-to-calendar]')!;
    const calendar = eventCalendarFile({
      id,
      source,
      title: event.title,
      startsAt: siteEvent ? getEventStartTimestamp(siteEvent) : feedEvent!.startsAt,
      endsAt: siteEvent ? (siteEvent.endTime ? siteEnd : undefined) : feedEvent!.displayEnd,
      location: [event.venue, siteEvent?.location ?? address].filter(Boolean).join(' · '),
      href: new URL(eventDetailsHref(source, id), 'https://djphelix.com').href
    });
    addToCalendar.href = URL.createObjectURL(new Blob([calendar], { type: 'text/calendar;charset=utf-8' }));
    addToCalendar.hidden = false;
  }
  content.hidden = false;
  if (feedEvent) void showEventResponses(root.querySelector<HTMLElement>('[data-event-responses]')!, feedEvent.id);
}
