'use strict';
/**
 * Ensure a writable temp dir inside the app folder and point TMPDIR at
 * it. Defensive only: the bridge and tiktok-live-connector write no
 * files today (cookie jar is in-memory), but on cPanel/LiteSpeed the
 * default TMPDIR may be missing/unwritable for anything that ever needs
 * one. EEXIST (dir already there, or a stale file in its place) is
 * ignored, never fatal; returns the dir or null.
 */
const fs = require('fs');
const path = require('path');

function ensureTmpDir(baseDir, env = process.env) {
  const dir = path.join(baseDir, '.tmp');
  try {
    fs.mkdirSync(dir, { recursive: true });
  } catch (err) {
    if (err.code !== 'EEXIST') return null;
  }
  try {
    if (!fs.statSync(dir).isDirectory()) return null;
    fs.accessSync(dir, fs.constants.W_OK);
  } catch { return null; }
  if (!env.TMPDIR) env.TMPDIR = dir;
  return dir;
}

module.exports = { ensureTmpDir };
