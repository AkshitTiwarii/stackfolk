// Single source of truth for Stackfolk events shown on the home page and /events.
// Featured events (with a poster) get the big spotlight treatment and drop off
// automatically once their `endsAt` has passed.

export const DISCORD_URL = 'https://discord.gg/99RFbZrUXk'

export const featuredEvents = [
  {
    id: 'prompt2mesh',
    title: 'Prompt2Mesh',
    kind: 'Workshop & Meetup',
    tagline: 'The generative 3D experience. From text and images to fully realized 3D assets.',
    openLabel: 'Registrations open',
    // Date only on the poster, so no countdown; the window just decides when it drops off.
    startsAt: '2026-12-26T00:00:00+05:30',
    endsAt: '2026-12-26T23:59:59+05:30',
    showClock: false,
    facts: [
      { icon: 'calendar', text: '26 December' },
      { icon: 'pin', text: 'Ofis Square, Noida' },
      { icon: 'gift', text: 'Free AI credit' },
    ],
    topics: ['Text to 3D', 'Image to 3D', 'AI texturing', 'AI rigging', 'Animation'],
    partnerGroups: [
      { label: 'With', names: ['Meshy.ai', 'EtriqAI Developers'], highlight: true },
      { label: 'Venue', names: ['Ofis Square'] },
    ],
    poster: '/posters/prompt2mesh.jpg',
    posterSize: [560, 560],
    posterAlt:
      'Prompt2Mesh: the generative 3D experience. Hands-on workshop and meetup on 26 December at Ofis Square, Noida, by Meshy.ai, EtriqAI Developers and Stackfolk. Free AI credit.',
    registerUrl: 'https://luma.com/user/usr-L4LyENMa7COHJAu',
    registerLabel: 'Register on Luma',
  },
  {
    id: 'appstorm',
    title: 'AppStorm',
    kind: 'Flutter & Dart Hackathon',
    tagline: 'Build a Flutter app. Ship it to the cloud. One sprint.',
    openLabel: 'Applications open',
    // Times in IST; the poster only gives dates, so the sprint is treated as running the full days.
    startsAt: '2027-01-01T00:00:00+05:30',
    endsAt: '2027-01-07T23:59:59+05:30',
    showClock: true,
    facts: [
      { icon: 'calendar', text: '1 – 7 Jan 2027' },
      { icon: 'globe', text: 'Fully online' },
      { icon: 'trophy', text: '$2,500 prize pool' },
    ],
    partnerGroups: [
      { label: 'Powered by', names: ['Serverpod'], highlight: true },
      { label: 'Prize partners', names: ['ElevenLabs', 'n8n', 'Fish Audio', 'adaption'] },
    ],
    poster: '/posters/appstorm.jpg',
    posterSize: [1290, 1219],
    posterAlt:
      'AppStorm by Stackfolk: Flutter and Dart hackathon, 1 to 7 January 2027, fully online, $2,500 total prize pool, deploy on Serverpod Cloud.',
    registerUrl: 'https://luma.com/im2abt83',
    registerLabel: 'Apply free on Luma',
    page: '/appstorm',
  },
]

export const upcomingEvents = [
  {
    id: 'zerohack',
    title: 'Zero-Hack',
    kind: '8-hour hackathon',
    status: '20 Jan 2027',
    note: 'One day, one room, one deadline. 200+ builders across five tracks: AI Agents, Web3, IoT, Cybersecurity and Open Innovation. Venue TBA.',
    page: '/zerohack',
  },
  {
    id: 'sfsof',
    title: 'SFSOF',
    kind: 'Open Source Program',
    status: 'Classified',
    note: 'An open source program, kept under wraps for now.',
    redacted: true,
  },
]

// Featured events that have not finished yet, soonest first.
export function activeFeaturedEvents(now = Date.now()) {
  return featuredEvents
    .filter((ev) => new Date(ev.endsAt).getTime() >= now)
    .sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt))
}
