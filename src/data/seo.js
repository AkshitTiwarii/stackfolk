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
  location: { '@type': 'VirtualLocation', url: `${SITE_URL}/appstorm` },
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
    title: 'Stackfolk | Hackathons, Jobs & Developer Community',
    description:
      'Stackfolk is the platform for 5,000+ developers, designers and founders. Find hackathons to join, teammates to build with, and tech jobs and internships.',
    schema: [website],
  },
  '/events': {
    name: 'Events',
    title: 'Upcoming Hackathons, Workshops & Tech Meetups | Stackfolk',
    description:
      'Find your next hackathon on Stackfolk. Register for AppStorm, a free online Flutter hackathon in January 2027, and browse past events across India.',
    schema: [prompt2mesh, appstorm],
  },
  '/appstorm': {
    name: 'AppStorm',
    title: 'AppStorm: Online Flutter & Dart Hackathon, Jan 2027 | Stackfolk',
    description:
      'Build a Flutter app and deploy it on Serverpod Cloud in one week. AppStorm is a free online hackathon, 1 to 7 January 2027, with a $2,500 prize pool.',
    schema: [appstorm],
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
