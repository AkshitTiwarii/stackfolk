/* eslint-disable react/prop-types */
import {
  siAirbnb, siAnthropic, siAsana, siCloudflare, siCoinbase, siDatabricks, siDatadog, siDiscord,
  siDropbox, siDuolingo, siElastic, siFigma, siGitlab, siGrafana, siInstacart, siLinear, siLyft,
  siMongodb, siNotion, siOkta, siPalantir, siPinterest, siPosthog, siReddit, siRobinhood, siStripe,
  siSupabase, siVercel,
} from 'simple-icons'
import './CompanyLogo.css'

const LOGOS = {
  airbnb: siAirbnb, anthropic: siAnthropic, asana: siAsana, cloudflare: siCloudflare, coinbase: siCoinbase,
  databricks: siDatabricks, datadog: siDatadog, discord: siDiscord, dropbox: siDropbox, duolingo: siDuolingo,
  elastic: siElastic, figma: siFigma, gitlab: siGitlab, grafana: siGrafana, instacart: siInstacart,
  linear: siLinear, lyft: siLyft, mongodb: siMongodb, notion: siNotion, okta: siOkta, palantir: siPalantir,
  pinterest: siPinterest, posthog: siPosthog, reddit: siReddit, robinhood: siRobinhood, stripe: siStripe,
  supabase: siSupabase, vercel: siVercel,
}

// Very light brand colours (e.g. Robinhood's neon) vanish on a white tile, so draw those in ink.
function inkFor(hex) {
  const n = parseInt(hex, 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
  return lum > 0.72 ? '#141415' : `#${hex}`
}

const MONO_TINTS = ['#2f8a16', '#5865f2', '#e2552d', '#0b7a75', '#9b3dd6', '#c0841a']

export default function CompanyLogo({ id, name, size = 44 }) {
  const icon = LOGOS[id]
  const style = { '--logo-size': `${size}px` }

  if (!icon) {
    const tint = MONO_TINTS[[...id].reduce((s, ch) => s + ch.charCodeAt(0), 0) % MONO_TINTS.length]
    return (
      <span className="co-logo co-logo--mono" style={{ ...style, '--tint': tint }} aria-hidden="true">
        {name.replace(/[^A-Za-z0-9]/g, '').slice(0, 2)}
      </span>
    )
  }

  return (
    <span className="co-logo" style={style} aria-hidden="true">
      <svg viewBox="0 0 24 24" fill={inkFor(icon.hex)}>
        <path d={icon.path} />
      </svg>
    </span>
  )
}
