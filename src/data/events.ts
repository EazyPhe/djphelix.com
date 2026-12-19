export const eventFilterGroups = [
  {
    label: 'Experience',
    tags: ['Nightlife', 'Family Friendly', 'Live Music', 'Karaoke', 'Themed Event', 'Holiday', 'Community']
  },
  {
    label: 'Time',
    tags: ['Morning', 'Midday', 'Brunch', 'Afternoon', 'Evening', 'Late Night']
  },
  {
    label: 'Audience',
    tags: ['All Ages', '21+']
  },
  {
    label: 'Setting',
    tags: ['Outdoor', 'Indoor', 'Restaurant / Bar']
  },
  {
    label: 'Access',
    tags: ['Free', 'Ticketed']
  }
] as const;

export type EventTag = (typeof eventFilterGroups)[number]['tags'][number];

export interface UpcomingEvent {
  slug: string;
  title: string;
  date: string;
  // Dates and 24-hour times are local to America/New_York. An end earlier than
  // the start is the next day; without an end, the listing expires at midnight.
  startTime: string;
  endTime?: string;
  venue?: string;
  location: string;
  description?: string;
  image?: string;
  infoUrl?: string;
  tags: EventTag[];
}

const sailingCowDates = [
  '2026-09-05',
  '2026-09-06',
  '2026-09-12',
  '2026-09-13',
  '2026-09-19',
  '2026-09-20',
  '2026-09-26',
  '2026-09-27',
  '2026-10-03',
  '2026-10-04',
  '2026-10-10',
  '2026-10-11'
] as const;

const sailingCowEvents: UpcomingEvent[] = sailingCowDates.map((date) => ({
  slug: `sailing-cow-${date}`,
  title: 'DJ Phelix at The Sailing Cow',
  date,
  startTime: '14:00',
  endTime: '17:00',
  venue: 'The Sailing Cow',
  location: '170 Old Wharf Rd, Dennis Port, MA 02639',
  description: 'Afternoon DJ set. All are welcome.',
  infoUrl: 'https://www.sailingcow.com/',
  tags: ['Afternoon', 'All Ages', 'Restaurant / Bar']
}));

// Retain verified past records here; the page expires them automatically.
// Add verified public appearances only. Keep private bookings and unapproved venue details out.
export const upcomingEvents: UpcomingEvent[] = [
  ...sailingCowEvents,
  {
    slug: 'yarmouth-seaside-festival-bonfire-2026-10-10',
    title: 'Yarmouth Seaside Festival Bonfire with DJ Phelix',
    date: '2026-10-10',
    startTime: '18:00',
    endTime: '21:00',
    venue: "Bass River Beach (Smuggler's Beach)",
    location: 'South Yarmouth, Massachusetts',
    description: 'Join DJ Phelix for music, dancing, and a beach bonfire at the Yarmouth Seaside Festival. Bring your blankets and beach chairs for a free, family-friendly evening by the water.',
    infoUrl: 'https://yarmouthseasidefestival.com/bonfire-2/',
    tags: ['Family Friendly', 'Community', 'Evening', 'All Ages', 'Outdoor', 'Free']
  },
  {
    slug: 'vietnamese-new-year-celebration-2027-02-06',
    title: 'Vietnamese New Year Celebration',
    date: '2027-02-06',
    startTime: '15:00',
    endTime: '19:00',
    venue: 'Fashion Nails Day Spa',
    location: '485 Route 134, South Dennis, MA 02660',
    tags: []
  }
];
