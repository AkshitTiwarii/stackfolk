/* eslint-disable react/prop-types */
import { Fragment, useCallback, useContext, useEffect, useState } from 'react'
import { Check, Coins, ExternalLink, Gift, Package, Trophy } from 'lucide-react'
import { useSession } from '../hooks/useSession'
import { api } from '../lib/api'
import { GROUPS } from '../lib/badges'
import Avatar from './Avatar'
import { confirmDialog } from './Dialog'
import { Medal } from './Career'
import Select from './Select'
import Link, { Navigate } from './Link'
import { Head } from './Pages'
import { CopyButton } from './PostText'
import { useForm } from './SignIn'
import { forgetAll } from './store'

const day = (iso) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso))
const coins = (n) => `${n} ${n === 1 ? 'coin' : 'coins'}`
const expired = (g) => g.expires && g.expires < new Date().toISOString().slice(0, 10)

/** One voucher, as a gift card. `sealed` ones open with a click. */
export function GiftCard({ gift: g, sealed = false }) {
  const [open, setOpen] = useState(!sealed)
  if (!open) {
    return (
      <li>
        <button type="button" className="cm-gift cm-gift--sealed" onClick={() => setOpen(true)}>
          <Gift size={38} aria-hidden="true" /><strong>A gift from {g.sponsor}</strong><span>Open it</span>
        </button>
      </li>
    )
  }
  return (
    <li className={`cm-gift ${sealed ? 'is-fresh' : ''} ${expired(g) ? 'is-expired' : ''}`}>
      <p className="cm-gift__from">{g.sponsor}</p>
      <h3>{g.title}</h3>
      {g.details && <p className="cm-gift__details">{g.details}</p>}
      {g.code && <p className="cm-gift__code"><strong>{g.code}</strong><CopyButton text={g.code} label={`Copy the code from ${g.sponsor}`} /></p>}
      <p className="cm-gift__foot">
        <span>{g.event}{g.expires && `, ${expired(g) ? 'expired' : 'use by'} ${day(g.expires)}`}</span>
        {g.link && <a href={g.link} target="_blank" rel="noopener noreferrer">Use it <ExternalLink size={14} aria-hidden="true" /></a>}
      </p>
    </li>
  )
}

/* ── /claim/<event>/<token>, opened by scanning the QR code at an event ── */

// React may start an effect twice. Only the first scan reports the new coins, so its answer is kept.
let last = {}
const scanOnce = (slug, token) => {
  const key = `${slug}/${token}`
  if (last.key !== key) last = { key, answer: api(`/events/${slug}/scan`, { method: 'POST', body: { token } }) }
  return last.answer
}

export function Claim({ slug, token, user }) {
  const [result, setResult] = useState(null)
  const [problem, setProblem] = useState(null)
  const { form, error, busy, bind, send } = useForm({ code: '', email: user.email })

  const scan = useCallback(() => scanOnce(slug, token).then(
    (res) => { setResult(res); setProblem(null) },
    (err) => { last = {}; setProblem(err) },
  ), [slug, token])
  useEffect(() => { scan() }, [scan])

  const add = send(async () => {
    await api('/me/registrations', { method: 'POST', body: form })
    await scan()
  })

  if (result) {
    return (
      <>
        <Head title={result.event} />
        <div className="cm-dash">
          <section className="cm-welcome" role="status">
            <h2>You are checked in</h2>
            {result.coins > 0 && <p className="cm-welcome__coins"><Coins size={26} aria-hidden="true" /> +{coins(result.coins)}</p>}
            {result.levelUp && <p>Your new rank: <strong>{result.level}</strong></p>}
          </section>
          {result.gifts.length > 0 && (
            <section className="cm-sub">
              <h2>{result.gifts.length === 1 ? 'A gift for you' : `${result.gifts.length} gifts for you`}</h2>
              <ul className="cm-gifts">{result.gifts.map((g) => <GiftCard key={g.id} gift={g} sealed={result.coins > 0 || Date.now() - new Date(g.at) < 60_000} />)}</ul>
            </section>
          )}
          {result.missed?.length > 0 && <p className="cm-muted">The codes from {result.missed.join(', ')} have run out. Ask the team at the desk.</p>}
          <p className="cm-muted">Everything is saved under <Link to="/me/rewards" className="cm-textbtn">Rewards</Link>.</p>
        </div>
      </>
    )
  }
  return (
    <>
      <Head title="Check in" />
      <div className="cm-dash">
        {!problem && <p className="cm-empty">Checking you in</p>}
        {problem && <p className="cm-error" role="alert">{problem.message}</p>}
        {problem?.field === 'registration' && (
          <form className="cm-panel cm-form" onSubmit={add}>
            <h2>Add your registration</h2>
            <p>Type the entry code you got when you registered, and the email you used.</p>
            <div className="cm-form__row">
              <label>Entry code<input {...bind('code')} required maxLength={20} placeholder="SF-XXXXXX" autoComplete="off" spellCheck={false} /></label>
              <label>Email<input {...bind('email')} type="email" required maxLength={254} /></label>
            </div>
            {error && <p className="cm-error" role="alert">{error.message}</p>}
            <button type="submit" className="btn btn--accent" disabled={busy}>Check in</button>
          </form>
        )}
        {problem && problem.field !== 'registration' && problem.field !== 'token' && <button type="button" className="btn btn--light btn--sm cm-remove" onClick={scan}>Try again</button>}
      </div>
    </>
  )
}

