import { EVENT_TIME_ZONE, getEventEndTimestamp } from './eventSchedule.ts';

export const FEED_PATH = '/data/dj-public-calendar.json';
export const FEED_MAX_AGE = 48 * 60 * 60 * 1000;
const CLOCK_TOLERANCE = 5 * 60 * 1000;

export type BusyStatus = 'booked' | 'unavailable';
export interface PublicThumbnail {
  path: string;
  alt?: string;
}
export interface PublicListing {
  id: string;
  key: string;
  title: string;
  date: string;
  localStart: string;
  startsAt: number;
  endsAt: number;
  displayEnd?: number;
  venue?: string;
  venueAddress?: string;
  venueUrl?: string;
  thumbnail?: PublicThumbnail;
  url?: string;
}

interface PublicCalendarFeed {
  generatedAt: number;
  startDate: string;
  endDate: string;
  availabilitySource?: 'crm-only' | 'workspace-and-crm';
  listings: PublicListing[];
  busyDates: Map<string, BusyStatus>;
}

const easternClock = new Intl.DateTimeFormat('en-CA', {
  timeZone: EVENT_TIME_ZONE,
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});

function easternParts(instant: number) {
  return Object.fromEntries(easternClock.formatToParts(instant).map(({ type, value }) => [type, value]));
}

export function easternDate(instant: number) {
  const { year, month, day } = easternParts(instant);
  return year + '-' + month + '-' + day;
}

function isDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const instant = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(instant) && new Date(instant).toISOString().slice(0, 10) === value;
}

function parseInstant(value: unknown, utcOnly = false) {
  if (typeof value !== 'string' || !isDate(value.slice(0, 10))
    || !/^T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(value.slice(10))
    || (utcOnly && !/(?:Z|\+00:00)$/.test(value))) return NaN;
  return Date.parse(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function httpsLink(value: unknown) {
  if (typeof value !== 'string' || !/^https:\/\//i.test(value)) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch {
    // Keep the listing when its optional link cannot be used.
  }
  return undefined;
}

export function publicHttpsLink(value: unknown) {
  if (typeof value !== 'string' || value.length > 2048 || /[\p{Cc}\p{Bidi_Control}]/u.test(value)) return;
  const link = httpsLink(value);
  if (!link) return;
  const host = new URL(link).hostname.toLowerCase().replace(/\.$/, '');
  if (host.includes('.') && !/^\d+(?:\.\d+)+$/.test(host)
    && !/\.(?:localhost|local|lan|internal|home\.arpa)$/.test(host)) return link;
}

export function publicVenueAddress(value: unknown) {
  if (typeof value === 'string' && value.trim() && value.length <= 200
    && !/[\p{Cc}\p{Bidi_Control}]/u.test(value)) return value.trim();
}

export function publicEventThumbnail(value: unknown): PublicThumbnail | undefined {
  if (!isRecord(value) || Object.keys(value).some((field) => field !== 'path' && field !== 'alt')) return;
  const { path, alt } = value;
  if (typeof path !== 'string' || /^\/data\/event-images\/[a-f0-9]{64}\.webp$/u.exec(path)?.[0] !== path
    || (alt !== undefined && (typeof alt !== 'string' || alt.length > 200 || /[\p{Cc}\p{Bidi_Control}]/u.test(alt)))) return;
  return { path, alt: alt?.trim() };
}

export function listingKey(title: string, date: string, localStart: string) {
  return [date, localStart, title.trim().toLowerCase().replace(/\s+/g, ' ')].join('|');
}

export function parsePublicCalendarFeed(value: unknown): PublicCalendarFeed | undefined {
  if (!isRecord(value) || value.schemaVersion !== 1 || value.timezone !== EVENT_TIME_ZONE) return;
  const { startDate, endDate, publicEvents, busyDates, availabilitySource } = value;
  const generatedAt = parseInstant(value.generatedAt, true);
  if (!Number.isFinite(generatedAt) || !isDate(startDate) || !isDate(endDate) || startDate > endDate
    || !Array.isArray(publicEvents) || !Array.isArray(busyDates)
    || (availabilitySource !== undefined && availabilitySource !== 'crm-only'
      && availabilitySource !== 'workspace-and-crm')) return;

  const statuses = new Map<string, BusyStatus>();
  for (const entry of busyDates) {
    if (!isRecord(entry) || !isDate(entry.date) || entry.date < startDate || entry.date > endDate
      || (entry.status !== 'booked' && entry.status !== 'unavailable')) return;
    // If both blocks overlap, preserve the more specific "booked" label.
    if (statuses.get(entry.date) !== 'booked') statuses.set(entry.date, entry.status);
  }

  const listings: PublicListing[] = [];
  const ids = new Set<string>();
  const keys = new Set<string>();
  for (const entry of publicEvents) {
    if (!isRecord(entry) || typeof entry.id !== 'string' || !entry.id.trim()
      || typeof entry.title !== 'string' || !entry.title.trim()
      || (entry.venue !== undefined && typeof entry.venue !== 'string')) return;
    const startsAt = parseInstant(entry.start);
    const displayEnd = entry.end === undefined ? undefined : parseInstant(entry.end);
    if (!Number.isFinite(startsAt)
      || (displayEnd !== undefined && (!Number.isFinite(displayEnd) || displayEnd < startsAt))) return;

    const date = easternDate(startsAt);
    const { hour, minute } = easternParts(startsAt);
    const localStart = hour + ':' + minute;
    const id = entry.id.trim();
    const title = entry.title.trim();
    const key = listingKey(title, date, localStart);
    if (ids.has(id) || keys.has(key)) continue;
    ids.add(id);
    keys.add(key);
    listings.push({
      id, key, title, date, localStart, startsAt, displayEnd,
      endsAt: displayEnd ?? getEventEndTimestamp({ date, startTime: localStart }),
      venue: entry.venue?.trim(),
      venueAddress: publicVenueAddress(entry.venueAddress),
      venueUrl: publicHttpsLink(entry.venueUrl),
      thumbnail: publicEventThumbnail(entry.thumbnail),
      url: httpsLink(entry.url)
    });
  }

  return { generatedAt, startDate, endDate, availabilitySource, listings, busyDates: statuses };
}

export function isFreshFeed(feed: PublicCalendarFeed, now: number) {
  return now - feed.generatedAt < FEED_MAX_AGE && feed.generatedAt - now <= CLOCK_TOLERANCE;
}

export async function loadPublicCalendarFeed() {
  try {
    const response = await fetch(FEED_PATH, {
      mode: 'same-origin', redirect: 'error', credentials: 'omit', cache: 'no-cache',
      signal: AbortSignal.timeout(8000)
    });
    if (response.ok) return parsePublicCalendarFeed(await response.json());
  } catch {
    // Missing or invalid data leaves the static public listings available.
  }
  return undefined;
}
