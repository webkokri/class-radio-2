# Hosting on the VPS

Site and API run together as one Node service behind nginx (HTTPS by Let's Encrypt).

- Folder: `/opt/classic1220` — `app/` (git clone), `data/` (SQLite database), `uploads/`, `classic1220.env` (secrets, not in git)
- Service: `systemctl status|restart classic1220`, logs: `journalctl -u classic1220 -f`
- Update after pushing to GitHub: `/opt/classic1220/deploy.sh` (as root)
- Back up `/opt/classic1220/data` and `/opt/classic1220/uploads` regularly.
- New admin: `cd /opt/classic1220/app/backend && ADMIN_EMAIL=… ADMIN_NAME=… ADMIN_PASSWORD=… runuser -u classic1220 -- env ADMIN_EMAIL=… ADMIN_NAME=… ADMIN_PASSWORD=… node --env-file=/opt/classic1220/classic1220.env scripts/create-admin.mjs`
- New domain: point its DNS at the server, add it to `server_name` in `/etc/nginx/sites-available/classic1220`, run `certbot --nginx -d <domain>`.
