/* eslint-disable react/prop-types */
import { AnimatePresence, motion } from 'motion/react'

const ROLL_SPRING = { type: 'spring', visualDuration: 0.22, bounce: 0.12 }

/** Vertical digit-roller for streak counts and upvote counters. */
export default function RollingNumber({ value }) {
  const str = String(value ?? '')
  if (!str) return null
  return (
    <span className="cm-roll" aria-live="polite">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={str}
          initial={{ y: '65%', opacity: 0 }}
          animate={{ y: '0%', opacity: 1 }}
          exit={{ y: '-65%', opacity: 0 }}
          transition={ROLL_SPRING}
          className="cm-roll__num"
        >
          {str}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}
