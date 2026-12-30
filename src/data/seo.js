// Title, description and structured data for every page.
// The build writes these into each page's HTML; the app keeps them in step while navigating.
import { CONTACT_EMAIL } from './contact'
import { faqs } from './faqs'
import { services } from './services'

export const SITE_URL = 'https://www.stackfolk.org'
const OG_IMAGE = `${SITE_URL}/og.jpg`
const ORG = { '@id': `${SITE_URL}/#organization` }

export const pageUrl = (route) => `${SITE_URL}${route === '/' ? '/' : route}`

const organization = {
  '@type': 'Organization',
  ...ORG,
  name: 'Stackfolk',
  url: `${SITE_URL}/`,
  logo: `${SITE_URL}/logo.png`,
  description:
    'Stackfolk is a platform where developers, designers and founders find hackathons and meetups, teammates to build with, and tech jobs and internships.',
  email: CONTACT_EMAIL,
  areaServed: ['United States', 'United Arab Emirates', 'India', 'Singapore'].map((name) => ({ '@type': 'Country', name })),
  sameAs: [
    'https://www.linkedin.com/company/stackfolks/',
    'https://www.instagram.com/stackfolk',
    'https://discord.gg/99RFbZrUXk',
    'https://x.com/stackfolk_',
  ],
}

const website = {
  '@type': 'WebSite',
  '@id': `${SITE_URL}/#website`,
  name: 'Stackfolk',
  url: `${SITE_URL}/`,
  publisher: ORG,
}

const prompt2mesh = {
  '@type': 'Event',
  name: 'Prompt2Mesh: The Generative 3D Experience',
  description: 'Hands-on workshop and meetup on turning text and images into 3D assets with AI.',
  startDate: '2026-12-26T10:00:00+05:30',
  endDate: '2026-12-26T14:00:00+05:30',
  eventStatus: 'https://schema.org/EventScheduled',
  eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
  location: {
    '@type': 'Place',
    name: 'Ofis Square',
    address: {
      '@type': 'PostalAddress',
      streetAddress: '1st & 2nd Floor, The Iconic Corenthum, Block A, Sector 62',
      addressLocality: 'Noida',
      addressRegion: 'Uttar Pradesh',
      postalCode: '201309',
      addressCountry: 'IN',
    },
  },
  image: [`${SITE_URL}/posters/prompt2mesh.jpg`],
  url: 'https://luma.com/5168uks2',
  organizer: ORG,
}

const appstorm = {
  '@type': 'Event',
  name: 'AppStorm: Flutter & Dart Hackathon',
  description: 'A one-week online hackathon: build a Flutter app and deploy its backend on Serverpod Cloud.',
  startDate: '2027-01-01T00:00:00+05:30',
  endDate: '2027-01-07T23:59:59+05:30',
  eventStatus: 'https://schema.org/EventScheduled',
  eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode',
  location: { '@type': 'VirtualLocation', url: 'https://luma.com/im2abt83' },
  image: [`${SITE_URL}/posters/appstorm.jpg`],
  isAccessibleForFree: true,
  offers: {
    '@type': 'Offer',
    price: 0,
    priceCurrency: 'INR',
    availability: 'https://schema.org/InStock',
    url: 'https://luma.com/im2abt83',
  },
  organizer: ORG,
}

