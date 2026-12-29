import { existsSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const workspace = process.argv[2];
if (workspace !== 'backend' && workspace !== 'frontend') {
  console.error('Use backend or frontend as the test workspace.');
  process.exit(1);
}

const folder = resolve(root, workspace, 'test');
const files = existsSync(folder) ? readdirSync(folder, { withFileTypes: true }).filter((entry) => entry.isFile() && entry.name.endsWith('.test.mjs')).map((entry) => join(folder, entry.name)) : [];
if (!files.length) {
  console.log(`No ${workspace} test files found.`);
  process.exit(0);
}

const args = [...(workspace === 'frontend' ? ['--import', 'tsx'] : []), '--test', ...files];
const result = spawnSync(process.execPath, args, { cwd: resolve(root, workspace), stdio: 'inherit' });
process.exit(result.status ?? 1);
