// Universal Intelligent Animation Engine — blueprint system.
// Every design gets its own folder with a standalone animation-blueprint.json:
//   src/widget-library/flagship/blueprints/<design-id>/animation-blueprint.json
// Usage:
//   node scripts/animation-blueprint.mjs new <design-id> "<Design Name>"
//   node scripts/animation-blueprint.mjs validate
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const blueprintsDir = path.join(root, 'src/widget-library/flagship/blueprints');
const REQUIRED_KEYS = [
  'schemaVersion', 'widgetId', 'designName', 'visualAnalysis', 'animationPersonality',
  'movableElements', 'idleAnimation', 'reactions', 'giftLevels',
  'leaderboardTransitions', 'premium', 'legendary',
  'priority', 'requiredSeparatedAssets', 'implementation', 'performance',
];

function template(id, name) {
  const anim = (note) => ({
    note, element: '', movement: '', direction: '', speed: '', durationMs: 0,
    easing: '', glowIntensity: 0, particleBehavior: '', startState: 'idle', endState: 'idle',
  });
  return {
    schemaVersion: 1,
    widgetId: id,
    designName: name,
    sourceArtwork: '',
    baseArtwork: '',
    visualAnalysis: {
      theme: '', materials: [], geometry: '', lighting: '',
      colors: {}, avatarSlot: {}, textZone: {}, decorativeElements: [],
      stationaryElements: [], movementOpportunities: [],
    },
    animationPersonality: '',
    movableElements: [],
    idleAnimation: [anim('idle effect 1'), anim('idle effect 2'), anim('idle effect 3')],
    reactions: {
      follow: anim('new follower'), like: anim('likes (accumulated)'),
      subscription: anim('premium subscription'), gift: anim('gift'),
    },
    giftLevels: [1, 2, 3, 4, 5].map((level) => ({
      level, minCoins: [0, 10, 100, 1000, 10000][level - 1],
      durationMs: 0, particleCount: 0, waves: 1, amplitude: 1,
    })),
    leaderboardTransitions: { enterRanking: anim(''), champion: anim('') },
    premium: anim(''),
    legendary: anim(''),
    priority: ['legendaryGift', 'premiumGift', 'subscription', 'gift', 'follow', 'like', 'idle'],
    requiredSeparatedAssets: [],
    implementation: 'Masked duplicate artwork layers clipped to measured element polygons about joint origins; SVG energy path following measured frame geometry; transform/opacity only.',
    performance: 'GPU transform/opacity, no layout animation, cleanup on unmount, target 60 FPS, reduced-motion = still.',
  };
}

const [cmd, id, name] = process.argv.slice(2);
if (cmd === 'new') {
  if (!id || !/^[a-z0-9-]+$/.test(id)) { console.error('Usage: new <design-id> "<Design Name>"'); process.exit(1); }
  const dir = path.join(blueprintsDir, id);
  const file = path.join(dir, 'animation-blueprint.json');
  if (fs.existsSync(file)) { console.error(`Already exists: ${path.relative(root, file)}`); process.exit(1); }
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(template(id, name || id), null, 2) + '\n');
  console.log(`Created ${path.relative(root, file)} — fill the visual analysis before implementing animation.`);
} else if (cmd === 'validate') {
  let failed = false;
  const dirs = fs.existsSync(blueprintsDir)
    ? fs.readdirSync(blueprintsDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
    : [];
  if (!dirs.length) { console.error('No design blueprint folders found.'); process.exit(1); }
  for (const dir of dirs) {
    const file = path.join(blueprintsDir, dir, 'animation-blueprint.json');
    if (!fs.existsSync(file)) { console.error(`MISSING ${dir}/animation-blueprint.json`); failed = true; continue; }
    const bp = JSON.parse(fs.readFileSync(file, 'utf8'));
    const missing = REQUIRED_KEYS.filter((k) => !(k in bp));
    if (missing.length) { console.error(`INCOMPLETE ${dir}: missing ${missing.join(', ')}`); failed = true; }
    else console.log(`OK ${dir}/animation-blueprint.json (${bp.designName || bp.widgetId})`);
  }
  process.exit(failed ? 1 : 0);
} else {
  console.error('Usage: animation-blueprint.mjs new <design-id> "<Name>" | validate');
  process.exit(1);
}
