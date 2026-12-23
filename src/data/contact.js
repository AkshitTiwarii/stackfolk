// Public contact address, used by every "get in touch" link on the site.
export const CONTACT_EMAIL = 'contact@stackfolk.org'

export const mailto = (subject) =>
  `mailto:${CONTACT_EMAIL}${subject ? `?subject=${encodeURIComponent(subject)}` : ''}`
