// Sets app.json version and android.versionCode from a release tag: v1.2.3 → "1.2.3" and 10203.
// Usage: node scripts/set-version.mjs v1.2.3
// The versionCode must keep growing, or Android refuses to install the update over the current app.
import { readFileSync, writeFileSync } from 'node:fs';

const tag = process.argv[2] ?? '';
const match = /^v(\d+)\.(\d+)\.(\d+)$/.exec(tag);
if (!match) {
  console.error(`Tag inválida: "${tag}". Use o formato v1.2.3.`);
  process.exit(1);
}
const [major, minor, patch] = match.slice(1).map(Number);
if (minor > 99 || patch > 99) {
  console.error('Minor e patch vão até 99 (versionCode = major·10000 + minor·100 + patch).');
  process.exit(1);
}

const file = new URL('../app.json', import.meta.url);
const app = JSON.parse(readFileSync(file, 'utf8'));
app.expo.version = `${major}.${minor}.${patch}`;
app.expo.android.versionCode = major * 10000 + minor * 100 + patch;
writeFileSync(file, `${JSON.stringify(app, null, 2)}\n`);
console.log(`version ${app.expo.version} · versionCode ${app.expo.android.versionCode}`);
