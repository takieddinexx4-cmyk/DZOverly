import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const outName = 'DZOverlay-github-ready.zip';
const outPath = path.join(root, outName);

if (fs.existsSync(outPath)) {
  fs.unlinkSync(outPath);
}

const excludeArgs = [
  '-x', 'node_modules/*',
  '-x', '*/node_modules/*',
  '-x', 'dist/*',
  '-x', '.git/*',
  '-x', '.env',
  '-x', '*.zip',
].join(' ');

try {
  execSync(`zip -r "${outName}" . ${excludeArgs}`, { stdio: 'inherit' });
  const sizeKb = (fs.statSync(outPath).size / 1024).toFixed(1);
  console.log(`Created ${outName} (${sizeKb} KB)`);
} catch (err) {
  console.error('Failed to create zip. Make sure `zip` is installed.', err.message);
  process.exit(1);
}
