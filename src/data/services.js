// What Stackfolk offers to companies, communities and campuses. Shown on /services.
export const services = [
  {
    id: 'hackathons',
    title: 'Hackathons',
    kind: 'Online or in person',
    text: 'From an eight-hour room to a week-long online sprint. We handle it end to end, from the first sign-up to the final demo.',
    points: ['Tracks and registrations', 'Mentors, judging and prizes', 'Wrap-up report after the event'],
    example: { label: 'See AppStorm', page: '/appstorm' },
  },
  {
    id: 'tech-events',
    title: 'Tech events',
    kind: 'For launches and brands',
    text: 'A stage for what you are building. We plan the event around your product and the people who should see it.',
    points: ['Conferences and summits', 'Demo days and product launches', 'Meetups and fireside chats'],
    example: { label: 'See past events', page: '/events', hash: '#past-events' },
  },
  {
    id: 'dinners',
    title: 'Curated dinners',
    kind: 'Small and invite-only',
    text: 'One table, a short guest list and time for a proper conversation with the people you want to know.',
    points: ['Founder and investor dinners', 'Developer and CTO tables', 'Guest list and hosting'],
  },
  {
    id: 'workshops',
    title: 'Workshops',
    kind: 'Hands-on',
    text: 'Put your tool in the hands of developers and let them build with it, with help nearby when they get stuck.',
    points: ['Session format and agenda', 'Venue and community partners', 'Hands-on product time'],
    example: { label: 'See current events', page: '/events' },
  },
  {
    id: 'community',
    title: 'Community & campus',
    kind: 'For the long run',
    text: 'Keep showing up where developers already are, so they know you well before they need you.',
    points: ['Community nights', 'Campus activations', 'Developer outreach'],
  },
  {
    id: 'partnerships',
    title: 'Sponsorships',
    kind: 'For brands and dev tools',
    text: 'Back an event we are already running and meet the people who end up using what you offer.',
    points: ['Prize bounties and credits', 'Mentors from your team', 'Your brand on the event'],
    example: { label: 'See our partners', page: '/', hash: '#past-sponsors' },
  },
]

export const steps = [
  { title: 'Tell us the goal', text: 'Email us who you want to reach, roughly when, and what a good outcome looks like.' },
  { title: 'Shape the plan', text: 'We agree on the format, scope and who does what before anything is announced.' },
  { title: 'Build it together', text: 'We bring the builders into the room and run the event with you.' },
]
