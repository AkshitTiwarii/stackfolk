/* eslint-disable react/prop-types */
import { createContext, useContext } from 'react'

export const Navigate = createContext(() => {})

/** A link to another page of the site, without loading it again. */
export default function Link({ to, onClick, children, ...rest }) {
  const navigate = useContext(Navigate)
  const go = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    onClick?.()
    navigate(to)
  }
  return <a href={to} onClick={go} {...rest}>{children}</a>
}
