import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = process.cwd();
// Animation Engine rule: every design ships blueprints/<id>/animation-blueprint.json.
execSync('node scripts/animation-blueprint.mjs validate', { stdio: 'inherit' });
const outPath = path.join(os.homedir(), 'workspace', 'your_files', 'DZOverlay-professional.zip');
fs.mkdirSync(path.dirname(outPath), { recursive: true });

if (fs.existsSync(outPath)) {
  fs.unlinkSync(outPath);
}

const excludeArgs = [
  '-x', 'node_modules/*',
  '-x', '*/node_modules/*',
  '-x', 'dist/*',
  '-x', '*/dist/*',
  '-x', 'design-assets/*',
  '-x', '.test-build/*',
  '-x', '.git/*',
  '-x', '.env',
  '-x', '*.zip',
].map((a) => a.includes('*') ? `'${a}'` : a).join(' ');

try {
  execSync(`zip -r "${outPath}" . ${excludeArgs}`, { stdio: 'inherit' });
  const sizeKb = (fs.statSync(outPath).size / 1024).toFixed(1);
  const listing = execSync(`unzip -l "${outPath}"`, { encoding: 'utf8' });
  const blueprints = listing.split('\n').filter((l) => l.includes('/animation-blueprint.json'));
  if (blueprints.length !== 17) {
    throw new Error(`Expected 17 animation-blueprint.json files inside zip, found ${blueprints.length}`);
  }
  // GitHub Actions runs `npm ci`, which hard-fails without a fresh
  // package-lock.json matching package.json; the deploy workflow must
  // ship too. Verify both are inside the zip before declaring success.
  for (const required of ['package-lock.json', '.github/workflows/deploy.yml']) {
    if (!listing.split('\n').some((l) => l.trim().endsWith(required))) {
      throw new Error(`Missing ${required} inside zip`);
    }
  }
  console.log('Verified in zip: package-lock.json, .github/workflows/deploy.yml');
  console.log(`Blueprints in zip (${blueprints.length}):\n${blueprints.map((l) => '  ' + l.trim().split(/\s+/).slice(3).join(' ')).join('\n')}`);
  console.log(`Created ${outPath} (${sizeKb} KB)`);
} catch (err) {
  console.error('Failed to create zip. Make sure `zip` is installed.', err.message);
  process.exit(1);
}
