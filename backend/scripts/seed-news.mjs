// Adds sample news stories (with photos) for Niagara, St. Catharines, Toronto and nearby. Safe to re-run: a story whose
// slug already exists is left alone. The photos are copied from seed/news-images into the uploads folder.
//   npm run seed-news
// The stories are evergreen features, tagged "sample" so you can find them in Studio and replace them with real reporting.
import fs from 'node:fs';
import path from 'node:path';
import { one, ensureSchema, run } from '../lib/db.js';
import * as articles from '../lib/articles.js';
import { UPLOAD_DIR } from '../lib/media.js';

await ensureSchema();
const stories = JSON.parse(fs.readFileSync(new URL('../seed/news.json', import.meta.url), 'utf8'));
const from = new URL('../seed/news-images/', import.meta.url);
const to = path.join(UPLOAD_DIR(), 'news');
fs.mkdirSync(to, { recursive: true });

let added = 0;
for (const s of stories) {
  if (await one('SELECT id FROM c1220_articles WHERE slug = ?', [s.slug])) continue;
  const source = new URL(s.image, from);
  if (fs.existsSync(source)) fs.copyFileSync(source, path.join(to, s.image));
  const publishedAt = new Date(Date.now() - s.daysAgo * 864e5).toISOString();
  await articles.adminSave({
    slug: s.slug, title: s.title, dek: s.dek, category: s.category, tags: ['sample', s.category.toLowerCase()],
    content: `${s.content}\n\n*${s.credit}*`, heroImage: `/uploads/news/${s.image}`, status: 'published', author: 'Classic 1220 Newsroom', publishedAt,
  });
  added += 1;
}
console.log(`${added} news stories added (${stories.length - added} were already there).`);
process.exit(0);
