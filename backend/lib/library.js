// Lists the images that ship with the website in the Media library (once), so editors can pick and reuse them.
import fs from 'node:fs';
import path from 'node:path';
import { one, run, uuid, now, getSetting, setSetting } from './db.js';

const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif' };

export async function seedLibrary(folders) {
  if (await getSetting('library_seeded')) return;
  const root = folders.find((f) => fs.existsSync(path.join(f, 'images')));
  if (!root) return;
  const walk = (dir) => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));
  for (const file of walk('images')) {
    const mime = MIME[path.extname(file).toLowerCase()];
    if (!mime || (await one('SELECT id FROM c1220_media WHERE url = ?', [`/${file}`]))) continue;
    const name = path.basename(file);
    const alt = name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
    await run('INSERT INTO c1220_media (id, filename, url, mime, size_bytes, alt, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [uuid(), name, `/${file}`, mime, fs.statSync(path.join(root, file)).size, alt, now()]);
  }
  await setSetting('library_seeded', true);
}
