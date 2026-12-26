// Database access. Live: any Postgres, through DATABASE_URL.
// Local without DATABASE_URL: the same Postgres engine embedded in Node, saved in server/data/pg.
import path from 'node:path'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { events as launchEvents } from '../src/data/events.js'
import { HttpError } from './errors.js'

const SCHEMA_VERSION = '1'

const SCHEMA = [
  `create table if not exists site_meta (key text primary key, value text not null)`,
  `create table if not exists events (
    id uuid primary key default gen_random_uuid(),
    slug text not null unique,
    title text not null,
    kind text not null default 'Hackathon',
    host text not null default 'Stackfolk',
    tagline text not null default '',
    description text not null default '',
    starts_at timestamptz,
    ends_at timestamptz,
    date_tba boolean not null default false,
    place text not null default '',
    stat text not null default '',
    image text not null default '',
    image_pos text not null default '50% 50%',
    image_alt text not null default '',
    cover text not null default 'web3',
    page text not null default '',
    registration text not null default 'closed' check (registration in ('form', 'link', 'closed')),
    register_url text not null default '',
    capacity integer check (capacity > 0),
    needs_approval boolean not null default false,
    featured boolean not null default false,
    published boolean not null default false,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  )`,
  `create table if not exists registrations (
    id uuid primary key default gen_random_uuid(),
    event_id uuid not null references events(id) on delete restrict,
    code text not null unique,
    name text not null,
    email text not null,
    phone text not null default '',
    organisation text not null default '',
    link text not null default '',
    note text not null default '',
    answers jsonb not null default '{}',
    status text not null check (status in ('pending', 'confirmed', 'rejected', 'cancelled')),
    checked_in_at timestamptz,
    created_at timestamptz not null default now(),
    unique (event_id, email)
  )`,
  `create index if not exists registrations_created on registrations (created_at desc)`,
  `create table if not exists subscribers (email text primary key, created_at timestamptz not null default now())`,
  `create table if not exists images (
    id uuid primary key default gen_random_uuid(),
    type text not null,
    data bytea not null,
    created_at timestamptz not null default now()
  )`,
  `create table if not exists rate_hits (key text not null, at timestamptz not null default now())`,
  `create index if not exists rate_hits_key on rate_hits (key, at)`,
]

async function seed(q) {
  for (const ev of launchEvents) {
    await q(
      `insert into events (slug, title, kind, host, tagline, starts_at, ends_at, place, stat, image, image_pos, image_alt,
        cover, page, registration, register_url, featured, published)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,true) on conflict (slug) do nothing`,
      [
        ev.id, ev.title, ev.kind, ev.host, ev.tagline || '', ev.startsAt || null, ev.endsAt || null, ev.place || '',
        ev.stat || '', ev.image || '', ev.imagePos || '50% 50%', ev.alt || '', ev.cover || 'web3', ev.page || '',
        ev.registerUrl ? 'link' : 'closed', ev.registerUrl || '', Boolean(ev.featured),
      ],
    )
  }
  // Zero-Hack has its own page and form. It is not listed on /events, but its applications land here.
  await q(
    `insert into events (slug, title, tagline, starts_at, ends_at, place, page, registration, capacity, published)
     values ('zerohack', 'Zero-Hack #1', 'One day, one room, eight hours to build something real.',
       '2027-01-20T09:00:00+05:30', '2027-01-20T17:00:00+05:30', 'Venue to be announced', '/zerohack', 'form', 250, false)
     on conflict (slug) do nothing`,
  )
}

async function migrate(db) {
  const { rows } = await db.query(`select to_regclass('public.site_meta') is not null as ok`)
  if (rows[0].ok) {
    const done = await db.query(`select value from site_meta where key = 'schema'`)
    if (done.rows[0]?.value === SCHEMA_VERSION) return
  }
  await db.tx(async (q) => {
    // Two servers starting at once must not both set the tables up.
    await q('select pg_advisory_xact_lock(727401)')
    for (const statement of SCHEMA) await q(statement)
    const { rows: seen } = await q(`select 1 from site_meta where key = 'schema'`)
    if (!seen.length) await seed(q)
    await q(
      `insert into site_meta (key, value) values ('schema', $1) on conflict (key) do update set value = excluded.value`,
      [SCHEMA_VERSION],
    )
  })
}

async function openPostgres(connectionString) {
  const { default: pg } = await import('pg')
  const pool = new pg.Pool({ connectionString, max: 3, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000 })
  pool.on('error', (err) => console.error('[db]', err.message))
  return {
    query: (sql, params) => pool.query(sql, params),
    async tx(fn) {
      const client = await pool.connect()
      try {
        await client.query('begin')
        const result = await fn((sql, params) => client.query(sql, params))
        await client.query('commit')
        return result
      } catch (err) {
        await client.query('rollback').catch(() => {})
        throw err
      } finally {
        client.release()
      }
    },
    close: () => pool.end(),
  }
}

async function openLocal() {
  // The name is kept in a variable so the live bundle does not pull in this development-only package.
  const name = '@electric-sql/pglite'
  const { PGlite } = await import(name)
  const here = path.dirname(fileURLToPath(import.meta.url))
  const dir = process.env.LOCAL_DB_DIR || path.join(here, 'data', 'pg')
  await mkdir(path.dirname(dir), { recursive: true })
  const lite = await PGlite.create(dir)
  return {
    query: (sql, params) => lite.query(sql, params),
    tx: (fn) => lite.transaction((t) => fn((sql, params) => t.query(sql, params))),
    close: () => lite.close(),
  }
}

let opening = null

export function getDb() {
  opening ??= (async () => {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL
    if (!url && process.env.VERCEL) throw new HttpError(503, 'The database is not connected yet.')
    const db = url ? await openPostgres(url) : await openLocal()
    await migrate(db)
    return db
  })().catch((err) => {
    opening = null
    throw err
  })
  return opening
}

export const query = async (sql, params) => (await getDb()).query(sql, params)
export const transaction = async (fn) => (await getDb()).tx(fn)
