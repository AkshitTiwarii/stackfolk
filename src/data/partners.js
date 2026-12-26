// Partners shown on /partners and in the home page "Good company to keep" rails.

// Communities we build with. `logo: null` renders a monogram tile (`mono` overrides the letters).
export const communityPartners = [
  { name: 'QNG', logo: '/sponsors/hd/qng.jpg', category: 'Community Partner' },
  { name: 'Founders Connect', logo: '/partners/community/founders-connect.jpg', tall: true, category: 'Founder Community' },
  {
    name: 'Alien Society',
    slug: 'alien-society',
    logo: '/partners/community/alien-society.png',
    category: 'Builder Community',
    // A shareable "part of Stackfolk" card opens when this partner is clicked.
    card: {
      mark: '/partners/community/alien-society-mark.png',
      title: 'Alien Society is part of Stackfolk.',
      country: 'USA',
    },
  },
  { name: 'Events Info', logo: '/partners/community/events-info.jpg', tall: true, category: 'Events Community' },
  { name: 'DNA', logo: '/partners/community/dna.png', category: 'Community Partner' },
  { name: 'Major League Hacking', logo: '/partners/network/mlh.png', category: 'Hackathon League' },
  { name: 'GeeksforGeeks', logo: '/sponsors/hd/geeksforgeeks.svg', category: 'Developer Community' },
  { name: 'Global AI Community', logo: '/sponsors/hd/global-ai-community.svg', category: 'AI Developers' },
  { name: 'AI Nexus', logo: '/sponsors/hd/ai-nexus.svg', category: 'AI Ecosystem' },
  { name: 'EtriqAI Developers', logo: null, category: 'AI Developers' },
  { name: 'Startups & Life', logo: '/sponsors/hd/startups-and-life.svg', category: 'Media & Newsletter' },
]

// Tech and AI companies from our hackathons and workshops.
export const techPartners = [
  { name: 'Serverpod', logo: '/sponsors/hd/serverpod.svg' },
  { name: 'OpenAI', logo: '/partners/network/openai.svg' },
  { name: 'ElevenLabs', logo: '/sponsors/hd/elevenlabs.svg' },
  { name: 'n8n', logo: '/sponsors/hd/n8n.svg' },
  { name: 'Mistral AI', logo: '/partners/network/mistral-ai.png' },
  { name: 'GitHub', logo: '/sponsors/hd/github.svg' },
  { name: 'Fish Audio', logo: '/sponsors/hd/fish-audio.svg' },
  { name: 'Algorand', logo: '/partners/network/algorand.png' },
  { name: 'Render', logo: '/partners/network/render.png' },
  { name: 'adaption', logo: '/sponsors/hd/adaption.svg' },
  { name: 'Tavily', logo: '/partners/network/tavily.png' },
  { name: 'Tripo AI', logo: '/partners/network/tripo.png' },
  { name: 'Unstop', logo: '/partners/network/unstop.png' },
  { name: 'Corsair', logo: '/partners/network/corsair.png' },
  { name: 'Chitkara University', logo: '/partners/network/chitkara-university.svg' },
  { name: 'Decoder Lab', logo: '/partners/network/decoder-lab.jpg' },
  { name: 'Fruuto', logo: '/partners/network/fruuto.png' },
]