export const pages = {
  '/': {
    title: 'Stackfolk | The social network for builders',
    description:
      'Meet developers, designers and founders around the world. Share your work, find teammates, join hackathons and discover tech jobs on Stackfolk.',
    schema: [website],
  },
  '/events': {
    name: 'Events',
    title: 'Upcoming Hackathons, Workshops & Tech Meetups | Stackfolk',
    description:
      'Find your next hackathon on Stackfolk. Register for AppStorm, a free online Flutter hackathon in January 2027, and browse past events across India.',
    schema: [prompt2mesh, appstorm],
  },
  '/zerohack': {
    name: 'Zero-Hack',
    title: 'Zero-Hack: 8-Hour Hackathon, 20 January 2027 | Stackfolk',
    description:
      'One day, 200+ builders and five tracks: AI Agents, Web3, IoT, Cybersecurity and Open Innovation. Zero-Hack is free for accepted builders. Apply now.',
    schema: [
      {
        '@type': 'FAQPage',
        mainEntity: faqs.map(({ q, a }) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: a },
        })),
      },
    ],
  },
  '/services': {
    name: 'Services',
    title: 'Hackathon & Tech Event Organisers for Companies | Stackfolk',
    description:
      'Stackfolk plans and runs hackathons, tech events, workshops, founder dinners and campus activations that put your company in front of developers.',
    schema: services.map((s) => ({
      '@type': 'Service',
      name: s.title,
      description: s.text,
      provider: ORG,
      url: `${SITE_URL}/services`,
    })),
  },
  '/jobs': {
    name: 'Jobs',
    title: 'Tech Jobs & Internships at Top Companies | Stackfolk',
    description:
      'Browse internships, entry-level and senior tech roles at leading companies. Filter by level, role, India or remote, then apply on the company site.',
    schema: [],
  },
  '/partners': {
    name: 'Partners',
    title: 'Community & Tech Partners | Stackfolk',
    description:
      'The communities, tech companies and ecosystem partners behind Stackfolk hackathons, workshops and meetups. Run a community? Partner with us.',
    schema: [],
  },
  '/locations': {
    name: 'Locations',
    title: 'Where We Operate: USA, Dubai, India & Singapore | Stackfolk',
    description:
      'Stackfolk works with builders, companies and campuses in the USA, Dubai, India and Singapore. See where we operate and get in touch about your event.',
    schema: [],
  },
  '/feed': {
    name: 'Community Feed',
    title: 'Builder Feed: Verified Ships, Code Diffs & Squads | Stackfolk',
    description:
      'Discover what developers, designers, and founders are actually shipping—verified GitHub PRs, live demos, bounty questions, and hackathon teams.',
    schema: [website],
  },
  '/nearby': {
    name: 'Events by city',
    title: 'Local Tech Events & Hackathons by City | Stackfolk',
    description:
      'Explore upcoming workshops, meetups, and hackathons hosted by Stackfolk and partner communities in your city and online.',
    schema: [appstorm, prompt2mesh],
  },
  '/builders': {
    name: 'Builders',
    title: 'Find Developers, Designers & Founders Near You | Stackfolk',
    description:
      'Connect with active builders in your city and around the globe. Browse tech stacks, build logs, and GitHub-verified streaks.',
    schema: [],
  },
  '/communities': {
    name: 'Communities',
    title: 'Developer & Builder Communities | Stackfolk',
    description:
      'Join student clubs, local tech groups, and global builder communities on Stackfolk—or register your own.',
    schema: [],
  },
  '/hub/appstorm': {
    name: 'AppStorm Hub',
    title: 'AppStorm Event Hub: Find Flutter Teams & Ship ($2,500 Pool) | Stackfolk',
    description:
      'Official AppStorm workspace: live team matching board, Flutter updates, rules, prizes ($2,500 pool), and sprint submissions for 1–7 Jan 2027.',
    schema: [appstorm],
  },
  '/shop': {
    name: 'Shop',
    title: 'Builder Rewards & Badges Shop | Stackfolk',
    description: 'Spend coins earned from attending events and solving questions on Stackfolk badges and swag.',
    schema: [],
  },
  '/rank': {
    name: 'Ranking',
    title: 'Top Builders Leaderboard | Stackfolk',
    description: 'See the most active builders contributing to hackathons, projects, and the Stackfolk community.',
    schema: [],
  },
}

export function getSeo(route) {
  const page = pages[route] || pages['/']
  const url = pageUrl(pages[route] ? route : '/')
  const graph = [organization, ...page.schema]
  if (page.name) {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: page.name, item: url },
      ],
    })
  }
  return {
    title: page.title,
    description: page.description,
    url,
    image: OG_IMAGE,
    jsonLd: JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c'),
  }
}
