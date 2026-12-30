/* eslint-disable react/prop-types */
// Built with Frost Prompt by Akshit Tiwari · https://akshittiwari.cv/animations/frost-prompt
import { useEffect, useRef } from 'react'

const unit = (v) => Math.max(0, Math.min(1, v))

const mulberry32 = (seed) => () => {
  let t = (seed += 0x6d2b79f5)
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const disk = (c, x, y, r, color) => {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
}

const box = (c, x, y, w, h, r, color) => {
  c.fillStyle = color
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
}

const glow = (c, x, y, r, color) => {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, 'transparent')
  c.fillStyle = g
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
}

const ramp = (c, x0, y0, x1, y1, ...stops) => {
  const g = c.createLinearGradient(x0, y0, x1, y1)
  stops.forEach((col, i) => g.addColorStop(i / (stops.length - 1), col))
  return g
}

function paintFrost(c, w, t, r, x, pulse) {
  for (let i = 0; i < 146; i++) {
    const y = ((r() * 110 + t * (11 + r() * 15)) % 110) - 107
    const u = r() * w + 4 * Math.sin(i + t)
    c.globalAlpha = unit((y + 107) / 25) * (0.4 + 0.6 * r())
    disk(c, u + Math.sin(u - x) * pulse * 6, y, 0.2 + r() * 0.92, '#e7f4ff')
  }
  c.globalAlpha = 1
  c.save()
  c.beginPath()
  c.roundRect(0, -8, w, 116, 23)
  c.clip()
  glow(c, 30, 11, 70, '#9fc8fc36')
  glow(c, w - 30, 11, 70, '#9fc8fc36')
  c.restore()
  const ice = ramp(c, 0, -7, 0, 3, '#ffffff', '#e8f4ff', '#a8c0d9')
  for (let i = 14; i < w - 14; i += 1.4) {
    const d = (i - x) ** 2
    const h = 4 + Math.cos(i * 0.16) + Math.sin(i * 0.073) * 2 + 2 * r() + pulse * 8 * Math.exp(-d / 1600)
    const m = unit(Math.min(i - 14, w - 14 - i) / 20)
    box(c, i, -h * m, 2.6, (h + 2) * m, 1, ice)
    if (r() < 0.13) box(c, i, 0, 1, r() * 13, 1, '#c8def961')
  }
  for (let i = 0; i < 60; i++) {
    const a = r() * 6.28
    const d = r() * 28
    if (i % 7 === 0) {
      c.save()
      c.translate(i % 2 ? w - 28 : 28, 10 + i * 0.58)
      c.rotate(a)
      c.strokeStyle = '#d8f4ff4d'
      c.lineWidth = 0.55
      for (let n = 0; n < 6; n++) {
        c.rotate(Math.PI / 3)
        c.beginPath()
        c.moveTo(0, 0)
        c.lineTo(0, -d * 0.48)
        c.moveTo(-3, -d * 0.39)
        c.lineTo(0, -d * 0.24)
        c.lineTo(3, -d * 0.39)
        c.stroke()
      }
      c.restore()
    }
    disk(c, (i % 2 ? w - 30 : 30) + d * Math.cos(a), 14 + d * Math.sin(a), 0.7, '#cdecff6b')
  }
}

function drawSnowball(c, x, y, r) {
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.12, x, y, r)
  g.addColorStop(0, '#ffffff')
  g.addColorStop(0.68, '#e6f2ff')
  g.addColorStop(1, '#9ab8d6')
  c.fillStyle = g
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
  c.strokeStyle = 'rgba(255,255,255,0.45)'
  c.lineWidth = 1
  c.stroke()
}