/* ── /me/rewards ── */

const ORDER = { placed: 'Getting ready', shipped: 'On its way', delivered: 'Delivered', cancelled: 'Cancelled, coins returned' }

export function MyRewards() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { api('/me/rewards').then(setData, (err) => setError(err.message)) }, [])
  if (!data) return error ? <p className="cm-error" role="alert">{error}</p> : null
  const { level, next } = data
  const part = next ? Math.max(0, Math.min(1, (data.earned - level.from) / (next.from - level.from))) : 1
  return (
    <>
      <section className="cm-panel" aria-label="Rank and coins">
        <dl className="cm-numbers">
          <div><dt>to spend</dt><dd>{coins(data.coins)}</dd></div>
          <div><dt>rank</dt><dd>{level.name}</dd></div>
          {data.place > 0 && <div><dt>place</dt><dd>#{data.place}</dd></div>}
        </dl>
        <div className="cm-bar" aria-hidden="true"><span style={{ width: `${part * 100}%` }} /></div>
        <p className="cm-muted">{next ? `Earn ${coins(next.from - data.earned)} more to become ${next.name}. Spending coins does not lower your rank.` : 'You have the highest rank.'}</p>
        <p className="cm-actions cm-actions--start"><Link to="/shop" className="btn btn--accent btn--sm">Open the shop</Link><Link to="/rank" className="btn btn--light btn--sm"><Trophy size={16} aria-hidden="true" /> See the ranking</Link></p>
      </section>
      <section className="cm-sub">
        <h2>Vouchers</h2>
        {data.gifts.length ? <ul className="cm-gifts">{data.gifts.map((g) => <GiftCard key={g.id} gift={g} />)}</ul> : <p className="cm-muted">None yet. Scan the QR code at an event to get the vouchers of its sponsors.</p>}
      </section>
      {data.orders.length > 0 && (
        <section className="cm-sub">
          <h2>Orders</h2>
          <ul className="cm-lines">{data.orders.map((o) => <li key={o.id}><span><b>{o.product}{o.size && `, ${o.size}`}</b><span className="cm-muted">{ORDER[o.status]}{o.note && `. ${o.note}`}</span></span><span className="cm-meta">{day(o.at)}</span></li>)}</ul>
        </section>
      )}
      {data.history.length > 0 && (
        <section className="cm-sub">
          <h2>Coins</h2>
          <ul className="cm-lines">{data.history.map((c) => <li key={c.id}><span><b>{c.reason}</b><span className="cm-meta">{day(c.at)}</span></span><b className={c.amount > 0 ? 'cm-plus' : ''}>{c.amount > 0 ? '+' : '−'}{Math.abs(c.amount)}</b></li>)}</ul>
        </section>
      )}
    </>
  )
}

/* ── /shop ── */

