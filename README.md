# Bookshelf

A personal bookshelf built with Vue 3: Reading, Want to read, Finished. The interface is in English and Russian.

## Getting started

```
npm install
npm run dev
```

Opens at http://localhost:5180. The port is fixed because the browser stores books separately for each address.

## Where books are stored

In the browser (IndexedDB); there is no server database. Every computer and browser has its own shelf. Clearing the site data deletes it, so the "⋯" menu can save the shelf to a file and load it back.

All storage code is in one file, `src/lib/storage.js`.

## Search

- FantLab and Open Library work out of the box, no keys needed.
- Google Books mostly helps with non-fiction and needs a free key. Locally, put it in `.env.local`: `GOOGLE_KEY=...`. On Cloudflare: `npx wrangler secret put GOOGLE_KEY`. The key never reaches the browser: requests go through `worker/google.js`.

## Deploying to Cloudflare

```
npx wrangler login
npm run deploy
```

## Tests

`npm test`
