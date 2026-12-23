// Pulls open roles from top companies' public job boards (Greenhouse, Lever, Ashby),
// trims each posting to the fields the /jobs page needs, and writes public/data/jobs.json.
//
// Runs automatically before every `npm run build`; run by hand with `npm run jobs`.
// If every source fails (e.g. no network), the previous jobs.json is kept and the build continues.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outFile = path.join(rootDir, 'public', 'data', 'jobs.json')

// id must match a logo key in src/components/CompanyLogo.jsx (or it falls back to a monogram).
export const SOURCES = [
  // Greenhouse
  { id: 'mongodb', name: 'MongoDB', ats: 'greenhouse', board: 'mongodb', careers: 'https://www.mongodb.com/company/careers' },
  { id: 'stripe', name: 'Stripe', ats: 'greenhouse', board: 'stripe', careers: 'https://stripe.com/jobs' },
  { id: 'databricks', name: 'Databricks', ats: 'greenhouse', board: 'databricks', careers: 'https://www.databricks.com/company/careers' },
  { id: 'anthropic', name: 'Anthropic', ats: 'greenhouse', board: 'anthropic', careers: 'https://www.anthropic.com/careers' },
  { id: 'cloudflare', name: 'Cloudflare', ats: 'greenhouse', board: 'cloudflare', careers: 'https://www.cloudflare.com/careers/' },
  { id: 'datadog', name: 'Datadog', ats: 'greenhouse', board: 'datadog', careers: 'https://careers.datadoghq.com/' },
  { id: 'okta', name: 'Okta', ats: 'greenhouse', board: 'okta', careers: 'https://www.okta.com/company/careers/' },
  { id: 'elastic', name: 'Elastic', ats: 'greenhouse', board: 'elastic', careers: 'https://www.elastic.co/careers' },
  { id: 'gitlab', name: 'GitLab', ats: 'greenhouse', board: 'gitlab', careers: 'https://about.gitlab.com/jobs/' },
  { id: 'coinbase', name: 'Coinbase', ats: 'greenhouse', board: 'coinbase', careers: 'https://www.coinbase.com/careers' },
  { id: 'robinhood', name: 'Robinhood', ats: 'greenhouse', board: 'robinhood', careers: 'https://careers.robinhood.com/' },
  { id: 'airbnb', name: 'Airbnb', ats: 'greenhouse', board: 'airbnb', careers: 'https://careers.airbnb.com/' },
  { id: 'reddit', name: 'Reddit', ats: 'greenhouse', board: 'reddit', careers: 'https://www.redditinc.com/careers' },
  { id: 'lyft', name: 'Lyft', ats: 'greenhouse', board: 'lyft', careers: 'https://www.lyft.com/careers' },
  { id: 'figma', name: 'Figma', ats: 'greenhouse', board: 'figma', careers: 'https://www.figma.com/careers/' },
  { id: 'pinterest', name: 'Pinterest', ats: 'greenhouse', board: 'pinterest', careers: 'https://www.pinterestcareers.com/' },
  { id: 'asana', name: 'Asana', ats: 'greenhouse', board: 'asana', careers: 'https://asana.com/jobs' },
  { id: 'twilio', name: 'Twilio', ats: 'greenhouse', board: 'twilio', careers: 'https://www.twilio.com/en-us/company/jobs' },
  { id: 'grafana', name: 'Grafana Labs', ats: 'greenhouse', board: 'grafanalabs', careers: 'https://grafana.com/about/careers/' },
  { id: 'vercel', name: 'Vercel', ats: 'greenhouse', board: 'vercel', careers: 'https://vercel.com/careers' },
  { id: 'dropbox', name: 'Dropbox', ats: 'greenhouse', board: 'dropbox', careers: 'https://jobs.dropbox.com/' },
  { id: 'instacart', name: 'Instacart', ats: 'greenhouse', board: 'instacart', careers: 'https://instacart.careers/' },
  { id: 'duolingo', name: 'Duolingo', ats: 'greenhouse', board: 'duolingo', careers: 'https://careers.duolingo.com/' },
  { id: 'discord', name: 'Discord', ats: 'greenhouse', board: 'discord', careers: 'https://discord.com/careers' },
  // Ashby
  { id: 'openai', name: 'OpenAI', ats: 'ashby', board: 'openai', careers: 'https://openai.com/careers/' },
  { id: 'notion', name: 'Notion', ats: 'ashby', board: 'notion', careers: 'https://www.notion.com/careers' },
  { id: 'ramp', name: 'Ramp', ats: 'ashby', board: 'ramp', careers: 'https://ramp.com/careers' },
  { id: 'supabase', name: 'Supabase', ats: 'ashby', board: 'supabase', careers: 'https://supabase.com/careers' },
  { id: 'linear', name: 'Linear', ats: 'ashby', board: 'linear', careers: 'https://linear.app/careers' },
  { id: 'posthog', name: 'PostHog', ats: 'ashby', board: 'posthog', careers: 'https://posthog.com/careers' },
  // Lever
  { id: 'palantir', name: 'Palantir', ats: 'lever', board: 'palantir', careers: 'https://www.palantir.com/careers/' },
  { id: 'meesho', name: 'Meesho', ats: 'lever', board: 'meesho', careers: 'https://www.meesho.io/careers' },
  { id: 'zeta', name: 'Zeta', ats: 'lever', board: 'zeta', careers: 'https://www.zeta.tech/in/careers/' },
  { id: 'cred', name: 'CRED', ats: 'lever', board: 'cred', careers: 'https://careers.cred.club/' },
]

