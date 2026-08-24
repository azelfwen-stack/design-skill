# Design Asset Platform MVP

## Local development

Run `npm run dev` to start the Fastify API at `http://127.0.0.1:8787` and the Vite web app together. The Vite development server proxies `/api` requests to Fastify.

The API keeps its single local SQLite database at `data/asset-platform.db` and seeds baseline assets on startup. A Skill must supply an exact published selector, for example `designProfile=edu-admin@0.1.0`; `latest`, drafts, and missing versions are rejected.

The Profile version detail page provides the same selector, a fresh Skill Context preview, and a downloadable `design-profile.lock.json`. Each generated lockfile contains exact asset versions plus stable SHA-256 content hashes.
