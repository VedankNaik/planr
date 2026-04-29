#!/usr/bin/env node
// Usage: node scripts/rename.mjs <new-app-name>

import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { execSync } from 'child_process';

const newName = process.argv[2];

if (!newName) {
  console.error('Usage: node scripts/rename.mjs <new-app-name>');
  process.exit(1);
}

if (!/^[a-z0-9-]+$/.test(newName)) {
  console.error('Name must be lowercase letters, numbers, and hyphens only');
  process.exit(1);
}

const OLD_NAME = 'web-starter';
const files = [
  'package.json',
  'apps/api/package.json',
  'apps/web/package.json',
  'packages/config/package.json',
  'packages/types/package.json',
  'packages/db/package.json',
  'README.md',
];

let count = 0;

for (const file of files) {
  const path = join(process.cwd(), file);
  const content = readFileSync(path, 'utf8');
  if (content.includes(OLD_NAME)) {
    writeFileSync(path, content.replaceAll(OLD_NAME, newName));
    console.log(`✓ ${file}`);
    count++;
  }
}

console.log(`\nRenamed ${OLD_NAME} → ${newName} in ${count} files`);
console.log('Run: pnpm install');
