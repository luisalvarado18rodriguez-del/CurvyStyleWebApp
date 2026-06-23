import { spawn, execSync } from 'child_process';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const isWin = process.platform === 'win32';

try {
  execSync('node scripts/sync-env.mjs', { cwd: root, stdio: 'inherit' });
} catch {
  // non-fatal
}

const turbo = spawn('turbo run dev --ui tui', {
  cwd: root,
  stdio: 'inherit',
  shell: true,
});

function killTree() {
  try {
    if (isWin) {
      spawn('taskkill', ['/pid', String(turbo.pid), '/T', '/F'], {
        stdio: 'ignore',
      });
    } else {
      turbo.kill('SIGTERM');
    }
  } catch {
    // already dead
  }
}

turbo.on('exit', (code) => process.exit(code ?? 0));

process.on('SIGINT', killTree);
process.on('SIGTERM', killTree);
process.on('SIGHUP', killTree);
if (isWin) process.on('SIGBREAK', killTree);
process.on('exit', killTree);
