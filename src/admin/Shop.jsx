/* eslint-disable react/prop-types */
import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, ImagePlus, Plus, Trash2 } from 'lucide-react'
import { GROUPS, ICONS } from '../lib/badges'
import { api, uploadImage, when } from './api'
import { useFields } from './Rewards'

const NEW = { name: '', details: '', image: '', price: '', stock: '', sizes: '', active: true, kind: '', for: '', icon: 'star' }
const STATUSES = [['placed', 'To send'], ['shipped', 'Sent'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled']]

function ProductForm({ product, onSaved, onClose }) {
  const { form, set, error, busy, bind, check, run } = useFields({ ...NEW, ...product, sizes: product?.sizes.join(', ') || '' })
  const file = useRef(null)
  const badge = form.kind === 'badge'
  const save = (e) => {
    e.preventDefault()
    run(async () => {
      await api(product ? `/products/${product.id}` : '/products', { method: product ? 'PUT' : 'POST', body: form })
      await onSaved()
    })
  }
  const upload = (e) => {
    const picked = e.target.files[0]
    e.target.value = ''
    if (picked) run(async () => set({ image: await uploadImage(picked) }))
  }
  return (
    <form className="adm-panel adm-add" onSubmit={save}>
      <h2>{product ? `Edit ${badge ? 'badge' : 'product'}` : 'New product'}</h2>
      {!product && (
        <div className="adm-choices" role="radiogroup" aria-label="Kind of product">
          {[['', 'Something to send', 'A T-shirt or stickers.'], ['badge', 'A badge', 'Shows on the profile. Nothing to deliver.']].map(([value, label, help]) => (
            <label key={label} className={form.kind === value ? 'is-on' : ''}><input type="radio" name="kind" checked={form.kind === value} onChange={() => set({ kind: value })} /><span><strong>{label}</strong>{help}</span></label>
          ))}
        </div>
      )}
      {!badge && <div className="adm-upload">
        {form.image && <img src={form.image} alt="" className="adm-thumb" />}
        <button type="button" className="btn btn--light btn--sm" onClick={() => file.current.click()} disabled={busy}><ImagePlus size={17} aria-hidden="true" /> {form.image ? 'Change picture' : 'Upload picture'}</button>
        <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={upload} aria-label="Product picture" />
      </div>}
      <label className="adm-field">Name<input {...bind('name')} required maxLength={80} placeholder="Stackfolk T-shirt" /></label>
      <label className="adm-field">Details<textarea {...bind('details')} rows={2} maxLength={600} /></label>
      <div className="adm-row">
        <label className="adm-field">Price in coins<input {...bind('price')} type="number" min={1} required /></label>
        {!badge && <label className="adm-field">In stock<input {...bind('stock')} type="number" min={0} required /></label>}
        {badge && <label className="adm-field">Who can get it<select {...bind('for')}>{Object.entries(GROUPS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>}
        {badge && <label className="adm-field">Icon<select {...bind('icon')}>{Object.entries(ICONS).map(([id, [label]]) => <option key={id} value={id}>{label}</option>)}</select></label>}
      </div>
      {badge && product && <p className="adm-muted">Members who already have this badge keep it as it was.</p>}
      {!badge && <label className="adm-field">Sizes, separated by commas (leave empty for none)<input {...bind('sizes')} maxLength={200} placeholder="S, M, L, XL" /></label>}
      <label className="adm-check"><input {...check('active')} /> Show in the shop</label>
      {error && <p className="adm-error" role="alert">{error.message}</p>}
      <div className="adm-upload"><button type="submit" className="btn btn--dark btn--sm" disabled={busy}>{busy ? 'One moment' : 'Save product'}</button><button type="button" className="adm-quiet" onClick={onClose}>Cancel</button></div>
    </form>
  )
}

/** Products that members buy with coins, and the orders to send. */
export default function Shop({ onChanged }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState('')
  const load = useCallback(() => api('/shop').then(setData, (err) => setError(err.message)), [])
  useEffect(() => { load() }, [load])

  const send = async (path, options) => {
    setError('')
    try {
      await api(path, options)
      await Promise.all([load(), onChanged()])
    } catch (err) {
      setError(err.message)
    }
  }
  const move = (o, status) => {
    if (status === 'cancelled') {
      if (window.confirm(`Cancel this order? ${o.name} gets ${o.price} coins back. This cannot be undone.`)) send(`/orders/${o.id}`, { method: 'PATCH', body: { status, note: o.note } })
      return
    }
    const note = status === 'shipped' ? window.prompt('Tracking number or note for the member (optional)', o.note) : o.note
    if (note !== null) send(`/orders/${o.id}`, { method: 'PATCH', body: { status, note } })
  }
  const saved = async () => { await load(); setEditing('') }

  return (
    <>
      <div className="adm-head"><div><a href="#rewards" className="adm-back"><ArrowLeft size={16} aria-hidden="true" /> Rewards</a><h1>Shop</h1></div>
        <button type="button" className="btn btn--dark btn--sm" onClick={() => setEditing('new')}><Plus size={17} aria-hidden="true" /> New product</button></div>
      {error && <p className="adm-error" role="alert">{error}</p>}
      {editing === 'new' && <ProductForm onSaved={saved} onClose={() => setEditing('')} />}
      {data?.products.length === 0 && editing !== 'new' && <p className="adm-empty adm-add">The shop is empty. Add a T-shirt or stickers for people to spend their coins on.</p>}
      {data?.products.map((p) => (editing === p.id ? <ProductForm key={p.id} product={p} onSaved={saved} onClose={() => setEditing('')} /> : (
        <section key={p.id} className="adm-panel adm-voucher">
          {p.image && <img src={p.image} alt="" className="adm-thumb" />}
          <div><span className="adm-strong">{p.name}</span>{!p.active && <> <span className="adm-pill">Hidden</span></>}<p className="adm-muted">{p.price} coins, {p.kind === 'badge' ? `badge ${GROUPS[p.for].toLowerCase()}` : `${p.stock} in stock`}{p.sizes.length > 0 && `, ${p.sizes.join(' / ')}`}</p></div>
          <button type="button" className="adm-checkin" onClick={() => setEditing(p.id)} aria-label={`Edit ${p.name}`}>Edit</button>
          <button type="button" className="adm-icon" onClick={() => window.confirm(p.kind === 'badge' ? `Delete ${p.name}? Members who have it keep it.` : `Delete ${p.name}? Orders stay.`) && send(`/products/${p.id}`, { method: 'DELETE' })} aria-label={`Delete ${p.name}`}><Trash2 size={17} aria-hidden="true" /></button>
        </section>
      )))}

      <div className="adm-head adm-orders"><h2>Orders</h2></div>
      {data?.orders.length === 0 && <p className="adm-empty">No orders yet.</p>}
      {data?.orders.length > 0 && (
        <div className="adm-table-wrap"><table className="adm-table">
          <thead><tr><th>Product</th><th>Send to</th><th>Member</th><th>Status</th></tr></thead>
          <tbody>{data.orders.map((o) => (
            <tr key={o.id}>
              <td><span className="adm-strong">{o.product}{o.size && `, ${o.size}`}</span><p>{o.price} coins, {when(o.at)}</p></td>
              <td className="adm-details">{o.name}<p>{o.phone}</p><p className="adm-note">{o.address}</p></td>
              <td>{o.member ? <>{o.member.name}<p>{o.email}</p></> : <span className="adm-muted">Account deleted</span>}</td>
              <td><select className="adm-status" value={o.status} disabled={o.status === 'cancelled'} aria-label={`Status of the order by ${o.name}`} onChange={(e) => move(o, e.target.value)}>{STATUSES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>{o.note && <p>{o.note}</p>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  )
}
