# Stackfolk · ZeroHack

> **Where bold ideas turn into working solutions.**  
> A high-performance, immersive web platform for **ZeroHack**, an 8-hour sprint organized by **StackFolk** uniting 200+ aspiring developers, innovators, and problem-solvers across 5 forward-looking tracks.

---

## ⚡ Event Overview

* **Format**: 8-Hour High-Intensity Build Sprint (09:00 to 17:00)
* **Builders**: 200+ Aspiring Developers, Innovators & Problem-Solvers
* **Core Motto**: *Ideas · Code · Impact*
* **5 Core Tracks**:
  1. **AI Agents**: Autonomous workflows, agent swarms, tool-calling systems, and intelligent assistants.
  2. **Web3**: Smart contracts, decentralized protocols, ERC-4337 smart wallets, and onchain autonomy.
  3. **IoT**: Connected hardware, embedded sensors, real-time edge computing, and device telemetry.
  4. **Cybersecurity**: Threat intelligence, vulnerability mitigation, secure enclaves, and verification loops.
  5. **Open Innovation**: Interdisciplinary solutions, novel architectures, and breakthrough prototypes.

---

## 🚀 Key Website Features

* **Cutting-mat hero with an idea box**:
  * Type what you would build, pick a track and press Enter: the application form opens with both filled in.
  * Hand-drawn desk objects drift with the pointer (transforms only, paused off screen).
* **Smooth, scroll-driven motion**:
  * Lenis smooth scroll feeding one shared scroll bus: parallax, a manifesto that lights up word by word, a live "now" marker on the 8-hour timeline and a velocity-reactive ticker.
  * Respects `prefers-reduced-motion` (Lenis and parallax switch off).
* **Event ticket and track index**: a tear-off ticket that links to event registration and a five-track list with mesh-gradient swatches that opens the form on the chosen track.
* **Partners**: ZeroCarbon, Countersign and Keel confirmed, with open slots for what comes next.
* **Past sponsors and past events**: three logo rails and a photo grid from earlier Stackfolk events.
* **Works on every screen**: tested from 320px phones to 2560px displays with no sideways scroll.

---

## 🛠️ Tech Stack

