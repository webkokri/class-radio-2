# Classic 1220 Studio — backend (plain Node.js)

Ported from the MEDIA 1313 Studio. One Node process serves the JSON API, the admin API, uploaded images and the built site.
SQLite for development, MySQL/MariaDB in production (`DB_DIALECT=mysql`). Requires Node 20+.

## Local setup

```bash
cd backend
npm install
cp .env.example .env        # set APP_SECRET:  openssl rand -base64 32
npm run seed                # tables + starter content (copied from the website)
ADMIN_EMAIL=you@example.com ADMIN_NAME="Your Name" ADMIN_PASSWORD='a-long-password' npm run create-admin
npm run dev                 # http://localhost:4322
```

In a second terminal, from the project root: `npm run dev`, then open http://localhost:5173/admin.
To run everything from the backend alone: `npm run build` in the root, then open http://localhost:4322.

## What's in Studio

Dashboard, **Page editor**, Site content (draft → publish), Media library, Enquiries (contact + advertising quotes),
Subscribers (CSV export), Activity, Users (administrators only) and Account.

### Page editor (visual, on the page)

Open it from Studio → Page editor, or press **Edit this page** on any public page while signed in.

- Add rows (1–4 columns) and drag widgets onto them; drag rows and widgets to reorder; duplicate, delete, undo/redo.
- Type directly on headings and text; set colours, spacing, backgrounds, images and visibility per device.
- Station blocks (hero, shows, hosts, advertising, forms…) show their list content under **Content:** in the side panel.
- Click the header, ticker, top ad or footer to edit the shared content.
- **Save draft** keeps it private; **Publish** makes it live. Deleting or unpublishing a page brings the built-in one back.

Each built-in page is defined once in `src/builder/schema.js` (`BUILTIN_PAGES`), so the editor opens exactly what visitors see.
Individual show pages (`/on-air/<show>`) are edited through Site content → Shows & schedule.

Not ported from MEDIA 1313: AI blog, push notifications, live scores, public API.

Passwords are scrypt-hashed, the session is an HttpOnly cookie, admin writes need an `X-Requested-With` header,
sign-in and the public forms are rate-limited, and uploads are checked by file signature (10 MB max).

## Radio tools

| Studio page | What it does |
|---|---|
| On air | Current and next show, set the song playing, song log, online listeners (14 days), stream check |
| Streams | Stream sources in failover order, test and preview, where song titles come from, song-request switch, studio-software key |
| Shows | Show cards with picture, hosts, descriptions and air times (times update the schedule) |
| Team | Host photos, names and the show each one links to |
| Schedule | Weekly time slots (past midnight is fine). Drives “On air now”, the player and `/schedule` |
| Song requests | Queue, mark played (also sets now playing), decline |
| Podcasts | Episodes with audio upload (MP3, AAC, M4A, OGG, WAV, 200 MB) or a link. Shown on `/podcasts` |
| Announcements | Dated notice bar across the site |
| Ad campaigns | Dated banner ads with views and clicks |

**Streams** can be MP3, AAC, OGG, HLS (`.m3u8`), `.m3u` or `.pls`, or an Icecast/Shoutcast mount. On an https website the
stream must also be https. The stream host must allow cross-origin requests for HLS.

**Studio software** (RadioDJ and similar) can send each song:
`GET /api/radio/now-playing?key=KEY&artist=...&title=...` (create the key under Streams).

Studio manages the website and online stream. It does not control the AM transmitter or schedule on-air playout.
Listener figures count the website player only.

## Automation

### AI blog (Studio → AI blog, administrators)
Writes articles on a daily schedule from your topics with Google Gemini or Claude, with free cover photos.
Saved as drafts for review by default. Needs that provider's API key (paste it in Studio, or set `GEMINI_API_KEY` /
`ANTHROPIC_API_KEY`). The server checks every 5 minutes; if your host sleeps idle apps, also add a cron job calling
`/api/cron/autoblog?key=$CRON_KEY` every 10 minutes. Articles appear at `/news`.

### Self-serve ad booking (`/book-ad`)
1. Studio → **Ad pricing**: set prices and switch them on, add the Stripe secret key, website address and tax.
2. In Stripe add a webhook to `https://YOUR-SITE/api/stripe/webhook` for `checkout.session.completed` and
   `checkout.session.async_payment_succeeded`, then paste its signing secret.
3. Optional: a Resend key for automatic emails.

Customers choose a slot, upload a banner, fill in the form and pay on Stripe's page. Paid orders wait in
**Ad orders**; approving publishes the banner for the paid number of days, rejecting can refund it.
Several banners in one slot rotate as an animated carousel. Prices are always taken from the server, webhooks are
signature-checked, and the collected amount must match the order.

Use a Stripe **test** key first (card 4242 4242 4242 4242). Keys saved in Studio are stored in the database as entered;
on a production server prefer `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` in the env file.

## How the website uses it

At start-up the site requests `/api/content` and applies the published blocks. If there is no backend (static hosting such as
Vercel alone), it uses the content built into `src/data/` and the forms open the visitor's email app.

## Production

The backend needs a host that keeps a Node process running and has a persistent disk for uploads (as on Hostinger for
MEDIA 1313). Vercel's static hosting cannot run it. Easiest: build the site and run this server on that host, so the site,
`/admin` and `/api` share one address. Keep settings in `~/classic1220.env` (never in git) and set `DB_DIALECT=mysql`,
the `CMS_MYSQL_*` values, `APP_SECRET`, `UPLOAD_DIR` and `WEB_ROOT`. Then `npm install --omit=dev`, run the seed and create-admin scripts.