/* ── Classification helpers ── */

const INDIA_RE = /\b(india|bengaluru|bangalore|gurugram|gurgaon|hyderabad|mumbai|pune|delhi|noida|chennai|kolkata|ahmedabad|jaipur)\b/i
const REMOTE_RE = /\bremote\b/i

export function levelOf(title, hint = '') {
  const t = `${title} ${hint}`.toLowerCase()
  const staffRole = /\bintern(ship)? program|\bintern(ship)? recruit|\buniversity recruit|\bcampus recruit/.test(t)
  if (!staffRole && /\bintern(ship)?s?\b|\bco-?op\b|\bapprentice/.test(t)) return 'intern'
  if (!staffRole && /new grad|\bgraduate\b|early career|\bjunior\b|\bjr\.?\s|entry[- ]level|\bassociate\b(?! (director|general|partner))|\b(engineer|developer|scientist|analyst) (i|1)\b/.test(t)) return 'entry'
  if (/\b(senior|sr\.?|staff|principal|lead|head|director|manager|vp|vice president|chief|distinguished|architect|fellow)\b|\b(engineer|scientist) (iii|iv|v|3|4|5)\b/.test(t)) return 'senior'
  return 'mid'
}

// Patterns use a leading word boundary only, so "scien" matches "scientist" etc.
const CATEGORY_RULES = [
  ['data', /\b(machine learning|ml\b|ai\b|research|researcher|data scien|data engineer|data analy|analytics|applied scien|llm|inference|scientist)/],
  ['security', /\b(security|trust & safety|threat|privacy|offensive|appsec|detection|fraud)/],
  ['design', /\b(design|ux\b|ui\b|brand design|creative|illustrat|motion)/],
  ['product', /\b(product manag|product lead|product owner|product operations|technical program|program manag|group product)/],
  ['engineering', /\b(engineer|developer|sre\b|devops|software|infrastructure|platform|backend|front[- ]?end|full[- ]?stack|mobile|ios\b|android|firmware|hardware|qa\b|test automation|systems architect|solutions architect|enterprise architect)/],
  ['gtm', /\b(sales|account exec|account manag|account director|ae\b|marketing|growth|partnership|business develop|bdr\b|sdr\b|customer success|go-to-market|gtm\b|community|content|communications|public relations|pr manager|influencer|renewals|market manag|industry manag|digital natives)/],
]

export function categoryOf(title, dept = '') {
  const t = title.toLowerCase()
  for (const [cat, re] of CATEGORY_RULES) if (re.test(t)) return cat
  const d = dept.toLowerCase()
  for (const [cat, re] of CATEGORY_RULES) if (re.test(d)) return cat
  return 'ops'
}

const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim()

/* ── Fetchers: each returns normalized jobs ── */

async function getJson(url) {
  const res = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'stackfolk-jobs/1.0' } })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

function metaValue(meta, names) {
  const hit = (meta || []).find((m) => names.includes(String(m.name).toLowerCase()))
  if (!hit || hit.value == null) return ''
  return Array.isArray(hit.value) ? hit.value.join(' ') : String(hit.value)
}