function drawSnowman(c, x, groundY, parts, t) {
  // Subtle snow mound beneath snowman
  if (parts > 0) {
    c.fillStyle = 'rgba(220, 238, 255, 0.28)'
    c.beginPath()
    c.ellipse(x, groundY, 44, 8, 0, 0, Math.PI * 2)
    c.fill()
  }
  const sway = Math.sin(t * 1.4) * 1.2
  if (parts >= 1) {
    drawSnowball(c, x, groundY - 24, 26)
    // Coal buttons
    disk(c, x, groundY - 30, 2.2, '#18181b')
    disk(c, x, groundY - 20, 2.2, '#18181b')
  }
  if (parts >= 2) {
    const ty = groundY - 58
    // Twig arms
    c.strokeStyle = '#6b4c35'
    c.lineWidth = 2.6
    c.lineCap = 'round'
    c.beginPath()
    c.moveTo(x - 16, ty)
    c.lineTo(x - 36, ty - 12 + sway)
    c.moveTo(x + 16, ty)
    c.lineTo(x + 36, ty - 14 - sway)
    c.stroke()
    drawSnowball(c, x + sway * 0.3, ty, 19)
    // Tiny lime Stackfolk scarf
    c.strokeStyle = '#62e23b'
    c.lineWidth = 5
    c.beginPath()
    c.moveTo(x - 13, ty - 14)
    c.quadraticCurveTo(x, ty - 10, x + 13, ty - 14)
    c.stroke()
    c.lineWidth = 4
    c.beginPath()
    c.moveTo(x + 8, ty - 12)
    c.lineTo(x + 11, ty + 2)
    c.stroke()
  }
  if (parts >= 3) {
    const hy = groundY - 84
    drawSnowball(c, x + sway * 0.5, hy, 13.5)
    // Coal eyes
    disk(c, x - 4.5 + sway * 0.5, hy - 3, 1.8, '#09090b')
    disk(c, x + 4.5 + sway * 0.5, hy - 3, 1.8, '#09090b')
    // Carrot nose
    c.fillStyle = '#fb923c'
    c.beginPath()
    c.moveTo(x + sway * 0.5, hy)
    c.lineTo(x + 12 + sway * 0.5, hy + 2.2)
    c.lineTo(x + sway * 0.5, hy + 4)
    c.closePath()
    c.fill()
    // Sleek dark top hat
    c.fillStyle = '#18181b'
    c.beginPath()
    c.roundRect(x - 15 + sway * 0.5, hy - 14, 30, 4, 2)
    c.roundRect(x - 9.5 + sway * 0.5, hy - 29, 19, 16, 3)
    c.fill()
    c.fillStyle = '#62e23b'
    c.fillRect(x - 9.5 + sway * 0.5, hy - 17, 19, 3)
  }
}

/**
 * Interactive winter layer:
 * 1) FrostPrompt ice ridge & crystals on top of the floating feed canvas.
 * 2) Light ambient snowfall across the whole viewport.
 * 3) Grab snow off the ridge (or the floating snow mound), roll to grow,
 *    flick to throw it across sidebar menu items, or stack 3 to build a snowman!
 */
