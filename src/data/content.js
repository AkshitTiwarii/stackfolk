// The built-in version of everything that can be edited under Site in the dashboard.
// The live site shows these until a part has been saved there.
// The fields match `sections` in backend/api/content.go.
import eventImages from 'virtual:past-events'
import { CONTACT_EMAIL } from './contact'
import { DISCORD_URL, hackersCultPhotos } from './events'
import { faqs } from './faqs'
import { communityPartners, ecosystemPartners, sponsorTracks, techPartners } from './partners'
import { services } from './services'

const LABELS = [
  'Packed Room',
  'Builder Cohort',
  'Fireside Chat',
  'Community Stage',
  'Demo Day',
  'Founder Meetup',
  'Late Night Build',
  'Mentor Round',
  'Stackfolk Crew',
]

// Our photos (picked up from public/events) and the Hackers Cult ones, taking turns
const ourPhotos = eventImages.map((item, i) => {
  const title = LABELS[i % LABELS.length]
  return { src: item.src, title, alt: `Stackfolk past event: ${title}` }
})
const photos = Array.from({ length: Math.max(ourPhotos.length, hackersCultPhotos.length) }, (_, i) => [
  ourPhotos[i],
  hackersCultPhotos[i],
]).flat().filter(Boolean)

export const defaults = {
  community: communityPartners.map(({ card, ...p }) => ({
    ...p, cardTitle: card?.title, cardCountry: card?.country, cardMark: card?.mark,
  })),
  tech: techPartners,
  ecosystem: ecosystemPartners,
  sponsors: sponsorTracks.flat(),
  faqs,
  services: services.map(({ example, ...s }) => ({
    ...s, icon: s.id, exampleLabel: example?.label, exampleLink: example && `${example.page}${example.hash || ''}`,
  })),
  photos,
  jobs: [],
  settings: [{
    email: CONTACT_EMAIL,
    discord: DISCORD_URL,
    instagram: 'https://www.instagram.com/stackfolk',
    linkedin: 'https://www.linkedin.com/company/stackfolks/',
    x: 'https://x.com/stackfolk_',
    github: '',
    luma: '',
  }],
}
