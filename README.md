# GiftNest

A tiny gift website builder. Pick a gift, add their name, photos and words, preview it live, publish, and share one link.

No build step, no npm dependencies. Node 18+ is all you need.

## Run it

```bash
node server.js          # http://localhost:3000
```

or

```bash
npm start
```

Set a different port with `PORT=8080 node server.js`. To keep the data folder somewhere else (a mounted disk, for example) set `DATA_DIR=/path/to/folder`.

## What is inside

| Gift | What the receiver sees |
| --- | --- |
| **Happy birthday** (`/create?gift=birthday`) | Gift box → letter that types itself → photos → a cake whose candles they blow out → final card |
| **Thank you** (`/create?gift=thank-you`) | Gift box → letter → photos → a wax-sealed envelope that opens → final card |
| **I'm sorry** (`/create?gift=sorry`) | Gift box → letter → photos → "Will you forgive me?" where the No button keeps running away → final card |
| **I love you** (`/create?gift=love`) | Gift box → letter → photos → a beating heart that cycles "I love you" in many languages → final card |
| **Love portrait** (`/create?gift=portrait`) | Gift box → letter → their photo turned into a glowing text portrait made of "I love you" in 60 languages (or your own phrase), with a Save image button → final card |

Pages:

- `/` — home page: the four gifts, how it works, FAQ
- `/create?gift=<type>` — the builder: names, relationship, headline, letter, photos, live phone preview, publish
- `/g/<id>` — the gift itself (the shareable link)
- `/g/<id>?preview=1` — the same page, viewable before publishing (used by the builder's live preview)

## How the builder works

1. Opening `/create` creates a draft gift via `POST /api/gifts` and puts its id in the URL (`?id=…`), so a reload continues the same draft.
2. Every change is autosaved with `PUT /api/gifts/:id` (debounced 450 ms). The preview iframe reloads about a second after a save.
3. Photos are resized in the browser (max 1000 px, JPEG) and uploaded with `POST /api/upload`; only the returned `/uploads/…` URL is stored on the gift.
4. `POST /api/gifts/:id/publish` marks the gift as published. The builder then shows the share link `/g/<id>`.
5. Published gifts are locked: `PUT` returns `409` ("already published").

Ready-made letters change with the relationship you pick (partner / best friend / family / someone special), until you edit the letter yourself.

## API

| Method | Path | Body | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/meta` | — | name, version, build stamp, gift types and prices |
| `POST` | `/api/gifts` | `{ "gift": "birthday" }` | create a draft |
| `GET` | `/api/gifts/:id` | — | one gift |
| `GET` | `/api/gifts?ids=a,b,c` | — | several gifts (used by "Gifts you started") |
| `PUT` | `/api/gifts/:id` | `{ to, from, relation, headline, message, photos }` | autosave; refused once published |
| `POST` | `/api/gifts/:id/publish` | — | publish; needs `to`, `from` and `message` |
| `POST` | `/api/upload` | `{ "dataUrl": "data:image/jpeg;base64,…" }` | returns `{ url }` |

## Storage

Everything lives in `data/` next to `server.js` (git-ignored):

```
data/
  gifts.json      all gifts
  uploads/        uploaded photos (<16 hex chars>.jpg|png|webp)
```

Back up that folder to keep your gifts. It is a single-process JSON store — fine for a personal project or a small site; for real traffic move `gifts.json` to a database (the storage calls are all in `server.js`: `loadDb`, `saveDb`, and the handlers in `handleApi`).

## Project layout

All files sit in the repo root, so the whole thing can be uploaded to GitHub from a phone (Add file > Upload files, no folders needed).

```
server.js              HTTP server + JSON API + static files (no dependencies)
index.html             home page
create.html            the builder
gift.html              shell for the gift page (filled by gift.js)
404.html
style.css              all styles, including the four gift themes
home.js                build stamp + "Gifts you started"
create.js              builder logic: autosave, photos, live preview, publish
gift.js                the gift experience: scenes, animations, interactions
```

## Not included

- **Payments.** The prices on the home page are display-only. Publishing is free in this build; add a payment step before `POST /api/gifts/:id/publish` if you want to charge.
- **Accounts.** There is no login. "Gifts you started" is kept in the browser's `localStorage`; anyone with a gift id can open that gift.
- **Password lock.** Add a password field to the gift and check it before `start(gift)` in `gift.js` if you want one.

## Deploying

See [DEPLOY.md](DEPLOY.md) for step-by-step instructions for Render (free and paid), Railway, and a VPS, plus `render.yaml` and `Dockerfile`.

Any host that runs Node: set the start command to `node server.js`, and make sure the `data/` folder is on a persistent disk (a plain container filesystem loses it on redeploy). On a VPS, put it behind nginx or Caddy for HTTPS.

## Version

GiftNest v1.3.0 · build 2026-12-27 01:27 IST (shown in the page footer and in `/api/meta`).
