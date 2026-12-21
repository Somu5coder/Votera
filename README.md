# Votera

![Votera Civic Hall Banner](src/assets/images/hero_civic_hall_1797615351134.jpg)

**Votera** is a full-stack, animated online voting system built for clear ballots, verified voter eligibility, real-time tally visualizations, and straightforward election management.

Every voter completes a two-step sign-in—Google authentication followed by proof of citizenship—before casting one verified ballot per election and receiving a private receipt hash they can verify anytime.

---

## Screenshots

### Ballots & Candidate Selection (Light Theme)
Search elections, filter by status (`All`, `Open`, `Closed`, `Voted`), inspect candidate manifestos, and submit your selection from the floating ballot dock.

![Votera Ballots View — Light Theme](docs/screenshots/ballots-light.svg)

### Two-Step Sign-In & Proof of Citizenship
After signing in with Google, voters submit their legal name, country of citizenship, document type (`National ID`, `Passport`, `Voter ID`, or `Driver's License`), document number, proof file upload, and attestation to unlock voting access.

![Votera Sign-In and Proof of Citizenship](docs/screenshots/login-citizenship.svg)

### Live Results & Receipt Verification (Dark Theme)
Track live tallies with an animated donut share chart, switch between **Bars** and **Cards** views, enable auto-refresh, and verify any ballot receipt (`VT-XXXXXX-XXXXXX-XXXXXX`) without exposing voter identity.

![Votera Live Results Dashboard — Dark Theme](docs/screenshots/results-dark.svg)

### Election Management (Dark Theme)
Create new elections with 2–8 custom ballot choices and accent colors, open or close voting on elections you own, and delete elections with confirmation.

![Votera Election Management Workspace — Dark Theme](docs/screenshots/manage-dark.svg)

> *Note: UI previews above use illustrative sample vote counts for the seeded elections.*

---

## Key Features

- **Two-Step Voter Verification**: Google Sign-In via Firebase Auth followed by a mandatory proof-of-citizenship submission before casting any ballot.
- **Interactive Ballot Booth**: Searchable and filterable election directory, candidate selection cards with expandable manifestos, selection ring feedback, floating ballot dock, and a two-stage ballot-drop confirmation modal.
- **Live Tally Visualizations**: Real-time vote counts fetched from PostgreSQL with an animated SVG donut share chart, ranked progress bars with a subtle shimmer on the leader, **Bars / Cards** view toggle, and optional auto-refresh.
- **Election Management**: Create elections with custom titles, categories, descriptions, closing dates, and 2–8 candidates with color accents; toggle `open` / `closed` status or delete owned elections.
- **Verifiable Ballot Receipts**: Every cast ballot generates a unique SHA-256-derived receipt code (`VT-XXXXXX-XXXXXX-XXXXXX`) that anyone can verify publicly without revealing who voted.
- **Dual Theme & Motion**: Full **Light** and **Dark** theme support persisted in `localStorage` (`votera-theme`) with a pre-paint script to avoid flicker, smooth Framer Motion transitions, scroll progress indicator, and `prefers-reduced-motion` support.
- **Automatic Seed Data**: On first load, Votera seeds three sample elections (**Metro Civic Planning Board Chair**, **University Technology Council Representative**, and **Engineering Guild Q1 Priority Vote**) if the database is empty.

---

## Security & Privacy

- **Document Minimization**: Full citizenship document numbers are never stored or returned. The server hashes `country:documentType:normalizedNumber` using SHA-256 with a unique database constraint (preventing one ID from being reused across accounts) and stores only the last 4 characters.
- **Safe File Validation**: Proof uploads allow only `image/jpeg`, `image/png`, `image/webp`, and `application/pdf` (SVG is blocked) up to **1.5 MB** decoded size, with `data:<mime>;base64,` prefix verification and filename sanitization. Only file metadata and a SHA-256 checksum are persisted in PostgreSQL.
- **Server-Side Voting Gate**: Casting a ballot checks `citizenshipStatus === 'verified'` on the server and enforces one vote per user per election via a unique composite index (`votes_election_user_unique`).
- **Private Receipt Lookups**: Public endpoints (`/api/elections`, `/api/receipts/:hash`) never expose voter names, emails, or citizenship details.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Framer Motion, Lucide Icons
- **Backend**: Node.js, Express, `tsx`
- **Database**: PostgreSQL (Cloud SQL) with Drizzle ORM (`drizzle-orm` & `drizzle-kit`)
- **Authentication**: Firebase Auth (Google Sign-In) & Firebase Admin SDK token verification

---

## Project Structure

