// Compress the model files in public/assets/models for the web. Run it after a tools/blender build script:
//
//   node tools/compress_models.mjs               every .glb that isn't compressed yet
//   node tools/compress_models.mjs ent_howler    one file (name without .glb)
//
// - Geometry, morph targets and animation: Meshopt (EXT_meshopt_compression), quantised. The game's loader
//   (src/game/assets.ts) attaches three.js's MeshoptDecoder.
// - Textures: WebP (EXT_texture_webp). three.js reads WebP natively.
// - Nothing else changes: same nodes, names, sockets, materials, clips and triangle counts.
//
// It uses glTF Transform's CLI through npx, pinned below, so it needs no install (npx downloads it once).
// A file that already uses EXT_meshopt_compression is skipped: compressing twice would re-encode the textures and
// lose quality. To change a model, re-run its Blender script (which writes it uncompressed), then this.
// Each compressed size is written into tools/blender/reports/<name>.json as `bytes_compressed`.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CLI = '@gltf-transform/cli@4.5.1';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MODELS = path.join(REPO, 'public', 'assets', 'models');
const REPORTS = path.join(REPO, 'tools', 'blender', 'reports');
// Intermediate files go to the system temp folder. Fixed names, so each run overwrites the last one.
const WORK = path.join(os.tmpdir(), 'level0-compress-models');

// Texture coordinates get 14 bits, not the default 12: the entity atlases are 2048 px, and 12 bits would put the
// UVs half a texel off. Positions keep 14 bits per mesh (0.15 mm on a 2.4 m creature), normals 10, weights 8.
const MESHOPT_ARGS = ['--level', 'high', '--quantize-texcoord', '14'];
const WEBP_ARGS = ['--quality', '88', '--effort', '80'];

function readJson(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error(`${file} is not a .glb`);
  const len = b.readUInt32LE(12);
  return JSON.parse(b.subarray(20, 20 + len).toString('utf8'));
}

const isCompressed = (file) => (readJson(file).extensionsUsed ?? []).includes('EXT_meshopt_compression');

// On Windows npx is a .cmd, which only starts through a shell (and a shell would split paths with spaces), so run
// npm's npx script with this node instead.
const NPX_JS = path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npx-cli.js');

function cli(args) {
  const [cmd, pre] = process.platform === 'win32' ? [process.execPath, [NPX_JS]] : ['npx', []];
  execFileSync(cmd, [...pre, '-y', CLI, ...args], { stdio: ['ignore', 'ignore', 'inherit'] });
}

// Edits one line in place rather than re-serialising, so the rest keeps inspect_glb.py's formatting (2.0, not 2).
function recordSize(name, bytes) {
  const report = path.join(REPORTS, `${name}.json`);
  if (!fs.existsSync(report)) return;
  const text = fs.readFileSync(report, 'utf8');
  const field = /"bytes_compressed": \d+,/;
  const next = field.test(text)
    ? text.replace(field, `"bytes_compressed": ${bytes},`)
    : text.replace(/^([ \t]*)"bytes": (\d+),(\r?\n)/m, (_m, ind, n, eol) => `${ind}"bytes": ${n},${eol}${ind}"bytes_compressed": ${bytes},${eol}`);
  if (!next.includes(`"bytes_compressed": ${bytes},`)) throw new Error(`no "bytes" line in ${report}`);
  if (next !== text) fs.writeFileSync(report, next);
}

function compress(name) {
  const file = path.join(MODELS, `${name}.glb`);
  if (isCompressed(file)) {
    recordSize(name, fs.statSync(file).size);
    console.log(`${name}: already compressed, skipped`);
    return;
  }
  fs.mkdirSync(WORK, { recursive: true });
  const before = fs.statSync(file).size;
  const webp = path.join(WORK, `${name}.webp.glb`);
  const out = path.join(WORK, `${name}.out.glb`);
  cli(['webp', file, webp, ...WEBP_ARGS]);
  cli(['meshopt', webp, out, ...MESHOPT_ARGS]);
  fs.copyFileSync(out, file);
  const after = fs.statSync(file).size;
  recordSize(name, after);
  console.log(`${name}: ${(before / 1048576).toFixed(2)} MB -> ${(after / 1048576).toFixed(2)} MB`);
}

const wanted = process.argv.slice(2);
const names = wanted.length
  ? wanted.map((n) => n.replace(/\.glb$/, ''))
  : fs.readdirSync(MODELS).filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4)).sort();
for (const name of names) compress(name);
