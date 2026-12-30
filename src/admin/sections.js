// The forms under Site. Field names match `sections` in backend/api/content.go, which checks the values.
// type: text (default) | area | image | check | select | lines | date | url | email
const partner = [
  { name: 'name', label: 'Name', max: 80, required: true },
  { name: 'category', label: 'Type', max: 60, placeholder: 'Community Partner' },
  { name: 'logo', label: 'Logo', type: 'image' },
]

export const SECTIONS = [
  {
    id: 'community', label: 'Community partners', where: '/partners#community', one: 'partner', title: 'name', note: 'category', image: 'logo',
    help: 'Shown at the top of the partners page. Without a logo, the first letters of the name are used.',
    fields: [
      ...partner,
      { name: 'tall', label: 'Tall logo, show it larger', type: 'check' },
      { name: 'cardTitle', label: 'Shareable card: title', max: 120, placeholder: 'Alien Society is part of Stackfolk.', help: 'Leave empty for no card.' },
      { name: 'cardCountry', label: 'Shareable card: country', max: 60, when: 'cardTitle' },
      { name: 'cardMark', label: 'Shareable card: logo', type: 'image', when: 'cardTitle' },
    ],
  },
  {
    id: 'tech', label: 'Tech sponsors', where: '/partners#tech', one: 'sponsor', title: 'name', note: 'category', image: 'logo',
    help: 'All of them show on the home page and on the partners page.', fields: partner,
  },
  {
    id: 'ecosystem', label: 'Other sponsors', where: '/partners#ecosystem', one: 'sponsor', title: 'name', note: 'category', image: 'logo',
    help: 'The last part of the partners page.', fields: partner,
  },
  {
    id: 'sponsors', label: 'Home page logos', where: '/#past-sponsors', one: 'logo', title: 'name', image: 'logo',
    help: 'Past event partners on the home page. The first six show. Tech sponsors have their own list.',
    fields: [{ name: 'name', label: 'Name', max: 80, required: true }, { name: 'logo', label: 'Logo', type: 'image' }],
  },
  {
    id: 'photos', label: 'Event photos', where: '/events#past-events', one: 'photo', title: 'title', note: 'alt', image: 'src',
    help: 'The photos from past events, in the order they fly by.',
    fields: [
      { name: 'src', label: 'Photo', type: 'image' },
      { name: 'title', label: 'Caption', max: 60, required: true },
      { name: 'alt', label: 'Describe the photo (for people who cannot see it)', max: 240 },
    ],
  },
  {
    id: 'services', label: 'Services', where: '/services', one: 'service', title: 'title', note: 'kind',
    help: 'What companies and campuses can book with you.',
    fields: [
      { name: 'title', label: 'Name', max: 60, required: true },
      { name: 'kind', label: 'Short label', max: 60, placeholder: 'Online or in person' },
      { name: 'text', label: 'Description', type: 'area', max: 400, required: true },
      { name: 'points', label: 'What is included, one per line', type: 'lines' },
      {
        name: 'icon', label: 'Icon', type: 'select',
        options: [['hackathons', 'Trophy'], ['tech-events', 'Calendar'], ['dinners', 'Cutlery'], ['workshops', 'Tool'], ['community', 'People'], ['partnerships', 'Handshake']],
      },
      { name: 'exampleLabel', label: 'Example link: text', max: 60, placeholder: 'See past events' },
      { name: 'exampleLink', label: 'Example link: page on this site', placeholder: '/events#past-events', when: 'exampleLabel' },
    ],
  },
  {
    id: 'faqs', label: 'Zero-Hack questions', where: '/zerohack#faq', one: 'question', title: 'q',
    help: 'The questions and answers on the Zero-Hack page.',
    fields: [
      { name: 'q', label: 'Question', max: 200, required: true },
      { name: 'a', label: 'Answer', type: 'area', max: 1500, required: true },
    ],
  },
  {
    id: 'jobs', label: 'Jobs', where: '/jobs', one: 'job', title: 'title', note: 'company', addFirst: true,
    help: 'Your own job posts. They appear above the ones collected from company career pages, which update with every new version of the site.',
    empty: 'No job posts of your own yet.',
    fields: [
      { name: 'title', label: 'Job title', max: 120, required: true },
      { name: 'company', label: 'Company', max: 80, required: true },
      { name: 'location', label: 'Location', max: 120, placeholder: 'Bengaluru, India' },
      { name: 'url', label: 'Where to apply (link)', type: 'url', required: true, placeholder: 'https://' },
      { name: 'level', label: 'Level', type: 'select', options: [['entry', 'Entry level'], ['intern', 'Internship'], ['mid', 'Mid level'], ['senior', 'Senior+']] },
      {
        name: 'category', label: 'Role type', type: 'select',
        options: [['engineering', 'Engineering'], ['data', 'Data & AI'], ['design', 'Design'], ['product', 'Product'], ['security', 'Security'], ['gtm', 'Sales & Marketing'], ['ops', 'Ops, Legal & People']],
      },
      { name: 'date', label: 'Posted on', type: 'date' },
      { name: 'india', label: 'In India', type: 'check' },
      { name: 'remote', label: 'Remote', type: 'check' },
    ],
  },
  {
    id: 'settings', label: 'Contact and links', where: '/', single: true,
    help: 'Used by every contact button, the Discord buttons and the footer.',
    fields: [
      { name: 'email', label: 'Contact email', type: 'email', required: true },
      { name: 'discord', label: 'Discord', type: 'url', required: true },
      { name: 'instagram', label: 'Instagram', type: 'url' },
      { name: 'linkedin', label: 'LinkedIn', type: 'url' },
      { name: 'x', label: 'X / Twitter', type: 'url' },
      { name: 'github', label: 'GitHub', type: 'url' },
      { name: 'luma', label: 'Luma', type: 'url' },
    ],
  },
]

/** An empty item, with the first choice of every list picked. */
export const blank = (section) => ({
  ...(section.id === 'jobs' || section.id === 'services' ? { id: crypto.randomUUID() } : {}),
  ...Object.fromEntries(section.fields.map((f) => [f.name, {
    check: false,
    lines: [],
    select: f.options?.[0][0],
    date: new Date().toISOString().slice(0, 10),
  }[f.type] ?? ''])),
})
