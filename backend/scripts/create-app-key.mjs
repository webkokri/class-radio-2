// Creates a private API key for a mobile app. The key is printed once; only its hash is stored.
//   APP_NAME="iPhone app" APP_PLATFORM=ios npm run create-app-key        (platform: ios | android | any)
import { ensureSchema } from '../lib/db.js';
import { createKey } from '../lib/appkeys.js';

const { APP_NAME: name, APP_PLATFORM: platform = 'any' } = process.env;
if (!name) { console.error('Set APP_NAME, e.g. APP_NAME="Android app" APP_PLATFORM=android'); process.exit(1); }
await ensureSchema();
const { key } = await createKey({ name, platform, by: 'cli' });
console.log(`\nApp key for "${name}" (${platform}) — copy it now, it cannot be shown again:\n\n  ${key}\n`);
process.exit(0);
