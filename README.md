# LinkLens

LinkLens is a privacy-conscious URL safety checker and website previewer built with Next.js, React, Vinext, Tailwind CSS, and Cloudflare Workers. It lets you inspect public links for warning signs, read extracted page text without executing page scripts, and preview screenshots before clicking.

## Features

- **Domain & Redirect Safety Analysis (`/api/check`)**
  - Validates public `http:` / `https:` URLs and blocks private/local hostnames (`.local`, `.localhost`, `.internal`, `.lan`, `.onion`, etc.), embedded credentials, and custom ports.
  - Queries Cloudflare Security DNS (`security.cloudflare-dns.com`) for malware and phishing filtering, and recognizes safe malware test URLs.
  - Follows up to 5 HTTP redirects manually while flagging unencrypted `http:` hops, cross-host redirects, unrecognized public suffixes (via `tldts` and the Public Suffix List), deep subdomain chains, and brand lookalike hostnames.
  - Streams and parses HTML with `HTMLRewriter` without running JavaScript to extract the `<title>`, meta description, and body text excerpt, while checking for unencrypted password inputs and cross-domain or HTTP form actions.
- **Hostname Comparison & Local History**
  - Includes an interactive **Compare with an official address** helper to check whether the resolved destination matches or is a subdomain of a trusted domain.
  - Saves up to 12 recently checked hostnames locally in `localStorage` with one-click re-check and clearing.
- **Visual Website Previews (`/api/cast`)**
  - **Still Snapshot**: Fetches a static preview image via Thum.io.
  - **Optional Live Cast**: Streams view-only browser frames (up to 60 seconds) via Browserbase using a user-supplied API key that is forwarded per request and excluded from history.
- **Local-Only Private ChatGPT Viewer**
  - Detects private ChatGPT conversation URLs (`chatgpt.com/c/...` and `chat.openai.com/c/...`), skips all remote network checks and screenshots, and lets you preview an already-open browser tab (`getDisplayMedia`) or a local screenshot file on your device.

## Tech Stack

- **Framework**: Next.js 16 (App Router) on [Vinext](https://github.com/cloudflare/vinext) & Vite 8
- **UI**: React 19, Tailwind CSS v4, Lucide React, shadcn/ui components
- **Runtime & Deployment**: Cloudflare Workers (`@cloudflare/vite-plugin`, Wrangler)
- **Domain Parsing**: `tldts`

## Project Structure

```text
LinkLens/
├── app/
│   ├── api/
│   │   ├── cast/route.ts    # Static snapshot (Thum.io) & live cast (Browserbase) endpoint
│   │   └── check/route.ts   # Domain reputation, redirect, and HTML inspection endpoint
│   ├── globals.css          # Application styles
│   ├── layout.tsx           # Root layout and metadata
│   ├── LocalView.tsx        # On-device viewer for private ChatGPT conversation links
│   ├── page.tsx             # Main URL checker UI, verdict banner, comparison, and modals
│   └── Viewer.tsx           # Screenshot and optional live-cast preview component
├── components/ui/           # Reusable UI primitives
├── hooks/                   # React hooks
├── lib/
│   ├── address.ts           # URL validation and private ChatGPT URL detection
│   ├── reputation.ts        # Cloudflare Security DNS lookup & test-URL handling
│   └── utils.ts             # Class name helper
├── public/                  # Static SVG assets (favicon.svg, shield.svg)
├── scripts/                 # CI install, framework runner, and environment scripts
├── worker/index.ts          # Cloudflare Worker entry point
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## Local Development

### Prerequisites

- **Node.js** `>= 22.13.0` (Node.js 24 recommended)
- **npm**

### Setup & Run

From the project root:

```sh
npm ci
npm run dev
```

Open the local URL printed in the terminal (by default `http://127.0.0.1:5173` in portable mode).

### Build & Local Production Preview

```sh
npm run build
npm run start
```

> **Note:** LinkLens uses Vinext and Cloudflare Workers server routes (`/api/check` and `/api/cast`), so static-only hosting such as GitHub Pages alone cannot run the backend endpoints.

## Privacy & Security Notes

- **Public URLs only**: Domain checks send hostnames to Cloudflare Security DNS for malware and phishing filtering. Eligible public links are fetched by the server and sent to Thum.io for screenshot generation (Thum.io may receive the URL and IP address and cache the preview).
- **Avoid sensitive links**: Do not submit private links, password-reset URLs, or URLs containing access tokens.
- **Optional Browserbase key**: Live casting requires your own Browserbase API key and may incur usage charges on your Browserbase account. Never commit API keys or `.env` files to Git.
- **No guarantee**: LinkLens surfaces warning signs and metadata to help you evaluate a link, but automated checks cannot guarantee safety or authenticity.
