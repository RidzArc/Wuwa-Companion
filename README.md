# WWCP (Wuthering Waves Companion)

A fan-made, local-first Wuthering Waves companion web app for tracking your roster, browsing catalog data, and getting AI-assisted guidance grounded in your account context.

> **Unofficial fan project.** WWCP is not affiliated with, endorsed by, sponsored by, or approved by Kuro Games. *Wuthering Waves* and related names/assets belong to their respective owners.

## Features

- **Local-first account data**: roster/account state stored in the browser (IndexedDB/Dexie).
- **Kuro sync**: import your account roster via Kuro login flow (no demo account flow).
- **Data-driven catalogs**: resonators, echoes, weapons, builds, and game data loaded from bundled/static data.
- **Sola, the AI assistant**: Wuthering Waves-focused assistant with configurable providers (Gemini, OpenRouter, DeepSeek, Groq, OpenAI, Ollama, Z.ai/custom OpenAI-compatible). AI provider keys are stored locally in browser `localStorage` by the app configuration.
- **RAG knowledge**: uses a bundled generated KB (`src/data/seed/kb-chunks.generated.json`) for retrieval; no runtime catalog fetch required.
- **Remote assets**: Encore.moe-based remote asset/detail fetching with fallbacks.

## Tech Stack

- Vite + React 19 + TypeScript
- Tailwind CSS v4
- Zustand
- Dexie / dexie-react-hooks
- React Router 7
- Radix UI

## Getting Started

```bash
npm install
npm run dev
```

Build:

```bash
npm run build
npm run preview
```

## Knowledge Bundle (Maintainers)

The app uses a generated static RAG bundle at `src/data/seed/kb-chunks.generated.json`.

Refresh options:
- **Automated (repo):** `.github/workflows/sync-kb-bundle.yml` checks out `RidzArc/wuwa-knowledge` and runs `node scripts/import-kb-bundle.mjs ./wuwa-knowledge` on schedule/manual dispatch/repository dispatch, committing bundle changes when needed.
- **Manual/local:** run the same import script against a local `wuwa-knowledge` checkout:

```bash
node scripts/import-kb-bundle.mjs <path-to-wuwa-knowledge-repo>
```

This is a build-time/static step. The app does not fetch knowledge at runtime.

## Deploying to Vercel

- Import the GitHub repo into Vercel.
- Framework preset: **Vite**.
- No environment variables are required for the default plug-and-play deployment.
- `vercel.json` includes an SPA rewrite that excludes `/api/*`, so deep links/refreshes work and `/api/*` is not rewritten to `index.html`.
- `/api/guide-server/*` is a Vercel Function that proxies guide requests to `https://guide-server.aki-game.net` with the required `Origin`/`Referer` headers. It only allows `GET`/`POST`, rejects cross-origin browser requests, forwards only required headers (`content-type`, `x-token`, `x-language`, `accept`, `accept-language`, `user-agent`), and never logs/stores/echoes request headers or bodies.
- **Kuro login passwords go directly from the browser to Kuro SDK endpoints and never pass through our function.** The Kuro `x-token` may pass through `/api/guide-server` only for guide-server requests; it is not stored or logged by that function.
- AI provider calls stay direct from the browser by default in production, including the dev-server relay path when present. CORS-restricted providers may fail from the browser; use another provider or local Ollama.
- `/api/ai-proxy` is an opt-in, allowlisted relay only for Z.ai (GLM) paths (`/api/paas/*` and `/api/coding/paas/*`) on `api.z.ai`. It accepts POST only, checks same-origin, limits bodies to 1 MB, forwards only `content-type`, `authorization`, and `accept`, streams the response with its status/content-type, sets `Cache-Control: no-store`, and never logs/stores/echoes API keys, tokens, headers, or bodies. It is OFF by default in AI Settings.

## Privacy / Security

- This is a client-side app; account data is stored locally in your browser unless you explicitly export/share it.
- AI provider keys are entered by the user and stored in browser `localStorage` by app configuration (local-first design).
- If you enable the optional Z.ai relay, your API key passes through this site's server for that request only. The relay does not store, log, or echo it; the key is sent only to allowlisted `api.z.ai` endpoints.
- Kuro guide session token is stored in `sessionStorage` only when you choose to remember it for the current browser session.
- Do not commit secrets. `.env*` files and sensitive local docs are ignored by `.gitignore`.

## License

Copyright (C) 2026 RidzArc. Licensed under the GNU General Public License v3.0 only (GPL-3.0-only). See [LICENSE](LICENSE).

## Disclaimer

This project is a fan-made companion tool for educational/personal use. All game content, trademarks, and assets are property of Kuro Games and their respective owners.