function Buy({ product: p, user, onDone, onClose }) {
  const { form, error, busy, bind, send } = useForm({ size: p.sizes[0] || '', name: user.name, phone: '', address: '' })
  const buy = send(async () => {
    await api(`/shop/${p.id}/buy`, { method: 'POST', body: { ...form, price: p.price } })
    await onDone()
  })
  return (
    <form className="cm-form cm-buy" onSubmit={buy}>
      {p.sizes.length > 0 && <label>Size<Select value={form.size} options={p.sizes} onChange={(e) => bind('size').onChange(e)} /></label>}
      <div className="cm-form__row">
        <label>Name<input {...bind('name')} required minLength={2} maxLength={80} autoComplete="name" /></label>
        <label>Phone<input {...bind('phone')} type="tel" required maxLength={20} autoComplete="tel" /></label>
      </div>
      <label>Delivery address<textarea {...bind('address')} rows={3} required minLength={15} maxLength={400} autoComplete="street-address" placeholder="House, street, city, state and PIN code" /></label>
      <p>Only the Stackfolk team sees this, to send your order.</p>
      {error && <p className="cm-error" role="alert">{error.message}</p>}
      <div className="cm-form__end"><button type="submit" className="btn btn--accent btn--sm" disabled={busy}>{busy ? 'One moment' : `Pay ${coins(p.price)}`}</button><button type="button" className="cm-textbtn" onClick={onClose}>Cancel</button></div>
    </form>
  )
}

/** Badges in groups, the member's own group first. */
function BadgeShop({ badges, data, user, onBought }) {
  const navigate = useContext(Navigate)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState(null) // { id, message }
  const groups = data.groups || []
  const buy = async (p) => {
    const ok = await confirmDialog({
      title: `Get ${p.name}?`,
      message: `This badge costs ${coins(p.price)}.`,
      confirmLabel: 'Get badge',
    })
    if (!ok) return
    setBusy(p.id)
    setError(null)
    try {
      await api(`/shop/${p.id}/buy`, { method: 'POST', body: { price: p.price } })
      await onBought(p)
    } catch (err) {
      setError({ id: p.id, message: err.message })
    } finally {
      setBusy('')
    }
  }
  const state = (p, fits) => {
    if (!user) return <button type="button" className="btn btn--dark btn--sm" onClick={() => navigate('/login')}>Sign in</button>
    if (data.owned.includes(p.id)) return <span className="cm-plus cm-badgeshop__have"><Check size={16} aria-hidden="true" /> Yours</span>
    if (!fits) return null
    if (p.price > data.coins) return <span className="cm-muted">{coins(p.price - data.coins)} more</span>
    return <button type="button" className="btn btn--dark btn--sm" disabled={busy !== ''} onClick={() => buy(p)} aria-label={`Get the badge ${p.name}`}>{busy === p.id ? 'One moment' : 'Get it'}</button>
  }
  const order = Object.keys(GROUPS).sort((a, b) => groups.includes(b) - groups.includes(a))
  return (
    <section className="cm-badgeshop" aria-labelledby="badges">
      <h2 id="badges">Badges for your profile</h2>
      {user && !groups.length && <p className="cm-muted">Say what you do in <Link to="/me/profile" className="cm-textbtn">your profile</Link> to get the badges of your group.</p>}
      {order.map((group) => {
        const list = badges.filter((p) => p.for === group)
        const fits = group === '' || groups.includes(group)
        return list.length > 0 && (
          <Fragment key={group}>
            <h3>{GROUPS[group]}</h3>
            <ul className={user && !fits ? 'is-other' : undefined}>
              {list.map((p) => (
                <li key={p.id}>
                  <Medal badge={p} />
                  <b>{p.name}</b>
                  <p>{p.details}</p>
                  <span className="cm-shop__price"><Coins size={16} aria-hidden="true" />{coins(p.price)}</span>
                  {state(p, fits)}
                  {error?.id === p.id && <span className="cm-error" role="alert">{error.message}</span>}
                </li>
              ))}
            </ul>
          </Fragment>
        )
      })}
    </section>
  )
}

