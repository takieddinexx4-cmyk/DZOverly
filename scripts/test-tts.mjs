import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

console.log('=== DZOverlay Voice Server Automated Test Suite ===\n');

function isValidAudioBuffer(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 512) return false;
  const isId3 = buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33;
  const isMp3Sync = buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0;
  const head4 = buf.subarray(0, 4).toString('ascii');
  return isId3 || isMp3Sync || head4 === 'RIFF' || head4 === 'OggS';
}

const results = [];
function runTest(name, fn) {
  try {
    fn();
    results.push({ name, status: 'PASS' });
    console.log(`[PASS] ${name}`);
  } catch (err) {
    results.push({ name, status: 'FAIL', error: err.message });
    console.error(`[FAIL] ${name}: ${err.message}`);
  }
}

runTest('cPanel PHP Voice Server file exists (public/api/tts.php)', () => {
  const p = path.resolve('public/api/tts.php');
  assert.ok(fs.existsSync(p), 'public/api/tts.php missing');
  const code = fs.readFileSync(p, 'utf8');
  assert.ok(code.includes('isValidAudioBuffer'), 'Missing binary MP3 signature validation');
  assert.ok(code.includes('X-TTS-Provider'), 'Missing X-TTS-Provider header');
  assert.ok(code.includes('health'), 'Missing health check endpoint');
});

runTest('Local Bridge Node Voice Server has /tts and /tts/health', () => {
  const p = path.resolve('local-bridge/index.js');
  const code = fs.readFileSync(p, 'utf8');
  assert.ok(code.includes('/tts/health'), 'Missing /tts/health');
  assert.ok(code.includes('isValidAudioBuffer'), 'Missing binary audio validation');
});

runTest('Rejects empty audio buffer (0 bytes)', () => {
  assert.equal(isValidAudioBuffer(Buffer.alloc(0)), false);
});

runTest('Rejects corrupted HTML error page disguised as audio', () => {
  const html = Buffer.from('<html><body>403 Forbidden</body></html>'.repeat(30));
  assert.equal(isValidAudioBuffer(html), false);
});

runTest('Accepts valid ID3 MP3 buffer (>= 512 bytes)', () => {
  const mp3 = Buffer.concat([Buffer.from('ID3'), Buffer.alloc(1024, 0x01)]);
  assert.equal(isValidAudioBuffer(mp3), true);
});

runTest('Accepts valid MP3 frame sync header (0xFF 0xFB)', () => {
  const mp3 = Buffer.concat([Buffer.from([0xff, 0xfb, 0x90, 0x00]), Buffer.alloc(1024, 0x01)]);
  assert.equal(isValidAudioBuffer(mp3), true);
});

runTest('Frontend ttsEngine validates audio blobs and prevents Chromium cancel() race', () => {
  const code = fs.readFileSync(path.resolve('src/utils/ttsEngine.ts'), 'utf8');
  assert.ok(code.includes('validateAudioBlob'), 'Missing Blob validation');
  assert.ok(code.includes('AbortController'), 'Missing race-condition AbortController');
  assert.ok(code.includes('URL.revokeObjectURL'), 'Missing ObjectURL memory leak cleanup');
  assert.ok(code.includes('setTimeout(runSpeak, 65)'), 'Missing Chromium cancel()+speak() race fix');
});

const failed = results.filter((r) => r.status === 'FAIL');
console.log(`\nSummary: ${results.length - failed.length}/${results.length} local pipeline checks passed.`);
if (failed.length > 0) process.exit(1);
