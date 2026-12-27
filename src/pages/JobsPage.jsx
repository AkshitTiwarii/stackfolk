/* eslint-disable react/prop-types */
import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Search, SlidersHorizontal, X, MapPin, Globe2, Briefcase } from 'lucide-react'
import { Rocket, SparkleFour } from 'trazo-stickers'
import Eyebrow from '../components/Eyebrow'
import Arrow from '../components/Arrow'
import CompanyLogo from '../components/CompanyLogo'
import { useContent } from '../hooks/useContent'
import './JobsPage.css'

const PAGE_SIZE = 30

const LEVELS = [
  { id: 'all', label: 'All levels' },
  { id: 'intern', label: 'Internship', hint: 'Student' },
  { id: 'entry', label: 'Entry level', hint: '0–2 yrs' },
  { id: 'mid', label: 'Mid level', hint: '2–5 yrs' },
  { id: 'senior', label: 'Senior+', hint: '5+ yrs' },
]
const LEVEL_LABEL = { intern: 'Internship', entry: 'Entry level', mid: 'Mid level', senior: 'Senior+' }

const CATEGORIES = [
  { id: 'all', label: 'All roles' },
  { id: 'engineering', label: 'Engineering' },
  { id: 'data', label: 'Data & AI' },
  { id: 'design', label: 'Design' },
  { id: 'product', label: 'Product' },
  { id: 'security', label: 'Security' },
  { id: 'gtm', label: 'Sales & Marketing' },
  { id: 'ops', label: 'Ops, Legal & People' },
]
const CATEGORY_LABEL = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label]))

const PLACES = [
  { id: 'all', label: 'Anywhere', Icon: Globe2 },
  { id: 'india', label: 'India', Icon: MapPin },
  { id: 'remote', label: 'Remote', Icon: Briefcase },
]

const DEFAULTS = { q: '', level: 'all', category: 'all', place: 'all', companies: [] }

function timeAgo(dateStr) {
  if (!dateStr) return ''
  const days = Math.floor((Date.now() - new Date(`${dateStr}T00:00:00Z`).getTime()) / 86400000)
  if (days <= 0) return 'Today'
  if (days === 1) return '1d ago'
  if (days < 30) return `${days}d ago`
  if (days < 365) return `${Math.floor(days / 30)}mo ago`
  return `${Math.floor(days / 365)}y ago`
}

function shortLocation(loc) {
  if (!loc) return 'Location not listed'
  const parts = loc.split(/;\s*|\s+\|\s+/).filter(Boolean)
  return parts.length > 1 ? `${parts[0]} +${parts.length - 1} more` : parts[0]
}

// Every filter except `skip` — used to show live counts next to each option.
function matches(job, f, skip) {
  if (skip !== 'level' && f.level !== 'all' && job.lv !== f.level) return false
  if (skip !== 'category' && f.category !== 'all' && job.cat !== f.category) return false
  if (skip !== 'place' && f.place === 'india' && !job.in) return false
  if (skip !== 'place' && f.place === 'remote' && !job.rm) return false
  if (skip !== 'companies' && f.companies.length && !f.companies.includes(job.c)) return false
  if (f.q && !job.hay.includes(f.q)) return false
  return true
}

function countBy(jobs, f, skip, key) {
  const out = { all: 0 }
  for (const j of jobs) {
    if (!matches(j, f, skip)) continue
    out.all += 1
    if (key === 'place') {
      if (j.in) out.india = (out.india || 0) + 1
      if (j.rm) out.remote = (out.remote || 0) + 1
    } else {
      out[j[key]] = (out[j[key]] || 0) + 1
    }
  }
  return out
}

// Jobs added in the dashboard go first, in the same shape as the ones in jobs.json.
function withOwnJobs(board, own) {
  if (!board || !own.length) return board
  const companies = [...board.companies]
  const jobs = own.map((j, i) => {
    let company = companies.find((c) => c.name.toLowerCase() === j.company.toLowerCase())
    if (company) companies[companies.indexOf(company)] = company = { ...company, count: company.count + 1 }
    else companies.unshift(company = { id: `own-${j.company.toLowerCase()}`, name: j.company, count: 1 })
    return {
      id: `own-${j.id || i}`, c: company.id, t: j.title, l: j.location, u: j.url,
      lv: j.level, cat: j.category, rm: j.remote ? 1 : 0, in: j.india ? 1 : 0, d: j.date,
    }
  })
  return { ...board, companies, jobs: [...jobs, ...board.jobs] }
}

