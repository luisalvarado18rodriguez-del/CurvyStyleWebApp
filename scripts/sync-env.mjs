import { readFileSync, writeFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');

const WRANGLER_VARS = ['JWT_SECRET'];

const envPath = resolve(root, '.env');
const devVarsPath = resolve(root, 'apps', 'api', '.dev.vars');

const envContent = readFileSync(envPath, 'utf-8');
const lines = envContent.split('\n');

const vars = [];
for (const line of lines) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) continue;

  const eqIndex = trimmed.indexOf('=');
  if (eqIndex === -1) continue;

  const key = trimmed.slice(0, eqIndex).trim();
  const value = trimmed.slice(eqIndex + 1).trim();

  if (WRANGLER_VARS.includes(key)) {
    vars.push(`${key}=${value}`);
  }
}

const output = [
  '# Auto-generated from root .env — do not edit manually',
  `# Run "bun run sync:env" to update`,
  '',
  ...vars,
  '',
].join('\n');

writeFileSync(devVarsPath, output, 'utf-8');
console.log(`synced ${vars.length} var(s) → apps/api/.dev.vars`);