| Category | Technology |
|---|---|
| **Framework** | [React 18](https://react.dev/) |
| **Build Tool** | [Vite](https://vitejs.dev/) |
| **Motion** | [Lenis](https://lenis.darkroom.engineering/) smooth scroll, a small scroll-driven engine in `src/lib/motion.js`, CSS transitions |
| **Brand icons** | [Simple Icons](https://simpleicons.org/) |
| **Stickers** | [Trazo](https://trazo.akoder.xyz/) hand-drawn SVG stickers |
| **Icons** | [Lucide React](https://lucide.dev/) |
| **Styling** | Vanilla CSS, design tokens in `src/styles/index.css` |
| **Typography** | Bricolage Grotesque, Geist, Geist Mono |

---

## 📁 Project Structure

```text
stackfolk-site/
├── public/
│   ├── events/               # High-res past event photographs
│   ├── partners/             # Confirmed partner logos
│   ├── sponsors/
│   │   └── hd/               # Official HD vector SVGs and PNG partner assets
│   ├── logo.png              # Official Stackfolk logo & favicon
│   └── robots.txt
├── src/
│   ├── components/
│   │   ├── ApplyModal.jsx    # Application form (prefilled from the hero)
│   │   ├── CountUp.jsx       # Stats that count up on view
│   │   ├── Footer.jsx        # Links and wordmark
│   │   ├── Marquee.jsx       # Scroll-velocity ticker
│   │   └── Navbar.jsx        # Nav with active section and progress line
│   ├── hooks/
│   │   └── useReveal.js      # Reveal-on-scroll and off-screen animation pausing
│   ├── lib/
│   │   ├── scroll.js         # Lenis setup and the shared scroll bus
│   │   └── motion.js         # Parallax and scroll-progress engine
│   ├── sections/
│   │   ├── Hero.jsx          # Cutting-mat hero with the idea box
│   │   ├── Manifesto.jsx     # Words that light up as you scroll
│   │   ├── EventTicket.jsx   # The Zero-Hack ticket
│   │   ├── WhyStackfolk.jsx  # Values and builder stats
│   │   ├── Program.jsx       # 8-hour timeline
│   │   ├── ZeroHack.jsx      # Track index
│   │   ├── Sponsors.jsx      # Partners
│   │   ├── PastEvents.jsx    # Past events photo grid
│   │   ├── PastSponsors.jsx  # Three logo rails
│   │   ├── Community.jsx     # Newsletter sign-up
│   │   └── FAQ.jsx           # Accordion FAQ
│   ├── styles/
│   │   └── index.css         # Global design tokens, themes & typography
│   ├── App.jsx               # Application root
│   └── main.jsx              # DOM entry point
├── index.html                # Semantic HTML5 entry with metadata
├── package.json              # Dependencies and scripts
└── vite.config.js            # Vite configuration
```

---

## 💻 Getting Started

### Prerequisites

* **Node.js**: `v20.12` or higher
* **[Go](https://go.dev/dl/)**: `1.21` or higher (it downloads the exact version in `go.mod`)
* **npm** or **yarn** / **pnpm**

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/Mythicus22/zero-hack.git
   cd zero-hack/stackfolk-site
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Launch development server:
   ```bash
   npm run dev
   ```
   Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## Events, registrations and the dashboard

Events and sign-ups live in MongoDB, behind an API written in Go. The team manages them at `/admin`:

* **Home**: people waiting for approval, coming events and the latest registrations.
* **Events**: add, edit, hide or feature an event. People register on this site, on another site such as Luma, or not at all.
* **Registrations**: search, approve or reject (also many at once), add someone by hand, check people in at the door, download a CSV.
* **Members**: reported posts, which events someone attended, blocking someone, and a new password for a member who forgot theirs.
* **Communities**: approve, reject or pause the communities that members register.
* **Newsletter**: everyone who signed up on the home page.
* **Site**: partners, sponsor logos, event photos, services, Zero-Hack questions, job posts, contact email and social links. A part that was never saved shows the built-in version from `src/data/`.

| Path | What it holds |
|---|---|
| `api/index.go` | The function Vercel runs for every `/api` request |
| `backend/api/server.go` | All API routes |
| `backend/api/content.go` | What can be edited under **Site**, and the checks on it |
| `backend/api/db.go` | The database connection and first-time setup |
| `backend/main.go` | The same API as a server of its own, used on your computer |
| `backend/api/members.go` | Member accounts, profiles and their own registrations |
| `backend/api/career.go` | Study, work and badges on profiles |
| `backend/api/community.go` | Posts, replies, likes, follows, notifications and reports |
| `backend/api/communities.go` | Registered communities, the events they host and their check-in |
| `backend/api/places.go`, `cities.json` | Countries, cities and time zones, also used by the site |
| `src/community/` | The feed, profiles, sign-in and the member's dashboard |
| `src/admin/` | The dashboard (the forms under **Site** are listed in `sections.js`) |
| `src/pages/EventPage.jsx` | `/events/<name>`, with the registration form |

### Community and member accounts

Anyone can read the feed at `/feed`. Members (`/join`, `/login`) can post, reply, like, follow and report. Posts can have one photo, `#tags`, `@mentions`, links and code between three backticks. `/explore` searches people and posts. Photos are shrunk to 350 KB at most and stored in MongoDB.

Every day with a post or a reply counts towards a streak, in Indian time. The yearly calendar and badges are on the profile and at `/me/streak`; the rules are in `backend/api/streak.go`.

### Vouchers, coins and the shop

- **Vouchers:** in `/admin` under Rewards, choose an event and add what its sponsors give: one code for everyone, or a list with a different code for each person.
- **QR code:** on the same page, release the QR code and show it full screen at the venue. It changes every minute, each one works for 15 minutes, and it closes by itself after 12 hours. Scanning it checks a member in and gives them the coins and vouchers. They need a confirmed registration. If the event has an online round, they also have to be marked as selected under Registrations.
- **Coins and rank:** each event has its own number of coins (100 unless you change it). The rank at `/rank` counts all coins ever earned, so spending does not lower it. Events that members host give no coins.
- **Shop:** add products and follow orders under Rewards, "Shop and orders". Members buy at `/shop`. Cancelling an order returns the coins.
- **Badges:** the shop starts with nine badges: three for students, three for working professionals and three for communities. Change, hide or delete them there, or add new ones. A badge goes straight on the profile and, if the member wants, next to their name. Members say themselves which group they are in, so a badge is decoration and not proof. Whoever runs an approved community can get the community badges too.
- **Projects:** members add what they built to each event in their dashboard. It shows on their profile if they made their events public.

The rules are in `backend/api/rewards.go` and `backend/api/shop.go`.

Signing up has two steps: the account, and what someone does (their school and course, their company and job, or their community). That fills the first line of the profile, which also has a cover, a headline, experience, education, skills and badges. The rules are in `backend/api/career.go`.

At `/me` members find their registrations with entry codes, their profile and their account settings. Registering while signed in adds the event there. One made earlier is added with its code and email.

### Builders near you and messages

`/builders` counts the members in a country or city. Only signed-in members see who they are and can follow or message them. Members are listed only after they add their city themselves, there or in their profile, and can remove it at any time. Two members who follow each other are shown as friends.

The numbers on a profile open `/u/<username>/followers` and `/u/<username>/following`, for signed-in members. The page also shows how many members are online: those with a community page open in the last two and a half minutes. It is only a number, without names.

`/messages` is for private conversations between two members. Someone the other person does not follow can send one message, without a photo, then has to wait for an answer or a follow. Open pages look for new messages every few seconds; there are no emails or push notifications. Each person picks a pattern for the background on their own screen.

- **Photos:** the browser shrinks them to 240 KB at most. They are stored in MongoDB, up to 60 per person and day, and only the two people in the conversation can open them.
- **Calls:** voice and video, once both have written. They ring for 45 seconds, and only while the other person has a community page open. Sound and picture go straight between the two browsers, so each side can learn the other's network address. The browsers ask a Google server (STUN) for their own address first. Some networks, often mobile ones, allow no direct connection; for those, add a TURN server under Settings.

- **Block:** neither person can message or follow the other, and they no longer see each other in the list of builders. The blocked person is not told.
- **Report:** sends the team a copy of the last 20 messages, with their photos, shown in `/admin` under Community. The dashboard shows no other private messages, but they are not encrypted: anyone with access to the database can read them.

Deleting an account also deletes its conversations and photos. The rules are in `backend/api/messages.go` and `backend/api/calls.go`.

### Events by city

`/nearby` groups events by city, with other countries and online events in their own tabs. The country is guessed from the visitor's network (a header that Vercel adds) or the clock of their device, and they can change it. **Use my location** turns the device's position into a city inside the browser; the position is never sent to the server.

Every event has a country and city, or is marked as online. Its times are entered and shown in the time of that city, and visitors elsewhere also see their own time. To add a city or country, edit `backend/api/cities.json`.

An event counts as attended when someone is checked in with their entry code. Members see their history at `/me` and can choose to show it on their profile. Registrations on other sites, such as Luma, cannot be tracked.

### Communities by members

A member registers a community at `/communities/new`. After the team approves it under **Communities**, it has a page at `/c/<name>` that people can join. Its owner can publish events there, see who registered, approve people, check them in and download a CSV, for their own events only. These events show at `/nearby` and on the community's page, not in the main list at `/events`.

Each community also has channels at `/c/<name>/<channel>`, for everyone who joined. It starts with announcements (only the owner writes there), general, projects and help; the owner can have up to 12. The owner can delete any message, and members can report one to the team. Members of a community see who else has a page open. The rules are in `backend/api/rooms.go`.

Pausing a community hides its page, channels and events, and so does blocking its owner. A new name has to be approved again.

The site cannot send email yet, so addresses are not verified and there is no automatic password reset. For that reason a matching email alone never shows someone a registration.

### Settings

| Variable | Needed | Meaning |
|---|---|---|
| `ADMIN_PASSWORD` | Yes | Password for `/admin`, at least 12 characters. Changing it signs everyone out. |
| `MONGODB_URI` | Yes | MongoDB connection string. The first events and the indexes are added on the first connection. |
| `GOOGLE_CLIENT_ID` | No | Turns on "Continue with Google". Without it the button does not show. See below. |
| `TURN_URL`, `TURN_USERNAME`, `TURN_PASSWORD` | No | A TURN server that passes calls on when two browsers cannot reach each other directly. Several addresses can be separated by commas. Every signed-in member's browser receives these, so use a login made only for this. |
| `TRUST_PROXY` | No | Set to `1` when running `backend/` behind your own proxy that adds the visitor's address to the end of `X-Forwarded-For`. Without it all visitors share one sign-up limit. Not needed on Vercel. |

On your computer, put them in `.env.local` (never committed):

```bash
ADMIN_PASSWORD=at-least-12-characters
MONGODB_URI=mongodb+srv://user:password@cluster.mongodb.net/stackfolk
```

The database name is the part after the last `/`; without one it is `stackfolk`. Sign-ups use transactions, so MongoDB has to be a replica set. Atlas always is, also on the free plan.

Tests: `go test ./...`

### Signing in with Google

1. In [Google Cloud Console](https://console.cloud.google.com/), make a project and fill in **Google Auth Platform → Branding**. Under **Audience** choose External, and publish the app so that everyone can use it.
2. Under **Clients**, create a client of the type **Web application**. As **Authorized JavaScript origins** add `http://localhost`, `http://localhost:5173` and every address of the live site, with and without `www`. No redirect address is needed.
3. Put the client ID in `GOOGLE_CLIENT_ID`, in `.env.local` and in Vercel. It is not a secret, and the client secret is not used.

Someone new still chooses a username and says what they do. If an account with the same email already exists, its password is asked once to connect the two, because addresses are not verified at sign-up. The rules are in `backend/api/google.go`.

From Google we get the name, the email address and the profile photo, nothing else. The photo is copied only if the person leaves that box ticked. What someone is into is asked on the form and used for "People for you" (`backend/api/interests.go`).

### Going live on Vercel

1. In MongoDB Atlas, create a cluster in Mumbai (the Vercel region in `vercel.json`) and a database user. Under **Network Access** allow `0.0.0.0/0`, because Vercel has no fixed addresses.
2. In Vercel, **Settings → Environment Variables**, add `MONGODB_URI` and `ADMIN_PASSWORD`.
3. Redeploy, then open `/admin`.

---

## 📦 Available Scripts

* `npm run dev`: Starts the site and the API together.
* `npm run build`: Bundles production assets into `dist/` with tree-shaking and minification.
* `npm run preview`: Locally previews the production build.
* `npm run lint`: Runs ESLint across all source files.

---

## ⚡ Performance Highlights

* **Asset Optimization**: Converted frame animation sequences to WebP, saving >75% bandwidth over raw PNGs while preserving transparent alpha channels.
* **GPU Acceleration**: Utilizes CSS hardware-accelerated transforms (`translate3d`, `will-change`) for 60+ FPS continuous ticker scrolling.
* **Zero Layout Shift (CLS)**: Explicit dimensions and aspect ratios across all gallery items and hoarding canvases.

---

## 👥 Community & Organizers

Organized with ❤️ by **Stackfolk**.  
* Website: [stackfolk.com](https://stackfolk.com)  
* Inquiries: [contact@stackfolk.org](mailto:contact@stackfolk.org)