export default function JobsPage({ onNavigate }) {
  const [board, setBoard] = useState(null)
  const own = useContent('jobs')
  const data = useMemo(() => withOwnJobs(board, own), [board, own])
  const [error, setError] = useState(false)
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState(DEFAULTS)
  const [sort, setSort] = useState('newest')
  const [visible, setVisible] = useState(PAGE_SIZE)
  const [showAllCompanies, setShowAllCompanies] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)

  useEffect(() => {
    let alive = true
    fetch('/data/jobs.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
      .then((d) => alive && setBoard(d))
      .catch(() => alive && setError(true))
    return () => {
      alive = false
    }
  }, [])

  const companyMap = useMemo(
    () => Object.fromEntries((data?.companies || []).map((c) => [c.id, c])),
    [data],
  )

  const jobs = useMemo(
    () =>
      (data?.jobs || []).map((j) => ({
        ...j,
        hay: `${j.t} ${companyMap[j.c]?.name || ''} ${j.l}`.toLowerCase(),
      })),
    [data, companyMap],
  )

  // Debounce the search box slightly so typing stays smooth.
  useEffect(() => {
    const id = setTimeout(() => setFilters((f) => ({ ...f, q: query.trim().toLowerCase() })), 120)
    return () => clearTimeout(id)
  }, [query])

  useEffect(() => setVisible(PAGE_SIZE), [filters, sort])

  const results = useMemo(() => {
    const list = jobs.filter((j) => matches(j, filters))
    if (sort === 'company') {
      list.sort((a, b) => (companyMap[a.c]?.name || '').localeCompare(companyMap[b.c]?.name || '') || (b.d || '').localeCompare(a.d || ''))
    }
    return list
  }, [jobs, filters, sort, companyMap])

  const levelCounts = useMemo(() => countBy(jobs, filters, 'level', 'lv'), [jobs, filters])
  const categoryCounts = useMemo(() => countBy(jobs, filters, 'category', 'cat'), [jobs, filters])
  const placeCounts = useMemo(() => countBy(jobs, filters, 'place', 'place'), [jobs, filters])
  const companyCounts = useMemo(() => countBy(jobs, filters, 'companies', 'c'), [jobs, filters])

  const stats = useMemo(
    () => ({
      roles: jobs.length,
      companies: data?.companies?.length || 0,
      interns: jobs.filter((j) => j.lv === 'intern').length,
      india: jobs.filter((j) => j.in).length,
    }),
    [jobs, data],
  )

  const set = (key, value) => setFilters((f) => ({ ...f, [key]: value }))
  const toggleCompany = (id) =>
    setFilters((f) => ({
      ...f,
      companies: f.companies.includes(id) ? f.companies.filter((c) => c !== id) : [...f.companies, id],
    }))
  const reset = () => {
    setQuery('')
    setFilters(DEFAULTS)
  }

  const activeChips = [
    filters.level !== 'all' && { key: 'level', label: LEVEL_LABEL[filters.level], clear: () => set('level', 'all') },
    filters.category !== 'all' && { key: 'category', label: CATEGORY_LABEL[filters.category], clear: () => set('category', 'all') },
    filters.place !== 'all' && { key: 'place', label: filters.place === 'india' ? 'India' : 'Remote', clear: () => set('place', 'all') },
    ...filters.companies.map((id) => ({ key: `c-${id}`, label: companyMap[id]?.name || id, clear: () => toggleCompany(id) })),
    filters.q && { key: 'q', label: `“${query.trim()}”`, clear: () => setQuery('') },
  ].filter(Boolean)

  const companiesSorted = (data?.companies || []).slice().sort((a, b) => (companyCounts[b.id] || 0) - (companyCounts[a.id] || 0))
  const companyList = showAllCompanies ? companiesSorted : companiesSorted.slice(0, 8)

  const updated = data?.updatedAt
    ? new Date(data.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : null

  const goHome = (e) => {
    e.preventDefault()
    onNavigate?.('/')
  }

  return (
    <div className="jobs-page">
      <div className="container jobs-page__top">
        <a href="/" onClick={goHome} className="jobs-page__back">
          <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
          <span>Back to Stackfolk</span>
        </a>
        {data && (
          <span className="chip jobs-page__pill">
            <span className="live-dot" />
            {stats.roles.toLocaleString('en-IN')} open roles · updated {updated}
          </span>
        )}
      </div>

      {/* Hero */}
      <section className="section section--ruled jobs-hero">
        <span className="cross cross--l" aria-hidden="true" />
        <span className="cross cross--r" aria-hidden="true" />
        <div className="container">
          <div className="jobs-hero__grid">
            <div className="jobs-hero__copy">
              <Eyebrow>Stackfolk jobs</Eyebrow>
              <h1 className="h-section jobs-hero__title">
                Your next role,
                <br />
                <span className="mark">straight from</span> <span className="dim">the source.</span>
              </h1>
              <p className="lede jobs-hero__lede">
                Internships, new-grad roles and senior gigs at the companies builders actually want to work at.
                Pick one, and we send you straight to their own careers page to apply.
              </p>
              <SparkleFour className="sticker jobs-hero__sparkle" size={56} rotate={12} aria-hidden="true" />
            </div>

            <dl className="jobs-stats">
              {[
                [stats.roles, 'Open roles'],
                [stats.companies, 'Companies'],
                [stats.interns, 'Internships'],
                [stats.india, 'Roles in India'],
              ].map(([n, label], i) => (
                <div key={label} className={`jobs-stat ${i === 0 ? 'jobs-stat--hero' : ''}`}>
                  <dt>{label}</dt>
                  <dd>{data ? n.toLocaleString('en-IN') : '—'}</dd>
                </div>
              ))}
              <Rocket className="sticker jobs-stats__sticker" size={72} rotate={18} aria-hidden="true" />
            </dl>
          </div>

          <div className="jobs-search">
            <Search size={20} strokeWidth={1.9} aria-hidden="true" className="jobs-search__icon" />
            <label htmlFor="jobs-q" className="sr-only">Search roles</label>
            <input
              id="jobs-q"
              type="search"
              placeholder="Search roles, companies or cities: “Software Engineer”, “Bengaluru”…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="jobs-search__input"
              autoComplete="off"
            />
            <div className="jobs-search__places" role="radiogroup" aria-label="Location">
              {PLACES.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={filters.place === id}
                  className={`jobs-place ${filters.place === id ? 'is-active' : ''}`}
                  onClick={() => set('place', id)}
                >
                  <Icon size={14} strokeWidth={2} aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {data && (
            <div className="jobs-logos" aria-label="Filter by company">
              {data.companies.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`jobs-logo ${filters.companies.includes(c.id) ? 'is-active' : ''}`}
                  onClick={() => toggleCompany(c.id)}
                  aria-pressed={filters.companies.includes(c.id)}
                  title={`${c.name} · ${c.count} roles`}
                >
                  <CompanyLogo id={c.id} name={c.name} size={30} />
                  <span>{c.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Board */}
      <section className="section section--ruled jobs-board" id="roles">
        <span className="cross cross--l" aria-hidden="true" />
        <span className="cross cross--r" aria-hidden="true" />
        <div className="container jobs-board__grid">
          <button
            type="button"
            className="btn btn--light jobs-filter-toggle"
            onClick={() => setFiltersOpen((v) => !v)}
            aria-expanded={filtersOpen}
            aria-controls="jobs-filters"
          >
            <SlidersHorizontal size={16} strokeWidth={2} aria-hidden="true" />
            {filtersOpen ? 'Hide filters' : 'Filters'}
            {activeChips.length > 0 && <span className="jobs-filter-toggle__n">{activeChips.length}</span>}
          </button>

          <aside id="jobs-filters" className={`jobs-filters ${filtersOpen ? 'is-open' : ''}`} aria-label="Filters">
            <FilterGroup title="Experience">
              {LEVELS.map((l) => (
                <OptionRow
                  key={l.id}
                  active={filters.level === l.id}
                  onClick={() => set('level', l.id)}
                  label={l.label}
                  hint={l.hint}
                  count={levelCounts[l.id] || 0}
                  accent={l.id === 'intern'}
                />
              ))}
            </FilterGroup>

            <FilterGroup title="Role type">
              {CATEGORIES.map((c) => (
                <OptionRow
                  key={c.id}
                  active={filters.category === c.id}
                  onClick={() => set('category', c.id)}
                  label={c.label}
                  count={categoryCounts[c.id] || 0}
                />
              ))}
            </FilterGroup>

            <FilterGroup title="Location">
              {PLACES.map((p) => (
                <OptionRow
                  key={p.id}
                  active={filters.place === p.id}
                  onClick={() => set('place', p.id)}
                  label={p.label}
                  count={placeCounts[p.id] || 0}
                />
              ))}
            </FilterGroup>

            <FilterGroup title="Companies">
              {companyList.map((c) => (
                <label key={c.id} className="jobs-check">
                  <input type="checkbox" checked={filters.companies.includes(c.id)} onChange={() => toggleCompany(c.id)} />
                  <CompanyLogo id={c.id} name={c.name} size={22} />
                  <span className="jobs-check__name">{c.name}</span>
                  <span className="jobs-count">{companyCounts[c.id] || 0}</span>
                </label>
              ))}
              {companiesSorted.length > 8 && (
                <button type="button" className="jobs-more-link" onClick={() => setShowAllCompanies((v) => !v)}>
                  {showAllCompanies ? 'Show fewer' : `Show all ${companiesSorted.length} companies`}
                </button>
              )}
            </FilterGroup>

            {activeChips.length > 0 && (
              <button type="button" className="btn btn--light btn--sm jobs-reset" onClick={reset}>
                Reset all filters
              </button>
            )}
          </aside>

          <div className="jobs-results">
            <div className="jobs-results__head">
              <p className="jobs-results__count" aria-live="polite">
                {data ? (
                  <>
                    <strong>{results.length.toLocaleString('en-IN')}</strong> {results.length === 1 ? 'role' : 'roles'}
                    {activeChips.length ? ' match your filters' : ' open right now'}
                  </>
                ) : error ? (
                  'Could not load roles'
                ) : (
                  'Loading roles…'
                )}
              </p>
              <label className="jobs-sort">
                <span>Sort</span>
                <select value={sort} onChange={(e) => setSort(e.target.value)}>
                  <option value="newest">Newest first</option>
                  <option value="company">Company A–Z</option>
                </select>
              </label>
            </div>

            {activeChips.length > 0 && (
              <div className="jobs-chips">
                {activeChips.map((chip) => (
                  <button key={chip.key} type="button" className="jobs-chip" onClick={chip.clear}>
                    {chip.label}
                    <X size={13} strokeWidth={2.4} aria-hidden="true" />
                    <span className="sr-only">Remove filter</span>
                  </button>
                ))}
              </div>
            )}

            {!data && !error && (
              <ul className="jobs-list" aria-hidden="true">
                {Array.from({ length: 6 }, (_, i) => (
                  <li key={i} className="job job--skeleton" />
                ))}
              </ul>
            )}

            {error && (
              <div className="jobs-empty">
                <h3>The job board did not load.</h3>
                <p>Refresh the page in a moment. If it keeps happening, let us know on Discord.</p>
              </div>
            )}

            {data && results.length === 0 && (
              <div className="jobs-empty">
                <h3>No roles match all of that.</h3>
                <p>Try removing a filter or searching for something broader.</p>
                <button type="button" className="btn btn--dark btn--sm" onClick={reset}>
                  Reset filters
                </button>
              </div>
            )}

            {data && results.length > 0 && (
              <ul className="jobs-list">
                {results.slice(0, visible).map((job) => {
                  const co = companyMap[job.c]
                  return (
                    <li key={job.id}>
                      <a href={job.u} target="_blank" rel="noopener noreferrer" className="job">
                        <div className="job__top">
                          <CompanyLogo id={job.c} name={co?.name || job.c} size={44} />
                          <span className="job__date">{timeAgo(job.d)}</span>
                        </div>
                        <div className="job__main">
                          <span className="job__company">{co?.name}</span>
                          <h3 className="job__title">{job.t}</h3>
                          <span className="job__loc" title={job.l}>{shortLocation(job.l)}</span>
                        </div>
                        <div className="job__tags">
                          <span className={`job__tag job__tag--${job.lv}`}>{LEVEL_LABEL[job.lv]}</span>
                          <span className="job__tag">{CATEGORY_LABEL[job.cat]}</span>
                          {job.rm ? <span className="job__tag job__tag--remote">Remote</span> : null}
                        </div>
                        <div className="job__foot">
                          <span className="job__apply">Apply on {co?.name}</span>
                          <span className="job__arrow"><Arrow diagonal /></span>
                        </div>
                      </a>
                    </li>
                  )
                })}
              </ul>
            )}

            {data && visible < results.length && (
              <div className="jobs-more">
                <button type="button" className="btn btn--dark" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
                  Show more roles
                  <span className="jobs-more__n">{(results.length - visible).toLocaleString('en-IN')} left</span>
                </button>
              </div>
            )}

            <p className="jobs-note">
              Most listings come straight from each company&apos;s public careers board and refresh with every site update.
              Applying takes you to the company&apos;s own site. Stackfolk is not affiliated with these companies, and
              experience levels are estimated from job titles.
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}

function FilterGroup({ title, children }) {
  return (
    <fieldset className="jobs-group">
      <legend className="jobs-group__title">{title}</legend>
      <div className="jobs-group__body">{children}</div>
    </fieldset>
  )
}

function OptionRow({ active, onClick, label, hint, count, accent }) {
  return (
    <button
      type="button"
      className={`jobs-opt ${active ? 'is-active' : ''} ${accent ? 'jobs-opt--accent' : ''}`}
      onClick={onClick}
      aria-pressed={active}
      disabled={!active && count === 0}
    >
      <span className="jobs-opt__label">
        {label}
        {hint && <span className="jobs-opt__hint">{hint}</span>}
      </span>
      <span className="jobs-count">{count.toLocaleString('en-IN')}</span>
    </button>
  )
}
