import { copyFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

for (const entry of readdirSync('plugins', { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const target = join('dist', 'plugins', entry.name);
  mkdirSync(target, { recursive: true });
  copyFileSync(join('plugins', entry.name, 'package.json'), join(target, 'package.json'));
}
