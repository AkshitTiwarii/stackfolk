# Changelog

All notable changes to Stackfolk are documented in this file.

## [v0.2.0] - 2026-12-30

Major community platform, Discord-style servers, rich messaging, builder proof-of-work, unbiased ranking engine, mobile polish, and SEO release.

### 1. Builder Network & Proof-of-Work Features
- **Dynamic Composer Templates** (`src/community/Composer.jsx`, `backend/api/builder_features.go`, `backend/api/squads.go`):
  - **Shipped:** structured inputs for live demo URL, GitHub PR/commit/repo/npm URL auto-verification (`GET /api/ship-proof`), tech stack tagger, and optional **Build Log** project attachment.
  - **Looking for team:** role chips (`Flutter`, `Backend`, `Design`, etc.), timeline, event hub scoping, and 1-click **Request to Join** (`POST /api/posts/:id/apply-team`) sending a builder card via DM.
  - **Question:** XP bounty selector (`25` / `50` / `100` XP), `Pair for 15m` toggle, and author **Mark as Solved** (`POST /api/posts/:id/solve`) pinning accepted answers and awarding the verified **Debugger** badge.
- **Live Build Logs & Dedicated Event Hubs:**
  - `/log/:handle/:slug` vertical project timeline (`ProjectLog.jsx`, `GET /api/projects/:handle`).
  - `/hub/:slug` scoped hackathon workspace (`EventHub.jsx`, `GET /api/events/:slug/hub`) with countdown badges, rules, prizes, tracks, timeline, feed, and team board (curated for `AppStorm`, 1–7 Jan 2027).
- **Rich Developer Embeds & X-Style Link Previews** (`PostText.jsx`, `backend/api/link_preview.go`):
  - Syntax-highlighted before/after code diffs (`diff`), terminal output blocks (`terminal`), and inline embeds for Figma, Loom, and GitHub Gists.
  - Server-side OpenGraph unfurling (`GET /api/link-preview`) persisted on posts (`post.preview`) plus live link preview cards inside the composer.
- **Builder Hover Cards & Full GitHub Streak Sync** (`BuilderHoverCard.jsx`, `Streak.jsx`, `backend/api/streak.go`):
  - Scannable hover cards (`GET /api/members/:handle/card`) showing top stack tags, active project, streak, and quick follow/message actions.
  - Full 365-day GitHub contribution calendar sync parsing `github.com/users/{username}/contributions` with automatic background refresh when stale.

### 2. Tagging, Mentions (`@stackfolk`), Collaborators & Post Tags
- **Official `@stackfolk` Account** (`backend/api/ranker.go`, `backend/api/community.go`, `backend/api/builder_features.go`):
  - Resolves `/u/stackfolk`, hover cards, and mentions/collaborators to a verified official Stackfolk badge/card even without a matching DB record.
  - Inline `@stackfolk` mentions highlight with a verified badge (`BadgeCheck`).
- **Live `@mention` Autocomplete** (`src/community/MentionBox.jsx`, `GET /api/suggest/mentions`):
  - Keyboard-navigable (`↑` / `↓` / `Enter` / `Tab` / `Esc`) frosted-glass dropdown inside the **post composer**, **replies**, **DMs**, and **server channels**.
- **Post Tags, Collaborators & People Tagging** (`Composer.jsx`, `PostCard.jsx`, `Pages.jsx`):
  - Explicit `#` **post tags** (up to 8, merged with inline hashtags and deduped on cards).
  - **Collaborators / co-authors** (up to 5, shown as `with @handle`, indexed on collaborator profiles, notified with `collab`).
  - X-style **Tag people** (up to 8, shown beneath posts as `Tagged @handle`, notified with `tag`).

### 3. Multi-Stage Unbiased "For You" Ranking Algorithm
- **Schema `v15`** (`backend/api/db.go`, `backend/api/ranker.go`):
  - New `interactions` (60-day TTL) and `user_signals` collections powering behavioral personalization without filter bubbles.
  - Server-side automatic signals on `like` (+3.0), `reply` (+4.5), and `report` (-10.0), plus `POST /api/feed/signal` (`open`, `tag_click`, `not_interested`, `less_topic`).
- **Pipeline Stages:**
  1. **Multi-source candidate generation:** blends fresh global posts (80), in-network following (40), topic-affinity out-of-network (40), and `shipped` proof-of-work discovery (25).
  2. **7-day exponentially decayed affinity vectors:** tracks `tags`, `stack`, `kind`, `authors`, and `eventSlug` with `tanh` saturation bounds and soft priors from profile interests/stack.
  3. **Follower-normalized scoring & fairness:** divides engagement by `log10(followers + 10)` so small creators compete on merit per reach; symmetric cold-start discovery lift for new/small builders (`<= 20` followers, `< 14d` account, or `<= 5` posts); zero hardcoded VIP or handle boosts.
  4. **Anti-gaming penalties:** penalizes hashtag stuffing (`> 5`), excessive `@mentions` (`> 5`), ALL-CAPS shouting, low-entropy repetition, and near-duplicate prefix flooding.
  5. **Content-aware recency decay & deterministic 2h rotation jitter:** tailored half-lives (`shipped` 60h, solved `question` 54h, `team` 42h, unanswered `question` 36h, general 22h).
  6. **Diversity re-ranking (MMR):** caps consecutive same-author and same `(kind, primaryTag)` runs and reserves **every 6th slot** for unbiased out-of-network discovery. Supports cursor pagination (`fy_<offset>`).
