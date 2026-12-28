import { createContext, useContext } from 'react'

export const Calling = createContext({ start: () => {}, busy: false })
export const useCalls = () => useContext(Calling)