export default function WinterFrost({ active }) {
  const ridgeRef = useRef(null)
  const skyRef = useRef(null)
  const grabRef = useRef(null)

  useEffect(() => {
    if (!active) return
    const ridge = ridgeRef.current
    const sky = skyRef.current
    if (!ridge || !sky) return
    const rCtx = ridge.getContext('2d')
    const sCtx = sky.getContext('2d')
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let raf = 0
    let pointerX = 310
    let pulse = 0
    let last = performance.now()
    let elapsed = 0

    // Full-page light snowfall particles
    const flakes = Array.from({ length: 72 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 0.9 + Math.random() * 1.9,
      vy: 16 + Math.random() * 28,
      drift: Math.random() * Math.PI * 2,
      alpha: 0.25 + Math.random() * 0.45,
    }))

    // Interactive snowball & snowman state
    let held = null // { x, y, r, lastX, lastY, vx, vy }
    const flying = [] // thrown snowballs
    const puffs = [] // snow burst particles
    let snowmanParts = 0 // 0..3
    const snowmanPos = () => ({ x: Math.max(120, window.innerWidth - 78), y: window.innerHeight - 18 })

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const rect = ridge.parentElement?.getBoundingClientRect()
      const w = Math.max(280, Math.round(rect?.width || 620))
      ridge.width = w * dpr
      ridge.height = 160 * dpr
      ridge.style.width = `${w}px`
      ridge.style.height = '160px'
      rCtx.setTransform(dpr, 0, 0, dpr, 0, 0)

      sky.width = window.innerWidth * dpr
      sky.height = window.innerHeight * dpr
      sky.style.width = `${window.innerWidth}px`
      sky.style.height = `${window.innerHeight}px`
      sCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    const burst = (x, y, count = 14) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2
        const spd = 45 + Math.random() * 140
        puffs.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 40, r: 1.5 + Math.random() * 3, life: 0.55 + Math.random() * 0.4 })
      }
    }

    const hitMenu = (x, y) => {
      const targets = document.querySelectorAll('.cm-nav nav a, .cm-panel, .cm-write')
      for (const el of targets) {
        const b = el.getBoundingClientRect()
        if (x >= b.left && x <= b.right && y >= b.top && y <= b.bottom) {
          el.classList.remove('cm-snow-hit')
          void el.offsetWidth
          el.classList.add('cm-snow-hit')
          setTimeout(() => el.classList.remove('cm-snow-hit'), 520)
          return true
        }
      }
      return false
    }

    const grab = grabRef.current
    const onGrabDown = (e) => {
      e.preventDefault()
      held = { x: e.clientX, y: e.clientY, r: 11, lastX: e.clientX, lastY: e.clientY, vx: 0, vy: 0 }
      pulse = 0.85
    }
    const onMove = (e) => {
      const rect = ridge.getBoundingClientRect()
      pointerX = e.clientX - rect.left
      if (!held) return
      const dx = e.clientX - held.lastX
      const dy = e.clientY - held.lastY
      const dist = Math.hypot(dx, dy)
      held.r = Math.min(27, held.r + dist * 0.045) // roll to grow bigger
      held.vx = dx * 22
      held.vy = dy * 22
      held.lastX = e.clientX
      held.lastY = e.clientY
      held.x = e.clientX
      held.y = e.clientY
    }
    const onUp = () => {
      if (!held) return
      const ball = held
      held = null
      const speed = Math.hypot(ball.vx, ball.vy)
      const sm = snowmanPos()
      const nearCorner = Math.hypot(ball.x - sm.x, ball.y - sm.y) < 130
      if (nearCorner || speed < 180) {
        // Stack toward building the snowman!
        snowmanParts = snowmanParts >= 3 ? 1 : snowmanParts + 1
        burst(sm.x, sm.y - snowmanParts * 26, 12)
      } else {
        // Flick & throw across menu items!
        flying.push({ x: ball.x, y: ball.y, r: ball.r, vx: ball.vx * 1.15, vy: ball.vy * 1.15 - 90 })
      }
    }
    const onDown = () => { pulse = Math.max(pulse, 0.7) }

    grab?.addEventListener('pointerdown', onGrabDown)
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointerdown', onDown, { passive: true })

    const draw = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      elapsed += reduce ? 0 : dt
      pulse = Math.max(0, pulse - dt * 2.2)

      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const rw = ridge.width / dpr
      rCtx.clearRect(0, 0, rw, 160)
      rCtx.save()
      rCtx.translate(0, 108)
      paintFrost(rCtx, rw, elapsed, mulberry32(2026), pointerX, pulse)
      rCtx.restore()

      // Full-page snowfall + snowballs + snowman
      const sw = window.innerWidth
      const sh = window.innerHeight
      sCtx.clearRect(0, 0, sw, sh)
      const wind = ((pointerX - rw / 2) / Math.max(300, sw)) * 18
      for (const f of flakes) {
        if (!reduce) {
          f.y += f.vy * dt
          f.x += (Math.sin(elapsed * 0.9 + f.drift) * 14 + wind) * dt
          if (f.y > sh + 8) { f.y = -8; f.x = Math.random() * sw }
          if (f.x < -8) f.x = sw + 8
          if (f.x > sw + 8) f.x = -8
        }
        sCtx.globalAlpha = f.alpha
        disk(sCtx, f.x, f.y, f.r, '#e7f4ff')
      }
      sCtx.globalAlpha = 1

      // Draw stacked snowman (desktop only so mobile UI stays uncluttered)
      if (snowmanParts > 0 && sw >= 821) {
        const sm = snowmanPos()
        drawSnowman(sCtx, sm.x, sm.y, snowmanParts, elapsed)
      }

      // Draw thrown snowballs with gravity + menu impact wobble
      for (let i = flying.length - 1; i >= 0; i--) {
        const b = flying[i]
        b.vy += 620 * dt
        b.x += b.vx * dt
        b.y += b.vy * dt
        drawSnowball(sCtx, b.x, b.y, b.r)
        if (hitMenu(b.x, b.y) || b.y > sh + 40 || b.x < -60 || b.x > sw + 60) {
          burst(b.x, Math.min(b.y, sh - 10), 18)
          flying.splice(i, 1)
        }
      }

      // Draw currently rolled snowball
      if (held) {
        drawSnowball(sCtx, held.x, held.y, held.r)
      }

      // Snow burst puffs
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i]
        p.vy += 260 * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.life -= dt
        if (p.life <= 0) { puffs.splice(i, 1); continue }
        sCtx.globalAlpha = Math.max(0, p.life)
        disk(sCtx, p.x, p.y, p.r, '#ffffff')
      }
      sCtx.globalAlpha = 1

      if (!reduce) raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(raf)
      grab?.removeEventListener('pointerdown', onGrabDown)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointerdown', onDown)
    }
  }, [active])

  if (!active) return null
  return (
    <>
      <canvas ref={skyRef} className="cm-snowsky" aria-hidden="true" />
      <canvas ref={ridgeRef} className="cm-frost" aria-hidden="true" />
      <div
        ref={grabRef}
        className="cm-frost-grab"
        title="Drag to roll a snowball · flick at the menu to throw · drop in bottom-right to build a snowman"
        aria-hidden="true"
      />
    </>
  )
}