// Sponsors and ecosystem partners from past events, in the three home page rails.
export const sponsorTracks = [
  [
    { name: 'QNG', logo: '/sponsors/hd/qng.jpg', category: 'Partner' },
    { name: 'ZeroCarbon', logo: '/partners/zerocarbon.png', category: 'Partner' },
    { name: 'IDFC FIRST Bank', logo: '/sponsors/hd/idfc-first-bank.svg', category: 'Banking Partner' },
    { name: "Masters' Union", logo: '/sponsors/hd/masters-union.png', category: 'Academic Partner' },
    { name: 'for STARTUPS (Zoho)', logo: '/sponsors/hd/zoho-for-startups.svg', category: 'Cloud Partner' },
    { name: 'AbhiBus', logo: '/sponsors/hd/abhibus.png', category: 'Travel Partner' },
    { name: 'Tracxn', logo: '/sponsors/hd/tracxn.png', category: 'Market Intelligence' },
    { name: 'Headstart', logo: '/sponsors/hd/headstart.png', category: 'Ecosystem Partner' },
    { name: 'Cravova', logo: '/sponsors/hd/cravova.png', category: 'Beverage Partner' },
    { name: 'KaroStartup', logo: '/sponsors/hd/karostartup.png', category: 'Media Partner' },
    { name: 'StartupNews.fyi', logo: '/sponsors/hd/startupnews.png', category: 'Media Partner' },
    { name: 'Bizsity', logo: '/sponsors/hd/bizsity.svg', category: 'Digital Solutions' },
    { name: 'Delhi Angels', logo: '/sponsors/hd/delhi-angels.jpeg', category: 'Angel Network' },
    { name: 'Tablon', logo: '/sponsors/hd/tablon.svg', category: 'Tech Partner' },
  ],
  [
    { name: 'Countersign', logo: '/sponsors/hd/countersign.svg', category: 'Partner' },
    { name: 'Keel', logo: '/sponsors/hd/keel.svg', category: 'Partner' },
    { name: 'OFIS Square', logo: '/sponsors/hd/ofis-square.png', category: 'Coworking Partner' },
    { name: 'eChai Ventures', logo: '/sponsors/hd/echai-ventures.png', category: 'Founder Community' },
    { name: 'PW IOI', logo: '/sponsors/hd/pw-ioi.png', category: 'Institute of Innovation' },
    { name: "Cheero's", logo: '/sponsors/hd/cheeros.svg', category: 'Snack Partner' },
    { name: 'WORCOZ', logo: '/sponsors/hd/worcoz.png', category: 'Workplace Partner' },
    { name: 'CEDAT Dynamic Nexus', logo: '/sponsors/hd/cedat.png', category: 'Innovation Hub' },
    { name: 'Global AI Community', logo: '/sponsors/hd/global-ai-community.svg', category: 'AI Developers' },
    { name: 'Oritic.in', logo: '/sponsors/hd/oritic.png', category: 'Tech Partner' },
    { name: 'Collabify Growth Labs', logo: '/sponsors/hd/collabify.svg', category: 'Growth Partner' },
    { name: 'Hubooze', logo: '/sponsors/hd/hubooze.svg', category: 'Investor Connect' },
    { name: 'Scentiments Global', logo: '/sponsors/hd/scentiments-global.svg', category: 'Gifting Partner' },
    { name: 'Global Startups Club', logo: '/sponsors/hd/global-startups-club.png', category: 'Startup Network' },
  ],
  [
    { name: 'PDI Creators Hub', logo: '/sponsors/hd/pdi-creators-hub.svg', category: 'Creator Hub' },
    { name: 'AIS Signature', logo: '/sponsors/hd/ais-signature.svg', category: 'Premium Events' },
    { name: 'Startups & Life', logo: '/sponsors/hd/startups-and-life.svg', category: 'Media & Newsletter' },
    { name: 'HulChul', logo: '/sponsors/hd/hulchul.svg', category: 'Media Partner' },
    { name: 'Matyaj', logo: '/sponsors/hd/matyaj.svg', category: 'Lifestyle Partner' },
    { name: 'Crispino', logo: '/sponsors/hd/crispino.svg', category: 'Snack Partner' },
    { name: 'BEYOND', logo: '/sponsors/hd/beyond.svg', category: 'Innovation Hub' },
    { name: 'Startup Unplugged', logo: '/sponsors/hd/startup-unplugged.svg', category: 'Podcast & Media' },
    { name: 'AI Nexus', logo: '/sponsors/hd/ai-nexus.svg', category: 'AI Ecosystem' },
    { name: 'LinkedInspire', logo: '/sponsors/hd/linkedinspire.svg', category: 'Growth Community' },
    { name: 'Easy Knowledge Club', logo: '/sponsors/hd/easy-knowledge-club.svg', category: 'Knowledge Partner' },
    { name: 'Guftagu', logo: '/sponsors/hd/guftagu.svg', category: 'Community Partner' },
    { name: 'B-Monogram', logo: '/sponsors/hd/b-monogram.svg', category: 'Brand Partner' },
  ],
]

// Past sponsors that stay in the home page rails but are not listed on /partners.
const hiddenOnPartnersPage = [
  'eChai Ventures',
  'Global Startups Club',
  'LinkedInspire',
  'PDI Creators Hub',
  'Easy Knowledge Club',
  'Guftagu',
]

// Every other sponsor that is not already shown as a community partner, for the /partners wall.
const excludedNames = new Set([...communityPartners.map((p) => p.name), ...hiddenOnPartnersPage])
export const ecosystemPartners = sponsorTracks.flat().filter((p) => !excludedNames.has(p.name))