async function fromGreenhouse(src) {
  const data = await getJson(`https://boards-api.greenhouse.io/v1/boards/${src.board}/jobs`)
  return (data.jobs || []).map((j) => {
    const location = clean(j.location?.name)
    const levelHint = metaValue(j.metadata, ['job level', 'employment type', 'job type'])
    const deptHint = metaValue(j.metadata, ['department', 'team', 'department id'])
    const workModel = metaValue(j.metadata, ['working model eligibility', 'workplace type', 'remote'])
    return {
      id: `${src.id}-${j.id}`,
      title: clean(j.title),
      location,
      url: j.absolute_url,
      level: levelOf(j.title, levelHint),
      category: categoryOf(j.title, deptHint),
      remote: REMOTE_RE.test(`${location} ${workModel}`),
      date: j.first_published || j.updated_at,
    }
  })
}

async function fromAshby(src) {
  const data = await getJson(`https://api.ashbyhq.com/posting-api/job-board/${src.board}`)
  return (data.jobs || [])
    .filter((j) => j.isListed !== false)
    .map((j) => {
      const locations = [j.location, ...(j.secondaryLocations || []).map((l) => l.location)].filter(Boolean)
      const location = clean(locations.join('; '))
      return {
        id: `${src.id}-${j.id}`,
        title: clean(j.title),
        location,
        url: j.jobUrl,
        level: levelOf(j.title, j.employmentType === 'Intern' ? 'intern' : ''),
        category: categoryOf(j.title, `${j.department || ''} ${j.team || ''}`),
        remote: Boolean(j.isRemote) || j.workplaceType === 'Remote' || REMOTE_RE.test(location),
        date: j.publishedAt,
      }
    })
}

async function fromLever(src) {
  const data = await getJson(`https://api.lever.co/v0/postings/${src.board}?mode=json`)
  return (Array.isArray(data) ? data : []).map((j) => {
    const cats = j.categories || {}
    const location = clean((cats.allLocations && cats.allLocations.length ? cats.allLocations : [cats.location]).filter(Boolean).join('; '))
    return {
      id: `${src.id}-${j.id}`,
      title: clean(j.text),
      location: location || (j.country === 'IN' ? 'India' : ''),
      url: j.hostedUrl,
      level: levelOf(j.text, cats.commitment || ''),
      category: categoryOf(j.text, `${cats.department || ''} ${cats.team || ''}`),
      remote: j.workplaceType === 'remote' || REMOTE_RE.test(location),
      date: j.createdAt ? new Date(j.createdAt).toISOString() : null,
      country: j.country,
    }
  })
}

const FETCHERS = { greenhouse: fromGreenhouse, ashby: fromAshby, lever: fromLever }

async function main() {
  const started = Date.now()
  const results = await Promise.allSettled(SOURCES.map((src) => FETCHERS[src.ats](src)))

  const companies = []
  const jobs = []
  results.forEach((r, i) => {
    const src = SOURCES[i]
    if (r.status !== 'fulfilled') {
      console.warn(`  ✗ ${src.name}: ${r.reason?.message || r.reason}`)
      return
    }
    const list = r.value.filter((j) => j.title && j.url)
    companies.push({ id: src.id, name: src.name, careers: src.careers, count: list.length })
    for (const j of list) {
      jobs.push({
        id: j.id,
        c: src.id,
        t: j.title,
        l: j.location,
        u: j.url,
        lv: j.level,
        cat: j.category,
        rm: j.remote ? 1 : 0,
        in: j.country === 'IN' || INDIA_RE.test(j.location) ? 1 : 0,
        d: j.date ? String(j.date).slice(0, 10) : null,
      })
    }
  })

  if (!jobs.length) {
    console.warn('[jobs] No jobs fetched; keeping the existing jobs.json.')
    return
  }

  jobs.sort((a, b) => (b.d || '').localeCompare(a.d || ''))
  companies.sort((a, b) => b.count - a.count)

  fs.mkdirSync(path.dirname(outFile), { recursive: true })
  fs.writeFileSync(outFile, JSON.stringify({ updatedAt: new Date().toISOString(), companies, jobs }))
  const kb = Math.round(fs.statSync(outFile).size / 1024)
  console.log(`[jobs] ${jobs.length} roles from ${companies.length}/${SOURCES.length} companies → public/data/jobs.json (${kb} KB, ${((Date.now() - started) / 1000).toFixed(1)}s)`)
}

// Only run when executed directly (not when imported).
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.warn(`[jobs] Fetch failed (${err.message}); keeping the existing jobs.json.`)
  })
}
