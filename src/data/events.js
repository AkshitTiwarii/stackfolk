// The events the site launched with. The database starts with the same ones (backend/api/seed.json).
// /events shows these until the live list has loaded (or if the API cannot be reached).
// Day-to-day changes are made in the dashboard at /admin, not here.
//
// Whether an event is live, upcoming or past is worked out from its dates, so
// cards move from "Upcoming" to "Past" on their own. No `endsAt` means past.
//
// `image` is the card picture (`imagePos` picks which part survives the crop).
// Without one, the card draws a typographic cover on the `cover` gradient.
// `featured` events also appear in the carousel at the top of the page.

export const DISCORD_URL = 'https://discord.gg/99RFbZrUXk'

export const events = [
  {
    id: 'prompt2mesh',
    title: 'Prompt2Mesh',
    kind: 'Workshop',
    host: 'Stackfolk & EtriqAI',
    tagline: 'A hands-on 3D workshop with Meshy.ai: turn text and images into finished 3D assets.',
    startsAt: '2026-12-26T10:00:00+05:30',
    endsAt: '2026-12-26T14:00:00+05:30',
    date: '26 Dec 2026, 10 AM – 2 PM',
    place: 'Ofis Square, Noida',
    stat: 'Free AI credit',
    image: '/posters/prompt2mesh-card.jpg',
    imagePos: '50% 0%',
    alt: 'Prompt2Mesh, the generative 3D experience: hands-on workshop and meetup on 26 December at Ofis Square, Noida, with Meshy.ai, EtriqAI Developers and Stackfolk.',
    registerUrl: 'https://luma.com/5168uks2',
    featured: true,
  },
  {
    id: 'appstorm',
    title: 'AppStorm',
    kind: 'Hackathon',
    host: 'Stackfolk',
    tagline: 'Build a Flutter app. Ship it to the cloud. One sprint.',
    // Times in IST; the poster only gives dates, so the sprint is treated as running the full days.
    startsAt: '2027-01-01T00:00:00+05:30',
    endsAt: '2027-01-07T23:59:59+05:30',
    date: '1 – 7 Jan 2027',
    place: 'Online',
    stat: '$2,500 prize pool',
    image: '/posters/appstorm.jpg',
    imagePos: '50% 0%',
    alt: 'AppStorm by Stackfolk: Flutter and Dart hackathon, 1 to 7 January 2027, fully online, $2,500 total prize pool.',
    registerUrl: 'https://luma.com/im2abt83',
    page: '/appstorm',
    featured: true,
  },
  // Hackathons run by our backer, Hackers Cult. Figures are from hackers-cult.xyz.
  {
    id: 'hacknite',
    title: 'HackNite: Code Royale',
    kind: 'Hackathon',
    host: 'Hackers Cult',
    tagline: 'Twelve hours of building across AI, cybersecurity, IoT, Web3, gaming and open innovation.',
    startsAt: '2026-08-10T00:00:00+05:30',
    endsAt: '2026-08-10T23:59:59+05:30',
    date: '10 Aug 2026',
    place: 'Masters’ Union, Gurugram',
    stat: '3,131 registrations',
    image: '/partners/hackers-cult/the-group-photo.webp',
    imagePos: '50% 65%',
    alt: 'The HackNite crowd on stage behind a seated front row for a group photo.',
    featured: true,
  },
  {
    id: 'one-hack',
    title: 'One Hack',
    kind: 'Hackathon',
    host: 'Hackers Cult',
    tagline: 'Eight hours, in person, six tracks: from AI agents to smart contracts.',
    startsAt: '2026-09-13T00:00:00+05:30',
    endsAt: '2026-09-13T23:59:59+05:30',
    date: '13 Sep 2026',
    place: 'NSUT, New Delhi',
    stat: '1,897 registrations',
    cover: 'web3',
  },
  {
    id: 'builders-theory',
    title: 'The Builder’s Theory',
    kind: 'Hackathon',
    host: 'Hackers Cult',
    tagline: 'A campus full of builders, and a stage full of prize cheques at the end.',
    place: 'Chitkara University, Chandigarh',
    stat: '500+ participants',
    image: '/partners/hackers-cult/chitkara-group.webp',
    imagePos: '50% 65%',
    alt: 'Participants and organisers with prize cheques on stage at Chitkara University.',
    featured: true,
  },
  {
    id: 'hackblox',
    title: 'HackBlox',
    kind: 'Hackathon',
    host: 'Hackers Cult',
    stat: '2,515 registrations',
    cover: 'sec',
  },
]

const ORDER = { live: 0, upcoming: 1, past: 2 }

// Live first, then upcoming, then past. Within each, the order written above.
export const sortedEvents = (list = events) => [...list].sort((a, b) => ORDER[eventStatus(a)] - ORDER[eventStatus(b)])

/** Where the Register button leads, or null when there is nothing to register for. */
export function registerTarget(ev) {
  if (eventStatus(ev) === 'past') return null
  if (ev.registerUrl) return { href: ev.registerUrl, external: true }
  if (ev.registrationOpen) return { href: `/events/${ev.slug}#register`, external: false }
  return null
}

/** The page with more about an event, if it has one. */
export const eventPage = (ev) =>
  ev.page || (ev.slug && (ev.community || ev.registration === 'form' || ev.description) ? `/events/${ev.slug}` : '')

/** The venue with its city, and the country when asked. */
export function eventPlace(ev, withCountry = false) {
  if (ev.online || !ev.country) return ev.place || (ev.online ? 'Online' : '')
  const country = withCountry && new Intl.DisplayNames('en', { type: 'region' }).of(ev.country)
  return [ev.place, ev.city, country]
    .filter((part, i, all) => part && !all.slice(0, i).some((p) => p?.toLowerCase().includes(part.toLowerCase())))
    .join(', ')
}

export function eventStatus(ev, now = Date.now()) {
  if (ev.dateTba) return 'upcoming'
  if (!ev.endsAt || new Date(ev.endsAt).getTime() < now) return 'past'
  return new Date(ev.startsAt).getTime() <= now ? 'live' : 'upcoming'
}

// Photos from the Hackers Cult hackathons, mixed into the photo section with our own.
// (Our own photos are picked up automatically from public/events.)
const hcPhoto = (file, title, alt) => ({
  name: file,
  src: `/partners/hackers-cult/photos/${file}.webp`,
  title,
  alt: `${alt} Hackathon by Hackers Cult.`,
})

export const hackersCultPhotos = [
  hcPhoto('by-the-stage', 'HackNite', 'Builders gathered around the stage under the lit HackNite logo.'),
  hcPhoto('the-front-row', 'HackNite', 'Rows of HackNite participants filling the auditorium steps.'),
  hcPhoto('chitkara-demo', 'The Builder’s Theory', 'Participants gathered around a laptop for a project demo at Chitkara University.'),
  hcPhoto('on-the-mic', 'HackNite', 'A speaker on stage looking out at a full HackNite auditorium.'),
  hcPhoto('the-build-floor', 'HackNite', 'Teams working at long tables on the HackNite build floor.'),
  hcPhoto('a-packed-house', 'HackNite', 'A packed HackNite auditorium seen from the back, laptops open.'),
  hcPhoto('demo-rounds', 'HackNite', 'Visitors watching a team demo their project at HackNite.'),
]
