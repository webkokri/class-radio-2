# Classic 1220 — private mobile API

Base path: `/api/app/v1` (e.g. `https://your-backend.example.com/api/app/v1/config`).
Private: every request needs an **app key**. Without one the answer is `401`.

## Getting a key

- Studio API (administrators): `POST /api/admin/app-keys` `{ "name": "iPhone app", "platform": "ios" }`, or
- Server terminal: `APP_NAME="Android app" APP_PLATFORM=android npm run create-app-key` (in `backend/`).

The key looks like `c1220_app_…`. It is shown **once**; only a hash is stored. Make one key per app (iOS, Android) so
either can be switched off on its own: `PUT /api/admin/app-keys/:id` `{ "active": false }`, or `DELETE` it.
`GET /api/admin/app-keys` lists keys with last use and request counts (never the key itself).

## Sending the key

`Authorization: Bearer c1220_app_…` (or header `X-App-Key`). Never put it in the URL. Always use https.
Limits: 240 requests/minute per key and caller address; 20 wrong keys from one IP block it for 10 minutes.
A key inside an app can be extracted by someone determined — that is why each app has its own key you can revoke.

## Endpoints

| Method & path | Purpose |
|---|---|
| `GET /config` | Home-screen bundle: `streams`, `onAir`, `upNext`, `track` (with `art` cover URL), `recent`, `announcements`, `ads`, `schedule`, `requestsOpen`, `timezone`, `serverTime`, `occasionsOff` (holiday animations switched off in Studio) |
| `GET /now-playing` | Light poll (every 15–30 s): `onAir`, `upNext`, `track`, `recent` |
| `GET /schedule` | Weekly slots (`days` 0=Sun…6=Sat, `start`/`end` `HH:MM` in `timezone`) |
| `GET /articles?category=&limit=` | Published news (no body) |
| `GET /articles/:slug` | One article with Markdown `content`, plus `related` |
| `GET /episodes` | Podcast episodes (`audio_url`, `image`, `duration`) |
| `POST /episodes/:id/play` | Count a play |
| `POST /requests` | Song request `{ name, song, artist?, dedication? }` |
| `POST /contact` | `{ name, email, message, topic? }` |
| `POST /newsletter` | `{ email }` |
| `POST /heartbeat` | `{ session }` every 30 s while audio plays; `session` = a random UUID kept per install |
| `POST /ad-event` | `{ id, event: "view" \| "click" }` for banner ads |
| `POST /devices` | Register a push token `{ token, platform: "ios"\|"android", appVersion?, topics? }` |
| `DELETE /devices` | `{ token }` — unregister |

Errors are `{ "error": "message" }` with 400 / 401 / 404 / 429. Image and audio paths starting with `/uploads/` are
relative to the backend's address. HTTP streams need an exception on iOS (ATS) and Android; prefer https streams.

Push tokens are stored (`c1220_devices`) but nothing is sent yet; sending needs Firebase/APNs credentials.