- **User Feed Controls:** added **Not interested** (immediate hide + negative signal) and **Less `#tag`** (30-day topic mute) in the post menu (`PostCard.jsx`).

### 4. Discord-Style Servers, Rich Messaging & Voice
- **Emoji, Stickers & GIF Picker** (`src/community/chatMedia.js`, `src/community/ChatParts.jsx`, `backend/api/chat_media.go`):
  - Unified frosted-glass picker shared across DMs and server channels with gliding tab indicator and search:
    - **Emoji:** 5 categorized sets, keyword search, and persisted Recent row (`stackfolk-recent-emoji`).
    - **Stickers:** 12 bespoke builder stickers sent in 1 click.
    - **GIFs:** 8 built-in animated reaction cards (works with zero API key), safe allowlisted Giphy/Tenor HTTPS URL paste, and optional server proxy (`GET /api/media/gifs`) when `GIPHY_API_KEY` or `TENOR_API_KEY` is configured.
  - Expanded room reaction allowlist from 8 to **64 unique emojis** (`backend/api/discussion.go`) with quick-react bar + searchable `+` picker (`ReactionPicker`).
- **Individual DM Replies & Notifications** (`Messages.jsx`, `Community.jsx`):
  - Reply button, desktop double-click, and mobile swipe-right (`48px`, haptic pulse) to quote individual messages, with clickable quote jump + flash highlight and in-chat search.
  - Clean inbox quote previews (`stripQuote`), faster polling (`4s` chat / `10s` inbox / `15s` global + `visibilitychange`), actionable `sonner` toasts (`Reply` / `View`), tab-title unread counter, and opt-in browser desktop alerts (`stackfolk-dm-alerts`).
- **Live Dynamicness & Servers Front-and-Center** (`Rooms.jsx`, `VoiceChannel.jsx`, `Community.jsx`, `Hub.jsx`, `backend/api/live.go`):
  - In-memory `typingHub` (zero MongoDB writes) with SSE `event: typing` push and animated 3-dot `TypingBar` across both server channels and DMs.
  - Web Audio API (`AudioContext` + `AnalyserNode`) real-time RMS speaking detection in `VoiceChannel.jsx` with glowing lime `.is-speaking` rings and 3-bar level meters.
  - Collapsible channel categories (`Information`, `Text`, `Voice`, or custom host categories) in `Rooms.jsx` and `ChannelForm`.
  - Smooth `motion/react` message/reaction springs and animated thread drawer slides.
  - Unhid `Communities` on mobile bottom bar and added a desktop quick **Servers strip** (`.cm-srvstrip`) linking straight to `/c/<slug>/general`.

### 5. UI Polish, Performance, Winter Frost, Mobile & SEO
- **Monochrome macOS Glassmorphism System** (`Community.css`, `Dialog.jsx`, `Select.jsx`, `RollingNumber.jsx`):
  - `#09090B` shell, `#101012` floating canvas, `#141417` cards, tight `8px`–`16px` radii, layered `backdrop-filter` glass strictly on floating surfaces, top-edge specular highlights, single `#62e23b` lime micro-accent, custom `Select` dropdowns, glass `DialogHost` confirmations, and `sonner` toasts.
- **Persistent Sessions & Backend Speed** (`useSession.js`, `api.js`, `server.go`):
  - Persistent local session (`stackfolk-session` + sliding 30-day `SameSite=Lax` cookie), gzip response compression, `Server-Timing` headers, TTL caches, `imageBodyLimit` (`2.2 MB`) fix for `/api/me/cover` and `/api/me/avatar`, and humanized API error copy.
- **Preloader, Homepage Fix & Interactive Winter Frost** (`App.jsx`, `HomePage.css`, `WinterFrost.jsx`):
  - Fast blinking Stackfolk `S` preloader, 3-column homepage header grid fixing nav/search overlap, and toggleable `WinterFrost` (`FrostPrompt` canvas + full-page light snowfall + snowball rolling/flick-to-throw/3-part snowman on desktop).
- **Full Mobile View** (`Community.css`, `HomePage.css`, `WinterFrost.jsx`):
  - Frosted safe-area bottom nav bar with badges (icon-only tightening `<= 520px`), full-height active chat (`cm--in-chat`), `16px` anti-zoom inputs, scrollable feed tabs, wrapped composer toolbar, disabled hovercards/frost ridge/snowman on narrow screens, and frosted mobile homepage menu.
- **SEO & Sitemap** (`src/data/seo.js`, `src/lib/seo.js`, `scripts/prerender.js`, `public/robots.txt`, `index.html`):
  - Metadata for 14 prerendered routes (adding `/feed`, `/nearby`, `/builders`, `/communities`, `/hub/appstorm`, `/shop`, `/rank`), dynamic `og:image` / `twitter:image` / `robots` (`noindex` on private routes), `Event` JSON-LD on `/hub/appstorm`, enhanced `sitemap.xml` (`lastmod`, `changefreq`, `priority`), and `robots.txt` disallows.

### Notes for Reviewers & Deployment
- **Restart dev server:** run `npm run dev` so the Go API picks up schema `v15` and the new routes (`/api/suggest/mentions`, `/api/feed/signal`, `/api/media/gifs`, `/api/*/typing`).
- **Optional GIF search keys:** add `GIPHY_API_KEY` or `TENOR_API_KEY` to `.env.local` (or Vercel env vars) to enable live external GIF search; built-in animated reaction cards work out of the box with no key.
- **Public/landing design preserved:** landing pages and marketing voice remain intact; existing friend commits in `src/community/*` were preserved and refactored cleanly.
