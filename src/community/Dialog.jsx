/* eslint-disable react-refresh/only-export-components */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { AnimatePresence, motion } from 'motion/react'

const DIALOG_SPRING = { type: 'spring', visualDuration: 0.2, bounce: 0.14 }

let current = null
const listeners = new Set()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l) }

/** Frosted-glass in-app confirmation modal replacing window.confirm. */
export function confirmDialog({ title, message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', danger = false }) {
  return new Promise((resolve) => {
    current = { kind: 'confirm', title, message, confirmLabel, cancelLabel, danger, resolve }
    emit()
  })
}

/** Frosted-glass in-app input modal replacing window.prompt. */
export function promptDialog({ title, message, placeholder = '', confirmLabel = 'Submit', cancelLabel = 'Cancel', danger = false }) {
  return new Promise((resolve) => {
    current = { kind: 'prompt', title, message, placeholder, confirmLabel, cancelLabel, danger, resolve }
    emit()
  })
}

function close(result) {
  const active = current
  current = null
  emit()
  active?.resolve(result)
}

export function DialogHost() {
  const state = useSyncExternalStore(subscribe, () => current, () => null)
  const [value, setValue] = useState('')
  const inputRef = useRef(null)

  useEffect(() => {
    if (!state) return
    setValue('')
    if (state.kind === 'prompt') requestAnimationFrame(() => inputRef.current?.focus())
    const onKey = (e) => {
      if (e.key === 'Escape') close(state.kind === 'prompt' ? null : false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [state])

  return (
    <AnimatePresence>
      {state && (
        <motion.div
          key="cm-dialog-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="cm-dialog__scrim"
          role="presentation"
          onClick={() => close(state.kind === 'prompt' ? null : false)}
        >
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="cm-dialog-title"
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={DIALOG_SPRING}
            className="cm-dialog"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="cm-dialog-title">{state.title}</h2>
            {state.message && <p>{state.message}</p>}
            {state.kind === 'prompt' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  close(value)
                }}
              >
                <textarea
                  ref={inputRef}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  placeholder={state.placeholder}
                  rows={3}
                  maxLength={300}
                />
                <div className="cm-dialog__acts">
                  <motion.button whileTap={{ scale: 0.97 }} type="button" className="btn btn--light btn--sm" onClick={() => close(null)}>{state.cancelLabel}</motion.button>
                  <motion.button whileTap={{ scale: 0.97 }} type="submit" className={`btn btn--sm ${state.danger ? 'cm-btn--danger' : 'btn--accent'}`}>{state.confirmLabel}</motion.button>
                </div>
              </form>
            )}
            {state.kind === 'confirm' && (
              <div className="cm-dialog__acts">
                <motion.button whileTap={{ scale: 0.97 }} type="button" className="btn btn--light btn--sm" onClick={() => close(false)}>{state.cancelLabel}</motion.button>
                <motion.button whileTap={{ scale: 0.97 }} type="button" className={`btn btn--sm ${state.danger ? 'cm-btn--danger' : 'btn--accent'}`} autoFocus onClick={() => close(true)}>{state.confirmLabel}</motion.button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
