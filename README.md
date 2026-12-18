# Reservoir Operations DSS: demo app

Clickable demo for the Vassar Labs PM case study (PRD v2.0). All data is simulated. "Now" is fixed at Friday 18 December 2026, 06:00 IST.

## Screens
Login (demo OTP 246810) · reservoir picker · basin home (animated schematic, hourly or daily playback, history and forecast band) · data readiness · satellite storage check · release schedule (overrides, CSV export, standard-policy comparison) · what-if and trade-offs (sliders, options A/B/C, promote) · review and approve (mobile) · one-click publish · performance and MIS · entitlements · basin and policies (add water users) · GenAI copilot panel on every screen.

Suggested demo path: sign in → Data readiness (enter R2 manually) → Generate → What-if (choose B or C, give a reason) → Schedule (submit) → Approve → Publish → Performance.

## Deploy to Vercel
Option 1, no Git: install the CLI and run from this folder
    npm i -g vercel
    vercel            (preview URL)
    vercel --prod     (production URL)

Option 2, with GitHub: push this folder to a new repository, then on vercel.com choose Add New → Project → import the repository. Vercel detects Vite automatically (build `npm run build`, output `dist`).

## Run locally
    npm install
    npm run dev
