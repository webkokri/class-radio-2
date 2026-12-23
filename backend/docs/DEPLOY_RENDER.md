# Deploy the backend on Render

1. Render → **New → Blueprint** → connect `webkokri/class-radio-2` → it reads `render.yaml` (service `classic1220-api`, 5 GB disk at `/var/data` holding the database and uploads).
2. When it is live, open the service **Shell** and run once (there is no `.env` file on Render, so call node directly):
   ```
   mkdir -p /var/data/uploads
   node scripts/seed.mjs
   node scripts/seed-news.mjs
   ADMIN_EMAIL=you@example.com ADMIN_NAME="Your Name" ADMIN_PASSWORD='a-long-password' node scripts/create-admin.mjs
   ```
3. Send the service address (e.g. `https://classic1220-api.onrender.com`) so `vercel.json` can forward `/api` and `/uploads` to it.
4. Mobile apps call `https://<that address>/api/app/v1/…` with an app key (Studio → App keys).

SQLite on one disk means one instance only (no scaling out). For several instances use MySQL (`DB_DIALECT=mysql`).
