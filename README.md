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

Events and sign-ups live in a Postgres database. The team manages them at `/admin`:

* **Events**: add, edit, hide or feature an event. People register on this site, on another site such as Luma, or not at all.
* **Registrations**: search, approve or reject, check people in at the door, download a CSV.
* **Newsletter**: everyone who signed up on the home page.

| Path | What it holds |
|---|---|
| `api/index.js` | The function Vercel runs for every `/api` request |
| `server/app.js` | All API routes |
| `server/db.js` | Tables, first-time setup and the database connection |
| `src/admin/` | The dashboard |
| `src/pages/EventPage.jsx` | `/events/<name>`, with the registration form |

### Settings

| Variable | Needed | Meaning |
|---|---|---|
| `ADMIN_PASSWORD` | Yes | Password for `/admin`, at least 12 characters. Changing it signs everyone out. |
| `DATABASE_URL` | On Vercel | Postgres connection string. Tables are created on the first request. |

On your computer, put them in `.env.local` (never committed). Without `DATABASE_URL`, a local database is kept in `server/data/pg`; delete that folder to start fresh.

### Going live on Vercel

1. In the Vercel project open **Storage**, create a **Neon** Postgres database in the Singapore region and connect it. This adds `DATABASE_URL`.
2. In **Settings → Environment Variables** add `ADMIN_PASSWORD`.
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
