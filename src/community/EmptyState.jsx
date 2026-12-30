/* eslint-disable react/prop-types */
import { ArrowRight } from 'lucide-react'
import Link from './Link'

export default function EmptyState({ icon: Icon, title, to, action, children }) {
  return (
    <div className="network-empty">
      <span aria-hidden="true">
        <svg viewBox="0 0 144 88" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 43l13 5M15 30l10 9M29 24l4 9M115 68l12 6M121 58l13 1M123 49l8-3"/>
          <path d="M105 5q-1 15-11 17 11 0 12 14 1-14 12-16-11-2-13-15ZM32 56q0 10-8 12 10 0 10 10 0-11 8-12-9-1-10-10Z" fill="var(--accent)"/>
        </svg>
        <Icon size={45} strokeWidth={1.6} />
      </span>
      <h2>{title}</h2>
      <p>{children}</p>
      <Link to={to} className="btn btn--dark btn--sm">{action}<ArrowRight size={16} /></Link>
    </div>
  )
}
