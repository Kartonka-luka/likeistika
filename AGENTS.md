# AGENTS.md

## Overview
Likeistika is a Russian-language catalog of educational videos and files. Content comes from a public Google Sheet; the browser fetches it as CSV. Users can create accounts, mark items as watched or read, filter by progress, and get a "new arrivals" shelf and personal recommendations on the home page. All UI copy is in Russian.

## Architecture
- **Frontend**: Vite with vanilla JS, no framework. A single page at `index.html`.
  - `src/main.js`: catalog logic. Sheet loading and CSV parsing, filters, grid, shelves, video player (floating window plus a full "static" page), document modal, account dialog, toast. The HTML uses inline `onclick="fn()"` handlers, so every handler is exported through `Object.assign(window, {...})` at the bottom of the file. **When you add a handler, add it there.**
  - `src/account.js`: Supabase Auth REST client (login, signup, recovery) and watched-items store. Guests store history in `localStorage` (`likeistika:watched`). Signed-in users store it in Supabase Postgres through the REST API, protected by row-level security. On login, guest history is merged into the account. UI code subscribes with `subscribe()`.
  - `src/recommend.js`: pure functions for "newest" ordering, the set of new ids, recommendations (topic, source, voice, level fit with a +1 level "next step" boost, a diversity cap) and related lectures.
  - `src/styles.css`: the original brown and silver theme, with new sections appended (account, progress, shelves, watched marks, toast).
- **Backend**: No custom server. GitHub Pages serves the static site; Supabase Auth and Postgres provide account and history APIs.
- **Database**: Supabase Postgres table and row-level security policies are defined in `supabase/schema.sql`.

## Key conventions and decisions
- **Item identity.** Sheet rows have no stable id, so watched marks are keyed by `v:<youtubeId>` for videos and `f:<normalized title>` for files (`itemKeyFor` in `main.js`). Row ids (`sheet-N`) are used only for DOM lookups within a session.
- **"New" items.** The optional sheet column `добавлено` / `дата` / `date` / `added` decides; otherwise sheet row order is used (bottom = newest). `computeNewIds` takes the latest 8 per media type.
- **Auto-marking.** Opening a video (floating or full page) or clicking a file's open/download link marks the item as watched. A toast offers "Отменить", and every card, the player and the modal have a toggle.
- **Shelves.** The new-arrivals and recommendation shelves are hidden while any filter or search is active, so results stay in focus.
- **Escaping.** Sheet content is escaped with `esc()` before it goes into `innerHTML`.
- **Media tabs.** `state.mediaTab` is `videos` / `files`, while `item.mediaType` is `video` / `file`. Use `currentMediaType()` / `getItemsForCurrentMediaTab()` instead of comparing them directly.
- **Identity.** Supabase Auth handles email/password signup, login and password recovery. Email confirmation is configured in the Supabase dashboard; callback tokens are handled on page load.
- **Feedback form.** The footer feedback form posts to Formspree (`FORMSPREE_ENDPOINT` in `main.js`).