```text
.
├── docs/
│   └── screenshots/          # README UI preview screenshots
├── src/
│   ├── assets/images/        # Hero banner and candidate portraits
│   ├── components/           # Views, forms, drawers, modals, and animated UI
│   │   ├── AmbientBallotBackdrop.tsx
│   │   ├── AnimatedNumber.tsx
│   │   ├── Avatar.tsx
│   │   ├── BallotCelebrationModal.tsx
│   │   ├── BallotsView.tsx
│   │   ├── CandidateCard.tsx
│   │   ├── CitizenshipProofForm.tsx
│   │   ├── LoginView.tsx
│   │   ├── ManageView.tsx
│   │   ├── Navbar.tsx
│   │   ├── ResultsView.tsx
│   │   ├── SignInModal.tsx
│   │   └── VoterAccessDrawer.tsx
│   ├── db/
│   │   ├── drizzle.config.ts # Drizzle Kit PostgreSQL configuration
│   │   ├── index.ts          # PostgreSQL connection pool & Drizzle client
│   │   ├── schema.ts         # users, elections, candidates, votes tables
│   │   └── voting.ts         # Voting, citizenship proof, receipt & seed logic
│   ├── lib/
│   │   ├── firebase.ts       # Client Firebase Auth setup
│   │   └── firebase-admin.ts # Server-side ID token verification
│   ├── middleware/
│   │   └── auth.ts           # requireAuth & optionalAuth Express middleware
│   ├── App.tsx
│   ├── index.css             # Tailwind v4 + light/dark theme tokens
│   ├── main.tsx
│   └── types.ts
├── firebase-applet-config.json
├── index.html
├── metadata.json
├── package.json
├── server.ts                 # Express API server + Vite dev middleware
└── vite.config.ts
```

---

## Database Schema

| Table | Purpose | Key Constraints |
| :--- | :--- | :--- |
| `users` | Authenticated voters and citizenship verification records | Unique `uid`, unique `document_hash`, stores only `document_last4` and file checksum/metadata |
| `elections` | Election definitions, category, status (`open`/`closed`), closing date | Unique `slug`, owner FK `created_by_user_id` |
| `candidates` | Ballot choices linked to each election with manifesto and accent color | Cascade delete on `election_id` |
| `votes` | Recorded ballot choices and verifiable receipt hashes | Unique `receipt_hash`, unique `(election_id, user_id)` enforcing one vote per election |

---

## API Reference

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/sync` | Required | Syncs the signed-in voter record and returns masked `citizenship` status |
| `POST` | `/api/citizenship/submit` | Required | Validates and stores hashed proof of citizenship (accepts up to `3mb` JSON body) |
| `GET` | `/api/elections` | Optional | Lists elections with live vote tallies (includes viewer's vote status when signed in) |
| `POST` | `/api/elections/:electionId/vote` | Required | Casts one verified ballot (returns `403` if citizenship is not verified) |
| `POST` | `/api/elections` | Required | Creates a new election with 2–8 candidates |
| `PATCH` | `/api/elections/:electionId/status` | Required | Opens or closes an election (owner only) |
| `DELETE` | `/api/elections/:electionId` | Required | Deletes an election (owner only) |
| `GET` | `/api/my-votes` | Required | Returns the signed-in voter's ballot receipt history |
| `GET` | `/api/receipts/:hash` | Public | Verifies a receipt hash (`VT-XXXXXX-XXXXXX-XXXXXX`) without exposing voter identity |

---

## Environment Variables

Configure these variables in your environment (never commit real secrets):

| Variable | Used By | Purpose |
| :--- | :--- | :--- |
| `SQL_HOST` | Server / Drizzle | PostgreSQL host |
| `SQL_USER` | Server / Drizzle | Application database user |
| `SQL_PASSWORD` | Server / Drizzle | Application database password |
| `SQL_DB_NAME` | Server / Drizzle | PostgreSQL database name |
| `SQL_ADMIN_USER` | `drizzle-kit` | Admin user for schema migrations |
| `SQL_ADMIN_PASSWORD` | `drizzle-kit` | Admin password for schema migrations |
| `PORT` | Server | HTTP port (defaults to `3000`) |
| `APP_URL` | Runtime | Hosted application URL |

Firebase client configuration is loaded from `firebase-applet-config.json`.

---

## Getting Started

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Push the PostgreSQL schema**
   ```bash
   npx drizzle-kit push --config=src/db/drizzle.config.ts
   ```

3. **Start the development server**
   ```bash
   npm run dev
   ```
   The Express server and Vite middleware will start on `http://localhost:3000`.

4. **Type-check and build for production**
   ```bash
   npm run lint
   npm run build
   npm start
   ```

---

## Available Scripts

| Command | Action |
| :--- | :--- |
| `npm run dev` | Starts Express + Vite middleware via `tsx server.ts` |
| `npm run lint` | Runs TypeScript type-checking (`tsc --noEmit`) |
| `npm run build` | Builds the client bundle into `dist/` and copies `src/assets/` |
| `npm start` | Runs the production server (`tsx server.ts`) |
| `npm run clean` | Removes `dist/` and compiled `server.js` |
