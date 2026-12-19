export const EVENT_TIME_ZONE = 'America/New_York';
export type EventPeriod = 'upcoming' | 'past';

const day = 24 * 60 * 60 * 1000;
const easternClock = new Intl.DateTimeFormat('en-CA', {
  timeZone: EVENT_TIME_ZONE,
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
});

function wallClockTimestamp(instant: number): number {
  const parts = Object.fromEntries(easternClock.formatToParts(instant).map(({ type, value }) => [type, value]));
  return Date.parse(`${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}Z`);
}

function nextDate(date: string): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + day).toISOString().slice(0, 10);
}

function easternInstant(date: string, time: string): number {
  const wallTime = Date.parse(`${date}T${time}:00Z`);
  // Sample both sides of a daylight-saving transition, then round-trip each
  // possible offset. A repeated fall-back time uses its later occurrence.
  const candidates = [wallTime - day, wallTime + day]
    .map((probe) => wallTime - (wallClockTimestamp(probe) - probe))
    .filter((candidate) => wallClockTimestamp(candidate) === wallTime);
  if (candidates.length === 0) {
    throw new Error(`Event end does not exist in ${EVENT_TIME_ZONE}: ${date} ${time}`);
  }
  return Math.max(...candidates);
}

export function getEventStartTimestamp(event: { date: string; startTime: string }): number {
  return easternInstant(event.date, event.startTime);
}

/** Local event times are Eastern. Earlier end times mean the following day;
 * without an end time, the listing expires at the next Eastern midnight. */
export function getEventEndTimestamp(event: { date: string; startTime: string; endTime?: string }): number {
  const dateStamp = Date.parse(`${event.date}T00:00:00Z`);
  const validTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(event.date) || !Number.isFinite(dateStamp)
    || new Date(dateStamp).toISOString().slice(0, 10) !== event.date
    || !validTime.test(event.startTime) || (event.endTime !== undefined && !validTime.test(event.endTime))) {
    throw new Error(`Invalid event date or time: ${event.date} ${event.startTime}–${event.endTime ?? ''}`);
  }
  const endDate = !event.endTime || event.endTime < event.startTime ? nextDate(event.date) : event.date;
  return easternInstant(endDate, event.endTime ?? '00:00');
}

/** Public calendar order follows the listed local start date/time. */
export function sortEventsByStart<T extends { date: string; startTime: string }>(
  events: readonly T[], period: EventPeriod
): T[] {
  const direction = period === 'past' ? -1 : 1;
  return [...events].sort((a, b) => direction * `${a.date}T${a.startTime}`.localeCompare(`${b.date}T${b.startTime}`));
}

export function getEventVisibility<T extends { endsAt: number; tags: readonly string[] }>(
  events: readonly T[], activeTags: ReadonlySet<string>, now = Date.now(), period: EventPeriod = 'upcoming'
) {
  const upcoming = events.filter((event) => Number.isFinite(event.endsAt) && event.endsAt > now);
  const past = events.filter((event) => Number.isFinite(event.endsAt) && event.endsAt <= now);
  const inPeriod = period === 'past' ? past : upcoming;
  const visible = inPeriod.filter((event) => [...activeTags].every((tag) => event.tags.includes(tag)));
  // Even an empty archive must refresh when the next scheduled event ends.
  return { upcoming, past, visible, total: inPeriod.length, nextExpiry: Math.min(...upcoming.map((event) => event.endsAt)) };
}
