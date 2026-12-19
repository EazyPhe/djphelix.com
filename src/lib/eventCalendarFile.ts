const encoder = new TextEncoder();

function calendarTimestamp(timestamp: number) {
  return new Date(timestamp).toISOString().replace(/[-:]|\.\d{3}/g, '');
}

function calendarText(value: string) {
  return value.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/[,;]/g, '\\$&');
}

function foldLine(line: string) {
  let bytes = 0;
  let result = '';
  for (const character of line) {
    const length = encoder.encode(character).length;
    if (bytes + length > 75) {
      result += '\r\n ';
      bytes = 1;
    }
    result += character;
    bytes += length;
  }
  return result;
}

export function eventCalendarFile(event: {
  id: string;
  source: 'site' | 'feed';
  title: string;
  startsAt: number;
  endsAt?: number;
  location?: string;
  href: string;
}) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//DJ Phelix//Public Events//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    'UID:' + encodeURIComponent(event.source + ':' + event.id) + '@djphelix.com',
    'DTSTAMP:' + calendarTimestamp(Date.now()),
    'DTSTART:' + calendarTimestamp(event.startsAt),
    ...(event.endsAt === undefined ? [] : ['DTEND:' + calendarTimestamp(event.endsAt)]),
    'SUMMARY:' + calendarText(event.title),
    ...(event.location ? ['LOCATION:' + calendarText(event.location)] : []),
    'URL:' + event.href,
    'END:VEVENT',
    'END:VCALENDAR'
  ];
  return lines.map(foldLine).join('\r\n') + '\r\n';
}
