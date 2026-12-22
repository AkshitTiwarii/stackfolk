// Single source of truth for Stackfolk events shown on the home page and /events.

export const DISCORD_URL = 'https://discord.gg/99RFbZrUXk'

export const currentEvent = {
  id: 'appstorm',
  title: 'AppStorm',
  kind: 'Flutter & Dart Hackathon',
  tagline: 'Build a Flutter app. Ship it to the cloud. One sprint.',
  summary:
    'A one-week Flutter & Dart hackathon powered by Serverpod. Fully online and free to apply. Build a real app, deploy a live backend on Serverpod Cloud, and compete for the prize pool.',
  dates: '1 – 7 Jan 2027',
  // Times in IST; the poster only gives dates, so the sprint is treated as running the full days.
  startsAt: '2027-01-01T00:00:00+05:30',
  endsAt: '2027-01-07T23:59:59+05:30',
  prize: '$2,500',
  format: 'Fully online',
  cost: 'Free to apply',
  poweredBy: 'Serverpod',
  partners: ['ElevenLabs', 'n8n', 'Fish Audio', 'adaption'],
  poster: '/posters/appstorm.jpg',
  posterAlt:
    'AppStorm by Stackfolk: Flutter and Dart hackathon, 1 to 7 January 2027, fully online, $2,500 total prize pool, deploy on Serverpod Cloud.',
  registerUrl: 'https://luma.com/im2abt83',
  page: '/appstorm',
}

export const upcomingEvents = [
  {
    id: 'zerohour',
    title: 'ZeroHour',
    kind: 'Hackathon',
    status: 'Upcoming',
    note: 'Our next major build sprint. Full format and reveal coming soon.',
  },
  {
    id: 'sfsof',
    title: 'SFSOF',
    kind: 'Open Source Program',
    status: 'Classified',
    note: 'An open source program, kept under wraps for now.',
    redacted: true,
  },
  {
    id: 'more',
    title: 'More coming',
    kind: 'What comes next',
    status: 'TBA',
    note: 'New hackathons, global chapters and builder programs are already in motion.',
  },
]
