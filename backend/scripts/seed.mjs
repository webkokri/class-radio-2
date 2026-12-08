// Creates the tables and loads the starter content. Safe to re-run: existing blocks are never overwritten.
//   npm run seed
import fs from 'node:fs';
import { one, ensureSchema, setContent, dialect } from '../lib/db.js';

await ensureSchema();
let added = 0;
const content = JSON.parse(fs.readFileSync(new URL('../seed/content.json', import.meta.url), 'utf8'));
for (const [key, value] of Object.entries(content)) {
  if (!(await one('SELECT content_key FROM c1220_content WHERE content_key = ?', [key]))) { await setContent(key, value); added++; }
}
console.log(`Seed complete (${dialect()}): ${added} content blocks added.`);
process.exit(0);
