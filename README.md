# WuWa Companion

A fan-made, local-first Wuthering Waves companion web app for tracking your roster, browsing catalog data, and getting AI-assisted guidance grounded in your account context.

> **Unofficial fan project.** WuWa Companion is not affiliated with, endorsed by, sponsored by, or approved by Kuro Games. *Wuthering Waves* and related names/assets belong to their respective owners.

## Features

- **Local-first account data**: roster/account state stored in the browser (IndexedDB/Dexie).
- **Kuro sync**: import your account roster via Kuro login flow (no demo account flow).
- **Data-driven catalogs**: resonators, echoes, weapons, builds, and game data loaded from bundled/static data.
- **AI Assistant**: Wuthering Waves-focused assistant with configurable providers (Gemini, OpenRouter, DeepSeek, Groq, OpenAI, Ollama, Z.ai/custom OpenAI-compatible). API keys are stored locally in browser storage.
- **RAG knowledge**: uses a bundled generated KB (\src/data/seed/kb-chunks.generated.json\) for retrieval; no runtime catalog fetch required.
- **Remote assets**: Encore.moe-based remote asset/detail fetching with fallbacks.

## Tech Stack

- Vite + React 19 + TypeScript
- Tailwind CSS v4
- Zustand
- Dexie / dexie-react-hooks
- React Router 7
- Radix UI

## Getting Started

\\\ash
npm install
npm run dev
\\\

Build:

\\\ash
npm run build
npm run preview
\\\

## Knowledge Bundle (Maintainers)

The app uses a generated static RAG bundle at \src/data/seed/kb-chunks.generated.json\.

To refresh it from a local \wuwa-knowledge\ checkout:

\\\ash
node scripts/import-kb-bundle.mjs <path-to-wuwa-knowledge-repo>
\\\

This is a manual/build-time step. The app does not fetch knowledge at runtime.

## Deployment Notes

- The app includes Vite dev/preview middleware for \/api/ai-proxy\ to help with browser CORS restrictions for some AI providers.
- For static hosting (e.g., Vercel), you may need an equivalent serverless \/api/ai-proxy\ route for CORS-restricted providers.

## Privacy / Security

- This is a client-side app; account data is stored locally in your browser unless you explicitly export/share it.
- AI provider API keys are entered by the user and stored in browser localStorage by the app configuration.
- Do not commit secrets. \.env*\ files and sensitive local docs are ignored by \.gitignore\.

## Disclaimer

This project is a fan-made companion tool for educational/personal use. All game content, trademarks, and assets are property of Kuro Games and their respective owners.