export function Shop() {
  const navigate = useContext(Navigate)
  const { user } = useSession()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [buying, setBuying] = useState('')
  const [done, setDone] = useState('')
  const me = user?.handle
  const load = useCallback(() => api('/shop').then(setData, (err) => setError(err.message)), [])
  useEffect(() => { load() }, [load, me])
  const badges = (data?.products || []).filter((p) => p.kind === 'badge')
  const things = (data?.products || []).filter((p) => p.kind !== 'badge')
  const [got, setGot] = useState('')
  const bought = async (p) => {
    forgetAll() // posts show the new badge
    await load()
    setDone('')
    setGot(p.name)
    window.scrollTo(0, 0)
  }

  return (
    <>
      <Head title="Shop">{user && data && <Link to="/me/rewards" className="cm-flame"><Coins size={18} aria-hidden="true" />{data.coins}<span className="sr-only"> coins to spend</span></Link>}</Head>
      <p className="cm-note">You get coins for every event you attend. Spend them here.</p>
      {error && <p className="cm-error" role="alert">{error}</p>}
      {done && <p className="cm-note" role="status"><Package size={18} aria-hidden="true" /> {done} is ordered. Follow it under <Link to="/me/rewards" className="cm-textbtn">Rewards</Link>.</p>}
      {got && <p className="cm-note" role="status"><Check size={18} aria-hidden="true" /> {got} is now next to your name. <Link to={`/u/${me}`} className="cm-textbtn">See your profile</Link></p>}
      {badges.length > 0 && <BadgeShop badges={badges} data={data} user={user} onBought={bought} />}
      {badges.length > 0 && things.length > 0 && <h2 className="cm-found cm-found--head">Things to get</h2>}
      {data?.products.length === 0 && <p className="cm-empty">The shop is empty right now. Keep your coins, they do not expire.</p>}
      <ul className="cm-shop">
        {things.map((p) => {
          const short = user ? p.price - data.coins : 0
          return (
            <li key={p.id}>
              {p.image ? <img src={p.image} alt="" loading="lazy" /> : <span className="cm-shop__blank"><Package size={40} aria-hidden="true" /></span>}
              <div>
                <h2>{p.name}</h2>
                {p.details && <p>{p.details}</p>}
                <p className="cm-shop__price"><Coins size={17} aria-hidden="true" />{coins(p.price)}{p.stock > 0 && p.stock <= 10 && <span>{p.stock} left</span>}</p>
                {buying === p.id
                  ? <Buy product={p} user={user} onClose={() => setBuying('')} onDone={async () => { await load(); setBuying(''); setGot(''); setDone(p.name); window.scrollTo(0, 0) }} />
                  : p.stock < 1 ? <p className="cm-muted">Sold out</p>
                    : short > 0 ? <p className="cm-muted">You need {coins(short)} more</p>
                      : <button type="button" className="btn btn--dark btn--sm" onClick={() => (user ? setBuying(p.id) : navigate('/login'))}>{user ? 'Get it' : 'Sign in to get it'}</button>}
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}

/* ── /rank ── */

export function Ranking() {
  const { user } = useSession()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { api('/ranking').then(setData, (err) => setError(err.message)) }, [])
  return (
    <>
      <Head title="Ranking"><Link to="/shop" className="cm-textbtn cm-head__end">Shop</Link></Head>
      {error && <p className="cm-error" role="alert">{error}</p>}
      {data?.members.length === 0 && <p className="cm-empty">Nobody has earned coins yet. <Link to="/nearby" className="cm-textbtn">Find an event</Link></p>}
      <ol className="cm-rank">
        {data?.members.map((m) => (
          <li key={m.member.handle} className={m.member.handle === user?.handle ? 'is-me' : undefined}>
            <span className="cm-rank__place">{m.place}</span>
            <Link to={`/u/${m.member.handle}`} className="cm-person"><Avatar user={m.member} size={40} /><span><b>{m.member.name}</b><span className="cm-meta">{m.level}</span></span></Link>
            <span className="cm-rank__coins">{coins(m.earned)}</span>
          </li>
        ))}
      </ol>
      {data && <p className="cm-rank__levels cm-muted">Ranks: {data.levels.map((l) => (l.from ? `${l.name} from ${l.from}` : l.name)).join(', ')} coins earned.</p>}
    </>
  )
}
