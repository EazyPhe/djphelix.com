import type { APIRoute } from 'astro';
import { upcomingEvents } from '../../data/events';
import { EVENT_TIME_ZONE, getEventStartTimestamp, getEventEndTimestamp } from '../../lib/eventSchedule';

// Only public, editorial listings. Consumers also check expiration between builds.
export const GET: APIRoute = () => {
  const now = Date.now();
  const publicEvents = upcomingEvents
    .filter((event) => getEventEndTimestamp(event) > now)
    .map((event) => ({
      id: event.slug,
      title: event.title,
      venue: event.venue,
      start: new Date(getEventStartTimestamp(event)).toISOString(),
      end: event.endTime ? new Date(getEventEndTimestamp(event)).toISOString() : undefined
    }));
  return Response.json({ schemaVersion: 1, timezone: EVENT_TIME_ZONE, publicEvents });
};
